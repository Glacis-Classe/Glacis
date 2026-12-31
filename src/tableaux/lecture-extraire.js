/* Lecture, extraction du texte : les paragraphes d'un document Word (.docx), LibreOffice (.odt), PDF ou texte (.txt, .md),
   avec leurs titres et leurs sauts de page, pour le tableau « Lecture » (tableaux/lecture.js).
   Couche : fonctions (tableaux/) ; lit les PDF par documents/documents.js (Pdf), ouvre les .docx par
     coeur/fichiers-word.js (ouvrirWord), les .odt par coeur/fichiers-odt.js (ouvrirOdt).
   Données : rien d'écrit : lit le fichier donné.
   Accroches : aucune.
   Pourquoi ainsi : sorti de Lecture.extraire() (181 lignes), sans rien changer à la lecture : un
     format par fonction, et pour Word un paragraphe par appel (paraWord). Rend une liste de paragraphes
     { texte, titre?, centre?, page? } que Lecture.tasser() resserre ensuite. */
import { ouvrirOdt } from "../coeur/fichiers-odt.js";
import { attributWord, enfantWord, ouvrirWord } from "../coeur/fichiers-word.js";
import { Pdf } from "../documents/documents.js";
import { VIDE_DANS_UN_MOT } from "../lecture/couleurs-du-texte.js";

/** Un paragraphe lu dans un document : son texte, puis ce qu'on en sait (titre, centré, page, saut de page, gras, hauteur
 *  des lettres) selon le format. @typedef {{ texte: string, titre?: boolean, centre?: boolean, page?: number,
 *  saut?: boolean, gras?: boolean, h?: number }} Paragraphe */

/** Espaces insécables et tabulations ramenés à une espace simple, comme dans le texte affiché ; un mot aux ponts séparés
 *  redevient entier.
 *  @param {string} texte @returns {string} */
