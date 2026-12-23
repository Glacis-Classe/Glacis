/* Horloge : présentations CP, CE1, CE2, CM (durées) ; lire et placer l'heure.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « horloge » des préférences (présentation, demi-heures, réponse montrée).
   Accroches : affichée par outils-permanents.js (entrée « horloge » de OUTILS) ; heure écrite en lettres par
     coeur/nombres-en-lettres.js (phrase de l'heure : Horloge.ecrit).
   Pourquoi ainsi (demandes et décisions d'origine) :
   Programme de cycle 2 (B.O. du 31 octobre 2024) : CP heures entières (aiguilles jusqu'à 12) ; CE1 demi-heures et
   quarts d'heure, 24 heures ; CE2 heures et minutes, durées. Lecture à confirmer. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { son } from "../coeur/son-et-ecran.js";
import { maintenant } from "../coeur/temps.js";
import { cadranHtml } from "./horloge-cadran.js";
import { brancherSvg } from "./horloge-gestes.js";
import { h24EnLettres, heureEnLettres, momentDeLaJournee } from "./horloge-lettres.js";

/** Une présentation de l'horloge : son nom, le pas des minutes, et ce qu'elle montre (minutes au bord, heures de 13 à
 *  24, moment de la journée dit avec l'heure, durées).
 *  @typedef {{ nom: string, pas: number, minutes: boolean, h24: boolean, journee?: boolean, duree?: boolean }}
 *    PresentationDHorloge */
/** Les réglages gardés de l'horloge : la présentation (« cp », « ce1 », « ce2 », « cm »), les demi-heures en plus (CP),
 *  l'heure écrite montrée ou cachée. « quarts » est l'ancienne case « quarts d'heure ».
 *  @typedef {{ pres: string, demi: boolean, reponse: boolean, quarts?: boolean }} PreferencesDeLHorloge */
/** Une heure de la journée : h de 0 à 23, et les minutes. @typedef {{ h: number, minute: number }} HeureDuJour */
/** L'heure écrite : en chiffres, en mots, et l'autre façon de la dire (sinon vide).
 *  @typedef {{ chiffres: string, mots: string, autre: string }} HeureEcrite */

/** Les présentations de l'horloge par niveau (CP, CE1, CE2, CM) : pas des aiguilles, minutes, 24 heures, durées.
 *  @type {Record<string, PresentationDHorloge>} */
const PRES_HORLOGE = {
  cp: { nom: "CP · heures entières", pas: 60, minutes: false, h24: false },
  ce1: { nom: "CE1 · demi-heures et quarts d'heure, 24 heures", pas: 15, minutes: false, h24: true, journee: true },
  ce2: { nom: "CE2 · à la minute, avec durées", pas: 1, minutes: true, h24: true, journee: true, duree: true },
  cm: { nom: "CM · heures et durées", pas: 1, minutes: true, h24: true, journee: true, duree: true },
};
/** la case « demi-heures » (présentation du CP)
 *  @param {boolean} cochee @returns {MorceauHtml} */
const caseDesDemiHeures = cochee =>
  html`<label class="caseACocher"><input type="checkbox" id="horlogeDemiHeure"${cochee ? html` checked` : ""}> demi-heures</label>`;
/** un bouton de la capsule, en icône ; « actif » (s'il est donné) dit s'il est enfoncé
 *  @param {string} id
 *  @param {string} nom
 *  @param {string} icone
 *  @param {boolean} [actif]
 *  @returns {MorceauHtml} */
