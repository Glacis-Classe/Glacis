/* Comparer des nombres : deux nombres, plusieurs représentations à basculer sans changer les nombres.
   · cinq représentations, en icônes dans l'en-tête : barres (longueurs), jetons alignés un à un, dizaines et unités,
     droite graduée, balance ;
   · le signe (<, > ou =) entre les deux nombres : caché, il devient « ? » et un clic le montre (faire prévoir) ;
   · l'écart : ce que le plus grand a de plus, montré dans la représentation (bout de barre hachuré, jetons sans
     partenaire, bond sur la droite) avec sa valeur ;
   · « Au hasard » tire deux nouveaux nombres ; réglages : nombres jusqu'à 10, 20, 100 ou 1 000.
   Couche : fonctions (outils/). Emploie le socle (temps, icônes, préférences, Panneaux, Fenetres) et les couleurs Cuisenaire
     (couleurs-cuisenaire.js).
   Données : lit et écrit la section « comparer » des préférences.
   Accroches : s'inscrit dans OUTILS (id « comparer ») et déclare son icône illustrée. */
import { Fenetres } from "../coeur/fenetres.js";
import { declarerIconesIllustrees } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { COULEURS_OUTILS } from "./outils-couleurs.js";
import { declarerOutils } from "./outils.js";

/** Lequel des deux nombres. @typedef {"premier" | "second"} NombreCompare */
/** @typedef {"barres" | "jetons" | "dizaines" | "droite" | "balance"} ModeDeComparaison */
/** Les réglages de l'outil (section « comparer » des préférences) : les deux nombres, la représentation, le plafond,
 *  signe montré ou caché, écart montré ou non.
 *  @typedef {{premier: number, second: number, mode: ModeDeComparaison, max: number, signe: boolean, ecart: boolean}}
 *    ReglagesComparer */
/** @typedef {import("../coeur/panneaux.js").ModesDePanneau} ModesDePanneau */

/** l'identifiant du « pas à pas » de chaque nombre (nommé aussi par les tutoriels) */
const IDENTIFIANT_DU_NOMBRE = { premier: "cpA", second: "cpB" };

/* textePremier et texteSecond : les mêmes teintes assombries pour les nombres écrits (l'orange vif n'atteignait que 2,3 : 1 sur le papier) */
const COULEURS_COMPARER = Object.freeze({
  premier: COULEURS_OUTILS.bleuVif,
  second: COULEURS_OUTILS.orangeVif,
  textePremier: "#1d5fd0",
  texteSecond: "#b85c00",
  encre: COULEURS_OUTILS.encreDouce,
  papier: COULEURS_OUTILS.papier,
  gris: "#c9cfd6",
  /** le dégradé de la tuile du menu Outils */
  tuileHaut: "#8f9bff",
  tuileBas: "#5a63d8",
});
/** @type {{id: ModeDeComparaison, icone: string, nom: string}[]} */
const MODES = [
  { id: "barres", icone: "bande", nom: "Barres : comparer des longueurs" },
  { id: "jetons", icone: "points", nom: "Jetons alignés un à un" },
  { id: "dizaines", icone: "numer", nom: "Dizaines et unités" },
  { id: "droite", icone: "droite", nom: "Droite graduée" },
  { id: "balance", icone: "balance", nom: "Balance" },
];
const PLAFONDS_PROPOSES = [10, 20, 100, 1000];
const LARGEUR_DESSIN = 1000;

/** le signe qui compare deux nombres
 *  @param {number} premier
 *  @param {number} second */
const signe = (premier, second) => {
  if (premier < second) return "<";
  return premier > second ? ">" : "=";
};
/** les graduations de la droite selon le plus grand nombre : le pas des traits et celui des nombres écrits
 *  @param {number} max */
function graduationsJusqua(max) {
  if (max <= 20) return { pas: 1, ecrit: 1 };
  return max <= 100 ? { pas: 5, ecrit: 10 } : { pas: 50, ecrit: 100 };
}

