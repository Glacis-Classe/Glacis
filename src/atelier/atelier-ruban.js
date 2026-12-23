/* Atelier, ruban : le ruban de mise en forme au-dessus de la page (Police, Paragraphe, Cases, Objet) : ses boutons, ses
   palettes de couleurs et l'état de chaque bouton d'après l'élément choisi.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, texte-riche.js,
     atelier-couleurs.js et coeur/ (icones, page).
   Données : rien ne s'enregistre ici ; le ruban lit l'élément choisi (Atelier.doc) et se redessine d'après lui.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.brancherRuban écoute les clics et les champs du ruban.
   Pourquoi ainsi : un bouton du ruban ne retire pas la sélection du texte en cours d'écriture ; le ruban est à part de
     l'écran pour que chacun reste court (la mise en forme que les boutons déclenchent est dans atelier-mise-en-forme.js). */

import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { svg } from "../coeur/icones.js";
import { $, esc, html } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";

/** Les couleurs que le ruban est seul à proposer. */
const COULEURS_DU_RUBAN = Object.freeze({
  /** texte marron */
  encreMarron: "#8a5a2b",
  /** texte rose */
  encreRose: "#c2185b",
  /** surlignage gris */
  surlignageGris: "#e6e8ec",
});

/** Ce que le ruban sait de l'élément choisi (voir etatDuRuban).
 *  @typedef {{ estTexte: boolean, avecMots: boolean, tab: boolean, estCases: boolean,
 *    zone: ?{ debut: number, fin: number } }} EtatDuRuban */

/** Quand un bouton du ruban est grisé : [les boutons concernés, quand ils sont grisés] ; la première règle qui
   concerne le bouton s'applique (les autres boutons ne sont jamais grisés quand un élément est choisi)
   @type {Array<[(k: string) => boolean, (e: import('./atelier.js').ElementAtelier, etat: EtatDuRuban) => boolean]>} */
const BOUTONS_GRISES = [
  [k => ["police", "gras", "italique", "souligne"].includes(k), (e, etat) => !etat.estTexte && !etat.avecMots],
  [k => ["surlignage", "lh", "num", "al-justifie"].includes(k), (e, etat) => !etat.estTexte],
  [k => ["pt", "plus", "moins"].includes(k), (e, etat) => !etat.estTexte && e.taille === undefined],
  [k => k === "couleur", (e, etat) => !etat.estTexte && !etat.avecMots && e.couleur === undefined],
  [k => k.startsWith("al-"), (e, etat) => !etat.estTexte && !etat.tab],
  [k => k === "fond" || k.startsWith("po-"), (e, etat) => !etat.estCases],
  [k => /^[lc][+-]$/.test(k), (e, etat) => !etat.tab],
];

