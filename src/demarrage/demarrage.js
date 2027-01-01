/* Démarrage : la navigation (boutons du dock et barre latérale), la frappe des raccourcis clavier, l'écran d'accueil et
   « Commencer », le départ de la classe (Depart : dossier, appel, cantine, mises à jour) et l'horloge de la journée.
   Couche : haut (demarrage/). Emploie toute l'application (c'est le seul module qui la connaît en entier) ; personne ne
     l'emploie.
   Données : lit le dossier retenu (IndexedDB) et les fichiers du jour au départ ; n'en écrit aucun lui-même.
   Accroches : annonce « rafraichir » et l'écoute (touches des raccourcis) ; Cadence.chaque(1) fait tourner la journée,
     Cadence.declarerPrealable lit le nouveau jour avant toute autre tâche. */
import { Assistant } from "../accompagnement/assistant.js";
import { Demonstration } from "../accompagnement/demonstration.js";
import { PriseEnMain } from "../accompagnement/prise-en-main.js";
import { Raccourcis } from "../accompagnement/raccourcis.js";
import { ouvrirReglages } from "../accompagnement/reglages.js";
import { Applis } from "../applis/applis.js";
import { VueCal } from "../calendrier/calendrier.js";
import { Accueil } from "../coeur/accueil.js";
import { Application, demarre, demarrer, marquerDemarre, toutRafraichir } from "../coeur/application.js";
import { inscrireCetteFenetre } from "../coeur/autres-fenetres.js";
import { Cadence } from "../coeur/cadence.js";
import { Code, majVerrou } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { DEMO } from "../coeur/edition.js";
import { hydraterIcones } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { nettoyerLiens, rendreLiensBarre } from "../coeur/liens-barre.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { ModeLeger } from "../coeur/mode-leger.js";
import { $, elementExige } from "../coeur/page.js";
import { panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { garderEcranAllume, pleinEcran, son } from "../coeur/son-et-ecran.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, majuscule, texteDeLaDate } from "../coeur/temps.js";
import { Volet } from "../coeur/volet.js";
import { montrerJournee, vue } from "../coeur/vues.js";
import { ecouterLeClavier } from "./demarrage-clavier.js";
import {
  brancherLeDossierRetenu,
  direSiPasDeDossier,
  noteDuDossier,
  relierJusteApresLeClic,
} from "./demarrage-dossier.js";
import { Docs } from "../documents/documents.js";
import { Cantine } from "../eleves/cantine.js";
import { Classe } from "../eleves/classe.js";
import { Metiers } from "../eleves/metiers.js";
import { PanneauAppel, rafraichirEleves } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Rappels } from "../entete/rappels.js";
import { EditeurPlan } from "../journee/cahier-journal.js";
import { Deroule, etatJournee } from "../journee/deroule.js";
import { appliquerCouleursTypes } from "../journee/edt-modele.js";
import { brancherLaJournee } from "../journee/journee-affichee.js";
import { JourneeFaites } from "../journee/journee-faites.js";
import { rendrePastille } from "../journee/moment-hors-de-l-accueil.js";
import { Rapport } from "../journee/rapport.js";
import { oublierDessinJournee, rendreEntete, rendreJournee } from "../journee/rendu.js";
import { Minuteur } from "../outils/minuteur.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { BoiteOutils, Outils } from "../outils/outils.js";
import { Projecteur } from "../outils/projecteur.js";
import { Preparer } from "../preparer/preparer.js";
import { EditionRemp } from "../remplacant/edition-remplacant.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { Resultats } from "../resultats/resultats.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { Tableau } from "../tableaux/tableaux.js";
import { appliquerTheme } from "../themes/themes-de-base.js";