/** L'outil « Comparer des nombres » : `ouvrir()`, `regler(fn)`, `dessinHtml()` (le SVG de la représentation choisie). */
const Comparer = {
  /** Fenêtre de l'outil quand elle est ouverte (sinon null).
   *  @type {?HTMLElement} */
  fenetre: null,
  /** Zone de la fenêtre où l'on dessine la comparaison (sinon null).
   *  @type {?ElementDePage} */
  corps: null,
  /** Sélecteur des cinq représentations, dans l'en-tête (sinon null).
   *  @type {?ModesDePanneau} */
  modes: null,
  /** Les réglages : valeurs de départ complétées par la section « comparer » des préférences.
   *  @returns {ReglagesComparer} */
  prefs() {
    return {
      premier: 7,
      second: 12,
      mode: "barres",
      max: 20,
      signe: true,
      ecart: false,
      ...(Prefs.lire().comparer || {}),
    };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change), garde les deux nombres entre 0 et le
   *  plafond, enregistre, redessine.
   *  @param {(reglages: ReglagesComparer) => unknown} modification
   */
  regler(modification) {
    const reglages = this.prefs();
    modification(reglages);
    reglages.premier = Math.max(0, Math.min(reglages.max, Math.round(reglages.premier)));
    reglages.second = Math.max(0, Math.min(reglages.max, Math.round(reglages.second)));
    Prefs.ecrire({ comparer: reglages });
    this.rendre();
  },
  /** Ouvre (ou ferme) la fenêtre de l'outil. */
  ouvrir() {
    Fenetres.declarerMini("comparer"); // fenêtre d'outil : poignée, réduire, charte des outils
    Panneaux.basculer(
      "comparer",
      { titre: "Comparer des nombres", icone: "comparer", largeur: 62, h: 40, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        this.fenetre = panneau;
        this.monterEnTete(panneau);
        this.rendre();
      }
    );
  },
  /** Monte l'en-tête de la fenêtre : choix de la représentation, tiroir des réglages, bulles d'aide.
   *  @param {HTMLElement} panneau */
  monterEnTete(panneau) {
    const gabarit = Panneaux.gabarit(panneau, {
      modes: {
        liste: MODES,
        courant: this.prefs().mode,
        choisir: id => this.regler(reglages => (reglages.mode = /** @type {ModeDeComparaison} */ (id))),
      },
      reglages: { construire: zone => this.tiroirHtml(zone) },
      /** Les bulles d'aide : ce que fait chaque commande de la fenêtre. */
      aide: () => [
        {
          sur: ".panneauModes",
          texte: "La même comparaison en barres, en jetons, en dizaines et unités, sur la droite ou sur la balance.",
        },
        { sur: "#cpA", texte: "Le premier nombre : − et +, ou un clic sur le nombre pour l'écrire." },
        { sur: "#boutonSigneComparaison", texte: "Le signe : caché, il devient « ? » ; un clic le montre." },
        { sur: "#comparerBoutonEcart", texte: "Montrer ce que le plus grand a de plus." },
        { sur: "#comparerBoutonHasard", texte: "Deux nouveaux nombres au hasard." },
      ],
    });
    elementExige(".panneauModes", panneau).dataset.tour = "comparer.modes";
    this.modes = gabarit.modes;
    panneau.addEventListener("fermeture", () => (this.fenetre = this.corps = this.modes = null));
  },
  /** Dessine le tiroir des réglages : jusqu'à quel nombre aller (10, 20, 100 ou 1 000).
   *  @param {HTMLElement} zone */
  tiroirHtml(zone) {
    const preferences = this.prefs();
    zone.innerHTML = html`<div class="titreDeGroupe">Nombres jusqu'à</div><select id="comparerMaximum" aria-label="Nombres jusqu'à">${PLAFONDS_PROPOSES.map(
      plafond => html`<option
      value="${plafond}"${plafond === preferences.max ? html` selected` : ""}>${plafond}</option>`
    )}</select>`;
    const liste = /** @type {HTMLSelectElement} */ ($("#comparerMaximum", zone));
    liste.onchange = () => this.regler(reglages => (reglages.max = Number(liste.value)));
  },
  /** un nombre à régler : − , le nombre (un clic pour l'écrire), +
   *  @param {NombreCompare} nombre
   *  @param {ReglagesComparer} preferences */
  pasHtml(nombre, preferences) {
    const identifiant = IDENTIFIANT_DU_NOMBRE[nombre];
    return html`<span class="pasApas comparerPasAPas ${identifiant}" id="${identifiant}"><button type="button" class="boutonPictogramme" data-comparer-nombre="${nombre}" data-pas="-1"
      title="Le ${nombre} nombre : un \
de moins" aria-label="Le ${nombre} nombre : un de moins">${svg("moins")}</button><b class="valeur" data-comparer-saisie="${nombre}" title="Écrire le ${nombre} nombre" tabindex="0"
  role="button">${preferences[nombre]}</b><button type="button" class="boutonPictogramme" data-comparer-nombre="${nombre}" \
  data-pas="1" title="Le ${nombre} nombre : un de plus" aria-label="Le ${nombre} \
nombre : un de plus">${svg("ajouter")}</button></span>`;
  },
  /** Redessine toute la fenêtre : les deux nombres, le signe, la représentation choisie, les commandes du bas. */
  rendre() {
    const corps = this.corps,
      fenetre = this.fenetre;
    if (!corps?.isConnected || !fenetre) return; // fermée : une case de saisie peut encore annoncer son changement
    const preferences = this.prefs(),
      signeNombres = signe(preferences.premier, preferences.second);
    this.modes?.choisir(preferences.mode);
    corps.innerHTML = html`<div class="comparerEnsemble"><div class="comparerTete"><span class="comparerNombre" style="color:${COULEURS_COMPARER.textePremier}">${preferences.premier}</span>
        <button type="button" class="comparerSigne${preferences.signe ? "" : " cache"}" id="boutonSigneComparaison" title="${preferences.signe ? "Cacher le signe" : "Montrer le signe"}"
          aria-label="${preferences.signe ? `Signe : ${signeNombres}` : "Signe caché"}">${preferences.signe ? signeNombres : "?"}</button>
        <span class="comparerNombre" style="color:${COULEURS_COMPARER.texteSecond}">${preferences.second}</span></div>
      <svg class="comparerDessin" id="comparerDessinSvg" viewBox="0 0 ${LARGEUR_DESSIN} 330" role="img"
        aria-label="${preferences.premier} ${preferences.signe ? signeNombres : "comparé à"} ${preferences.second}">${this.dessinHtml(preferences)}</svg></div>`;
    Panneaux.capsule(
      fenetre,
      html`${this.pasHtml("premier", preferences)}<span class="filet"></span>${this.pasHtml("second", preferences)}<span class="filet"></span>
      <button type="button" class="boutonPictogramme${preferences.signe ? " on" : ""}" id="comparerBoutonVoir" aria-pressed="${String(preferences.signe)}"
        title="${preferences.signe ? "Cacher le signe" : "Montrer le signe"}" aria-label="Montrer le signe">${svg(preferences.signe ? "oeil" : "cache")}</button>
      <button type="button" class="boutonPictogramme${preferences.ecart ? " on" : ""}" id="comparerBoutonEcart" aria-pressed="${String(preferences.ecart)}" \
        title="Montrer l'écart" aria-label="Montrer \
l'écart">${svg("comparer")}</button>
      <button type="button" class="btn actionPrincipale" id="comparerBoutonHasard">${svg("de", "iconeSvg iconeDansTexte")}Au hasard</button>`
    );
    this.brancher();
  },
  /** Branche les commandes : − et +, écriture d'un nombre au clavier, signe, écart, deux nombres au hasard. */
  brancher() {
    const fenetre = /** @type {HTMLElement} */ (this.fenetre),
      corps = /** @type {ElementDePage} */ (this.corps);
    /** @type {NodeListOf<HTMLElement>} */ (fenetre.querySelectorAll("[data-comparer-nombre]")).forEach(
      bouton =>
        (bouton.onclick = () =>
          this.regler(
            reglages =>
              (reglages[/** @type {NombreCompare} */ (bouton.dataset.comparerNombre)] += Number(bouton.dataset.pas))
          ))
    );
    /** @type {NodeListOf<HTMLElement>} */ (fenetre.querySelectorAll("[data-comparer-saisie]")).forEach(affiche =>
      this.brancherLaSaisie(affiche)
    );
    const basculer = () => this.regler(reglages => (reglages.signe = !reglages.signe));
    elementExige("#boutonSigneComparaison", corps).onclick = basculer;
    elementExige("#comparerBoutonVoir", fenetre).onclick = basculer;
    elementExige("#comparerBoutonEcart", fenetre).onclick = () =>
      this.regler(reglages => (reglages.ecart = !reglages.ecart));
    elementExige("#comparerBoutonHasard", fenetre).onclick = () =>
      this.regler(reglages => {
        const tirage = () => Math.floor(Math.random() * (reglages.max + 1));
        reglages.premier = tirage();
        reglages.second = Math.random() < 0.15 ? reglages.premier : tirage();
        reglages.signe = false;
      });
  },
  /** Un clic (Entrée, Espace) sur un nombre affiché le remplace par une case de saisie ; la valeur saisie est
   *  enregistrée en quittant la case.
   *  @param {HTMLElement} affiche le nombre affiché */
  brancherLaSaisie(affiche) {
    /** Remplace le nombre affiché par la case de saisie. */
    const ecrire = () => {
      const nombre = /** @type {NombreCompare} */ (affiche.dataset.comparerSaisie),
        caseDeSaisie = document.createElement("input");
      caseDeSaisie.type = "number";
      caseDeSaisie.min = "0";
      caseDeSaisie.max = String(this.prefs().max);
      caseDeSaisie.value = String(this.prefs()[nombre]);
      caseDeSaisie.className = "comparerSaisie";
      caseDeSaisie.setAttribute("aria-label", nombre === "premier" ? "Premier nombre" : "Second nombre");
      affiche.replaceWith(caseDeSaisie);
      caseDeSaisie.focus();
      caseDeSaisie.select();
      /** Applique le nombre tapé (s'il est valide) au réglage choisi. */
      const fin = () =>
        this.regler(
          reglages => (reglages[nombre] = Number.isFinite(+caseDeSaisie.value) ? +caseDeSaisie.value : reglages[nombre])
        );
      caseDeSaisie.onchange = fin;
      caseDeSaisie.onkeydown = evenement => {
        if (evenement.key === "Enter") caseDeSaisie.blur();
        if (evenement.key === "Escape") this.rendre();
      };
      caseDeSaisie.onblur = fin;
    };
    affiche.onclick = ecrire;
    affiche.onkeydown = evenement => {
      if (evenement.key !== "Enter" && evenement.key !== " ") return;
      evenement.preventDefault();
      ecrire();
    };
  },
  /** ---------- les représentations (SVG 1000 × 330) ----------
   *  @param {ReglagesComparer} preferences
   *  @returns {MorceauHtml} */
  dessinHtml(preferences) {
    return this[preferences.mode](preferences);
  },
  /** l'écart écrit (« 5 de plus »), s'il est montré et qu'il y en a un
   *  @param {ReglagesComparer} preferences
   *  @param {number} x
   *  @param {number} y */
  texteEcart(preferences, x, y) {
    const ecart = Math.abs(preferences.premier - preferences.second);
    return preferences.ecart && ecart
      ? html`<text x="${x}" y="${y}" class="comparerEcart" text-anchor="middle" fill="${COULEURS_COMPARER.encre}">${ecart} de plus</text>`
      : null;
  },
  /** Représentation en barres : une barre par nombre, découpée en unités jusqu'à 20 ; l'écart est un cadre
   *  pointillé.
   *  @param {ReglagesComparer} preferences
   *  @returns {MorceauHtml}
   */
  barres(preferences) {
    const { encre, papier, premier, second } = COULEURS_COMPARER;
    const longueur = 880,
      departX = 60,
      unite = longueur / preferences.max,
      /** Dessine la barre d'un nombre (valeur « nombre », couleur « teinte », ordonnée « y »). */
      barre = (/** @type {number} */ nombre, /** @type {number} */ y, /** @type {string} */ teinte) => {
        const traces = [
          html`<rect x="${departX}" y="${y}" width="${Math.max(2, nombre * unite)}" height="58" rx="10" fill="${teinte}"/>`,
        ];
        if (preferences.max <= 20)
          for (let k = 1; k < nombre; k++)
            traces.push(
              html`<line x1="${departX + k * unite}" y1="${y + 8}" x2="${departX + k * unite}" y2="${y + 50}" stroke="${papier}" stroke-opacity=".7" stroke-width="2"/>`
            );
        return traces;
      };
    const traces = [...barre(preferences.premier, 50, premier), ...barre(preferences.second, 170, second)];
    if (preferences.ecart && preferences.premier !== preferences.second) {
      const petit = Math.min(preferences.premier, preferences.second),
        grand = Math.max(preferences.premier, preferences.second),
        y = preferences.premier > preferences.second ? 50 : 170;
      traces.push(html`<line x1="${departX + petit * unite}" y1="30" x2="${departX + petit * unite}" y2="250" stroke="${encre}" stroke-dasharray="8 6" stroke-width="2.5"/>
        <rect x="${departX + petit * unite}" y="${y - 6}" width="${(grand - petit) * unite}" height="70" rx="10" fill="none" stroke="${encre}" stroke-width="4" stroke-dasharray="10 6"/>`);
      return html`${traces}${this.texteEcart(preferences, departX + ((petit + grand) / 2) * unite, 300)}`;
    }
    return html`${traces}`;
  },
  /** Représentation en jetons : deux rangées alignées un à un jusqu'à 20, des colonnes de dix au-delà.
   *  @param {ReglagesComparer} preferences
   *  @returns {MorceauHtml} */
  jetons(preferences) {
    /* jusqu'à 20 : deux rangées alignées un à un (groupes de 5) ; au-delà : des colonnes de dix */
    /** @type {MorceauHtml[]} */
    const traces = [];
    if (preferences.max <= 20) {
      const pas = 860 / 20,
        abscisse = (/** @type {number} */ k) => 70 + k * pas + Math.floor(k / 5) * 6;
      /** Dessine la rangée d'un nombre ; les jetons sans partenaire dans l'autre rangée sont cerclés quand l'écart
       *  est montré.
       *  @param {number} nombre
       *  @param {number} y
       *  @param {string} teinte
       *  @param {number} autre
       */
      const rang = (nombre, y, teinte, autre) => {
        for (let k = 0; k < nombre; k++) {
          const seul = preferences.ecart && k >= autre;
          const cercle = seul ? html` stroke="${COULEURS_COMPARER.encre}" stroke-width="5"` : null;
          traces.push(html`<circle cx="${abscisse(k)}" cy="${y}" r="17" fill="${teinte}"${cercle}/>`);
        }
      };
      rang(preferences.premier, 80, COULEURS_COMPARER.premier, preferences.second);
      rang(preferences.second, 200, COULEURS_COMPARER.second, preferences.premier);
      if (!preferences.ecart)
        for (let k = 0; k < Math.min(preferences.premier, preferences.second); k++)
          traces.push(
            html`<line x1="${abscisse(k)}" y1="100" x2="${abscisse(k)}" y2="180" stroke="${COULEURS_COMPARER.gris}" stroke-width="3"/>`
          );
      return html`${traces}${this.texteEcart(preferences, 500, 300)}`;
    }
    /** Dessine les colonnes de dix jetons d'un nombre (au-delà de 20), à partir de l'abscisse « departX ».
     *  @param {number} nombre
     *  @param {number} departX
     *  @param {string} teinte */
    const colonnes = (nombre, departX, teinte) => {
      const rayon = preferences.max > 100 ? 4 : 9,
        espace = rayon * 2.4;
      for (let k = 0; k < Math.min(nombre, preferences.max > 100 ? 1000 : 100); k++) {
        const colonne = Math.floor(k / 10),
          ligne = k % 10;
        traces.push(
          html`<circle cx="${departX + colonne * (espace + 2)}" cy="${40 + ligne * espace}" r="${rayon}" fill="${teinte}"/>`
        );
      }
    };
    colonnes(preferences.premier, 40, COULEURS_COMPARER.premier);
    colonnes(preferences.second, 530, COULEURS_COMPARER.second);
    return html`${traces}${this.texteEcart(preferences, 500, 315)}`;
  },
  /** Représentation en dizaines et unités : plaques de cent, barres de dix et cubes d'unités.
   *  @param {ReglagesComparer} preferences
   *  @returns {MorceauHtml} */
  dizaines(preferences) {
    /** une barre de dix ou une plaque de cent, et les cubes des unités, aux couleurs du nombre
     *  @param {number} nombre
     *  @param {number} departX
     *  @param {string} teinte */
    const bloc = (nombre, departX, teinte) => {
      const traces = [];
      let x = departX;
      const centaines = Math.floor(nombre / 100),
        dizaines = Math.floor((nombre % 100) / 10),
        unites = nombre % 10,
        cote = preferences.max > 100 ? 7 : 15;
      for (let k = 0; k < centaines; k++, x += cote * 10 + 8)
        traces.push(
          html`<rect x="${x}" y="30" width="${cote * 10}" height="${cote * 10}" rx="3" fill="${teinte}" stroke="${COULEURS_COMPARER.encre}" stroke-opacity=".5"/>`
        );
      for (let k = 0; k < dizaines; k++, x += cote + 5) {
        traces.push(
          html`<rect x="${x}" y="30" width="${cote}" height="${cote * 10}" rx="3" fill="${teinte}" stroke="${COULEURS_COMPARER.encre}" stroke-opacity=".5"/>`
        );
        for (let j = 1; j < 10; j++)
          traces.push(
            html`<line x1="${x}" y1="${30 + j * cote}" x2="${x + cote}" y2="${30 + j * cote}" stroke="${COULEURS_COMPARER.papier}" stroke-opacity=".7"/>`
          );
      }
      for (let k = 0; k < unites; k++)
        traces.push(
          html`<rect x="${x + 6 + (k % 2) * (cote + 4)}" \
y="${30 + cote * 10 - (Math.floor(k / 2) + 1) * (cote + 4)}" width="${cote}" height="${cote}" rx="2" \
fill="${teinte}" stroke="${COULEURS_COMPARER.encre}" stroke-opacity=".5"/>`
        );
      const libelle = `${centaines ? centaines + " c, " : ""}${dizaines} d, ${unites} u`;
      return html`${traces}<text x="${departX}" y="${30 + cote * 10 + 34}" class="comparerLibelle" fill="${COULEURS_COMPARER.encre}">${libelle}</text>`;
    };
    return html`${bloc(preferences.premier, 40, COULEURS_COMPARER.premier)}${bloc(
      preferences.second,
      530,
      COULEURS_COMPARER.second
    )}${this.texteEcart(preferences, 500, 320)}`;
  },
  /** Représentation sur la droite graduée : deux points, et un arc pour l'écart.
   *  @param {ReglagesComparer} preferences
   *  @returns {MorceauHtml} */
  droite(preferences) {
    const { encre, papier, premier, second } = COULEURS_COMPARER;
    const departX = 60,
      longueur = 880,
      ordonneeAxe = 190,
      abscisse = (/** @type {number} */ valeur) => departX + (valeur * longueur) / preferences.max,
      { pas, ecrit } = graduationsJusqua(preferences.max);
    const traces = [
      html`<line x1="${departX - 10}" y1="${ordonneeAxe}" x2="${departX + longueur + 20}" y2="${ordonneeAxe}" stroke="${encre}" stroke-width="4"/>`,
    ];
    for (let graduation = 0; graduation <= preferences.max; graduation += pas) {
      const fort = graduation % ecrit === 0;
      traces.push(
        html`<line x1="${abscisse(graduation)}" y1="${ordonneeAxe - (fort ? 14 : 8)}" \
x2="${abscisse(graduation)}" y2="${ordonneeAxe + (fort ? 14 : 8)}" stroke="${encre}" \
stroke-width="${fort ? 3 : 2}"/>`
      );
      if (fort)
        traces.push(
          html`<text x="${abscisse(graduation)}" y="${ordonneeAxe + 46}" class="comparerGraduation" text-anchor="middle" fill="${encre}">${graduation}</text>`
        );
    }
    /** Le repère d'un nombre : un point sur l'axe et sa pointe au-dessus.
     *  @param {number} valeur
     *  @param {string} teinte
     *  @param {number} hauteur
     */
    const point = (valeur, teinte, hauteur) =>
      html`<path d="M${abscisse(valeur)} ${ordonneeAxe - 6}l-14 -${hauteur}h28z" fill="${teinte}"/>\
<circle cx="${abscisse(valeur)}" cy="${ordonneeAxe}" r="11" fill="${teinte}" stroke="${papier}" stroke-width="3"/>`;
    if (preferences.ecart && preferences.premier !== preferences.second) {
      const petit = Math.min(preferences.premier, preferences.second),
        grand = Math.max(preferences.premier, preferences.second),
        milieu = (abscisse(petit) + abscisse(grand)) / 2,
        hauteurArc = Math.min(150, 40 + (abscisse(grand) - abscisse(petit)) * 0.4);
      traces.push(
        html`<path d="M${abscisse(petit)} ${ordonneeAxe - 10}Q${milieu} ${ordonneeAxe - 10 - hauteurArc * 1.6} ${abscisse(grand)} ${ordonneeAxe - 10}" fill="none" stroke="${encre}" stroke-width="4"/>`
      );
      const texte = this.texteEcart(preferences, milieu, ordonneeAxe - 18 - hauteurArc * 0.85);
      if (texte) traces.push(texte);
    }
    return html`${traces}${point(preferences.premier, premier, 34)}${point(preferences.second, second, 34)}`;
  },
  /** Représentation en balance : le plateau du plus grand nombre descend ; égalité, le fléau reste droit.
   *  @param {ReglagesComparer} preferences
   *  @returns {MorceauHtml} */
  balance(preferences) {
    const { encre, papier, premier, second } = COULEURS_COMPARER;
    /* le plateau du plus grand descend ; égalité : le fléau reste droit */
    const difference = preferences.second - preferences.premier,
      angle = Math.max(-14, Math.min(14, (difference / Math.max(1, preferences.max)) * 60)) * (Math.PI / 180),
      centreX = 500,
      centreY = 90,
      longueurFleau = 330,
      gaucheX = centreX - longueurFleau * Math.cos(angle),
      gaucheY = centreY - longueurFleau * Math.sin(angle),
      droiteX = centreX + longueurFleau * Math.cos(angle),
      droiteY = centreY + longueurFleau * Math.sin(angle);
    /** Un plateau, pendu au bout du fléau, et son nombre.
     *  @param {number} x
     *  @param {number} y
     *  @param {number} nombre
     *  @param {string} teinte
     */
    const plateau = (x, y, nombre, teinte) =>
      html`<line x1="${x}" y1="${y}" x2="${x - 70}" y2="${y + 110}" stroke="${encre}" stroke-width="2.5"/>\
<line x1="${x}" y1="${y}" x2="${x + 70}" y2="${y + 110}" stroke="${encre}" stroke-width="2.5"/>
      <path d="M${x - 95} ${y + 110}h190l-22 26h-146z" fill="${teinte}"/><text x="${x}" y="${y + 100}" class="comparerNombreBalance" text-anchor="middle" fill="${teinte}">${nombre}</text>`;
    return html`<rect x="${centreX - 70}" y="300" width="140" height="18" rx="9" fill="${encre}"/><rect x="${centreX - 8}" y="${centreY}" width="16" height="212" rx="6" fill="${encre}"/>
      <line x1="${gaucheX}" y1="${gaucheY}" x2="${droiteX}" y2="${droiteY}" stroke="${encre}" stroke-width="12" stroke-linecap="round"/>\
<circle cx="${centreX}" cy="${centreY}" r="12" fill="${papier}" stroke="${encre}" stroke-width="4"/>
      ${plateau(gaucheX, gaucheY, preferences.premier, premier)}${plateau(droiteX, droiteY, preferences.second, second)}${this.texteEcart(preferences, centreX, 40)}`;
  },
};

