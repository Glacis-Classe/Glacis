/* Démarrage : la navigation (boutons du dock et barre latérale), la frappe des raccourcis clavier, l'écran d'accueil et
   « Commencer », le départ de la classe (Depart : dossier, appel, cantine, mises à jour) et l'horloge de la journée.
   Couche : haut (demarrage/). Emploie toute l'application (c'est le seul module qui la connaît en entier) ; personne ne
     l'emploie.
   Données : lit le dossier retenu (IndexedDB) et les fichiers du jour au départ ; n'en écrit aucun lui-même.
   Accroches : annonce « rafraichir » et l'écoute (touches des raccourcis) ; Cadence.chaque(1) fait tourner la journée. */
import { DEMO, EN_LIGNE } from "../coeur/edition.js";
import { ModeLeger } from "../coeur/mode-leger.js";
import { Crochets } from "../coeur/crochets.js";
import { Application, demarre, demarrer, marquerDemarre, toutRafraichir } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { $, esc } from "../coeur/page.js";
import { dateTexte, maintenant, majuscule, texteDeLaDate } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { hydraterIcones } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { Dossier, DossierRetenu, Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { montrerJournee, vue } from "../coeur/vues.js";
import { garderEcranAllume, pleinEcran, son } from "../coeur/son-et-ecran.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { Lanceur } from "../coeur/lanceur.js";
import { nettoyerLiens, rendreLiensBarre } from "../coeur/liens-barre.js";
import { appliquerTheme } from "../themes/themes-de-base.js";
import { Code, majVerrou } from "../coeur/code-protection.js";
import { Minuteur } from "../outils/minuteur.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { BoiteOutils, Outils } from "../outils/outils.js";
import { VueCal } from "../calendrier/calendrier.js";
import { Cantine } from "../eleves/cantine.js";
import { Docs, Visionneuse } from "../documents/documents.js";
import { Tableau } from "../tableaux/tableaux.js";
import { appliquerCouleursTypes } from "../journee/edt-modele.js";
import { Deroule, etatJournee } from "../journee/deroule.js";
import { Rapport } from "../journee/rapport.js";
import { Metiers } from "../eleves/metiers.js";
import { PanneauAppel, rafraichirEleves } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Classe } from "../eleves/classe.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { espaceDessus } from "../outils/table-multiplication.js";
import { Chrono } from "../outils/chronometre.js";
import { Rappels } from "../entete/rappels.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { EditeurPlan } from "../journee/cahier-journal.js";
import { Preparer } from "../preparer/preparer.js";
import { Resultats } from "../resultats/resultats.js";
import { EditionRemp } from "../remplacant/edition-remplacant.js";
import { Projecteur } from "../outils/projecteur.js";
import { oublierDessinJournee, rendreEntete, rendreJournee, rendrePastille } from "../journee/rendu.js";
import { Applis } from "../applis/applis.js";
import { Accueil } from "../coeur/accueil.js";
import { Demonstration } from "../accompagnement/demonstration.js";
import { Raccourcis } from "../accompagnement/raccourcis.js";
import { ouvrirReglages } from "../accompagnement/reglages.js";
import { Assistant } from "../accompagnement/assistant.js";
import { PriseEnMain } from "../accompagnement/prise-en-main.js";

