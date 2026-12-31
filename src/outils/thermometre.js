/* Thermomètre : échelle réglable, liquide à faire glisser, valeur à cacher.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « thermo » des préférences (dont la valeur).
   Accroches : affiché par outils-permanents.js (entrée « thermometre » de OUTILS) ; température dite en lettres par
     coeur/nombres-en-lettres.js. */
import { svg } from "../coeur/icones.js";
import { enLettres } from "../coeur/nombres-en-lettres.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";

/** Les réglages du thermomètre (section « thermo » des préférences) : la plage choisie, ses bornes, l'écart entre deux
 *  graduations, la température, la valeur cachée ou non, les repères de l'eau et du corps montrés ou non.
 *  @typedef {{preset: string, min: number, max: number, pas: number, valeur: number, cacher: boolean, reperes: boolean}}
 *    ReglagesThermometre */
/** Une plage proposée ; « perso » n'a pas de bornes à elle.
 *  @typedef {{nom: string, min?: number, max?: number, pas?: number}} PlageDeTemperatures */
/** La hauteur, dans le dessin, d'une température. @typedef {(valeur: number) => number} OrdonneeDUneValeur */
/** @typedef {import("../coeur/panneaux.js").TiroirDePanneau} TiroirDePanneau */

/** @type {Record<string, PlageDeTemperatures>} */
const PLAGES_DE_TEMPERATURES = {
  classe: { nom: "De 0 à 40 °C", min: 0, max: 40, pas: 1 },
  meteo: { nom: "Météo : de −20 à 40 °C", min: -20, max: 40, pas: 1 },
  eau: { nom: "L'eau : de −10 à 110 °C", min: -10, max: 110, pas: 2 },
  corps: { nom: "Le corps : de 35 à 42 °C", min: 35, max: 42, pas: 0.1 },
  perso: { nom: "Personnalisé…" },
};
/* le tube du thermomètre dans son dessin : bord gauche et largeur */
const ABSCISSE_DU_TUBE = 64,
  LARGEUR_DU_TUBE = 26;
/** les pas des graduations selon l'étendue : un nombre écrit tous les 10, 5 ou 1 degrés, un trait moyen entre deux
 *  @param {number} ecart */
function pasDesGraduations(ecart) {
  if (ecart > 25) return { ecrit: 10, moyen: 5 };
  if (ecart > 12) return { ecrit: 5, moyen: 1 };
  return { ecrit: 1, moyen: 0.5 };
}
/** La température que montre une échelle : la graduation la plus proche, dans ses bornes. Ce qu'on lit est ainsi
 *  toujours ce qui est dessiné : de degré en degré, 36,7 °C s'écrit 37 °C et le liquide monte jusqu'à 37.
 *  @param {number} valeur @param {Pick<ReglagesThermometre, "min"|"max"|"pas">} echelle */