document.querySelectorAll(".boutonLateral").forEach(bouton =>
  bouton.addEventListener("click", () => {
    /** @type {Record<string, () => unknown>} */ ({
      journee: montrerJournee,
      calendrier: () => VueCal.ouvrir(),
      documents: () => Docs.ouvrirPanneau(),
      rituels: () => Rituels.ouvrir(),
      tableau: () => Tableau.ouvrir(),
      minuteur: () => Minuteur.ouvrir(),
      tirage: () => Tirage.ouvrir(),
      outils: () => Outils.ouvrir(),
      applis: () => Applis.basculer(),
      preparer: () => Preparer.ouvrir(),
      resultats: () => Resultats.ouvrir(),
      ecran: pleinEcran,
      reglages: ouvrirReglages,
    })[/** @type {string} */ (bouton.dataset.act)]();
  })
);
elementExige("#btnPlan").onclick = () => EditeurPlan.ouvrir();
elementExige("#btnRapportJour").onclick = () => JourneeFaites.ouvrir();
elementExige("#btnRapport").onclick = () => Rapport.ouvrir();
elementExige("#chipVerrou").onclick = () => Code.verrouillerPartout();
elementExige("#chipRemp").onclick = () => Remplacant.ouvrirLeMenu(elementExige("#chipRemp"));
elementExige("#chipCantine").onclick = () => Cantine.ouvrir();
elementExige("#chipDocs").onclick = () => Docs.ouvrirPanneau();
elementExige("#chipPresents").onclick = () => PanneauAppel.ouvrir();
elementExige("#chipRappel").onclick = () => Rappels.ouvrir();
inscrireCetteFenetre();
Assistant.init();
BoiteOutils.init();
Projecteur.init();
Volet.init();
Rappels.nettoyer();
Raccourcis.marquer();
/* les touches choisies arrivent avec le dossier de la classe */
Crochets.sur("rafraichir", () => Raccourcis.marquer());
ecouterLeClavier();
brancherLaJournee();
/* tout redessiner (le geste « toutRafraichir » du socle, coeur/application.js, déclaré plus bas) */
function rafraichirLesEcrans() {
  Code.suivreLeCode(); // d'abord : un code venu d'un autre poste ferme ce qui s'était ouvert sans lui
  if ($("#panneau-mtHist")) Metiers.rendreHist?.();
  if ($("#panneau-classe")) Classe.rendre?.();
  try {
    appliquerCouleursTypes();
  } catch {
    // couleurs des types non appliquées : celles par défaut restent
  }
  majVerrou();
  rafraichirEleves();
  if (vue === "rit") Rituels.rendre();
  nettoyerLiens();
  rendreLiensBarre();
  appliquerTheme();
  rendreEntete();
  if (vue === "journee") rendreJournee(true);
  if (vue === "prep") Preparer.plusTard();
  if ($("#panneau-outils")) Outils.rendre();
  for (const outil of OutilsPerso.liste()) if (panneauOuvert("o-" + outil.id)) OutilsPerso.rendre(outil.id);
  VueCal.rendre();
  if ($("#panneau-documents")) Docs.rendre();
  Cantine.rendre();
  Tirage.rendreTags();
  Tirage.rendreNombre();
  Minuteur.rendre();
  $("#panneau-reglages .panneauCorps")?._rendre?.();
  Crochets.annoncer("rafraichir");
}

/* ---------- Démarrage ---------- */
let dernierJour = texteDeLaDate(maintenant()),
  derniereMinute = -1;
/** Un nouveau jour (minuit, ou le réveil de l'ordinateur) : lire son fichier, qui peut déjà contenir une absence prévue
 *  ou une journée préparée ailleurs, puis redessiner ce qui dépend de la date. Un dossier qui tarde à se réveiller ne
 *  retient pas l'horloge plus de 10 secondes : son fichier est repris dès qu'il arrive. @param {Date} instant */
async function nouveauJour(instant) {
  const lecture = Store.lireCle(Store.cleJour(instant)).catch(e => {
    console.warn("Chargement du nouvel appel", e);
    JournalErreurs.rattrapee(e, "démarrage : chargement du nouvel appel");
  });
  let lue = false;
  await Depart.delai(
    lecture.then(() => (lue = true)),
    10000
  );
  if (!lue) lecture.then(redessinerLeJour);
  redessinerLeJour();
}
/** Le préalable de l'horloge : un nouveau jour se lit avant que les autres tâches (assistant, rappels…) ne le
 *  demandent ; null tant que le jour n'a pas changé. @returns {Promise<void>|null} */
