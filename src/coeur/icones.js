/* ---------- Pictogrammes : UNE seule bibliothèque pour tout le logiciel ----------
   Famille du 4 novembre 2026 (dossier de design) : grille 24 × 24, trait seul (currentColor, 1,8),
   extrémités arrondies ; mêmes tracés dans les onglets, les outils et les fenêtres.
   Une surface de classe « lavis » reste vide dans un bouton ; la barre du haut, la capsule du mode TBI et les tuiles du
   dock la teintent d'un voile de la couleur du trait (styles/base.css).
   Ne pas redéfinir une icône dans un autre module (ICONES.x = … ou Object.assign(ICONES, …)) : l'ajouter ici.
   Un seul dessin par sens ; les noms d'avant restent des alias (ANCIENS_NOMS), pour les données enregistrées.
   Couche : socle (coeur/). Emploie page.js (html`…`) ; employé par presque tous les écrans (svg, ICONES).
   Données : aucune.
   Accroches : aucune. */
import { html } from "./page.js";

/** Les pictogrammes de Glacis : nom → tracé SVG (24 × 24) ; d'autres s'ajoutent par declarerIcones.
 *  @type {Record<string, string>} */
const ICONES = {
  flecheTrace: '<path d="M3 17C9 17 9 7 19 7M14 3l5 4-4 5"/>',
  deplacer: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  equerre: '<path d="M4 3v18h16ZM8 12v5h6Z"/>',
  compas: '<circle cx="12" cy="6" r="2"/><path d="M12 2v2M11 8 5 21M13 8l6 13M7 16h10"/>',

  /* assistant : une ampoule et une étincelle (le robot, trop voyant au bord de l'écran, a été remplacé le 14 novembre 2026) */
  assistant:
    '<path d="M11 3.5a5.5 5.5 0 0 0-3.2 10c.6.5.9 1.1.9 1.9v.6h4.6v-.6c0-.8.3-1.4.9-1.9A5.5 5.5 0 0 0 11 3.5zM8.7 18.6h4.6M9.5 21h3"/><path d="M19 2.5v4M17 4.5h4"/>',
  geometrie: '<path d="M3 20 12 4l9 16zM7 20v-4h4M13 8l3 5"/><circle cx="16" cy="7" r="4"/>',
  detacher: '<rect x="3" y="8" width="13" height="13" rx="2.5"/><path d="M9 4h9a3 3 0 0 1 3 3v9"/>', // fenêtre détachée, au-dessus des autres

  /* ----- Les quatre niveaux d'un résultat : une forme par niveau, qui se reconnait en noir et blanc ----- */
  niveauNonAtteint: '<circle cx="12" cy="12" r="8.5"/>',
  niveauPartiel: '<circle cx="12" cy="12" r="8.5"/><path fill="currentColor" d="M12 3.5a8.5 8.5 0 0 0 0 17z"/>',
  niveauAtteint: '<circle cx="12" cy="12" r="8.5" fill="currentColor"/>',
  niveauDepasse:
    '<path fill="currentColor" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/>',

  /* ----- Navigation et accès rapides ----- */
  applis:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2.2"/>' +
    '<rect x="3.5" y="13.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2.2"/>',
  magasin:
    '<path d="M5.2 8.5h13.6l-1.1 11a1.8 1.8 0 0 1-1.8 1.6H8.1a1.8 1.8 0 0 1-1.8-1.6z"/><path d="M9 11V7.2a3 3 0 0 1 6 0V11"/>',
  maison: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  rituel: '<path d="M12 2.5l2.3 4.8 5.2.7-3.8 3.7.9 5.2L12 14.4l-4.6 2.5.9-5.2L4.5 8l5.2-.7z"/><path d="M5 21h14"/>',
  tableau:
    '<rect x="3" y="3.5" width="18" height="12.5" rx="1.5"/><path d="M12 16v3.5M8 21l4-1.5 4 1.5M7 8h6M7 11h9"/>',
  outils:
    '<path d="M14.7 6.3a4 4 0 0 0-5.4 5l-6 6a1.6 1.6 0 0 0 2.3 2.3l6-6a4 4 0 0 0 5-5.4l-2.4 2.4-2.2-.4-.4-2.2z"/><path d="M15 15l4.5 4.5M13.5 16.5l3-3"/>',
  eleves:
    '<circle cx="12" cy="7" r="3"/><path d="M6.5 20v-1.5a5.5 5.5 0 0 1 11 0V20"/><circle cx="5" cy="10" r="2.2"/>' +
    '<path d="M1.5 19v-1a3.6 3.6 0 0 1 5-3.3"/><circle cx="19" cy="10" r="2.2"/><path d="M22.5 19v-1a3.6 3.6 0 0 0-5-3.3"/>',
  cahierJ:
    '<path d="M6 3.5h11.5a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 6 3.5z"/><path d="M8.5 3.5v17"/><path d="M11.5 8.5h4.5M11.5 12h4.5"/>',
  resultats:
    '<path d="M4 20.5h16.5"/><rect x="5" y="11" width="3.4" height="7" rx=".8"/><rect x="10.3" y="6" width="3.4" height="12" rx=".8"/><rect x="15.6" y="13.5" width="3.4" height="4.5" rx=".8"/>',
  reglages:
    '<path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M20 18h0"/><circle cx="16" cy="6" r="2.4"/><circle cx="10" cy="12" r="2.4"/><circle cx="17.5" cy="18" r="2.4"/>',
  pleinEcran: '<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>',
  reduireEcran: '<path d="M8 3v5H3M21 8h-5V3M16 21v-5h5M3 16h5v5"/>',
  alerte: '<path d="M12 3 2 21h20zM12 8v6M12 17h.01"/>',
  repas:
    '<path d="M4.5 3v4.5a2.8 2.8 0 0 0 5.6 0V3M7.3 3v18"/><path class="lavis" d="M17.5 21v-7h-2.8c0-5 .8-9 2.8-11z"/>',
  dossier:
    '<path class="lavis" d="M3 7a2 2 0 0 1 2-2h4l2.2 2.5H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 11h18"/>',
  globe:
    '<circle class="lavis" cx="12" cy="12" r="9"/>' +
    '<path d="M3 12h18M12 3c4.3 4.6 4.3 13.4 0 18M12 3c-4.3 4.6-4.3 13.4 0 18"/>',
  calendrier: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  cloche:
    '<path class="lavis" d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M12 5V3M10 21a2.2 2.2 0 0 0 4 0"/>',
  /* les présents (barre du haut) : deux élèves côte à côte, lisibles en petit ; « eleves » en montre trois */
  presents:
    '<path class="lavis" d="M2.8 20c0-3.7 2.6-6.3 6.2-6.3s6.2 2.6 6.2 6.3z"/><circle class="lavis" cx="9" cy="7.8" r="3.5"/>' +
    '<path d="M15.6 4.7a3.3 3.3 0 0 1 0 6.3M17.8 14.3c2.2.8 3.5 2.9 3.5 5.7"/>',
  notes: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 7.5h8M8 11.5h8M8 15.5h5"/>',
  postit: '<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6M8 9h8M8 13h4"/>',
  /* ----- Onglets Tableaux et Rituels ----- */
  ardoise:
    '<rect x="2.8" y="3.8" width="18.4" height="16.4" rx="3"/>' +
    '<rect x="6.3" y="7.3" width="11.4" height="9.4" rx="1"/><path d="M9.2 10.6h5.6M9.2 13.5h3"/>',
  lignages: '<path d="M4 4v16M7 6h14M7 10h14M7 14h14M7 18h14"/>',
  grille:
    '<rect x="3" y="3.5" width="18" height="7" rx="2"/><rect x="3" y="13.5" width="7.5" height="7" rx="2"/>' +
    '<rect x="13.5" y="13.5" width="7.5" height="7" rx="2"/>',
  operations: '<path d="M3 7h7M6.5 3.5v7M15 4l6 6M21 4l-6 6M3 17h7M15 15h6M15 19h6"/>',
  livre:
    '<path d="M2.5 5.5c3-1.6 6.3-1.6 9.5.8v13.5c-3.2-2.3-6.5-2.3-9.5-.8z"/><path d="M21.5 5.5c-3-1.6-6.3-1.6-9.5.8v13.5c3.2-2.3 6.5-2.3 9.5-.8z"/>',
  /* la dame des échecs (onglet du tableau d'échecs) : couronne à cinq pointes perlées, corps évasé, socle */
  dame: '<path d="M6 17 4 7.5l4.5 4L12 5l3.5 6.5 4.5-4L18 17z"/><path d="M6 20.5h12"/>',
  echecs: '<path d="M8 17.5c0-4 3.5-5 4-8l-4 2.2-2.5-1.7L10 5V3l2.5 1.5c4 .5 5.5 4.5 4.5 13z"/><path d="M6 21h13"/>',
  flashMaths: '<path d="M9 3h6M9 21h6M7 7l-2-2M17 7l2-2M9 10h6l-2 4h-2zM10 17h4"/>',
  explorerNombre: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8.5 4v16M4 9h16M12 13h5M12 16.5h3"/>',
  lectureFlash: '<path d="M3 5h7v14H3zM14 5h7v14h-7M17 7l-3 5h4l-3 5"/>',
  motPhrase: '<path d="M3 5h18M3 10h12M3 15h10M16 20l1-4 4-4 2 2-4 4z"/>',
  loupe: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  fleur:
    '<circle cx="12" cy="10" r="2"/><path d="M10 7C5 1 1 9 7 11C1 16 9 20 12 14C15 20 23 16 17 11C23 9 19 1 14 7M12 15v7M12 20l5-3"/>',
  chrono: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.6M10 2.5h4M12 2.5V6M18.2 7.3l1.6-1.6"/>',
  semaine: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7.5 3v4M16.5 3v4M3 10h18M9 10v11M15 10v11"/>',
  /* ----- Dock, apprentissage et dessin ----- */
  /* le stylo : un feutre de tableau à pointe ronde et le trait qu'il laisse */
  stylo:
    '<g transform="rotate(45 12 12)"><rect class="lavis" x="8.7" y="-1.2" width="6.6" height="10.6" rx="1.8"/>' +
    '<path d="M9.3 9.4c0 2.7.9 3.9 1.3 5.4h2.8c.4-1.5 1.3-2.7 1.3-5.4"/>' +
    '<path d="M10.7 14.8h2.6l-.6 2.8a.75.75 0 0 1-1.4 0z" fill="currentColor"/></g>' +
    '<path d="M11.5 20.8c1.5-1.8 2.9-1.8 4 0s2.7 1.7 5-.6"/>',
  figures:
    '<rect x="3" y="3" width="8" height="8" rx="1"/><circle cx="17" cy="7" r="4"/><path d="M4 21l6-8 6 8zM18 16h4M20 14v4"/>',
  crayon: '<path d="M4 20l1.2-4.8L16 4.4l3.6 3.6L8.8 18.8z"/><path d="M13.8 6.6l3.6 3.6"/>',
  /* ----- Préparer, élèves et suivi ----- */
  graphisme: '<path d="M2.5 15c1.6-6 3.4-6 5 0s3.4 6 5 0 3.4-6 5 0 2.2 2.5 4 2.5"/>',
  conjug: '<path d="M4 5h16M4 10h10M4 15h12M4 20h7"/><path d="M17.5 13.5l3 3-3 3"/>',
  jauge:
    '<rect x="3" y="6" width="18" height="12" rx="2.5"/><rect x="6.5" y="9.5" width="4.5" height="5" rx="1"/>' +
    '<path d="M14 9.5v5M17.5 9.5v5"/>',
  planClasse:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="6" y="6.5" width="5" height="3.2" rx=".6"/>' +
    '<rect x="13" y="6.5" width="5" height="3.2" rx=".6"/><rect x="6" y="13" width="5" height="3.2" rx=".6"/>' +
    '<rect x="13" y="13" width="5" height="3.2" rx=".6"/>',
  ecole: '<path d="M3 10l9-7 9 7v11H3zM9 21v-6h6v6M6 11h2M16 11h2"/>',
  de:
    '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/>' +
    '<circle cx="16" cy="8" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>' +
    '<circle cx="8" cy="16" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/>',
  groupe:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.3c3 0 5.5 2 5.5 5.7"/>',
  distrib:
    '<rect x="4" y="3" width="11" height="14" rx="1.2"/><path d="M8 21h11a1 1 0 0 0 1-1V7"/><path d="M7 7.5h5M7 10.5h5"/>',
  panier:
    '<path d="M4 9h16l-1.6 10.2a1.5 1.5 0 0 1-1.5 1.3H7.1a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M8.5 9l3.5-5 3.5 5"/>',
  rang: '<circle cx="6" cy="6" r="2.3"/><circle cx="12" cy="6" r="2.3"/><circle cx="18" cy="6" r="2.3"/><path d="M3 14h18M17 11l4 3-4 3"/>',
  lettre: '<rect x="3" y="5.5" width="18" height="13" rx="1.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  liste: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01"/>',
  historique: '<path d="M4 8a9 9 0 1 1-1 8M3 3v6h6M12 7v5l4 2"/>',
  archives:
    '<rect x="3" y="3.5" width="18" height="5" rx="1.6"/>' +
    '<path d="M5 8.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18V8.5M9.5 12.5h5"/>',
  /* ----- Outils et matières ----- */
  minuteur: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="12" cy="12" r="6"/><path d="M12 6v6l4 3"/>',
  droite: '<path d="M2 14h20"/><path d="M4.5 10.5v7M9.5 12v4M14.5 12v4M19.5 10.5v7"/>',
  monnaie:
    '<circle cx="9" cy="12" r="6.5"/><circle cx="9" cy="12" r="3.3"/><path d="M15.5 6.4a6.5 6.5 0 0 1 0 11.2M18.6 7.6a6.6 6.6 0 0 1 0 8.8"/>',
  thermo:
    '<path d="M10 14.2V5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z"/><path d="M12 8.5v8"/><circle cx="12" cy="17.4" r="1.5" fill="currentColor"/>',
  conv: '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M2.5 10h19M7.2 6v12M11.9 6v12M16.6 6v12"/>',
  numer: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M8.8 5v14M15.2 5v14M2.5 9.5h19"/>',
  tabNombres: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  /* outils « vivants » (17 novembre 2026) : pion de la droite graduée, puzzle et fenêtre en croix du tableau des nombres
     (l'étiquette est plus bas : un premier dessin en double, jamais affiché, a été retiré le 24 novembre 2026) */
  pionDroite:
    '<path d="M12 3.5a4.6 4.6 0 0 1 4.6 4.6c0 3.2-4.6 7.4-4.6 7.4s-4.6-4.2-4.6-7.4A4.6 4.6 0 0 1 12 3.5z"/>' +
    '<circle cx="12" cy="8.1" r="1.5" fill="currentColor"/><path d="M3 20h18M7.5 18v4M12 18v4M16.5 18v4"/>',
  puzzle: '<path d="M4 4h6a2 2 0 1 1 4 0h6v6a2 2 0 1 0 0 4v6h-6a2 2 0 1 0-4 0H4v-6a2 2 0 1 1 0-4z"/>',
  croix: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  balance:
    '<path d="M12 4v15M7 20h10M4 7h16"/><path d="M4 7l-2.5 6h5zM20 7l-2.5 6h5z"/><path d="M1.5 13a2.5 2.5 0 0 0 5 0M17.5 13a2.5 2.5 0 0 0 5 0"/>',
  /* réglettes Cuisenaire (outils/reglettes.js, 17 novembre 2026) : l'outil, l'escalier, comparer (deux trains et leur écart) */
  reglettes:
    '<rect x="2.5" y="15.5" width="19" height="4.5" rx="1.2"/><rect x="2.5" y="9.75" width="12.5" height="4.5" rx="1.2"/><rect x="2.5" y="4" width="6" height="4.5" rx="1.2"/>',
  escalier: '<path d="M3 20.5h18.5V4h-4v4h-4v4h-4v4H3z"/>',
  comparer:
    '<path d="M3.5 3.5v17"/><rect x="3.5" y="5.5" width="17" height="5" rx="1.2"/><rect x="3.5" y="13.5" width="9" height="5" rx="1.2"/><path d="M15 16h1.5M19 16h1.5"/>',
  multi:
    '<rect x="3" y="3" width="18" height="18" rx="2.5"/>' +
    '<path d="M3 11h18M11 3v18M5.7 5.7l2.6 2.6M8.3 5.7 5.7 8.3M16 16h.01"/>',
  /* modes de la Table de multiplication (outils/multiplication-baton.js et multiplication-tablette.js) : le bâton des nombres
     (une règle partagée en parts égales), la tablette (un rectangle quadrillé), le quart de tour (une flèche courbe autour
     d'un rectangle) et compter par rangées (trois rangées et une flèche qui descend) */
  baton: '<rect x="2.5" y="9" width="19" height="6" rx="1.5"/><path d="M6.3 9v6M10.1 9v6M13.9 9v6M17.7 9v6"/>',
  tablette: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M3.5 12h17M9.2 5.5v13M14.8 5.5v13"/>',
  quartDeTour:
    '<rect x="4" y="9" width="9" height="11" rx="1.5"/><path d="M11 4.5a8 8 0 0 1 8.5 8.5M19.5 13l-2.2-2.4M19.5 13l2.3-2.2"/>',
  rangees: '<path d="M3 6h12M3 12h12M3 18h12"/><path d="M19.5 4v15M17 16.5l2.5 2.5 2.5-2.5"/>',
  piano:
    '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M7.3 4v16M12 4v16M16.7 4v16"/><path d="M5.6 4v8.5h3.4V4M14.4 4v8.5h3.4V4" fill="currentColor"/>',
  soleil:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  ballon: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9.5c4 0 7.5 1 10 4s3.5 5 3.5 6M9 3.5c0 4 3.5 7.5 11.5 7"/>',
  bulle:
    '<path d="M5.5 3.5h7A2.5 2.5 0 0 1 15 6v3.5a2.5 2.5 0 0 1-2.5 2.5H8l-3 3v-3A2.5 2.5 0 0 1 3 9.5V6a2.5 2.5 0 0 1 2.5-2.5z"/>' +
    '<path d="M18 9.5h.5A2.5 2.5 0 0 1 21 12v3.5a2.5 2.5 0 0 1-2 2.45V21l-3-3h-3.5A2.5 2.5 0 0 1 10 15.5"/>',
  note: '<path d="M9 18V5.5l11-2.5v13"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="17.5" cy="16" r="2.6"/>',
  palette:
    '<path d="M12 3a9 9 0 1 0 0 18c1.6 0 2.1-1.1 1.6-2.1-.6-1.2.1-2.4 1.6-2.4H18a3 3 0 0 0 3-3c0-5.8-4-10.5-9-10.5z"/>' +
    '<circle cx="7.5" cy="11.5" r="1.3" fill="currentColor"/><circle cx="10" cy="7.3" r="1.3" fill="currentColor"/>' +
    '<circle cx="15" cy="7.3" r="1.3" fill="currentColor"/>',
  coeur: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  contenance: '<path d="M8 3h8M9 3v5L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3L15 8V3M7 14h10"/>',
  drapeau: '<path d="M5 21V4M5 4h11l-2.5 4 2.5 4H5"/>',
  etoile: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  ampoule: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1.2 1 2.1h5c0-.9.3-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  abc: '<path d="M3 17l3-10 3 10M4 14h4M11 7h3a2.5 2.5 0 0 1 0 5h-3zM11 12h3.5a2.5 2.5 0 0 1 0 5H11zM21.5 8.5A3.5 3.5 0 1 0 21.5 16"/>',
  image:
    '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
  casesCachees:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.2" fill="currentColor"/>' +
    '<rect x="3.5" y="13.5" width="7" height="7" rx="1.2" fill="currentColor"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.2"/>',
  bande: '<rect x="2.5" y="7" width="19" height="10" rx="1.5"/><path d="M8.8 7v10M15.2 7v10"/>',
  regle: '<rect x="2.5" y="8" width="19" height="8" rx="1.2"/><path d="M6 8v3M9.5 8v4.5M13 8v3M16.5 8v4.5"/>',
  etiquette: '<path d="M3 11.5V4.5A1.5 1.5 0 0 1 4.5 3h7l9.5 9.5-8.5 8.5z"/><circle cx="7.6" cy="7.6" r="1.5"/>',
  main:
    '<path d="M8 13.5V6a1.5 1.5 0 0 1 3 0v5M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6M14 10.5V6a1.5 1.5 0 0 1 3 0v6M17 10.5a1.5 1.5 0 0 1 3' +
    ' 0V14a7 7 0 0 1-7 7h-.8a7 7 0 0 1-5.7-2.9l-2.9-4a1.5 1.5 0 0 1 2.4-1.8L8 15"/>',
  carte: '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  cible:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  eclair: '<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z"/>',
  /* ----- Dock, apprentissage et dessin ----- */
  pointeur: '<path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="7"/>',
  cache: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 13h16M9 10h6M10 7l2-2 2 2"/>',
  enregistrer:
    '<path class="lavis" d="M5.5 3.5h10.3l4.7 4.7v10.3a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z"/>' +
    '<path d="M8 3.5v4.7h6.5V3.5M7.5 20.5v-6.3h9v6.3"/>',
  epingle: '<path d="m15 3 6 6-3 1-4 4v4l-4-4-5 7 4-8-3-3h4l4-4z"/>',
  /* le marque-page d'Explorer (applis/applis-marque-pages.js) : un ruban à deux pointes */
  marquePage: '<path d="M7 3.5h10a1 1 0 0 1 1 1V21l-6-4.2L6 21V4.5a1 1 0 0 1 1-1z"/>',
  /* le projecteur (outils/projecteur.js) : une lampe torche et ses trois rayons */
  projecteur:
    '<g transform="rotate(-45 12 12)">' +
    '<path class="lavis" d="M1.5 9.6h8.3L13 7.2v9.6l-3.2-2.4H1.5a1 1 0 0 1-1-1v-2.8a1 1 0 0 1 1-1z"/>' +
    '<path d="M9.8 9.6v4.8M16.6 12h4M16.3 7.7l3.2-1.8M16.3 16.3l3.2 1.8"/></g>',
  /* la Numération : additionner (les éléments de deux nombres vont ensemble), séparer (une bande par nombre), faire un paquet
     (10 éléments entourés), casser un paquet, sélectionner plusieurs éléments */
  additionner:
    '<rect x="9.6" y="6" width="4.8" height="4.8" rx=".9"/><rect x="9.6" y="13.2" width="4.8" height="4.8" rx=".9"/>' +
    '<path d="M1.8 12h5M4.6 9.6 7 12l-2.4 2.4M22.2 12h-5M19.4 9.6 17 12l2.4 2.4"/>',
  separer:
    '<rect x="3" y="4" width="18" height="6.6" rx="1.8"/><rect x="3" y="13.4" width="18" height="6.6" rx="1.8"/>' +
    '<path d="M6.6 7.3h4.6M6.6 16.7h7.6"/>',
  paquet:
    '<circle cx="12" cy="12" r="9" stroke-dasharray="3 2.65"/>' +
    '<path d="M9 9.5h.01M15 9.5h.01M9 14.5h.01M15 14.5h.01" stroke-width="3.4"/>',
  casser:
    '<rect x="3" y="3.5" width="5" height="17" rx="1.6"/><path d="M3 9.2h5M3 14.8h5M11 12h3.5M13 10l2 2-2 2"/>' +
    '<path d="M19.5 5.5h.01M19.5 12h.01M19.5 18.5h.01" stroke-width="3.8"/>',
  pinceau:
    '<path d="M14.5 3.5l6 6-8.2 8.2-6-6z"/><path d="M6.3 11.7 4 14c-1.6 1.6-1 4.4-3 6 3.2 1.4 6.4.4 8-1.2l2.3-2.3"/><path d="M12 9l3 3"/>',
  selection:
    '<path d="M3 6V4.5A1.5 1.5 0 0 1 4.5 3H6M9.5 3h3M16 3h1.5A1.5 1.5 0 0 1 19 4.5V6M3 9.5v3M3 16v1.5A1.5 1.5 0 0 0 4.5 19H6M9.5 19h2"/><path d="M13 11l2.8 9.6 1.9-4 4-1.9Z"/>',
  curseur: '<path d="M5 3v17l5-5 4 7 3-2-4-7 7-1z"/>',
  gomme: '<path d="M14.5 4.5l5 5-9 9H5.5l-2-2a1.5 1.5 0 0 1 0-2.1z"/><path d="M9.5 9.5l5 5M10.5 18.5H20"/>',
  annuler: '<path d="M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12"/>',
  retablir: '<path d="M16 4l5 5-5 5M21 9H10a6 6 0 0 0 0 12"/>',
  surligner: '<path d="M3 21h18M6 16l9-12 5 4-9 12zM6 16l-1 4h6"/>',
  souligner: '<path d="M5 3v9a7 7 0 0 0 14 0V3M3 22h18"/>',
  aide: '<path d="M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01"/><circle cx="12" cy="12" r="10"/>',
  representation:
    '<rect x="3" y="4.5" width="18" height="6" rx="1.8"/><rect x="3" y="14" width="8" height="5.5" rx="1.8"/>' +
    '<rect x="14" y="14" width="7" height="5.5" rx="1.8"/>',
  oeilBarre:
    '<path d="M4 4l16 16"/>' +
    '<path d="M9.6 6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M14.5 18.1a9 9 0 0 1-2.5.4C6 18.500 2.500 12 2.500 12a16 16 0 0 1 3.900-4.400"/>' +
    '<path d="M10 10.200a2.800 2.800 0 0 0 3.800 3.800"/>',
  boiteOutils:
    '<rect x="3" y="8" width="18" height="12" rx="2.5"/>' +
    '<path d="M8.5 8V6.5A2.5 2.5 0 0 1 11 4h2a2.5 2.5 0 0 1 2.5 2.5V8M3 13.5h18M12 12v3"/>',
  oeil: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  /* ----- Commandes communes ----- */
  ajouter: '<path d="M12 4v16M4 12h16"/>',
  moins: '<path d="M4 12h16"/>',
  fermer: '<path d="M6 6l12 12M18 6 6 18"/>',
  reduire: '<path d="M6 12h12"/>',
  /* pastilles de la fenêtre de l'application (coeur/cadre-fenetre.js) : réduire, agrandir, restaurer, fermer */
  fenetreReduire: '<path d="M6.5 12h11"/>',
  fenetreAgrandir: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>',
  fenetreRestaurer:
    '<rect x="5" y="9" width="10" height="10" rx="1.5"/><path d="M9 6.5A1.5 1.5 0 0 1 10.5 5h7A1.5 1.5 0 0 1 19 6.5v7a1.5 1.5 0 0 1-1.5 1.5"/>',
  fenetreFermer: '<path d="M7 7l10 10M17 7 7 17"/>',
  precedent: '<path d="M15 5l-7 7 7 7"/>',
  suivant: '<path d="M9 5l7 7-7 7"/>',
  haut: '<path d="M5 15l7-7 7 7"/>',
  bas: '<path d="M5 9l7 7 7-7"/>',
  hautBas: '<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>',
  gaucheDroite: '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
  deuxZones: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M14.8 4.5v15M17 9h1.8M17 12h1.8"/>', // le volet à côté
  dupliquer:
    '<rect x="8" y="8" width="13" height="13" rx="2.5"/>' +
    '<path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
  corbeille:
    '<path d="M4 7h16M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7M10 11v6M14 11v6"/>',
  importer: '<path d="M4 16v5h16v-5M12 3v12M8 11l4 4 4-4"/>',
  exporter: '<path d="M4 16v5h16v-5M12 15V3M8 7l4-4 4 4"/>',
  imprimer:
    '<path d="M7 8V3.5h10V8"/><path class="lavis" d="M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>' +
    '<path d="M7 14h10v6.5H7z"/>',
  pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v3.5A1.5 1.5 0 0 0 15.5 8H19M8.5 12.5h7M8.5 16.5h4.5"/>',
  word: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v3.5A1.5 1.5 0 0 0 15.5 8H19M8 12.5l1.7 4.5 2.3-4 2.3 4 1.7-4.5"/>',
  excel:
    '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v3.5A1.5 1.5 0 0 0 15.5 8H19M9.5 12.5l5 5M14.5 12.5l-5 5"/>',
  verrou: '<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2"/>',
  deverrou: '<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 7.6-1.7M12 14.5v2"/>',
  son: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
  micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  muet: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6M22 9l-6 6"/>',
  actualiser: '<path d="M20 8a8 8 0 1 0 0 9M20 3v6h-6"/>',
  lectureMedia: '<path d="M7 3l14 9-14 9z"/>',
  pauseMedia: '<path d="M7 4v16M17 4v16"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2.5"/>',
  fichier: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
  rouage:
    '<circle cx="12" cy="12" r="3.2"/>' +
    '<path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.85 1.85M7.35 16.65L5.5 18.5M18.5 18.5l-1.85-1.85M7.35 7.35L5.5 5.5"/>' +
    '<circle cx="12" cy="12" r="6.6"/>',
  message:
    '<path d="M4 4.5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4v-4H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z"/><path d="M7.5 9h9M7.5 12.5h6"/>',
  lien: '<path d="M9 15l6-6M9 16l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M15 8l1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"/>',
  trombone:
    '<path d="M19.5 11.5l-7.6 7.6a4.7 4.7 0 0 1-6.7-6.7l7.9-7.9a3.2 3.2 0 0 1 4.5 4.5l-7.8 7.8a1.6 1.6 0 0 1-2.3-2.3l7-7"/>',
  balai:
    '<path d="M19.5 3.5l-7 8M8.5 10l6 5.3M8.5 10C7 13.5 5 15 3 15.5c1.5 2.5 4.5 4.7 8 5.5 2-1.5 3.3-3.5 3.5-5.7M7.5 18.5l2-2.5"/>',
  /* ----- Compatibilité : autres clés existantes ----- */
  baudruche:
    '<path d="M12 2.5c3 0 5.5 2.9 5.5 6.5S15 15.5 12 15.5 6.5 12.6 6.5 9 9 2.5 12 2.5z"/><path d="M12 15.5l-1 1.6h2zM12 17.1c0 2.2-2 2.2-1.4 4.4"/>',
  bus:
    '<rect x="4" y="3.5" width="16" height="14" rx="2.5"/><path d="M4 11h16M8 21v-3.5M16 21v-3.5"/>' +
    '<circle cx="8" cy="14.3" r="1" fill="currentColor"/><circle cx="16" cy="14.3" r="1" fill="currentColor"/>',
  coche: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  revoir: '<path d="M5 12a7.2 7.2 0 1 0 2.3-5.3"/><path d="M4.6 4.2v4.4H9"/>', // une notion à reprendre (bilan de la journée)
  sauter: '<path d="M4 16.5a8 8 0 0 1 14.6-5.2"/><path d="M19.4 6v5.4H14"/>', // un créneau passé sans être fait
  coupe:
    '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.5 4M17 6h2.5a2.5 2.5 0 0 1-2.5 4M12 14v3M9 17h6v4H9z"/>',
  crayonEdit: '<path d="M4 20l1.2-4.8L16 4.4l3.6 3.6L8.8 18.8z"/><path d="M13.8 6.6l3.6 3.6"/><path d="M14 20h6"/>',
  evaluation: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  fichePrep: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9.5 4V3h5v1M8.5 9.5h7M8.5 13h7M8.5 16.5h4"/>',
  ferme: '<rect x="5.5" y="11" width="13" height="9" rx="2.2"/><path d="M8.5 11V8.2a3.5 3.5 0 0 1 7 0V11"/>',
  fraction:
    '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 12l7.8 4.5"/><path d="M12 12V3a9 9 0 0 1 7.8 13.5z" fill="currentColor" opacity=".35"/>',
  gateau:
    '<path d="M4 21h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16.5c1.5 1 2.5 1 4 0s2.5-1 4 0 2.5 1 4 0 2.5-1 4 0M12 12V8.5"/>' +
    '<path d="M12 3.5c1 1.2 1 2.4 0 3.2-1-.8-1-2 0-3.2z" fill="currentColor"/>',
  masque:
    '<path d="M4 5c5.3 2 10.7 2 16 0v7a8 8 0 0 1-16 0z"/>' +
    '<path d="M8.5 10.5h1M14.5 10.5h1M8.8 14.5c2 1.8 4.4 1.8 6.4 0"/>',
  nombres: '<path d="M4 7h8M8 3v8M4 18h8M17 4v6M15 7h4M16 16h5M16 20h5"/>',
  ouvert: '<rect x="5.5" y="11" width="13" height="9" rx="2.2"/><path d="M8.5 11V8.2a3.5 3.5 0 0 1 6.7-1.4"/>',
  personne: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c0-4 3.1-7 7-7s7 3 7 7"/>',
  photo:
    '<path d="M4 7.5h3l1.5-2.5h7L17 7.5h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.6"/>',
  vague:
    '<path d="M2 15.5c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 20c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/>' +
    '<circle cx="16" cy="5.5" r="2.2"/><path d="M5 12l4.5-4.5 3.5 3"/>',
  /* ----- autres pictogrammes du logiciel (hors planche) ----- */
  presenter:
    '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/><path d="M10.5 7.8v4.6l4-2.3z" fill="currentColor"/>',
  ecranNoir:
    '<rect x="3" y="4.5" width="18" height="12" rx="2.5"/>' +
    '<path d="M8 20h8M12 16.5V20M7 13l6.5-5M11.5 13l5.5-4.2"/>',
  /* ----- tableaux : formes de sélection, zoom du dock, flèches façon traitement de texte (10 novembre 2026) ----- */
  selectionLibre: '<path d="M6.5 15.5C3.5 12 5 6 11.5 5.5s9 3.2 7.6 7.2c-1.3 3.6-6.6 4.6-10 3.6-1.6-.5-2.6.8-2 2.9"/>',
  selectionRectangle: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/>',
  selectionOvale: '<ellipse cx="12" cy="12" rx="8.8" ry="6.2"/>',
  zoomMoins: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6"/>',
  /* lexique de l'harmonisation (charte § 14.2, 27 novembre 2026) : un sens chacun */
  mystere:
    '<rect x="4" y="4" width="16" height="16" rx="4" stroke-dasharray="3 2.4"/><path d="M9.8 9.6a2.3 2.3 0 1 1 3 2.2c-.6.2-.8.6-.8 1.2v.6M12 16.4v.1"/>',
  points: '<path d="M3 14h18"/><path d="M8 14h.01M16 14h.01" stroke-width="5"/>',
  bonds: '<path d="M3 18h18M4 17c1.5-6 6.5-6 8 0M12 17c1.5-6 6.5-6 8 0"/><path d="M18 9.5l2 1.5-2.4.8"/>',
  lune: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  paliers: '<path d="M5 20v-4M12 20v-8M19 20v-12"/>',
  zoomPlus: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6M10.5 7.5v6"/>',
  flecheSimple: '<path d="M4 19L18.5 5.5M11.5 5H19v7.5"/>',
  flecheDouble: '<path d="M5 19L19 5M5 11.5V19h7.5M11.5 5H19v7.5"/>',
  flecheCourbe: '<path d="M4 19C5 10 10 6 18.5 6.5M14 2.5l4.5 4-4 4.5"/>',
  flecheCoude: '<path d="M3 18h6.5V6H19M15 2l4 4-4 4"/>',
};