function surLEchelle(valeur, { min, max, pas }) {
  const graduation = Math.round((valeur - min) / pas) * pas + min;
  return Math.min(max, Math.max(min, Math.round(graduation * 10) / 10));
}
/** Le thermomètre : échelle réglable, liquide à glisser, valeur à cacher. `Thermometre.ouvrir()` ouvre sa fenêtre. */
const Thermometre = {
  /** Fenêtre du thermomètre quand elle est ouverte (sinon null).
   *  @type {?HTMLElement} */
  fenetre: null,
  /** Corps de la fenêtre (sinon null).
   *  @type {?ElementDePage} */
  corps: null,
  /** Tiroir des réglages (⚙) de cette fenêtre (sinon null).
   *  @type {?TiroirDePanneau} */
  tiroir: null,
  /* pendant un geste (glisser, molette) la valeur reste en mémoire : elle n'est enregistrée qu'au relâcher, ou peu
     après le dernier cran de molette, pas à chaque cran */
  /** @type {?number} */
  valeurProvisoire: null,
  /** Minuteur qui enregistre la valeur peu après le dernier cran de molette.
   *  @type {ReturnType<typeof setTimeout> | undefined} */
  minuteurDEnregistrement: undefined,
  /** Les réglages enregistrés, complétés par les valeurs par défaut ; pendant un geste, la valeur en cours. La
   *  température y garde sa précision : 36,7 °C revient quand on repasse de « Météo » à « Le corps ».
   *  @returns {ReglagesThermometre} */
  reglagesPrecis() {
    const reglages = {
      preset: "meteo",
      min: -20,
      max: 40,
      pas: 1,
      valeur: 18,
      cacher: false,
      reperes: true,
      ...(Prefs.lire().thermo || {}),
    };
    if (this.valeurProvisoire != null) reglages.valeur = this.valeurProvisoire;
    return reglages;
  },
  /** Les réglages tels que la fenêtre les montre : la température est celle d'une graduation de l'échelle.
   *  @returns {ReglagesThermometre} */
  prefs() {
    const reglages = this.reglagesPrecis();
    return { ...reglages, valeur: surLEchelle(reglages.valeur, reglages) };
  },
  /** Modifie les réglages : « modification » reçoit l'objet des réglages et le change ; le résultat est enregistré.
   *  @param {(reglages: ReglagesThermometre) => unknown} modification */
  regler(modification) {
    const reglages = this.reglagesPrecis();
    modification(reglages);
    this.valeurProvisoire = null;
    clearTimeout(this.minuteurDEnregistrement);
    Prefs.ecrire({ thermo: reglages });
  },
  /** Enregistre la valeur gardée en mémoire pendant un geste (au relâcher du doigt ou de la souris). */
  enregistrer() {
    if (this.valeurProvisoire != null) {
      const valeur = this.valeurProvisoire;
      this.regler(reglages => (reglages.valeur = valeur));
    }
  },
  /** Ouvre (ou ferme) la fenêtre du thermomètre. */
  ouvrir() {
    Panneaux.basculer(
      "thermometre",
      { titre: "Thermomètre", icone: "thermo", largeur: 26, h: 42, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        this.monterEnTete(panneau);
        this.construire();
      }
    );
  },
  /** Écrit une température à la française : signe « − », virgule, un chiffre après la virgule si les graduations
   *  sont inférieures à 1.
   *  @param {number} valeur
   */
  ecritureFrancaise(valeur) {
    const preferences = this.prefs(),
      decimales = preferences.pas < 1 ? 1 : 0;
    return (valeur < 0 ? "−" : "") + Math.abs(valeur).toFixed(decimales).replace(".", ",");
  },
  /** Dit une température en lettres (« moins douze degrés »).
   *  @param {number} valeur */
  mots(valeur) {
    const preferences = this.prefs();
    const negative = valeur < 0,
      absolue = Math.abs(valeur),
      entier = Math.floor(absolue + 1e-9),
      dixiemes = Math.round((absolue - entier) * 10);
    const texte =
      (negative ? "moins " : "") +
      enLettres(entier) +
      (preferences.pas < 1 && dixiemes ? " virgule " + enLettres(dixiemes) : "");
    return texte + (absolue >= 2 ? " degrés" : " degré");
  },
  /** l'en-tête dans le gabarit : tiroir ⚙ (plage, bornes, repères) et « ? » ; les commandes sont dans la capsule
   *  @param {HTMLElement} panneau */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    this.tiroir = Panneaux.gabarit(panneau, {
      reglages: { nom: "Réglages du thermomètre", construire: zone => this.dessinerTiroir(zone) },
      aide: () => this.bulles(),
    }).tiroir;
    /** @type {TiroirDePanneau} */ (this.tiroir).element.dataset.tour = "thermometre.reglages";
    panneau.addEventListener("fermeture", () => (this.fenetre = this.tiroir = null));
  },
  /** Dessine le contenu du tiroir des réglages : plage, bornes et graduations (en mode libre), repères.
   *  @param {HTMLElement} zone */
  dessinerTiroir(zone) {
    const preferences = this.prefs();
    zone.innerHTML = html`<div class="titreDeGroupe">Plage</div><select id="thermometrePlage" aria-label="Plage de températures">${Object.entries(
      PLAGES_DE_TEMPERATURES
    ).map(
      ([cle, preset]) =>
        html`<option value="${cle}"${preferences.preset === cle ? html` selected` : ""}>${preset.nom}</option>`
    )}</select>
      ${
        preferences.preset === "perso"
          ? html`<div class="titreDeGroupe">De</div><input type="number" id="thermometreMinimum" value="${preferences.min}" step="1" aria-label="Début de l'échelle">
        <div class="titreDeGroupe">À</div><input type="number" id="thermometreMaximum" value="${preferences.max}" step="1" aria-label="Fin de l'échelle">
        <div class="titreDeGroupe">Graduations</div><select id="thermometrePas" aria-label="Écart entre deux graduations">${[
          0.1, 0.5, 1, 2, 5, 10,
        ].map(
          pas => html`<option
          value="${pas}"${preferences.pas === pas ? html` selected` : ""}>${String(pas).replace(".", ",")} °C</option>`
        )}</select>`
          : ""
      }
      <label class="caseACocher" title="0 °C : l'eau gèle · 100 °C : l'eau bout · 37 °C : le corps"><input type="checkbox" id="thermometreReperes"${preferences.reperes ? html` checked` : ""}> \
repères (eau, corps)</label>`;
    this.brancherReglages(zone);
    const caseDesReperes = /** @type {HTMLInputElement} */ ($("#thermometreReperes", zone));
    caseDesReperes.onchange = () => {
      this.regler(reglages => (reglages.reperes = caseDesReperes.checked));
      this.dessiner();
    };
  },
  /** Les bulles d'aide de la fenêtre : ce que montre chaque zone. */
  bulles() {
    return [
      { sur: "#thermometreDessinSvg", texte: "Glissez le liquide, ou tournez la molette, pour régler la température." },
      { sur: '[data-thermometre-sens="-1"]', texte: "Baisser ou monter d'une graduation." },
      { sur: "#thermometreBoutonHasard", texte: "Une température au hasard, valeur cachée." },
      { sur: "#thermometreCacher", texte: "Montrer ou cacher la valeur." },
      {
        sur: ".boutonReglagesPanneau",
        texte: "Réglages : plage de températures, graduations, repères de l'eau et du corps.",
      },
    ];
  },
  /** Dessine toute la fenêtre : thermomètre, valeur, commandes du bas. */
  construire() {
    const corps = this.corps,
      fenetre = this.fenetre;
    // fermée : une borne en cours de saisie peut encore annoncer son changement
    if (!corps?.isConnected || !fenetre) return;
    const preferences = this.prefs();
    corps.innerHTML = html`${this.contenuHtml()}`;
    Panneaux.capsule(fenetre, this.capsuleHtml(preferences));
    this.brancherBoutons(fenetre);
    this.brancherGeste(corps);
    this.dessiner();
  },
  contenuHtml() {
    return html`<div class="thermometreCarte"><div class="thermometrePrincipal"><svg class="thermometreDessin" id="thermometreDessinSvg" viewBox="0 0 170 640"></svg>
        <div class="thermometreValeur"><div class="thermometreNombreBloc" id="thermometreNombre"></div><div class="thermometreMots" id="thermometreMotsZone"></div></div></div></div>`;
  },
  /** en bas : l'action principale (une température au hasard) et les commandes en icônes
   *  @param {ReglagesThermometre} preferences */
  capsuleHtml(preferences) {
    /** Un bouton en icône de la capsule.
     *  @param {MorceauHtml} attribut ce qui le désigne
     *  @param {string} nom
     *  @param {string} icone
     *  @param {boolean} [actif]
     */
    const bouton = (attribut, nom, icone, actif) =>
      html`<button type="button" class="boutonPictogramme${actif ? " on" : ""}" ${attribut} title="${nom}" aria-label="${nom}">${svg(icone)}</button>`;
    return html`${bouton(html`data-thermometre-sens="-1"`, "Baisser", "bas")}${bouton(html`data-thermometre-sens="1"`, "Monter", "haut")}
      <button class="btn actionPrincipale" id="thermometreBoutonHasard" title="Une température au hasard, valeur cachée">${svg("de", "iconeSvg iconeDansTexte")}Au hasard</button>
      ${bouton(html`id="thermometreCacher"`, "Montrer ou cacher la valeur", preferences.cacher ? "cache" : "oeil", !preferences.cacher)}`;
  },
  /** Change de plage : ses bornes et ses graduations (« perso » garde celles d'avant). @param {string} cle */
  choisirLaPlage(cle) {
    const { min, max, pas } = PLAGES_DE_TEMPERATURES[cle];
    this.regler(reglages => Object.assign(reglages, { preset: cle }, min == null ? {} : { min, max, pas }));
  },
  /** le choix de la plage et, en mode libre, ses bornes et ses graduations
   *  @param {HTMLElement} zone */
  brancherReglages(zone) {
    const liste = /** @type {HTMLSelectElement} */ ($("#thermometrePlage", zone));
    liste.onchange = () => {
      this.choisirLaPlage(liste.value);
      this.construire();
      this.tiroir?.rendre();
    };
    /** Applique les bornes et les graduations saisies en mode libre (le maximum reste au moins 10 degrés au-dessus
     *  du minimum). */
    const borne = () => {
      const saisi = (/** @type {string} */ id) => +(/** @type {HTMLInputElement} */ ($(id, zone)).value);
      const minimum = Math.round(saisi("#thermometreMinimum") || 0);
      let maximum = Math.round(saisi("#thermometreMaximum") || 0);
      if (maximum <= minimum) maximum = minimum + 10;
      this.regler(reglages => {
        reglages.min = minimum;
        reglages.max = maximum;
        reglages.pas = saisi("#thermometrePas");
      });
      this.construire();
    };
    ["#thermometreMinimum", "#thermometreMaximum", "#thermometrePas"].forEach(id =>
      $(id, zone)?.addEventListener("change", borne)
    );
  },
  /** Branche les boutons du bas : monter ou descendre d'une graduation, température au hasard, montrer ou cacher la
   *  valeur.
   *  @param {HTMLElement} conteneur
   */
  brancherBoutons(conteneur) {
    /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-thermometre-sens]")).forEach(
      bouton =>
        (bouton.onclick = () =>
          this.poser(this.prefs().valeur + Number(bouton.dataset.thermometreSens) * this.prefs().pas))
    );
    elementExige("#thermometreBoutonHasard", conteneur).onclick = () => {
      const preferences = this.prefs(),
        nombreDePas = Math.round((preferences.max - preferences.min) / preferences.pas);
      let valeur;
      do {
        valeur = preferences.min + Math.round(Math.random() * nombreDePas) * preferences.pas;
      } while (Math.abs(valeur - preferences.valeur) < preferences.pas / 2);
      this.regler(reglages => (reglages.cacher = true));
      this.poser(valeur);
      this.construire();
    };
    elementExige("#thermometreCacher", conteneur).onclick = () => {
      this.regler(reglages => (reglages.cacher = !reglages.cacher));
      this.construire();
    };
  },
  /** glisser sur le thermomètre, molette
   *  @param {ElementDePage} corps */
  brancherGeste(corps) {
    const dessin = /** @type {ElementDePage} */ ($("#thermometreDessinSvg", corps));
    let glisse = false;
    /** Température correspondant à la position de la souris ou du doigt sur le thermomètre.
     *  @param {PointerEvent} evenement */
    const valeur = evenement => {
      const cadre = dessin.getBoundingClientRect(),
        echelle = 640 / cadre.height,
        ordonnee = (evenement.clientY - cadre.top) * echelle - (cadre.height * echelle - 640) / 2;
      const preferences = this.prefs();
      return preferences.min + ((this.Y1 - ordonnee) / (this.Y1 - this.Y0)) * (preferences.max - preferences.min);
    };
    dessin.addEventListener("pointerdown", evenement => {
      glisse = true;
      dessin.setPointerCapture(evenement.pointerId);
      this.poser(valeur(evenement), "geste");
    });
    dessin.addEventListener("pointermove", evenement => {
      if (glisse) this.poser(valeur(evenement), "geste");
    });
    const relache = () => {
      glisse = false;
      this.enregistrer();
    };
    dessin.addEventListener("pointerup", relache);
    dessin.addEventListener("pointercancel", relache);
    dessin.addEventListener(
      "wheel",
      evenement => {
        evenement.preventDefault();
        this.poser(this.prefs().valeur + (evenement.deltaY < 0 ? 1 : -1) * this.prefs().pas, "molette");
      },
      { passive: false }
    );
  },
  /** Hauteurs (dans le dessin de 640 de haut) du bas et du haut de l'échelle des graduations. */
  Y0: 46,
  Y1: 536,
  /** Place le liquide sur une valeur arrondie à la graduation et dans les bornes ; avec un geste (glisser ou
   *  molette), la valeur reste en mémoire sans être enregistrée tout de suite.
   *  @param {number} valeur
   *  @param {"geste" | "molette"} [geste]
   */
  poser(valeur, geste) {
    const preferences = this.prefs();
    valeur = surLEchelle(valeur, preferences);
    if (valeur === preferences.valeur && $("#thermometreDessinSvg .thermometreLiquide")) return;
    if (geste) {
      this.valeurProvisoire = valeur;
      if (geste === "molette") {
        clearTimeout(this.minuteurDEnregistrement);
        this.minuteurDEnregistrement = setTimeout(() => this.enregistrer(), 400);
      }
    } else this.regler(reglages => (reglages.valeur = valeur));
    this.dessiner();
  },
  /** Redessine l'échelle, les repères, le tube et le liquide, puis la valeur en chiffres et en lettres. */
  dessiner() {
    const dessin = $("#thermometreDessinSvg", /** @type {ElementDePage} */ (this.corps));
    if (!dessin) return;
    const preferences = this.prefs();
    const ordonneeDe = (/** @type {number} */ valeur) =>
      this.Y1 - ((valeur - preferences.min) / (preferences.max - preferences.min)) * (this.Y1 - this.Y0);
    // la zone du froid (sous 0), les graduations, les repères, puis le tube et son liquide
    const xTube = ABSCISSE_DU_TUBE,
      largeurTube = LARGEUR_DU_TUBE;
    const trace = [];
    if (preferences.min < 0)
      trace.push(
        html`<rect x="${xTube + largeurTube}" y="${ordonneeDe(Math.min(0, preferences.max))}" width="${170 - xTube - largeurTube}" height="${this.Y1 - ordonneeDe(Math.min(0, preferences.max))}"
        class="thermometreFroid"/>`
      );
    trace.push(this.graduations(preferences, ordonneeDe));
    if (preferences.reperes) trace.push(this.reperes(preferences, ordonneeDe));
    trace.push(this.tube(ordonneeDe(preferences.valeur)));
    dessin.innerHTML = html`${trace}`;
    this.ecrireLaTemperature(preferences);
  },
  /** les graduations : un trait par pas, plus long tous les 5 ou 10 degrés, où le nombre est écrit
   *  @param {ReglagesThermometre} preferences
   *  @param {OrdonneeDUneValeur} ordonneeDe */
  graduations(preferences, ordonneeDe) {
    const xTube = ABSCISSE_DU_TUBE,
      largeurTube = LARGEUR_DU_TUBE,
      ecart = preferences.max - preferences.min,
      { ecrit, moyen } = pasDesGraduations(ecart);
    const trace = [];
    const nombreDePas = Math.round(ecart / preferences.pas);
    for (let k = 0; k <= nombreDePas; k++) {
      const valeur = Math.round((preferences.min + k * preferences.pas) * 10) / 10,
        ordonnee = ordonneeDe(valeur).toFixed(1);
      const maj = Math.abs(valeur / ecrit - Math.round(valeur / ecrit)) < 1e-6,
        mid = !maj && Math.abs(valeur / moyen - Math.round(valeur / moyen)) < 1e-6;
      let longueur = mid ? 13 : 7;
      if (maj) longueur = 20;
      if (nombreDePas > 160 && !maj && !mid) continue;
      trace.push(
        html`<line x1="${xTube + largeurTube}" x2="${xTube + largeurTube + longueur}" y1="${ordonnee}" y2="${ordonnee}"
          class="thermometreTrait${maj ? " maj" : ""}"/><line x1="${xTube}" x2="${xTube - longueur * 0.6}" y1="${ordonnee}" y2="${ordonnee}"
          class="thermometreTrait"/>`
      );
      if (maj)
        trace.push(
          html`<text x="${xTube + largeurTube + 25}" y="${ordonnee}" class="thermometreEtiquette">${(valeur < 0 ? "−" : "") + Math.abs(valeur)}</text>`
        );
    }
    return html`${trace}`;
  },
  /** repères écrits sur deux lignes, à la taille des nombres (sur une ligne, 7 px à 1366 × 768)
   *  @param {ReglagesThermometre} preferences
   *  @param {OrdonneeDUneValeur} ordonneeDe */
  reperes(preferences, ordonneeDe) {
    const xTube = ABSCISSE_DU_TUBE;
    /** @type {MorceauHtml[]} */
    const trace = [];
    /** @type {[number, string, string][]} */ ([
      [0, "l'eau", "gèle"],
      [100, "l'eau", "bout"],
      [37, "le", "corps"],
    ]).forEach(([temperature, ligne1, ligne2]) => {
      if (temperature > preferences.min && temperature < preferences.max) {
        const ordonnee = ordonneeDe(temperature);
        trace.push(
          html`<line x1="4" x2="${xTube - 2}" y1="${ordonnee}" y2="${ordonnee}" class="thermometreRepere"/><text x="4" y="${ordonnee - 25}" class="thermometreRepereTexte"><tspan
            x="4">${ligne1}</tspan><tspan x="4" dy="17">${ligne2}</tspan></text>`
        );
      }
    });
    return html`${trace}`;
  },
  /** le tube, son bulbe et le liquide jusqu'à la température
   *  @param {number} ordonneeLiquide */
  tube(ordonneeLiquide) {
    const xTube = ABSCISSE_DU_TUBE,
      largeurTube = LARGEUR_DU_TUBE;
    return html`<rect x="${xTube}" y="${this.Y0 - 22}" width="${largeurTube}" height="${this.Y1 - this.Y0 + 60}" rx="${largeurTube / 2}" class="thermometreTube"/>
      <circle cx="${xTube + largeurTube / 2}" cy="${this.Y1 + 52}" r="30" class="thermometreBulbe"/>
      <rect x="${xTube + 7}" y="${ordonneeLiquide}" width="${largeurTube - 14}" height="${this.Y1 + 52 - ordonneeLiquide}" class="thermometreLiquide"/>
      <circle cx="${xTube + largeurTube / 2}" cy="${this.Y1 + 52}" r="22" class="thermometreLiquideBulbe"/>
      <text x="${xTube + largeurTube / 2}" y="${this.Y0 - 30}" class="thermometreUnite">°C</text>`;
  },
  /** la température en chiffres et en mots, ou la question si elle est cachée
   *  @param {ReglagesThermometre} preferences */
  ecrireLaTemperature(preferences) {
    const corps = /** @type {ElementDePage} */ (this.corps),
      nombre = $("#thermometreNombre", corps),
      texteMots = $("#thermometreMotsZone", corps);
    if (nombre) {
      nombre.textContent = preferences.cacher ? "? °C" : this.ecritureFrancaise(preferences.valeur) + " °C";
      nombre.classList.toggle("cache", preferences.cacher);
    }
    if (texteMots)
      texteMots.textContent = preferences.cacher ? "Quelle est la température ?" : this.mots(preferences.valeur);
  },
};

export { Thermometre };