const PARTIE_RUBAN_DE_L_ATELIER = {
  /* ---------- le ruban :
     Police, Paragraphe, Cases (tableau, opération) et Objet, au-dessus de la page ; un bouton n'ôte pas la sélection
     du texte en cours d'écriture : il met en forme les lettres choisies (ou le mot du curseur), sinon tout le texte ---------- */
  TAILLES: [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 60, 72],

  PAL: {
    couleur: [
      [COULEURS_ATELIER.encreNoire, "Noir"],
      [COULEURS_ATELIER.encreGrise, "Gris"],
      [COULEURS_ATELIER.encreBleue, "Bleu"],
      [COULEURS_ATELIER.encreRouge, "Rouge"],
      [COULEURS_ATELIER.encreVerte, "Vert"],
      [COULEURS_ATELIER.encreOrange, "Orange"],
      [COULEURS_ATELIER.encreViolette, "Violet"],
      [COULEURS_DU_RUBAN.encreMarron, "Marron"],
      [COULEURS_DU_RUBAN.encreRose, "Rose"],
    ],
    surlignage: [
      [COULEURS_ATELIER.pastelJaune, "Jaune"],
      [COULEURS_ATELIER.pastelVert, "Vert"],
      [COULEURS_ATELIER.pastelBleu, "Bleu"],
      [COULEURS_ATELIER.pastelRose, "Rose"],
      [COULEURS_ATELIER.pastelOrange, "Orange"],
      [COULEURS_ATELIER.pastelViolet, "Violet"],
      [COULEURS_DU_RUBAN.surlignageGris, "Gris"],
      [COULEURS_ATELIER.fondDeTitre, "Bleu des titres"],
    ],
  },

  dernier: /** @type {Record<string, string>} */ ({
    couleur: COULEURS_ATELIER.encreRouge,
    surlignage: COULEURS_ATELIER.pastelJaune,
    fond: COULEURS_ATELIER.pastelJaune,
  }),

  portee: "case",

  RI: /** @type {Record<string, string>} */ ({
    gauche: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    centre: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    droite: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    justifie: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    fond: '<path d="M5 12.5L11.5 6l6 6-6.5 6.5a1.4 1.4 0 0 1-2 0l-4-4a1.4 1.4 0 0 1 0-2z"/><path d="M8.5 3.5l3 2.5M19.5 15.5s1.7 2 1.7 3.1a1.7 1.7 0 0 1-3.4 0c0-1.1 1.7-3.1 1.7-3.1z"/>',
    surligne: '<path d="M14.5 4.5l5 5-8 8H6.5v-5z"/><path d="M4 21h9"/>',
    fleche: '<path d="M7 10l5 5 5-5"/>',
    ligneAjouter: '<rect x="3.5" y="4" width="17" height="10" rx="1.5"/><path d="M3.5 9h17M12 17v4M10 19h4"/>',
    ligneRetirer: '<rect x="3.5" y="4" width="17" height="10" rx="1.5"/><path d="M3.5 9h17M10 19h4"/>',
    colonneAjouter: '<rect x="4" y="3.5" width="10" height="17" rx="1.5"/><path d="M9 3.5v17M17 12h4M19 10v4"/>',
    colonneRetirer: '<rect x="4" y="3.5" width="10" height="17" rx="1.5"/><path d="M9 3.5v17M17 12h4"/>',
    interligne: '<path d="M11 6h9M11 12h9M11 18h9M5.5 4.5v15M3.5 6.5l2-2 2 2M3.5 17.5l2 2 2-2"/>',
    "po-case":
      '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>' +
      '<path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>' +
      '<rect x="9.2" y="9.5" width="5.6" height="5" fill="currentColor" stroke="none"/>',
    "po-ligne":
      '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>' +
      '<path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>' +
      '<rect x="3.5" y="9.5" width="17" height="5" fill="currentColor" stroke="none"/>',
    "po-colonne":
      '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>' +
      '<path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>' +
      '<rect x="9.2" y="4.5" width="5.6" height="15" fill="currentColor" stroke="none"/>',
  }),

  /** @returns {string} */
  iconeRuban: (/** @type {string} */ k) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ` +
    `stroke-linejoin="round" aria-hidden="true">${Atelier.RI[k]}</svg>`,

  /** @returns {string} */
  boutonRuban: (/** @type {string} */ reglage, /** @type {string} */ titre, /** @type {string} */ corps, classe = "") =>
    `<button type="button" class="atelierReglageBouton${classe}" data-commande-ruban="${reglage}" ` +
    `title="${esc(titre)}" aria-label="${esc(titre)}">${corps}</button>`,

  /** Un bouton du ruban et sa flèche qui ouvre le choix (couleur, surlignage, fond). @returns {string} */
  duo: (/** @type {string} */ reglage, /** @type {string} */ titre, /** @type {string} */ corps) => {
    const bouton = Atelier.boutonRuban(
      reglage,
      titre,
      corps + `<i class="atelierBarreCouleur" data-reglage-couleur="${reglage}"></i>`
    );
    const fleche =
      `<button type="button" class="atelierReglageBouton atelierReglageFleche" data-palette-ruban="${reglage}" ` +
      `title="${esc(titre)} : choisir" aria-label="${esc(titre)} : choisir" aria-haspopup="true">` +
      `${Atelier.iconeRuban("fleche")}</button>`;
    return `<span class="atelierBoutonDouble">${bouton}${fleche}</span>`;
  },

  /** @returns {string} */
  groupe: (/** @type {string} */ nom, /** @type {string} */ corps, plus = "") =>
    `<div class="atelierReglageGroupe"${plus}><div class="atelierReglageGroupeCorps">${corps}</div>` +
    `<span class="atelierReglageGroupeTitre">${esc(nom)}</span></div>`,

  /** Écrit le ruban des réglages de texte. @returns {string} */
  rubanHtml() {
    return `<div class="atelierRuban" id="atelierRubanZone" role="toolbar" aria-label="Mise en forme">
    ${Atelier.groupe(
      "Police",
      `<select data-commande-ruban="police" aria-label="Police" title="Police"><option value="lecture">Script</option>\
<option value="cursive">Cursive</option><option value="capitales">CAPITALES</option></select>
      <span class="atelierTaille">${Atelier.boutonRuban("moins", "Plus petit", "A<small>−</small>")}<input type="number" data-commande-ruban="pt" min="6" max="96" step="1" aria-label="Taille ` +
        `en points" title="Taille en points">${Atelier.boutonRuban("plus", "Plus grand", "A<small>+</small>")}</span>
      ${Atelier.boutonsDeStyle()}
      ${Atelier.duo("couleur", "Couleur du texte", '<span class="atelierLettreCouleur">A</span>')}${Atelier.duo("surlignage", "Surligner", Atelier.iconeRuban("surligne"))}`
    )}
    ${Atelier.groupe(
      "Paragraphe",
      `${Atelier.boutonsDAlignement()}
      <span class="atelierIconeRuban" title="Interligne">${Atelier.iconeRuban("interligne")}</span>` +
        `<select data-commande-ruban="lh" aria-label="Interligne" ` +
        `title="Interligne">${Atelier.optionsDInterligne()}</select>
      <label class="atelierNumeroRuban" title="Numéro de la consigne (0 : sans numéro)">N°<input type="number" data-commande-ruban="num" min="0" max="20" step="1" aria-label="Numéro de la consigne">\
</label>`
    )}
    ${Atelier.groupe(
      "Cases",
      `${[
        ["case", "La case touchée"],
        ["ligne", "Toute sa ligne"],
        ["colonne", "Toute sa colonne"],
      ]
        .map(([valeur, libelle]) => Atelier.boutonRuban("po-" + valeur, libelle, Atelier.iconeRuban("po-" + valeur)))
        .join("")}${Atelier.duo("fond", "Couleur de fond", Atelier.iconeRuban("fond"))}` +
        `<span class="atelierGroupeTableau" data-grille-atelier="tab">${Atelier.boutonsDuTableau()}</span>`,
      ' data-grille-atelier="cases"'
    )}
    ${Atelier.groupe("Objet", Atelier.boutonsDeLObjet())}</div>`;
  },
  /** Ruban : gras, italique, souligné. @returns {string} */
  boutonsDeStyle: () =>
    Atelier.boutonRuban("gras", "Gras (Ctrl + B)", "<b>G</b>") +
    Atelier.boutonRuban("italique", "Italique (Ctrl + I)", "<i>I</i>") +
    Atelier.boutonRuban("souligne", "Souligné (Ctrl + U)", "<u>S</u>"),
  /** Ruban : les quatre alignements du paragraphe. @returns {string} */
  boutonsDAlignement() {
    const titres = { gauche: "Aligner à gauche", centre: "Centrer", droite: "Aligner à droite", justifie: "Justifier" };
    return Object.entries(titres)
      .map(([alignement, titre]) => Atelier.boutonRuban("al-" + alignement, titre, Atelier.iconeRuban(alignement)))
      .join("");
  },
  /** Ruban : les interlignes proposés. @returns {string} */
  optionsDInterligne: () =>
    Atelier.INTERLIGNES.map(
      (/** @type {[number, string]} */ [valeur, libelle]) => `<option value="${valeur}">${esc(libelle)}</option>`
    ).join(""),
  /** Ruban : insérer ou supprimer une ligne ou une colonne du tableau. @returns {string} */
  boutonsDuTableau: () =>
    Atelier.boutonRuban("l+", "Insérer une ligne", Atelier.iconeRuban("ligneAjouter")) +
    Atelier.boutonRuban("l-", "Supprimer la ligne", Atelier.iconeRuban("ligneRetirer")) +
    Atelier.boutonRuban("c+", "Insérer une colonne", Atelier.iconeRuban("colonneAjouter")) +
    Atelier.boutonRuban("c-", "Supprimer la colonne", Atelier.iconeRuban("colonneRetirer")),
  /** Ruban : dupliquer, mettre devant, supprimer l'objet choisi. @returns {string} */
  boutonsDeLObjet: () =>
    Atelier.boutonRuban("dup", "Dupliquer", svg("dupliquer")) +
    Atelier.boutonRuban("devant", "Mettre devant", svg("haut")) +
    Atelier.boutonRuban("suppr", "Supprimer", svg("corbeille")),

  /* le menu des couleurs, sous son bouton */
  fermerPalette() {
    $("#atelierPalette")?.remove();
    removeEventListener("pointerdown", Atelier.dehors, true);
  },

  dehors: (/** @type {Event} */ evenement) => {
    if (!(/** @type {HTMLElement} */ (evenement.target).closest("#atelierPalette, [data-palette-ruban]")))
      Atelier.fermerPalette();
  },

  /** Ouvre la palette de couleurs sous un bouton. */
  ouvrirPalette(/** @type {HTMLElement} */ bouton, /** @type {string} */ sorte) {
    const deja = $("#atelierPalette")?.dataset.paletteRuban === sorte;
    Atelier.fermerPalette();
    if (deja) return;
    const palette = document.createElement("div"),
      rect = bouton.getBoundingClientRect(),
      teintes = sorte === "couleur" ? Atelier.PAL.couleur : Atelier.PAL.surlignage;
    palette.className = "atelierPaletteFenetre";
    palette.id = "atelierPalette";
    palette.dataset.paletteRuban = sorte;
    palette.setAttribute("role", "menu");
    const pastilles = teintes.map(
      (/** @type {string[]} */ [teinte, nom]) =>
        html`<button type="button" data-couleur="${teinte}" style="background:${teinte}" title="${nom}" aria-label="${nom}"></button>`
    );
    const sansCouleur =
      /** @type {Record<string, string>} */ ({ couleur: "Automatique (noir)", surlignage: "Sans surlignage" })[sorte] ||
      "Sans couleur";
    palette.innerHTML = html`<div class="atelierPalettePastilles">${pastilles}</div>
      <button type="button" class="btn atelierPaletteAucune" data-couleur="">${sansCouleur}</button>`;
    palette.style.left = Math.min(rect.left, innerWidth - 260) + "px";
    palette.style.top = rect.bottom + 4 + "px";
    palette.addEventListener("pointerdown", evenement => evenement.preventDefault());
    palette.onclick = evenement => {
      const boutonChoisi = /** @type {HTMLElement} */ (evenement.target).closest("button");
      if (!boutonChoisi) return;
      const valeur = boutonChoisi.dataset.couleur || null;
      if (valeur) Atelier.dernier[sorte] = valeur;
      Atelier.majRuban();
      if (sorte === "fond") Atelier.remplir(valeur);
      else Atelier.formater(sorte, valeur);
    };
    $("#vueAtelier")?.append(palette);
    addEventListener("pointerdown", Atelier.dehors, true);
  },

  /** Branche les boutons du ruban. @returns {void} */
  brancherRuban() {
    const ruban = /** @type {HTMLElement} */ (Atelier.dansAtelier("#atelierRubanZone"));
    /* un bouton du ruban ne prend pas le curseur : la sélection du texte reste */
    ruban.addEventListener("pointerdown", evenement => {
      if (!(/** @type {HTMLElement} */ (evenement.target).closest("button"))) return;
      evenement.preventDefault();
      /* un réglage en cours de frappe dans le volet de droite est gardé avant (sinon le redessin l'effacerait) */
      const actif = /** @type {HTMLElement | null} */ (document.activeElement);
      if (actif?.closest?.("#atelierProprietes") && actif.matches("input, textarea")) actif.blur();
    });
    ruban.addEventListener("keydown", evenement => evenement.stopPropagation());
    /* le ruban suit la sélection dans le texte en cours d'écriture (gras allumé sur des lettres en gras…) */
    document.addEventListener("selectionchange", () => {
      if (!Atelier.edition || vue !== "atelier") return;
      const x = Atelier.positionDEdition();
      if (x) {
        Object.assign(Atelier.edition, x);
        Atelier.majRuban();
      }
    });
    ruban.addEventListener("click", evenement => {
      const bouton = /** @type {HTMLButtonElement | null} */ (
        /** @type {HTMLElement} */ (evenement.target).closest("button")
      );
      if (!bouton || bouton.disabled) return;
      const e = Atelier.element(Atelier.elementChoisi);
      if (bouton.dataset.paletteRuban) return Atelier.ouvrirPalette(bouton, bouton.dataset.paletteRuban);
      const k = bouton.dataset.commandeRuban;
      if (k && e) Atelier.boutonDuRuban(k, e);
    });
    ruban.addEventListener("change", evenement =>
      Atelier.champDuRuban(/** @type {HTMLInputElement} */ (evenement.target))
    );
  },
  /** Un bouton du ruban : forme, taille, alignement, portée, fond, lignes et colonnes, ou geste sur l'objet.
   *  @returns {void} */
  boutonDuRuban(/** @type {string} */ k, /** @type {import('./atelier.js').ElementAtelier} */ e) {
    if (["gras", "italique", "souligne"].includes(k)) return Atelier.formater(k);
    if (k === "couleur" || k === "surlignage") return Atelier.formater(k, Atelier.dernier[k]);
    if (k === "plus" || k === "moins") return Atelier.formater("taille", Atelier.tailleVoisine(e, k === "plus"));
    if (k.startsWith("al-")) return Atelier.aligner(k.slice(3));
    if (k.startsWith("po-")) {
      Atelier.portee = k.slice(3);
      return Atelier.dessiner();
    }
    if (k === "fond") return Atelier.remplir(Atelier.dernier.fond);
    if (/^[lc][+-]$/.test(k)) return Atelier.rangee(e, k[0], k[1] === "+");
    Atelier.objet(k);
  },
  /** Un champ du ruban : police, taille en points, interligne, numéro de la consigne. @returns {void} */
  champDuRuban(/** @type {HTMLInputElement} */ i) {
    const k = i.dataset.commandeRuban,
      e = Atelier.element(Atelier.elementChoisi);
    if (!k || !e) return;
    if (k === "police") return Atelier.formater("police", i.value);
    if (k === "pt") {
      const valeur = Atelier.bornes(Math.round(+i.value || 0), 6, 96);
      return Atelier.formater("taille", valeur);
    }
    if (k === "lh" && Atelier.estTexte(e)) {
      e.interligne = +i.value;
      Atelier.ajuster(e);
      return Atelier.dessiner();
    }
    if (k === "num" && Atelier.estTexte(e)) {
      e.numero = Atelier.bornes(Math.round(+i.value || 0), 0, 20);
      return Atelier.dessiner();
    }
  },

  /* l'état du ruban suit l'élément choisi et la sélection du texte */
  majRuban() {
    const ruban = Atelier.monte ? /** @type {?HTMLElement} */ (Atelier.dansAtelier("#atelierRubanZone")) : null;
    if (!ruban) return;
    const e = Atelier.element(Atelier.elementChoisi),
      etat = Atelier.etatDuRuban(e),
      { estTexte, tab, estCases, zone } = etat,
      valeur = (/** @type {string} */ k) =>
        estTexte && zone
          ? TexteRiche.valeur(
              /** @type {import('./atelier.js').ElementAtelier} */ (e),
              zone.debut,
              zone.fin,
              /** @type {keyof import('./texte-riche.js').FormeDeTexte} */ (k)
            )
          : undefined,
      /** Allume ou éteint un bouton du ruban. */
      allumer = (/** @type {string} */ k, /** @type {unknown} */ x) => {
        const bouton = $(`[data-commande-ruban="${k}"]`, ruban);
        if (!bouton) return;
        bouton.classList.toggle("on", !!x);
        bouton.setAttribute("aria-pressed", String(!!x));
      };
    for (const bouton of /** @type {HTMLButtonElement[]} */ (
      Atelier.tousLes("[data-commande-ruban], [data-palette-ruban]", ruban)
    ))
      bouton.disabled = Atelier.boutonEteint(
        /** @type {string} */ (bouton.dataset.commandeRuban || bouton.dataset.paletteRuban),
        /** @type {import('./atelier.js').ElementAtelier} */ (e),
        etat
      );
    Atelier.dansAtelier('#atelierRubanZone [data-grille-atelier="cases"]').hidden = !estCases;
    Atelier.dansAtelier('#atelierRubanZone [data-grille-atelier="tab"]').hidden = !tab;
    Atelier.dansAtelier("#atelierRubanZone .atelierNumeroRuban").hidden = !estTexte;
    const choisi = /** @type {import('./atelier.js').ElementAtelier} */ (e);
    Atelier.allumerLeRuban(choisi, etat, valeur, allumer);
    Atelier.remplirLesChampsDuRuban(ruban, choisi, etat, valeur);
    for (const i of Atelier.tousLes(".atelierBarreCouleur", ruban))
      i.style.background = Atelier.dernier[/** @type {string} */ (i.dataset.reglageCouleur)];
  },
  /** Allume les boutons du ruban qui valent pour l'élément choisi : gras, italique, souligné, portée, alignement. */
  allumerLeRuban(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {EtatDuRuban} */ etat,
    /** @type {(k: string) => unknown} */ valeur,
    /** @type {(k: string, allume: unknown) => void} */ allumer
  ) {
    const { estTexte, avecMots, estCases } = etat;
    for (const k of ["gras", "italique", "souligne"])
      allumer(k, estTexte ? valeur(k) === true : avecMots && !!(/** @type {Record<string, unknown>} */ (e)[k]));
    for (const portee of ["case", "ligne", "colonne"]) allumer("po-" + portee, estCases && Atelier.portee === portee);
    const alignement = Atelier.alignementDuRuban(e, etat);
    for (const nomAlignement of ["gauche", "centre", "droite", "justifie"])
      allumer("al-" + nomAlignement, alignement === nomAlignement);
  },
  /* l'interligne proposé qui est le plus proche de celui de l'élément (1,25 par défaut) */
  /** @returns {string} */
  interligneProche(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    return String(
      Atelier.INTERLIGNES.find(
        (/** @type {[number, string]} */ [valeur]) => Math.abs((+e?.interligne || 1.25) - valeur) < 0.01
      )?.[0] ?? 1.25
    );
  },
  /** Les champs du ruban (taille, police, interligne, numéro) prennent les valeurs de l'élément choisi, sauf celui
   *  où l'on tape. */
  remplirLesChampsDuRuban(
    /** @type {HTMLElement} */ ruban,
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {EtatDuRuban} */ { estTexte, avecMots },
    /** @type {(k: string) => unknown} */ valeur
  ) {
    const tailleDeLElement = e?.taille !== undefined ? +e.taille || 12 : undefined;
    const taillePolice = estTexte ? valeur("taille") : tailleDeLElement,
      champTaille = /** @type {HTMLInputElement} */ ($('[data-commande-ruban="pt"]', ruban));
    if (document.activeElement !== champTaille) champTaille.value = String(taillePolice ?? "");
    /** @type {HTMLInputElement} */ ($('[data-commande-ruban="police"]', ruban)).value = String(
      estTexte ? (valeur("police") ?? "") : (avecMots && e.police) || "lecture"
    );
    /** @type {HTMLInputElement} */ ($('[data-commande-ruban="lh"]', ruban)).value = Atelier.interligneProche(e);
    const champNumero = /** @type {HTMLInputElement} */ ($('[data-commande-ruban="num"]', ruban));
    if (document.activeElement !== champNumero) champNumero.value = estTexte ? String(+e.numero || 0) : "";
  },
  /** Ce que le ruban doit savoir de l'élément choisi : texte, élément à mots, tableau, cases, et la zone du texte
   *  mise en forme (la sélection en cours d'écriture, sinon tout le texte). @returns {EtatDuRuban} */
  etatDuRuban(/** @type {import('./atelier.js').ElementAtelier | undefined} */ e) {
    const estTexte = !!e && Atelier.estTexte(e);
    /** @type {?{ debut: number, fin: number }} */
    let zone = null;
    if (estTexte)
      zone =
        Atelier.edition?.id === e.id
          ? { debut: Atelier.edition.debut, fin: Atelier.edition.fin }
          : { debut: 0, fin: e.texte.length };
    return {
      estTexte,
      avecMots: Atelier.aMots(e),
      tab: e?.type === "tableau",
      estCases: !!e && ["tableau", "operation"].includes(e.type),
      zone,
    };
  },
  /** Vrai si le bouton k du ruban ne sert à rien pour l'élément choisi (il est alors grisé). @returns {boolean} */
  boutonEteint(
    /** @type {string} */ k,
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {EtatDuRuban} */ etat
  ) {
    if (!e) return true;
    const regle = BOUTONS_GRISES.find(([concerne]) => concerne(k));
    return regle ? regle[1](e, etat) : false;
  },
  /** L'alignement allumé dans le ruban : celui du texte, ou celui de la case touchée d'un tableau (sinon du tableau).
   *  @returns {string} */
  alignementDuRuban(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {EtatDuRuban} */ { estTexte, tab }
  ) {
    if (estTexte) return e.alignement || "gauche";
    if (!tab) return "";
    const caseTouchee = Atelier.caseAct?.id === e.id;
    const touchee = /** @type {import('./atelier-gestes.js').CaseTouchee} */ (Atelier.caseAct);
    const alignementDeLaCase = caseTouchee ? e.als?.[touchee.rangee + "," + touchee.colonne] : null;
    return alignementDeLaCase || e.aligne || "centre";
  },
};
Atelier.declarerPartie(PARTIE_RUBAN_DE_L_ATELIER);
/** Les membres du ruban (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_RUBAN_DE_L_ATELIER} MembresDuRuban */