document.querySelectorAll(".boutonLateral").forEach(bouton =>
  bouton.addEventListener("click", () => {
    ({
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
    })[bouton.dataset.act]();
  })
);
$("#btnPlan").onclick = () => EditeurPlan.ouvrir();
$("#btnRapport").onclick = () => Rapport.ouvrir();
$("#chipVerrou").onclick = () => Code.verrouiller();
$("#chipRemp").onclick = () => Remplacant.infos("message");
$("#chipCantine").onclick = () => Cantine.ouvrir();
$("#chipDocs").onclick = () => Docs.ouvrirPanneau();
$("#chipPresents").onclick = () => PanneauAppel.ouvrir();
$("#chipRappel").onclick = () => Rappels.ouvrir();
Assistant.init();
BoiteOutils.init();
Projecteur.init();
Rappels.nettoyer();
Raccourcis.marquer();
/* les touches choisies arrivent avec le dossier de la classe */
Crochets.sur("rafraichir", () => Raccourcis.marquer());
/* une touche prise : le navigateur ne fait rien d'autre, l'action part ; rend vrai */
function prendreLaTouche(evenement, action) {
  evenement.preventDefault();
  action();
  return true;
}
/* Ctrl et « + », « - » ou « 0 » sur un document ouvert : le zoom de la visionneuse (rend vrai si la touche est prise) */
function zoomAuClavier(evenement) {
  if (
    demarre &&
    vue === "doc" &&
    (evenement.ctrlKey || evenement.metaKey) &&
    ["+", "=", "-", "_", "0"].includes(evenement.key) &&
    !document.querySelector(".dlgFond")
  ) {
    if (evenement.key === "0") return prendreLaTouche(evenement, () => Visionneuse.zoomer("page"));
    return prendreLaTouche(evenement, () => Visionneuse.pas(["+", "="].includes(evenement.key) ? 1 : -1));
  }
  return false;
}
/* un document ouvert : « + », « - » et « 0 » pour le zoom, les flèches pour un PDF (rend vrai si la touche est prise) */
function toucheDuDocument(evenement, k) {
  const scene = $("#docStage"),
    haut = scene.scrollHeight > scene.clientHeight + 2;
  if (["+", "="].includes(k)) return prendreLaTouche(evenement, () => Visionneuse.pas(1));
  if (["-", "_"].includes(k)) return prendreLaTouche(evenement, () => Visionneuse.pas(-1));
  if (k === "0") return prendreLaTouche(evenement, () => Visionneuse.zoomer("page"));
  if (Visionneuse.pdf) return toucheDuPdf(evenement, k, scene, haut);
  return false;
}
/* un PDF : document agrandi, ↑ ↓ font défiler, et changent de page une fois en bas (ou en haut) ; → ← changent de page */
function toucheDuPdf(evenement, k, scene, haut) {
  if (k === "arrowdown" && haut && scene.scrollTop + scene.clientHeight < scene.scrollHeight - 4)
    return prendreLaTouche(evenement, () => scene.scrollBy({ top: scene.clientHeight * 0.6, behavior: "smooth" }));
  if (k === "arrowup" && haut && scene.scrollTop > 4)
    return prendreLaTouche(evenement, () => scene.scrollBy({ top: -scene.clientHeight * 0.6, behavior: "smooth" }));
  if (["arrowright", "arrowdown"].includes(k)) return prendreLaTouche(evenement, () => Visionneuse.aller(1));
  if (["arrowleft", "arrowup"].includes(k)) return prendreLaTouche(evenement, () => Visionneuse.aller(-1));
  return false;
}
/* les touches propres à une vue : dizaines du tableau, onglets d'un rituel, mois du calendrier (vrai si prise) */
function toucheDeLaVue(evenement, k) {
  if (vue === "tab" && !document.querySelector(".panel.redim") && Tableau.toucheDizaines(evenement)) {
    evenement.preventDefault();
    return true;
  }
  if (vue === "rit" && [" ", "arrowright", "arrowleft"].includes(k) && Rituels.def()?.touche)
    return prendreLaTouche(evenement, () => Rituels.toucheOnglet(k !== "arrowleft"));
  if ($("#p-calendrier") && !["tab", "rit", "doc"].includes(vue) && ["arrowright", "arrowleft"].includes(k))
    return prendreLaTouche(evenement, () => VueCal.decaler(k === "arrowright" ? 1 : -1));
  return false;
}
/* un raccourci choisi dans les réglages ; sinon Espace met en marche le minuteur ou le chronomètre du dessus */
function toucheRaccourci(evenement, k) {
  const raccourci = Raccourcis.pour(k);
  if (raccourci) Raccourcis.lancer(raccourci);
  else if (k === " " && espaceDessus() === "minuteur") {
    evenement.preventDefault();
    Minuteur.marcheArret();
  } else if (k === " " && espaceDessus() === "chrono") {
    evenement.preventDefault();
    Chrono.basculer();
  }
}
document.addEventListener("keydown", evenement => {
  /* Espace/Entrée activent le bouton qui a le focus avant tout raccourci du tableau. */
  if ([" ", "Enter"].includes(evenement.key) && evenement.target.closest("button,a,[role=button]")) return;
  if (zoomAuClavier(evenement)) return;
  if (
    evenement.target.matches("input:not([type=checkbox]):not([type=radio]),textarea,select") ||
    evenement.ctrlKey ||
    evenement.metaKey ||
    evenement.altKey ||
    !demarre
  )
    return;
  const k = evenement.key.toLowerCase();
  if (document.querySelector(".dlgFond")) return;
  if (vue === "doc" && toucheDuDocument(evenement, k)) return;
  if (toucheDeLaVue(evenement, k)) return;
  toucheRaccourci(evenement, k);
});
/* tout redessiner (le geste « toutRafraichir » du socle, coeur/application.js, déclaré plus bas) */
function rafraichirLesEcrans() {
  if ($("#p-mtHist")) Metiers.rendreHist?.();
  if ($("#p-classe")) Classe.rendre?.();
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
  if ($("#p-outils")) Outils.rendre();
  for (const outil of OutilsPerso.liste()) if ($(`#p-o-${outil.id}`)) OutilsPerso.rendre(outil.id);
  VueCal.rendre();
  if ($("#p-documents")) Docs.rendre();
  Cantine.rendre();
  Tirage.rendreTags();
  Tirage.rendreNombre();
  Minuteur.rendre();
  $("#p-reglages .pbody")?._rendre?.();
  Crochets.annoncer("rafraichir");
}

