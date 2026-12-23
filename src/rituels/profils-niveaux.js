/* Les profils de niveau du cours double : chaque niveau garde ses réglages (numération des tableaux, Flash Maths,
   problèmes, vérification) ; la bascule d'un niveau à l'autre garde ceux du niveau quitté et remet ceux du niveau choisi.
   Couche : fonctions (rituels/). Emploie les préférences des rituels (rituels.js), la Numération des tableaux
     (numPrefs, ecrireNumeration, Tableau) et les niveaux de la classe (eleves/).
   Données : écrit reglages/preferences.json, section « profils » (par Prefs : le niveau actif et les réglages gardés de
     chaque niveau) ; les réglages appliqués s'écrivent par ritRegler et ecrireNumeration.
   Accroches : émet « profils:quitte » (avant de garder les réglages du niveau quitté) et « profils:change » (v, le
     nouveau niveau) ; inscrit les profils auprès du tableau de Numération (Tableau.declarerProfils).
   Pourquoi ainsi : ces profils étaient dans journee/cours-double.js, que trois modules des rituels importaient (la journée emploie les rituels). Les rituels et la Numération les emploient ; la configuration
     de la classe (journee/configuration-classe.js) les règle. */
import { Crochets } from "../coeur/crochets.js";
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { vue } from "../coeur/vues.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { pbPrefs, ritPrefs, ritRegler } from "./rituels.js";
import { ecrireNumeration, reglagesNumeration, Tableau } from "../tableaux/tableaux.js";

/** Les réglages gardés pour un niveau : numération, plage du Flash Maths, problèmes, vérification.
 *  @typedef {import("../tableaux/tableaux.js").ReglagesNumeration} ReglagesNumeration
 *  @typedef {{numeration: ReglagesNumeration, flash: {min: number, max: number}, problemes: Partial<import("./rituels.js").ReglagesDesProblemes>,
 *    verifier: boolean}} ProfilDeNiveau */

/** Les réglages de départ de chaque niveau : numération, Flash Maths, problèmes, vérification.
 *  @type {Record<string, ProfilDeNiveau>} */
const PROFIL_DEFAUT = {
  GS: {
    numeration: { rang: "d", chiffres: "u", flechesHautBas: "u", flechesGaucheDroite: "u" },
    flash: { min: 0, max: 10 },
    problemes: { max: 10, cats: ["pt", "transfo"] },
    verifier: true,
  },
  CP: {
    numeration: { rang: "d", chiffres: "d", flechesHautBas: "d", flechesGaucheDroite: "u" },
    flash: { min: 0, max: 20 },
    problemes: { max: 20, cats: ["pt", "transfo"] },
    verifier: true,
  },
  CE1: {
    numeration: { rang: "c", chiffres: "d", flechesHautBas: "c", flechesGaucheDroite: "u" },
    flash: { min: 0, max: 100 },
    problemes: { max: 100, cats: ["pt", "transfo", "comp", "mult", "deux"] },
    verifier: false,
  },
  CE2: {
    numeration: { rang: "m", chiffres: "c", flechesHautBas: "c", flechesGaucheDroite: "d" },
    flash: { min: 0, max: 100 },
    problemes: { max: 100, cats: ["pt", "transfo", "comp", "mult", "deux", "prix"] },
    verifier: false,
  },
};
PROFIL_DEFAUT.CM1 = PROFIL_DEFAUT.CM2 = PROFIL_DEFAUT.CE2;
/** Les profils de niveau du cours double : le niveau dont les réglages sont en place (actif), le sélecteur de niveau
 *  (html, brancher) et la bascule d'un niveau à l'autre (basculer : les réglages du niveau quitté sont gardés). */
