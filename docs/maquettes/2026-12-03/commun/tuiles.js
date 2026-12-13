/* Tuiles illustrées de Glacis, recopiées de src/coeur/icones-illustrees.js le 2 décembre 2026, pour les maquettes
   seulement (une maquette ne charge pas le programme de Glacis). Dans Glacis, ne jamais recopier : employer
   tuileIllustree() et ICONES_ILLUSTREES. Chaque entrée : { fond: [haut, bas] du dégradé, dessin: SVG sur une grille de 64 }. */
const TUILES_GLACIS = {
  accueil: {
    fond: ["#e3f0ff", "#b4d4fb"],
    dessin:
      '<rect x="14" y="30" width="36" height="34" rx="7" fill="#fff1c9"/><rect x="14" y="30" width="36" height="6" rx="0" fill="#b9763a" fill-opacity=".16"/><path d="M25.5 64V47a6.5 6.5 0 0 1 13 0V64Z" fill="#2f80e8"/><circle cx="35.6" cy="54" r="1.3" fill="#fbc531"/><path d="M12 31 32 15l20 16Z" fill="#d9382f" stroke="#d9382f" stroke-width="13" stroke-linejoin="round"/><path d="M-2 56q17-4.5 34-1t34-1V70H-2Z" fill="#35b06a"/>',
  },
  rituels: {
    fond: ["#e8702a", "#c4421a"],
    dessin:
      '<path d="M32 15v-6M17.2 22.2l-4.3-4.3M46.8 22.2l4.3-4.3M10 38H4.5M54 38h5.5" fill="none" stroke="#fffdf9" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="41" r="14" fill="#fffdf9"/><path d="M0 43c9-5 19-5 32 0s23 5 32 0v21H0Z" fill="#7a2a12"/>',
  },
  tableau: {
    fond: ["#cf9153", "#a86a34"],
    dessin:
      '<rect x="6" y="7" width="52" height="41" rx="4" fill="#2c6a55"/><path d="M13 20q3.5-6.5 7 0t7 0 7 0" fill="none" stroke="#fffdf9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".92"/><path d="M13 30h23M13 38h14" fill="none" stroke="#fffdf9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".55"/><path d="M43 23l3.4 3.6 6-7.4" fill="none" stroke="#fbc531" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="6" y="50.5" width="52" height="5" rx="2.5" fill="#7f4f22"/><rect x="13" y="47.6" width="9" height="3.4" rx="1.2" fill="#fffdf9"/><rect x="25" y="47.6" width="6" height="3.4" rx="1.2" fill="#fbc531"/><rect x="41" y="46" width="11" height="5" rx="1.6" fill="#27323d"/>',
  },
  explorer: {
    fond: ["#ffffff", "#e9edf2"],
    dessin:
      '<rect x="10.5" y="10.5" width="12" height="12" rx="3.6" fill="#ef5148"/><rect x="26" y="10.5" width="12" height="12" rx="3.6" fill="#f6902c"/><rect x="41.5" y="10.5" width="12" height="12" rx="3.6" fill="#fbc531"/><rect x="10.5" y="26" width="12" height="12" rx="3.6" fill="#35b06a"/><rect x="26" y="26" width="12" height="12" rx="3.6" fill="#1fb5a8"/><rect x="41.5" y="26" width="12" height="12" rx="3.6" fill="#2f80e8"/><rect x="10.5" y="41.5" width="12" height="12" rx="3.6" fill="#5a63d8"/><rect x="26" y="41.5" width="12" height="12" rx="3.6" fill="#8f5cd6"/><rect x="41.5" y="41.5" width="12" height="12" rx="3.6" fill="#ea5b9c"/>',
  },
  eleves: {
    fond: ["#fff4c7", "#ffdf85"],
    dessin:
      '<circle cx="13.5" cy="31" r="6.8" fill="#ef5148"/><path d="M2 64V53a11.5 10.5 0 0 1 23 0v11Z" fill="#ef5148"/><circle cx="50.5" cy="31" r="6.8" fill="#1f9a58"/><path d="M39 64V53a11.5 10.5 0 0 1 23 0v11Z" fill="#1f9a58"/><circle cx="32" cy="24" r="10.6" fill="#ffe9a3"/><path d="M14.5 64V50.5a17.5 15.5 0 0 1 35 0V64Z" fill="#ffe9a3"/><circle cx="32" cy="24" r="8.4" fill="#2f80e8"/><path d="M17 64V50.5a15 13.2 0 0 1 30 0V64Z" fill="#2f80e8"/>',
  },
  preparer: {
    fond: ["#fff8ea", "#f3e2c1"],
    dessin:
      '<rect x="9" y="9" width="34" height="46" rx="5" fill="#ef5148"/><path d="M14 9h2.5v46H14a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5Z" fill="#c23d2c"/><rect x="21.5" y="17" width="16.5" height="11" rx="2.2" fill="#fffdf9"/><path d="M24.6 21h10.4M24.6 24.4h6.6" fill="none" stroke="#8a95a2" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="36.2" y="9" width="2.8" height="46" rx="0" fill="#27323d" fill-opacity=".32"/><rect x="48" y="9" width="7" height="5.5" rx="2" fill="#ea5b9c"/><rect x="48" y="14" width="7" height="3.4" rx="0" fill="#dde3ea"/><rect x="48" y="17.4" width="7" height="28" rx="0" fill="#fbc531"/><path d="M48 45.4h7l-3.5 9.2Z" fill="#f2d4a4"/><path d="M50.5 52l1 2.6 1-2.6Z" fill="#27323d" stroke="#27323d" stroke-width=".8" stroke-linejoin="round"/>',
  },
  atelier: {
    fond: ["#c9f2eb", "#52c6b6"],
    dessin:
      '<g transform="rotate(-7 28 32)"><rect x="10" y="7.5" width="35" height="47" rx="4" fill="#fffdf9"/><rect x="15" y="13" width="17" height="3.8" rx="1.9" fill="#2f80e8"/><path d="M15 24.5h25M18 22v5M25.3 22v5M32.600 22v5M40 22v5" fill="none" stroke="#27323d" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="15" y="31" width="8.5" height="8.5" rx="1.8" fill="#f6902c"/><circle cx="30.5" cy="35.2" r="4.4" fill="#fbc531"/><path d="M36.500 39.500l3.800-8.500 3.800 8.500Z" fill="#35b06a"/><path d="M15 45h25M15 49.500h16" fill="none" stroke="#a9bbe6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g><g transform="rotate(20 48 43)"><path d="M44 26.500l5.500 17" fill="none" stroke="#c7ced7" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M52 26.500l-5.500 17" fill="none" stroke="#eef1f5" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="48" cy="39.5" r="1.5" fill="#27323d"/><circle cx="43.5" cy="50.5" r="4.300" fill="none" stroke="#ef5148" stroke-width="3.200"/><circle cx="52.5" cy="50.5" r="4.300" fill="none" stroke="#ef5148" stroke-width="3.200"/></g>',
  },
  resultats: {
    fond: ["#3d4856", "#222b35"],
    dessin:
      '<rect x="10" y="38" width="11.5" height="17" rx="3" fill="#2f80e8"/><rect x="26.2" y="27" width="11.5" height="28" rx="3" fill="#fbc531"/><rect x="42.5" y="14" width="11.5" height="41" rx="3" fill="#35b06a"/><rect x="7" y="54" width="50" height="2.6" rx="1.3" fill="#fffdf9" fill-opacity=".42"/>',
  },
  outils: {
    fond: ["#f3efff", "#dcd2fb"],
    dessin:
      '<path d="M8 54V18l36 36Zm7-7h13L15 34Z" fill="#1fb5a8" fill-rule="evenodd"/><path d="M44 14 33 54M44 14 56 54" fill="none" stroke="#5f6a77" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 8v6" fill="none" stroke="#27323d" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44" cy="15" r="4.4" fill="#ef5148"/><path d="M32 56l1.2-3.6 2.6 1.2Z" fill="#27323d"/>',
  },
  boiteOutils: {
    fond: ["#eaf2ff", "#b9d1fb"],
    dessin:
      '<g transform="scale(2)"><g transform="rotate(-16 11 13)"><rect x="8.2" y="2.5" width="5.6" height="17" rx="1" fill="#2f80e8"/><path d="M8.2 5.5h2.4M8.2 8.5h1.6M8.2 11.5h2.4M8.2 14.5h1.6" stroke="#fffdf9" stroke-width="1.1"/></g><g transform="rotate(14 21 12)"><rect x="19.6" y="7" width="3.2" height="13" rx="1.2" fill="#b9763a"/><rect x="14.5" y="2.8" width="13" height="5.2" rx="1.4" fill="#8a95a2"/><rect x="14.5" y="2.8" width="13" height="1.8" rx="1" fill="#dde3ea"/></g><rect x="2.5" y="15" width="27" height="14.5" rx="3.2" fill="#ef5148"/><path d="M5.7 15h20.6a3.2 3.2 0 0 1 3.2 3.2V21h-27v-2.8A3.2 3.2 0 0 1 5.7 15Z" fill="#c23d2c"/><rect x="13.4" y="18.6" width="5.2" height="4.8" rx="1.3" fill="#fbc531"/><rect x="15.2" y="20.2" width="1.6" height="1.8" rx=".5" fill="#27323d"/></g>',
  },
  reglages: {
    fond: ["#f1f3f6", "#cdd3da"],
    dessin:
      '<rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(0 32 32)"/><rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(45 32 32)"/><rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(90 32 32)"/><rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(135 32 32)"/><rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(180 32 32)"/><rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(225 32 32)"/><rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(270 32 32)"/><rect x="28" y="7.5" width="8" height="12" rx="2.4" fill="#5f6a77" transform="rotate(315 32 32)"/><circle cx="32" cy="32" r="17.5" fill="#5f6a77"/><circle cx="32" cy="32" r="11.4" fill="none" stroke="#8892a0" stroke-width="2.2"/><circle cx="32" cy="32" r="6.2" fill="#e2e6eb"/>',
  },
  minuteur: {
    fond: ["#ffffff", "#e9edf2"],
    dessin:
      '<circle cx="32" cy="33" r="25" fill="#fffdf9"/><circle cx="32" cy="33" r="25" fill="none" stroke="#dde3ea" stroke-width="1.6"/><path d="M32.00 12.80L32.00 10.40M42.10 15.51L43.30 13.43M49.49 22.90L51.57 21.70M52.20 33.00L54.60 33.00M49.49 43.10L51.57 44.30M42.10 50.49L43.30 52.57M32.00 53.20L32.00 55.60M21.90 50.49L20.70 52.57M14.51 43.10L12.43 44.30M11.80 33.00L9.40 33.00M14.51 22.90L12.43 21.70M21.90 15.51L20.70 13.43" fill="none" stroke="#27323d" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".55"/><path d="M32 33V15.5A17.5 17.5 0 1 0 47.16 41.75Z" fill="#ef5148"/><circle cx="32" cy="33" r="3.4" fill="#27323d"/><rect x="27.5" y="3.5" width="9" height="5.5" rx="2.2" fill="#27323d"/>',
  },
  chrono: {
    fond: ["#ffb057", "#f2771b"],
    dessin:
      '<rect x="27.5" y="5" width="9" height="9" rx="2.4" fill="#fffdf9"/><rect x="45" y="11.5" width="7" height="7" rx="2" fill="#fffdf9" transform="rotate(42 48.5 15)"/><circle cx="32" cy="37" r="21" fill="#fffdf9"/><path d="M32.00 22.40L32.00 19.80M39.30 24.36L40.60 22.10M44.64 29.70L46.90 28.40M46.60 37.00L49.20 37.00M44.64 44.30L46.90 45.60M39.30 49.64L40.60 51.90M32.00 51.60L32.00 54.20M24.70 49.64L23.40 51.90M19.36 44.30L17.10 45.60M17.40 37.00L14.80 37.00M19.36 29.70L17.10 28.40M24.70 24.36L23.40 22.10" fill="none" stroke="#27323d" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".35"/><path d="M32 37V24.5" fill="none" stroke="#27323d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 37l9.2-6.4" fill="none" stroke="#ef5148" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="37" r="2.8" fill="#27323d"/>',
  },
  calendrier: {
    fond: ["#ffffff", "#e9edf2"],
    dessin:
      '<path d="M0 0h64v19H0Z" fill="#ef5148"/><circle cx="20" cy="9.5" r="2.6" fill="#fffdf9" fill-opacity=".92"/><circle cx="44" cy="9.5" r="2.6" fill="#fffdf9" fill-opacity=".92"/><text x="32" y="51.5" font-size="31" font-weight="700" text-anchor="middle" fill="#27323d">2</text>',
  },
  horloge: {
    fond: ["#3d4856", "#222b35"],
    dessin:
      '<circle cx="32" cy="32" r="24.5" fill="#fffdf9"/><path d="M32.00 12.60L32.00 10.00M41.70 15.20L43.00 12.95M48.80 22.30L51.05 21.00M51.40 32.00L54.00 32.00M48.80 41.70L51.05 43.00M41.70 48.80L43.00 51.05M32.00 51.40L32.00 54.00M22.30 48.80L21.00 51.05M15.20 41.70L12.95 43.00M12.60 32.00L10.00 32.00M15.20 22.30L12.95 21.00M22.30 15.20L21.00 12.95" fill="none" stroke="#27323d" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".45"/><path d="M32.00 13.80L32.00 10.00M50.20 32.00L54.00 32.00M32.00 50.20L32.00 54.00M13.80 32.00L10.00 32.00" fill="none" stroke="#27323d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 32l-9.3-5.4" fill="none" stroke="#27323d" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 32l13.6-7.9" fill="none" stroke="#27323d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M35 26.8 23.6 46.6" fill="none" stroke="#ef5148" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="2.8" fill="#27323d"/><circle cx="32" cy="32" r="1.2" fill="#ef5148"/>',
  },
  droite: {
    fond: ["#fffaf0", "#f4e7cc"],
    dessin:
      '<path d="M7 23.5q7.5-13 15 0M22 23.5q7.5-13 15 0" fill="none" stroke="#ef5148" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M37 23.5q7.5-13 15 0" fill="none" stroke="#2f80e8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M48.2 20.4l3.9 3.3 1.1-5" fill="none" stroke="#2f80e8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 39h55" fill="none" stroke="#27323d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 33.5v11M22 33.5v11M37 33.5v11M52 33.5v11" fill="none" stroke="#27323d" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 36v6M29.5 36v6M44.5 36v6" fill="none" stroke="#27323d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".5"/><text x="7" y="57" font-size="11" font-weight="700" text-anchor="middle" fill="#8a95a2">0</text><text x="22" y="57" font-size="11" font-weight="700" text-anchor="middle" fill="#8a95a2">1</text><text x="37" y="57" font-size="11" font-weight="700" text-anchor="middle" fill="#8a95a2">2</text><text x="52" y="57" font-size="11" font-weight="700" text-anchor="middle" fill="#2f80e8">3</text>',
  },
  fractions: {
    fond: ["#ffdb66", "#f6ae17"],
    dessin:
      '<path d="M30 35V13.5A21.5 21.5 0 1 0 51.5 35Z" fill="#fffdf9"/><path d="M30 35v21.5M30 35H8.5" fill="none" stroke="#f7b62a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M35 30V8.5A21.5 21.5 0 0 1 56.5 30Z" fill="#ef5148"/>',
  },
  monnaie: {
    fond: ["#3bb277", "#1c7a4e"],
    dessin:
      '<circle cx="19.5" cy="19.5" r="12" fill="#d88b4f"/><circle cx="19.5" cy="19.5" r="8.4" fill="none" stroke="#b96d35" stroke-width="1.5"/><circle cx="37.5" cy="38.5" r="22" fill="#278f5e"/><circle cx="37.5" cy="38.5" r="19.4" fill="#dfe3e8"/><circle cx="37.5" cy="38.5" r="12.6" fill="#f4c94e"/><text x="37.5" y="44.4" font-size="17" font-weight="700" text-anchor="middle" fill="#8c6a12">€</text>',
  },
  balance: {
    fond: ["#868cee", "#4c53c6"],
    dessin:
      '<rect x="21" y="52.5" width="22" height="4.4" rx="2.2" fill="#fffdf9"/><rect x="30.3" y="20" width="3.4" height="34" rx="1.5" fill="#fffdf9"/><path d="M11 26.5l42-9" fill="none" stroke="#fffdf9" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 26.5l-6.4 15M11 26.5l6.4 15M53 17.5l-6.4 14M53 17.5l6.4 14" fill="none" stroke="#fffdf9" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".8"/><path d="M2.6 41.5h16.8a8.4 6.4 0 0 1-16.8 0ZM44.6 31.5h16.8a8.4 6.4 0 0 1-16.8 0Z" fill="#fffdf9"/><rect x="7" y="33.5" width="8" height="8" rx="2" fill="#ef5148"/><circle cx="53" cy="27.6" r="3.9" fill="#fbc531"/><circle cx="32" cy="21.8" r="4.2" fill="#fbc531"/>',
  },
  multiplication: {
    fond: ["#ff8a78", "#e0443a"],
    dessin:
      '<rect x="6.25" y="6.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="24.25" y="6.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="42.25" y="6.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="6.25" y="24.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="24.25" y="24.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="42.25" y="24.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="6.25" y="42.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="24.25" y="42.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="42.25" y="42.25" width="15.5" height="15.5" rx="4" fill="#fffdf9" fill-opacity=".95"/><rect x="24.25" y="24.25" width="15.5" height="15.5" rx="4" fill="#fbc531"/><path d="M28.5 28.5l7 7M35.5 28.5l-7 7" fill="none" stroke="#27323d" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  tabnombres: {
    fond: ["#5fc784", "#2c9558"],
    dessin:
      '<rect x="7" y="7" width="50" height="50" rx="7" fill="#fffdf9"/><rect x="10.5" y="10.5" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="17.4" y="20.8" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">0</text><rect x="25.1" y="10.5" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="32" y="20.8" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">1</text><rect x="39.7" y="10.5" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="46.6" y="20.8" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">2</text><rect x="10.5" y="25.1" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="17.4" y="35.400000000000006" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">10</text><rect x="25.1" y="25.1" width="13.8" height="13.8" rx="3" fill="#fbc531"/><text x="32" y="35.400000000000006" font-size="9" font-weight="700" text-anchor="middle" fill="#27323d">11</text><rect x="39.7" y="25.1" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="46.6" y="35.400000000000006" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">12</text><rect x="10.5" y="39.7" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="17.4" y="50" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">20</text><rect x="25.1" y="39.7" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="32" y="50" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">21</text><rect x="39.7" y="39.7" width="13.8" height="13.8" rx="3" fill="#e4f5ea"/><text x="46.6" y="50" font-size="9" font-weight="700" text-anchor="middle" fill="#2c7f4d">22</text>',
  },
  numeration: {
    fond: ["#5a98f3", "#2860cd"],
    dessin:
      '<rect x="7" y="9" width="27" height="27" rx="2.6" fill="#fffdf9"/><path d="M12.4 9v27M17.8 9v27M23.2 9v27M28.6 9v27M7 14.4h27M7 19.8h27M7 25.2h27M7 30.6h27" fill="none" stroke="#b9d0f8" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/><rect x="39.5" y="9" width="6.4" height="27" rx="1.8" fill="#fbc531"/><rect x="50" y="9" width="6.4" height="27" rx="1.8" fill="#fbc531"/><path d="M39.5 14.4h6.4M39.5 19.8h6.4M39.5 25.2h6.4M39.5 30.6h6.4M50 14.4h6.4M50 19.8h6.4M50 25.2h6.4M50 30.6h6.4" fill="none" stroke="#c99a12" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/><rect x="7" y="44.5" width="8" height="8" rx="2" fill="#ef5148"/><rect x="17.5" y="44.5" width="8" height="8" rx="2" fill="#ef5148"/><rect x="28" y="44.5" width="8" height="8" rx="2" fill="#ef5148"/>',
  },
};
