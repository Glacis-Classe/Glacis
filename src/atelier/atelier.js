/* Atelier : composer des fiches d'exercices à taille réelle (A5, A4), les enregistrer, les imprimer ou en faire un PDF.
   Couche : fonctions (atelier/). Emploie coeur/ (temps, stockage, vues, lanceur, journal-erreurs). L'objet Atelier est
     écrit en sept fichiers (declarerPartie : une partie ajoute des membres, elle n'en remplace aucun) : ce fichier (le
     socle : constantes, état, calage sur la grille, ouverture et reprise du brouillon), atelier-geometrie.js (types
     d'éléments, opération posée, mesures), atelier-dessins.js (le dessin de chaque élément), atelier-ecran.js (écran,
     pages, ruban), atelier-reglages.js (réglages de l'élément choisi), atelier-gestes.js (toucher, glisser, écrire,
     images) et atelier-fiches.js (fiches enregistrées, banque, impression). Les fiches de la banque sont dans banque*.js,
     le texte mis en forme dans texte-riche.js, les dessins dans imagier*.js.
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
import { AtelierBanque } from "./banque.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { $ } from "../coeur/page.js";
import { DossierRetenu, Store } from "../coeur/stockage.js";
import { afficherVue, declarerVue } from "../coeur/vues.js";

/** L'Atelier de fiches : le document en cours (pages d'éléments posés en millimètres), son état (page, élément choisi,
 *  zoom) et toutes les opérations qui le composent, le dessinent, l'enregistrent et l'impriment.
 *  Les parties d'Atelier s'ajoutent par `declarerPartie` (une clé déjà présente est refusée). */
