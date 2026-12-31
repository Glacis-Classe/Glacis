/* La matière et le pictogramme d'une activité, d'après son intitulé : « Dictée de mots » est du français, et sa dictée.
   Couche : fonctions (journee/). Emploie l'arbre des matières, les intitulés des programmes et le socle (temps).
   Données : aucune ; ne lit que le texte reçu.
   Accroches : aucune.
   Pourquoi ainsi : un intitulé recopié du programme est reconnu en entier. Sinon, le premier mot connu donne la matière
     (« Vocabulaire des sciences » est du français), et cette matière donne son domaine le plus précis ; à précision égale,
     le premier nommé (« Dictée et grammaire » : la dictée). Deux exceptions : des mots généraux (rituel, bilan) cèdent à
     tout autre ; lire, écrire ou dicter des nombres est des mathématiques, dont le temps se compte à part. */
import { texteDeRecherche } from "../coeur/temps.js";
import { ARBRE_DES_MATIERES } from "./arbre-des-matieres.js";
import { INTITULES_DES_PROGRAMMES } from "./intitules-des-programmes.js";

/** Des mots de l'arbre, et l'endroit où ils mènent : le type de sa matière, son dessin (dessins-des-matieres.js), sa précision
 *  (0 : la matière ; 1 : un domaine ; 2 : un sous-domaine) ; cedent : seulement si aucun autre mot n'est connu.
 *  @typedef {{type: string, dessin: string, mots: RegExp, precision: number, cedent: boolean}} MotsDeLArbre */
/** @typedef {import("./arbre-des-matieres.js").MatiereDesProgrammes} MatiereDesProgrammes */
/** @typedef {import("./arbre-des-matieres.js").Domaine} Domaine */

/** Les mots d'une matière, d'un domaine ou d'un sous-domaine. @param {string} type @param {number} precision
 *  @param {Omit<MatiereDesProgrammes, "type" | "domaines"> | Domaine} endroit @returns {MotsDeLArbre[]} */
const motsDe = (type, precision, { dessin, mots, motsQuiCedent }) => [
  ...(dessin && mots ? [{ type, dessin, mots, precision, cedent: false }] : []),
  ...(dessin && motsQuiCedent ? [{ type, dessin, mots: motsQuiCedent, precision, cedent: true }] : []),
];

/** L'arbre à plat. Sous un simple intertitre, un sous-domaine vaut un domaine. */
const MOTS_DE_L_ARBRE = ARBRE_DES_MATIERES.flatMap(matiere => [
  ...motsDe(matiere.type, 0, matiere),
  ...matiere.domaines.flatMap(domaine => [
    ...motsDe(matiere.type, 1, domaine),
    ...(domaine.sousDomaines ?? []).flatMap(sousDomaine => motsDe(matiere.type, domaine.dessin ? 2 : 1, sousDomaine)),
  ]),
]);

/** Une activité de langue sur des mathématiques, jusqu'à son complément : « lire et écrire les » dans « Lire et écrire les
 *  nombres ». Ce début s'efface, et la suite donne la matière. */
const LANGUE_AVANT_DES_MATHS = new RegExp(
  "\\b(lire|ecouter|ecrire|copier|dire|lecture|ecriture|dictee|copie|production|vocabulaire|lexique|langage)" +
    "( (et )?(de |d )?(lire|comprendre|resoudre|comparer|ecrire|lecture|ecriture|copie))*" +
    "( (de|des|d|du|en|le|les|un|une|la|l|enonces?|consignes?))*" +
    " (?=(nombres?|chiffres?|calculs?|operations?|additions?|soustractions?|multiplications?|problemes?|l heure|durees?" +
    "|maths|mathematiques?|geometrie|geometriques?|figures|mesures|graphiques?)\\b)"
);

/** Le texte où chercher : minuscules, sans accents ni ponctuation, « œ » en deux lettres. @param {string} titre */
const texteDUnIntitule = titre => texteDeRecherche(titre.replace(/œ/gi, "oe"));

/** Le texte d'un intitulé, sans la langue devant des mathématiques. Une ponctuation les sépare : « Lecture : l'heure du
 *  bain » reste de la lecture ; « Lire, écrire les nombres » est des mathématiques. @param {string} titre */
const texteSansLaLangueDesMaths = titre =>
  titre
    .split(/[:/,;+](?!\s*écri(?:re|ture))|\s[-–—]\s/i)
    .map(morceau => texteDUnIntitule(morceau).replace(LANGUE_AVANT_DES_MATHS, ""))
    .join(" ");

/** Les intitulés des programmes, prêts à comparer → leur type et leur dessin. */
const INTITULES_CONNUS = new Map(
  Object.entries(INTITULES_DES_PROGRAMMES).flatMap(([type, dessins]) =>
    Object.entries(dessins).flatMap(([dessin, intitules]) =>
      intitules.map(intitule => /** @type {const} */ ([texteDUnIntitule(intitule), { type, dessin }]))
    )
  )
);

/** Les endroits de l'arbre dont un mot est dans le texte, avec sa place et sa longueur.
 *  @param {string} texte @param {string} type celui à respecter, ou "" */
const endroitsNommes = (texte, type) =>
  MOTS_DE_L_ARBRE.flatMap(endroit => {
    const trouve = type && endroit.type !== type ? null : endroit.mots.exec(texte);
    return trouve ? [{ endroit, place: trouve.index, longueur: trouve[0].length }] : [];
  });

/** La matière et le dessin d'une activité ; null si rien ne se reconnaît.
 *  @param {string} titre son intitulé @param {string} [type] la matière choisie à la main : ne chercher qu'en elle
 *  @returns {{type: string, dessin: string} | null} */
function reconnaitreLaMatiere(titre, type = "") {
  const texte = texteDUnIntitule(titre),
    intitule = INTITULES_CONNUS.get(texte);
  if (intitule && (!type || intitule.type === type)) return intitule;
  const nommes = endroitsNommes(type ? texte : texteSansLaLangueDesMaths(titre), type),
    [plusTot] = [...nommes].sort(
      (premier, second) =>
        Number(premier.endroit.cedent) - Number(second.endroit.cedent) ||
        premier.place - second.place ||
        second.longueur - premier.longueur ||
        second.endroit.precision - premier.endroit.precision
    );
  if (!plusTot) return null;
  const [choisi] = nommes
    .filter(({ endroit }) => endroit.type === plusTot.endroit.type)
    .sort(
      (premier, second) =>
        second.endroit.precision - premier.endroit.precision ||
        premier.place - second.place ||
        second.longueur - premier.longueur
    );
  return { type: choisi.endroit.type, dessin: choisi.endroit.dessin };
}

export { reconnaitreLaMatiere };
