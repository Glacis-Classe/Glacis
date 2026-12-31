/* Une classe fictive et son cahier journal Word, pour les tests de logique : le vrai fichier de la semaine est écrit dans un
   dossier en mémoire, changé comme on le ferait dans Word, puis relu. Semaine du 2 novembre 2026, jeudi et vendredi. */
import { messages, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { installerLecteurXml, lignesDuCahier, tableauXml } from "./tableau-word.mjs";
import { CAL_DEFAUT, dateDuTexte } from "../../src/calendrier/calendrier.js";
import "../../src/calendrier/calendrier-vue.js"; // redessiné après chaque changement de plan
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { ouvrirWord } from "../../src/coeur/fichiers-word.js";
import { CahierJournal } from "../../src/journee/cahier-journal.js";
import { CahierJournalWord } from "../../src/journee/cahier-journal-word.js";
import { EdtDonnees, planComplet } from "../../src/journee/edt-modele.js";
import { Annuler } from "../../src/preparer/annuler.js";

installerLecteurXml();
EdtDonnees.declarerHistorique(Annuler); // comme preparer/ma-journee.js dans la page
const LUNDI = dateDuTexte("2026-11-02"),
  JOUR = "2026-11-05",
  JEUDI = dateDuTexte(JOUR),
  VENDREDI = dateDuTexte("2026-11-06"),
  NOM = CahierJournalWord.nom(LUNDI),
  HEURE = 3600000;
/** Une activité : titre, heures, matière, et le reste ; son identifiant est son titre. */
const activite = (titre, debut, fin, type = "francais", reste = {}) => ({
  id: titre,
  titre,
  debut,
  fin,
  type,
  ...reste,
});
const SEMAINE_TYPE = [
  activite("Lecture", "08:30", "09:30"),
  activite("Calcul", "09:30", "10:15", "maths"),
  activite("Récréation", "10:15", "10:30", "pause"),
  activite("Dictée", "10:30", "11:30"),
];
/** L'heure donnée au prochain fichier déposé : chacun est plus récent que le précédent. */
let horloge = 0;

/** Une classe dont le dossier est vide, et dont les deux jours suivent la semaine type.
 *  @param {{niveaux?: string[], semaine?: object[]}} [options] */
function classe({ niveaux = ["CP"], semaine = SEMAINE_TYPE } = {}) {
  ModeRemplacant.noter(false);
  relierUnDossier();
  horloge = Date.now() + HEURE;
  Object.assign(Store.memoire, {
    cal: structuredClone(CAL_DEFAUT),
    prefs: {},
    eleves: { liste: ["Alice", "Bruno"], niveaux },
    edt: { jours: { jeudi: structuredClone(semaine), vendredi: structuredClone(semaine) } },
    fiches: { fiches: [] },
    [`jour:${JOUR}`]: { date: JOUR, absents: [] },
  });
  Store.memoire.cj = { jours: {}, imports: {}, bilans: {} };
  messages.length = 0;
}
const chemin = nom => `cahier-journal/${nom}`;
/** Les tableaux d'un cahier du dossier, par titre de jour : { "Jeudi 5 novembre 2026": lignes }. */
async function lireLeWord(nom = NOM) {
  const fichier = await Store.dir.fichier(chemin(nom)).getFile(),
    { zip } = await ouvrirWord(await fichier.arrayBuffer()),
    xml = await zip.texte("word/document.xml"),
    titres = [...xml.matchAll(/<w:t [^>]*>((?:Jeudi|Vendredi) [^<]*)<\/w:t>/g)].map(([, titre]) => titre),
    tableaux = xml.match(/<w:tbl>.*?<\/w:tbl>/gs).map(lignesDuCahier);
  return Object.fromEntries(titres.map((titre, rang) => [titre, tableaux[rang]]));
}
/** Le document Word de ces journées. @param {Record<string, Array<Array<string|object>>>} journees */
const wordDe = journees =>
  CahierJournalWord.paquet(
    Object.entries(journees)
      .map(([titre, lignes]) => CahierJournalWord.paragraphe(titre) + tableauXml(lignes))
      .join("")
  );
/** Donne une date à un cahier du dossier ; sans date, il devient le plus récent. @param {string} nom @param {number} [modif] */
const dater = (nom, modif = (horloge += HEURE)) => (Store.dir.fichier(chemin(nom)).modif = modif);
/** Dépose un cahier dans le dossier, plus récent que tous les autres si on ne donne pas sa date.
 *  @param {string} nom @param {BlobPart} contenu @param {number} [modif] */
function deposer(nom, contenu, modif) {
  Store.dir.poser(chemin(nom), contenu);
  dater(nom, modif);
}
/** Change le jeudi du cahier, comme on le ferait dans Word, et l'enregistre. @param {(lignes: string[][]) => unknown} changer */
async function changerLeWord(changer, nom = NOM) {
  const journees = await lireLeWord(nom),
    [jeudi] = Object.keys(journees);
  deposer(nom, wordDe({ ...journees, [jeudi]: changer(journees[jeudi]) }));
}
/** Le dossier est relu, comme au retour dans Glacis. @returns {Promise<string>} ce que Glacis en dit */
async function relire() {
  messages.length = 0;
  await CahierJournal.scanner();
  return messages.join(" ");
}
/** Le même cahier, choisi par l'enseignant : « Importer un .docx ». @returns {Promise<string>} ce que Glacis en dit */
async function importer(nom = NOM) {
  messages.length = 0;
  await CahierJournal.importerEtRanger(await Store.dir.fichier(chemin(nom)).getFile());
  return messages.join(" ");
}
/** Glacis écrit le cahier de la semaine. */
const creerLeWord = () => CahierJournalWord.ecrire(LUNDI);
const trouver = (titre, date = JEUDI) => planComplet(date).find(candidate => candidate.titre === titre);
const titres = (date = JEUDI) => planComplet(date).map(({ titre }) => titre);
/** Un geste dans Préparer : change des activités du jour, puis l'enregistre. @param {(plan: object[]) => object[] | void} geste */
function preparer(geste, date = JEUDI) {
  const plan = structuredClone(planComplet(date));
  CahierJournal.enregistrerPlan(date, geste(plan) || plan, true);
}
/** Remplit des champs d'une activité, dans Glacis. */
const remplir = (titre, champs, date = JEUDI) =>
  preparer(
    plan =>
      void Object.assign(
        plan.find(candidate => candidate.titre === titre),
        champs
      ),
    date
  );

/** Une classe de CP et CE1 : la lecture est commune, sauf si le CE1 copie. @param {object} [variantesParNiveau] */
const classeDouble = variantesParNiveau =>
  classe({
    niveaux: ["CP", "CE1"],
    semaine: [
      activite("Lecture", "08:30", "09:30", "francais", { lieu: "BCD", variantesParNiveau }),
      activite("Calcul", "09:30", "10:15", "maths"),
    ],
  });
const parNiveau = () => planComplet(JEUDI).map(({ titre, niveau = "Tous" }) => `${titre} ${niveau}`);

export {
  JOUR,
  JEUDI,
  VENDREDI,
  NOM,
  HEURE,
  activite,
  classe,
  classeDouble,
  chemin,
  lireLeWord,
  wordDe,
  dater,
  deposer,
  changerLeWord,
  relire,
  importer,
  creerLeWord,
  trouver,
  titres,
  parNiveau,
  preparer,
  remplir,
};
