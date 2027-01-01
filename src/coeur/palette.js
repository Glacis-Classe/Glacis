/* =====================================================================
   PALETTE COMMUNE : les couleurs de la charte offertes au JavaScript et à l'impression
   Les couleurs de Glacis sont écrites une seule fois, dans styles/charte.css (variables --rf-*). Ce module ne les
   recopie pas : il donne leur nom au code qui pose un style, dessine en SVG ou sur un canvas, ou fabrique une page
   d'impression.
     couleurDeCharte("texte")        « var(--rf-texte) » : un style posé par le code, un dessin SVG dans la page
     couleurCalculee("sel")          la couleur que le navigateur calcule (« rgb(47, 111, 214) ») : un canvas, qui ne
                                     lit pas les variables
     feuilleDeCharte()               « :root { --rf-texte: rgb(…); … } » : la tête d'une page d'impression ou d'une
                                     fenêtre à part, qui n'a pas les feuilles de Glacis ; ses styles écrivent ensuite
                                     var(--rf-texte) comme ceux de la page
   =====================================================================
   Couche : socle (coeur/). N'emploie rien ; employé par les modules qui posent une couleur par le code.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : une couleur écrite en dur dans le JavaScript ne suit ni la charte ni le thème (cliquet
   « couleur-en-dur-js » de build/cliquets.py) ; lire les variables plutôt que recopier leurs valeurs garde une seule
   source, et la liste des noms ci-dessous est comparée à styles/charte.css par tests/logique/palette.test.js. */

/** Les couleurs de la charte (variables --rf-* de styles/charte.css), sans le préfixe « --rf- ». Les ombres et les
 *  autres valeurs de la charte (rayons, tailles, plans) n'y sont pas : ce ne sont pas des couleurs. */
const COULEURS_DE_LA_CHARTE = Object.freeze(
  /** @type {const} */ ([
    "texte",
    "texte2",
    "papier",
    "blanc",
    "noir",
    "ombre-brune",
    "ombre-chaude",
    "ombre-goutte",
    "ombre-goutte-legere",
    "en-ligne",
    "ivoire",
    "verre",
    "verre-fort",
    "sel",
    "sel-doux",
    "trait",
    "trait-fort",
    "fond",
    "surface-douce",
    "accent",
    "surface-fine",
    "fermer",
    "reduire",
    "agrandir",
    "aide",
    "danger",
    "fermer-survol",
    "agrandir-survol",
    "reduire-survol",
    "reduire-symbole",
    "rouage-survol",
    // couleurs d'interface, chacune expliquée dans styles/charte.css
    "encre",
    "texte-aide",
    "texte-cache",
    "alerte",
    "alerte-texte",
    "alerte-fond",
    "faux-fond",
    "manque",
    "retirer",
    "danger-fort",
    "juste",
    "juste-texte",
    "repere",
    "repere-fond",
    "surligne",
    "case-designee",
    "avis",
    "avis-trait",
    "guide",
    "guide-texte",
    "note",
    "contour-case",
    "hachure",
    "fond-calme",
    "fond-vide",
  ])
);

/** @typedef {typeof COULEURS_DE_LA_CHARTE[number]} NomDeCouleur le nom d'une couleur de la charte (« texte », « sel »…) */

const NOMS_CONNUS = new Set(/** @type {readonly string[]} */ (COULEURS_DE_LA_CHARTE));

/** La couleur de la charte à écrire dans un style posé par le code ou dans un dessin SVG de la page : elle suit le
 *  thème et le mode léger comme une feuille de style. Un nom inconnu arrête tout de suite (faute de frappe).
 *  @param {NomDeCouleur} nom le nom de la couleur, sans « --rf- » (« texte », « sel-doux »…)
 *  @returns {string} « var(--rf-nom) » */
function couleurDeCharte(nom) {
  if (!NOMS_CONNUS.has(nom)) throw new Error(`Palette : couleur inconnue de la charte « ${nom} »`);
  return `var(--rf-${nom})`;
}

/** La couleur réelle de la charte, telle que le navigateur la calcule là où elle s'affiche (thème compris) : pour un
 *  canvas ou une page à part, qui ne lisent pas les variables. Une petite sonde invisible, posée dans l'hôte puis
 *  retirée, donne la valeur : les couleurs mélangées (color-mix) sont ainsi calculées comme dans une feuille.
 *  @param {NomDeCouleur} nom le nom de la couleur, sans « --rf- »
 *  @param {HTMLElement} [hote] l'élément où la couleur s'affiche (le corps de la page par défaut)
 *  @returns {string} la couleur calculée (« rgb(47, 111, 214) », « rgba(…) » ou « color(srgb …) ») */
function couleurCalculee(nom, hote = document.body) {
  const sonde = document.createElement("span");
  sonde.style.color = couleurDeCharte(nom);
  hote.append(sonde);
  try {
    return getComputedStyle(sonde).color;
  } finally {
    sonde.remove();
  }
}

/** Les couleurs de la charte en une règle « :root », valeurs calculées : à poser en tête de la feuille d'une page
 *  d'impression ou d'une fenêtre à part, dont les styles écrivent ensuite var(--rf-texte) comme ceux de la page.
 *  @param {(nom: NomDeCouleur) => string} [lire] la façon de lire une couleur (couleurCalculee par défaut)
 *  @returns {string} le texte de la règle, une variable par ligne */
function feuilleDeCharte(lire = couleurCalculee) {
  const lignes = COULEURS_DE_LA_CHARTE.map(nom => `  --rf-${nom}: ${lire(nom)};`);
  return `:root {\n${lignes.join("\n")}\n}`;
}

export { COULEURS_DE_LA_CHARTE, couleurDeCharte, couleurCalculee, feuilleDeCharte };
