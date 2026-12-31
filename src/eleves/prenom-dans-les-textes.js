/* Un prénom dans tout le dossier de la classe : les textes écrits par l'enseignant qui le citent, avec leur endroit et quelques
   mots autour, et les copies de fichiers qui le portent encore.
   Couche : fonctions (eleves/). Emploie coeur/, fichiers-du-dossier.js, fichiers-du-navigateur.js, eleves-et-appel.js et
     prenoms-suivis.js ; employé par recherche-d-un-prenom.js, qui le montre.
   Données : lit tout le dossier de la classe, sauf les sauvegardes, puis ce que ce navigateur garde en plus ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : Glacis sait retirer un prénom d'une liste, pas d'une phrase (« Revoir la division avec Emma et Adam »). Il
     cherche donc dans tous les fichiers, sans liste de champs à tenir à jour : un texte oublié d'une liste resterait caché. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { anciens, eleves } from "./eleves-et-appel.js";
import { COPIE_D_UN_AUTRE_POSTE, COPIE_ILLISIBLE, fichiersDuDossier, texteDuFichier } from "./fichiers-du-dossier.js";
import { fichiersDuNavigateur } from "./fichiers-du-navigateur.js";
import { prenomSimplifie } from "./prenoms-suivis.js";

/** Un passage : quelques mots avant le prénom, le prénom tel qu'il est écrit, quelques mots après. @typedef {{avant: string, mot: string, apres: string}} Passage */
/** Un texte qui cite le prénom : son endroit dans Glacis (« Cahier journal »), son jour AAAA-MM-JJ et son titre, s'il en a.
 *  @typedef {Passage & {lieu: string, jour: string, titre: string}} TexteTrouve */
/** Un fichier qui porte le prénom et que Glacis n'emploie pas : la « copie » d'un autre poste, ou un fichier « abîmé » mis de côté ; ou
 *  bien des « données » de la classe qui ne se lisent pas en ce moment, où le prénom est peut-être.
 *  @typedef {{chemin: string, sorte: "copie"|"abime"|"donnees"}} FichierAPart */
/** Ce qu'on a trouvé : les textes, les fichiers à part, et les chemins des fichiers qui n'ont pas été lus.
 *  @typedef {{textes: TexteTrouve[], aPart: FichierAPart[], nonLus: string[]}} RechercheFaite */
/** Où l'on est dans un fichier de données. @typedef {{jour: string, titre: string}} Endroit */

/** Le nombre de lettres montrées de chaque côté du prénom. */
const AUTOUR = 45;
/** Les fichiers dont on sait lire le texte. */
const FICHIER_DE_TEXTE = /\.(json|md|txt|csv|docx|odt|xlsx|ods)$/i;
/** Un fichier d'une appli intégrée qui n'est pas une donnée de la classe : son programme. */
const PROGRAMME_D_APPLI = /^Applis\/[^/]+\/(?!donnees\/)/;
/** La mise en forme qu'un énoncé garde (« <b>7</b> billes ») : elle ne se lit pas. Elle tient sur une ligne : « a<b » puis « c>d » plus
 *  bas n'en sont pas une. */
