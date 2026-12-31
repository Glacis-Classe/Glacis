/* Grille horaire de Préparer : écrire un geste. Le code d'abord s'il faut le demander, puis le calcul sur la liste telle
   qu'elle est à ce moment-là, puis l'écriture, sans pause entre plusieurs jours.
   Couche : fonctions (preparer/). Fonctions libres, employées par les gestes, les bandes, les ajouts et le panneau de la
     grille (edt-grille-*.js) ; emploie Annuler et l'activité affichée (journee/activite-affichee.js).
   Données : n'écrit rien elle-même : chaque colonne fournit lire() et ecrire(nv, msg) (preparer/ma-journee.js).
   Accroches : aucune.
   Pourquoi ainsi : un autre poste peut changer l'emploi du temps pendant que l'on tape le code, ou entre l'écriture de deux
     jours. Un plan calculé avant cette attente effacerait ce changement ; calculé après, il en tient compte. */
import { Code } from "../coeur/code-protection.js";
import {
  aGardeSaPlace,
  direQueCelaAChange,
  direQuElleNEstPlusLa,
  rangDeLActiviteAffichee,
} from "../journee/activite-affichee.js";
import { EMPLOI_DU_TEMPS } from "../journee/code-emploi-du-temps.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { Annuler } from "./annuler.js";
import { Preparer } from "./preparer.js";
import { montrerLAutreTexte, rendreLeTexte } from "./texte-rendu.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").ColonneDeGrille} ColonneDeGrille */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** @typedef {import("./edt-grille-panneau.js").ContextePanneau} ContextePanneau */
/** Un changement de l'activité ouverte dans le panneau : l'activité et la liste copiées, à modifier ; false : il ne peut
 *  pas se faire, rien n'est écrit. @typedef {(creneau: Creneau, copie: Creneau[]) => unknown} ChangementDActivite */
/** Ce que dit « Annuler » d'un changement : un texte, ou ce qui l'écrit une fois l'activité changée.
 *  @typedef {string | ((creneau: Creneau) => string)} MessageDuChangement */
/** Ce qu'il faut savoir d'un changement : le champ et le texte tapés (rendus si l'activité n'existe plus) ; memePlace : il
 *  ne vaut que si l'activité est encore où le panneau la montre.
 *  @typedef {{champ?: string, texte?: string, memePlace?: boolean}} NatureDuChangement */

/** Le code qui protège l'emploi du temps, s'il est à demander maintenant ; null : rien à attendre.
 *  @returns {Promise<boolean>|null} */
function codeDeLEmploiDuTemps() {
  return Code.permet() ? null : Code.exiger(EMPLOI_DU_TEMPS);
}

/** Le geste peut-il s'écrire ? Il est vérifié, puis le code est demandé s'il le faut, puis il est vérifié de nouveau : un
 *  autre poste a pu changer la liste pendant ce temps. Le plan se calcule après cette réponse.
 *  @param {ColonneDeGrille[]} colonnes celles où il écrit @param {() => boolean} [valable] vrai si le geste vaut encore ;
 *  sinon, elle dit elle-même pourquoi @returns {Promise<boolean>} */
async function peutEcrire(colonnes, valable = () => true) {
  if (!valable()) return false;
  const demande = colonnes.find(({ demanderLeCode }) => demanderLeCode)?.demanderLeCode?.();
  return !demande || ((await demande) && valable());
}

/** Écrit plusieurs jours en un seul geste d'« Annuler ». Tous partent ensemble : attendre la fin du premier laisserait le
 *  temps à un autre poste de changer le second. @param {{colonne: ColonneDeGrille, plan: Creneau[]}[]} jours
 *  @param {string} message @returns {Promise<unknown>} */
function ecrireEnsemble(jours, message) {
  return Annuler.lot(Annuler.texte(message), () =>
    Promise.all(jours.map(({ colonne, plan }) => colonne.ecrire(plan, message)))
  );
}

/** Une activité telle que le panneau la connaît : telle qu'il l'a dessinée, plus ce qu'il vient lui-même d'y changer. Il ne
 *  se redessine pas sous les doigts : sans cela, une heure changée puis « Scinder » passeraient pour le geste d'un autre poste.
 *  @template {Creneau} Activite @param {ContextePanneau} contexte @param {Activite} activite @returns {Activite} */
const telleQueConnue = ({ changesIci }, activite) => ({ ...activite, ...changesIci.get(activite.id || "") });

/** L'activité ouverte dans le panneau, telle qu'il la connaît : son identifiant peut dater d'après le dessin.
 *  @param {ContextePanneau} contexte @returns {Creneau} */