/* Comparer des nombres : deux cartes « 7 > 4 », le signe et les nombres se lisent
   tout de suite (avant : deux barres et un petit chevron, trop abstraits) */
declarerIconesIllustrees({
  comparer: {
    fond: [COULEURS_COMPARER.tuileHaut, COULEURS_COMPARER.tuileBas],
    dessin:
      `<rect x="5" y="19" width="20" height="26" rx="5" fill="${COULEURS_OUTILS.papier}"/><rect x="39" y="19" width="20" height="26" rx="5" fill="${COULEURS_OUTILS.papier}"/>` +
      `<text x="15" y="38" font-size="19" font-weight="700" text-anchor="middle" fill="${COULEURS_OUTILS.encreDouce}">7</text>` +
      `<text x="49" y="38" font-size="19" font-weight="700" text-anchor="middle" fill="${COULEURS_OUTILS.encreDouce}">4</text>` +
      `<path d="M28 25l8 7-8 7" fill="none" stroke="${COULEURS_OUTILS.jaune}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
});

declarerOutils({
  id: "comparer",
  rang: 175, // après les Réglettes
  nom: "Comparer des nombres",
  icone: "comparer",
  desc: "Deux nombres en barres, jetons, dizaines, droite ou balance : le signe, l'écart",
  ouvrir: () => Comparer.ouvrir(),
});

export { Comparer };