/** Les anciens noms d'un pictogramme, gardés parce que des données enregistrées les citent (un site, un créneau, une
 *  matière) : ancien nom → nom du dessin. Un seul dessin par sens ; dans le code, écrire le nom du dessin.
 *  @type {Record<string, string>} */
const ANCIENS_NOMS = {
  audio: "note",
  calculMental: "nombres",
  carteGeo: "carte",
  correction: "coche",
  ecran: "pleinEcran",
  fractions: "fraction",
  horlogeP: "horloge",
  imprimante: "imprimer",
};
for (const [ancien, nom] of Object.entries(ANCIENS_NOMS)) ICONES[ancien] = ICONES[nom];
/* une clé inconnue ne tombe plus silencieusement sur l'étoile : icône vide, signalée une fois dans la console */
/** @type {Set<string>} */
const IC_INCONNUES = new Set();
/** Le dessin d'un pictogramme (le contenu de son <svg>), prêt à poser dans html`…` ; une clé inconnue donne un dessin
 *  vide. Seul endroit où un tracé est marqué sûr : ICONES ne contient que des dessins écrits dans le code.
 *  @param {string} nom @returns {MorceauHtml} */
const dessinDePictogramme = nom => {
  if (ICONES[nom] === undefined && !IC_INCONNUES.has(nom)) {
    IC_INCONNUES.add(nom);
    console.warn("icône inconnue :", nom);
  }
  return html.brut(ICONES[nom]);
};
/** Le SVG d'un pictogramme : `html\`<b>${svg("de")}</b>\``. @param {string} nom
 *  @param {string} [classe] classe CSS (« iconeSvg » par défaut) @returns {MorceauHtml} */
const svg = (nom, classe = "iconeSvg") =>
  html`<svg class="${classe}" viewBox="0 0 24 24" aria-hidden="true">${dessinDePictogramme(nom)}</svg>`;
/** Remplace les balises de pictogrammes écrites dans le HTML de la page (data-icone) par leur dessin. @param {ParentNode} [root] */
function hydraterIcones(root = document) {
  root.querySelectorAll("svg[data-icone]").forEach(dessin => {
    dessin.setAttribute("viewBox", "0 0 24 24");
    const nom = /** @type {string} */ (dessin.dataset.icone); // « svg[data-icone] » : data-icone est toujours là
    dessin.innerHTML = html`${dessinDePictogramme(nom)}`;
    dessin.setAttribute("aria-hidden", "true");
  });
}

/** Un outil ajoute ses pictogrammes à la bibliothèque (avant, il écrivait dans ICONES).
 *  @param {Object<string, string>} liste nom → dessin SVG (trait 1,8 sur grille 24) */
function declarerIcones(liste) {
  Object.assign(ICONES, liste);
}

export { ICONES, dessinDePictogramme, svg, hydraterIcones, declarerIcones };
