/* Le pictogramme d'une activité de l'emploi du temps : celui choisi à la main, sinon celui que donnent son titre et sa matière.
   Couche : fonctions (journee/). Emploie la reconnaissance des matières, le modèle (typesActivites) et le socle ; employé
     partout où une activité se dessine (journee/, preparer/).
   Données : aucune écriture ici. Dans une activité, « icone » n'est écrit que si l'enseignant a choisi le pictogramme.
   Accroches : aucune ; ajoute les dessins des matières à la bibliothèque (declarerIcones).
   Pourquoi ainsi : un pictogramme deviné se calcule à l'affichage. Il suit donc le titre, et un emploi du temps déjà écrit
     profite des nouveaux dessins. Avant, l'icône devinée était enregistrée : elle se reconnaît par l'ancienne règle
     (indices-des-matieres.js), et tout ce qui en diffère est un choix de l'enseignant, gardé. */
import { declarerIcones, ICONES } from "../coeur/icones.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { DESSINS_DES_MATIERES } from "./dessins-des-matieres.js";
import { TYPES_BASE, typesActivites } from "./edt-modele.js";
import { INDICES_DES_MATIERES } from "./indices-des-matieres.js";
import { reconnaitreLaMatiere } from "./reconnaitre-la-matiere.js";

/** Ce qu'il faut d'une activité (ou de son autre contenu en semaine B) pour la dessiner.
 *  @typedef {{titre?: string, type?: string, icone?: string, modifType?: boolean}} ActiviteADessiner */

/** Une matière de base telle que Glacis la donne, avant tout changement de l'enseignant ; rien pour une matière créée.
 *  @param {string} type @returns {{icone: string, iconeDAvant: string} | undefined} */
const typeDOrigine = type => /** @type {Record<string, {icone: string, iconeDAvant: string}>} */ (TYPES_BASE)[type];

/** Le nom d'un dessin de matière dans la bibliothèque : « matiere-dictee ». @param {string} dessin */
const nomDuPictogramme = dessin => "matiere-" + dessin;
declarerIcones(
  Object.fromEntries(Object.entries(DESSINS_DES_MATIERES).map(([dessin, trace]) => [nomDuPictogramme(dessin), trace]))
);

/** Le pictogramme d'une activité dont ni le titre ni la matière ne disent rien. */
const PICTOGRAMME_INCONNU = nomDuPictogramme("etoile");

/** L'icône que l'ancienne règle donnait à un titre, et sa matière ; null si elle n'en reconnaissait aucune.
 *  @param {string} titre @returns {{type: string, icone: string} | null} */
function iconeDAvant(titre) {
  const normal = texteDeRecherche(titre),
    indice = INDICES_DES_MATIERES.find(([mots]) => mots.test(normal));
  if (!indice) return null;
  const [, type, icone] = indice;
  return { type, icone: typeof icone === "function" ? icone(normal) : icone };
}

/** L'icône générale d'une matière : celle d'aujourd'hui, ou celle d'avant. @param {string} type @param {string} icone */
const estCelleDeLaMatiere = (type, icone) =>
  icone === typesActivites()[type]?.icone || icone === typeDOrigine(type)?.iconeDAvant;

/** Le pictogramme choisi à la main pour cette activité ; "" s'il est automatique.
 *  @param {ActiviteADessiner | undefined | null} activite @returns {string} */
function pictogrammeChoisi(activite) {
  const { icone = "", titre = "", type = "" } = activite ?? {};
  if (!ICONES[icone]) return "";
  if (icone.startsWith(nomDuPictogramme(""))) return icone;
  if (icone === "etoile" || estCelleDeLaMatiere(type, icone)) return "";
  const avant = iconeDAvant(titre);
  return avant?.type === type && avant.icone === icone ? "" : icone;
}

/** Le pictogramme d'une activité dans une matière créée par l'enseignant : le domaine que dit son titre (« Le temps » en
 *  « Histoire et géographie ») ; un titre qui ne dit rien de plus que la matière a l'icône choisie pour elle.
 *  @param {string} titre @param {{nom: string, icone: string}} matiere @returns {string} */
function pictogrammeDansUneMatiereCreee(titre, { nom, icone }) {
  const deLaMatiere = reconnaitreLaMatiere(nom),
    duTitre = deLaMatiere && reconnaitreLaMatiere(titre, deLaMatiere.type);
  return duTitre && duTitre.dessin !== deLaMatiere.dessin ? nomDuPictogramme(duTitre.dessin) : icone;
}

/** « Rituel » n'a pas été choisi : aucune matière n'avait été reconnue. Son ancienne icône, enregistrée, dit le contraire.
 *  @param {ActiviteADessiner | undefined | null} activite une activité du type « rituel » */
const estRituelFauteDeMieux = activite => !activite?.modifType && activite?.icone !== TYPES_BASE.rituel.iconeDAvant;

/** Le pictogramme que donnent le titre et la matière. La matière commande : le titre n'y choisit qu'un domaine. Une
 *  activité sans matière connue (« Rituel », faute de mieux) prend le dessin de son titre.
 *  @param {ActiviteADessiner | undefined | null} activite @returns {string} */
function pictogrammeAutomatique(activite) {
  const { titre = "", type = "" } = activite ?? {},
    fauteDeMieux = type === "rituel" && estRituelFauteDeMieux(activite),
    matiere = typesActivites()[type];
  if (matiere && !(type in TYPES_BASE)) return pictogrammeDansUneMatiereCreee(titre, matiere);
  const reconnu = reconnaitreLaMatiere(titre, fauteDeMieux ? "" : type),
    duTitre = reconnu ? nomDuPictogramme(reconnu.dessin) : "";
  if (!duTitre) return (!fauteDeMieux && matiere?.icone) || PICTOGRAMME_INCONNU;
  // un titre qui ne dit que la matière prend son icône, que l'enseignant a pu changer (feuille « Types » du classeur Excel)
  return duTitre === typeDOrigine(type)?.icone ? matiere.icone : duTitre;
}

/** Le pictogramme à dessiner pour une activité, à donner à svg() (coeur/icones.js).
 *  @param {ActiviteADessiner | undefined | null} activite @returns {string} */
const pictogrammeDuCreneau = activite => pictogrammeChoisi(activite) || pictogrammeAutomatique(activite);

/** Change le titre ou la matière d'une activité sans perdre le pictogramme choisi à la main ; un pictogramme automatique
 *  enregistré autrefois est retiré, il se calcule. @template {ActiviteADessiner} Activite
 *  @param {Activite} activite celle à changer @param {Partial<ActiviteADessiner>} changement @returns {Activite} la même */
function changerLaMatiere(activite, changement) {
  poserLePictogramme(activite, pictogrammeChoisi(activite));
  return Object.assign(activite, changement);
}

/** Écrit le pictogramme choisi à la main, ou revient à l'automatique ("").
 *  @param {ActiviteADessiner} activite @param {string} choisi */
function poserLePictogramme(activite, choisi) {
  if (choisi) activite.icone = choisi;
  else delete activite.icone;
}

export {
  nomDuPictogramme,
  iconeDAvant,
  pictogrammeChoisi,
  pictogrammeAutomatique,
  pictogrammeDuCreneau,
  changerLaMatiere,
  poserLePictogramme,
};
