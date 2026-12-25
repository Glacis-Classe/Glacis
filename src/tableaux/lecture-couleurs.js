/* Tableau « Lecture », les couleurs des syllabes et des lettres muettes : celles de Glacis, ou celles que l'enseignant
   choisit.
   Couche : fonctions (tableaux/) ; reçoit l'objet Lecture (tableaux/lecture.js) en premier argument.
   Données : lit et écrit le réglage « teintes » du tableau Lecture (prefs.tableau.lecture, par lecture.regler).
   Accroches : aucune.
   Pourquoi ainsi : ces couleurs servent à l'affichage d'un texte (par des variables CSS) et s'écrivent dans un document
     enregistré : ce sont des couleurs de matériel, qui ne suivent pas le thème. Une couleur trop pâle sur du papier, ou
     deux couleurs trop proches, sont signalées sans être interdites. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").ReglagesDeLecture} ReglagesDeLecture */
/** Les couleurs, « #rrggbb » : première, deuxième et troisième syllabe, lettres muettes.
 *  @typedef {{premiere: string, deuxieme: string, troisieme: string, muettes: string}} TeintesDeLecture */

/** Le nom de chaque couleur dans la fenêtre de choix. @type {ReadonlyArray<[keyof TeintesDeLecture, string]>} */
const NOMS_DES_TEINTES = [
  ["premiere", "1re syllabe"],
  ["deuxieme", "2e syllabe"],
  ["troisieme", "3e syllabe"],
  ["muettes", "Lettres muettes"],
];
const COULEUR_COMPLETE = /^#[0-9a-f]{6}$/i;
/** Le contraste sous lequel une syllabe se lit mal sur du papier blanc, et l'écart sous lequel deux couleurs se confondent. */
const CONTRASTE_LISIBLE = 3,
  ECART_VISIBLE = 90;

/** Les couleurs de Glacis, écrites une seule fois, dans lecture-page.css. @returns {TeintesDeLecture} */
function teintesDeGlacis() {
  const style = getComputedStyle(document.documentElement),
    lire = /** @param {keyof TeintesDeLecture} nom */ nom => style.getPropertyValue(`--lecture-teinte-${nom}`).trim();
  return {
    premiere: lire("premiere"),
    deuxieme: lire("deuxieme"),
    troisieme: lire("troisieme"),
    muettes: lire("muettes"),
  };
}

/** Les couleurs en cours. @param {ReglagesDeLecture} reglages @returns {TeintesDeLecture} */
function teintesDeLecture(reglages) {
  const choisies = Object.entries(reglages.teintes ?? {}).filter(([, teinte]) => COULEUR_COMPLETE.test(teinte));
  return { ...teintesDeGlacis(), ...Object.fromEntries(choisies) };
}

/** Vrai si l'enseignant a choisi ses propres couleurs. @param {ReglagesDeLecture} reglages */
const teintesChoisies = reglages => JSON.stringify(teintesDeLecture(reglages)) !== JSON.stringify(teintesDeGlacis());

/** Donne ces couleurs à une page de lecture (lecture-page.css). @param {HTMLElement} page @param {ReglagesDeLecture} reglages */
function poserLesTeintes(page, reglages) {
  for (const [nom, teinte] of Object.entries(teintesDeLecture(reglages)))
    page.style.setProperty(`--lecture-teinte-${nom}`, teinte);
}

/** Le rouge, le vert et le bleu d'une couleur, de 0 à 255. @param {string} teinte @returns {number[]} */
const composantes = teinte => [1, 3, 5].map(debut => parseInt(teinte.slice(debut, debut + 2), 16));

