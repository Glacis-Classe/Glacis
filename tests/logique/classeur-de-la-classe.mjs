/* Le classeur Excel des résultats dans un vrai dossier de classe (en mémoire), pour les tests de logique : une classe fictive de
   trois élèves et deux compétences, le vrai stockage, de vrais fichiers .xlsx.

   - relierLaClasse({ evals, competences… }) : un dossier neuf, ses résultats lus, le classeur lié créé ;
   - dansExcel(feuilles => { … }) : ouvre le classeur du dossier, laisse changer ses feuilles, l'enregistre (plus tard) ;
   - sansLignesVides(lignes) : ces lignes telles qu'un tableur les enregistre ;
   - photographier() et remettre(photo) : garder une copie du classeur, la faire revenir (synchronisation, clé USB) ;
   - feuillesDuClasseur() : ce que contient le classeur du dossier ;
   - verrouiller(vrai ou faux) : un tableur tient le classeur ouvert, comme Excel sous Windows (il se lit, il ne s'écrit pas) ;
   - redemarrer() : Glacis est fermé puis rouvert (la mémoire du module s'oublie, le navigateur et le dossier restent). */
import { messages, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import "./xml-de-classeur.mjs";

const { DossierMemoire } = await import("../../src/accompagnement/dossier-en-memoire.js");
const { Dossier } = await import("../../src/coeur/stockage.js");
const { lireXlsx } = await import("../../src/coeur/xlsx-lecture.js");
await import("../../src/calendrier/calendrier.js");
await import("../../src/journee/edt-modele.js");
const { Resultats } = await import("../../src/resultats/resultats.js");
for (const partie of [
  "appreciations",
  "appreciations-ecran",
  "appreciations-redaction",
  "reglages-resultats",
  "resultats-notation",
  "resultats-saisie",
  "resultats-competence",
  "resultats-prenoms",
])
  await import(`../../src/resultats/${partie}.js`);
const { ResultatsExcel, Xlsx } = await import("../../src/resultats/resultats-excel.js");
await import("../../src/resultats/resultats-excel-lecture.js");
await import("../../src/resultats/resultats-excel-fenetre.js");

const CHEMIN = "resultats/resultats.xlsx";
const DEUX_COMPETENCES = [
  { id: "lire", disc: "francais", dom: "Lecture", lib: "Lire des syllabes", prog: "", per: [1] },
  { id: "compter", disc: "maths", dom: "", lib: "Compter jusqu'à 100", prog: "", per: [1] },
];
/** L'heure des fichiers : chaque enregistrement est plus récent que le précédent, même dans la même milliseconde. */
let heure = Date.now();
const plusTard = () => (heure += 60_000);

/** Le fichier du classeur dans le dossier relié. */
const fichierDuClasseur = () => Store.dir.fichier(CHEMIN);
/** Écrit ces octets à la place du classeur, à cette heure. */
function remplacerLeClasseur(octets, modif = plusTard()) {
  Store.dir.poser(CHEMIN, octets);
  fichierDuClasseur().modif = modif;
}
/** Relie une classe neuve et crée son classeur. @param {object} [resultats] ce qui change dans ses résultats */
async function relierLaClasse(resultats = {}) {
  verrouiller(false);
  relierUnDossier({
    "reglages/eleves.json": { liste: ["Alice", "Bruno", "Chloé"], horsTirage: [] },
    "resultats/resultats.json": {
      ...{ competences: DEUX_COMPETENCES, evals: {}, note: 0, niveaux: null, appr: {}, lsu: {} },
      ...resultats,
    },
  });
  Dossier.donneesLues = true;
  await Store.charger(["eleves", "resultats", "cal"]);
  await ResultatsExcel.ecrire(true);
  messages.length = 0;
}
/** Ce que le classeur du dossier contient : nom de feuille → lignes. */
const feuillesDuClasseur = async () => lireXlsx(await fichierDuClasseur().blob.arrayBuffer());
/** Les lignes comme un tableur les enregistre : une ligne entièrement vide n'est pas écrite, elle manque. */
function sansLignesVides(lignes) {
  const ecrites = [];
  for (const [rang, ligne] of lignes.entries())
    if (ligne?.some(valeur => valeur ?? "")) ecrites[rang] = Array.from(ligne, valeur => valeur ?? "");
  return ecrites;
}
/** Ouvre le classeur, laisse « changer » modifier ses feuilles, puis l'enregistre comme le ferait un tableur. */
async function dansExcel(changer, octets = null) {
  const feuilles = await lireXlsx(octets ?? (await fichierDuClasseur().blob.arrayBuffer()));
  changer(feuilles);
  const enregistre = Xlsx.creer(
    Object.entries(feuilles).map(([nom, lignes]) => ({ nom, lignes: sansLignesVides(lignes) }))
  );
  remplacerLeClasseur(await enregistre.arrayBuffer());
}
/** Vrai : écrire le classeur échoue, comme quand Excel le tient ouvert. */
let verrouille = false;
const verrouiller = tenu => (verrouille = tenu);
const ouvrirEnEcriture = Object.getPrototypeOf(new DossierMemoire("").fichier("essai", true)).createWritable;
/** Ouvre un fichier en écriture, sauf le classeur quand un tableur le tient ; une fois écrit, il est le plus récent. */
Object.getPrototypeOf(new DossierMemoire("").fichier("essai", true)).createWritable = async function () {
  if (verrouille && this.name === "resultats.xlsx")
    throw new DOMException("ouvert ailleurs", "NoModificationAllowedError");
  const ecriture = await ouvrirEnEcriture.call(this);
  const fermer = ecriture.close;
  ecriture.close = async () => {
    await fermer.call(ecriture);
    this.modif = plusTard();
  };
  return ecriture;
};
/** Une copie du classeur tel qu'il est, à faire revenir plus tard avec `remettre`. */
const photographier = async () => ({
  octets: await fichierDuClasseur().blob.arrayBuffer(),
  modif: fichierDuClasseur().modif,
});
const remettre = photo => remplacerLeClasseur(photo.octets, photo.modif);
/** Glacis est fermé puis rouvert : le même dossier est relié à nouveau, et rien de la séance d'avant n'est gardé. */
function redemarrer() {
  clearTimeout(ResultatsExcel.minuterie);
  const dossier = new DossierMemoire("Glacis");
  dossier.contenu = Store.dir.contenu;
  Store.retablir({ dir: dossier });
}

export {
  CHEMIN,
  dansExcel,
  feuillesDuClasseur,
  fichierDuClasseur,
  messages,
  photographier,
  redemarrer,
  relierLaClasse,
  remettre,
  remplacerLeClasseur,
  Resultats,
  ResultatsExcel,
  sansLignesVides,
  Store,
  verrouiller,
  Xlsx,
};