function changementDeJour() {
  const instant = maintenant();
  if (texteDeLaDate(instant) === dernierJour) return null;
  dernierJour = texteDeLaDate(instant);
  return nouveauJour(instant);
}
/** Redessine ce qui dépend de la date : thème du jour, tirage, en-tête, appel, cantine, calendrier. */
function redessinerLeJour() {
  appliquerTheme();
  Tirage.retablir({ prepare: null });
  Tirage.rendreTags();
  rendreEntete();
  rafraichirEleves();
  Cantine.rendre();
  VueCal.rendre();
}
/* le minuteur visible, en marche automatique : ses libellés suivent la journée, sauf le champ qu'on est en train d'écrire */
function majChampsDuMinuteur() {
  Minuteur.libellesAuto();
  const champActivite = Minuteur.chercher("#minuteurActivite"),
    e = Minuteur.chercher("#minuteurEnsuiteChamp"),
    racine = Minuteur.racine();
  if (champActivite && racine.activeElement !== champActivite) champActivite.value = Minuteur.act;
  if (e && racine.activeElement !== e) e.value = Minuteur.ens;
}
/** Le tour de l'horloge de la journée (chaque seconde) : une nouvelle minute redessine. */
function boucle() {
  const instant = maintenant();
  if (instant.getMinutes() !== derniereMinute) {
    derniereMinute = instant.getMinutes();
    rendreEntete();
    Rappels.maj(true);
    if (!Rappels.edition) Rappels.rendre();
  }
  Rappels.maj();
  /* la journée commencée reçoit son pointeur la première fois qu'on la voit ; ensuite, seules les validations le font avancer */
  try {
    if (Deroule.ancrer()) oublierDessinJournee();
  } catch (e) {
    JournalErreurs.rattrapee(e, "journée : pointeur");
  }
  /* page cachée : rien à redessiner (les alarmes, au-dessus, et le minuteur, en dessous, continuent) */
  if (document.visibilityState !== "hidden") {
    if (vue === "journee") rendreJournee();
    else rendrePastille(etatJournee());
  }
  if (!Minuteur.fin && !Minuteur.manuel && Minuteur.visible()) majChampsDuMinuteur();
}
/* l'écran d'accueil est affiché (ni caché, ni en train de partir) */
function accueilAffiche() {
  const accueil = $("#start");
  return !(!accueil || accueil.classList.contains("hidden") || accueil.classList.contains("accueilEnSortie"));
}
/* le point d'un appui (ou d'un clic) tombe dans le rectangle d'un bouton */
/** @param {{clientX: number, clientY: number}} point @param {DOMRect} rect */
function dansLeRectangle(point, rect) {
  return !(
    point.clientX < rect.left ||
    point.clientX > rect.right ||
    point.clientY < rect.top ||
    point.clientY > rect.bottom
  );
}
/* l'élément qui a reçu l'appui, pour le journal : « #identifiant », sinon « balise.classes » */
/** @param {Element} cible */
function nomDeLaCible(cible) {
  return cible.id ? "#" + cible.id : cible.tagName.toLowerCase() + "." + String(cible.className).slice(0, 60);
}
/** Attendre une promesse, au plus tant de millisecondes (rien au-delà).
 *  @typedef {<T>(promesse: Promise<T>|null, millisecondes: number) => Promise<T | undefined>} AttenteBornee */
