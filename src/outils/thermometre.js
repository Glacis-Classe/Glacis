/* Thermomètre : échelle réglable, liquide à faire glisser, valeur à cacher.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « thermo » des préférences (dont la valeur).
   Accroches : affiché par outils-permanents.js (entrée « thermometre » de OUTILS) ; température dite en lettres par
     coeur/nombres-en-lettres.js. */
import { $, html } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { enLettres } from "../coeur/nombres-en-lettres.js";
import { Panneaux } from "../coeur/panneaux.js";

const THERMO_PRESETS = {
  classe: { nom: "De 0 à 40 °C", min: 0, max: 40, pas: 1 },
  meteo: { nom: "Météo : de −20 à 40 °C", min: -20, max: 40, pas: 1 },
  eau: { nom: "L'eau : de −10 à 110 °C", min: -10, max: 110, pas: 2 },
  corps: { nom: "Le corps : de 35 à 42 °C", min: 35, max: 42, pas: 0.1 },
  perso: { nom: "Personnalisé…" },
};
/* le tube du thermomètre dans son dessin : bord gauche et largeur */
const ABSCISSE_DU_TUBE = 64,
  LARGEUR_DU_TUBE = 26;
/* les pas des graduations selon l'étendue : un nombre écrit tous les 10, 5 ou 1 degrés, un trait moyen entre deux */
function pasDesGraduations(ecart) {
  if (ecart > 25) return { lab: 10, moy: 5 };
  if (ecart > 12) return { lab: 5, moy: 1 };
  return { lab: 1, moy: 0.5 };
}
/** Le thermomètre : échelle réglable, liquide à glisser, valeur à cacher. `Thermometre.ouvrir()` ouvre sa fenêtre. */
const Thermometre = {
  /** Fenêtre du thermomètre quand elle est ouverte (sinon null). */
  fenetre: null,
  /** Tiroir des réglages (⚙) de cette fenêtre (sinon null). */
  tiroir: null,
  /* pendant un geste (glisser, molette) la valeur reste en mémoire (tmp) : elle n'est enregistrée qu'au relâcher,
     ou peu après le dernier cran de molette, pas à chaque cran */
  tmp: null,
  /** Minuteur qui enregistre la valeur peu après le dernier cran de molette. */
  tempo: 0,
  /** Les réglages du thermomètre : ceux enregistrés, complétés par les valeurs par défaut ; pendant un geste, la
   *  valeur en cours. */
  prefs() {
    const x = {
      preset: "meteo",
      min: -20,
      max: 40,
      pas: 1,
      valeur: 18,
      cacher: false,
      reperes: true,
      ...(Prefs.lire().thermo || {}),
    };
    if (this.tmp != null) x.valeur = this.tmp;
    return x;
  },
  /** Modifie les réglages : « modification » reçoit l'objet des réglages et le change ; le résultat est enregistré. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    this.tmp = null;
    clearTimeout(this.tempo);
    Prefs.ecrire({ thermo: x });
  },
  /** Enregistre la valeur gardée en mémoire pendant un geste (au relâcher du doigt ou de la souris). */
  enregistrer() {
    if (this.tmp != null) {
      const valeur = this.tmp;
      this.regler(x => (x.valeur = valeur));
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
   *  sont inférieures à 1. */
  fmt(valeur) {
    const preferences = this.prefs(),
      decimales = preferences.pas < 1 ? 1 : 0;
    return (valeur < 0 ? "−" : "") + Math.abs(valeur).toFixed(decimales).replace(".", ",");
  },
  /** Dit une température en lettres (« moins douze degrés »). */
  mots(valeur) {
    const preferences = this.prefs();
    const neg = valeur < 0,
      absolue = Math.abs(valeur),
      e = Math.floor(absolue + 1e-9),
      dec = Math.round((absolue - e) * 10);
    const n = (neg ? "moins " : "") + enLettres(e) + (preferences.pas < 1 && dec ? " virgule " + enLettres(dec) : "");
    return n + (absolue >= 2 ? " degrés" : " degré");
  },
  /* l'en-tête dans le gabarit : tiroir ⚙ (plage, bornes, repères) et « ? » ; les commandes sont dans la capsule */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    this.tiroir = Panneaux.gabarit(panneau, {
      reglages: { nom: "Réglages du thermomètre", construire: zone => this.dessinerTiroir(zone) },
      aide: () => this.bulles(),
    }).tiroir;
    this.tiroir.element.dataset.tour = "thermometre.reglages";
    panneau.addEventListener("fermeture", () => (this.fenetre = this.tiroir = null));
  },
  /** Dessine le contenu du tiroir des réglages : plage, bornes et graduations (en mode libre), repères. */
  dessinerTiroir(zone) {
    const preferences = this.prefs();
    zone.innerHTML = html`<div class="grpNom">Plage</div><select id="thermometrePlage" aria-label="Plage de températures">${Object.entries(
      THERMO_PRESETS
    ).map(
      ([cle, preset]) =>
        html`<option value="${cle}"${preferences.preset === cle ? html` selected` : ""}>${preset.nom}</option>`
    )}</select>
      ${
        preferences.preset === "perso"
          ? html`<div class="grpNom">De</div><input type="number" id="thermometreMinimum" value="${preferences.min}" step="1" aria-label="Début de l'échelle">
        <div class="grpNom">À</div><input type="number" id="thermometreMaximum" value="${preferences.max}" step="1" aria-label="Fin de l'échelle">
        <div class="grpNom">Graduations</div><select id="thermometrePas" aria-label="Écart entre deux graduations">${[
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
    $("#thermometreReperes", zone).onchange = evenement => {
      this.regler(x => (x.reperes = evenement.target.checked));
      this.dessiner();
    };
  },
  /** Les bulles d'aide de la fenêtre : ce que montre chaque zone. */
  bulles() {
    return [
      { sur: "#thermometreDessinSvg", texte: "Glissez le liquide, ou tournez la molette, pour régler la température." },
      { sur: '[data-thermometre-sens="-1"]', texte: "Baisser ou monter d'une graduation." },
      { sur: "#thAlea", texte: "Une température au hasard, valeur cachée." },
      { sur: "#thCach", texte: "Montrer ou cacher la valeur." },
      {
        sur: ".boutonReglagesPanneau",
        texte: "Réglages : plage de températures, graduations, repères de l'eau et du corps.",
      },
    ];
  },
  /** Dessine toute la fenêtre : thermomètre, valeur, commandes du bas. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    corps.innerHTML = this.contenuHtml(preferences);
    Panneaux.capsule(this.fenetre, this.capsuleHtml(preferences));
    this.brancherBoutons(this.fenetre);
    this.brancherGeste(corps);
    this.dessiner();
  },
  contenuHtml() {
    return html`<div class="thermometreCarte"><div class="thMain"><svg class="thSvg" id="thermometreDessinSvg" viewBox="0 0 170 640"></svg>
        <div class="thVal"><div class="thNum" id="thermometreNombre"></div><div class="thMots" id="thMots"></div></div></div></div>`;
  },
  /* en bas : l'action principale (une température au hasard) et les commandes en icônes */
  capsuleHtml(preferences) {
    const bouton = (att, nom, icone, actif) =>
      html`<button type="button" class="btnIc${actif ? " on" : ""}" ${att} title="${nom}" aria-label="${nom}">${html.brut(svg(icone))}</button>`;
    return html`${bouton(html`data-thermometre-sens="-1"`, "Baisser", "bas")}${bouton(html`data-thermometre-sens="1"`, "Monter", "haut")}
      <button class="btn actionPrincipale" id="thAlea" title="Une température au hasard, valeur cachée">${html.brut(svg("de", "iconeSvg iconeDansTexte"))}Au hasard</button>
      ${bouton(html`id="thCach"`, "Montrer ou cacher la valeur", preferences.cacher ? "cache" : "oeil", !preferences.cacher)}`;
  },
  /* le choix de la plage et, en mode libre, ses bornes et ses graduations */
  brancherReglages(zone) {
    $("#thermometrePlage", zone).onchange = evenement => {
      const k = evenement.target.value,
        preset = THERMO_PRESETS[k];
      this.regler(x => {
        x.preset = k;
        if (preset.min != null) {
          x.min = preset.min;
          x.max = preset.max;
          x.pas = preset.pas;
        }
        x.valeur = Math.min(x.max, Math.max(x.min, x.valeur));
      });
      this.construire();
      this.tiroir?.rendre();
    };
    /** Applique les bornes et les graduations saisies en mode libre (le maximum reste au moins 10 degrés au-dessus
     *  du minimum). */
    const borne = () => {
      let minimum = Math.round(+$("#thermometreMinimum", zone).value || 0),
        maximum = Math.round(+$("#thermometreMaximum", zone).value || 0);
      if (maximum <= minimum) maximum = minimum + 10;
      this.regler(x => {
        x.min = minimum;
        x.max = maximum;
        x.pas = +$("#thermometrePas", zone).value;
        x.valeur = Math.min(maximum, Math.max(minimum, x.valeur));
      });
      this.construire();
    };
    ["#thermometreMinimum", "#thermometreMaximum", "#thermometrePas"].forEach(id =>
      $(id, zone)?.addEventListener("change", borne)
    );
  },
  /** Branche les boutons du bas : monter ou descendre d'une graduation, température au hasard, montrer ou cacher la
   *  valeur. */
  brancherBoutons(conteneur) {
    conteneur
      .querySelectorAll("[data-thermometre-sens]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.poser(this.prefs().valeur + +element.dataset.thermometreSens * this.prefs().pas))
      );
    $("#thAlea", conteneur).onclick = () => {
      const preferences = this.prefs(),
        n = Math.round((preferences.max - preferences.min) / preferences.pas);
      let valeur;
      do {
        valeur = preferences.min + Math.round(Math.random() * n) * preferences.pas;
      } while (Math.abs(valeur - preferences.valeur) < preferences.pas / 2);
      this.regler(x => (x.cacher = true));
      this.poser(valeur);
      this.construire();
    };
    $("#thCach", conteneur).onclick = () => {
      this.regler(x => (x.cacher = !x.cacher));
      this.construire();
    };
  },
  /* glisser sur le thermomètre, molette */
  brancherGeste(corps) {
    const dessin = $("#thermometreDessinSvg", corps);
    let glisse = false;
    /** Température correspondant à la position de la souris ou du doigt sur le thermomètre. */
    const valeur = evenement => {
      const cadre = dessin.getBoundingClientRect(),
        echelle = 640 / cadre.height,
        y = (evenement.clientY - cadre.top) * echelle - (cadre.height * echelle - 640) / 2;
      const preferences = this.prefs();
      return preferences.min + ((this.Y1 - y) / (this.Y1 - this.Y0)) * (preferences.max - preferences.min);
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
   *  molette), la valeur reste en mémoire sans être enregistrée tout de suite. */
  poser(valeur, geste) {
    const preferences = this.prefs();
    valeur = Math.round((valeur - preferences.min) / preferences.pas) * preferences.pas + preferences.min;
    valeur = Math.min(preferences.max, Math.max(preferences.min, Math.round(valeur * 10) / 10));
    if (valeur === preferences.valeur && $("#thermometreDessinSvg .thLiq")) return;
    if (geste) {
      this.tmp = valeur;
      if (geste === "molette") {
        clearTimeout(this.tempo);
        this.tempo = setTimeout(() => this.enregistrer(), 400);
      }
    } else this.regler(x => (x.valeur = valeur));
    this.dessiner();
  },
  /** Redessine l'échelle, les repères, le tube et le liquide, puis la valeur en chiffres et en lettres. */
  dessiner() {
    const dessin = $("#thermometreDessinSvg", this.corps);
    if (!dessin) return;
    const preferences = this.prefs();
    const y = valeur =>
      this.Y1 - ((valeur - preferences.min) / (preferences.max - preferences.min)) * (this.Y1 - this.Y0);
    // la zone du froid (sous 0), les graduations, les repères, puis le tube et son liquide
    const xTube = ABSCISSE_DU_TUBE,
      largeurTube = LARGEUR_DU_TUBE;
    let traceHtml = "";
    if (preferences.min < 0)
      traceHtml += `<rect x="${xTube + largeurTube}" y="${y(Math.min(0, preferences.max))}" width="${170 - xTube - largeurTube}" height="${this.Y1 - y(Math.min(0, preferences.max))}"
        class="thFroid"/>`;
    traceHtml += this.graduations(preferences, y);
    if (preferences.reperes) traceHtml += this.reperes(preferences, y);
    traceHtml += this.tube(y(preferences.valeur));
    dessin.innerHTML = html.brut(traceHtml);
    this.ecrireLaTemperature(preferences);
  },
  /* les graduations : un trait par pas, plus long tous les 5 ou 10 degrés, où le nombre est écrit */
  graduations(preferences, y) {
    const xTube = ABSCISSE_DU_TUBE,
      largeurTube = LARGEUR_DU_TUBE,
      ecart = preferences.max - preferences.min,
      { lab, moy } = pasDesGraduations(ecart);
    let trace = "";
    const n = Math.round(ecart / preferences.pas);
    for (let k = 0; k <= n; k++) {
      const valeur = Math.round((preferences.min + k * preferences.pas) * 10) / 10,
        ordonnee = y(valeur).toFixed(1);
      const maj = Math.abs(valeur / lab - Math.round(valeur / lab)) < 1e-6,
        mid = !maj && Math.abs(valeur / moy - Math.round(valeur / moy)) < 1e-6;
      let longueur = mid ? 13 : 7;
      if (maj) longueur = 20;
      if (n > 160 && !maj && !mid) continue;
      trace +=
        `<line x1="${xTube + largeurTube}" x2="${xTube + largeurTube + longueur}" y1="${ordonnee}" y2="${ordonnee}" class="thermometreTrait${maj ? " maj" : ""}"/>` +
        `<line x1="${xTube}" x2="${xTube - longueur * 0.6}" y1="${ordonnee}" y2="${ordonnee}" class="thermometreTrait"/>`;
      if (maj)
        trace += `<text x="${xTube + largeurTube + 25}" y="${ordonnee}" class="thLab">${(valeur < 0 ? "−" : "") + Math.abs(valeur)}</text>`;
    }
    return trace;
  },
  /* repères écrits sur deux lignes, à la taille des nombres (sur une ligne, 7 px à 1366 × 768) */
  reperes(preferences, y) {
    const xTube = ABSCISSE_DU_TUBE;
    let trace = "";
    [
      [0, "l'eau", "gèle"],
      [100, "l'eau", "bout"],
      [37, "le", "corps"],
    ].forEach(([temperature, ligne1, ligne2]) => {
      if (temperature > preferences.min && temperature < preferences.max) {
        const ordonnee = y(temperature);
        trace +=
          `<line x1="4" x2="${xTube - 2}" y1="${ordonnee}" y2="${ordonnee}" class="thRep"/>` +
          `<text x="4" y="${ordonnee - 25}" class="thRepT"><tspan x="4">${ligne1}</tspan>` +
          `<tspan x="4" dy="17">${ligne2}</tspan></text>`;
      }
    });
    return trace;
  },
  /* le tube, son bulbe et le liquide jusqu'à la température */
  tube(ordonneeLiquide) {
    const xTube = ABSCISSE_DU_TUBE,
      largeurTube = LARGEUR_DU_TUBE;
    return `<rect x="${xTube}" y="${this.Y0 - 22}" width="${largeurTube}" height="${this.Y1 - this.Y0 + 60}" rx="${largeurTube / 2}" class="thTube"/>
      <circle cx="${xTube + largeurTube / 2}" cy="${this.Y1 + 52}" r="30" class="thBulbe"/>
      <rect x="${xTube + 7}" y="${ordonneeLiquide}" width="${largeurTube - 14}" height="${this.Y1 + 52 - ordonneeLiquide}" class="thLiq"/>
      <circle cx="${xTube + largeurTube / 2}" cy="${this.Y1 + 52}" r="22" class="thLiqB"/>
      <text x="${xTube + largeurTube / 2}" y="${this.Y0 - 30}" class="thermometreUnite">°C</text>`;
  },
  /* la température en chiffres et en mots, ou la question si elle est cachée */
  ecrireLaTemperature(preferences) {
    const nombre = $("#thermometreNombre", this.corps),
      texteMots = $("#thMots", this.corps);
    if (nombre) {
      nombre.textContent = preferences.cacher ? "? °C" : this.fmt(preferences.valeur) + " °C";
      nombre.classList.toggle("cache", preferences.cacher);
    }
    if (texteMots)
      texteMots.textContent = preferences.cacher ? "Quelle est la température ?" : this.mots(preferences.valeur);
  },
};

export { Thermometre };
