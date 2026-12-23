/* Imagier de l'Atelier, données : les dessins au trait faits en code (lot E, 21 novembre 2026).
   Couche : fonctions (atelier/), données. N'emploie aucun module ; employé par imagier.js.
   Données : COULEURS_IMAGIER (les couleurs des dessins, écrites une seule fois) et IMAGIER_LISTE : [clé, nom affiché, catégorie, corps SVG] pour chaque dessin.
     Aucune image générée, aucun personnage connu, aucun symbole religieux ; chaque dessin tient dans un carré de 100 × 100,
     trait foncé épais (lisible à 12 mm), couleurs douces.
   Accroches : aucune.
   Pourquoi ainsi : sorties de imagier.js pour que le code reste court ; les noms commencent par IMAGIER_ parce que
     tous les modules partagent une seule portée une fois la page construite. */
/** Les couleurs des dessins de l'imagier, écrites une seule fois. */
const COULEURS_IMAGIER = Object.freeze({
  /** le trait de tous les dessins */
  trait: "#2b2b2b",
  /** blanc des yeux, des plumes, des pages ; remplissage d'un dessin à colorier */
  blanc: "#fff",
  /** pelage du lapin, fusée */
  blancCasse: "#f2f2f2",
  /** enjoliveurs et jante */
  grisPale: "#ddd",
  /** pelage du chat et de la souris, pierre, métal */
  grisClair: "#c9cdd3",
  /** lames des ciseaux, vapeur, moyeu */
  grisMoyen: "#999",
  /** pneus, mouche, tête du mouton et de l'abeille */
  grisFonce: "#555",
  /** soleil, étoile, fromage, visage joyeux */
  jaune: "#f9d56e",
  /** dessus du fromage */
  jaunePale: "#fbe7a1",
  /** aile du canard */
  jauneSoutenu: "#f2c94c",
  /** trous du fromage */
  jauneFonce: "#e9c46a",
  /** crinière du lion, rayons du soleil, pattes de la poule */
  ocre: "#e09f3e",
  /** becs, nageoires, flamme */
  orange: "#f4a259",
  /** poisson, visage surpris */
  peche: "#f9c784",
  /** crête, tomate, champignon */
  rouge: "#e63946",
  /** cerises */
  rougeCerise: "#c1121f",
  /** toit, pomme, voiture, visage en colère */
  corail: "#e76f51",
  /** museaux, fleur de la gomme du crayon */
  rose: "#f6a5b1",
  /** intérieur des oreilles, cochon, pétales */
  roseClair: "#f6bdc0",
  /** main, pied, oreille, nez */
  peau: "#f3d5b5",
  /** museau du chien, œuf, mur de la maison */
  beige: "#f3e1c7",
  /** corps de l'escargot */
  beigeDore: "#f3d9a4",
  /** ventre du hibou */
  beigeRose: "#e6ccb2",
  /** croûte du pain */
  croute: "#e0b872",
  /** tête du chien, coquille de l'escargot */
  fauve: "#d9a066",
  /** bois, troncs, hibou, chapeau */
  brunClair: "#b08968",
  /** oreilles du chien, pieds des meubles */
  brun: "#8a5a3c",
  /** corps du papillon */
  brunFonce: "#5b4636",
  /** poire */
  vertPoire: "#c5d86d",
  /** tortue, visage dégoûté */
  vertClair: "#b5d99c",
  /** feuilles, carapace */
  vert: "#8cc084",
  /** sapin, tiges */
  vertFonce: "#5a9a5f",
  /** savon */
  vertEau: "#c3e8d4",
  /** verre, vitres, ailes d'insecte, glaçon, bulles */
  bleuGlace: "#dbeef7",
  /** nuage blanc */
  nuage: "#e8f1f8",
  /** nuage qui porte la pluie */
  nuageDePluie: "#c9d6e3",
  /** fuselage de l'avion */
  bleuPale: "#dbe5fb",
  /** eau, oiseau, fenêtres, visage triste */
  bleuCiel: "#8ecae6",
  /** aile de l'oiseau, iris de l'œil */
  bleuMoyen: "#5fa8d3",
  /** pluie, flocon, vagues, cartable */
  bleu: "#3a86c8",
  /** bande bleue du drapeau français */
  bleuDuDrapeau: "#2f4fa8",
  /** bonbon, parapluie, visage apeuré */
  violet: "#c3a6e0",
  /** aile de la poule */
  grisPlume: "#eee",
});

