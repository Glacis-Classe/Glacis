/* Notice de l'enseignant pour le remplaçant : conversion d'un .docx en page HTML (titres, gras, listes, tableaux), en sections repliables.
   Couche : fonctions (remplacant/). Emploie le socle (esc, lecture des fichiers Office : xlsx-lecture.js). Aucun autre module.
   Données : ne lit ni n'écrit rien : un fichier .docx en entrée, du HTML en sortie (la notice est rangée par mode-remplacant.js).
   Accroches : aucune ; employé par mode-remplacant.js (onglet « Notice de la classe »).
   Pourquoi ainsi : chaque titre de niveau 1 ouvre une section repliable ; les sections qui parlent de besoins particuliers, de PAI ou de
     santé sont repliées et marquées « confidentiel » : le remplaçant les ouvre sciemment. */
import { esc } from "../coeur/page.js";
import { enfantsCorps, lireZip, W_NS } from "../coeur/xlsx-lecture.js";

/* un enfant direct d'un nœud Word, par son nom */
function docxEnfant(noeud, nom) {
  return [...noeud.children].find(enfant => enfant.localName === nom);
}
/* le texte d'un paragraphe : gras, italique, tabulations et sauts de ligne */
function docxRuns(paragraphe) {
  let html = "";
  /** Parcourt les passages de texte d'un nœud, et descend dans ceux qui en contiennent d'autres (liens,
   *  insertions…). */
  const parcourir = noeud => {
    for (const passage of noeud.children) {
      if (passage.localName === "r") {
        const proprietes = docxEnfant(passage, "rPr");
        const gras =
            proprietes && docxEnfant(proprietes, "b") && docxEnfant(proprietes, "b").getAttribute("w:val") !== "0",
          italique =
            proprietes && docxEnfant(proprietes, "i") && docxEnfant(proprietes, "i").getAttribute("w:val") !== "0";
        let texte = "";
        for (const enfant of passage.children) {
          if (enfant.localName === "t") texte += esc(enfant.textContent);
          else if (enfant.localName === "tab") texte += " ";
          else if (enfant.localName === "br") texte += "<br>";
        }
        if (texte)
          html +=
            (gras ? "<b>" : "") + (italique ? "<i>" : "") + texte + (italique ? "</i>" : "") + (gras ? "</b>" : "");
      } else if (["hyperlink", "smartTag", "ins", "sdt", "sdtContent", "fldSimple"].includes(passage.localName))
        parcourir(passage);
    }
  };
  parcourir(paragraphe);
  return html.replace(/<\/b><b>/g, "").replace(/<\/i><i>/g, "");
}
/* un conteneur (corps du document, cellule) : paragraphes, listes à puces, tableaux et cellules encadrées */
function docxBloc(conteneur) {
  let html = "",
    liste = false;
  /** Ferme la liste à puces en cours, s'il y en a une. */
  const fermer = () => {
    if (liste) {
      html += "</ul>";
      liste = false;
    }
  };
  for (const noeud of enfantsCorps(conteneur)) {
    if (noeud.localName === "p") {
      const proprietes = docxEnfant(noeud, "pPr");
      const style = (proprietes && docxEnfant(proprietes, "pStyle")?.getAttribute("w:val")) || "";
      const numerotation = proprietes && docxEnfant(proprietes, "numPr");
      const texteHtml = docxRuns(noeud);
      if (!texteHtml.trim()) {
        fermer();
        continue;
      }
      if (/heading1|titre1/i.test(style)) {
        fermer();
        html += `<h3 class="titreSectionNotice">${texteHtml}</h3>`;
      } else if (/heading2|titre2/i.test(style)) {
        fermer();
        html += `<h4>${texteHtml}</h4>`;
      } else if (numerotation) {
        if (!liste) {
          html += "<ul>";
          liste = true;
        }
        html += `<li>${texteHtml}</li>`;
      } else {
        fermer();
        html += `<p>${texteHtml}</p>`;
      }
    } else if (noeud.localName === "tbl") {
      fermer();
      const lignes = [...noeud.children].filter(enfant => enfant.localName === "tr");
      const encadre =
        lignes.length === 1 && [...lignes[0].children].filter(enfant => enfant.localName === "tc").length === 1;
      if (encadre) {
        html += `<div class="ntBox">${docxBloc([...lignes[0].children].find(enfant => enfant.localName === "tc"))}</div>`;
        continue;
      }
      html +=
        `<table class="ntT">` +
        lignes
          .map(
            rangee =>
              "<tr>" +
              [...rangee.children]
                .filter(enfant => enfant.localName === "tc")
                .map(cellule => `<td>${docxBloc(cellule)}</td>`)
                .join("") +
              "</tr>"
          )
          .join("") +
        "</table>";
    }
  }
  fermer();
  return html;
}
/* découpe en sections : chaque titre de niveau 1 ouvre une section repliable ; les informations confidentielles restent fermées */
function docxSections(html) {
  const parties = html.split(/(?=<h3 class="titreSectionNotice">)/);
  return parties
    .map((partie, i) => {
      if (!partie.startsWith('<h3 class="titreSectionNotice">')) return `<div class="ntIntro">${partie}</div>`;
      const titreHtml = partie.match(/<h3 class="titreSectionNotice">([\s\S]*?)<\/h3>/)[1],
        corps = partie.replace(/<h3 class="titreSectionNotice">[\s\S]*?<\/h3>/, "");
      const conf = /besoins particuliers|confidenti|PAI|santé/i.test(titreHtml + corps.slice(0, 400));
      return `<details class="sectionNotice${conf ? " conf" : ""}"${!conf && i <= 2 ? " open" : ""}><summary>${titreHtml}${conf ? ' <span class="ntConf">confidentiel : vérifiez que le vidéoprojecteur est éteint ou figé avant d\'ouvrir</span>' : ""}</summary>${corps}</details>`;
    })
    .join("");
}
/* ---------- conversion simple d'un .docx en HTML (titres, gras, listes, tableaux) ---------- */
/** Convertit un document Word (.docx, en octets) en HTML : titres, gras, italique, listes, tableaux, cellules encadrées, en sections repliables dont les confidentielles restent fermées. Échoue (« document illisible ») si le fichier n'a pas de texte. */
async function docxVersHtml(octets) {
  const zip = await lireZip(octets);
  const xml = await zip.texte("word/document.xml");
  if (!xml) throw new Error("document illisible");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const body = doc.getElementsByTagNameNS(W_NS, "body")[0];
  return docxSections(docxBloc(body));
}

export { docxVersHtml };