const Atelier = {
  /** Ajoute une partie de l'Atelier (ses fonctions rejoignent l'objet commun). */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Atelier.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },

  /** Les fiches de la banque, chaque thème de AtelierBanque à chaque format (A5 puis A4) : calculées une fois, au
   *  premier emploi (les modules banque-*.js ont alors tous ajouté leurs thèmes). */
  banque() {
    Atelier.fichesDeLaBanque ??= AtelierBanque.themes.flatMap(theme =>
      ["a5", "a4"].map(fmt => Atelier.ficheDeLaBanque(theme, fmt))
    );
    return Atelier.fichesDeLaBanque;
  },
  /** @type {?Array<object>} les fiches de la banque une fois calculées (banque) */
  fichesDeLaBanque: null,
  PX: 96 / 25.4,
  G: 4,
  BROUILLON: "atelier:brouillon",

  tousLes: (selecteur, racine = document) => [...racine.querySelectorAll(selecteur)],
  dansAtelier: selecteur => $(selecteur, $("#vAtelier")),

  FORMATS: { a5: { nom: "A5", w: 148, h: 210 }, a4: { nom: "A4", w: 210, h: 297 } },

  COUL: ["#111111", "#2f4fa8", "#d23b3b", "#2a8f51", "#e07a26", "#7048c2"],
  GRIS: "#596575",

  /* petites icônes de consigne (dessin au trait, propre aux fiches : imprimées en noir) */
  ICO: {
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
  },

  ICONOM: {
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
  },

  ico: (k, couleurTrait = "#111") =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="${couleurTrait}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${Atelier.ICO[k] || Atelier.ICO.ecris}</svg>`,

  doc: { id: null, nom: "Nouvelle fiche", format: "a5", grille: true, pages: [{ elements: [] }] },
  cur: 0,
  elementChoisi: null,
  zoom: 0,
  ratioX: 0.485,
  compteur: 1,
  enr: "",
  monte: false,
  tGarde: 0,
  ouImage: null,

  /* texte en cours d'écriture {id, debut, fin : sélection} ; case touchée d'un tableau ou d'une opération {id, rangee, colonne} */
  edition: null,
  caseAct: null,

  F: () => Atelier.FORMATS[Atelier.doc.format],
  P: () => Atelier.doc.pages[Atelier.cur],
  elt: id => Atelier.P().elements.find(element => element.id === id),

  /** Extrait les nombres d'un texte. */
  nombres: texte =>
    String(texte || "")
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map(Number),
  nombreEcrit: valeur =>
    Math.abs(valeur) >= 1000 || !Number.isInteger(valeur)
      ? valeur.toLocaleString("fr-FR", { maximumFractionDigits: 3 })
      : String(valeur),

  /* fiches enregistrées, contrôlées à la lecture (Atelier.fichesPropres, atelier-fiches.js : audit de sécurité, lot E) */
  fiches: () => Atelier.fichesPropres(Store.get("atelier").fiches),

  /* ---------- le socle : des carreaux de 8 mm centrés dans la page, calage au demi-carreau ---------- */
  socle: (fmt = Atelier.doc.format) => {
    const format = Atelier.FORMATS[fmt],
      colonnes = Math.floor((format.w - 16) / 8),
      rangees = Math.floor((format.h - 16) / 8);
    return { x: (format.w - colonnes * 8) / 2, y: (format.h - rangees * 8) / 2, W: colonnes * 8, H: rangees * 8 };
  },

  cran: (valeur, origine) =>
    Atelier.doc.grille ? origine + Math.round((valeur - origine) / Atelier.G) * Atelier.G : Math.round(valeur),
  cranT: valeur => (Atelier.doc.grille ? Math.round(valeur / Atelier.G) * Atelier.G : Math.round(valeur)),

  /* ---------- dessins (unités : millimètres, taille réelle) ---------- */
  svgmm: (e, corps) => `<svg viewBox="0 0 ${e.w} ${e.h}" xmlns="http://www.w3.org/2000/svg">${corps}</svg>`,

  /* interligne d'un texte : simple pour lire, plus large pour écrire sur les pointillés */
  INTERLIGNES: [
    [1.25, "simple"],
    [1.6, "1,5"],
    [2, "double"],
    [2.5, "très large"],
  ],

  STYLES: { plein: "modèle", clair: "très claire", pointille: "pointillés" },
  nbLignes: e => Math.max(1, Math.round(e.h / (4 * e.pas))),

  bornes: (valeur, minimum, maximum) => Math.max(minimum, Math.min(maximum, valeur)),

  /* ---------- ouverture ---------- */
  pret: null,

  /* première ouverture : la hauteur d'x de la cursive (le corps des lettres fait juste un interligne), puis le brouillon gardé */
  preparer() {
    return (Atelier.pret ||= (async () => {
      try {
        await Promise.all([
          document.fonts.load('40px "Marelle"'),
          document.fonts.load('16px "Glacis Lecture"'),
          document.fonts.load('700 16px "Glacis Lecture"'),
        ]);
        const contexte = document.createElement("canvas").getContext("2d");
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
        Atelier.cur = Math.min(brouillon.pageCourante || 0, Atelier.doc.pages.length - 1);
        if (typeof brouillon.signatureEnregistree === "string") Atelier.enr = brouillon.signatureEnregistree;
        Atelier.dessiner();
      } else {
        const x =
          Atelier.banque().find(modele => modele.id === Atelier.DEPART && modele.fmt === "a5") || Atelier.banque()[0];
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
  rendre() {
    Atelier.monter();
    return Atelier.preparer().then(() => Atelier.dessiner());
  },
  /* L'état de l'Atelier en un coup d'œil (fiche, page, élément choisi, enregistrée ou non), pour les scénarios. */
  etat() {
    return {
      doc: Atelier.doc,
      cur: Atelier.cur,
      elementChoisi: Atelier.elementChoisi,
      enr: !Atelier.sale(),
      ratioX: Atelier.ratioX,
    };
  },
  choisir(id) {
    Atelier.elementChoisi = id;
    Atelier.dessiner();
  },
  element: id => Atelier.elt(id),
};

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