const activiteConnue = contexte =>
  telleQueConnue(contexte, { ...contexte.creneau, id: contexte.creneau.id || contexte.selection.id });

/** Retient ce que ce panneau change, dans l'activité ouverte et dans celles qu'il décale. @param {ContextePanneau} contexte
 *  @param {Creneau[]} avant la liste avant le changement @param {Creneau[]} apres la liste qui va s'écrire */
function noterLesChangements({ changesIci }, avant, apres) {
  for (const activite of apres) {
    const ancienne = activite.id && avant[rangDeLActiviteAffichee(avant, activite)];
    if (!activite.id || !ancienne) continue;
    const champs = /** @type {(keyof Creneau)[]} */ (Object.keys({ ...ancienne, ...activite })).filter(
      champ => JSON.stringify(ancienne[champ]) !== JSON.stringify(activite[champ])
    );
    const changes = Object.fromEntries(champs.map(champ => [champ, activite[champ]]));
    changesIci.set(activite.id, { ...changesIci.get(activite.id), ...changes });
  }
}

/** Les textes d'une activité que deux postes peuvent écrire en même temps. @type {(keyof Creneau)[]} */
const SES_TEXTES = ["titre", "detail", "lieu", "intervenant", "contenu", "materiel"];

/** Le texte tapé ici remplace-t-il celui qu'un autre poste vient d'écrire dans le même champ ? L'écran le montre alors.
 *  @param {Creneau} affichee l'activité telle que le panneau la connaît @param {Creneau} avant telle qu'elle était dans la
 *  liste @param {Creneau} apres telle qu'on va l'écrire @param {string} [champ] le nom du champ à l'écran */
function montrerLeTexteRemplace(affichee, avant, apres, champ = "Titre") {
  const remplace = SES_TEXTES.find(
    texte => avant[texte] && avant[texte] !== affichee[texte] && avant[texte] !== apres[texte]
  );
  if (remplace) montrerLAutreTexte(champ, String(avant[remplace]));
}

/** L'activité du panneau n'existe plus : ce qui vient d'y être tapé est rendu, et le panneau se ferme.
 *  @param {GrilleEntiere} grille @param {ContextePanneau} contexte @param {NatureDuChangement} nature */
function fermerLePanneauPerime(grille, { creneau, selection }, { champ = "", texte = "" }) {
  if (texte) rendreLeTexte(creneau, champ, texte);
  else direQuElleNEstPlusLa(creneau);
  if (grille.selection === selection) grille.fermer();
  Preparer.plusTard();
}

/** Change l'activité ouverte dans le panneau, retrouvée dans la liste telle qu'elle est maintenant, puis l'enregistre.
 *  Sans code à demander, tout se fait d'un trait : la fermeture du panneau enregistre ainsi le champ que l'on quitte.
 *  @param {GrilleEntiere} grille @param {ContextePanneau} contexte @param {ChangementDActivite} changer
 *  @param {MessageDuChangement} [message] @param {NatureDuChangement} [nature] @returns {Promise<unknown>} */
async function changerLActivite(grille, contexte, changer, message, nature = {}) {
  const { colonne, creneau, selection, panneau } = contexte,
    demande = colonne.demanderLeCode?.();
  if (demande && !(await demande)) return Preparer.rendre();
  const affichee = activiteConnue(contexte),
    copie = structuredClone(colonne.lire()),
    activite = copie[rangDeLActiviteAffichee(copie, affichee)];
  if (!activite) return fermerLePanneauPerime(grille, contexte, nature);
  if (nature.memePlace && !aGardeSaPlace(activite, affichee)) {
    direQueCelaAChange(`« ${creneau.titre} »`);
    return grille.panneau();
  }
  if (!activite.id) {
    // sans identifiant, elle ne se retrouverait plus après un changement de titre ou d'horaire
    panneau.dataset.act = selection.id = activite.id = Creneaux.nouvelId();
  }
  const avant = structuredClone(copie),
    rang = copie.indexOf(activite);
  if (changer(activite, copie) === false) return grille.panneau();
  montrerLeTexteRemplace(affichee, avant[rang], activite, nature.champ);
  const plan = Creneaux.normaliser(copie);
  noterLesChangements(contexte, avant, plan);
  const ecriture = colonne.ecrire(plan, typeof message === "function" ? message(activite) : message);
  /* sans attendre l'écriture dans le dossier (clé USB lente) ; sauf si c'est la fermeture du panneau qui enregistre le champ */
  if (grille.selection) grille.panneau();
  return ecriture;
}

export { codeDeLEmploiDuTemps, peutEcrire, ecrireEnsemble, telleQueConnue, activiteConnue, changerLActivite };
