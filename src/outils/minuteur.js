/* Minuteur : compte à rebours à disque, alerte, son.
   Couche : fonctions (outils/). Le bouton « jusqu'à la fin de l'activité » lit l'activité en cours par le socle
     (activiteEnCours, coeur/application.js : geste déclaré par journee/rendu.js ; ce module n'importe pas la journée,
     qui l'importe).
   Données : lit et écrit la section « minuteur » des préférences (cadran, réglages affichés, valeurs de
     PREFS_DEFAUT.minuteur).
   Accroches : écoute « edt:change » (libellés automatiques) ; déclare la pastille du dock tant qu'il marche
     (Lanceur.declarerPastille). */
import { activiteEnCours, demarre } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { son, SON_ALERTE, SON_FIN } from "../coeur/son-et-ecran.js";
import { PREFS_DEFAUT } from "../coeur/stockage.js";
import { ecrouDesReglages, graduationsHtml, minChiffres, minDuree, reglagesHtml } from "./minuteur-affichage.js";
import { brancherCadran, saisir } from "./minuteur-gestes.js";

const MIN_MINUTEUR = 30000; // durée minimale : 30 s
const MAX_MINUTEUR = 120 * 60000; // durée maximale : 2 h
/** Les réglages du minuteur : le cadran (« plein » ou « 60 »), la couleur de la part colorée, le son de fin.
 *  @typedef {{ cadran: string, couleur: string, son: boolean }} PreferencesDuMinuteur */
