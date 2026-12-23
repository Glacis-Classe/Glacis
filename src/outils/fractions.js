/* Fractions : bande, disque ou droite ; clic sur les parts ; comparer deux fractions.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « fractions » des préférences.
   Accroches : s'inscrit dans OUTILS (id « fractions ») ; nombres en lettres par coeur/nombres-en-lettres.js ; nbFr vient
     de droite-graduee.js. */
import { svg } from "../coeur/icones.js";
import { enLettres, nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { nombreEcritEnFrancais } from "./droite-graduee-nombres.js";
import { grilleDUneUnite, svgBande, svgDisque, svgDroite } from "./fractions-dessins.js";
import { declarerOutils } from "./outils.js";

/** Les réglages des fractions (section « fractions » des préférences) : la forme dessinée, le dénominateur et le
 *  numérateur de la première fraction (den, num), ceux de la seconde (den2, num2), si on les compare et si le signe de
 *  la comparaison est montré.
 *  @typedef {object} ReglagesFractions
 *  @property {"bande" | "disque" | "droite" | "grille"} forme
 *  @property {number} den
 *  @property {number} num
 *  @property {boolean} comparer
 *  @property {number} den2
 *  @property {number} num2
 *  @property {boolean} signe */
/** @typedef {"den" | "den2"} ChampDenominateur */
/** @typedef {import("./fractions-dessins.js").ChampNumerateur} ChampNumerateur */
/** Une fraction à montrer : numérateur, dénominateur, réglage de son numérateur et classe de sa couleur.
 *  @typedef {[number, number, ChampNumerateur, string]} LigneDeFraction */
/** @typedef {import("../coeur/panneaux.js").ModesDePanneau} ModesDePanneau */

/** Le nom des parts (singulier, pluriel) pour les dénominateurs qui en ont un à eux.
 *  @type {Record<number, string[]>} */
const NOMS_DES_PARTS = { 2: ["demi", "demis"], 3: ["tiers", "tiers"], 4: ["quart", "quarts"] };
NOMS_DES_PARTS[10] ||= ["dixième", "dixièmes"];
NOMS_DES_PARTS[100] ||= ["centième", "centièmes"];
NOMS_DES_PARTS[1000] = ["millième", "millièmes"];
/* fractions décimales : dénominateurs 10, 100, 1 000 ; forme « Grille » : bande de 10, carré de 100,
   carré de 100 cases partagées en 10 (millièmes) ; écriture décimale (0,35) et décomposition (3 dixièmes et 5 centièmes) */
const DENOMINATEURS_DECIMAUX = [10, 100, 1000];
/** Une fraction écrite en lettres (« trois dixièmes »). @param {number} n le numérateur @param {number} denominateur le dénominateur @returns {string} */
function fractionLettres(n, denominateur) {
  if (n >= 1000)
    return `${nombreEnLettres(n)} ${(NOMS_DES_PARTS[denominateur] || [denominateur + "e", denominateur + "es"])[1]}`; // au-delà de 999 parts (millièmes)
  const nom =
    NOMS_DES_PARTS[denominateur] ||
    (() => {
      const mot =
        {
          5: "cinquième",
          6: "sixième",
          7: "septième",
          8: "huitième",
          9: "neuvième",
          10: "dixième",
          11: "onzième",
          12: "douzième",
          100: "centième",
        }[denominateur] || denominateur + "e";
      return [mot, mot + "s"];
    })();
  return `${enLettres(n)} ${n > 1 ? nom[1] : nom[0]}`;
}
/** un gros pas (10 ou 100 parts d'un coup), seulement pour les centièmes et les millièmes, et plus petit que le tout
 *  @param {ChampNumerateur} champ
 *  @param {number} denominateur
 *  @param {number} valeur
 *  @param {number} sens */
function grosPasHtml(champ, denominateur, valeur, sens) {
  if (!(denominateur >= 100 && valeur < denominateur)) return "";
  const signe = sens < 0 ? "−" : "+";
  return html`<button type="button" class="btn mini" data-fraction-champ="${champ}" data-fraction-pas="${sens * valeur}" title="${signe} ${valeur}">${signe}${valeur}</button>`;
}
/** le signe qui compare deux produits en croix
 *  @param {number} gauche
 *  @param {number} droite */
function signeEntre(gauche, droite) {
  if (gauche < droite) return "<";
  return gauche > droite ? ">" : "=";
}
/** « 1 unité et trois quarts », « 2 unités exactement » : la partie entière d'une fraction plus grande qu'une unité
 *  @param {number} n
 *  @param {number} denominateur */
function unitesEnTout(n, denominateur) {
  const unitesEntieres = Math.floor(n / denominateur),
    reste = n % denominateur;
  return html`<br><span class="small">${unitesEntieres} unité${unitesEntieres > 1 ? "s" : ""}${reste ? ` et ${fractionLettres(reste, denominateur)}` : ""}${reste === 0 ? " exactement" : ""}</span>`;
}
const Fractions = {
  /** Fenêtre de l'outil quand elle est ouverte (sinon null).
   *  @type {?HTMLElement} */
  fenetre: null,
  /** Corps de la fenêtre (sinon null).
   *  @type {?ElementDePage} */
  corps: null,
  /** Sélecteur des quatre représentations, dans l'en-tête (sinon null).
   *  @type {?ModesDePanneau} */
  modes: null,
  /** Les réglages des fractions, complétés par la section « fractions » des préférences.
   *  @returns {ReglagesFractions} */
  prefs() {
    return {
      forme: "bande",
      den: 4,
      num: 3,
      comparer: false,
      den2: 3,
      num2: 2,
      signe: false,
      ...(Prefs.lire().fractions || {}),
    };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre.
   *  @param {(reglages: ReglagesFractions) => unknown} modification */
  regler(modification) {
    const reglages = this.prefs();
    modification(reglages);
    Prefs.ecrire({ fractions: reglages });
  },
  /** Ouvre (ou ferme) la fenêtre des fractions. */
  ouvrir() {
    Panneaux.basculer(
      "fractions",
      { titre: "Fractions", icone: "fraction", largeur: 66, h: 38, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        this.monterEnTete(panneau);
        this.construire();
      }
    );
  },
  /** l'en-tête dans le gabarit : les quatre représentations en icônes (la grille sert aux fractions décimales) et « ? » ; les parts, les parts coloriées et « Comparer » sont dans la capsule
   *  @param {HTMLElement} panneau */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    const gabarit = Panneaux.gabarit(panneau, {
      modes: {
        liste: [
          { id: "bande", icone: "bande", nom: "Bande" },
          { id: "disque", icone: "gateau", nom: "Disque" },
          { id: "droite", icone: "flecheDouble", nom: "Droite" },
          { id: "grille", icone: "grille", nom: "Grille : fractions décimales (10, 100 ou 1 000 parts)" },
        ],
        courant: this.prefs().forme,
        choisir: id => this.choisirForme(id),
      },
      aide: () => this.bulles(),
    });
    /** @type {NodeListOf<HTMLElement>} */ (panneau.querySelectorAll(".panneauModes [data-mode]")).forEach(
      element => (element.dataset.fractionMode = element.dataset.mode)
    );
    elementExige(".panneauModes", panneau).dataset.tour = "fractions.formes";
    this.modes = gabarit.modes;
    panneau.addEventListener("fermeture", () => (this.fenetre = this.modes = null));
  },
  /** Les bulles d'aide : ce que fait chaque zone et chaque commande. */
  bulles() {
    return [
      {
        sur: ".panneauModes",
        texte: "Le tout en bande, en disque, sur une droite ou en grille (fractions décimales).",
      },
      { sur: "#fractionComparer", texte: "Afficher une seconde fraction pour les comparer." },
      {
        sur: ".fractionCommande.c0",
        texte: "Parts : en combien de parts égales le tout est partagé ; − et + : combien sont coloriées.",
      },
      { sur: "#fractionsZone", texte: "Un clic sur une part colorie jusqu'à elle." },
    ];
  },
  /** un choix de représentation ; la grille ramène les parts à des fractions décimales
   *  @param {string} id */
  choisirForme(id) {
    if (id === this.prefs().forme && id !== "grille") return;
    this.regler(reglages => {
      reglages.forme = /** @type {ReglagesFractions["forme"]} */ (id);
      if (id !== "grille") return;
      if (!DENOMINATEURS_DECIMAUX.includes(reglages.den)) {
        reglages.den = 100;
        reglages.num = Math.min(reglages.num * 10, 300);
      }
      if (!DENOMINATEURS_DECIMAUX.includes(reglages.den2)) {
        reglages.den2 = 10;
        reglages.num2 = Math.min(reglages.num2, 30);
      }
      reglages.signe = false;
    });
    this.construire();
  },
  /* la capsule et les parts ; en grille, une note rappelle de choisir 10, 100 ou 1 000 parts */
  construire() {
    this.construireParts();
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    if (
      preferences.forme === "grille" &&
      ![preferences.den, preferences.comparer ? preferences.den2 : 10].every(denominateur =>
        DENOMINATEURS_DECIMAUX.includes(denominateur)
      )
    ) {
      $("#fractionsZone", corps)?.insertAdjacentHTML(
        "afterbegin",
        html`<p class="small">La grille sert aux fractions décimales : choisissez 10, 100 ou 1 000 parts.</p>`
      );
    }
  },
  /** une fraction à régler : le nombre de parts, puis les parts coloriées (− et + ; de 10 en 10 et de 100 en 100 pour les centièmes et les millièmes)
   *  @param {ReglagesFractions} preferences
   *  @param {0 | 1} rang la première fraction ou la seconde */
  commandeFraction(preferences, rang) {
    const champDenominateur = rang ? "den2" : "den",
      champNumerateur = rang ? "num2" : "num",
      qui = rang ? "2ᵉ" : "1ʳᵉ",
      denominateur = preferences[champDenominateur],
      pas = (/** @type {string} */ nom, /** @type {number} */ delta, /** @type {string} */ icone) =>
        html`<button type="button" class="boutonPictogramme" data-fraction-champ="${champNumerateur}" data-fraction-pas="${delta}" title="${nom}" aria-label="${nom}">${svg(icone)}</button>`,
      gros = denominateur === 1000 ? [100, 10] : [10],
      mini = (/** @type {number} */ valeur, /** @type {number} */ sens) =>
        grosPasHtml(champNumerateur, denominateur, valeur, sens),
      option = (/** @type {number} */ partsChoisies) =>
        html`<option${partsChoisies === denominateur ? html` selected` : ""}>${partsChoisies}</option>`,
      moins = denominateur >= 100 ? gros.map(valeur => mini(valeur, -1)) : "",
      plus = denominateur >= 100 ? [...gros].reverse().map(valeur => mini(valeur, 1)) : "";
    return html`<span class="fractionCommande c${rang}"><b>${qui}</b> <select data-fraction-denominateur="${champDenominateur}" aria-label="Nombre de parts, ${qui} \
fraction">${[2, 3, 4, 5, 6, 8, 10, 12, 100, 1000].map(option)}</select> parts
      <span class="pasApas">${moins}${pas("Une part coloriée de moins", -1, "moins")}<b
        class="fractionNombreChoisi">${preferences[champNumerateur]}</b>${pas("Une part coloriée de plus", 1, "ajouter")}${plus}</span></span>`;
  },
  /** Dessine la capsule du bas (Comparer et réglage de chaque fraction) puis les parts. */
  construireParts() {
    const corps = this.corps,
      fenetre = this.fenetre;
    if (!corps?.isConnected || !fenetre) return;
    const preferences = this.prefs();
    corps.innerHTML = html`<div class="fractionEnsemble"><div class="fractionZone" id="fractionsZone"></div></div>`;
    // la capsule du bas : le bouton « Comparer », puis le réglage de la fraction (et de la seconde, si on compare)
    Panneaux.capsule(
      fenetre,
      html`<button type="button" class="btn${preferences.comparer ? " on" : ""}" id="fractionComparer" aria-pressed="${String(preferences.comparer)}" title="Afficher une seconde fraction pour les \
comparer">${svg("comparer", "iconeSvg iconeDansTexte")}Comparer</button>
      <span class="filet"></span>${this.commandeFraction(preferences, 0)}${preferences.comparer ? this.commandeFraction(preferences, 1) : ""}`
    );
    this.modes?.choisir(preferences.forme);
    this.brancherCommandes();
    this.dessiner();
  },
  /** Branche la capsule : « Comparer », les listes de parts et les boutons + et −. */
  brancherCommandes() {
    const fenetre = /** @type {HTMLElement} */ (this.fenetre);
    // « Comparer » montre ou cache la seconde fraction, et recache le signe de la comparaison
    elementExige("#fractionComparer", fenetre).onclick = () => {
      this.regler(reglages => {
        reglages.comparer = !reglages.comparer;
        reglages.signe = false;
      });
      this.construire();
    };
    // changer un dénominateur ramène les parts coloriées à 3 unités au plus, et recache le signe
    /** @type {NodeListOf<HTMLSelectElement>} */ (fenetre.querySelectorAll("[data-fraction-denominateur]")).forEach(
      liste =>
        (liste.onchange = () => {
          const champ = /** @type {ChampDenominateur} */ (liste.dataset.fractionDenominateur);
          this.regler(reglages => {
            reglages[champ] = +liste.value;
            const numerateur = champ === "den" ? "num" : "num2";
            reglages[numerateur] = Math.min(reglages[numerateur], 3 * reglages[champ]);
            reglages.signe = false;
          });
          this.construire();
        })
    );
    // les boutons + et − ajoutent ou retirent des parts coloriées
    /** @type {NodeListOf<HTMLElement>} */ (fenetre.querySelectorAll("[data-fraction-champ]")).forEach(
      bouton =>
        (bouton.onclick = () => {
          const champ = /** @type {ChampNumerateur} */ (bouton.dataset.fractionChamp);
          this.poser(champ, this.prefs()[champ] + +(bouton.dataset.fractionPas ?? 0));
        })
    );
  },
  /** Fixe le nombre de parts coloriées d'une fraction, entre 0 et 3 unités.
   *  @param {ChampNumerateur} champ
   *  @param {number} valeur */
  poser(champ, valeur) {
    this.regler(reglages => {
      const denominateur = champ === "num" ? reglages.den : reglages.den2;
      reglages[champ] = Math.max(0, Math.min(3 * denominateur, valeur));
      reglages.signe = false;
    });
    this.construire();
  },
  /** Le nombre d'unités à dessiner : assez pour contenir la ou les deux fractions (au moins une). */
  unites() {
    const preferences = this.prefs();
    return Math.max(
      1,
      Math.ceil(preferences.num / preferences.den),
      preferences.comparer ? Math.ceil(preferences.num2 / preferences.den2) : 1
    );
  },
  /** La ou les deux fractions à montrer, une ligne chacune.
   *  @param {ReglagesFractions} preferences
   *  @returns {LigneDeFraction[]} */
  lignes(preferences) {
    /** @type {LigneDeFraction[]} */
    const lignes = [[preferences.num, preferences.den, "num", "fractionPremiere"]];
    if (preferences.comparer) lignes.push([preferences.num2, preferences.den2, "num2", "fractionSeconde"]);
    return lignes;
  },
  /** écriture décimale sous la fraction : = 0,35 · 3 dixièmes et 5 centièmes
   *  @param {number} n
   *  @param {number} denominateur
   *  @param {string} classe */
  ecrit(n, denominateur, classe) {
    if (!DENOMINATEURS_DECIMAUX.includes(denominateur)) return this.ecritFraction(n, denominateur, classe);
    const nombreDecimales = String(denominateur).length - 1,
      unitesEntieres = Math.floor(n / denominateur),
      reste = String(n % denominateur).padStart(nombreDecimales, "0");
    const noms = ["dixième", "centième", "millième"],
      parts = [];
    if (unitesEntieres) parts.push(`${unitesEntieres} unité${unitesEntieres > 1 ? "s" : ""}`);
    [...reste].forEach((chiffre, i) => {
      if (+chiffre) parts.push(`${chiffre} ${noms[i]}${+chiffre > 1 ? "s" : ""}`);
    });
    const detail = parts.length > 1 ? html`<span>${parts.slice(0, -1).join(", ")} et ${parts.at(-1)}</span>` : "";
    const decimale = html`<div class="fractionDecimale">= <b>${nombreEcritEnFrancais(n / denominateur)}</b>${detail}</div>`;
    return this.ecritFraction(n, denominateur, classe, decimale);
  },
  /** Écrit une fraction en chiffres (numérateur sur dénominateur), en lettres, et en unités entières s'il y en a ;
   *  « decimale » est l'écriture décimale à mettre sous elles, s'il y en a une.
   *  @param {number} n
   *  @param {number} denominateur
   *  @param {string} classe
   *  @param {MorceauHtml | ""} [decimale]
   */
  ecritFraction(n, denominateur, classe, decimale = "") {
    const unites = n >= denominateur && n ? unitesEnTout(n, denominateur) : "";
    return html`<div class="fractionEcriture ${classe}"><span class="fractionBarre"><b>${n}</b><i></i><b>${denominateur}</b></span><span
      class="fractionLettresEcrites">${fractionLettres(n, denominateur)}${unites}</span>${decimale}</div>`;
  },
  /* forme Grille (fractions décimales), sinon les parts */
  dessiner() {
    const preferences = this.prefs();
    if (preferences.forme !== "grille") {
      $("#fractionsZone", /** @type {ElementDePage} */ (this.corps))?.classList.remove("fractionComparaison");
      return this.dessinerParts();
    }
    const zone = $("#fractionsZone", /** @type {ElementDePage} */ (this.corps));
    if (!zone) return;
    const nombreUnites = this.unites(),
      cote = 300,
      ecartUnites = 26; // une unité est un carré de 300, séparé de la suivante par 26
    const contenu = [];
    for (const [n, denominateur, champ, classe] of this.lignes(preferences)) {
      if (!DENOMINATEURS_DECIMAUX.includes(denominateur)) {
        contenu.push(
          html`<div class="fractionLigne"><p class="small" style="flex:1">${denominateur} parts : pas de grille (choisissez 10, 100 ou 1 000).</p>${this.ecrit(n, denominateur, classe)}</div>`
        );
        continue;
      }
      const unites = [];
      for (let unite = 0; unite < nombreUnites; unite++)
        unites.push(grilleDUneUnite(unite, n, denominateur, champ, classe, 10 + unite * (cote + ecartUnites)));
      contenu.push(
        html`<div class="fractionLigne"><svg class="fractionDessin fractionGrilleDessin" viewBox="0 0 ${nombreUnites * (cote + ecartUnites) + 4}
          ${cote + 20}">${unites}</svg>${this.ecrit(n, denominateur, classe)}</div>`
      );
    }
    if (
      preferences.comparer &&
      DENOMINATEURS_DECIMAUX.includes(preferences.den) &&
      DENOMINATEURS_DECIMAUX.includes(preferences.den2)
    ) {
      const produitGauche = preferences.num * preferences.den2,
        produitDroit = preferences.num2 * preferences.den,
        signe = signeEntre(produitGauche, produitDroit);
      contenu.push(
        html`<div class="fractionComparaisonResultat">${
          preferences.signe
            ? html`<b class="fractionDecimaleNombre fractionPremiere">${nombreEcritEnFrancais(preferences.num / preferences.den)}</b><span
              class="fractionSigne">${signe}</span><b
              class="fractionDecimaleNombre fractionSeconde">${nombreEcritEnFrancais(preferences.num2 / preferences.den2)}</b>`
            : html`<button class="btn actionPrincipale" id="fractionBoutonVoir">Comparer : &lt;, &gt; ou = ?</button>`
        }</div>`
      );
    }
    zone.innerHTML = html`${contenu}`;
    zone.classList.toggle("fractionComparaison", !!preferences.comparer);
    this.brancherParts(zone);
  },
  /** Un clic sur une part colorie jusqu'à elle (ou la décolorie si elle est déjà la dernière) ; le bouton « Comparer »
   *  révèle le signe.
   *  @param {ElementDePage} zone
   */
  brancherParts(zone) {
    /** @type {NodeListOf<SVGElement>} */ (zone.querySelectorAll("[data-fraction-part-numero]")).forEach(
      part =>
        (part.onclick = () => {
          const champ = /** @type {ChampNumerateur} */ (part.dataset.fraction),
            numeroPart = Number(part.dataset.fractionPartNumero),
            courant = this.prefs()[champ];
          this.poser(champ, numeroPart + 1 === courant ? numeroPart : numeroPart + 1);
        })
    );
    $("#fractionBoutonVoir", zone)?.addEventListener("click", () => {
      this.regler(reglages => (reglages.signe = true));
      this.dessiner();
    });
  },
  /** Dessine les parts de chaque fraction (bande, disque ou droite), les écritures, et la comparaison s'il y en a
   *  deux. */
  dessinerParts() {
    const zone = $("#fractionsZone", /** @type {ElementDePage} */ (this.corps));
    if (!zone) return;
    const preferences = this.prefs(),
      nombreUnites = this.unites();
    const dessinDeLaForme =
      /** @type {Record<string, typeof svgBande>} */ ({ bande: svgBande, disque: svgDisque })[preferences.forme] ||
      svgDroite;
    const contenu = this.lignes(preferences).map(
      ([numerateur, denominateur, champ, classe]) =>
        html`<div class="fractionLigne">${dessinDeLaForme(nombreUnites, numerateur, denominateur, champ, classe)}${this.ecrit(numerateur, denominateur, classe)}</div>`
    );
    if (preferences.comparer) contenu.push(this.comparaisonHtml(preferences));
    zone.innerHTML = html`${contenu}`;
    this.brancherParts(zone);
  },
  /** le signe < > = entre les deux fractions, ou le bouton qui le révèle
   *  @param {ReglagesFractions} preferences */
  comparaisonHtml(preferences) {
    const produitGauche = preferences.num * preferences.den2,
      produitDroit = preferences.num2 * preferences.den,
      signe = signeEntre(produitGauche, produitDroit);
    return html`<div class="fractionComparaisonResultat">${
      preferences.signe
        ? html`<span class="fractionBarre fractionPremiere"><b>${preferences.num}</b><i></i><b>${preferences.den}</b></span><span
          class="fractionSigne">${signe}</span><span
          class="fractionBarre fractionSeconde"><b>${preferences.num2}</b><i></i><b>${preferences.den2}</b></span>`
        : html`<button class="btn actionPrincipale" id="fractionBoutonVoir">Comparer : &lt;, &gt; ou = ?</button>`
    }</div>`;
  },
};

declarerOutils({
  id: "fractions",
  rang: 80,
  nom: "Fractions",
  icone: "fraction",
  desc: "Bandes, disques, droite, comparer",
  ouvrir: () => Fractions.ouvrir(),
});

export { fractionLettres };
