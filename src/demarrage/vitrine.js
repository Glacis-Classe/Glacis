/* Vitrine : ce que la page montre d'elle-même, dans window.Glacis.
   Couche : haut (demarrage/). Emploie les modules dont les scénarios ont besoin, et les deux parties de la vitrine
     (vitrine-classe.js, vitrine-enseigner.js) ; personne ne l'emploie.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : esbuild fabrique le programme : chaque module garde sa portée et aucun nom n'est plus
     visible de la page. Les scénarios (tests/*.py) et la console du navigateur atteignent l'application par cet objet figé ;
     tests/vitrine.js rend ses noms accessibles tels quels dans les pages des scénarios. Écrit par build/vitrine.py (jamais
     à la main : « python3 build/vitrine.py --ajouter Nom ») : les noms qu'emploient les scénarios, rangés ; un nom réaffecté
     dans son module (let) est lu par un accesseur, pour donner sa valeur du moment. */
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Actions } from "../coeur/actions.js";
import { Mouv } from "../coeur/animations.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { demarre, demarrer, toutRafraichir } from "../coeur/application.js";
import { AttenteCode } from "../coeur/attente-du-code.js";
import { Cadence } from "../coeur/cadence.js";
import { CadreFenetre } from "../coeur/cadre-fenetre.js";
import { BASE_DU_NAVIGATEUR, peutCiterUnEleve, STOCKAGE_LOCAL } from "../coeur/cles-du-navigateur.js";
import { Code } from "../coeur/code-protection.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { EDT_DEFAUT } from "../coeur/donnees-par-defaut.js";
import { EcransProteges } from "../coeur/ecrans-proteges.js";
import { DEMO, Edition, EDITION, ModeRemplacant, PREFIXE_DES_CLES, REMPLACANT_DISPONIBLE } from "../coeur/edition.js";
import { Encre } from "../coeur/encre.js";
import { Fenetres } from "../coeur/fenetres.js";
import { ICONES_ILLUSTREES } from "../coeur/icones-illustrees.js";
import { ICONES, svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { urlCadre } from "../coeur/liens-adresses.js";
import { creerSite, modeLien, nettoyerLiens, ouvrirFenetre, rendreLiensBarre, Sites } from "../coeur/liens-barre.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { ModeLeger } from "../coeur/mode-leger.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { Navigation } from "../coeur/navigation.js";
import { enLettres } from "../coeur/nombres-en-lettres.js";
import { $, esc } from "../coeur/page.js";
import { cleDuPanneau } from "../coeur/panneaux-identifiants.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Physique } from "../coeur/physique.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { DossierRetenu, HorsLigne } from "../coeur/stockage-navigateur.js";
import { CHEMINS, CLES, DEFAUTS, Dossier, Store } from "../coeur/stockage.js";
import { maintenant, minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { VERSION_APPLI } from "../coeur/version.js";
import { ORDRE_VISITE, VISITES } from "../coeur/visites.js";
import { afficherVue, montrerJournee, vue } from "../coeur/vues.js";
import { lireXlsx } from "../coeur/xlsx-lecture.js";
import { VITRINE_CLASSE } from "./vitrine-classe.js";
import { VITRINE_ENSEIGNER } from "./vitrine-enseigner.js";

/** Les noms du socle que montre la vitrine. */
const VITRINE = {
  $,
  AccesRapides,
  Actions,
  afficherVue,
  AppliBureau,
  AttenteCode,
  BASE_DU_NAVIGATEUR,
  Cadence,
  CadreFenetre,
  CHEMINS,
  cleDuPanneau,
  CLES,
  Code,
  ConversionNoms,
  creerSite,
  Crochets,
  DEFAUTS,
  get demarre() {
    return demarre;
  },
  demarrer,
  DEMO,
  Dialogue,
  Dossier,
  DossierRetenu,
  EcransProteges,
  EDITION,
  Edition,
  EDT_DEFAUT,
  Encre,
  enLettres,
  esc,
  Fenetres,
  HorsLigne,
  ICONES,
  ICONES_ILLUSTREES,
  JournalErreurs,
  Lanceur,
  lireXlsx,
  maintenant,
  minutesDepuisMinuit,
  MiseAJour,
  ModeLeger,
  modeLien,
  ModeRemplacant,
  ModeTBI,
  montrerJournee,
  Mouv,
  Navigation,
  nettoyerLiens,
  ORDRE_VISITE,
  ouvrirFenetre,
  Panneaux,
  peutCiterUnEleve,
  Physique,
  PREFIXE_DES_CLES,
  REMPLACANT_DISPONIBLE,
  rendreLiensBarre,
  Sauvegarde,
  Sites,
  STOCKAGE_LOCAL,
  Store,
  svg,
  texteDeLaDate,
  toutRafraichir,
  TravailRemplacant,
  urlCadre,
  VERSION_APPLI,
  VISITES,
  get vue() {
    return vue;
  },
};

// les accesseurs des parties restent des accesseurs : la vitrine donne toujours la valeur du moment
window.Glacis = Object.freeze(
  Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(VITRINE),
      ...Object.getOwnPropertyDescriptors(VITRINE_ENSEIGNER),
      ...Object.getOwnPropertyDescriptors(VITRINE_CLASSE),
    }
  )
);
