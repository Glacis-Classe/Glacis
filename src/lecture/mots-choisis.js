/* Mots choisis : ne garder les couleurs et les ponts que sur les mots désignés par l'enseignant, chacun avec sa pose.
   Couche : fonctions (lecture/). Emploie couleurs-du-texte.js.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js, document-colorie.js et la vue « Document » du tableau Lecture
     (tableaux/lecture-document-*.js).
   Pourquoi ainsi : (1) le tri se fait à un seul endroit, entre le découpage et ceux qui l'emploient : l'écran, le PDF, le
     document Word et le document LibreOffice gardent les mêmes mots ; (2) un mot est désigné par son lieu (la page d'un
     PDF, le paragraphe d'un autre document) et son rang dans ce lieu : ni l'agrandissement, ni une correction du découpage
     ne les changent, et un mot écrit deux fois reste deux mots. */
import { couleursDuTexte } from "./couleurs-du-texte.js";

/** @typedef {import("./couleurs-du-texte.js").ReglagesDesCouleurs} ReglagesDesCouleurs */
/** Ce que l'on pose sur un mot. « deux » : couleurs et ponts ; « muettes » : rien que le gris des lettres muettes.
 *  @typedef {"deux" | "couleurs" | "ponts" | "muettes"} NomDePose */
/** Les mots choisis d'un lieu : leur rang, et ce qui est posé dessus. @typedef {Record<number, NomDePose>} MotsDUnLieu */
/** Les mots choisis d'un document, lieu par lieu. @typedef {Record<number, MotsDUnLieu>} MotsChoisis */
/** Un mot du document, tel qu'il peut être choisi. lieu : la page d'un PDF (la première est 1), le rang du paragraphe d'un
 *  autre document ; rang : sa place parmi les mots de ce lieu ; clair : vrai s'il est écrit trop clair, ou sur un fond trop
 *  foncé, pour être colorié. @typedef {{mot: string, lieu: number, rang: number, clair: boolean}} MotDuDocument */

/** Ce que contient chaque pose. @type {Readonly<Record<NomDePose, {couleurs: boolean, ponts: boolean}>>} */
const POSES = Object.freeze({
  deux: { couleurs: true, ponts: true },
  couleurs: { couleurs: true, ponts: false },
  ponts: { couleurs: false, ponts: true },
  muettes: { couleurs: false, ponts: false },
});

/** Les couleurs d'un texte (couleursDuTexte), gardées sur les seuls mots choisis. Sous une pose sans couleurs, l'écriture
 *  garde son encre et les lettres muettes leur gris. @param {string} texte @param {ReglagesDesCouleurs} reglages
 *  @param {?MotsChoisis} [choisis] les mots choisis du document (null : tout le texte est colorié)
 *  @param {?number} [lieu] où est ce texte (null : là où rien ne se choisit, comme un en-tête)
 *  @returns {ReturnType<typeof couleursDuTexte>} */
function couleursDesMotsChoisis(texte, reglages, choisis = null, lieu = null) {
  const enCouleurs = couleursDuTexte(texte, reglages);
  if (!choisis) return enCouleurs;
  const duLieu = (lieu !== null && choisis[lieu]) || {},
    poses = Object.values(duLieu).map(nom => POSES[nom]),
    sansCouleurs = poses.some(({ couleurs }) => !couleurs)
      ? couleursDuTexte(texte, { ...reglages, syllabes: [] })
      : enCouleurs,
    // pour chaque caractère, la pose de son mot
    poseDe = /** @type {Array<(typeof POSES)[NomDePose] | null>} */ (Array(texte.length).fill(null));
  enCouleurs.mots.forEach(({ debut, fin }, rang) => {
    if (duLieu[rang]) poseDe.fill(POSES[duLieu[rang]], debut, fin);
  });
  /** Les syllabes qui gardent leur pont, prises avec ou sans couleurs. @param {boolean} couleurs */
  const avecPont = couleurs =>
    (couleurs ? enCouleurs : sansCouleurs).syllabes.filter(({ debut }) => {
      const pose = poseDe[debut];
      return pose?.ponts && pose.couleurs === couleurs;
    });
  return {
    ...enCouleurs,
    teintes: poseDe.map((pose, place) => pose && (pose.couleurs ? enCouleurs : sansCouleurs).teintes[place]),
    syllabes: [...avecPont(true), ...avecPont(false)],
  };
}

/** Vrai si tous ces mots ont déjà cette pose. @param {MotsChoisis} choisis @param {MotDuDocument[]} mots
 *  @param {NomDePose} pose */
const dejaPoses = (choisis, mots, pose) =>
  mots.length > 0 && mots.every(({ lieu, rang }) => choisis[lieu]?.[rang] === pose);

/** De nouveaux choix : ces mots reçoivent une pose, ou la perdent (null). Les anciens choix ne sont pas touchés : ↶ les
 *  remet. @param {MotsChoisis} choisis @param {MotDuDocument[]} mots @param {?NomDePose} pose @returns {MotsChoisis} */
function changerLesMots(choisis, mots, pose) {
  /** @type {MotsChoisis} */
  const neufs = { ...choisis };
  for (const { lieu, rang } of mots) {
    const duLieu = { ...neufs[lieu] };
    if (pose) duLieu[rang] = pose;
    else delete duLieu[rang];
    neufs[lieu] = duLieu;
    if (!Object.keys(duLieu).length) delete neufs[lieu];
  }
  return neufs;
}

/** Accorde les mots d'un paragraphe affiché à ceux du même paragraphe dans le fichier. L'aperçu d'un document Word ne montre
 *  pas tout (un symbole, un texte déplacé) : les mots du début et de la fin se suivent dans les deux ; entre eux, un mot
 *  sans pareil ne peut pas être choisi (null). @param {string[]} affiches @param {MotDuDocument[]} duFichier
 *  @returns {Array<?MotDuDocument>} */
function accorderLesMots(affiches, duFichier) {
  const accordes = /** @type {Array<?MotDuDocument>} */ (affiches.map(() => null)),
    plusCourt = Math.min(affiches.length, duFichier.length);
  let debut = 0,
    fin = 0;
  while (debut < plusCourt && affiches[debut] === duFichier[debut].mot) {
    accordes[debut] = duFichier[debut];
    debut++;
  }
  while (fin < plusCourt - debut && affiches.at(-1 - fin) === duFichier.at(-1 - fin)?.mot) {
    accordes[affiches.length - 1 - fin] = duFichier[duFichier.length - 1 - fin];
    fin++;
  }
  return accordes;
}

export { POSES, couleursDesMotsChoisis, dejaPoses, changerLesMots, accorderLesMots };