/* [clé, nom affiché, catégorie, corps du dessin] */
/** Les dessins de l'imagier : [clé, nom affiché, catégorie, corps SVG dans un carré de 100 × 100]. */
const IMAGIER_LISTE = [
  /* ---------- animaux ---------- */
  [
    "chat",
    "chat",
    "Animaux",
    `<path d="M66 88 C84 88 90 74 82 64" fill="none"/>` +
      `<path d="M30 92 C26 72 34 60 50 60 C66 60 74 72 70 92 Z" fill="${COULEURS_IMAGIER.grisClair}"/>
      <path d="M28 42 C28 30 33 25 37 24 L34 9 L46 21 C49 20 51 20 54 21 L66 9 L63 24 C67 25 72 30 72 42 ` +
      `C72 56 62 64 50 64 C38 64 28 56 28 42 Z" fill="${COULEURS_IMAGIER.grisClair}"/>
      <circle cx="41" cy="40" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="59" cy="40" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M47 47 h6 l-3 3 Z" fill="${COULEURS_IMAGIER.rose}"/>
      <path d="M50 50 v3 M50 53 c-2 3 -6 3 -7 1 M50 53 c2 3 6 3 7 1 M37 48 h-15 M37 52 l-14 4 M63 48 h15 M63 52 ` +
      `l14 4" fill="none" stroke-width="2"/>`,
  ],
  [
    "chien",
    "chien",
    "Animaux",
    `<path d="M30 40 C30 20 70 20 70 40 L70 62 C70 80 30 80 30 62 Z" fill="${COULEURS_IMAGIER.fauve}"/>
      <path d="M31 30 C16 32 12 56 22 68 C30 64 33 48 35 36 Z" fill="${COULEURS_IMAGIER.brun}"/>` +
      `<path d="M69 30 C84 32 88 56 78 68 C70 64 67 48 65 36 Z" fill="${COULEURS_IMAGIER.brun}"/>
      <ellipse cx="50" cy="65" rx="14" ry="10" fill="${COULEURS_IMAGIER.beige}"/>` +
      `<ellipse cx="50" cy="59" rx="5.5" ry="3.8" fill="${COULEURS_IMAGIER.trait}"/>
      <circle cx="41" cy="45" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="59" cy="45" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M50 63 v4 M44 69 q6 4 12 0" fill="none" stroke-width="2"/>`,
  ],
  [
    "lapin",
    "lapin",
    "Animaux",
    `<ellipse cx="38" cy="28" rx="8" ry="22" fill="${COULEURS_IMAGIER.blancCasse}"/>` +
      `<ellipse cx="38" cy="30" rx="3.5" ry="14" fill="${COULEURS_IMAGIER.roseClair}" stroke="none"/>
      <ellipse cx="62" cy="28" rx="8" ry="22" fill="${COULEURS_IMAGIER.blancCasse}"/>` +
      `<ellipse cx="62" cy="30" rx="3.5" ry="14" fill="${COULEURS_IMAGIER.roseClair}" stroke="none"/>
      <circle cx="50" cy="66" r="24" fill="${COULEURS_IMAGIER.blancCasse}"/>` +
      `<circle cx="41" cy="60" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="59" cy="60" r="3" fill="${COULEURS_IMAGIER.trait}"/>
      <path d="M46 68 h8 l-4 4 Z" fill="${COULEURS_IMAGIER.rose}"/>` +
      `<path d="M50 72 v3 M37 70 h-14 M63 70 h14 M38 74 l-13 4 M62 74 l13 4" fill="none" stroke-width="2"/>` +
      `<rect x="46" y="75" width="8" height="6" rx="1" fill="${COULEURS_IMAGIER.blanc}"/>`,
  ],
  [
    "poisson",
    "poisson",
    "Animaux",
    `<path d="M76 50 L94 32 L92 68 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<path d="M8 50 C22 24 62 24 80 50 C62 76 22 76 8 50 Z" fill="${COULEURS_IMAGIER.peche}"/>
      <path d="M44 32 C50 22 62 24 64 34" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<circle cx="24" cy="46" r="3.5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M36 36 q-7 14 0 28 M52 44 q3 6 0 12 M60 44 q3 6 0 12" fill="none"/>`,
  ],
  [
    "oiseau",
    "oiseau",
    "Animaux",
    `<path d="M22 58 L5 48 L8 68 Z" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<ellipse cx="44" cy="58" rx="26" ry="20" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<circle cx="66" cy="37" r="14" fill="${COULEURS_IMAGIER.bleuCiel}"/>
      <path d="M78 34 L93 39 L78 44 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<circle cx="69" cy="34" r="2.6" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M28 54 C38 42 56 46 58 58 C48 66 36 64 28 54 Z" fill="${COULEURS_IMAGIER.bleuMoyen}"/>
      <path d="M40 78 v12 M52 78 v12 M35 90 h10 M47 90 h10" fill="none"/>`,
  ],
  [
    "souris",
    "souris",
    "Animaux",
    `<path d="M16 76 C2 76 2 92 18 92 C30 92 34 86 42 92" fill="none"/>` +
      `<path d="M14 74 C14 52 40 42 62 54 L86 68 C82 76 72 80 60 80 L20 80 C16 80 14 78 14 74 Z" ` +
      `fill="${COULEURS_IMAGIER.grisClair}"/>
      <circle cx="56" cy="44" r="13" fill="${COULEURS_IMAGIER.grisClair}"/>` +
      `<circle cx="56" cy="44" r="7" fill="${COULEURS_IMAGIER.roseClair}" stroke="none"/>` +
      `<circle cx="71" cy="61" r="2.6" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="87" cy="68" r="3.2" fill="${COULEURS_IMAGIER.rose}"/>
      <path d="M80 72 l10 6 M78 74 l6 10" fill="none" stroke-width="2"/>`,
  ],
  [
    "escargot",
    "escargot",
    "Animaux",
    `<path d="M8 86 C8 80 14 78 22 78 L70 78 L75 54 C76 46 86 46 87 54 L86 78 C93 80 93 86 86 86 Z" ` +
      `fill="${COULEURS_IMAGIER.beigeDore}"/>
      <path d="M78 50 L73 34 M85 50 L90 34" fill="none"/>` +
      `<circle cx="73" cy="33" r="2.5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="90" cy="33" r="2.5" fill="${COULEURS_IMAGIER.trait}"/>
      <circle cx="44" cy="54" r="24" fill="${COULEURS_IMAGIER.fauve}"/>` +
      `<path d="M44 54 m-4 0 a4 4 0 1 1 8 0 a8 8 0 1 1 -16 0 a12 12 0 1 1 24 0 a16 16 0 1 1 -32 0" fill="none"/>`,
  ],
  [
    "tortue",
    "tortue",
    "Animaux",
    `<rect x="22" y="62" width="11" height="16" rx="4" fill="${COULEURS_IMAGIER.vertClair}"/>` +
      `<rect x="62" y="62" width="11" height="16" rx="4" fill="${COULEURS_IMAGIER.vertClair}"/>
      <circle cx="86" cy="58" r="9" fill="${COULEURS_IMAGIER.vertClair}"/>` +
      `<circle cx="89" cy="55" r="2" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M14 66 C14 34 80 34 80 66 Z" fill="${COULEURS_IMAGIER.vert}"/>
      <path d="M47 38 v28 M30 45 l7 21 M64 45 l-7 21 M20 55 h54" fill="none" stroke-width="2.4"/>` +
      `<path d="M10 66 h74" fill="none"/>`,
  ],
  [
    "papillon",
    "papillon",
    "Animaux",
    `<path d="M50 48 C40 18 10 12 11 36 C12 52 32 54 50 50 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<path d="M50 48 C60 18 90 12 89 36 C88 52 68 54 50 50 Z" fill="${COULEURS_IMAGIER.orange}"/>
      <path d="M50 52 C34 54 18 66 27 79 C36 89 48 72 50 56 Z" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M50 52 C66 54 82 66 73 79 C64 89 52 72 50 56 Z" fill="${COULEURS_IMAGIER.jaune}"/>
      <circle cx="28" cy="34" r="5" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="72" cy="34" r="5" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<ellipse cx="50" cy="54" rx="4.5" ry="22" fill="${COULEURS_IMAGIER.brunFonce}"/>
      <path d="M48 33 q-5 -14 -14 -17 M52 33 q5 -14 14 -17" fill="none" stroke-width="2.4"/>`,
  ],
  [
    "cochon",
    "cochon",
    "Animaux",
    `<path d="M30 32 L22 10 L46 24 Z" fill="${COULEURS_IMAGIER.rose}"/>` +
      `<path d="M70 32 L78 10 L54 24 Z" fill="${COULEURS_IMAGIER.rose}"/>` +
      `<circle cx="50" cy="54" r="31" fill="${COULEURS_IMAGIER.roseClair}"/>
      <ellipse cx="50" cy="64" rx="14" ry="10" fill="${COULEURS_IMAGIER.rose}"/>` +
      `<ellipse cx="45" cy="64" rx="2.2" ry="3.5" fill="${COULEURS_IMAGIER.trait}" stroke="none"/>` +
      `<ellipse cx="55" cy="64" rx="2.2" ry="3.5" fill="${COULEURS_IMAGIER.trait}" stroke="none"/>
      <circle cx="38" cy="46" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="62" cy="46" r="3" fill="${COULEURS_IMAGIER.trait}"/>`,
  ],
  [
    "mouton",
    "mouton",
    "Animaux",
    `<path d="M30 72 v18 M42 72 v18 M58 72 v18 M70 72 v18" fill="none" stroke-width="6"/>
      <path d="M20 62 C10 60 10 44 22 44 C22 32 36 28 42 36 C46 26 62 26 64 36 C72 30 84 38 80 48 ` +
      `C90 52 86 70 76 68 C72 76 58 78 54 72 C48 80 32 78 30 70 C22 72 16 66 20 62 Z" fill="${COULEURS_IMAGIER.blanc}"/>
      <ellipse cx="82" cy="48" rx="10" ry="13" fill="${COULEURS_IMAGIER.grisFonce}"/>` +
      `<path d="M74 40 l-8 -4" fill="none"/>` +
      `<circle cx="85" cy="45" r="2.2" fill="${COULEURS_IMAGIER.blanc}" stroke="none"/>`,
  ],
  [
    "poule",
    "poule",
    "Animaux",
    `<path d="M22 58 L8 40 L22 48 L14 30 L30 46 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<ellipse cx="46" cy="62" rx="28" ry="22" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="70" cy="38" r="12" fill="${COULEURS_IMAGIER.blanc}"/>
      <path d="M61 28 q1 -9 6 -3 q3 -9 7 -1 q5 -6 6 3 Z" fill="${COULEURS_IMAGIER.rouge}"/>` +
      `<path d="M81 35 L91 39 L81 43 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<path d="M78 46 q3 9 -3 7 Z" fill="${COULEURS_IMAGIER.rouge}"/>
      <circle cx="72" cy="35" r="2.2" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M34 60 q12 -10 24 0 q-12 10 -24 0" fill="${COULEURS_IMAGIER.grisPlume}"/>` +
      `<path d="M40 84 v9 M54 84 v9 M36 93 h8 M50 93 h8" fill="none" stroke="${COULEURS_IMAGIER.ocre}"/>`,
  ],
  [
    "lion",
    "lion",
    "Animaux",
    `<path d="M50 6 L58 16 L70 10 L72 22 L86 22 L80 34 L92 42 L82 50 L92 58 L80 66 L86 78 L72 78 ` +
      `L70 90 L58 84 L50 94 L42 84 L30 90 L28 78 L14 78 L20 66 L8 58 L18 50 L8 42 L20 34 L14 22 L28 22 L30 10 ` +
      `L42 16 Z" fill="${COULEURS_IMAGIER.ocre}"/>
      <circle cx="32" cy="30" r="7" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<circle cx="68" cy="30" r="7" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<circle cx="50" cy="52" r="26" fill="${COULEURS_IMAGIER.jaune}"/>
      <circle cx="41" cy="46" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="59" cy="46" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M45 56 h10 l-5 6 Z" fill="${COULEURS_IMAGIER.brun}"/>` +
      `<path d="M50 62 v4 M50 66 q-5 4 -9 0 M50 66 q5 4 9 0" fill="none" stroke-width="2"/>`,
  ],
  [
    "hibou",
    "hibou",
    "Animaux",
    `<path d="M24 30 L28 12 L40 24 C46 22 54 22 60 24 L72 12 L76 30 C85 44 82 76 70 86 C60 92 40 92 30 86 ` +
      `C18 76 15 44 24 30 Z" fill="${COULEURS_IMAGIER.brunClair}"/>
      <ellipse cx="50" cy="68" rx="16" ry="17" fill="${COULEURS_IMAGIER.beigeRose}"/>` +
      `<circle cx="38" cy="42" r="11" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="62" cy="42" r="11" fill="${COULEURS_IMAGIER.blanc}"/>
      <circle cx="38" cy="42" r="5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="62" cy="42" r="5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M45 51 L55 51 L50 59 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<path d="M42 64 q3 3 6 0 M52 64 q3 3 6 0 M47 72 q3 3 6 0" fill="none" stroke-width="2"/>`,
  ],
  [
    "canard",
    "canard",
    "Animaux",
    `<path d="M12 60 C12 46 26 44 36 48 L62 48 C80 48 88 58 84 70 C80 82 60 86 40 84 C24 82 12 74 12 60 Z" ` +
      `fill="${COULEURS_IMAGIER.jaune}"/><circle cx="66" cy="32" r="14" fill="${COULEURS_IMAGIER.jaune}"/>
      <path d="M78 33 C86 31 95 33 95 38 C90 42 84 42 78 40 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<circle cx="69" cy="28" r="2.6" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M28 60 C38 52 56 54 60 64 C50 70 36 68 28 60 Z" fill="${COULEURS_IMAGIER.jauneSoutenu}"/>`,
  ],
  [
    "abeille",
    "abeille",
    "Animaux",
    `<ellipse cx="42" cy="30" rx="11" ry="16" fill="${COULEURS_IMAGIER.bleuGlace}" transform="rotate(-20 42 30)"/>` +
      `<ellipse cx="60" cy="30" rx="11" ry="16" fill="${COULEURS_IMAGIER.bleuGlace}" transform="rotate(20 60 30)"/>
      <path d="M80 60 L92 60 L80 66 Z" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<ellipse cx="52" cy="60" rx="30" ry="20" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M46 42 q-5 18 0 36 M62 42 q-5 18 0 36" fill="none" stroke-width="7"/>
      <circle cx="22" cy="58" r="11" fill="${COULEURS_IMAGIER.grisFonce}"/>` +
      `<circle cx="18" cy="55" r="2.4" fill="${COULEURS_IMAGIER.blanc}" stroke="none"/>` +
      `<path d="M18 48 q-4 -10 -10 -12 M24 48 q2 -10 8 -13" fill="none" stroke-width="2"/>`,
  ],
  [
    "vache",
    "vache",
    "Animaux",
    `<path d="M26 30 C16 26 10 30 8 36 C16 40 24 38 30 36 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M74 30 C84 26 90 30 92 36 C84 40 76 38 70 36 Z" fill="${COULEURS_IMAGIER.blanc}"/>
      <path d="M34 26 C30 18 32 12 36 10 M66 26 C70 18 68 12 64 10" fill="none" stroke-width="4"/>` +
      `<path d="M28 34 C28 18 72 18 72 34 L70 60 L30 60 Z" fill="${COULEURS_IMAGIER.blanc}"/>
      <path d="M44 22 C52 24 56 32 50 40 C42 40 38 30 44 22 Z" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<ellipse cx="50" cy="68" rx="22" ry="15" fill="${COULEURS_IMAGIER.roseClair}"/>
      <ellipse cx="42" cy="68" rx="3" ry="4" fill="${COULEURS_IMAGIER.trait}" stroke="none"/>` +
      `<ellipse cx="58" cy="68" rx="3" ry="4" fill="${COULEURS_IMAGIER.trait}" stroke="none"/>` +
      `<circle cx="38" cy="44" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="62" cy="44" r="3" fill="${COULEURS_IMAGIER.trait}"/>`,
  ],
  [
    "mouche",
    "mouche",
    "Animaux",
    `<ellipse cx="38" cy="34" rx="12" ry="18" fill="${COULEURS_IMAGIER.bleuGlace}" transform="rotate(-35 38 34)"/>` +
      `<ellipse cx="62" cy="34" rx="12" ry="18" fill="${COULEURS_IMAGIER.bleuGlace}" transform="rotate(35 62 34)"/>
      <path d="M38 62 l-14 8 M38 70 l-12 14 M62 62 l14 8 M62 70 l12 14" fill="none" stroke-width="2.4"/>` +
      `<ellipse cx="50" cy="64" rx="13" ry="20" fill="${COULEURS_IMAGIER.grisFonce}"/>
      <circle cx="50" cy="40" r="10" fill="${COULEURS_IMAGIER.grisFonce}"/>` +
      `<circle cx="44" cy="38" r="4.5" fill="${COULEURS_IMAGIER.rouge}"/>` +
      `<circle cx="56" cy="38" r="4.5" fill="${COULEURS_IMAGIER.rouge}"/>`,
  ],
  /* ---------- nature ---------- */
  [
    "soleil",
    "soleil",
    "Nature",
    `<path d="M50 6 v14 M50 80 v14 M6 50 h14 M80 50 h14 M19 19 l10 10 M71 71 l10 10 M81 19 l-10 10 M29 71 l-10 10" ` +
      `fill="none" stroke="${COULEURS_IMAGIER.ocre}" stroke-width="5"/>
      <circle cx="50" cy="50" r="22" fill="${COULEURS_IMAGIER.jaune}"/>`,
  ],
  [
    "lune",
    "lune",
    "Nature",
    `<path d="M58 10 A40 40 0 1 0 90 70 A32 32 0 1 1 58 10 Z" ` + `fill="${COULEURS_IMAGIER.jaune}"/>`,
  ],
  [
    "etoile",
    "étoile",
    "Nature",
    `<path d="M50 8 L61 38 L93 39 L68 58 L77 89 L50 71 L23 89 L32 58 L7 39 L39 38 Z" ` +
      `fill="${COULEURS_IMAGIER.jaune}"/>`,
  ],
  [
    "nuage",
    "nuage",
    "Nature",
    `<path d="M24 74 C10 74 8 56 22 54 C20 40 36 34 44 42 C48 26 72 26 74 42 C88 40 94 56 84 64 ` +
      `C88 72 82 76 76 74 Z" fill="${COULEURS_IMAGIER.nuage}"/>`,
  ],
  [
    "pluie",
    "pluie",
    "Nature",
    `<path d="M24 56 C10 56 8 38 22 36 C20 22 36 16 44 24 C48 8 72 8 74 24 C88 22 94 38 84 46 C88 54 82 58 76 56 Z" ` +
      `fill="${COULEURS_IMAGIER.nuageDePluie}"/>
      <path d="M30 68 l-4 10 M48 68 l-4 10 M66 68 l-4 10 M38 82 l-4 10 M56 82 l-4 10" fill="none" ` +
      `stroke="${COULEURS_IMAGIER.bleu}" stroke-width="4"/>`,
  ],
  [
    "flocon",
    "flocon",
    "Nature",
    `<path d="M50 8 v84 M14 29 l72 42 M14 71 l72 -42 M42 14 l8 8 8 -8 M42 86 l8 -8 8 8 ` +
      `M14 39 l11 -2 -3 -11 M86 61 l-11 2 3 11 M14 61 l11 2 -3 11 M86 39 l-11 -2 3 -11" fill="none" ` +
      `stroke="${COULEURS_IMAGIER.bleu}" stroke-width="4"/>`,
  ],
  [
    "arbre",
    "arbre",
    "Nature",
    `<path d="M44 92 L46 58 L54 58 L56 92 Z" fill="${COULEURS_IMAGIER.brunClair}"/>` +
      `<path d="M50 8 C70 8 84 22 82 38 C92 48 84 66 70 64 C62 74 38 74 30 64 C16 66 8 48 18 38 C16 22 30 8 50 8 Z" ` +
      `fill="${COULEURS_IMAGIER.vert}"/>`,
  ],
  [
    "sapin",
    "sapin",
    "Nature",
    `<rect x="44" y="78" width="12" height="14" fill="${COULEURS_IMAGIER.brunClair}"/>` +
      `<path d="M50 6 L70 34 L60 34 L78 56 L66 56 L86 80 L14 80 L34 56 L22 56 L40 34 L30 34 Z" ` +
      `fill="${COULEURS_IMAGIER.vertFonce}"/>`,
  ],
  [
    "fleur",
    "fleur",
    "Nature",
    `<path d="M50 56 V94" fill="none" stroke="${COULEURS_IMAGIER.vertFonce}" stroke-width="4"/>` +
      `<path d="M50 80 C40 70 26 72 24 78 C32 86 44 84 50 80 Z M50 74 C60 64 74 66 76 72 C68 80 56 78 50 74 Z" ` +
      `fill="${COULEURS_IMAGIER.vert}"/>
      <circle cx="50" cy="18" r="11" fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<circle cx="68" cy="30" r="11" fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<circle cx="62" cy="50" r="11" fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<circle cx="38" cy="50" r="11" fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<circle cx="32" cy="30" r="11" fill="${COULEURS_IMAGIER.roseClair}"/>
      <circle cx="50" cy="35" r="10" fill="${COULEURS_IMAGIER.jaune}"/>`,
  ],
  [
    "feuille",
    "feuille",
    "Nature",
    `<path d="M14 86 C10 46 40 12 88 12 C88 60 54 92 14 86 Z" fill="${COULEURS_IMAGIER.vert}"/>` +
      `<path d="M8 92 L64 36 M30 70 h-12 M30 70 v-14 M44 56 h-14 M44 56 v-16 M58 42 h-12 M58 42 v-14" fill="none" ` +
      `stroke-width="2.4"/>`,
  ],
  [
    "caillou",
    "caillou",
    "Nature",
    `<path d="M14 72 C10 56 22 40 40 38 C54 30 76 34 84 50 C92 64 84 80 66 80 L26 82 C18 82 15 78 14 72 Z" ` +
      `fill="${COULEURS_IMAGIER.grisClair}"/>` +
      `<path d="M34 52 q6 -4 12 -2 M60 60 q8 -2 12 4" fill="none" stroke-width="2"/>`,
  ],
  [
    "champignon",
    "champignon",
    "Nature",
    `<path d="M38 52 L36 88 C36 92 64 92 64 88 L62 52 Z" fill="${COULEURS_IMAGIER.beige}"/>` +
      `<path d="M8 54 C8 26 28 12 50 12 C72 12 92 26 92 54 Z" fill="${COULEURS_IMAGIER.rouge}"/>
      <circle cx="30" cy="36" r="6" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="54" cy="26" r="6" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="72" cy="42" r="5" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="46" cy="44" r="4" fill="${COULEURS_IMAGIER.blanc}"/>`,
  ],
  /* ---------- fruits, légumes, aliments ---------- */
  [
    "pomme",
    "pomme",
    "Aliments",
    `<path d="M50 30 C36 18 12 26 14 52 C16 78 34 94 50 86 C66 94 84 78 86 52 C88 26 64 18 50 30 Z" ` +
      `fill="${COULEURS_IMAGIER.corail}"/><path d="M50 30 C50 20 52 14 56 8" fill="none"/>
      <path d="M54 18 C62 8 76 10 78 14 C72 22 60 22 54 18 Z" fill="${COULEURS_IMAGIER.vert}"/>`,
  ],
  [
    "poire",
    "poire",
    "Aliments",
    `<path d="M50 18 C40 18 38 30 38 40 C24 50 20 70 30 82 C38 92 62 92 70 82 C80 70 76 50 62 40 ` +
      `C62 30 60 18 50 18 Z" fill="${COULEURS_IMAGIER.vertPoire}"/><path d="M50 18 C50 12 52 8 56 4" fill="none"/>
      <path d="M54 12 C60 4 72 6 74 10 C68 16 58 16 54 12 Z" fill="${COULEURS_IMAGIER.vert}"/>`,
  ],
  [
    "banane",
    "banane",
    "Aliments",
    `<path d="M14 26 C16 64 46 86 86 70 C88 66 86 62 82 62 C52 70 30 52 26 24 Z" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M12 24 L18 16 L26 22" fill="${COULEURS_IMAGIER.brun}"/>` +
      `<path d="M82 62 L90 68" fill="none" stroke-width="4"/>`,
  ],
  [
    "carotte",
    "carotte",
    "Aliments",
    `<path d="M40 30 L60 30 C62 50 54 76 50 92 C46 76 38 50 40 30 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<path d="M44 46 h6 M48 60 h6 M46 74 h5" fill="none" stroke-width="2"/>
      <path d="M50 30 C44 18 36 14 32 6 M50 30 C50 18 50 10 50 4 M50 30 C56 18 64 14 68 6" fill="none" ` +
      `stroke="${COULEURS_IMAGIER.vertFonce}" stroke-width="4"/>`,
  ],
  [
    "cerise",
    "cerises",
    "Aliments",
    `<path d="M32 66 C36 40 50 20 62 10 C64 30 66 48 70 62" fill="none" stroke="${COULEURS_IMAGIER.vertFonce}" ` +
      `stroke-width="3"/><path d="M62 10 C70 8 80 12 82 18 C74 22 66 18 62 10 Z" fill="${COULEURS_IMAGIER.vert}"/>
      <circle cx="30" cy="74" r="15" fill="${COULEURS_IMAGIER.rougeCerise}"/>` +
      `<circle cx="70" cy="72" r="15" fill="${COULEURS_IMAGIER.rougeCerise}"/>` +
      `<path d="M24 68 q3 -4 7 -3 M64 66 q3 -4 7 -3" fill="none" stroke="${COULEURS_IMAGIER.blanc}" ` +
      `stroke-width="2.4"/>`,
  ],
  [
    "tomate",
    "tomate",
    "Aliments",
    `<circle cx="50" cy="56" r="34" fill="${COULEURS_IMAGIER.rouge}"/>` +
      `<path d="M50 26 L42 16 L48 26 L36 26 L46 32 L40 40 L50 34 L60 40 L54 32 L64 26 L52 26 L58 16 Z" ` +
      `fill="${COULEURS_IMAGIER.vertFonce}"/>`,
  ],
  [
    "pain",
    "pain",
    "Aliments",
    `<path d="M8 62 C4 52 18 38 50 34 C82 30 98 42 92 54 C88 64 70 70 48 72 C26 74 12 70 8 62 Z" ` +
      `fill="${COULEURS_IMAGIER.croute}"/><path d="M24 50 l8 8 M40 44 l8 8 M56 40 l8 8 M72 38 l8 8" fill="none"/>`,
  ],
  [
    "fromage",
    "fromage",
    "Aliments",
    `<path d="M8 74 L8 52 L90 34 L90 74 Z" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M8 52 L60 30 L90 34" fill="${COULEURS_IMAGIER.jaunePale}"/>` +
      `<circle cx="26" cy="62" r="5" fill="${COULEURS_IMAGIER.jauneFonce}"/>` +
      `<circle cx="52" cy="58" r="6" fill="${COULEURS_IMAGIER.jauneFonce}"/>` +
      `<circle cx="76" cy="64" r="4" fill="${COULEURS_IMAGIER.jauneFonce}"/>` +
      `<circle cx="64" cy="48" r="3" fill="${COULEURS_IMAGIER.jauneFonce}"/>`,
  ],
  [
    "lait",
    "lait",
    "Aliments",
    `<path d="M38 8 h24 v12 l8 10 V92 H30 V30 l8 -10 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M30 46 H70 V72 H30 Z" fill="${COULEURS_IMAGIER.bleuCiel}"/><path d="M38 20 h24" fill="none"/>`,
  ],
  [
    "oeuf",
    "œuf",
    "Aliments",
    `<path d="M50 10 C30 10 18 44 18 62 C18 80 32 92 50 92 C68 92 82 80 82 62 C82 44 70 10 50 10 Z" ` +
      `fill="${COULEURS_IMAGIER.beige}"/>`,
  ],
  [
    "verre",
    "verre d'eau",
    "Aliments",
    `<path d="M26 12 H74 L66 90 H34 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M29 38 H71 L66 90 H34 Z" fill="${COULEURS_IMAGIER.bleuCiel}"/>`,
  ],
  [
    "gateau",
    "gâteau",
    "Aliments",
    `<path d="M14 52 H86 V86 H14 Z" fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<path d="M14 52 C20 62 26 62 32 52 C38 62 44 62 50 52 C56 62 62 62 68 52 C74 62 80 62 86 52" ` +
      `fill="${COULEURS_IMAGIER.blanc}"/>
      <rect x="47" y="30" width="6" height="22" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<path d="M50 14 C44 22 46 28 50 28 C54 28 56 22 50 14 Z" fill="${COULEURS_IMAGIER.orange}"/>` +
      `<path d="M14 72 H86" fill="none"/>`,
  ],
  [
    "bonbon",
    "bonbon",
    "Aliments",
    `<path d="M30 50 L10 34 L12 66 Z M70 50 L90 34 L88 66 Z" fill="${COULEURS_IMAGIER.violet}"/>` +
      `<ellipse cx="50" cy="50" rx="22" ry="16" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<path d="M40 38 q6 12 0 24 M54 36 q6 14 0 28" fill="none" stroke="${COULEURS_IMAGIER.blanc}" stroke-width="3"/>`,
  ],
  /* ---------- maison, école, objets ---------- */
  [
    "maison",
    "maison",
    "Objets",
    `<path d="M18 48 H82 V90 H18 Z" fill="${COULEURS_IMAGIER.beige}"/>` +
      `<path d="M10 50 L50 14 L90 50 Z" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<path d="M42 90 V66 H58 V90" fill="${COULEURS_IMAGIER.brunClair}"/>` +
      `<rect x="24" y="58" width="12" height="12" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<rect x="64" y="58" width="12" height="12" fill="${COULEURS_IMAGIER.bleuCiel}"/>`,
  ],
  [
    "voiture",
    "voiture",
    "Objets",
    `<path d="M8 70 V56 C8 52 12 50 16 50 L26 50 L36 34 H66 L78 50 H86 C90 50 92 54 92 58 V70 Z" ` +
      `fill="${COULEURS_IMAGIER.corail}"/>` +
      `<path d="M40 38 H50 V50 H31 Z M55 38 H64 L73 50 H55 Z" fill="${COULEURS_IMAGIER.bleuGlace}"/>
      <circle cx="28" cy="72" r="10" fill="${COULEURS_IMAGIER.grisFonce}"/>` +
      `<circle cx="72" cy="72" r="10" fill="${COULEURS_IMAGIER.grisFonce}"/>` +
      `<circle cx="28" cy="72" r="3.5" fill="${COULEURS_IMAGIER.grisPale}" stroke="none"/>` +
      `<circle cx="72" cy="72" r="3.5" fill="${COULEURS_IMAGIER.grisPale}" stroke="none"/>`,
  ],
  [
    "velo",
    "vélo",
    "Objets",
    `<circle cx="24" cy="66" r="18" fill="none"/><circle cx="76" cy="66" r="18" fill="none"/>` +
      `<path d="M24 66 L40 40 H70 L76 66 M40 40 L52 66 L70 40 M52 66 H24 M36 32 H46 M70 40 L66 28 H78" fill="none" ` +
      `stroke="${COULEURS_IMAGIER.bleu}" stroke-width="4"/>
      <circle cx="52" cy="66" r="4" fill="${COULEURS_IMAGIER.grisFonce}"/>`,
  ],
  [
    "bateau",
    "bateau",
    "Objets",
    `<path d="M10 66 H90 L76 86 H24 Z" fill="${COULEURS_IMAGIER.brunClair}"/><path d="M50 10 V66" fill="none"/>` +
      `<path d="M54 14 L84 58 H54 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M46 22 L20 58 H46 Z" fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<path d="M6 92 q8 -5 16 0 q8 5 16 0 q8 -5 16 0 q8 5 16 0 q8 -5 16 0" fill="none" ` +
      `stroke="${COULEURS_IMAGIER.bleu}"/>`,
  ],
  [
    "avion",
    "avion",
    "Objets",
    `<path d="M8 50 C8 44 14 42 20 42 H80 C90 42 94 46 94 50 C94 54 90 58 80 58 H20 C14 58 8 56 8 50 Z" ` +
      `fill="${COULEURS_IMAGIER.bleuPale}"/>` +
      `<path d="M40 42 L56 14 H64 L58 42 Z M40 58 L56 86 H64 L58 58 Z" fill="${COULEURS_IMAGIER.bleuCiel}"/>
      <path d="M12 42 L6 24 H14 L24 42" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<circle cx="70" cy="50" r="2.5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="78" cy="50" r="2.5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="62" cy="50" r="2.5" fill="${COULEURS_IMAGIER.trait}"/>`,
  ],
  [
    "fusee",
    "fusée",
    "Objets",
    `<path d="M50 6 C66 18 70 40 66 70 H34 C30 40 34 18 50 6 Z" fill="${COULEURS_IMAGIER.blancCasse}"/>` +
      `<path d="M34 54 L20 74 L34 72 Z M66 54 L80 74 L66 72 Z" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<circle cx="50" cy="36" r="8" fill="${COULEURS_IMAGIER.bleuCiel}"/>
      <path d="M40 72 C40 84 50 94 50 94 C50 94 60 84 60 72 Z" fill="${COULEURS_IMAGIER.jaune}"/>`,
  ],
  [
    "ballon",
    "ballon",
    "Objets",
    `<circle cx="50" cy="50" r="38" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M50 12 C26 26 26 74 50 88 C74 74 74 26 50 12 Z" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<path d="M50 12 C40 26 40 74 50 88 C60 74 60 26 50 12 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M12 50 H88" fill="none" stroke-width="2"/>`,
  ],
  [
    "livre",
    "livre",
    "Objets",
    `<path d="M50 24 C38 16 22 16 8 20 V82 C22 78 38 78 50 86 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M50 24 C62 16 78 16 92 20 V82 C78 78 62 78 50 86 Z" fill="${COULEURS_IMAGIER.blanc}"/>
      <path d="M16 34 h24 M16 44 h24 M16 54 h24 M60 34 h24 M60 44 h24 M60 54 h24" fill="none" stroke-width="2"/>` +
      `<path d="M8 82 V88 C22 84 38 84 50 92 C62 84 78 84 92 88 V82" fill="${COULEURS_IMAGIER.bleu}"/>`,
  ],
  [
    "crayon",
    "crayon",
    "Objets",
    `<path d="M18 82 L26 62 L72 16 L84 28 L38 74 Z" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M18 82 L26 62 L38 74 Z" fill="${COULEURS_IMAGIER.beige}"/>` +
      `<path d="M18 82 L21 74 L26 79 Z" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M72 16 L78 10 C80 8 84 8 86 10 L90 14 C92 16 92 20 90 22 L84 28 Z" fill="${COULEURS_IMAGIER.rose}"/>`,
  ],
  [
    "cartable",
    "cartable",
    "Objets",
    `<path d="M36 30 V20 C36 14 64 14 64 20 V30" fill="none" stroke-width="5"/>` +
      `<rect x="12" y="30" width="76" height="58" rx="8" fill="${COULEURS_IMAGIER.bleu}"/>` +
      `<path d="M12 50 H88" fill="none"/>` +
      `<rect x="44" y="44" width="12" height="12" rx="2" fill="${COULEURS_IMAGIER.jaune}"/>`,
  ],
  [
    "ciseaux",
    "ciseaux",
    "Objets",
    `<path d="M44 52 L86 16 M56 52 L14 16" fill="none" stroke="${COULEURS_IMAGIER.grisMoyen}" stroke-width="7"/>` +
      `<circle cx="32" cy="74" r="13" fill="none" stroke="${COULEURS_IMAGIER.corail}" stroke-width="6"/>` +
      `<circle cx="68" cy="74" r="13" fill="none" stroke="${COULEURS_IMAGIER.corail}" stroke-width="6"/>` +
      `<path d="M40 64 L50 52 L60 64" fill="none" stroke="${COULEURS_IMAGIER.corail}" stroke-width="6"/>`,
  ],
  [
    "chapeau",
    "chapeau",
    "Objets",
    `<ellipse cx="50" cy="72" rx="44" ry="12" fill="${COULEURS_IMAGIER.brunClair}"/>` +
      `<path d="M26 70 C26 40 32 26 50 26 C68 26 74 40 74 70 Z" fill="${COULEURS_IMAGIER.brunClair}"/>` +
      `<path d="M27 58 C40 62 60 62 73 58 L74 66 C60 70 40 70 26 66 Z" fill="${COULEURS_IMAGIER.corail}"/>`,
  ],
  [
    "lunettes",
    "lunettes",
    "Objets",
    `<circle cx="28" cy="54" r="16" fill="${COULEURS_IMAGIER.bleuGlace}"/>` +
      `<circle cx="72" cy="54" r="16" fill="${COULEURS_IMAGIER.bleuGlace}"/>` +
      `<path d="M44 52 C48 46 52 46 56 52 M12 50 L4 36 M88 50 L96 36" fill="none"/>`,
  ],
  [
    "cle",
    "clé",
    "Objets",
    `<circle cx="28" cy="50" r="18" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<circle cx="28" cy="50" r="7" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M46 46 H90 V54 H46 Z" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M72 54 V66 H80 V54 M84 54 V62 H90 V54" fill="${COULEURS_IMAGIER.jaune}"/>`,
  ],
  [
    "parapluie",
    "parapluie",
    "Objets",
    `<path d="M50 50 V82 C50 90 38 90 38 82" fill="none" stroke-width="4"/>` +
      `<path d="M8 50 C8 24 28 10 50 10 C72 10 92 24 92 50 C86 44 78 44 71 50 C64 44 56 44 50 50 C44 44 36 44 29 50 ` +
      `C22 44 14 44 8 50 Z" fill="${COULEURS_IMAGIER.violet}"/>
      <path d="M50 10 C40 22 30 36 29 50 M50 10 C60 22 70 36 71 50" fill="none" stroke-width="2"/>`,
  ],
  [
    "tasse",
    "tasse",
    "Objets",
    `<path d="M70 42 C86 40 88 62 68 64" fill="none" stroke-width="5"/>` +
      `<path d="M18 32 H74 L68 78 H24 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M10 84 H82" fill="none" stroke-width="5"/>` +
      `<path d="M36 22 C32 16 40 12 36 6 M52 22 C48 16 56 12 52 6" fill="none" ` +
      `stroke="${COULEURS_IMAGIER.grisMoyen}" stroke-width="2.4"/>`,
  ],
  [
    "chaise",
    "chaise",
    "Objets",
    `<path d="M30 10 V92 M70 52 V92 M30 52 H74 M30 60 H74 M40 60 V92" fill="none" stroke="${COULEURS_IMAGIER.brun}" ` +
      `stroke-width="6"/><rect x="30" y="10" width="10" height="42" fill="${COULEURS_IMAGIER.brunClair}"/>`,
  ],
  [
    "table",
    "table",
    "Objets",
    `<rect x="8" y="36" width="84" height="10" rx="2" fill="${COULEURS_IMAGIER.brunClair}"/>` +
      `<path d="M16 46 V90 M84 46 V90 M28 46 V80 M72 46 V80" fill="none" stroke="${COULEURS_IMAGIER.brun}" ` +
      `stroke-width="6"/>`,
  ],
  [
    "lit",
    "lit",
    "Objets",
    `<path d="M10 30 V88 M90 50 V88" fill="none" stroke="${COULEURS_IMAGIER.brun}" stroke-width="6"/>` +
      `<rect x="10" y="56" width="80" height="16" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<rect x="14" y="44" width="22" height="12" rx="4" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M36 56 C50 46 70 48 90 50 V56 Z" fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<path d="M10 80 H90" fill="none" stroke="${COULEURS_IMAGIER.brun}" stroke-width="5"/>`,
  ],
  [
    "robe",
    "robe",
    "Objets",
    `<path d="M38 10 L44 12 C46 18 54 18 56 12 L62 10 L66 34 L58 40 L84 88 H16 L42 40 L34 34 Z" ` +
      `fill="${COULEURS_IMAGIER.roseClair}"/>` +
      `<path d="M42 40 H58" fill="none"/><circle cx="50" cy="62" r="3" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="38" cy="78" r="3" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="62" cy="76" r="3" fill="${COULEURS_IMAGIER.blanc}"/>`,
  ],
  [
    "chaussure",
    "chaussure",
    "Objets",
    `<path d="M14 46 L14 76 H90 C92 66 84 60 70 58 L50 46 C46 52 30 54 26 46 Z" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<path d="M14 76 V84 H90 V76" fill="${COULEURS_IMAGIER.grisFonce}"/>` +
      `<path d="M38 52 l6 6 M46 50 l6 6" fill="none" stroke="${COULEURS_IMAGIER.blanc}" stroke-width="2.4"/>`,
  ],
  [
    "robot",
    "robot",
    "Objets",
    `<path d="M50 6 V18" fill="none"/><circle cx="50" cy="6" r="4" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<rect x="28" y="18" width="44" height="30" rx="6" fill="${COULEURS_IMAGIER.grisClair}"/>` +
      `<circle cx="40" cy="32" r="5" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<circle cx="60" cy="32" r="5" fill="${COULEURS_IMAGIER.bleuCiel}"/>
      <path d="M40 42 h20" fill="none"/><rect x="24" y="52" width="52" height="34" rx="4" ` +
      `fill="${COULEURS_IMAGIER.grisClair}"/>` +
      `<path d="M24 60 H12 V78 M76 60 H88 V78" fill="none" stroke-width="5"/>` +
      `<rect x="38" y="60" width="24" height="12" rx="2" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M36 86 V96 M64 86 V96" fill="none" stroke-width="6"/>`,
  ],
  [
    "savon",
    "savon",
    "Objets",
    `<rect x="12" y="50" width="62" height="34" rx="12" fill="${COULEURS_IMAGIER.vertEau}"/>` +
      `<circle cx="74" cy="30" r="10" fill="${COULEURS_IMAGIER.bleuGlace}"/>` +
      `<circle cx="56" cy="22" r="6" fill="${COULEURS_IMAGIER.bleuGlace}"/>` +
      `<circle cx="86" cy="12" r="5" fill="${COULEURS_IMAGIER.bleuGlace}"/>` +
      `<path d="M24 60 q8 -4 16 0" fill="none" stroke="${COULEURS_IMAGIER.blanc}" stroke-width="3"/>`,
  ],
  [
    "pont",
    "pont",
    "Objets",
    `<path d="M4 40 H96 V54 H4 Z" fill="${COULEURS_IMAGIER.grisClair}"/>` +
      `<path d="M10 54 V90 H24 C24 72 36 62 50 62 C64 62 76 72 76 90 H90 V54 Z" ` +
      `fill="${COULEURS_IMAGIER.grisClair}"/>` +
      `<path d="M4 92 q8 -5 16 0 q8 5 16 0 q8 -5 16 0 q8 5 16 0 q8 -5 16 0 q8 5 16 0" fill="none" ` +
      `stroke="${COULEURS_IMAGIER.bleu}"/>`,
  ],
  [
    "roue",
    "roue",
    "Objets",
    `<circle cx="50" cy="50" r="40" fill="${COULEURS_IMAGIER.grisFonce}"/>` +
      `<circle cx="50" cy="50" r="28" fill="${COULEURS_IMAGIER.grisPale}"/>` +
      `<circle cx="50" cy="50" r="6" fill="${COULEURS_IMAGIER.grisMoyen}"/>` +
      `<path d="M50 22 V44 M50 56 V78 M22 50 H44 M56 50 H78" fill="none" stroke-width="3"/>`,
  ],
  [
    "ampoule",
    "ampoule",
    "Objets",
    `<path d="M38 68 C38 58 22 50 22 34 C22 18 36 8 50 8 C64 8 78 18 78 34 C78 50 62 58 62 68 Z" ` +
      `fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M38 68 H62 V86 C62 90 38 90 38 86 Z" fill="${COULEURS_IMAGIER.grisClair}"/>` +
      `<path d="M38 74 H62 M38 80 H62" fill="none" stroke-width="2"/>` +
      `<path d="M44 66 V46 L50 40 L56 46 V66" fill="none" stroke-width="2"/>`,
  ],
  [
    "drapeau",
    "drapeau de la France",
    "Objets",
    `<path d="M14 8 V94" fill="none" stroke-width="5"/>` +
      `<rect x="16" y="12" width="24" height="44" fill="${COULEURS_IMAGIER.bleuDuDrapeau}"/>` +
      `<rect x="40" y="12" width="24" height="44" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<rect x="64" y="12" width="24" height="44" fill="${COULEURS_IMAGIER.rouge}"/>`,
  ],
  [
    "glacon",
    "glaçon",
    "Nature",
    `<path d="M24 36 L54 24 L80 38 L80 70 L50 84 L24 70 Z" fill="${COULEURS_IMAGIER.bleuGlace}"/>` +
      `<path d="M24 36 L50 48 L80 38 M50 48 V84" fill="none"/>` +
      `<path d="M34 46 l8 4 M62 50 l8 -4" fill="none" stroke="${COULEURS_IMAGIER.blanc}" stroke-width="3"/>`,
  ],
  [
    "horloge",
    "horloge",
    "Objets",
    `<circle cx="50" cy="50" r="40" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<path d="M50 18 v6 M50 76 v6 M18 50 h6 M76 50 h6" fill="none" stroke-width="3"/>` +
      `<path d="M50 50 V28 M50 50 L66 60" fill="none" stroke-width="4.5"/>` +
      `<circle cx="50" cy="50" r="3" fill="${COULEURS_IMAGIER.trait}"/>`,
  ],
  /* ---------- le corps ---------- */
  [
    "main",
    "main",
    "Corps",
    `<rect x="8" y="42" width="11" height="30" rx="5.5" fill="${COULEURS_IMAGIER.peau}" ` +
      `transform="rotate(-38 13 57)"/>` +
      `<rect x="27" y="18" width="11" height="40" rx="5.5" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<rect x="39" y="10" width="11" height="46" rx="5.5" fill="${COULEURS_IMAGIER.peau}"/>
      <rect x="51" y="13" width="11" height="44" rx="5.5" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<rect x="63" y="22" width="10" height="36" rx="5" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<path d="M26 54 C26 48 74 48 74 54 V74 C74 84 66 90 56 90 H42 C32 90 26 84 26 74 Z" ` +
      `fill="${COULEURS_IMAGIER.peau}"/>
      <rect x="28" y="47" width="44" height="10" fill="${COULEURS_IMAGIER.peau}" stroke="none"/>`,
  ],
  [
    "pied",
    "pied",
    "Corps",
    `<path d="M36 40 C22 46 22 72 27 85 C32 97 52 97 57 85 C61 73 59 62 64 52 C68 42 58 34 36 40 Z" ` +
      `fill="${COULEURS_IMAGIER.peau}"/>` +
      `<circle cx="30" cy="29" r="7.5" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<circle cx="43" cy="21" r="6" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<circle cx="54" cy="20" r="5" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<circle cx="63" cy="25" r="4.5" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<circle cx="70" cy="33" r="4" fill="${COULEURS_IMAGIER.peau}"/>`,
  ],
  [
    "bouche",
    "bouche",
    "Corps",
    `<path d="M8 50 C22 30 40 34 50 40 C60 34 78 30 92 50 C78 76 22 76 8 50 Z" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<path d="M8 50 C30 56 70 56 92 50" fill="none"/>` +
      `<path d="M28 54 H72 C66 60 34 60 28 54 Z" fill="${COULEURS_IMAGIER.blanc}"/>`,
  ],
  [
    "oreille",
    "oreille",
    "Corps",
    `<path d="M34 76 C22 58 22 30 44 16 C64 6 84 20 80 44 C78 58 64 62 62 76 C60 90 40 92 34 76 Z" ` +
      `fill="${COULEURS_IMAGIER.peau}"/><path d="M48 66 C44 52 50 40 60 38 C68 38 70 48 64 54" fill="none"/>`,
  ],
  [
    "oeil",
    "œil",
    "Corps",
    `<path d="M6 50 C24 24 76 24 94 50 C76 76 24 76 6 50 Z" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="50" cy="50" r="17" fill="${COULEURS_IMAGIER.bleuMoyen}"/>` +
      `<circle cx="50" cy="50" r="7.5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="55" cy="45" r="3" fill="${COULEURS_IMAGIER.blanc}" stroke="none"/>`,
  ],
  [
    "nez",
    "nez",
    "Corps",
    `<path d="M52 10 C50 34 40 52 30 66 C26 74 34 80 42 78 C46 84 58 84 62 78 C70 80 76 72 70 64 ` +
      `C64 54 60 34 58 10" fill="${COULEURS_IMAGIER.peau}"/>` +
      `<path d="M42 78 C44 72 48 72 50 76 M62 78 C60 72 56 72 54 76" fill="none" stroke-width="2.4"/>`,
  ],
  /* ---------- émotions (EMC) ---------- */
  [
    "joie",
    "la joie",
    "Émotions",
    `<circle cx="50" cy="50" r="42" fill="${COULEURS_IMAGIER.jaune}"/>` +
      `<path d="M30 40 q6 -8 12 0 M58 40 q6 -8 12 0" fill="none" stroke-width="4"/>` +
      `<path d="M26 56 C32 76 68 76 74 56 Z" fill="${COULEURS_IMAGIER.blanc}"/>`,
  ],
  [
    "tristesse",
    "la tristesse",
    "Émotions",
    `<circle cx="50" cy="50" r="42" fill="${COULEURS_IMAGIER.bleuCiel}"/>` +
      `<circle cx="36" cy="42" r="4" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="64" cy="42" r="4" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<path d="M28 34 l12 -4 M72 34 l-12 -4 M34 72 C40 62 60 62 66 72" fill="none" stroke-width="4"/>
      <path d="M36 50 C33 56 34 60 37 60 C40 60 41 56 36 50 Z" fill="${COULEURS_IMAGIER.bleu}" stroke-width="1.6"/>`,
  ],
  [
    "colere",
    "la colère",
    "Émotions",
    `<circle cx="50" cy="50" r="42" fill="${COULEURS_IMAGIER.corail}"/>` +
      `<path d="M26 32 l16 8 M74 32 l-16 8 M32 70 C40 62 60 62 68 70" fill="none" stroke-width="4"/>` +
      `<circle cx="38" cy="46" r="4" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="62" cy="46" r="4" fill="${COULEURS_IMAGIER.trait}"/>`,
  ],
  [
    "peur",
    "la peur",
    "Émotions",
    `<circle cx="50" cy="50" r="42" fill="${COULEURS_IMAGIER.violet}"/>` +
      `<circle cx="36" cy="42" r="8" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="64" cy="42" r="8" fill="${COULEURS_IMAGIER.blanc}"/>` +
      `<circle cx="36" cy="42" r="3" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="64" cy="42" r="3" fill="${COULEURS_IMAGIER.trait}"/>
      <path d="M28 28 l12 4 M72 28 l-12 4" fill="none" stroke-width="3"/>` +
      `<path d="M34 70 q4 -6 8 0 q4 6 8 0 q4 -6 8 0 q4 6 8 0" fill="none" stroke-width="3"/>`,
  ],
  [
    "surprise",
    "la surprise",
    "Émotions",
    `<circle cx="50" cy="50" r="42" fill="${COULEURS_IMAGIER.peche}"/>` +
      `<path d="M28 28 q8 -8 16 0 M56 28 q8 -8 16 0" fill="none" stroke-width="3"/>` +
      `<circle cx="36" cy="42" r="5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<circle cx="64" cy="42" r="5" fill="${COULEURS_IMAGIER.trait}"/>` +
      `<ellipse cx="50" cy="68" rx="8" ry="11" fill="${COULEURS_IMAGIER.trait}"/>`,
  ],
  [
    "degout",
    "le dégoût",
    "Émotions",
    `<circle cx="50" cy="50" r="42" fill="${COULEURS_IMAGIER.vertClair}"/>` +
      `<path d="M28 40 h14 M58 40 h14 M30 32 l12 4 M70 32 l-12 4" fill="none" stroke-width="4"/>` +
      `<path d="M30 68 C38 60 44 74 52 66 C58 60 64 70 70 64" fill="none" stroke-width="4"/>
      <path d="M58 68 C60 78 66 80 68 72 Z" fill="${COULEURS_IMAGIER.corail}"/>`,
  ],
];

export { COULEURS_IMAGIER, IMAGIER_LISTE };