/* ---------- Démarrage ---------- */
let dernierJour = texteDeLaDate(maintenant()),
  derniereMinute = -1,
  chargementJour = false;
/* un nouveau jour : lire son appel, puis redessiner ce qui dépend de la date */
async function nouveauJour(instant) {
  /* Le jour prévu peut n’avoir été lu que dans le dossier lors d’une session précédente. */
  chargementJour = true;
  try {
    await Store.lireCle(Store.cleJour(instant));
  } catch (e) {
    console.warn("Chargement du nouvel appel", e);
    JournalErreurs.rattrapee(e, "démarrage : chargement du nouvel appel");
  } finally {
    chargementJour = false;
  }
  dernierJour = texteDeLaDate(instant);
  appliquerTheme();
  Tirage.retablir({ prepare: null });
  Tirage.rendreTags();
  rendreEntete();
  Cantine.rendre();
  VueCal.rendre();
}
/* le minuteur visible, en marche automatique : ses libellés suivent la journée, sauf le champ qu'on est en train d'écrire */
function majChampsDuMinuteur() {
  Minuteur.libellesAuto();
  const champActivite = Minuteur.q("#minuteurActivite"),
    e = Minuteur.q("#minuteurEnsuiteChamp"),
    racine = Minuteur.racine();
  if (champActivite && racine.activeElement !== champActivite) champActivite.value = Minuteur.act;
  if (e && racine.activeElement !== e) e.value = Minuteur.ens;
}
/** Le tour de l'horloge de la journée (chaque seconde) : un nouveau jour se lit, une nouvelle minute redessine. */
async function boucle() {
  if (chargementJour) return;
  const instant = maintenant();
  if (texteDeLaDate(instant) !== dernierJour) await nouveauJour(instant); // minuit : nouvel appel, nouveau thème éventuel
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
  return !(!accueil || accueil.classList.contains("hidden") || accueil.classList.contains("accSortie"));
}
/* le point d'un appui (ou d'un clic) tombe dans le rectangle d'un bouton */
function dansLeRectangle(point, rect) {
  return !(
    point.clientX < rect.left ||
    point.clientX > rect.right ||
    point.clientY < rect.top ||
    point.clientY > rect.bottom
  );
}
/* l'élément qui a reçu l'appui, pour le journal : « #identifiant », sinon « balise.classes » */
function nomDeLaCible(cible) {
  return cible.id ? "#" + cible.id : cible.tagName.toLowerCase() + "." + String(cible.className).slice(0, 60);
}
/** Le démarrage ne doit jamais rester bloqué (20 novembre 2026 : « Commencer » sans effet sur tablette et téléphone) :
   · les boutons de l'accueil sont branchés avant toute attente ; un appui au doigt qui n'est pas suivi de son clic
     démarre quand même, de même qu'un appui tombé sur le bouton alors qu'autre chose le couvre (Depart.garde) ;
   · la préparation (stockage du navigateur, dossier retenu) a un délai : passé celui-ci, on démarre avec ce qu'on a ;
   · chaque étape est protégée : une erreur est notée (JournalErreurs) et dite sur l'accueil (sentinelle de index.html),
     l'écran d'accueil s'efface quoi qu'il arrive. */