const Profils = {
  /** Le niveau dont les réglages sont en place : celui des préférences s'il est dans la classe, sinon le premier.
   *  @returns {string} */
  actif() {
    const actif = Prefs.lire().profils?.actif;
    return niveauxClasse().includes(actif) ? actif : niveauxClasse()[0];
  },
  /** Relève le profil actuel (niveau et réglages) pour le retrouver plus tard.
   *  @returns {ProfilDeNiveau} */
  capturer() {
    const prefs = ritPrefs();
    return {
      numeration: { ...reglagesNumeration() },
      flash: { min: prefs.flash.min, max: prefs.flash.max },
      problemes: { ...pbPrefs() },
      verifier: prefs.verifier,
    };
  },
  /** Applique un profil de réglages enregistré. @param {ProfilDeNiveau} profil */
  appliquer(profil) {
    ecrireNumeration({ ...profil.numeration });
    ritRegler(prefs => {
      prefs.flash = { ...prefs.flash, ...profil.flash };
      prefs.problemes = { ...pbPrefs(), ...profil.problemes };
      prefs.verifier = profil.verifier;
    });
  },
  /* la section « profils » des préférences n'est écrite qu'ici */
  /** Les réglages de chaque niveau d'un cours double, ou undefined pour une classe à un niveau.
   *  @param {object|undefined} profils { actif, CP: {…}, CE1: {…} } */
  remplacer(profils) {
    Prefs.ecrire({ profils });
  },
  /** Le niveau dont les réglages sont en place (une séance de rituels reprise). @param {string} n */
  choisirActif(n) {
    Prefs.ecrire({ profils: { ...(Prefs.lire().profils || {}), actif: n } });
  },
  /** Passe à un autre profil : garde les réglages de l'actuel, applique ceux du nouveau. @param {string} profil */
  basculer(profil) {
    const courant = this.actif();
    if (profil === courant) return;
    Crochets.annoncer("profils:quitte"); // la progression du niveau quitté est enregistrée (rituels/progression.js)
    const profils = { ...(Prefs.lire().profils || {}) };
    profils[courant] = this.capturer();
    profils.actif = profil;
    this.remplacer(profils);
    this.appliquer(profils[profil] || PROFIL_DEFAUT[profil] || PROFIL_DEFAUT.CP);
    Tableau.bandeNiveau(reglagesNumeration().rang);
    Tableau.poserNombre(Math.min(Tableau.nombre(), Tableau.maxNombre()));
    if (vue === "tab") Tableau.rendre();
    Crochets.annoncer("profils:change", profil); // les rituels se redessinent (rituels/problemes.js)
    toast(`Réglages ${profil} : numération, Flash Maths, problèmes et mot du jour.`);
  },
  /** Les boutons de choix du profil de niveau. */
  html() {
    return coursDouble()
      ? html`<span class="boutonsSegmentes profils" title="Réglages par niveau : numération, Flash Maths, problèmes, mot du jour">${niveauxClasse().map(
          profil =>
            html`<button class="btn${this.actif() === profil ? " on" : ""}" data-prof="${profil}">${profil}</button>`
        )}</span>`
      : "";
  },
  /** Branche les boutons de choix du profil : un clic change de profil.
   *  @param {?{querySelectorAll: (selecteur: string) => NodeListOf<HTMLElement>}} conteneur */
  brancher(conteneur) {
    conteneur
      ?.querySelectorAll("[data-prof]")
      .forEach(bouton => (bouton.onclick = () => this.basculer(/** @type {string} */ (bouton.dataset.prof))));
  },
};

/* la Numération montre le sélecteur de profil dans ses options et reprend les réglages de numération du niveau choisi
   (le tableau n'importe plus ce module, il reçoit ses profils ici ; écrit ici,
   dans rituels/, plutôt que dans journee/cours-double.js) */
Tableau.declarerProfils({
  html: () => Profils.html(),
  brancher: conteneur => Profils.brancher(conteneur),
  numeration: niveau => PROFIL_DEFAUT[niveau]?.numeration,
});

export { PROFIL_DEFAUT, Profils };
