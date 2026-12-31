/* L'activité affichée : la retrouver dans la liste telle qu'elle est maintenant, avant d'y écrire quoi que ce soit.
   L'écran montre la liste de son dernier dessin. Depuis, un autre poste (ou une autre fenêtre) a pu ajouter, retirer ou
   déplacer une activité : son rang a changé, son identifiant non. Un geste part donc de l'activité que l'on voit, jamais
   de son rang ; si elle n'existe plus, rien ne s'écrit et l'écran le dit.
   Couche : fonctions (journee/), le bas du dossier. Emploie le socle (messages) ; employé par le
     glisser d'une liste (glisser-creneaux.js) et par Préparer (la grille, Le jour, les documents joints).
   Données : aucune ; travaille sur la liste et l'activité qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : une activité n'a pas toujours d'identifiant (mode remplaçant, dossier pas encore joignable) ; elle se
     reconnaît alors à ce qu'elle montre. Les phrases sont ici pour que la grille et Le jour disent la même chose. */
import { toast } from "../coeur/messages.js";

/** Une activité, telle qu'une liste la donne ou telle que l'écran la montre.
 *  @typedef {{id?: string, titre?: string, debut?: string, fin?: string, niveau?: string, type?: string}} ActiviteDUneListe */

/** Ce que l'on voit d'une activité et qui, sans identifiant, la distingue des autres.
 *  @type {(keyof ActiviteDUneListe)[]} */
const CE_QUE_L_ON_VOIT = ["titre", "debut", "fin", "niveau", "type"];
/** Ce qui donne sa place à une activité. @type {(keyof ActiviteDUneListe)[]} */
const SA_PLACE = ["debut", "fin", "niveau"];

/** Deux activités disent-elles la même chose dans ces champs ? (vide et absent se valent)
 *  @param {ActiviteDUneListe} premiere @param {ActiviteDUneListe} seconde @param {(keyof ActiviteDUneListe)[]} champs */
const pareilles = (premiere, seconde, champs) =>
  champs.every(champ => (premiere[champ] || "") === (seconde[champ] || ""));

/** Combien de choses visibles deux activités ont en commun. @param {ActiviteDUneListe} premiere
 *  @param {ActiviteDUneListe} seconde @returns {number} */
const ressemblance = (premiere, seconde) =>
  CE_QUE_L_ON_VOIT.filter(champ => pareilles(premiere, seconde, [champ])).length;

/** Le rang, dans la liste d'aujourd'hui, de l'activité que l'écran montre : la même par son identifiant, sinon par ce
 *  qu'elle montre. Plusieurs au même identifiant (fichier écrit hors de Glacis) : celle qui ressemble le plus à ce que l'on
 *  voit. @param {ActiviteDUneListe[]} liste @param {ActiviteDUneListe} affichee @returns {number} -1 : elle n'y est plus */
function rangDeLActiviteAffichee(liste, affichee) {
  const pareille = liste.indexOf(affichee);
  if (pareille >= 0) return pareille;
  const [laPlusProche] = liste
    .filter(activite => affichee.id && activite?.id === affichee.id)
    .sort((premiere, seconde) => ressemblance(seconde, affichee) - ressemblance(premiere, affichee));
  if (laPlusProche) return liste.indexOf(laPlusProche);
  return liste.findIndex(
    activite => activite && !(activite.id && affichee.id) && pareilles(activite, affichee, CE_QUE_L_ON_VOIT)
  );
}

/** L'activité a-t-elle gardé la place que l'écran montre (horaires, niveau, pause ou non) ?
 *  @param {ActiviteDUneListe} actuelle @param {ActiviteDUneListe} affichee @returns {boolean} */
function aGardeSaPlace(actuelle, affichee) {
  return pareilles(actuelle, affichee, SA_PLACE) && (actuelle.type === "pause") === (affichee.type === "pause");
}

/** Dit que l'activité visée n'existe plus : le geste n'a rien écrit. @param {ActiviteDUneListe} affichee */
function direQuElleNEstPlusLa(affichee) {
  toast(
    `« ${affichee.titre} » n'est plus là : cette activité a été retirée ou déplacée entre-temps, sans doute sur un ` +
      "autre poste. Rien n'a été changé.",
    "warn",
    8000
  );
}

/** Dit que ce que l'on visait a bougé : le geste n'a rien écrit, il est à refaire sur l'écran à jour.
 *  @param {string} quoi « Maths », une journée… */
function direQueCelaAChange(quoi) {
  toast(
    `${quoi} a changé depuis que l'écran est dessiné, ici ou sur un autre poste. Rien n'a été écrit : refaites votre geste sur l'écran à jour.`,
    "warn",
    8000
  );
}

/** Le rang de l'activité visée par un geste qui dépend de sa place (glisser, échanger, changer la durée) ; -1 si le geste
 *  ne vaut plus : elle a disparu, ou n'est plus où on la voyait, et le message est déjà donné.
 *  @param {ActiviteDUneListe[]} liste @param {ActiviteDUneListe} affichee @returns {number} */
function rangPourUnGeste(liste, affichee) {
  const rang = rangDeLActiviteAffichee(liste, affichee);
  if (rang < 0) direQuElleNEstPlusLa(affichee);
  else if (aGardeSaPlace(liste[rang], affichee)) return rang;
  else direQueCelaAChange(`« ${affichee.titre} »`);
  return -1;
}

export { rangDeLActiviteAffichee, aGardeSaPlace, direQuElleNEstPlusLa, direQueCelaAChange, rangPourUnGeste };