const textePropre = texte =>
  texte
    .replace(VIDE_DANS_UN_MOT, "")
    .normalize("NFKC")
    .replace(/ | /g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();

/** Les paragraphes d'un document, selon son extension.
 *  @param {File} fichier document Word, LibreOffice, PDF ou texte
 *  @returns {Promise<Paragraphe[]>} paragraphes { texte, titre?, centre?, page? }, dans l'ordre du document
 *  @throws {Error} document illisible ou format non pris en charge (le message est montré à l'enseignant) */
async function extraireParagraphes(fichier) {
  const nom = fichier.name || "",
    ext = (nom.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (ext === "docx") return paragraphesWord(await ouvrirWord(await fichier.arrayBuffer()));
  if (ext === "odt") return paragraphesOdt((await ouvrirOdt(await fichier.arrayBuffer())).contenu);
  if (ext === "pdf") return paragraphesPdf(await Pdf.ouvrir(await fichier.arrayBuffer()));
  if (ext === "txt" || ext === "md")
    return (await fichier.text()).split(/\r?\n/).map(ligne => ({ texte: textePropre(ligne.replace(/^#+\s*/, "")) }));
  throw new Error("format non pris en charge (Word .docx, LibreOffice .odt, PDF ou texte)");
}

/* ---------- Word ---------- */
/** Une propriété Word est active quand son nœud existe et que sa valeur n'est pas « 0 », « false » ni « none ».
 *  @param {Element | null | undefined} n @returns {boolean} */
const actifW = n =>
  !!n && !(/** @type {(string | null)[]} */ (["0", "false", "none"]).includes(attributWord(n, "val")));

/** Lit les paragraphes d'un document Word (.docx) : titres, gras, centrage, sauts de page.
 *  @param {{ arbre: Document, corps: Element }} document le document ouvert par ouvrirWord @returns {Paragraphe[]} */
function paragraphesWord({ arbre, corps }) {
  /** @type {Paragraphe[]} */
  const out = [];
  corpsWord(corps || arbre.documentElement, out);
  /* titres « en gras » seulement s'ils restent rares (sinon tout le texte est en gras) */
  const nombreTx = out.filter(bloc => bloc.texte).length,
    nombreGras = out.filter(bloc => bloc.gras).length;
  out.forEach(bloc => {
    if (bloc.gras && nombreGras <= Math.max(2, nombreTx * 0.35)) bloc.titre = true;
    delete bloc.gras;
  });
  return numeroterPages(out);
}
/** Les paragraphes d'un bloc (corps du document, tableau, zone de texte), dans l'ordre : ils s'ajoutent à « out ».
 *  @param {Element} x @param {Paragraphe[]} out */
function corpsWord(x, out) {
  for (const enfant of x.children) {
    if (enfant.localName === "p") paraWord(enfant, out);
    else if (!["sectPr", "pPr", "rPr", "tblPr", "tblGrid", "trPr", "tcPr"].includes(enfant.localName))
      corpsWord(enfant, out);
  }
}
/** Un paragraphe : le texte des « runs », les sauts de page (\f), puis ses zones de texte à part.
 *  @param {Element} paragraphe @param {Paragraphe[]} out */
function paraWord(paragraphe, out) {
  const pPr = enfantWord(paragraphe, "pPr"),
    style = attributWord(enfantWord(pPr, "pStyle"), "val") || "",
    centre = /center/.test(attributWord(enfantWord(pPr, "jc"), "val") || "");
  /* texte : le texte lu ; n : ses lettres ; lettresEnGras : celles en gras ; zones : zones de texte rencontrées */
  /** @type {CumulDeParagraphe} */
  const cumul = { texte: actifW(enfantWord(pPr, "pageBreakBefore")) ? "\f" : "", n: 0, lettresEnGras: 0, zones: [] };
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
/** Ce que marcherWord cumule dans un paragraphe : le texte lu, ses lettres, celles en gras, les zones de texte vues.
 *  @typedef {{ texte: string, n: number, lettresEnGras: number, zones: Element[] }} CumulDeParagraphe */
/** Le texte d'un passage (« run ») est en gras. @param {Element} passage @returns {boolean} */
const grasWord = passage => {
  const proprietes = enfantWord(passage, "rPr");
  return actifW(enfantWord(proprietes, "b")) || actifW(enfantWord(proprietes, "bCs"));
};
/** Parcourt un paragraphe ; passage : le « run » en cours (pour savoir si son texte est en gras).
 *  @param {Element} x @param {Element | null} passage @param {CumulDeParagraphe} cumul */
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
    else if (nomLocal === "br") cumul.texte += attributWord(enfant, "type") === "page" ? "\f" : "\n";
    else if (nomLocal === "cr") cumul.texte += "\n";
    else if (nomLocal === "lastRenderedPageBreak") cumul.texte += "\f";
    else marcherWord(enfant, nomLocal === "r" ? enfant : passage, cumul);
  }
}
/** Numérotation des pages : un saut ne compte que s'il y a eu du texte depuis le précédent.
 *  @param {Paragraphe[]} out @returns {Paragraphe[]} */
function numeroterPages(out) {
  /** @type {Paragraphe[]} */
  const resultat = [];
  let numero = 1,
    texteVu = false;
  for (const paragraphe of out) {
    if (paragraphe.saut) {
      if (texteVu) {
        numero++;
        resultat.push({ texte: "", page: numero });
        texteVu = false;
      }
      continue;
    }
    resultat.push(paragraphe);
    if (paragraphe.texte.trim()) texteVu = true;
  }
  return resultat;
}

/* ---------- LibreOffice ---------- */
/** @param {Document} contenu la page de texte du .odt ouvert @returns {Paragraphe[]} */
function paragraphesOdt(contenu) {
  /** @type {Paragraphe[]} */
  const out = [];
  for (const noeud of contenu.getElementsByTagName("*"))
    if ((noeud.localName === "p" || noeud.localName === "h") && noeud.namespaceURI?.includes("text"))
      out.push({ texte: textePropre(texteOdt(noeud)), titre: noeud.localName === "h" });
  return out;
}
/** Le texte d'un paragraphe LibreOffice : espaces répétées (text:s), tabulations, retours à la ligne.
 *  @param {Element} n @returns {string} */
function texteOdt(n) {
  let texte = "";
  for (const enfant of /** @type {NodeListOf<Element>} */ (n.childNodes)) {
    if (enfant.nodeType === 3) texte += enfant.nodeValue;
    else if (enfant.localName === "s") texte += " ".repeat(+(enfant.getAttribute("text:c") || 1));
    else if (enfant.localName === "tab") texte += " ";
    else if (enfant.localName === "line-break") texte += "\n";
    else if (!["p", "h"].includes(enfant.localName)) texte += texteOdt(enfant);
  }
  return texte;
}

/* ---------- PDF (40 pages au plus) ---------- */
/** Un morceau de texte d'une page, tel que pdf.js le rend.
 *  @typedef {{ str?: string | null, transform: number[], hasEOL?: boolean }} MorceauDePdf */
/** @typedef {{ getTextContent(): Promise<{ items: MorceauDePdf[] }> }} PageDePdf */
/** @param {{ numPages: number, getPage(numero: number): Promise<PageDePdf>, destroy(): void }} pdf le document ouvert par Pdf.ouvrir
 *  @returns {Promise<Paragraphe[]>} */
async function paragraphesPdf(pdf) {
  /** @type {Paragraphe[]} */
  const out = [],
    max = Math.min(pdf.numPages, 40);
  for (let k = 1; k <= max; k++) {
    const page = await pdf.getPage(k),
      contenu = await page.getTextContent();
    paragraphesPagePdf(contenu.items, out);
    if (k < max) out.push({ texte: "", page: k + 1 });
  }
  if (pdf.numPages > max) out.push({ texte: `(les ${pdf.numPages - max} dernières pages ne sont pas affichées)` });
  Pdf.fermer(pdf);
  if (!out.some(paragraphe => paragraphe.texte))
    throw new Error("ce PDF ne contient pas de texte (c'est peut-être une image scannée)");
  /* titres : nettement plus gros que le texte courant, et courts */
  const hauteurs = out
      .filter(bloc => bloc.texte && bloc.h)
      .flatMap(bloc => Array(Math.min(40, bloc.texte.length)).fill(bloc.h))
      .sort((premier, second) => premier - second),
    med = hauteurs[Math.floor(hauteurs.length / 2)] || 0;
  out.forEach(bloc => {
    if (med && (bloc.h ?? 0) > med * 1.2 && bloc.texte.length <= 90) bloc.titre = true;
    delete bloc.h;
  });
  return out;
}
/** Les paragraphes d'une page : les morceaux de texte se suivent en lignes ; un écart nettement plus grand que
 *  l'interligne habituel ouvre un paragraphe ; h : la plus grande hauteur de lettre (pour repérer les titres).
 *  @param {MorceauDePdf[]} items les morceaux de texte de pdf.js
 *  @param {Paragraphe[]} out */
function paragraphesPagePdf(items, out) {
  let ligne = "",
    /** @type {string[]} */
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
