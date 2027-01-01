/* ---------- Gestion des vues ----------
   Une vue est un écran qui occupe la page (Accueil, Tableaux, Rituels, Préparer…). Chaque écran DÉCLARE sa vue au socle
   (declarerVue, à son chargement) : ce qu'il faut faire pour la dessiner, pour la quitter, son titre… Le socle ne connaît
   aucun écran par son nom (avant, afficherVue appelait Tableau, Rituels, Preparer…).
   Couche : socle (coeur/). Emploie les accroches ; les écrans s'y déclarent (declarerVue) ; employé par presque tous les écrans.
   Données : aucune.
   Accroches : annonce « vue:changee » et « vue:affichee » ; demande « vue:quitter » (Crochets.permis). */
import { Crochets } from "./crochets.js";
import { $, elementExige } from "./page.js";

/** La vue affichée (« journee », « tab », « rit », « prep »…). */
let vue = "journee";
/** Ce qu'un écran déclare de sa vue (le détail est sous declarerVue).
 *  @typedef {{rendre?: () => void, quitter?: () => void, titre?: () => string | undefined, suitLaLargeur?: boolean,
 *    accueilleLeVolet?: number, reglages?: ReglagesDeVue, encre?: () => string | null | undefined,
 *    ouvrir?: (...sujet: any[]) => unknown, url?: () => string | undefined}} Vue */
/** La ligne des réglages repliable d'une vue (Rituels) : repliée ? la replier ou la déplier ; le niveau, écrit à côté.
 *  @typedef {{replies: () => boolean, basculer: () => void, niveau: () => string}} ReglagesDeVue */
/** Les vues déclarées, par identifiant. @type {Record<string, Vue>} */
const VUES = {};
/** Un écran déclare sa vue.
 *  @param {string} id l'identifiant de la vue (« journee », « tab », « rit », « prep »…)
 *  @param {Vue} defaut
 *    rendre : la dessiner (à chaque affichage) ; quitter : ce qu'il faut arrêter en la quittant ; titre : son nom dans
 *    la barre de menus quand il change (une appli) ; suitLaLargeur : à redessiner quand la page change de largeur ;
 *    accueilleLeVolet : elle tient sur deux tiers de la page, le volet peut s'ouvrir à côté (coeur/volet.js) ; le plus petit
 *    nombre est l'écran où l'on arrive quand on ouvre le volet sans être encore allé sur aucun ;
 *    reglages : ses réglages repliables (Rituels : replies(), basculer(), niveau()) ;
 *    encre : la clé de l'encre de la surcouche (un rituel, une appli) ; ouvrir : l'afficher sur un sujet donné
 *    (Préparer : un outil et une date ; voir ouvrirVue) ; url : l'adresse du site affiché (vue « site ») */
function declarerVue(id, defaut) {
  VUES[id] = defaut;
}
/** Le titre que la vue donne d'elle-même (une appli : son nom), ou undefined. @param {string} nomVue */
function titreDeVue(nomVue) {
  return VUES[nomVue]?.titre?.();
}
/** La clé de l'encre de la surcouche pour la vue affichée (tableaux/surcouche.js : chaque rituel, chaque appli a son
 *  encre), ou undefined : la vue elle-même. @param {string} nomVue */
function encreDeVue(nomVue) {
  return VUES[nomVue]?.encre?.();
}
/** Les réglages repliables d'une vue qui en a déclaré (Rituels ; coeur/onglets.js). @param {string} nomVue
 *  @returns {ReglagesDeVue} */
function reglagesDeVue(nomVue) {
  return /** @type {ReglagesDeVue} */ (VUES[nomVue]?.reglages);
}
/** Affiche une vue sur un sujet donné (Préparer › La semaine d'un lundi…), par ce qu'elle a déclaré (ouvrir) : un
 *  module peut ainsi ouvrir un écran sans l'importer (raison d'origine : le cahier journal Word ouvrait Préparer).
 *  @param {string} nomVue la vue @param {...*} sujet ce que la vue attend (Préparer : l'outil, la date) */