/** Le contraste d'une couleur sur du papier blanc, de 1 à 21 (norme WCAG). @param {string} teinte */
function contrasteSurBlanc(teinte) {
  const [rouge, vert, bleu] = composantes(teinte).map(composante => {
    const part = composante / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu + 0.05);
}

/** Ce qui gênerait la lecture dans un choix de couleurs. @param {TeintesDeLecture} teintes @param {number} combien les
 *  couleurs de syllabes employées (2 ou 3) @returns {string[]} */
function genesDesTeintes(teintes, combien) {
  const employees = [teintes.premiere, teintes.deuxieme, teintes.troisieme].slice(0, combien),
    genes = [];
  if (employees.some(teinte => contrasteSurBlanc(teinte) < CONTRASTE_LISIBLE))
    genes.push("Une des couleurs est très claire : elle se lira mal sur du papier blanc.");
  const tropProches = employees.some((teinte, rang) =>
    employees.slice(rang + 1).some(autre => {
      const [ecartRouge, ecartVert, ecartBleu] = composantes(teinte).map((part, i) => part - composantes(autre)[i]);
      return Math.hypot(ecartRouge, ecartVert, ecartBleu) < ECART_VISIBLE;
    })
  );
  if (tropProches) genes.push("Deux couleurs se ressemblent beaucoup : les syllabes se distingueront mal.");
  return genes;
}

/** Ce qui gênerait la lecture avec les couleurs en cours. @param {ReglagesDeLecture} reglages @returns {string[]} */
const genesDesCouleurs = reglages => genesDesTeintes(teintesDeLecture(reglages), reglages.couleurs);

/** Les libellés de la liste « Couleurs » : le nom des couleurs de Glacis, un nombre si l'enseignant a choisi les siennes.
 *  @param {ReglagesDeLecture} reglages @returns {Array<[number, string]>} */
function choixDesCouleurs(reglages) {
  const siennes = teintesChoisies(reglages);
  return [
    [2, siennes ? "deux couleurs" : "rouge, bleu"],
    [3, siennes ? "trois couleurs" : "rouge, bleu, vert"],
    [0, "sans couleur"],
  ];
}

/** Ouvre la fenêtre de choix des couleurs ; elles servent au texte affiché et aux documents enregistrés.
 *  @param {Lecture} lecture */
async function choisirLesTeintes(lecture) {
  const depart = teintesDeLecture(lecture.reglages()),
    champs = NOMS_DES_TEINTES.map(
      ([nom, libelle]) =>
        html`<label>${libelle} <input type="color" data-teinte="${nom}" value="${depart[nom]}"></label>`
    );
  const choix = await Dialogue.ouvrir(
    html`<h3>Couleurs des syllabes</h3>
      <div class="lectureTeintes">${champs}</div>
      <p class="lectureTeintesEssai"><span data-essai="premiere">cho</span><span data-essai="deuxieme">co</span><span data-essai="troisieme">la</span><span data-essai="muettes">t</span></p>
      <p class="small" id="lectureTeintesGenes" role="status"></p>
      <div class="boutonsDialogue"><button class="btn" id="lectureTeintesGlacis">${svg("annuler", "iconeSvg iconeDansTexte")}Couleurs de Glacis</button><span style="flex:1"></span><button
        class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`,
    (
      /** @type {HTMLElement} */ dialogue,
      /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<TeintesDeLecture>} */ fermer
    ) => brancherLesTeintes(dialogue, fermer, lecture.reglages().couleurs || 3)
  );
  if (!choix) return;
  lecture.regler(x => (x.teintes = choix));
  Tableau.rendre();
}

/** Les gestes de la fenêtre des couleurs : l'essai et les avertissements suivent chaque choix.
 *  @param {HTMLElement} dialogue @param {(choix: ?TeintesDeLecture) => void} fermer @param {number} combien */
function brancherLesTeintes(dialogue, fermer, combien) {
  const champs = [.../** @type {NodeListOf<HTMLInputElement>} */ (dialogue.querySelectorAll("[data-teinte]"))];
  const glacis = teintesDeGlacis();
  /** Les couleurs des champs. @returns {TeintesDeLecture} */
  const lire = () => ({
    ...glacis,
    ...Object.fromEntries(champs.map(champ => [champ.dataset.teinte, champ.value])),
  });
  /** Montre les couleurs choisies sur le mot d'essai, et ce qui gênerait. */
  const montrer = () => {
    for (const [nom, teinte] of Object.entries(lire())) {
      const essai = $(`[data-essai="${nom}"]`, dialogue);
      if (essai) essai.style.color = teinte;
    }
    elementExige("#lectureTeintesGenes", dialogue).textContent = genesDesTeintes(lire(), combien).join(" ");
  };
  for (const champ of champs) champ.oninput = montrer;
  elementExige("#lectureTeintesGlacis", dialogue).onclick = () => {
    for (const champ of champs) champ.value = glacis[/** @type {keyof TeintesDeLecture} */ (champ.dataset.teinte)];
    montrer();
  };
  elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
  elementExige("[data-ok]", dialogue).onclick = () => fermer(lire());
  montrer();
}

export { teintesDeLecture, poserLesTeintes, genesDesCouleurs, choixDesCouleurs, choisirLesTeintes };