const BALISE = /<\/?[a-z][^<>\r\n]*>/gi;
/** Un retour à la ligne ou une tabulation, dans un fichier de données lu tel quel : son « n » se collerait au mot qui suit. */
const RETOUR_A_LA_LIGNE = /\\[nrt]/g;
/** Un texte sans sa mise en forme. @param {string} texte */
const sansBalises = texte => texte.replace(BALISE, "");
/** L'endroit de la fiche en cours de l'Atelier : elle n'est dans aucun fichier du dossier, enregistrée ou non. */
const FICHE_EN_COURS = "Atelier, fiche en cours";
/** Ce qui suit l'endroit d'un texte que seul ce navigateur garde. */
const SUR_CET_ORDINATEUR = " (sur cet ordinateur)";
/** Où se voit, dans Glacis, le contenu d'un fichier : le premier motif qui convient. @type {[RegExp, string][]} */
const LIEUX = [
  [/^suivi\/\d/, "Journée"],
  [/^suivi\/fluence/, "Fluence, texte lu"],
  [/^suivi\/remplacement/, "Programme du remplaçant"],
  [/^cahier-journal\/journees/, "Cahier journal"],
  [/^cahier-journal\//, "Cahier journal, fichier Word"],
  [/^calendrier\//, "Calendrier"],
  [/^rapports\//, "Rapport de la semaine"],
  [/^atelier\/fiche-en-cours/, FICHE_EN_COURS],
  [/^atelier\//, "Atelier"],
  [/^preparer\/fiches/, "Fiche de préparation"],
  [/^preparer\/plans-de-classe/, "Plan de classe"],
  [/^preparer\/structure/, "Structure de l'école"],
  [/^reglages\/emploi-du-temps\.json/, "Emploi du temps"],
  [/^reglages\/.*\.xlsx$/, "Emploi du temps, classeur Excel"],
  [/^reglages\/rappels/, "Rappels"],
  [/^reglages\/metiers/, "Métiers"],
  [/^reglages\/eleves/, "Élèves de la classe"],
  [/^reglages\/notice-remplacant/, "Notice du remplaçant"],
  [/^reglages\/.*\.json$/, "Réglages"],
  [/^resultats\/.*\.json$/, "Résultats"],
  [/^resultats\//, "Résultats, classeur Excel"],
  [/^documents\/rituels\//, "Séance de rituels"],
  [/^documents\/tableaux\//, "Tableau enregistré"],
  [/^Applis\//, "Appli de la classe"],
  [/^journal-des-erreurs/, "Journal des erreurs"],
];

/** Un mot tel qu'on le compare : sans accents ni majuscules (dans un autre alphabet, sans majuscules). @param {string} mot */
const motCompare = mot => texteDeRecherche(mot) || mot.toLowerCase();
/** Les mots d'un texte et leur place. @param {string} texte */
const motsPlaces = texte =>
  [...texte.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].map(trouve => ({
    mot: motCompare(trouve[0]),
    debut: trouve.index,
    fin: trouve.index + trouve[0].length,
  }));
/** Les passages d'un texte où le prénom est écrit, en mots entiers. @param {string} texte @param {string} prenom @returns {Passage[]} */
function passages(texte, prenom) {
  const cherches = motsPlaces(prenom).map(({ mot }) => mot),
    mots = motsPlaces(texte);
  if (!cherches.length) return [];
  return mots.flatMap(({ debut }, rang) => {
    if (!cherches.every((mot, decalage) => mots[rang + decalage]?.mot === mot)) return [];
    const { fin } = mots[rang + cherches.length - 1],
      avant = texte.slice(Math.max(0, debut - AUTOUR), debut),
      apres = texte.slice(fin, fin + AUTOUR);
    return {
      avant: (debut > AUTOUR ? "…" : "") + avant,
      mot: texte.slice(debut, fin),
      apres: apres + (fin + AUTOUR < texte.length ? "…" : ""),
    };
  });
}
/** Les passages d'un texte débarrassé de sa mise en forme ; tel quel si le prénom n'y est plus : « 3 <a et Emma> » n'en est pas une.
 *  @param {string} texte @param {string} prenom */
function passagesLisibles(texte, prenom) {
  const lisibles = passages(sansBalises(texte), prenom);
  return lisibles.length ? lisibles : passages(texte, prenom);
}

/** Le jour nommé par un chemin ou par une clé, sinon celui d'avant. @param {string} texte @param {string} jour */
const jourNomme = (texte, jour) => /\d{4}-\d\d-\d\d/.exec(texte)?.[0] ?? jour;
/** Le titre d'un objet, pour le reconnaître (« La soustraction »), sinon celui de l'objet qui le contient.
 *  @param {Record<string, unknown>} objet @param {string} titre */
function titreDe(objet, titre) {
  const trouve = [objet.titre, objet.nom, objet.lib].find(texte => typeof texte === "string" && texte.trim());
  return trouve ? String(trouve) : titre;
}
/** Passe sur tous les textes d'une donnée, clés comprises. @param {unknown} valeur @param {Endroit} endroit
 *  @param {(texte: string, endroit: Endroit) => void} noter @param {Set<string>} connus les prénoms de la classe */
function parcourirLesTextes(valeur, endroit, noter, connus) {
  if (typeof valeur === "string") {
    if (!valeur.startsWith("data:")) noter(valeur, endroit); // une image n'est pas un texte
  } else if (Array.isArray(valeur)) {
    for (const element of valeur) parcourirLesTextes(element, endroit, noter, connus);
  } else if (valeur && typeof valeur === "object") {
    const objet = /** @type {Record<string, unknown>} */ (valeur),
      titre = titreDe(objet, endroit.titre);
    for (const [cle, contenu] of Object.entries(objet)) {
      noter(cle, endroit);
      parcourirLesTextes(
        contenu,
        { jour: jourNomme(cle, endroit.jour), titre: connus.has(cle) ? cle : titre },
        noter,
        connus
      );
    }
  }
}

/** Un texte qui range l'élève sans en parler : son seul prénom, ou deux élèves côte à côte (« Adam|Emma », dans le plan de classe).
 *  Une phrase peut contenir une barre, elle aussi : « Emma | à revoir en lecture » en est une. Sur plusieurs lignes, ce n'est plus
 *  un rangement : une ligne qui n'a que le prénom peut être le titre de ce qui suit.
 *  @param {string} texte @param {Set<string>} noms le prénom cherché et ceux de la classe (prenomSimplifie) */
function rangeSeulementLEleve(texte, noms) {
  const morceaux = sansBalises(texte).split("|");
  return morceaux.length <= 2 && morceaux.every(morceau => noms.has(prenomSimplifie(morceau)));
}
/** Les textes d'un fichier qui citent le prénom : champ par champ dans des données, en un seul texte dans un rapport ou un document (un
 *  prénom composé peut y passer à la ligne).
 *  @param {string} chemin @param {string} contenu @param {string} prenom
 *  @param {boolean} prenomSeul compter aussi un champ qui ne contient que le prénom @returns {TexteTrouve[]} */
function textesDuFichier(chemin, contenu, prenom, prenomSeul) {
  const lieu = LIEUX.find(([motif]) => motif.test(chemin))?.[1] ?? chemin,
    donnees = chemin.endsWith(".json"),
    nom = /** @type {string} */ (chemin.split("/").pop()),
    connus = new Set([...eleves(), ...anciens()]),
    noms = new Set([prenom, ...connus].map(prenomSimplifie)),
    /** @type {TexteTrouve[]} */
    textes = [];
  const noter = (/** @type {string} */ texte, /** @type {Endroit} */ endroit) => {
    const trouves = passagesLisibles(texte, prenom);
    if (!trouves.length || (!prenomSeul && rangeSeulementLEleve(texte, noms))) return;
    for (const passage of trouves) textes.push({ lieu, ...endroit, ...passage });
  };
  const endroit = { jour: jourNomme(nom, ""), titre: donnees ? "" : nom };
  if (donnees) parcourirLesTextes(JSON.parse(contenu), endroit, noter, connus);
  else noter(contenu, endroit);
  return textes;
}
/** Un fichier peut-il citer le prénom ? Réponse rapide, avant de le lire en détail. Un caractère codé (« \u00e9 ») se lit en détail.
 *  @param {string} contenu @param {string} prenom */
const peutCiter = (contenu, prenom) =>
  contenu.includes("\\u") ||
  [contenu, sansBalises(contenu)].some(texte => texteDeRecherche(texte).includes(texteDeRecherche(prenom)));
/** Un fichier où il n'y a rien : créé puis jamais rempli, ou plein de zéros après une coupure de courant. */
const RIEN = /^[\s\0]*$/;
/** Le contenu d'un fichier de données. Celui que la synchronisation est en train de remplacer est relu un peu plus tard ; null s'il
 *  reste illisible, « » s'il ne contient rien. @param {import("./fichiers-du-dossier.js").FichierTrouve} fichier @returns {Promise<string|null>} */
async function contenuLisible(fichier) {
  for (let essai = 0; ; essai++) {
    const contenu = await texteDuFichier(fichier);
    try {
      JSON.parse(contenu);
      return contenu;
    } catch {
      if (essai >= Store.REPRISES.length) return RIEN.test(contenu) ? "" : null;
      await new Promise(fin => setTimeout(fin, Store.REPRISES[essai]));
    }
  }
}
/** Cherche dans un fichier que Glacis n'emploie pas, sans le comprendre : il est peut-être abîmé. @param {string} contenu
 *  @param {string} prenom @param {FichierAPart} fichier @param {RechercheFaite} trouve */
function chercherDansUneCopie(contenu, prenom, fichier, trouve) {
  if (!peutCiter(contenu, prenom)) return;
  if (passagesLisibles(contenu.replace(RETOUR_A_LA_LIGNE, " "), prenom).length) trouve.aPart.push(fichier);
}
/** Ce que seul ce navigateur garde : les textes que le dossier contient aussi, au même endroit, ne se montrent pas deux fois.
 *  @param {TexteTrouve[]} textes @param {TexteTrouve[]} duDossier @returns {TexteTrouve[]} */
function seulementIci(textes, duDossier) {
  const enUn = (/** @type {TexteTrouve} */ { lieu, jour, titre, avant, mot, apres }) =>
      [lieu, jour, titre, avant, mot, apres].join("\n"),
    connus = new Set(duDossier.map(enUn));
  return textes
    .filter(texte => !connus.has(enUn(texte)))
    .map(texte => ({ ...texte, lieu: texte.lieu + SUR_CET_ORDINATEUR }));
}
/** Cherche dans un fichier ; ce qu'on y trouve est ajouté à la recherche.
 *  @param {import("./fichiers-du-dossier.js").FichierTrouve} fichier @param {string} prenom @param {boolean} prenomSeul
 *  @param {RechercheFaite} trouve */
async function chercherDansUnFichier(fichier, prenom, prenomSeul, trouve) {
  const { chemin } = fichier;
  if (COPIE_ILLISIBLE.test(chemin))
    return chercherDansUneCopie(await texteDuFichier(fichier), prenom, { chemin, sorte: "abime" }, trouve);
  if (COPIE_D_UN_AUTRE_POSTE.test(chemin))
    return chercherDansUneCopie(await texteDuFichier(fichier), prenom, { chemin, sorte: "copie" }, trouve);
  const contenu = await (chemin.endsWith(".json") ? contenuLisible(fichier) : texteDuFichier(fichier));
  if (contenu === null) trouve.aPart.push({ chemin, sorte: "donnees" });
  else if (peutCiter(contenu, prenom)) {
    const textes = textesDuFichier(chemin, contenu, prenom, prenomSeul);
    trouve.textes = trouve.textes.concat(fichier.ici ? seulementIci(textes, trouve.textes) : textes);
  }
}
/** Cherche un prénom dans tous les fichiers de la classe, puis dans ce que ce navigateur garde en plus. @param {string} prenom
 *  @param {{prenomSeul: boolean, suivre?: (etape: string) => void}} options prenomSeul : compter aussi un champ qui ne contient que
 *    lui (faux tant que Glacis a des données à ce prénom : l'appel en est plein) @returns {Promise<RechercheFaite>} */
async function chercherDansLesTextes(prenom, { prenomSeul, suivre = () => {} }) {
  const fichiers = [...(await fichiersDuDossier()), ...(await fichiersDuNavigateur())].filter(
      ({ chemin }) => !PROGRAMME_D_APPLI.test(chemin)
    ),
    /** @type {RechercheFaite} */
    trouve = { textes: [], aPart: [], nonLus: [] };
  for (const [rang, fichier] of fichiers.entries()) {
    const { chemin } = fichier;
    if (rang % 25 === 0) suivre(`Fichier ${rang + 1} sur ${fichiers.length}…`);
    if (!FICHIER_DE_TEXTE.test(chemin) && !COPIE_D_UN_AUTRE_POSTE.test(chemin) && !COPIE_ILLISIBLE.test(chemin)) {
      if (!trouve.nonLus.includes(chemin)) trouve.nonLus.push(chemin); // un PDF, une image…
      continue;
    }
    try {
      await chercherDansUnFichier(fichier, prenom, prenomSeul, trouve);
    } catch (erreur) {
      trouve.nonLus.push(chemin); // retiré pendant la recherche, ou archive abîmée
      JournalErreurs.rattrapee(erreur, "chercher un prénom : " + chemin);
    }
  }
  return trouve;
}

export { FICHIER_DE_TEXTE, FICHE_EN_COURS, SUR_CET_ORDINATEUR, chercherDansLesTextes };