const Depart = {
  _pret: null,
  pret: null,
  delai(promesse, millisecondes) {
    return Promise.race([promesse, new Promise(resoudre => setTimeout(resoudre, millisecondes))]);
  },
  /** Protège une étape du démarrage : une erreur est notée et dite sur l'accueil, sans bloquer la suite. */
  etape(nom, action) {
    try {
      return action();
    } catch (e) {
      this.erreur(e, nom);
    }
  },
  /** Note l'erreur d'une étape (journal, console) et l'écrit sur l'écran d'accueil. */
  erreur(e, nom) {
    console.warn("démarrage : " + nom, e);
    JournalErreurs.rattrapee(e, "démarrage : " + nom);
    const sentinelle = window.__depart;
    if (!sentinelle) return;
    sentinelle.erreurs.push(nom);
    sentinelle.dire(
      `Un problème gêne le démarrage de Glacis (${nom}) : ${e?.message || e}. Rechargez la page ; si cela continue, notez ce message.`
    );
  },
  /* un bouton de l'accueil : son clic, ou, au doigt, la fin de l'appui quand aucun clic ne la suit */
  boutons: [],
  /** Branche un bouton de l'accueil : le clic, ou la fin de l'appui au doigt si aucun clic ne la suit. */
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
    const doigt = evenement => {
      if (evenement.pointerType === "mouse" || bouton.disabled) return;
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
    /** Rattrape un appui tombé sur un élément qui couvre un bouton de l'accueil : l'action part quand même. */
    const h = evenement => {
      if (!accueilAffiche()) return;
      const cible = evenement.target instanceof Element ? evenement.target : null,
        point = evenement.changedTouches?.[0] || evenement;
      if (
        !cible ||
        typeof point.clientX !== "number" ||
        cible.closest("button, a, input, select, textarea, dialog, .dlgFond")
      )
        return;
      for (const [bouton, agir] of this.boutons) {
        const rect = bouton.getBoundingClientRect();
        if (!rect.width || bouton.disabled) continue;
        if (!dansLeRectangle(point, rect)) continue;
        JournalErreurs.noter(
          "rattrapée",
          "bouton « " + bouton.textContent.trim() + " » couvert par " + nomDeLaCible(cible),
          "accueil"
        );
        return agir();
      }
    };
    for (const typeEvenement of ["pointerup", "touchend", "click"])
      document.addEventListener(typeEvenement, h, { capture: true, passive: true });
  },
};
Depart.pret = new Promise(resoudre => (Depart._pret = resoudre));
Depart.fini = new Promise(resoudre => (Depart._fini = resoudre)); // la classe a démarré (« Commencer » et ce qui suit)
/* la demande d'accès au dossier retenu, juste après le clic : la promesse de la réponse (null sans dossier à demander) */
function demanderLAcces() {
  let perm = null;
  if (!Store.dir && Dossier.handle) {
    try {
      perm = Dossier.handle.requestPermission({ mode: "readwrite" });
    } catch (e) {
      console.warn(e);
    }
  }
  return perm;
}
/* après le démarrage, sans dossier relié : le dossier retenu n'est pas joignable, ou un conseil pour en choisir un */
function direSiPasDeDossier() {
  if (!Store.dir && Dossier.handle) dossierInaccessible();
  else if (!Store.dir && Dossier.supporte)
    toast(
      EditionRemp.actif
        ? "Astuce : dans Réglages, choisissez un dossier (par exemple « Données » sur votre clé USB) " +
            "pour y garder vos documents et réglages."
        : "Astuce : choisissez le dossier « Glacis » dans Réglages pour enregistrer vos données " +
            "dans un dossier synchronisé par Nuage, ou sur une clé USB.",
      "",
      7000
    );
}
/* démarrer la classe (le geste « demarrer » du socle, coeur/application.js) */
async function demarrerLaClasse() {
  if (demarre) return;
  marquerDemarre();
  await Depart.delai(Depart.pret, 5000); // la préparation de l'accueil (quelques millisecondes d'ordinaire)
  /* La demande d'accès au dossier passe en premier : le navigateur ne l'accepte que juste après un clic.
     L'appli démarre dans la fenêtre telle qu'elle est : le plein écran se choisit avec le bouton « Plein écran ». */
  const perm = demanderLAcces();
  son([[1, 0, 0.01, 0]]); // débloque le son
  garderEcranAllume();
  $("#startMaj")?.classList.add("hidden");
  try {
    await Accueil.quitter();
  } catch (e) {
    Depart.erreur(e, "sortie de l'accueil");
    $("#start")?.classList.add("hidden");
  }
  if (perm) {
    try {
      if ((await perm) === "granted") await Dossier.brancher(Dossier.handle);
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "démarrage : branchement du dossier");
    }
  }
  direSiPasDeDossier();
  Depart.etape("affichage", () => toutRafraichir());
  Depart.etape("mode léger", () => ModeLeger.proposer());
  if (window.__depart) window.__depart.fini = true;
  Depart._fini();
}
/* le dossier de la classe n'est pas joignable : les données de la classe ne sont pas chargées */
async function dossierInaccessible() {
  const reponse = await Dialogue.ouvrir(
    `<h3>Le dossier « ${esc(Dossier.handle?.name || "Glacis")} » n'est pas accessible</h3>
    <p>Les données de la classe (élèves, appel, cahier journal…) sont rangées dans ce dossier : sans lui, elles ne sont pas chargées.</p>
    <p class="small">Vérifiez que le dossier est joignable (Nuage lancé, clé USB branchée), puis autorisez l'accès. ` +
      `Si vous continuez sans le dossier, ce que vous faites est gardé dans ce navigateur et versé dans le dossier dès qu'il revient.</p>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Continuer sans le dossier</button><button class="btn actionPrincipale" data-ok>Autoriser l'accès</button></div>`,
    (boiteDialogue, fermer) => {
      $("[data-annuler]", boiteDialogue).onclick = () => fermer(false);
      $("[data-ok]", boiteDialogue).onclick = () => fermer(true);
    }
  );
  if (reponse) {
    let accepte = false;
    try {
      accepte =
        (await Dossier.handle.requestPermission({ mode: "readwrite" })) === "granted" &&
        (await Dossier.brancher(Dossier.handle));
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "démarrage : branchement du dossier");
    }
    if (!accepte) accepte = await Dossier.choisir();
    if (accepte) {
      toast(`Dossier « ${esc(Dossier.nom)} » relié : les données de la classe sont chargées.`);
      return;
    }
  }
  toast(
    "Sans le dossier : vos modifications sont gardées dans ce navigateur et seront versées dans le dossier à son retour (Réglages › Dossier).",
    "warn",
    12000
  );
}
/* le socle (coeur/application.js) reçoit les deux gestes : les autres modules les appellent sans connaître le démarrage */
Application.declarer({ rafraichir: rafraichirLesEcrans, demarrer: demarrerLaClasse });
(async function init() {
  if (window.__depart) window.__depart.pret = true; // le programme tourne : la sentinelle de l'accueil se tait
  Depart.brancher($("#btnStart"), demarrer);
  Depart.brancher($("#btnStartRemp"), () => EditionRemp.choisir());
  /* « Prise en main » (29 novembre 2026) : démarre la classe, puis ouvre la liste des premières étapes */
  Depart.brancher($("#btnStartGuide"), async () => {
    await demarrer();
    PriseEnMain.ouvrir();
  });
  Depart.brancher($("#btnStartDossier"), async () => {
    if (await Dossier.choisir()) {
      $("#btnStartDossier").classList.add("hidden");
      demarrer();
    }
  });
  Depart.garde();
  try {
    await preparerAccueil();
  } catch (e) {
    Depart.erreur(e, "préparation");
  }
  PriseEnMain.boutonAccueil();
  Depart._pret();
  if (new URLSearchParams(location.search).has("demo")) demarrer();
  /* la classe de démonstration démarre seule ; avec « &depart » dans l'adresse (films de la page de présentation),
     l'écran d'accueil attend « Commencer », comme dans une vraie classe */
  if (DEMO) {
    if (new URLSearchParams(location.search).has("depart")) await Depart.fini;
    else await demarrer();
    Demonstration.installer();
    /* version en ligne : le visiteur découvre Glacis par la prise en main (demande du 6 décembre 2026) */
    if (EN_LIGNE) PriseEnMain.ouvrir();
  }
})();
/* au départ, le dossier de la classe : en mémoire pour la démonstration, sinon celui retenu sur ce poste, relié si
   le navigateur l'autorise déjà */
