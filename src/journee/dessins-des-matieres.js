/* Les pictogrammes des matières : un par matière, par domaine et par sous-domaine des programmes (journee/arbre-des-matieres.js).
   Couche : fonctions (journee/), données : employé par pictogramme-du-creneau.js, qui les ajoute à la bibliothèque.
   Données : aucune du dossier de la classe ; des tracés SVG écrits ici.
   Accroches : aucune.
   Pourquoi ainsi : à part de coeur/icones.js, parce que « livre » ou « ballon » y sont déjà les dessins de boutons. Mêmes
     règles qu'eux : grille 24 × 24, trait seul de la couleur du texte ; une petite surface pleine porte fill="currentColor". */

/** Les dessins : nom (celui de l'arbre des matières) → tracé SVG. @type {Record<string, string>} */
const DESSINS_DES_MATIERES = {
  francais: '<path d="M2.5 18 7.5 5.5l5 12.5M4.3 13.7h6.4M20.9 10.5v7.5"/><circle cx="17.4" cy="14.3" r="3.6"/>',
  livre:
    '<path d="M12 6.8C9.5 4.7 6 4.2 2.8 5v13.2c3.2-.8 6.7-.3 9.2 1.8 2.5-2.1 6-2.6 9.2-1.8V5C18 4.2 14.5 4.7 12 6.8zM12 6.8V20"/>',
  crayon:
    '<path d="M4 16.5 15.3 5.2a2.4 2.4 0 0 1 3.4 0l.1.1a2.4 2.4 0 0 1 0 3.4L7.5 20H4zM13 7.5l3.5 3.5M12.5 20h8"/>',
  oral: '<circle cx="8" cy="8" r="3.8"/><path d="M2 20c0-3.6 2.5-6 6-6s6 2.4 6 6M15.5 5.5q1.8 2.5 0 5M18.8 3.2q3.3 4.8 0 9.6"/>',
  vocabulaire:
    '<path d="M19.5 17V3H7a2.5 2.5 0 0 0-2.5 2.5v13A2.5 2.5 0 0 0 7 21h12.5M4.5 18.5A2.5 2.5 0 0 1 7 16.5h12.5M9 13l3-7 3 7M10 10.8h4"/>',
  etudeLangue:
    '<path d="M3.5 7.5h4.7a2.7 2.7 0 1 1 5.1 0h4.7v4.7a2.7 2.7 0 1 1 0 5.1v4.2H3.5z"/>' +
    '<path d="M13 12.3v5.4M13 15a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0z"/>',
  syllabe:
    '<path d="M4.2 3.5v10.3M19.8 7.4v6.4M4.2 17.3q7.8 6 15.6 0"/><circle cx="7.4" cy="10.6" r="3.2"/><circle cx="16.6" cy="10.6" r="3.2"/>',
  fluence:
    '<path d="M8.5 8.5C6.8 7.2 4.5 6.9 2.5 7.4v10.4c2-.5 4.3-.2 6 1.1 1.7-1.3 4-1.6 6-1.1V7.4c-2-.5-4.3-.2-6 1.1zM8.5 8.5v10.4M17.4 9.2q1.6 3.3 0 6.6M20.2 7q3 5.5 0 11"/>',
  comprehension:
    '<path d="M12 14.3c-2.5-1.7-6-2.1-9.2-1.4v7c3.2-.7 6.7-.3 9.2 1.4 2.5-1.7 6-2.1 9.2-1.4v-7c-3.2-.7-6.7-.3-9.2 1.4z' +
    'M9.5 4.9a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.200.9-1.2 1.7"/>' +
    '<circle fill="currentColor" stroke="none" cx="12" cy="11.5" r=".9"/>',
  plaisir:
    '<path d="M12 14.3c-2.5-1.7-6-2.1-9.2-1.4v7c3.2-.7 6.7-.3 9.2 1.4 2.5-1.7 6-2.1 9.2-1.4v-7c-3.2-.7-6.7-.3-9.2 1.4z"/>' +
    '<path fill="currentColor" stroke="none" d="M12 11S7.2 8.2 7.2 5a2.6 2.6 0 0 1 4.8-1.3A2.6 2.6 0 0 1 16.8 5c0 3.2-4.8 6-4.8 6z"/>',
  bibliotheque: '<path d="M3 20.5h18M4.5 20.5V4.5h4.5v16M9 20.5V7.5h4.5v13M14.5 8l4-1.1 3 12.8"/>',
  cursive:
    '<path d="M2.5 15.5c3 0 6.3-4 6.3-8.5 0-3-3.3-3-3.300.2 0 4.6 1.3 8.3 4 8.3s6-4 6-8.5c0-3-3.3-3-3.300.2 0 4.6 1.3 8.3 4 8.3 2.3 0 4-1.5 5.3-4M2.5 20.5h19"/>',
  copie:
    '<rect x="3" y="3" width="18" height="6.5" rx="1.8"/><path d="M6.5 6.25h8M3 14h7M3 18.5h4.5M12 21v-2.8l5.8-5.8 2.8 2.8L14.8 21z"/>',
  dictee:
    '<path d="M3 9a5 5 0 0 1 10 0c0 3.7-3.4 4.3-3.4 7.3a2.6 2.6 0 0 1-5.100.6M10 9a2 2 0 0 0-4 0v.6a1.7 1.7 0 0 1 0 3.3M13 21v-2.8l5.4-5.4 2.8 2.8L15.8 21z"/>',
  redaction:
    '<path d="M19 11V5.5A2.5 2.5 0 0 0 16.5 3h-10A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21H9M8 8h7M8 12h4M12.5 21v-2.8l6-6 2.8 2.8-6 6z"/>',
  ecouter:
    '<path d="M7.5 9a6 6 0 0 1 12 0c0 4.5-4.3 5.2-4.3 9a3.2 3.2 0 0 1-6.2 1M16 9a2.5 2.5 0 0 0-5 0v.8a2.1 2.1 0 0 1 0 4.1M3.8 5q-1.5 4 0 8"/>',
  dire: '<rect x="8.5" y="2.5" width="7" height="11.5" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7"/>',
  echanges:
    '<path d="M5.5 3h8A2.5 2.5 0 0 1 16 5.5v4a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3A2.5 2.5 0 0 1 3 9.5v-4A2.5 2.5 0 0 1 5.5 3z' +
    'M19 9.2a2.5 2.5 0 0 1 2 2.4v4.1a2.5 2.5 0 0 1-2.5 2.5v3l-3.5-3h-3.5A2.5 2.5 0 0 1 9 15.7"/>',
  poesie:
    '<path d="M19.3 4.7c-3.8-2-8-.5-10.5 2.2C6.5 9.5 6.3 12.5 6.3 17.7c5.2 0 8.2-.2 10.8-2.5 2.7-2.5 4.2-6.7 2.2-10.5zM15.3 8.7 3 21M10.5 13.5h6M12.5 21H20"/>',
  familles:
    '<rect x="7.5" y="2.8" width="9" height="5.5" rx="1.6"/><rect x="2" y="15.7" width="5.5" height="5.5" rx="1.6"/>' +
    '<rect x="9.25" y="15.7" width="5.5" height="5.5" rx="1.6"/><rect x="16.5" y="15.7" width="5.5" height="5.5" rx="1.6"/>' +
    '<path d="M12 8.3v7.4M4.75 15.7V12h14.5v3.7"/>',
  grammaire:
    '<path d="M2.5 17.5 5.7 6.5l3.2 11M3.5 14h4.4M12 17.5h5.5"/><circle fill="currentColor" stroke="none" cx="21" cy="17.3" r="1.3"/>',
  orthographe: '<path d="M5.8 14.2h12.4a6.2 6.2 0 1 0-2 4.5M10.8 5.3 14 2.7"/>',
  conjugaison: '<path d="M2 13h3.8M8.6 13.3h7.2a3.6 3.6 0 1 0-1.2 2.7M19 17V9.7M19 12.7c.3-1.9 1.4-3 3-3"/>',
  maths: '<path d="M3.5 7.2h7M7 3.7v7M14.2 4.4l5.6 5.6M19.8 4.4 14.2 10M3.5 17h7M13.5 14.9h7M13.5 19.1h7"/>',
  calcul: '<path d="M2.3 9 4.8 7v10M8.5 12h5.6M11.3 9.2v5.6M16.7 9.3a2.4 2.4 0 1 1 4.2 1.8L16.7 17h5"/>',
  grandeurs: '<path d="M2.8 6v12M21.2 6v12M5.8 12h12.4M8.8 8.8 5.6 12l3.2 3.2M15.2 8.8l3.2 3.2-3.2 3.2"/>',
  compas: '<circle cx="12" cy="4.8" r="2"/><path d="M11 6.7 5 21M13 6.7 19 21M7.4 15.3q4.6 3.2 9.2 0"/>',
  proportion:
    '<rect x="2.3" y="5" width="13" height="14" rx="1.8"/><path d="M2.3 12h13M8.8 5v14M18.3 7.5c4 2.2 4 6.8 0 9M18 13.3v3.7h3.6"/>',
  nombres: '<path d="M2.5 9 5 7v10M8.8 9.3A2.6 2.6 0 1 1 13.4 11L8.8 17h5.4M17 7h4.5l-2.7 3.8a3.1 3.1 0 1 1-2.5 5.2"/>',
  fractions:
    '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><path fill="currentColor" stroke="none" d="M12 12V3a9 9 0 0 1 9 9z"/>',
  decimaux: '<rect x="3" y="6" width="6.5" height="11" rx="3.25"/><path d="M13 16v.8q0 1.9-1.5 3M16.5 8.5 19.5 6v11"/>',
  calculMental:
    '<path d="M8 21v-3.2C5.2 16.5 3.5 14 3.5 11a8 8 0 0 1 16-.5l1.7 3.3-1.900.8v2.2a2 2 0 0 1-2 2H15V21M6.5 11.2h4M8.5 9.2v4M13 9.9h3.2M13 12.7h3.2"/>',
  operations:
    '<path d="M11 4.5l2-1.5v6.5M16.8 4.3a2 2 0 1 1 3.5 1.4L16.8 9.5h4M2.5 13.8h5.5M5.25 11v5.5M20.5 12h-3.3l-.3 2.2c1.9-.6 3.800.1 3.8 1.8 0 1.8-2.5 2.3-4 1.2' +
    'M2.5 21.3h19"/>',
  problemes:
    '<rect x="2.8" y="3.5" width="18.4" height="6.5" rx="1.6"/><rect fill="currentColor" x="2.8" y="14" width="9.7" height="6.5" rx="1.6"/>' +
    '<path d="M15.7 14.7a2.3 2.3 0 1 1 3.2 2.1c-.7.3-1 .7-1 1.3"/><circle fill="currentColor" stroke="none" cx="17.9" cy="20.8" r="1.05"/>',
  algebre:
    '<rect x="2" y="8.3" width="7.4" height="7.4" rx="1.6"/><path d="M12 10.2h4M12 13.8h4M22 7.5h-3.2l-.4 4c2.2-.8 4 .2 4 2.2 0 2.2-2.6 3.3-4.4 1.8"/>',
  longueurs: '<path d="M2.7 15.8 15.8 2.7l5.5 5.5L8.2 21.3zM6.7 11.8l2.3 2.3M10 8.5l3 3M13.3 5.2l2.3 2.3"/>',
  masses: '<path d="M12 3v17M7 20.5h10M4.5 6.5h15M4.5 6.5 1.8 13.5h5.4zM19.5 6.5l-2.7 7h5.4z"/>',
  contenances:
    '<path d="M2.8 3.5h14.7V18a3 3 0 0 1-3 3H8.3a3 3 0 0 1-3-3V7.3zM17.5 7h1a2.5 2.5 0 0 1 2.5 2.5v2.5a2.5 2.5 0 0 1-2.5 2.5h-1M17 11h-3.5M17 15.5h-3.5"/>',
  monnaie: '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.3a4.7 4.7 0 1 0 0 7.4M6.8 10.7h5.7M6.8 13.5h5.7"/>',
  heure: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l4 2.5"/>',
  aires:
    '<rect fill="currentColor" x="3" y="3" width="7.5" height="7.5" rx="1"/><rect fill="currentColor" x="3" y="13.5" width="7.5" height="7.5" rx="1"/>' +
    '<rect fill="currentColor" x="13.5" y="13.5" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1"/>',
  angles: '<path d="M21 19.5H3.5L16.5 4.5M12 19.5a8.5 8.5 0 0 0-2.9-6.4"/>',
  geometrie: '<path d="M2.8 20.5 9.5 9l6.7 11.5z"/><circle cx="16.8" cy="7.7" r="4.4"/>',
  solides: '<path d="M12 2.8 20.3 7.3v9.4L12 21.2l-8.3-4.5V7.3zM3.7 7.3 12 11.9l8.3-4.6M12 11.9v9.3"/>',
  symetrie: '<path d="M12 3v2M12 8.3v2.2M12 13.7v2.2M12 19v2M8.5 5.5v13L2.5 18.5zM15.5 5.5v13l6 0z"/>',
  reperage:
    '<path d="M4 20v-8h8V4h7M16.2 1.5 19 4l-2.8 2.7"/><circle fill="currentColor" stroke="none" cx="12" cy="20" r="1.3"/>' +
    '<circle fill="currentColor" stroke="none" cx="20" cy="20" r="1.3"/><circle fill="currentColor" stroke="none" cx="20" cy="12" r="1.3"/>' +
    '<circle fill="currentColor" stroke="none" cx="4" cy="4" r="1.3"/>',
  donnees: '<path d="M3 3v15.5A2.5 2.5 0 0 0 5.5 21H21M8 16.5v-4M13 16.5V7M18 16.5v-7"/>',
  probabilites:
    '<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="4"/><circle fill="currentColor" stroke="none" cx="8" cy="8" r="1.5"/>' +
    '<circle fill="currentColor" stroke="none" cx="16" cy="8" r="1.5"/><circle fill="currentColor" stroke="none" cx="12" cy="12" r="1.5"/>' +
    '<circle fill="currentColor" stroke="none" cx="8" cy="16" r="1.5"/><circle fill="currentColor" stroke="none" cx="16" cy="16" r="1.5"/>',
  motifs:
    '<circle cx="4.9" cy="12" r="2.9"/><path fill="currentColor" d="M12 9.2l3.1 5.6H8.9z"/><circle cx="19.1" cy="12" r="2.9"/>',
  programmation: '<path d="M7.3 6.5 2 12l5.3 5.5M16.7 6.5 22 12l-5.3 5.5M14.2 4l-4.4 16"/>',
  histoire: '<path d="M4 21V4h3.2v3h3.2V4h3.2v3h3.2V4H20v17zM4 11h16M9.5 21v-3.5a2.5 2.5 0 0 1 5 0V21"/>',
  temps:
    '<path d="M5.5 3h13M5.5 21h13M7.3 3v3.5c0 2.3 4.7 3.7 4.7 5.5s-4.7 3.2-4.7 5.5V21M16.7 3v3.5c0 2.3-4.7 3.7-4.7 5.5s4.7 3.2 4.7 5.5V21"/>' +
    '<path fill="currentColor" stroke="none" d="M9 20.5c0-2 1.5-2.8 3-3.8 1.5 1 3 1.8 3 3.8z"/>',
  frise:
    '<path d="M2.3 12h18.5M18.2 9.2 21 12l-2.8 2.8M5.8 12V7.5M11 12v4.5M16 12V7.5"/><circle fill="currentColor" stroke="none" cx="5.8" cy="5.6" r="2.2"/>' +
    '<circle fill="currentColor" stroke="none" cx="11" cy="18.4" r="2.2"/><circle fill="currentColor" stroke="none" cx="16" cy="5.6" r="2.2"/>',
  geographie:
    '<circle cx="11" cy="9.8" r="6.3"/>' +
    '<path d="M4.7 9.8h12.6M11 3.5c2.6 3.5 2.6 9.1 0 12.6-2.6-3.5-2.6-9.1 0-12.6M17.5 2.8a9.5 9.5 0 0 1-13.2 13.7M11 19.3V21M7 21.3h8"/>',
  espace:
    '<path d="M9 5.5 3 3.5v14.8l6 2.2 6-2.2 6 2.2V13M9 5.5v15M15 14.5v3.8"/>' +
    '<path d="M17.5 11.5S13.7 8.3 13.7 5.9a3.8 3.8 0 0 1 7.6 0c0 2.4-3.8 5.6-3.8 5.6z"/>',
  habiter:
    '<path d="M13.5 21V5a1.7 1.7 0 0 1 1.7-1.7h4.1A1.7 1.7 0 0 1 21 5v16M2 13.3 7.3 8.5l4.2 3.7M3.8 12v9M2.3 21h19.4M7.3 21v-4M17.25 7.5v.1M17.25 11.7v.1M17.25 16v.1"/>',
  france:
    '<path d="M12.8 2.3l2.7 2.5 5.8 2.3-1.3 3.9-1.3 1.5 1 1.6-.3 2 .9 1.5-3.2 2.3-3.1-.7-1.5 1.500.1 1.3-6.3-1.900.9-5.3-1.6-3-3.9-1.700.2-1.1 3.6-.6 1.300.4-.5-2.2 2 .5 2.2-1.3z"/' +
    ">",
  sciences: '<path d="M8.5 3h7M9.8 3v6.2L4.3 18a2 2 0 0 0 1.7 3h12a2 2 0 0 0 1.7-3l-5.5-8.8V3M7 14.5h10"/>',
  vie:
    '<path d="M3 21C3 9 6 3.5 14 2.8 14.5 9.5 11 13.5 4 14M4.2 13.5 9.5 7.5"/>' +
    '<ellipse fill="currentColor" stroke="none" cx="16.5" cy="18.7" rx="3.3" ry="2.7"/>' +
    '<circle fill="currentColor" stroke="none" cx="12.2" cy="15.8" r="1.35"/><circle fill="currentColor" stroke="none" cx="14.9" cy="13.4" r="1.45"/>' +
    '<circle fill="currentColor" stroke="none" cx="18.3" cy="13.4" r="1.45"/><circle fill="currentColor" stroke="none" cx="20.9" cy="15.8" r="1.35"/>',
  corps:
    '<circle cx="12" cy="6" r="3.5"/><path d="M3.5 21.3v-1.8a6.5 6.5 0 0 1 6.5-6.5h4a6.5 6.5 0 0 1 6.5 6.5v1.8"/>' +
    '<path fill="currentColor" stroke="none" d="M12 22s-4-2.3-4-4.6a2 2 0 0 1 4-.7 2 2 0 0 1 4 .7c0 2.3-4 4.6-4 4.6z"/>',
  objets:
    '<path d="M20.5 7.2a5.3 5.3 0 0 1-7.1 5.9l-6.6 6.6a2 2 0 0 1-2.9 0 2 2 0 0 1 0-2.9l6.6-6.6a5.3 5.3 0 0 1 5.9-7.1L13.3 6.2l.7 3.3 3.300.7z"/>',
  matiere:
    '<path d="M6.8 2.5S2.5 7 2.5 10.2a4.3 4.3 0 0 0 8.6 0C11.1 7 6.8 2.5 6.8 2.5zM16 10v11M11.25 12.75l9.5 5.5M20.75 12.75l-9.5 5.5M14.3 10.8 16 12.3l1.7-1.5' +
    'M14.3 20.2 16 18.7l1.7 1.5"/>',
  temperature:
    '<path d="M9.5 13.7V5.5a2.7 2.7 0 0 1 5.4 0v8.2a4.3 4.3 0 1 1-5.4 0zM12.2 9v6M18.5 5h2.5M18.5 9h2.5"/>' +
    '<circle fill="currentColor" stroke="none" cx="12.2" cy="17.2" r="1.9"/>',
  electricite:
    '<path d="M9 17.5h6M10 21h4M9 17.5c0-2.5-3.5-4-3.5-8a6.5 6.5 0 0 1 13 0c0 4-3.5 5.5-3.5 8M12.8 6.3 10.5 10h3l-2.3 3.7"/>',
  mouvements: '<circle cx="15.3" cy="12" r="6"/><path d="M2.3 7h6M2.3 12h4M2.3 17h6"/>',
  astronomie:
    '<circle cx="12" cy="12" r="5.6"/><path d="M20.7 5.9A10.6 2.7 -35 0 1 3.3 18.1A10.6 2.7 -35 0 1 5.9 13.6M15.6 6.8A10.6 2.7 -35 0 1 20.7 5.9"/>',
  signaux:
    '<circle fill="currentColor" stroke="none" cx="12" cy="12" r="2.2"/>' +
    '<path d="M8 7.7a6 6 0 0 0 0 8.6M16 7.7a6 6 0 0 1 0 8.6M4.8 4.3a10.8 10.8 0 0 0 0 15.4M19.2 4.3a10.8 10.8 0 0 1 0 15.4"/>',
  vivant:
    '<path d="M12 21v-9.5M12 14.5C6.5 14.5 3.5 11.5 3.5 6c5.5 0 8.5 3 8.5 8.5zM12 11.5c0-5 3-8 8.5-8 0 5.5-3 8-8.5 8zM7 21h10"/>',
  animaux:
    '<path d="M12 11.5c-3 0-6 3.3-6 6.2 0 1.9 1.3 3 3 3 1.2 0 1.9-.6 3-.6s1.800.6 3 .6c1.7 0 3-1.1 3-3 0-2.9-3-6.2-6-6.2z"/>' +
    '<ellipse fill="currentColor" stroke="none" cx="4.2" cy="11.3" rx="1.9" ry="2.4"/>' +
    '<ellipse fill="currentColor" stroke="none" cx="8.7" cy="6" rx="2" ry="2.7"/>' +
    '<ellipse fill="currentColor" stroke="none" cx="15.3" cy="6" rx="2" ry="2.7"/>' +
    '<ellipse fill="currentColor" stroke="none" cx="19.8" cy="11.3" rx="1.9" ry="2.4"/>',
  papillon:
    '<path d="M12 8v11M12 8 9.8 4.5M12 8l2.2-3.5M12 11.5C10 6.5 3.5 5 2.8 8.5c-.6 3.3 3.2 5 9.2 4.3M12 11.5c2-5 8.5-6.5 9.2-3 .6 3.3-3.2 5-9.2 4.3' +
    'M12 13c-4.5 0-7.2 2-6.3 4.900.9 2.6 5.6 1.6 6.3-2.9M12 13c4.5 0 7.2 2 6.3 4.9-.9 2.6-5.6 1.6-6.3-2.9"/>',
  arbre: '<path d="M12 21.3V9.5M12 14.8l3.3-3M7.5 21.3h9"/><circle cx="12" cy="8.9" r="6.4"/>',
  volcan:
    '<path d="M2.3 21 8.3 11h7.4l6 10zM8.3 11c.8 3 3 3 3.700.8.7 2.5 3 2.2 3.7-.8M12 7.5V3M8 7.5 6.3 4.3M16 7.5l1.7-3.2"/>',
  squelette:
    '<path d="M17.2 3.2a2.3 2.3 0 0 0-2.5 2.7L6 14.6a2.4 2.4 0 1 0-1.3 3.5A2.4 2.4 0 1 0 8.3 17l9-8.8a2.4 2.4 0 1 0 2.4-3.7 2.4 2.4 0 0 0-2.5-1.3z"/>',
  alimentation:
    '<path d="M12 7.5c-1.8-1.3-3.5-1.5-5-1C4.5 7.3 3.5 9.5 3.5 12c0 4.5 3 9 5.5 9 1.2 0 1.8-.6 3-.6s1.800.6 3 .6' +
    'c2.5 0 5.5-4.5 5.5-9 0-2.5-1-4.7-3.5-5.5-1.5-.5-3.2-.3-5 1zM12 7.5c0-2 1-4 3.2-4.8"/>',
  hygiene:
    '<rect x="5" y="11" width="12" height="10.3" rx="2.8"/><path d="M11 11V6.5M14.5 6.5H8.8A2.8 2.8 0 0 0 6 9.3M8.5 16.2h5"/>' +
    '<circle cx="19.3" cy="7.3" r="1.9"/><circle fill="currentColor" stroke="none" cx="16.8" cy="2.9" r="1.2"/>',
  ordinateur: '<rect x="4.5" y="4.5" width="15" height="11" rx="2"/><path d="M2 19.5h20"/>',
  monde:
    '<circle cx="11" cy="9.8" r="6.8"/><path d="M8.9 7.9a2.2 2.2 0 1 1 3.1 2c-.7.3-1 .7-1 1.3M18 2.8a10 10 0 0 1-14 14M11 19.8V21M7 21.3h8"/>' +
    '<circle fill="currentColor" stroke="none" cx="11" cy="13.7" r="1"/>',
  emc: '<path fill="currentColor" stroke="none" d="M4.5 4h5.3v11H4.5zM15.2 4h5.3v11h-5.3z"/><path d="M4.5 21.5V4h16v11h-16"/>',
  emotions:
    '<circle cx="12" cy="12" r="9"/><path d="M7.7 14.2q4.3 4.6 8.6 0"/><circle fill="currentColor" stroke="none" cx="8.7" cy="9.5" r="1.3"/>' +
    '<circle fill="currentColor" stroke="none" cx="15.3" cy="9.5" r="1.3"/>',
  ensemble:
    '<circle cx="6.5" cy="5" r="2.3"/><circle cx="17.5" cy="5" r="2.3"/>' +
    '<path d="M6.5 9.5v6.3M17.5 9.5v6.3M2.5 13.5l4-4 5.5 4 5.5-4 4 4M4 21l2.5-5.2L9 21M15 21l2.5-5.2L20 21"/>',
  regles: '<path d="M2.8 6l1.7 1.7L8 4.2M2.8 12.5l1.7 1.7L8 10.7M2.8 19l1.7 1.7L8 17.2M12 6h9M12 12.5h9M12 19h9"/>',
  debat:
    '<path d="M7.5 12.5V6.3a1.5 1.5 0 0 1 3 0V11M10.5 10.5V4.3a1.5 1.5 0 0 1 3 0v6.2M13.5 10.5V5.5a1.5 1.5 0 0 1 3 0V12' +
    'M16.5 11V8.3a1.5 1.5 0 0 1 3 0V14.5a6.8 6.8 0 0 1-6.8 6.8c-3 0-4.7-1.3-6.2-3.8L4 13.3a1.6 1.6 0 0 1 2.7-1.7l1.6 2.2"/>',
  republique: '<path d="M3 9.5 12 4l9 5.5zM5.5 9.5V17M10 9.5V17M14 9.5V17M18.5 9.5V17M3 20.5h18M4 17h16"/>',
  urne: '<path d="M8 10.5V2.8h8v7.7M10.3 6.3l1.3 1.3 2.3-2.5M4.5 14v7.2h15V14"/><rect x="2.5" y="10.5" width="19" height="3.5" rx="1.2"/>',
  evar: '<path d="M12 20.5S3 15.5 3 9.2A4.9 4.9 0 0 1 12 6.5a4.9 4.9 0 0 1 9 2.7c0 6.3-9 11.3-9 11.3z"/>',
  route:
    '<rect x="7" y="2.5" width="10" height="19" rx="3.5"/><circle fill="currentColor" stroke="none" cx="12" cy="7" r="1.6"/>' +
    '<circle fill="currentColor" stroke="none" cx="12" cy="12" r="1.6"/><circle fill="currentColor" stroke="none" cx="12" cy="17" r="1.6"/>' +
    '<path d="M7 5.5H3.5q.3 3 3.5 3.5M7 12H3.5q.3 3 3.5 3.5M17 5.5h3.5q-.3 3-3.5 3.5M17 12h3.5q-.3 3-3.5 3.5"/>',
  ballon:
    '<circle cx="12" cy="12" r="9"/><path fill="currentColor" stroke="none" d="M12 8.1L15.71 10.79L14.29 15.16L9.71 15.16L8.29 10.79z"/>' +
    '<path d="M12 8.1L12 5.4M15.71 10.79L18.28 9.96M14.29 15.16L15.88 17.34M9.71 15.16L8.12 17.34M8.29 10.79L5.72 9.96"/>' +
    '<path fill="currentColor" stroke="none" d="M12 6.1L14.46 5.23L14.63 3.39L9.37 3.39L9.54 5.23z"/>' +
    '<path fill="currentColor" stroke="none" d="M17.61 10.18L19.2 12.25L21 11.84L19.37 6.84L17.67 7.57z"/>' +
    '<path fill="currentColor" stroke="none" d="M15.47 16.77L13.98 18.92L14.93 20.51L19.19 17.42L17.97 16.03z"/>' +
    '<path fill="currentColor" stroke="none" d="M8.53 16.77L6.03 16.03L4.81 17.42L9.07 20.51L10.02 18.92z"/>' +
    '<path fill="currentColor" stroke="none" d="M6.39 10.18L6.33 7.57L4.63 6.84L3 11.84L4.8 12.25z"/>',
  course:
    '<circle cx="15.5" cy="4.5" r="2.1"/><path d="M6.5 9.8 10 7.3l4 1.5-2.5 5 3.7 2.7-.7 4.8M11.5 13.8 9.5 17.5H4.5M14 8.8l2 3h3.5"/>',
  orientation: '<circle cx="12" cy="12" r="9"/><path d="M16 8l-2.3 5.7L8 16l2.3-5.7z"/>',
  equilibre:
    '<circle cx="12" cy="4.2" r="2.1"/><path d="M3.5 8 12 9.3 20.5 8M12 9.3V21M12 13.8l5 2.2-5 2.5M5 21.3h14"/>',
  natation:
    '<circle cx="17.5" cy="8" r="2.3"/>' +
    '<path d="M4 7.5l5-2.8 6 8.3M9.5 7.8 4.8 12.8M2 16.3c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3' +
    'M2 20.5c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3"/>',
  velo:
    '<circle cx="5.8" cy="16" r="3.8"/><circle cx="18.2" cy="16" r="3.8"/>' +
    '<path d="M5.8 16 9 9.5h6.5L18.2 16M9 9.5l3.2 6.5 3.3-6.5L14.5 6H17M5.8 16h6.4M7.5 7h3"/>',
  escalade: '<path d="M2.3 21 10 9l4 6.2 1.8-2.4 5.9 8.2zM10 9V2.8l4.8 2L10 6.8"/>',
  danse:
    '<circle cx="12" cy="4.7" r="2.1"/><path d="M5.5 3c0 4.2 2.5 6.7 6.5 6.7S18.5 7.2 18.5 3M12 9.7v4.8M12 14.5 5.5 20.5M12 14.5l4.5 2.3-1.3 4.5"/>',
  cirque: '<path d="M12 6.5 2.8 12h18.4zM4.5 12v9h15v-9M12 12.5 9 21M12 12.5 15 21M12 6.5V2.7l3.5 1.2L12 5"/>',
  equipe: '<path d="M8 3 2.5 6l1.7 5L7 10v11h10V10l2.8 1 1.7-5L16 3a4 4 0 0 1-8 0zM10.7 12.3 12.5 11v6.5"/>',
  raquette:
    '<circle fill="currentColor" cx="9.7" cy="9.7" r="6.6"/><path d="M16.2 16.2 21 21M14 17.8l3.8-3.8"/><circle cx="19.6" cy="5" r="1.9"/>',
  combat:
    '<path d="M2.3 7.5h19.4M2.3 12.3h19.4M10.3 12.8 7 21M13.7 12.8 17 21"/><rect fill="currentColor" x="9.5" y="7.2" width="5" height="5.5" rx="1"/>',
  langues:
    '<path d="M5.5 2.8h13A2.8 2.8 0 0 1 21.3 5.6v9.6a2.8 2.8 0 0 1-2.8 2.8H11L6.5 21.5V18h-1a2.8 2.8 0 0 1-2.8-2.8V5.6a2.8 2.8 0 0 1 2.8-2.8z"/>' +
    '<circle cx="12" cy="10.4" r="4.5"/><path d="M7.5 10.4h9M12 5.9c2.3 2.6 2.3 6.4 0 9-2.3-2.6-2.3-6.4 0-9"/>',
  anglais:
    '<path d="M5.8 3.5h12.4A2.8 2.8 0 0 1 21 6.3v8.4a2.8 2.8 0 0 1-2.8 2.8H11L6.5 21v-3.5h-.7A2.8 2.8 0 0 1 3 14.7V6.3a2.8 2.8 0 0 1 2.8-2.8zM7.5 7.3v6.4' +
    'M12.3 7.3v6.4M7.5 10.5h4.8M16.3 10.3v3.4"/>' +
    '<circle fill="currentColor" stroke="none" cx="16.3" cy="7.5" r="1.1"/>',
  allemand:
    '<path d="M5.8 3.5h12.4A2.8 2.8 0 0 1 21 6.3v8.4a2.8 2.8 0 0 1-2.8 2.8H11L6.5 21v-3.5h-.7A2.8 2.8 0 0 1 3 14.7V6.3a2.8 2.8 0 0 1 2.8-2.8z' +
    'M10 7.3V12a1.9 1.9 0 0 1-3.5 1M17.2 9.8v3.9"/>' +
    '<circle cx="15.2" cy="11.7" r="2"/>',
  palette:
    '<path d="M12 3a9 9 0 1 0 0 18c1.7 0 2.2-1.2 1.7-2.2-.7-1.400.2-2.7 1.8-2.7H18a3 3 0 0 0 3-3C21 7.3 17 3 12 3z"/>' +
    '<circle fill="currentColor" stroke="none" cx="7.2" cy="12" r="1.5"/><circle fill="currentColor" stroke="none" cx="9.7" cy="7.7" r="1.5"/>' +
    '<circle fill="currentColor" stroke="none" cx="14.7" cy="7.5" r="1.5"/>',
  dessin: '<path d="M10.3 12.8V9.9l6.8-6.8 2.9 2.9-6.8 6.8zM2.5 18.5c2.5-5 5-5 5.5-1.8s2.8 4 5 1 5-3 8.500.3"/>',
  peinture:
    '<path d="M11.3 12.7 20.7 3.3"/>' +
    '<path fill="currentColor" d="M9 12.7a4 4 0 0 1 2.3 2.4c.7 3-2 6-8.3 5.7 1.6-1.3 1.3-2.7 1.6-4.500.4-2.5 2.3-4 4.4-3.6z"/>',
  volume:
    '<path d="M8 2.8h8M9.2 2.8c0 3.5-4.7 5-4.7 10.4 0 3.8 2.2 8 4 8h7c1.8 0 4-4.2 4-8 0-5.4-4.7-6.9-4.7-10.4M4.7 11.5h14.6M4.8 15.5h14.4"/>',
  photo:
    '<path d="M5 6.8h2.7L9.3 4h5.4l1.6 2.8H19a2.5 2.5 0 0 1 2.5 2.5v8.2A2.5 2.5 0 0 1 19 20H5a2.5 2.5 0 0 1-2.5-2.5V9.3A2.5 2.5 0 0 1 5 6.8z"/>' +
    '<circle cx="12" cy="13" r="3.7"/>',
  oeuvre:
    '<rect x="3" y="7.5" width="18" height="13.5" rx="1.8"/><path d="M7.5 7.5 12 3l4.5 4.5M6.5 17.5l3.7-4.5 2.8 3.2 1.7-1.9 2.8 3.2z"/>',
  theatre:
    '<path d="M4 4.5c5 1.8 11 1.8 16 0V12c0 5-3.8 8.5-8 9.5-4.2-1-8-4.5-8-9.5zM7.3 10.5q1.5-1.5 3 0M13.7 10.5q1.5-1.5 3 0M8 14.5q4 4 8 0"/>',
  note: '<path d="M9 17.8V5.5L20 3v12.5"/><circle cx="6.3" cy="17.8" r="2.7"/><circle cx="17.3" cy="15.5" r="2.7"/>',
  chant:
    '<circle cx="9.5" cy="14" r="7"/><path d="M6.8 12.5h.1M12 12.5h.1M18 9.5V2.8l3.5 1.5"/>' +
    '<ellipse fill="currentColor" stroke="none" cx="9.5" cy="17" rx="1.9" ry="2.1"/><circle fill="currentColor" stroke="none" cx="16.7" cy="9.5" r="1.7"/>',
  ecoute:
    '<path d="M3.5 15v-3a8.5 8.5 0 0 1 17 0v3"/><rect x="3.5" y="13.5" width="4.5" height="7" rx="2"/><rect x="16" y="13.5" width="4.5" height="7" rx="2"/>',
  instruments:
    '<ellipse cx="12" cy="11" rx="8.5" ry="3.3"/><path d="M3.5 11v6.5c0 1.8 3.8 3.3 8.5 3.3s8.5-1.5 8.5-3.3V11M11 10.5 4 3M13 10.5 20 3"/>',
  rituels: '<path d="M2.5 19.5h19M6 19.5a6 6 0 0 1 12 0M12 5.5v4M4.2 9.2l2.6 2.6M19.8 9.2l-2.6 2.6"/>',
  date:
    '<rect x="3" y="4.8" width="18" height="16.2" rx="2.8"/><path d="M3 10h18M8 2.8v4M16 2.8v4"/>' +
    '<rect fill="currentColor" stroke="none" x="13" y="13.2" width="4.2" height="4.2" rx="1"/>',
  toboggan: '<path d="M4 21V5.5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2V21M4 9.5h6M4 15h6M10 7.5c4.5 0 4 11 11 11"/>',
  repas: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16.5 3c-2.2 2-2.2 6.5 0 8.5V21"/>',
  lune: '<path d="M20 14.5A8.5 8.5 0 1 1 10.5 3.5a7 7 0 0 0 9.5 11zM15 4h4l-4 5h4"/>',
  etoile: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
};

export { DESSINS_DES_MATIERES };