const boutonDHorloge = (id, nom, icone, actif) => {
  const pression = actif === undefined ? "" : html` aria-pressed="${!!actif}"`;
  return html`<button type="button" class="boutonPictogramme${actif ? " on" : ""}" id="${id}" title="${nom}" aria-label="${nom}"${pression}>${svg(icone)}</button>`;
};
/** L'horloge à aiguilles : lire l'heure, la placer. `Horloge.ecrit(h, m)` donne la phrase de l'heure. `Horloge.ouvrir()` ouvre sa fenêtre. */
const Horloge = {
  /** L'heure affichée (0 à 23). */
  h: 9,
  /** Les minutes affichées. */
  minute: 0,
  /** Minuterie de « l'horloge suit l'heure réelle » (sinon null).
   *  @type {?ReturnType<typeof setInterval>} */
  marche: null,
  /** L'heure à placer en mode « À placer » : { h, minute } (sinon null).
   *  @type {?HeureDuJour} */
  cible: null,
  /** Résultat de la vérification : « ok » ou « faux » (sinon null).
   *  @type {?("ok" | "faux")} */
  verdict: null,
  /** Heure de départ gardée pour mesurer une durée, en minutes depuis minuit (sinon null).
   *  @type {?number} */
  depart: null,
  /** Aiguille déplacée à la souris : « h » (heures) ou « m » (minutes), sinon null.
   *  @type {?("h" | "m")} */
  glisse: null,
  /** Fenêtre de l'outil quand elle est ouverte (sinon null).
   *  @type {?HTMLElement} */
  fenetre: null,
  /** Corps de la dernière fenêtre ouverte (indéfini avant la première : $ cherche alors dans toute la page).
   *  @type {ElementDePage | undefined} */
  corps: undefined,
  /** Tiroir des réglages de cette fenêtre (sinon null).
   *  @type {?import("../coeur/panneaux.js").TiroirDePanneau} */
  tiroir: null,
  /* « demi » : demi-heures en plus des heures entières (CP). L'ancienne case « quarts d'heure » (clé « quarts ») se lit comme « demi ». */
  prefs() {
    const /** @type {Partial<PreferencesDeLHorloge>} */ enregistres = Prefs.lire().horloge || {},
      preferences = { pres: "cp", demi: false, reponse: true, ...enregistres };
    if (enregistres.demi === undefined && enregistres.quarts) preferences.demi = true;
    delete preferences.quarts;
    return preferences;
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre.
   *  @param {(preferences: PreferencesDeLHorloge) => unknown} modification */
  regler(modification) {
    const preferences = this.prefs();
    modification(preferences);
    Prefs.ecrire({ horloge: preferences });
  },
  pres() {
    return PRES_HORLOGE[this.prefs().pres] || PRES_HORLOGE.cp;
  },
  /* le pas des minutes : 60 (heures pleines) ou 30 (demi-heures) au CP, celui de la présentation sinon */
  pas() {
    const preferences = this.prefs();
    if (preferences.pres !== "cp") return this.pres().pas;
    return preferences.demi ? 30 : 60;
  },
  /** Ouvre (ou ferme) la fenêtre de l'horloge. */
  ouvrir() {
    Panneaux.basculer(
      "horloge",
      { titre: "Horloge", icone: "horloge", largeur: 44, h: 40, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        corps.classList.add("horlogeCorps");
        this.monterEnTete(panneau);
        new ResizeObserver(() => this.disposer()).observe(corps);
        this.construire();
      }
    );
  },
  /** l'en-tête dans le gabarit : tiroir ⚙ (présentation, demi-heures) et « ? » ; les actions sont dans la capsule
   *  @param {HTMLElement} panneau */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    const gabarit = Panneaux.gabarit(panneau, {
      reglages: { nom: "Réglages de l'horloge", construire: zone => this.dessinerTiroir(zone) },
      aide: () => this.bulles(),
    });
    this.tiroir = gabarit.tiroir;
    /** @type {import("../coeur/panneaux.js").TiroirDePanneau} */ (gabarit.tiroir).element.dataset.tour =
      "horloge.reglages";
    panneau.addEventListener("fermeture", () => {
      this.arreterMarche();
      this.fenetre = this.tiroir = null;
    });
  },
  /** le niveau (présentation) et les demi-heures du CP : réglés une fois pour la classe
   *  @param {HTMLElement} zone */
  dessinerTiroir(zone) {
    const preferences = this.prefs();
    zone.innerHTML = html`<div class="titreDeGroupe">Présentation</div><select id="horlogePresentation" aria-label="Présentation">${Object.entries(
      PRES_HORLOGE
    ).map(
      ([cle, presentation]) =>
        html`<option value="${cle}"${preferences.pres === cle ? html` selected` : ""}>${presentation.nom}</option>`
    )}</select>
      ${preferences.pres === "cp" ? caseDesDemiHeures(preferences.demi) : ""}`;
    this.brancherReglages(zone);
  },
  /** Les bulles d'aide : ce que fait chaque commande de la fenêtre. */
  bulles() {
    const avecMinutes = this.pas() < 60;
    return [
      { sur: "#horlogeDessinSvg", texte: "Glissez les aiguilles pour régler l'heure." },
      { sur: "#horlogeReponse", texte: "Montrer ou cacher l'heure écrite." },
      { sur: '[data-horloge-heure="1"]', texte: "Une heure de plus ou de moins." },
      ...(avecMinutes ? [{ sur: '[data-outil-mode="1"]', texte: "Avancer ou reculer la grande aiguille." }] : []),
      { sur: "#horlogePlacer", texte: "Une heure écrite est donnée : placer les aiguilles, puis vérifier." },
      { sur: "#hzAlea", texte: "Une heure au hasard, pour la lire." },
      { sur: "#hzNow", texte: "L'heure qu'il est." },
      { sur: "#hzMar", texte: "L'horloge suit l'heure réelle." },
      ...(this.pres().duree
        ? [
            {
              sur: "#hzDep",
              texte: "Garder l'heure affichée comme départ, puis avancer les aiguilles : la durée s'affiche.",
            },
          ]
        : []),
      { sur: ".boutonReglagesPanneau", texte: "Réglages : présentation (CP, CE1, CE2, CM) et demi-heures." },
    ];
  },
  /** Dessine toute la fenêtre : cadran, heure écrite, commandes. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    corps.innerHTML = html`${this.contenuHtml(this.prefs(), this.pres())}`;
    const fenetre = /** @type {HTMLElement} */ (this.fenetre);
    Panneaux.capsule(fenetre, this.capsuleHtml(this.pres()));
    this.brancherAiguilles(corps);
    this.brancherActions(fenetre);
    brancherSvg(this);
    this.dessiner();
    this.disposer();
  },
  /** Le contenu de la fenêtre : cadran, texte de l'heure et boutons d'heures et de minutes.
   *  @param {PreferencesDeLHorloge} preferences
   *  @param {PresentationDHorloge} presentation */
  contenuHtml(preferences, presentation) {
    // un réglage pas à pas : « − », le nom, « + »
    /** @param {string} nom @param {MorceauHtml} attribut @param {string} libelle */
    const pas = (nom, attribut, libelle) =>
      html`<span class="pasApas" title="${libelle}"><button type="button" class="boutonPictogramme" ${attribut}="-1" title="${libelle} de moins" aria-label="${libelle} de \
moins">${svg("moins")}</button><b>${nom}</b><button type="button" class="boutonPictogramme" ${attribut}="1" title="${libelle} de plus" aria-label="${libelle} de \
plus">${svg("ajouter")}</button></span>`;
    return html`<div class="horlogeEnsemble">
      <div class="horlogePrincipal"><div class="horlogeCadran"><svg class="horlogeDessin" viewBox="-112 -112 224 224" id="horlogeDessinSvg"></svg></div><div class="horlogeZoneTexte"
        id="horlogeTexte"></div></div>
      <div class="horlogeBoutons">
        <button type="button" class="valeur${preferences.reponse ? " on" : ""}" id="horlogeReponse" aria-pressed="${String(preferences.reponse)}" title="Montrer ou cacher l'heure \
écrite">${svg(preferences.reponse ? "oeil" : "cache", "iconeSvg iconeDansTexte")}Heure écrite</button>
        ${pas("heures", html`data-horloge-heure`, "Une heure")}${this.pas() < 60 ? pas("minutes", html`data-outil-mode`, `${this.pas()} min`) : ""}
      </div></div>`;
  },
  /** l'action principale (pictogramme et mot) : donner une heure à placer, la vérifier, puis en donner une autre
   *  @returns {[MorceauHtml, string]} */
  actionPrincipale() {
    if (!this.cible) return [svg("cible", "iconeSvg iconeDansTexte"), "À placer"];
    if (this.verdict) return [svg("de", "iconeSvg iconeDansTexte"), "Une autre"];
    return [svg("coche", "iconeSvg iconeDansTexte"), "Vérifier"];
  },
  /** en bas : l'action principale (placer les aiguilles, vérifier, une autre) et les actions de l'horloge en icônes
   *  @param {PresentationDHorloge} presentation */
  capsuleHtml(presentation) {
    const bouton = boutonDHorloge,
      prim = this.actionPrincipale(),
      marche = bouton(
        "hzMar",
        this.marche ? "Arrêter la marche" : "L'horloge suit l'heure réelle",
        this.marche ? "stop" : "lectureMedia",
        !!this.marche
      ),
      aUnDepart = this.depart != null,
      depart = bouton(
        "hzDep",
        aUnDepart ? "Effacer la durée" : "Départ ici : garder l'heure affichée, puis avancer les aiguilles",
        aUnDepart ? "gomme" : "drapeau",
        aUnDepart
      );
    return html`<button class="btn actionPrincipale" id="horlogePlacer" title="Une heure écrite est donnée : placer les aiguilles, puis vérifier">${prim[0]}${prim[1]}</button>
      ${bouton("hzAlea", "Une heure au hasard, pour la lire", "de")}${bouton("hzNow", "L'heure qu'il est", "horloge")}${marche}
      ${presentation.duree ? depart : ""}`;
  },
  /** présentation, demi-heures (dans le tiroir) et heure écrite ou cachée (sur l'objet)
   *  @param {HTMLElement} zone */
  brancherReglages(zone) {
    elementExige("#horlogePresentation", zone).onchange = evenement => {
      this.regler(
        preferences => (preferences.pres = /** @type {string} */ (/** @type {EventTarget} */ (evenement.target).value))
      );
      this.depart = null;
      this.cible = null;
      this.caler();
      this.construire();
      this.tiroir?.rendre();
    };
    $("#horlogeDemiHeure", zone)?.addEventListener("change", evenement => {
      this.regler(preferences => (preferences.demi = !!(/** @type {EventTarget} */ (evenement.target).checked)));
      this.caler();
      this.construire();
    });
  },
  /** −1 h, +1 h, minutes, et l'heure écrite ou cachée
   *  @param {HTMLElement} corps */
  brancherAiguilles(corps) {
    elementExige("#horlogeReponse", corps).onclick = () => {
      this.regler(preferences => (preferences.reponse = !preferences.reponse));
      this.construire();
    };
    corps.querySelectorAll("[data-outil-mode]").forEach(
      element =>
        (element.onclick = () => {
          this.arreterMarche();
          this.ajouterMinutes(+(/** @type {string} */ (element.dataset.outilMode)) * this.pas());
        })
    );
    corps.querySelectorAll("[data-horloge-heure]").forEach(
      element =>
        (element.onclick = () => {
          this.arreterMarche();
          this.ajouterMinutes(+(/** @type {string} */ (element.dataset.horlogeHeure)) * 60);
        })
    );
  },
  /** au hasard, à placer, maintenant, en marche, durée (la capsule de la fenêtre)
   *  @param {HTMLElement} fenetre */
  brancherActions(fenetre) {
    elementExige("#hzAlea", fenetre).onclick = () => {
      this.arreterMarche();
      this.cible = null;
      this.verdict = null;
      this.hasard();
      this.regler(preferences => (preferences.reponse = false));
      this.construire();
    };
    elementExige("#horlogePlacer", fenetre).onclick = () =>
      this.cible && !this.verdict ? this.verifier() : this.aPlacer();
    elementExige("#hzNow", fenetre).onclick = () => {
      this.cible = null;
      const date = maintenant();
      this.poser(date.getHours(), date.getMinutes(), true);
    };
    elementExige("#hzMar", fenetre).onclick = () => {
      if (this.marche) this.arreterMarche();
      else {
        this.cible = null;
        this.marche = setInterval(() => {
          const date = maintenant();
          this.poser(date.getHours(), date.getMinutes(), true);
        }, 1000);
        const date = maintenant();
        this.poser(date.getHours(), date.getMinutes(), true);
      }
      this.construire();
    };
    $("#hzDep", fenetre)?.addEventListener("click", () => {
      this.depart = this.depart != null ? null : this.h * 60 + this.minute;
      this.construire();
    });
  },
  /** Passe la fenêtre en disposition large (cadran à côté du texte) ou haute, selon sa forme. */
  disposer() {
    const corps = this.corps,
      principal = $(".horlogePrincipal", corps);
    if (!principal) return;
    const cadre = principal.getBoundingClientRect();
    principal.classList.toggle("horlogeEnLargeur", cadre.width > cadre.height * 1.25);
  },
  /** Arrête la marche en temps réel et remet le bouton à son état de départ. */
  arreterMarche() {
    if (this.marche) {
      clearInterval(this.marche);
      this.marche = null;
      const bouton = this.fenetre && $("#hzMar", this.fenetre);
      if (bouton) {
        bouton.classList.remove("on");
        bouton.setAttribute("aria-pressed", "false");
        bouton.innerHTML = html`${svg("lectureMedia")}`;
      }
    }
  },
  /** Arrondit les minutes au pas de la présentation choisie (et passe à l'heure suivante si on atteint 60). */
  caler() {
    const pas = this.pas();
    this.minute = Math.round(this.minute / pas) * pas;
    if (this.minute >= 60) {
      this.minute = 0;
      this.h = (this.h + 1) % 24;
    }
  },
  /** Affiche l'heure h:minute (« exact » : sans l'arrondir au pas).
   *  @param {number} h
   *  @param {number} minute
   *  @param {boolean} [exact] */
  poser(h, minute, exact) {
    this.h = ((h % 24) + 24) % 24;
    this.minute = minute;
    if (!exact) this.caler();
    this.dessiner();
  },
  /** Avance ou recule l'heure du nombre de minutes donné.
   *  @param {number} n */
  ajouterMinutes(n) {
    let total = this.h * 60 + this.minute + n;
    total = ((total % 1440) + 1440) % 1440;
    this.verdict = null;
    this.poser(Math.floor(total / 60), total % 60);
  },
  /** Tire une heure au hasard, différente de l'heure affichée. */
  hasard() {
    const pas = this.pas(),
      preferences = this.prefs();
    let h, minute;
    do {
      h = preferences.pres === "cp" ? 1 + Math.floor(Math.random() * 12) : Math.floor(Math.random() * 24);
      minute = Math.floor(Math.random() * (60 / pas)) * pas;
    } while (h === this.h && minute === this.minute);
    this.poser(h, minute, true);
  },
  /** Choisit une heure à placer et remet les aiguilles à midi ou minuit. */
  aPlacer() {
    this.arreterMarche();
    this.verdict = null;
    const heureAvant = this.h,
      minuteAvant = this.minute;
    this.hasard();
    this.cible = { h: this.h, minute: this.minute };
    this.poser(this.cible.h >= 12 ? 12 : 0, 0, true);
    if (this.h === this.cible.h && this.minute === this.cible.minute) this.poser(heureAvant, minuteAvant, true);
    this.construire();
  },
  /** Vérifie la position des aiguilles par rapport à l'heure à placer. */
  verifier() {
    const cible = this.cible;
    if (!cible) return;
    this.verdict = this.h % 12 === cible.h % 12 && this.minute === cible.minute ? "ok" : "faux";
    if (this.verdict === "ok")
      son?.([
        [880, 0, 0.12, 0.25],
        [1320, 0.13, 0.18, 0.25],
      ]);
    this.dessiner();
    const bouton = this.fenetre && $("#horlogePlacer", this.fenetre);
    if (bouton) bouton.innerHTML = html`${svg("de", "iconeSvg iconeDansTexte")}Une autre`;
  },
  /** ----- écriture de l'heure -----
   *  @param {number} h
   *  @param {number} minute
   *  @returns {HeureEcrite} */
  ecrit(h, minute) {
    const preferences = this.prefs(),
      presentation = this.pres(),
      h12 = h % 12 || 12,
      minutesTexte = String(minute).padStart(2, "0");
    const lettres = heureEnLettres(h, minute);
    const dit = minute > 30 && minute % 5 === 0 ? (h + 1) % 24 : h; // l'heure dite : « midi moins le quart » dit midi
    const moment = momentDeLaJournee(h);
    const momentDit = dit % 12 === 0 ? "" : moment;
    if (preferences.pres === "cp")
      return { chiffres: `${h12} h${minute ? " " + minutesTexte : ""}`, mots: `Il est ${lettres}.`, autre: "" };
    return {
      chiffres: `${h} h ${minutesTexte}`,
      mots: `Il est ${lettres}${presentation.journee ? momentDit : ""}.`,
      autre: `ou ${h12} h ${minutesTexte}${moment} · ${h24EnLettres(h, minute)}`,
    };
  },
  /** Écrit la durée écoulée depuis l'heure de départ (CE2 et CM). */
  dureeHtml() {
    if (this.depart == null) return "";
    const ecoule = (((this.h * 60 + this.minute - this.depart) % 1440) + 1440) % 1440,
      heuresEcoulees = Math.floor(ecoule / 60),
      minutesEcoulees = ecoule % 60;
    /** @param {number} total */
    const fmt = total => `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")}`;
    return html`<div class="horlogeDureeAffichee"><span>Départ : <b>${fmt(this.depart)}</b></span><span>Arrivée : <b>${fmt(this.h * 60 + this.minute)}</b></span><span class="horlogeDuree">Durée : \
<b>${heuresEcoulees ? heuresEcoulees + " h " : ""}${heuresEcoulees && !minutesEcoulees ? "" : minutesEcoulees + " min"}</b></span></div>`;
  },
  /** Dessine le cadran : graduations, nombres, aiguilles (fantômes du départ et de la bonne réponse), secteur de
   *  durée, texte. */
  dessiner() {
    const dessin = $("#horlogeDessinSvg", this.corps),
      texte = $("#horlogeTexte", this.corps);
    if (!dessin) return;
    const preferences = this.prefs(),
      presentation = this.pres();
    dessin.innerHTML = html`${cadranHtml(presentation, {
      heure: this.h,
      minute: this.minute,
      depart: this.depart,
      cible: this.cible,
      verdict: this.verdict,
    })}`;
    if (texte) this.ecrireLeTexte(texte, preferences);
  },
  /** le texte sous l'horloge : l'heure à placer (et le verdict), ou l'heure lue, ou la question si elle est cachée
   *  @param {HTMLElement} texte
   *  @param {PreferencesDeLHorloge} preferences */
  ecrireLeTexte(texte, preferences) {
    if (this.cible) {
      const e = this.ecrit(this.cible.h, this.cible.minute);
      const mots = e.mots.replace(/^Il est /, "").replace(/\.$/, "");
      texte.innerHTML = html`<div class="horlogeConsigne">Place les aiguilles :</div><div class="horlogeHeureDemandee">${e.chiffres}</div><div class="horlogeMots">${mots}</div>
        ${VERDICTS.get(this.verdict) || ""}`;
      return;
    }
    const e = this.ecrit(this.h, this.minute),
      autre = e.autre ? html`<div class="horlogeAutre">${e.autre}</div>` : "";
    texte.innerHTML = preferences.reponse
      ? html`<div class="horlogeHeureDemandee">${e.chiffres}</div><div class="horlogeMots">${e.mots}</div>${autre}${this.dureeHtml()}`
      : html`<div class="horlogeHeureDemandee cache">? h ??</div><div class="horlogeMots small">Quelle heure est-il ? « Heure cachée » pour vérifier.</div>${this.dureeHtml()}`;
  },
};
/* le verdict sous l'heure à placer */
/** @type {Map<?string, MorceauHtml>} */
const VERDICTS = new Map([
  ["ok", html`<div class="horlogeVerdict ok">✓ Bravo !</div>`],
  ["faux", html`<div class="horlogeVerdict faux">Pas tout à fait : la bonne position est en pointillés.</div>`],
]);

export { PRES_HORLOGE, Horloge };
