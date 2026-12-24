/* Atelier : composer des fiches d'exercices à taille réelle (A5, A4), les enregistrer, les imprimer ou en faire un PDF.
   Couche : fonctions (atelier/). Emploie coeur/ (temps, stockage, vues, lanceur, journal-erreurs). L'objet Atelier est
     écrit en plusieurs fichiers (declarerPartie : une partie ajoute des membres, elle n'en remplace aucun) : ce fichier (le
     socle : constantes, état, calage sur la grille, ouverture et reprise du brouillon), atelier-geometrie*.js (types
     d'éléments, opération posée, mesures), atelier-dessins*.js (le dessin de chaque élément), atelier-ecran.js (écran,
     pages), atelier-ruban.js et atelier-mise-en-forme.js (ruban et mise en forme), atelier-reglages*.js (réglages de
     l'élément choisi et leurs champs), atelier-gestes*.js (toucher, glisser, écrire, images), atelier-fiches*.js (fiches
     enregistrées, fiches de la banque, fenêtre des fiches) et atelier-impression.js. Les fiches de la banque sont dans
     banque*.js, le texte mis en forme dans texte-riche.js, les dessins dans imagier*.js, les couleurs des fiches dans
     atelier-couleurs.js.
   Données : lit les fiches enregistrées (donnée « atelier », déclarée et écrite par atelier-fiches.js) ; lit le brouillon
     de la fiche en cours, dans IndexedDB (clé « atelier:brouillon », écrit par atelier-fiches.js), repris à l'ouverture
     suivante, après conversion des anciens noms courts (coeur/conversion-noms.js, source « navigateur:atelier-brouillon »).
   Accroches : déclare la vue « atelier » et la fonction « f:atelier » du Lanceur ; reçoit les parties par
     Atelier.declarerPartie.
   Pourquoi ainsi : ce qui était fermé dans une seule fonction est devenu des membres de Atelier (l'état en propriétés,
     les fonctions en méthodes), toujours appelés « Atelier.nom », jamais par « this » : une partie en appelle une
     autre sans la connaître au chargement. Seuls COUL (lu par atelier-geometrie.js) et ICONOM (lu par
     atelier-reglages.js) servent dès le chargement : ces modules importent Atelier, qui se charge donc avant eux. Les
     fiches de la banque (banque) sont calculées au premier emploi, quand tous les modules banque-*.js ont ajouté leurs
     thèmes, quel que soit l'ordre où ils se chargent. */
import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { AtelierBanque } from "./banque.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { $ } from "../coeur/page.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Store } from "../coeur/stockage.js";
import { afficherVue, declarerVue } from "../coeur/vues.js";

/** Un élément posé sur une page de fiche (texte, tableau, figure, image…) : sa place en millimètres et ses réglages.
 *  @typedef {{ id: string, type: string, x: number, y: number, w: number, h: number } & ReglagesDElement} ElementAtelier */

/** Un tableau : son nombre de rangées et le contenu de ses cases.
 *  @typedef {ElementAtelier & { lignes: number, cases: (?string[])[] }} ElementTableau */
/** Un lignage Seyès et les lignes qu'on y écrit.
 *  @typedef {ElementAtelier & { lignes: LigneDEcriture[] }} ElementLignage */

/** Une ligne d'écriture d'un lignage Seyès : son texte et sa sorte (plein, clair, pointillé ; « » : celle du lignage).
 *  @typedef {{ texte: string, style: string }} LigneDEcriture */