/** Le minuteur : compte à rebours à disque, avec alerte et son. `Minuteur.ouvrir()` ouvre sa fenêtre ; `Minuteur.fin` n'est pas nul tant qu'il marche. */
const Minuteur = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {{manuel?: boolean, act?: string, ens?: string}} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Durée choisie (en millisecondes). */
  total: 5 * 60000,
  /** Temps qui reste (en millisecondes). */
  reste: 5 * 60000,
  /** Instant de la fin du décompte quand il marche (sinon null).
   *  @type {?number} */
  fin: null,
  /** Numéro de la minuterie qui rafraîchit l'affichage (sinon null).
   *  @type {?ReturnType<typeof setInterval>} */
  intervalle: null,
  /** Vrai quand l'alerte de la dernière minute a déjà sonné. */
  alerteFaite: false,
  /** Vrai quand les libellés ont été tapés à la main (ils ne suivent plus l'emploi du temps). */
  manuel: false,
  /** Libellé de l'activité en cours. */
  act: "",
  /** Libellé de l'activité suivante (« Ensuite : … »). */
  ens: "",
  /** Vrai pendant la saisie de la durée au clavier. */
  saisie: false,
  /** Tiroir des réglages (sinon null).
   *  @type {?import("../coeur/panneaux.js").TiroirDePanneau} */
  tiroir: null,
  /** La durée des graduations déjà dessinées (« cadran|total »), pour ne les redessiner que si elle change. */
  cleTk: "",
  /** En marche ou non, tel que la pastille du dock le montre (indéfini avant le premier dessin).
   *  @type {boolean | undefined} */
  etatDock: undefined,
  /** Les réglages. cadran : « plein » (le disque entier représente la durée choisie) ou « 60 » (cadran de 60 minutes,
   *  minutes dans le sens des aiguilles) ; durées, ajustement fin et affichage sont dans le tiroir de l'écrou, fermé à
   *  chaque ouverture. @returns {PreferencesDuMinuteur} */
  prefs() {
    return { cadran: "plein", ...PREFS_DEFAUT.minuteur, ...(Prefs.lire().minuteur || {}) };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre.
   *  @param {(reglages: PreferencesDuMinuteur) => unknown} modification */
  pref(modification) {
    const reglages = this.prefs();
    modification(reglages);
    Prefs.ecrire({ minuteur: reglages });
  },
  /** La fenêtre flottante détachée (sinon null).
   *  @type {?Window} */
  pip: null,
  racine() {
    return this.pip ? this.pip.document : document;
  },
  /** L'élément du minuteur trouvé par son sélecteur, dans la page ou dans la fenêtre détachée.
   *  @param {string} selecteur @returns {?ElementDePage} */
  chercher(selecteur) {
    return this.racine().querySelector(selecteur);
  },
  visible() {
    return !!this.pip || !!document.getElementById("panneau-minuteur");
  },
  /** Ouvre (ou ferme) la fenêtre du minuteur ; une place retenue à l'ancienne taille prend la nouvelle. */
  ouvrir() {
    if (this.pip) {
      this.pip.focus();
      return;
    }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    /* fenêtre agrandie le 14 novembre 2026 (24 × 40 → 30 × 44 rem) : une place retenue à l'ancienne taille d'origine prend la nouvelle */
    const memoire = Panneaux.memoire(),
      ancienne = memoire.minuteur;
    if (
      !document.getElementById("panneau-minuteur") &&
      ancienne &&
      Math.abs(ancienne.w / rem - 24) < 0.6 &&
      Math.abs(ancienne.h / rem - 40) < 0.6
    ) {
      memoire.minuteur = {
        w: 30 * rem,
        h: 44 * rem,
        x: Math.max(0, Math.min(ancienne.x - 6 * rem, innerWidth - 30 * rem - 10)),
        y: Math.max(0, Math.min(ancienne.y, innerHeight - 44 * rem - 10)),
      };
      try {
        localStorage.setItem(Panneaux.CLE, JSON.stringify(memoire));
      } catch (e) {
        JournalErreurs.rattrapee(e, "Minuteur : taille de la fenêtre");
      }
    }
    Panneaux.basculer(
      "minuteur",
      {
        titre: "Minuteur",
        icone: "minuteur",
        largeur: 30,
        h: 44,
        x: innerWidth - (6.2 + 31.5) * rem,
        y: 5.6 * rem,
        agrandir: true,
      },
      (corps, panneau) => {
        if ("documentPictureInPicture" in window) {
          Panneaux.action(panneau, {
            icone: "detacher",
            nom: "Détacher : garder le minuteur au-dessus de toutes les fenêtres (autres logiciels, sites…)",
            clic: () => this.detacher(),
          });
        }
        this.construire(corps, panneau);
      }
    );
  },
  /** Détache le minuteur dans une fenêtre flottante, au-dessus des autres logiciels. */
  async detacher() {
    try {
      const fenetreFlottante = await /** @type {NonNullable<Window["documentPictureInPicture"]>} */ (
        window.documentPictureInPicture
      ).requestWindow({ width: 400, height: 640 });
      document
        .querySelectorAll("style")
        .forEach(feuilleStyle => fenetreFlottante.document.head.append(feuilleStyle.cloneNode(true)));
      fenetreFlottante.document.documentElement.setAttribute(
        "style",
        document.documentElement.getAttribute("style") || ""
      );
      fenetreFlottante.document.documentElement.style.fontSize = "14px";
      fenetreFlottante.document.title = "Minuteur";
      fenetreFlottante.document.body.className = "minuteurFlottant";
      this.pip = fenetreFlottante;
      Panneaux.fermer("minuteur");
      const corps = fenetreFlottante.document.createElement("div");
      corps.className = "panneauCorps";
      fenetreFlottante.document.body.append(corps);
      this.construire(corps, null);
      fenetreFlottante.addEventListener("pagehide", () => {
        this.pip = null;
        this.saisie = false;
        if (demarre) this.ouvrir();
      });
    } catch (e) {
      toast(
        "Impossible de détacher le minuteur dans ce navigateur (" + /** @type {Error} */ (e).message + ").",
        "warn"
      );
    }
  },
  /** la fenêtre (p) : le disque au centre, la capsule en bas (−1 min · Démarrer · +1 min · Recommencer), les durées, l'ajustement fin et
     l'affichage dans le tiroir ⚙ ; la fenêtre flottante (p nul : un autre document) reprend les mêmes pièces avec son propre écrou
   * @param {HTMLElement} corps
   * @param {?HTMLElement} [panneau]
   */
  construire(corps, panneau = null) {
    this.saisie = false;
    this.cleTk = "";
    corps.innerHTML = html`<div class="minuteurEnsemble">
      <input class="champActiviteMinuteur" id="minuteurActivite" placeholder="Activité">
      <div class="minuteurZone"><div class="minuteurDisque" id="disqueDuMinuteur"><svg class="minuteurGraduations" id="minuteurCadran" viewBox="-100 -100 200 200" aria-hidden="true"></svg>
        <div class="minuteurDuree"><span class="minuteurDureeNombre" id="minuteurDureeZone" title="Cliquer pour taper une durée"></span><span class="minuteurDisqueSur"
          id="minuteurDepassement"></span></div></div></div>
      <input class="champActiviteMinuteur minuteurEnsuite" id="minuteurEnsuiteChamp" placeholder="Ensuite…">
    </div>`;
    const commande = html`<button type="button" class="btn" data-minuteur-minutes="-1" title="Retirer une minute">− 1 min</button><button type="button" class="btn actionPrincipale"
      id="minuteurDepart"></button><button type="button" class="btn" data-minuteur-minutes="1" title="Ajouter une minute">+ 1 min</button>
      <span class="filet"></span><button type="button" class="boutonPictogramme" id="minuteurRecommencer" title="Recommencer"
        aria-label="Recommencer">${svg("annuler")}</button>${panneau ? "" : ecrouDesReglages()}`;
    const doc = corps.ownerDocument;
    let racineDoc;
    if (panneau) {
      racineDoc = panneau;
      Panneaux.capsule(panneau, commande);
      this.tiroir = Panneaux.tiroir(panneau, {
        nom: "Réglages du minuteur",
        /** Remplit le tiroir des réglages à son ouverture. */
        construire: zone => {
          zone.innerHTML = html`${reglagesHtml(this.prefs())}`;
          this.brancherReglages(zone);
          this.rendre();
        },
      });
      Panneaux.aide(panneau, () => this.bulles());
    } else {
      racineDoc = doc.body;
      this.tiroir = null;
      const cap = doc.createElement("div");
      cap.className = "capsule";
      cap.innerHTML = html`${commande}`;
      doc.body.append(cap);
      const tiroirFlottant = doc.createElement("aside");
      tiroirFlottant.className = "tiroirReglages";
      tiroirFlottant.setAttribute("aria-label", "Réglages du minuteur");
      tiroirFlottant.innerHTML = html`${reglagesHtml(this.prefs())}`;
      doc.body.append(tiroirFlottant);
      this.brancherReglages(tiroirFlottant);
      elementExige("#minuteurBoutonReglages", racineDoc).onclick = () => {
        tiroirFlottant.classList.toggle("ouvert");
        this.rendre();
      };
    }
    racineDoc
      .querySelectorAll("[data-minuteur-minutes]")
      .forEach(
        element =>
          (element.onclick = () => this.ajouter(+(/** @type {string} */ (element.dataset.minuteurMinutes)) * 60000))
      );
    elementExige("#minuteurDepart", racineDoc).onclick = () => this.marcheArret();
    elementExige("#minuteurRecommencer", racineDoc).onclick = () => this.regler(this.total);
    elementExige("#minuteurDureeZone", corps).onclick = () => saisir(this);
    const champActivite = /** @type {HTMLInputElement} */ ($("#minuteurActivite", corps)),
      champEnsuite = /** @type {HTMLInputElement} */ ($("#minuteurEnsuiteChamp", corps));
    [champActivite, champEnsuite].forEach(champ =>
      champ.addEventListener("input", () => {
        this.manuel = true;
        this.act = champActivite.value;
        this.ens = champEnsuite.value;
      })
    );
    this.libellesAuto();
    champActivite.value = this.act;
    champEnsuite.value = this.ens;
    brancherCadran(this, /** @type {ElementDePage} */ ($("#disqueDuMinuteur", corps)));
    this.rendre();
  },
  /** Branche les réglages : durées toutes prêtes, ajustements, couleur, cadran, saisie, fin d'activité, son.
   *  @param {HTMLElement} zone */
  brancherReglages(zone) {
    zone
      .querySelectorAll("[data-minutes]")
      .forEach(
        element => (element.onclick = () => this.regler(+(/** @type {string} */ (element.dataset.minutes)) * 60000))
      );
    zone
      .querySelectorAll("[data-minuteur-millisecondes]")
      .forEach(
        element =>
          (element.onclick = () => this.regler(+(/** @type {string} */ (element.dataset.minuteurMillisecondes))))
      );
    zone
      .querySelectorAll("[data-minuteur-secondes]")
      .forEach(
        element =>
          (element.onclick = () => this.ajouter(+(/** @type {string} */ (element.dataset.minuteurSecondes)) * 1000))
      );
    zone.querySelectorAll("[data-couleur-choix]").forEach(
      element =>
        (element.onclick = () => {
          this.pref(reglages => (reglages.couleur = /** @type {string} */ (element.dataset.couleurChoix)));
          this.rendre();
        })
    );
    zone.querySelectorAll("[data-cad]").forEach(
      element =>
        (element.onclick = () => {
          this.pref(reglages => (reglages.cadran = /** @type {string} */ (element.dataset.cad)));
          zone.querySelectorAll("[data-cad]").forEach(voisin => voisin.classList.toggle("on", voisin === element));
          this.rendre();
        })
    );
    elementExige("#minuteurBoutonTaper", zone).onclick = () => {
      zone.classList.remove("ouvert"); // le tiroir recouvre les chiffres : on le referme pour les taper
      saisir(this);
    };
    elementExige("#minuteurFinActivite", zone).onclick = () => {
      const activite = activiteEnCours();
      if (!activite) return toast("Aucune activité en cours dans l'emploi du temps.");
      this.regler(Math.max(60000, Math.round(activite.reste * 60000)));
    };
    elementExige("#minuteurChoixSonnerie", zone).onchange = evenement =>
      this.pref(reglages => (reglages.son = !!(/** @type {EventTarget} */ (evenement.target).checked)));
  },
  /* une bulle par commande (le « ? ») */
  bulles() {
    return [
      { sur: ".minuteurZone", texte: "Le temps qui reste. Un clic sur les chiffres permet de taper une durée." },
      { sur: '[data-minuteur-minutes="-1"]', texte: "Retire une minute." },
      { sur: "#minuteurDepart", texte: "Démarre le décompte, le met en pause ou le reprend." },
      { sur: '[data-minuteur-minutes="1"]', texte: "Ajoute une minute." },
      { sur: "#minuteurRecommencer", texte: "Recommence : revient à la durée choisie." },
      {
        sur: ".boutonReglagesPanneau",
        texte: "Durées toutes prêtes, ajustement fin, disque ou cadran de 60 minutes, couleur et son.",
      },
    ];
  },
  /* déplier les réglages (tutoriels, visite guidée) */
  fermerReglages() {
    if (this.tiroir) this.tiroir.fermer();
    else this.chercher(".tiroirReglages")?.classList.remove("ouvert");
  },
  /** Ouvre le tiroir des réglages (tutoriels, visite guidée). */
  deplier() {
    if (this.tiroir) this.tiroir.ouvrir();
    else this.chercher(".tiroirReglages")?.classList.add("ouvert");
    this.rendre();
  },
  /* « jusqu'à la fin de l'activité » (bouton de « En ce moment », Accueil) : réglé sur le temps qui reste, lancé aussitôt ;
     fenetre = false (widget Minuteur de l'Accueil) : sans ouvrir la fenêtre du minuteur */
  jusquaFin(fenetre = true) {
    const activite = activiteEnCours();
    if (!activite) return toast("Aucune activité en cours dans l'emploi du temps.", "warn");
    if (fenetre) this.ouvrir();
    this.manuel = false;
    this.libellesAuto();
    this.regler(Math.max(60000, Math.round(activite.reste * 60000)));
    this.marcheArret();
  },
  /** Remplit les libellés de l'activité en cours et de la suivante d'après l'emploi du temps. */
  libellesAuto() {
    if (this.manuel || this.fin) return;
    const activite = activiteEnCours();
    this.act = activite?.creneau.titre || "";
    this.ens = activite?.suivant ? "Ensuite : " + activite.suivant.titre : "";
  },
  /** Règle la durée (en millisecondes, entre 30 s et 2 h) et remet le temps qui reste à cette durée.
   *  @param {number} millisecondes */
  regler(millisecondes) {
    this.arreter();
    this.total = this.reste = Math.max(MIN_MINUTEUR, Math.min(millisecondes, MAX_MINUTEUR));
    this.alerteFaite = this.reste <= 60000;
    this.chercher("#disqueDuMinuteur")?.classList.remove("fini", "alerte");
    this.rendre();
  },
  /** ajuster de ms (négatif : retirer). À l'arrêt, la durée ne descend pas sous 30 s ; en marche, il reste au moins 30 s (ou ce qui restait)
   *  @param {number} millisecondes */
  ajouter(millisecondes) {
    if (this.fin) {
      const restant = this.fin - Date.now();
      this.fin =
        Date.now() + Math.min(MAX_MINUTEUR, Math.max(Math.min(restant, MIN_MINUTEUR), restant + millisecondes));
      this.total = Math.max(this.total + millisecondes, this.fin - Date.now());
    } else {
      this.total = this.reste = Math.max(MIN_MINUTEUR, Math.min(MAX_MINUTEUR, this.reste + millisecondes));
    }
    this.alerteFaite = (this.fin ? this.fin - Date.now() : this.reste) <= 60000;
    this.rendre();
  },
  /** Démarre le décompte, ou le met en pause. */
  marcheArret() {
    if (this.fin) {
      this.reste = this.fin - Date.now();
      this.arreter();
    } else {
      if (this.reste <= 0) this.reste = this.total;
      this.fin = Date.now() + this.reste;
      this.fermerReglages(); // en marche, seul le disque reste : les réglages se rouvrent d'un clic sur ⚙
      this.chercher("#disqueDuMinuteur")?.classList.remove("fini");
      this.intervalle = setInterval(() => this.tic(), 200);
      son([[1, 0, 0.01, 0]]);
    }
    this.rendre();
  },
  /** Arrête le décompte (sans toucher au temps qui reste). */
  arreter() {
    clearInterval(this.intervalle ?? undefined);
    this.intervalle = null;
    this.fin = null;
  },
  /** Un tic du décompte (toutes les 0,2 s) : met à jour le temps, sonne l'alerte puis la fin. */
  tic() {
    this.reste = Math.max(0, /** @type {number} */ (this.fin) - Date.now());
    if (!this.alerteFaite && this.reste <= 60000 && this.total > 90000) {
      this.alerteFaite = true;
      if (this.prefs().son) son(SON_ALERTE);
    }
    if (this.reste <= 0) {
      this.arreter();
      this.reste = 0;
      if (!this.chercher("#disqueDuMinuteur")) this.ouvrir();
      else if (!this.pip) Panneaux.devant(/** @type {HTMLElement} */ ($("#panneau-minuteur"))); // le disque est dans le panneau ouvert
      const disque = this.chercher("#disqueDuMinuteur");
      disque?.classList.remove("alerte");
      disque?.classList.add("fini");
      if (this.prefs().son) son(SON_FIN);
    }
    this.rendre();
  },
  /** la part colorée : sur le cadran, les minutes qui restent dans l'heure ; sur le disque, ce qui reste de la durée
   *  @param {boolean} cadran */
  partQuiReste(cadran) {
    if (cadran) return Math.min(this.reste, 3600000) / 3600000;
    return this.total ? this.reste / this.total : 0;
  },
  /** le disque (ou le cadran), ses graduations, les chiffres et « sur … »
   *  @param {HTMLElement} disque
   *  @param {PreferencesDuMinuteur} preferences
   *  @param {boolean} cadran
   *  @param {boolean} marche */
  rendreLeDisque(disque, preferences, cadran, marche) {
    disque.style.setProperty("--tcol", preferences.couleur);
    disque.style.setProperty("--p", this.partQuiReste(cadran).toFixed(4));
    const cle = `${cadran}|${this.total}`;
    if (cle !== this.cleTk) {
      this.cleTk = cle;
      /** @type {ElementDePage} */ (this.chercher("#minuteurCadran")).innerHTML =
        html`${graduationsHtml(cadran, this.total)}`;
      disque.classList.toggle("cadran", cadran);
    }
    if (!this.saisie)
      /** @type {ElementDePage} */ (this.chercher("#minuteurDureeZone")).textContent = minChiffres(this.reste);
    const sur = this.saisie ? "Entrée pour valider" : `sur ${minDuree(this.total)}`;
    const texteSur = /** @type {ElementDePage} */ (this.chercher("#minuteurDepassement"));
    if (texteSur.textContent !== sur) texteSur.textContent = sur;
    disque.classList.toggle("alerte", marche && this.reste <= 60000 && this.reste > 0);
    disque.classList.toggle("reglable", cadran && !marche);
    disque.classList.toggle("minuteurLong", this.saisie || this.reste >= 3600000);
  },
  /** le bouton principal : « Pause » en marche, « Reprendre » une durée entamée, sinon « Démarrer »
   *  @param {boolean} marche */
  rendreLeBouton(marche) {
    const bouton = /** @type {ElementDePage} */ (this.chercher("#minuteurDepart"));
    let etat = this.reste > 0 && this.reste < this.total ? "Reprendre" : "Démarrer";
    if (marche) etat = "Pause";
    if (bouton.dataset.etat !== etat) {
      bouton.dataset.etat = etat;
      bouton.innerHTML = html`${svg(marche ? "pauseMedia" : "lectureMedia")}<span>${etat}</span>`;
    }
  },
  /** Redessine le disque ou le cadran, les chiffres, le bouton et les réglages d'après l'état. */
  rendre() {
    /* la pastille du dock (coeur/lanceur.js) n'est mise à jour qu'au changement d'état (en marche / arrêté), pas 5 fois par seconde */
    if (this.etatDock !== !!this.fin) {
      this.etatDock = !!this.fin;
      Lanceur.pastille();
    }
    const disque = this.chercher("#disqueDuMinuteur");
    if (!disque) return;
    const preferences = this.prefs(),
      cadran = preferences.cadran === "60",
      marche = !!this.fin;
    this.rendreLeDisque(disque, preferences, cadran, marche);
    this.rendreLeBouton(marche);
    /** @type {ElementDePage} */ (this.chercher(".minuteurEnsemble")).classList.toggle("marche", marche);
    const boutonReglages = this.chercher("#minuteurBoutonReglages"); // la fenêtre flottante a son propre écrou
    if (boutonReglages) {
      const ouvert = !!this.chercher(".tiroirReglages.ouvert");
      boutonReglages.classList.toggle("on", ouvert);
      boutonReglages.setAttribute("aria-pressed", String(ouvert));
    }
    this.racine()
      .querySelectorAll(".tiroirReglages [data-couleur-choix]")
      .forEach(element => element.classList.toggle("on", element.dataset.couleurChoix === preferences.couleur));
  },
};

/* l'emploi du temps ou le plan du jour a changé : les libellés de l'activité en cours suivent */
Crochets.sur("edt:change", () => Minuteur.libellesAuto());

Lanceur.declarerPastille("minuteur", () => !!Minuteur.fin); // minuteur en marche : une pastille dans le dock

export { Minuteur };