function ouvrirVue(nomVue, ...sujet) {
  return VUES[nomVue]?.ouvrir?.(...sujet);
}
/** Redessine la vue affichée. */
function rendreVueActuelle() {
  VUES[vue]?.rendre?.();
}
/** La page ou la place de l'écran a changé de largeur sans que la fenêtre bouge (dock épinglé, volet ouvert) : prévient ceux
 *  qui se calent sur la fenêtre, puis redessine la vue si elle se dessine à la largeur. */
function prevenirDeLaLargeur() {
  window.dispatchEvent(new Event("resize"));
  if (VUES[vue]?.suitLaLargeur) VUES[vue].rendre?.();
}
/** Les vues qui accueillent le volet à côté d'elles, la préférée d'abord. @returns {string[]} */
function vuesAvecVolet() {
  const rang = (/** @type {string} */ id) => VUES[id].accueilleLeVolet || 0;
  return Object.keys(VUES)
    .filter(rang)
    .sort((gauche, droite) => rang(gauche) - rang(droite));
}
/** Affiche une vue. options.force : sans redemander aux modules (ex. après « Quitter sans enregistrer »).
 *  @param {string} nomVue @param {{force?: boolean}} [options] */
function afficherVue(nomVue, options = {}) {
  if (!options.force && !Crochets.permis("vue:quitter", vue, nomVue)) return; // ex. semaine type non enregistrée
  const avant = vue;
  if (nomVue !== vue) VUES[vue]?.quitter?.(); // ex. le document affiché se ferme ; le minuteur du flash des Rituels s'arrête
  vue = nomVue;
  Crochets.annoncer("vue:changee", nomVue); // la navigation se replie pendant les activités (coeur/navigation.js), avant le dessin
  /* on quitte une vue (« avant ») : comparer à l'ancienne vue, pas à la nouvelle déjà posée */
  if ((avant === "site" || avant === "tab") && nomVue !== avant) document.body.classList.remove("focus");
  const ids = {
    journee: "#vueJournee",
    doc: "#vueDocument",
    site: "#vueSite",
    appli: "#vueApplis",
    tab: "#vueDesTableaux",
    rit: "#vueRituels",
    auto: "#vueAutonomie",
    prep: "#vuePreparer",
    res: "#vueResultats",
    visu: "#vueVisualisation",
    atelier: "#vueAtelier",
  };
  for (const [k, id] of Object.entries(ids)) elementExige(id).classList.toggle("hidden", k !== nomVue);
  allumerLesBoutons(nomVue);
  VUES[nomVue]?.rendre?.();
  Crochets.annoncer("vue:affichee", nomVue, avant); // dock des Tableaux, animation d'arrivée…
}
/** Allume, dans la barre et le menu « Sites », les boutons de la vue affichée (et ceux des panneaux ouverts : Documents,
 *  Outils, Applis). @param {string} nomVue */
function allumerLesBoutons(nomVue) {
  const allume = {
    journee: nomVue === "journee",
    visu: nomVue === "visu",
    tableau: nomVue === "tab",
    rituels: nomVue === "rit",
    preparer: nomVue === "prep",
    atelier: nomVue === "atelier",
    resultats: nomVue === "res",
    documents: nomVue === "doc" || !!$("#panneau-documents"),
    outils: nomVue === "cal" || !!$("#panneau-outils"),
    applis: nomVue === "appli" || !!$("#applis.ouvert"),
  };
  for (const [act, allumee] of Object.entries(allume))
    document.querySelector(`[data-act="${act}"]`)?.classList.toggle("on", allumee);
  document
    .querySelectorAll("#sideLiens .boutonLateral")
    .forEach(bouton => bouton.classList.toggle("on", nomVue === "site" && bouton.dataset.url === VUES.site?.url?.()));
  document.getElementById("chipSites")?.classList.toggle("on", nomVue === "site");
}
/** Revient à la vue Journée (appelée quand on referme une ressource de la visualisation). */
function montrerJournee() {
  afficherVue("journee");
}

export {
  vue,
  declarerVue,
  titreDeVue,
  encreDeVue,
  reglagesDeVue,
  ouvrirVue,
  rendreVueActuelle,
  prevenirDeLaLargeur,
  vuesAvecVolet,
  afficherVue,
  montrerJournee,
};