/** Les réglages d'un élément. Un élément porte ceux de son type (Atelier.TYPES, atelier-geometrie.js, les pose à la
 *  création) et une fonction ne lit que ceux des types qu'elle traite ; les réglages notés « ? » manquent vraiment
 *  parfois, même pour leur type. Deux noms servent à deux choses : « lignes » est le nombre de rangées (tableau,
 *  numération, tableau des nombres) ou les lignes écrites d'un lignage ; « cases », le contenu d'un tableau ou la liste
 *  « a ; b » d'une frise.
 *  @typedef {{
 *    texte: string, morceaux?: import("./texte-riche.js").MorceauDeTexte[], police?: string, couleur: string,
 *    alignement?: string, taille: number, interligne: number, gras: boolean, italique: boolean, souligne: boolean,
 *    numero: number, attache?: ?string,
 *    pas: number, style: string, vert: boolean, lignes: number | LigneDEcriture[],
 *    de: number, jusqua: number, etiq: number, vides: string, rangs: string, couleurs: boolean,
 *    gauche: string, droite: string, etat: string, forme: string, cotes: boolean, points?: string, centre?: boolean,
 *    angles?: boolean, axe?: string,
 *    src: string, ratio: number, prop: boolean, enNoirEtBlanc: boolean,
 *    colonnes: number, entete: boolean, titres1: boolean, largeurPremiereColonne: number, aligne: string,
 *    cases: (?string[])[] | string, fonds?: Record<string, string>, als?: Record<string, string>,
 *    operation: string, premier: string, second: string, tailleCase: number, ret: boolean, grille: boolean,
 *    avecResultat: boolean,
 *    label: string, n: number, esp: number, nbc: number,
 *    modele: string, parts: string, total: string, haut: string, bas: string, ecart: string, nbp: number, part: string,
 *    centaines: number, dizaines: number, unites: number, cote: number,
 *    heure: string, aiguilles: boolean, chiffres: boolean, minutes: boolean, numerique: string,
 *    valeurs: string, billets: number, partsColoriees: number,
 *    nom: string, mot: string, cadre: boolean, dessinsAGauche: boolean, dessinsADroite: boolean, mots: string,
 *    bornes: string, evenements: string, donnees: string, max: number, titre: string, caseColoriee: number,
 *    i: string }} ReglagesDElement */

/** Une feuille : son nom (« A5 », « A4 ») et ses dimensions en millimètres.
 *  @typedef {{ nom: string, w: number, h: number }} FormatDeFeuille */

/** L'état de l'Atelier en un coup d'œil (etat), pour les scénarios.
 *  @typedef {{ doc: FicheAtelier, pageCourante: number, elementChoisi: ?string, enr: boolean, ratioX: number }} EtatDeLAtelier */

/** Un champ du volet de réglage : sa clé dans l'élément, son libellé, sa sorte (txt, num, sel, chk…) et, selon la sorte, ses
 *  choix ([valeur, libellé]) ou son aide.
 *  @typedef {[string, string, string?, (string | Array<[string | number, string]>)?]} ChampDeReglage */

/** Les champs de réglage d'un type d'élément : toujours les mêmes, ou calculés d'après l'élément choisi.
 *  @typedef {ChampDeReglage[] | ((e: ElementAtelier) => ChampDeReglage[])} ChampsDUnType */

/** Une fiche : son nom, son format (« a5 » ou « a4 »), ses pages, et ses réglages de rangement.
 *  @typedef {{ id: ?string, nom: string, format: string, grille: boolean, pages: PageAtelier[], niveau?: string,
 *    domaine?: string, sous?: string, note?: string, modifiee?: string }} FicheAtelier */

/** Une page de fiche : la liste de ses éléments, du fond vers le dessus.
 *  @typedef {{ elements: ElementAtelier[] }} PageAtelier */

/** La mise en place d'une opération posée : son nombre de rangées et de colonnes, ses rangées de retenues, etc. (voir
 *  atelier-geometrie.js).
 *  @typedef {{ C: ChiffrePose[], T: TraitPose[], V: VirgulePose[], rangeesRetenue: number, rangees: number, colonnes: number,
 *    de: number, barre?: number }} PoseAtelier */

/** La pose en cours de calcul : en plus de la mise en place, les nombres et les gestes pour écrire les chiffres.
 *  @typedef {PoseAtelier & { operation: string, premier: NombrePose, second: NombrePose,
 *    put: (colonne: number, rangee: number, chiffre: string, gris?: boolean) => void,
 *    ecrire: (nombre: NombrePose, rangee: number, colonneUnites: number) => void }} PoseEnCours */