/** Le démarrage ne doit jamais rester bloqué (20 novembre 2026 : « Commencer » sans effet sur tablette et téléphone) :
   · les boutons de l'accueil sont branchés avant toute attente ; un appui au doigt qui n'est pas suivi de son clic
     démarre quand même, de même qu'un appui tombé sur le bouton alors qu'autre chose le couvre (Depart.garde) ;
   · la préparation (stockage du navigateur, dossier retenu) a un délai : passé celui-ci, on démarre avec ce qu'on a ;
   · chaque étape est protégée : une erreur est notée (JournalErreurs) et dite sur l'accueil (sentinelle de index.html),
     l'écran d'accueil s'efface quoi qu'il arrive. */
const Depart = {
  /** Lance la fin de l'attente de l'accueil. @type {?(valeur?: unknown) => void} */
  _pret: null,
  /** Résolue quand l'accueil est prêt. @type {?Promise<unknown>} */
  pret: null,
  /** Lance le démarrage de la classe. @type {?(valeur?: unknown) => void} */
  _fini: null,
  /** Résolue quand la classe a démarré. @type {?Promise<unknown>} */
  fini: null,
  /** Attend la promesse, au plus ce nombre de millisecondes (rien au-delà).
   *  @template T @param {Promise<T>|null} promesse @param {number} millisecondes @returns {Promise<T | undefined>} */
  delai(promesse, millisecondes) {
    return /** @type {Promise<T | undefined>} */ (
      Promise.race([promesse, new Promise(resoudre => setTimeout(resoudre, millisecondes))])
    );
  },
  /** Protège une étape du démarrage : une erreur est notée et dite sur l'accueil, sans bloquer la suite. */
  /** @param {string} nom @param {() => unknown} action */
  etape(nom, action) {
    try {
      return action();
    } catch (e) {
      this.erreur(e, nom);
    }
  },
  /** Note l'erreur d'une étape (journal, console) et l'écrit sur l'écran d'accueil. */
  /** @param {unknown} e une erreur, ou ce qui a été lancé @param {string} nom */
  erreur(e, nom) {
    console.warn("démarrage : " + nom, e);
    JournalErreurs.rattrapee(e, "démarrage : " + nom);
    const sentinelle = window.__depart;
    if (!sentinelle) return;
    sentinelle.erreurs.push(nom);
    sentinelle.dire(
      `Un problème gêne le démarrage de Glacis (${nom}) : ${/** @type {{message?: string} | undefined} */ (e)?.message || e}. Rechargez la page ; si cela continue, notez ce message.`
    );
  },
  /* un bouton de l'accueil : son clic, ou, au doigt, la fin de l'appui quand aucun clic ne la suit */
  /** @type {Array<[ElementDePage, () => void]>} */
  boutons: [],
  /** Branche un bouton de l'accueil : le clic, ou la fin de l'appui au doigt si aucun clic ne la suit. */
  /** @param {?ElementDePage} bouton @param {() => void} action */
  brancher(bouton, action) {
    if (!bouton) return;
    let minuterie = 0,
      fait = 0;
    /** Exécute l'action du bouton une seule fois (pas deux fois en moins de 1,2 seconde). */
    const agir = () => {
      clearTimeout(minuterie);
      if (Date.now() - fait < 1200) return;
      fait = Date.now();
      action();
    };
    bouton.onclick = agir;
    /** Au doigt, déclenche l'action après un court délai si le clic n'arrive pas. */
    const doigt = /** @param {PointerEvent|Event} evenement */ evenement => {
      if (/** @type {PointerEvent} */ (evenement).pointerType === "mouse" || bouton.disabled) return;
      clearTimeout(minuterie);
      minuterie = setTimeout(agir, 380);
    };
    bouton.addEventListener("pointerup", doigt);
    bouton.addEventListener("touchend", doigt, { passive: true });
    this.boutons.push([bouton, agir]);
  },
  /* tant que l'accueil est affiché : un appui (ou un clic) tombé dans le rectangle d'un de ses boutons, mais reçu par un
     autre élément posé dessus, agit quand même ; ce qui se clique pour de bon (dialogue, bouton, lien) garde la main */
  garde() {
    /* un appui commencé sur un bouton et relâché sur un autre est un geste abandonné : il ne lance pas le second (la carte
       bouge quand une mise à jour s'annonce, « Je suis remplaçant·e » arriverait alors sous « Commencer ») */
    /** @type {?Element} */
    let boutonAppuye = null;
    const noterLAppui = /** @param {PointerEvent} evenement */ evenement => {
      boutonAppuye = evenement.target instanceof Element ? evenement.target.closest("button") : null;
    };
    document.addEventListener("pointerdown", noterLAppui, { capture: true, passive: true });
    /** Rattrape un appui tombé sur un élément qui couvre un bouton de l'accueil : l'action part quand même. */
    const rattraper =
      /** @param {Event & {changedTouches?: TouchList, clientX?: number, clientY?: number}} evenement */ evenement => {
        if (!accueilAffiche()) return;
        const cible = evenement.target instanceof Element ? evenement.target : null,
          point = /** @type {{clientX: number, clientY: number}} */ (evenement.changedTouches?.[0] || evenement);
        if (
          !cible ||
          typeof point.clientX !== "number" ||
          cible.closest("button, a, input, select, textarea, dialog, .fondDeDialogue")
        )
          return;
        for (const [bouton, agir] of this.boutons) {
          const rect = bouton.getBoundingClientRect();
          if (!rect.width || bouton.disabled) continue;
          if (!dansLeRectangle(point, rect)) continue;
          if (boutonAppuye && boutonAppuye !== bouton) return;
          JournalErreurs.noter(
            "rattrapée",
            "bouton « " + (bouton.textContent ?? "").trim() + " » couvert par " + nomDeLaCible(cible),
            "accueil"
          );
          return agir();
        }
      };
    for (const typeEvenement of ["pointerup", "touchend", "click"])
      document.addEventListener(typeEvenement, rattraper, { capture: true, passive: true });
  },
};
Depart.pret = new Promise(resoudre => (Depart._pret = resoudre));
Depart.fini = new Promise(resoudre => (Depart._fini = resoudre)); // la classe a démarré (« Commencer » et ce qui suit)
/* démarrer la classe (le geste « demarrer » du socle, coeur/application.js) */
async function demarrerLaClasse() {
  if (demarre) return;
  marquerDemarre();
  await Depart.delai(Depart.pret, 5000); // la préparation de l'accueil (quelques millisecondes d'ordinaire)
  /* La demande d'accès au dossier passe en premier : le navigateur ne l'accepte que juste après un clic.
     L'appli démarre dans la fenêtre telle qu'elle est : le plein écran se choisit avec le bouton « Plein écran ». */
  const dossierRelie = relierJusteApresLeClic();
  son([[1, 0, 0.01, 0]]); // débloque le son
  garderEcranAllume();
  $("#noticeDeMiseAJour")?.classList.add("hidden");
  try {
    await Accueil.quitter();
  } catch (e) {
    Depart.erreur(e, "sortie de l'accueil");
    $("#start")?.classList.add("hidden");
  }
  await dossierRelie;
  direSiPasDeDossier();
  Depart.etape("affichage", () => toutRafraichir());
  Depart.etape("mode léger", () => ModeLeger.proposer());
  if (window.__depart) window.__depart.fini = true;
  /** @type {() => void} */ (Depart._fini)();
}
let ouverture = false; // « Commencer » attend une réponse (l'accès au dossier, le code)
/** « Commencer » : le dossier d'abord, car il contient le code ; puis le code de l'enseignant s'il en a un, demandé
 *  sur l'écran de départ. Sans réponse juste, on y reste. @returns {Promise<boolean>} vrai si la classe s'ouvre */
