/* Lecture, extraction du texte : les paragraphes d'un document Word (.docx), LibreOffice (.odt), PDF ou texte (.txt, .md),
   avec leurs titres et leurs sauts de page, pour le tableau « Lecture » (tableaux/lecture.js).
   Couche : fonctions (tableaux/) ; lit les PDF par documents/documents.js (Pdf).
   Données : rien d'écrit : lit le fichier donné.
   Accroches : aucune.
   Pourquoi ainsi : sorti de Lecture.extraire() (181 lignes), sans rien changer à la lecture : un
     format par fonction, et pour Word un paragraphe par appel (paraWord). Rend une liste de paragraphes
     { texte, titre?, centre?, page? } que Lecture.tasser() resserre ensuite. */
import { lireZip, W_NS } from "../coeur/xlsx-lecture.js";
import { Pdf } from "../documents/documents.js";

/* espaces insécables et tabulations ramenés à une espace simple, comme dans le texte affiché */
const textePropre = texte =>
  texte
    .normalize("NFKC")
    .replace(/ | /g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();

/** Les paragraphes d'un document, selon son extension.
 *  @param {File} fichier document Word, LibreOffice, PDF ou texte
 *  @returns {Promise<object[]>} paragraphes { texte, titre?, centre?, page? }, dans l'ordre du document
 *  @throws {Error} document illisible ou format non pris en charge (le message est montré à l'enseignant) */
async function extraireParagraphes(fichier) {
  const nom = fichier.name || "",
    ext = (nom.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (ext === "docx") return paragraphesWord(await lireZip(await fichier.arrayBuffer()));
  if (ext === "odt") return paragraphesOdt(await lireZip(await fichier.arrayBuffer()));
  if (ext === "pdf") return paragraphesPdf(await Pdf.ouvrir(await fichier.arrayBuffer()));
  if (ext === "txt" || ext === "md")
    return (await fichier.text()).split(/\r?\n/).map(ligne => ({ texte: textePropre(ligne.replace(/^#+\s*/, "")) }));
  throw new Error("format non pris en charge (Word .docx, LibreOffice .odt, PDF ou texte)");
}

/* ---------- Word ---------- */
const attrW = (n, nom) => (n ? (n.getAttributeNS(W_NS, nom) ?? n.getAttribute("w:" + nom)) : null);
const filsW = (n, nomLocal) => (n ? [...n.children].find(enfant => enfant.localName === nomLocal) : null);
const actifW = n => !!n && !["0", "false", "none"].includes(attrW(n, "val"));

/** Lit les paragraphes d'un document Word (.docx) : titres, gras, centrage, sauts de page. */
async function paragraphesWord(zip) {
  const xml = await zip.texte("word/document.xml");
  if (!xml) throw new Error("document Word illisible");
  const doc = new DOMParser().parseFromString(xml, "application/xml"),
    out = [];
  corpsWord(doc.getElementsByTagNameNS(W_NS, "body")[0] || doc.documentElement, out);
  /* titres « en gras » seulement s'ils restent rares (sinon tout le texte est en gras) */
  const nombreTx = out.filter(bloc => bloc.texte).length,
    nombreGras = out.filter(bloc => bloc.gras).length;
  out.forEach(bloc => {
    if (bloc.gras && nombreGras <= Math.max(2, nombreTx * 0.35)) bloc.titre = true;
    delete bloc.gras;
  });
  return numeroterPages(out);
}
/* les paragraphes d'un bloc (corps du document, tableau, zone de texte), dans l'ordre */
function corpsWord(x, out) {
  for (const enfant of x.children) {
    if (enfant.localName === "p") paraWord(enfant, out);
    else if (!["sectPr", "pPr", "rPr", "tblPr", "tblGrid", "trPr", "tcPr"].includes(enfant.localName))
      corpsWord(enfant, out);
  }
}
/* un paragraphe : le texte des « runs », les sauts de page (\f), puis ses zones de texte à part */
function paraWord(paragraphe, out) {
  const pPr = filsW(paragraphe, "pPr"),
    style = attrW(filsW(pPr, "pStyle"), "val") || "",
    centre = /center/.test(attrW(filsW(pPr, "jc"), "val") || "");
  /* texte : le texte lu ; n : ses lettres ; lettresEnGras : celles en gras ; zones : zones de texte rencontrées */
  const cumul = { texte: actifW(filsW(pPr, "pageBreakBefore")) ? "\f" : "", n: 0, lettresEnGras: 0, zones: [] };
  marcherWord(paragraphe, null, cumul);
  cumul.texte.split("\f").forEach((morceau, indice) => {
    if (indice) out.push({ texte: "", saut: true });
    const contenu = textePropre(morceau.replace(/\n/g, " \n ")).replace(/ ?\n ?/g, "\n");
    if (contenu || !indice)
      out.push({
        texte: contenu,
        titre: /titre|heading|title/i.test(style),
        gras: !!contenu && cumul.n > 0 && cumul.lettresEnGras >= cumul.n * 0.9 && contenu.length <= 70,
        centre,
      });
  });
  cumul.zones.forEach(zone => corpsWord(zone, out));
}
const grasWord = passage => {
  const proprietes = filsW(passage, "rPr");
  return actifW(filsW(proprietes, "b")) || actifW(filsW(proprietes, "bCs"));
};
/* parcourt un paragraphe ; r : le « run » en cours (pour savoir si son texte est en gras) */
function marcherWord(x, passage, cumul) {
  for (const enfant of x.children) {
    const nomLocal = enfant.localName;
    if (["pPr", "rPr", "Fallback", "delText", "instrText", "fldChar"].includes(nomLocal)) continue;
    if (nomLocal === "txbxContent") {
      cumul.zones.push(enfant);
      continue;
    }
    if (nomLocal === "t") {
      cumul.texte += enfant.textContent;
      const longueur = enfant.textContent.trim().length;
      cumul.n += longueur;
      if (passage && grasWord(passage)) cumul.lettresEnGras += longueur;
    } else if (nomLocal === "tab") cumul.texte += " ";
    else if (nomLocal === "br") cumul.texte += attrW(enfant, "type") === "page" ? "\f" : "\n";
    else if (nomLocal === "cr") cumul.texte += "\n";
    else if (nomLocal === "lastRenderedPageBreak") cumul.texte += "\f";
    else marcherWord(enfant, nomLocal === "r" ? enfant : passage, cumul);
  }
}
/* numérotation des pages : un saut ne compte que s'il y a eu du texte depuis le précédent */
function numeroterPages(out) {
  const resultat = [];
  let numero = 1,
    texteVu = false;
  for (const x of out) {
    if (x.saut) {
      if (texteVu) {
        numero++;
        resultat.push({ texte: "", page: numero });
        texteVu = false;
      }
      continue;
    }
    resultat.push(x);
    if (x.texte.trim()) texteVu = true;
  }
  return resultat;
}

/* ---------- LibreOffice ---------- */
async function paragraphesOdt(zip) {
  const xml = await zip.texte("content.xml");
  if (!xml) throw new Error("document LibreOffice illisible");
  const doc = new DOMParser().parseFromString(xml, "application/xml"),
    out = [];
  for (const n of doc.getElementsByTagName("*"))
    if ((n.localName === "p" || n.localName === "h") && n.namespaceURI?.includes("text"))
      out.push({ texte: textePropre(texteOdt(n)), titre: n.localName === "h" });
  return out;
}
/* le texte d'un paragraphe LibreOffice : espaces répétées (text:s), tabulations, retours à la ligne */
function texteOdt(n) {
  let texte = "";
  for (const enfant of n.childNodes) {
    if (enfant.nodeType === 3) texte += enfant.nodeValue;
    else if (enfant.localName === "s") texte += " ".repeat(+(enfant.getAttribute("text:c") || 1));
    else if (enfant.localName === "tab") texte += " ";
    else if (enfant.localName === "line-break") texte += "\n";
    else if (!["p", "h"].includes(enfant.localName)) texte += texteOdt(enfant);
  }
  return texte;
}

/* ---------- PDF (40 pages au plus) ---------- */
async function paragraphesPdf(pdf) {
  const out = [],
    max = Math.min(pdf.numPages, 40);
  for (let k = 1; k <= max; k++) {
    const page = await pdf.getPage(k),
      contenu = await page.getTextContent();
    paragraphesPagePdf(contenu.items, out);
    if (k < max) out.push({ texte: "", page: k + 1 });
  }
  if (pdf.numPages > max) out.push({ texte: `(les ${pdf.numPages - max} dernières pages ne sont pas affichées)` });
  pdf.destroy();
  if (!out.some(paragraphe => paragraphe.texte))
    throw new Error("ce PDF ne contient pas de texte (c'est peut-être une image scannée)");
  /* titres : nettement plus gros que le texte courant, et courts */
  const hauteurs = out
      .filter(bloc => bloc.texte && bloc.h)
      .flatMap(bloc => Array(Math.min(40, bloc.texte.length)).fill(bloc.h))
      .sort((premier, second) => premier - second),
    med = hauteurs[Math.floor(hauteurs.length / 2)] || 0;
  out.forEach(bloc => {
    if (med && bloc.h > med * 1.2 && bloc.texte.length <= 90) bloc.titre = true;
    delete bloc.h;
  });
  return out;
}
/* les paragraphes d'une page : les morceaux de texte se suivent en lignes ; un écart nettement plus grand que
   l'interligne habituel ouvre un paragraphe ; h : la plus grande hauteur de lettre (pour repérer les titres) */
function paragraphesPagePdf(items, out) {
  let ligne = "",
    par = [],
    yPrecedent = null,
    hauteurPrecedente = 0,
    ecart = null,
    hmax = 0;
  const finLigne = () => {
    if (ligne.trim()) par.push(ligne.trim());
    ligne = "";
  };
  /** Termine le paragraphe en cours et le range avec la plus grande hauteur de lettre vue. */
  const finPar = () => {
    finLigne();
    if (par.length) out.push({ texte: textePropre(par.join(" ").replace(/(\w)- (\w)/g, "$1$2")), h: hmax });
    par = [];
    hmax = 0;
  };
  for (const morceau of items) {
    if (morceau.str == null) continue;
    const y = morceau.transform[5],
      h = Math.abs(morceau.transform[3]) || hauteurPrecedente || 10;
    if (yPrecedent != null && Math.abs(y - yPrecedent) > h * 0.4) {
      const ecartLigne = Math.abs(yPrecedent - y);
      finLigne();
      if ((ecart != null && ecartLigne > ecart * 1.45) || ecartLigne > h * 2.2) finPar();
      else if (ecart == null || ecartLigne < ecart) ecart = ecartLigne;
    }
    ligne += morceau.str;
    if (morceau.hasEOL) ligne += " ";
    if (morceau.str.trim()) hmax = Math.max(hmax, h);
    yPrecedent = y;
    hauteurPrecedente = h;
  }
  finPar();
}

export { extraireParagraphes };