/** Un nombre écrit en chiffres : sa partie entière et sa partie décimale.
 *  @typedef {{ i: string, decimales: string }} NombrePose */
/** Un chiffre posé dans une case ; gris : un zéro de décalage d'un produit partiel.
 *  @typedef {{ colonne: number, rangee: number, chiffre: string, gris: boolean }} ChiffrePose */
/** Une virgule posée à droite d'une colonne.
 *  @typedef {{ colonne: number, rangee: number }} VirgulePose */
/** Un trait horizontal (barre de fraction, de soustraction) d'une rangée à l'autre.
 *  @typedef {{ rangee: number, debutX: number, finX: number }} TraitPose */

/** Le socle de l'Atelier : constantes, état et ouverture. */
const SOCLE_DE_L_ATELIER = {
  /** Ajoute une partie de l'Atelier (ses fonctions rejoignent l'objet commun). */
  declarerPartie(/** @type {object} */ partie) {
    for (const [cle, membre] of Object.entries(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`Atelier.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = membre;
    }
  },

  /** Les fiches de la banque, chaque thème de AtelierBanque à chaque format (A5 puis A4) : calculées une fois, au
   *  premier emploi (les modules banque-*.js ont alors tous ajouté leurs thèmes).
   *  @returns {import('./atelier-fiches-liste.js').ModeleDeLaBanque[]} */
  banque() {
    Atelier.fichesDeLaBanque ??= AtelierBanque.themes.flatMap(theme =>
      ["a5", "a4"].map(fmt => Atelier.ficheDeLaBanque(theme, fmt))
    );
    return Atelier.fichesDeLaBanque;
  },
  /** @type {?Array<import('./atelier-fiches-liste.js').ModeleDeLaBanque>} les fiches de la banque une fois calculées
   *  (banque) */
  fichesDeLaBanque: null,
  PX: 96 / 25.4,
  G: 4,
  BROUILLON: "atelier:brouillon",

  /** Tous les éléments qui répondent au sélecteur, dans la page ou dans une partie de la page.
   *  @param {string} selecteur @param {ParentNode} [racine] @returns {HTMLElement[]} */
  tousLes: (selecteur, racine = document) => /** @type {HTMLElement[]} */ ([...racine.querySelectorAll(selecteur)]),
  /** Le premier élément de l'écran de l'Atelier qui répond au sélecteur (l'écran est construit avant tout appel).
   *  @param {string} selecteur @returns {HTMLElement} */
  dansAtelier: selecteur => /** @type {HTMLElement} */ ($(selecteur, /** @type {ParentNode} */ ($("#vueAtelier")))),

  FORMATS: /** @type {Record<string, FormatDeFeuille>} */ ({
    a5: { nom: "A5", w: 148, h: 210 },
    a4: { nom: "A4", w: 210, h: 297 },
  }),

  COUL: [
    COULEURS_ATELIER.encreNoire,
    COULEURS_ATELIER.encreBleue,
    COULEURS_ATELIER.encreRouge,
    COULEURS_ATELIER.encreVerte,
    COULEURS_ATELIER.encreOrange,
    COULEURS_ATELIER.encreViolette,
  ],
  GRIS: COULEURS_ATELIER.encreGrise,

  /* petites icônes de consigne (dessin au trait, propre aux fiches : imprimées en noir) */
  ICO: /** @type {Record<string, string>} */ ({
    ecris: '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
    entoure: '<ellipse cx="12" cy="12" rx="9" ry="6"/><path d="M9 12h6"/>',
    relie: '<circle cx="5" cy="7" r="2"/><circle cx="19" cy="17" r="2"/><path d="M7 8l10 8"/>',
    colorie: '<path d="M6 15l8-10 4 3-8 10z"/><path d="M6 15l-1 5 5-2"/>',
    decoupe: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 16L18 4M16 16L6 4"/>',
    colle: '<path d="M9 9h6v11H9z"/><path d="M10.5 9V5h3v4M9 13h6"/>',
    lis: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    ecoute: '<path d="M8 10a4 4 0 0 1 8 0c0 3-3 3-3 6a2.5 2.5 0 0 1-4.5 1.5"/><path d="M10.5 10a1.5 1.5 0 0 1 3 0"/>',
    compte: '<path d="M5 5v6M3.5 6.5L5 5M10 5h3l-3 6h3M17 5h3l-1.5 2.5a2 2 0 1 1-2 2.5"/><path d="M4 16h16M4 20h16"/>',
    regle: '<path d="M3 15L15 3l6 6L9 21z"/><path d="M7 13l1.5 1.5M10 10l1.5 1.5M13 7l1.5 1.5"/>',
    cherche: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
    dis: '<path d="M4 5h16v11H10l-4 4v-4H4z"/>',
    coche: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    etoile: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.900-.900z"/>',
    fleche: '<path d="M4 12h15M14 7l5 5-5 5"/>',
    sourire: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4 4 0 0 0 7 0M9 9.5v.5M15 9.5v.5"/>',
  }),

  ICONOM: /** @type {Record<string, string>} */ ({
    ecris: "Écris",
    entoure: "Entoure",
    relie: "Relie",
    colorie: "Colorie",
    decoupe: "Découpe",
    colle: "Colle",
    lis: "Lis",
    ecoute: "Écoute",
    compte: "Compte",
    regle: "Mesure, trace",
    cherche: "Cherche",
    dis: "Dis",
    coche: "Case",
    etoile: "Étoile",
    fleche: "Flèche",
    sourire: "Sourire",
  }),

  /** @returns {string} */
  ico: (/** @type {string} */ k, /** @type {string} */ couleurTrait = COULEURS_ATELIER.noir) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="${couleurTrait}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${Atelier.ICO[k] || Atelier.ICO.ecris}</svg>`,

  doc: /** @type {import("./atelier.js").FicheAtelier} */ ({
    id: null,
    nom: "Nouvelle fiche",
    format: "a5",
    grille: true,
    pages: [{ elements: [] }],
  }),
  pageCourante: 0,
  elementChoisi: /** @type {?string} */ (null),
  zoom: 0,
  ratioX: 0.485,
  compteur: 1,
  enr: "",
  monte: false,
  tGarde: 0,
  ouImage: /** @type {?PointXY} */ (null),

  /* texte en cours d'écriture {id, debut, fin : sélection} ; case touchée d'un tableau ou d'une opération {id, rangee, colonne} */
  edition: /** @type {?{ id: string, debut: number, fin: number }} */ (null),
  caseAct: /** @type {?import("./atelier-gestes.js").CaseTouchee} */ (null),

  /** @returns {FormatDeFeuille} */
  F: () => Atelier.FORMATS[Atelier.doc.format],
  /** @returns {PageAtelier} */
  P: () => Atelier.doc.pages[Atelier.pageCourante],
  /** @returns {ElementAtelier | undefined} */
  element: (/** @type {string | null | undefined} */ id) => Atelier.P().elements.find(element => element.id === id),

  /** Extrait les nombres d'un texte. @returns {number[]} */
  nombres: (/** @type {string} */ texte) =>
    String(texte || "")
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map(Number),
  /** @returns {string} */
  nombreEcrit: (/** @type {number} */ valeur) =>
    Math.abs(valeur) >= 1000 || !Number.isInteger(valeur)
      ? valeur.toLocaleString("fr-FR", { maximumFractionDigits: 3 })
      : String(valeur),

  /* fiches enregistrées, contrôlées à la lecture (Atelier.fichesPropres, atelier-fiches.js : un fichier modifié à la main ne doit rien glisser dans la page) */
  /** @returns {FicheAtelier[]} */
  fiches: () => Atelier.fichesPropres(Store.get("atelier").fiches),

  /* ---------- le socle : des carreaux de 8 mm centrés dans la page, calage au demi-carreau ---------- */
  /** @type {(fmt?: string) => import('./atelier-fiches-banque.js').SocleDePage} le format demandé, sinon celui de la
   *  fiche (pas de valeur par défaut : TypeScript ne saurait pas typer l'Atelier, qui la lirait en se typant) */
  socle: fmt => {
    const format = Atelier.FORMATS[fmt ?? Atelier.doc.format],
      colonnes = Math.floor((format.w - 16) / 8),
      rangees = Math.floor((format.h - 16) / 8);
    return { x: (format.w - colonnes * 8) / 2, y: (format.h - rangees * 8) / 2, W: colonnes * 8, H: rangees * 8 };
  },

  /** @returns {number} */
  cran: (/** @type {number} */ valeur, /** @type {number} */ origine) =>
    Atelier.doc.grille ? origine + Math.round((valeur - origine) / Atelier.G) * Atelier.G : Math.round(valeur),
  /** @returns {number} */
  cranT: (/** @type {number} */ valeur) =>
    Atelier.doc.grille ? Math.round(valeur / Atelier.G) * Atelier.G : Math.round(valeur),

  /* ---------- dessins (unités : millimètres, taille réelle) ---------- */
  /** @returns {string} */
  svgmm: (/** @type {{ w: number, h: number }} */ e, /** @type {string} */ corps) =>
    `<svg viewBox="0 0 ${e.w} ${e.h}" xmlns="http://www.w3.org/2000/svg">${corps}</svg>`,

  /** Interligne d'un texte : simple pour lire, plus large pour écrire sur les pointillés.
   *  @type {Array<[number, string]>} */
  INTERLIGNES: [
    [1.25, "simple"],
    [1.6, "1,5"],
    [2, "double"],
    [2.5, "très large"],
  ],

  STYLES: /** @type {Record<string, string>} */ ({ plein: "modèle", clair: "très claire", pointille: "pointillés" }),
  /** @returns {number} */
  nombreDeLignes: (/** @type {ElementAtelier} */ e) => Math.max(1, Math.round(e.h / (4 * e.pas))),

  /** @returns {number} */
  bornes: (/** @type {number} */ valeur, /** @type {number} */ minimum, /** @type {number} */ maximum) =>
    Math.max(minimum, Math.min(maximum, valeur)),

  /* ---------- ouverture ---------- */
  pret: /** @type {?Promise<void>} */ (null),

  /* première ouverture : la hauteur d'x de la cursive (le corps des lettres fait juste un interligne), puis le brouillon gardé */
  /** @returns {Promise<void>} */
  preparer() {
    return (Atelier.pret ||= (async () => {
      try {
        await Promise.all([
          document.fonts.load('40px "Marelle"'),
          document.fonts.load('16px "Glacis Lecture"'),
          document.fonts.load('700 16px "Glacis Lecture"'),
        ]);
        const contexte = /** @type {CanvasRenderingContext2D} */ (document.createElement("canvas").getContext("2d"));
        contexte.font = '200px "Marelle"';
        const mesure = contexte.measureText("x").actualBoundingBoxAscent;
        if (mesure > 20) Atelier.ratioX = mesure / 200;
      } catch (e) {
        JournalErreurs.rattrapee(e, "atelier : mesure de la cursive");
      }
      const brouillonLu = await Promise.race([
        DossierRetenu.get(Atelier.BROUILLON),
        new Promise(resoudre => setTimeout(resoudre, 1500)),
      ]);
      // un brouillon écrit avec les anciens noms courts est relu avec les nouveaux (coeur/conversion-noms.js)
      const brouillon = ConversionNoms.convertir("navigateur:atelier-brouillon", brouillonLu).valeur;
      if (brouillon?.doc?.pages?.length) {
        Atelier.charger(brouillon.doc);
        Atelier.pageCourante = Math.min(brouillon.pageCourante || 0, Atelier.doc.pages.length - 1);
        if (typeof brouillon.signatureEnregistree === "string") Atelier.enr = brouillon.signatureEnregistree;
        Atelier.dessiner();
      } else {
        const x =
          Atelier.banque().find(
            (/** @type {import("./atelier-fiches-liste.js").ModeleDeLaBanque} */ modele) =>
              modele.id === Atelier.DEPART && modele.fmt === "a5"
          ) || Atelier.banque()[0];
        Atelier.charger({
          id: null,
          nom: x.titre,
          format: "a5",
          grille: true,
          niveau: x.niveau,
          domaine: x.domaine,
          sous: x.sous,
          note: x.note,
          pages: x.fabriquer(),
        });
      }
    })());
  },

  ouvrir() {
    if (EnLigne.reservee("atelier")) return; // version en ligne : les fiches vivent dans le dossier de la classe
    afficherVue("atelier");
  },
  /** @returns {Promise<void>} */
  rendre() {
    Atelier.monter();
    return Atelier.preparer().then(() => Atelier.dessiner());
  },
  /* L'état de l'Atelier en un coup d'œil (fiche, page, élément choisi, enregistrée ou non), pour les scénarios. */
  /** @returns {EtatDeLAtelier} */
  etat() {
    return {
      doc: Atelier.doc,
      pageCourante: Atelier.pageCourante,
      elementChoisi: Atelier.elementChoisi,
      enr: !Atelier.sale(),
      ratioX: Atelier.ratioX,
    };
  },
  choisir(/** @type {string} */ id) {
    Atelier.elementChoisi = id;
    Atelier.dessiner();
  },
};

/** Tout l'Atelier, tel que ses parties et les autres modules le voient : le socle écrit ici, puis chaque partie que
 *  declarerPartie lui ajoute au chargement.
 *  @typedef {typeof SOCLE_DE_L_ATELIER
 *    & import("./atelier-aide.js").MembresDeLAide
 *    & import("./atelier-word.js").MembresDeLaSortieWord
 *    & import("./atelier-gestes-images.js").MembresDesImages
 *    & import("./atelier-historique.js").MembresDeLHistorique
 *    & import("./atelier-dessins-figures.js").MembresDesDessinsDeFigures
 *    & import("./atelier-impression.js").MembresDeLImpression
 *    & import("./atelier-fiches-liste.js").MembresDeLaListeDesFiches
 *    & import("./atelier-ecran.js").MembresDeLEcran
 *    & import("./atelier-geometrie-operations.js").MembresDeLaGeometrieDesOperations
 *    & import("./atelier-dessins.js").MembresDesDessins
 *    & import("./atelier-mise-en-forme.js").MembresDeLaMiseEnForme
 *    & import("./atelier-geometrie.js").MembresDeLaGeometrie
 *    & import("./atelier-fiches-fenetre.js").MembresDeLaFenetreDesFiches
 *    & import("./atelier-dessins-nombres.js").MembresDesDessinsDeNombres
 *    & import("./atelier-fiches-banque.js").MembresDesFichesDeLaBanque
 *    & import("./atelier-fiches.js").MembresDesFiches
 *    & import("./atelier-ruban.js").MembresDuRuban
 *    & import("./atelier-gestes-ecriture.js").MembresDeLEcriture
 *    & import("./atelier-reglages.js").MembresDesReglages
 *    & import("./atelier-gestes.js").MembresDesGestes
 *    & import("./atelier-geometrie-mesures.js").MembresDesMesures} AtelierEntier */

/** L'Atelier de fiches : le document en cours (pages d'éléments posés en millimètres), son état (page, élément choisi,
 *  zoom) et toutes les opérations qui le composent, le dessinent, l'enregistrent et l'impriment.
 *  Les parties d'Atelier s'ajoutent par `declarerPartie` (une clé déjà présente est refusée). */
const Atelier = /** @type {AtelierEntier} */ (SOCLE_DE_L_ATELIER);

declarerVue("atelier", { rendre: () => Atelier.rendre() });

Lanceur.declarerFonction({
  cle: "f:atelier",
  act: "atelier",
  nom: "Atelier",
  icone: "atelier",
  desc: "Composer des fiches d'exercices à taille réelle, les imprimer ou les enregistrer en PDF",
  ouvrir: () => Atelier.ouvrir(),
  rang: 2,
  vueId: "atelier",
});

export { Atelier };