async function commencer() {
  if (demarre || ouverture) return false;
  ouverture = true;
  try {
    await Depart.delai(Depart.pret, 5000);
    await Depart.delai(relierJusteApresLeClic(), 20000); // un dossier qui ne répond pas ne bloque pas le départ
    if (!(await Remplacant.entrer())) return false;
  } catch (e) {
    Depart.erreur(e, "ouverture de la classe");
  } finally {
    ouverture = false;
  }
  await demarrer();
  Remplacant.montrerLeRetour();
  return true;
}
/* le socle (coeur/application.js) reçoit les deux gestes : les autres modules les appellent sans connaître le démarrage */
Application.declarer({ rafraichir: rafraichirLesEcrans, demarrer: demarrerLaClasse });
(async function init() {
  if (window.__depart) window.__depart.pret = true; // le programme tourne : la sentinelle de l'accueil se tait
  Depart.brancher($("#btnStart"), commencer);
  Depart.brancher($("#btnStartRemp"), () => EditionRemp.choisir());
  /* « Prise en main » (29 novembre 2026) : démarre la classe, puis ouvre la liste des premières étapes */
  Depart.brancher($("#btnStartGuide"), async () => {
    if (await commencer()) PriseEnMain.ouvrir();
  });
  Depart.brancher($("#btnStartDossier"), async () => {
    if (await Dossier.choisir()) {
      elementExige("#btnStartDossier").classList.add("hidden");
      commencer();
    }
  });
  Depart.garde();
  try {
    await preparerAccueil();
  } catch (e) {
    Depart.erreur(e, "préparation");
  }
  PriseEnMain.boutonAccueil();
  /** @type {() => void} */ (Depart._pret)();
  if (new URLSearchParams(location.search).has("demo")) demarrer();
  /* la classe de démonstration démarre seule ; avec « &depart » dans l'adresse (films de la page de présentation),
     l'écran d'accueil attend « Commencer », comme dans une vraie classe */
  if (DEMO) {
    if (new URLSearchParams(location.search).has("depart")) await Depart.fini;
    else await demarrer();
    await Demonstration.installer();
  }
})();
/** Prépare l'accueil : icônes, stockage, thème, date, liens, puis les boutons. */
async function preparerAccueil() {
  Depart.etape("icônes", () => hydraterIcones());
  await Depart.delai(Store.prechargerGros(), 4000); // un stockage du navigateur qui ne répond pas ne retient pas l'accueil
  Depart.etape("thème", () => appliquerTheme());
  elementExige("#startDate").textContent = majuscule(dateTexte(maintenant()));
  Depart.etape("liens", () => {
    nettoyerLiens();
    rendreLiensBarre();
  });
  await brancherLeDossierRetenu((promesse, millisecondes) => Depart.delai(promesse, millisecondes));
  if (Dossier.supporte && !Dossier.handle) elementExige("#btnStartDossier").classList.remove("hidden");
  if (!window.__depart?.erreurs.length) elementExige("#startNote").textContent = noteDuDossier();
  elementExige("#startNote").classList.toggle("ok", !!Store.dir && !window.__depart?.erreurs.length);
  if (!window.__depart?.erreurs.length) elementExige("#startNote").classList.remove("demarrageProbleme"); // « Chargement de Glacis… » ou le texte écrit d'avance (index.html) cèdent la place
  Depart.etape("remplaçant", () => Remplacant.preparerLEcranDeDepart());
  Depart.etape("journée", () => {
    rendreEntete();
    rendreJournee(true);
  });
  Cadence.declarerPrealable(() => Remplacant.suivreLesAutresFenetres() || changementDeJour());
  Cadence.chaque(1, boucle);
  Cadence.demarrer(); // une seule minuterie pour toute l'appli (coeur/cadence.js)
  Depart.etape("mises à jour", () => {
    MiseAJour.ouverture();
  }); // nouvelle version : proposée sur l'écran d'accueil, avant la classe (coeur/mises-a-jour.js)
}

/* les touches des raccourcis, affichées sur les tuiles du dock (coeur/lanceur.js) */
Lanceur.declarerTouches(
  /** @param {string} act */ act => {
    const raccourci = Raccourcis.LISTE.find(raccourci => raccourci.act === act);
    return /** @type {?string} */ (raccourci && Raccourcis.touche(raccourci));
  }
);
Lanceur.init(); // le dock, une fois tous les modules chargés

export { boucle, Depart };
