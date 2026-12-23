/* Notice de l'enseignant pour le remplaçant : conversion d'un .docx en page HTML (titres, gras, listes, tableaux), en sections repliables.
   Couche : fonctions (remplacant/). Emploie le socle (esc ; ouverture d'un .docx : fichiers-word.js, enfantsCorps). Aucun autre module.
   Données : ne lit ni n'écrit rien : un fichier .docx en entrée, du HTML en sortie (la notice est rangée par mode-remplacant.js).
   Accroches : aucune ; employé par mode-remplacant.js (onglet « Notice de la classe »).
   Pourquoi ainsi : chaque titre de niveau 1 ouvre une section repliable ; les sections qui parlent de besoins particuliers, de PAI ou de
     santé sont repliées et marquées « confidentiel » : le remplaçant les ouvre sciemment. */
import { enfantsCorps, enfantWord, ouvrirWord } from "../coeur/fichiers-word.js";
import { esc } from "../coeur/page.js";

/** un style du passage (b : gras, i : italique) est actif s'il est présent et pas mis à « 0 »
 *  @param {Element | null | undefined} proprietes @param {string} nom @returns {boolean} */
function styleActif(proprietes, nom) {
  const style = proprietes ? enfantWord(proprietes, nom) : null;
  return !!style && style.getAttribute("w:val") !== "0";
}
/** le texte d'un passage, en HTML : texte échappé, tabulations en espaces, retours à la ligne
 *  @param {Element} passage @returns {string} */
function texteDuPassage(passage) {
  let texte = "";
  for (const enfant of passage.children) {
    if (enfant.localName === "t") texte += esc(enfant.textContent);
    else if (enfant.localName === "tab") texte += " ";
    else if (enfant.localName === "br") texte += "<br>";
  }
  return texte;
}
/** le texte d'un paragraphe : gras, italique, tabulations et sauts de ligne
 *  @param {Element} paragraphe @returns {string} */
function docxRuns(paragraphe) {
  let html = "";
  /** Parcourt les passages de texte d'un nœud, et descend dans ceux qui en contiennent d'autres (liens,
   *  insertions…). @param {Element} noeud */
  const parcourir = noeud => {
    for (const passage of noeud.children) {
      if (passage.localName === "r") {
        const proprietes = enfantWord(passage, "rPr");
        const gras = styleActif(proprietes, "b"),
          italique = styleActif(proprietes, "i");
        const texte = texteDuPassage(passage);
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
/** un conteneur (corps du document, cellule) : paragraphes, listes à puces, tableaux et cellules encadrées
 *  @param {Element} conteneur @returns {string} */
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
      const proprietes = enfantWord(noeud, "pPr");
      const style = (proprietes && enfantWord(proprietes, "pStyle")?.getAttribute("w:val")) || "";
      const numerotation = proprietes && enfantWord(proprietes, "numPr");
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
        html += `<div class="noticeEncadre">${docxBloc(/** @type {Element} */ ([...lignes[0].children].find(enfant => enfant.localName === "tc")))}</div>`;
        continue;
      }
      html +=
        `<table class="noteTitre">` +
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
/** découpe en sections : chaque titre de niveau 1 ouvre une section repliable ; les informations confidentielles restent fermées
 *  @param {string} html @returns {string} */
function docxSections(html) {
  const parties = html.split(/(?=<h3 class="titreSectionNotice">)/);
  return parties
    .map((partie, i) => {
      if (!partie.startsWith('<h3 class="titreSectionNotice">'))
        return `<div class="noticeIntroduction">${partie}</div>`;
      const titreHtml = /** @type {RegExpMatchArray} */ (
          partie.match(/<h3 class="titreSectionNotice">([\s\S]*?)<\/h3>/)
        )[1],
        corps = partie.replace(/<h3 class="titreSectionNotice">[\s\S]*?<\/h3>/, "");
      const conf = /besoins particuliers|confidenti|PAI|santé/i.test(titreHtml + corps.slice(0, 400));
      const avertissementHtml = conf
        ? ' <span class="noticeConfidentiel">confidentiel : vérifiez que le vidéoprojecteur est éteint ou figé avant d\'ouvrir</span>'
        : "";
      return (
        `<details class="sectionNotice${conf ? " conf" : ""}"${!conf && i <= 2 ? " open" : ""}>` +
        `<summary>${titreHtml}${avertissementHtml}</summary>${corps}</details>`
      );
    })
    .join("");
}
/* ---------- conversion simple d'un .docx en HTML (titres, gras, listes, tableaux) ---------- */
/** Convertit un document Word (.docx, en octets) en HTML : titres, gras, italique, listes, tableaux, cellules
 *  encadrées, en sections repliables dont les confidentielles restent fermées. Échoue (« document illisible ») si
 *  le fichier n'a pas de texte. @param {ArrayBuffer} octets @returns {Promise<string>} */
async function docxVersHtml(octets) {
  const { corps } = await ouvrirWord(octets, "document illisible");
  return docxSections(docxBloc(corps));
}

export { docxVersHtml };
