/* Notice de l'enseignant pour le remplaçant : conversion d'un .docx en page HTML (titres, gras, listes, tableaux), en sections repliables.
   Couche : fonctions (remplacant/). Emploie le socle (esc ; ouverture d'un .docx : fichiers-word.js, enfantsCorps). Aucun autre module.
   Données : ne lit ni n'écrit rien : un fichier .docx en entrée, du HTML en sortie (la notice est rangée par notice-rangee.js).
   Accroches : aucune ; employé par notice-rangee.js.
   Pourquoi ainsi : chaque titre de niveau 1 ouvre une section repliable ; celles qui parlent de santé ou de besoins particuliers, où que
     ce soit dans leur texte, sont repliées et marquées « confidentiel » : le remplaçant les ouvre sciemment. Dans le doute, une section
     se replie : un clic de trop vaut mieux qu'un nom affiché à la classe. */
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
/** Ce qui dit qu'une partie de la notice parle de la santé ou des besoins d'un élève : les projets d'accueil et
 *  d'accompagnement (PAI, PAP, PPS, avec ou sans points), un traitement, une maladie courante à l'école. « Traitement de texte » n'en est pas
 *  un. Les accents sont ôtés avant la recherche (parleDeSante). */
const MOTS_DE_SANTE = [
  /\bp\.?(?:a\.?[ip]|p\.?s)s?\b/,
  /\bsantes?\b/,
  /\bbesoins?\s+(?:educatifs?\s+)?particuliers?\b/,
  /\btraitements?\b(?!\s+de\s+textes?)/,
  /\b(?:allerg|asthm|diabet|epilep|handicap|medica|mdph|confidenti)/,
  /\b(?:autis(?:me|te)|dys(?:calcul|lexi|orthograph|phasi|praxi)|orthophon|ppre|tdah|ulis\b)/,
];
/** Vrai si une partie de la notice, lue en entier, parle de la santé ou des besoins d'un élève. Une balise de mise en
 *  forme peut couper un mot, les autres séparent deux textes. @param {string} partieHtml @returns {boolean} */
function parleDeSante(partieHtml) {
  const texte = partieHtml.replace(/<\/?[bi]>/g, "").replace(/<[^>]*>/g, " ");
  const sansAccents = texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return MOTS_DE_SANTE.some(mot => mot.test(sansAccents));
}
/** Une partie de la notice, repliable. Celle qui parle de santé est fermée et le dit.
 *  @param {string} titreHtml @param {string} corps @param {boolean} ouverte ouverte à l'arrivée, si rien ne s'y oppose
 *  @returns {string} */
function partieRepliable(titreHtml, corps, ouverte) {
  const conf = parleDeSante(`${titreHtml}<p>${corps}`),
    avertissementHtml = conf
      ? ' <span class="noticeConfidentiel">confidentiel : vérifiez que le vidéoprojecteur est éteint ou figé avant d\'ouvrir</span>'
      : "";
  return (
    `<details class="sectionNotice${conf ? " conf" : ""}"${ouverte && !conf ? " open" : ""}>` +
    `<summary>${titreHtml}${avertissementHtml}</summary>${corps}</details>`
  );
}
/** découpe en sections : chaque titre de niveau 1 ouvre une section repliable ; les informations confidentielles restent
 *  fermées. Ce qui précède le premier titre se lit d'emblée, sauf s'il parle de santé : il se replie comme une section.
 *  @param {string} html @returns {string} */
function docxSections(html) {
  const parties = html.split(/(?=<h3 class="titreSectionNotice">)/);
  return parties
    .map((partie, i) => {
      if (!partie.startsWith('<h3 class="titreSectionNotice">'))
        return parleDeSante(partie)
          ? partieRepliable("Début de la notice", partie, false)
          : `<div class="noticeIntroduction">${partie}</div>`;
      const titreHtml = /** @type {RegExpMatchArray} */ (
          partie.match(/<h3 class="titreSectionNotice">([\s\S]*?)<\/h3>/)
        )[1],
        corps = partie.replace(/<h3 class="titreSectionNotice">[\s\S]*?<\/h3>/, "");
      return partieRepliable(titreHtml, corps, i <= 2);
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

export { docxSections, docxVersHtml };