async function brancherLeDossierRetenu() {
  if (DEMO) {
    // classe de démonstration : un dossier en mémoire, jamais celui retenu sur ce poste
    Dossier.retablir({ handle: Demonstration.dossier() });
    try {
      await Dossier.brancher(Dossier.handle);
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "démarrage : dossier de démonstration");
    }
  } else if (Dossier.supporte) {
    Dossier.retablir({
      handle:
        (AppliBureau.actif
          ? await AppliBureau.dossierRetenu()
          : await Depart.delai(DossierRetenu.get("dossier"), 4000)) || null, // application : le chemin retenu sur ce poste
    });
    if (Dossier.handle) {
      try {
        if ((await Dossier.handle.queryPermission({ mode: "readwrite" })) === "granted")
          await Dossier.brancher(Dossier.handle);
      } catch (e) {
        console.warn(e);
        JournalErreurs.rattrapee(e, "démarrage : branchement du dossier");
      }
    }
  }
}
/* la note sous « Commencer » : ce qu'il advient du dossier de la classe */
function noteDuDossier() {
  if (!Dossier.supporte)
    return (
      "Ce navigateur ne peut pas enregistrer dans un dossier : les données resteront dans le navigateur. " +
      "Pour enregistrer dans un dossier (Nuage, clé USB), ouvrez le logiciel avec Microsoft Edge."
    );
  if (Store.dir) return `Dossier « ${Dossier.nom} » connecté.`;
  if (Dossier.handle)
    return (
      `En cliquant sur « Commencer », autorisez l'accès au dossier « ${Dossier.handle.name} ». ` +
      `Si le navigateur propose « Autoriser à chaque visite », choisissez-le : vous n'aurez plus à le faire.`
    );
  return "";
}
/** Prépare l'accueil : icônes, stockage, thème, date, liens, puis les boutons. */
async function preparerAccueil() {
  Depart.etape("icônes", () => hydraterIcones());
  await Depart.delai(Store.prechargerGros(), 4000); // un stockage du navigateur qui ne répond pas ne retient pas l'accueil
  Depart.etape("thème", () => appliquerTheme());
  $("#startDate").textContent = majuscule(dateTexte(maintenant()));
  Depart.etape("liens", () => {
    nettoyerLiens();
    rendreLiensBarre();
  });
  await brancherLeDossierRetenu();
  if (Dossier.supporte && !Dossier.handle) $("#btnStartDossier").classList.remove("hidden");
  if (!window.__depart?.erreurs.length) $("#startNote").textContent = noteDuDossier();
  $("#startNote").classList.toggle("ok", !!Store.dir && !window.__depart?.erreurs.length);
  if (!window.__depart?.erreurs.length) $("#startNote").classList.remove("depPb"); // « Chargement de Glacis… » ou le texte écrit d'avance (index.html) cèdent la place
  Depart.etape("journée", () => {
    rendreEntete();
    rendreJournee(true);
  });
  Cadence.chaque(1, boucle);
  Cadence.demarrer(); // une seule minuterie pour toute l'appli (coeur/cadence.js)
  Depart.etape("mises à jour", () => {
    MiseAJour.ouverture();
  }); // nouvelle version : proposée sur l'écran d'accueil, avant la classe (coeur/mises-a-jour.js)
}

/* les touches des raccourcis, affichées sur les tuiles du dock (coeur/lanceur.js) */
Lanceur.declarerTouches(act => {
  const raccourci = Raccourcis.LISTE.find(raccourci => raccourci.act === act);
  return raccourci && Raccourcis.touche(raccourci);
});
Lanceur.init(); // le dock, une fois tous les modules chargés

export { boucle, Depart };
