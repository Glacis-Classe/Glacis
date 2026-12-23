// couvre: coeur/palette.js
/* Palette commune (coeur/palette.js) : la liste des couleurs offertes au JavaScript est celle de styles/charte.css (une
   couleur ajoutée à la charte et oubliée ici, ou l'inverse, arrête le test), un nom inconnu est refusé, la couleur
   calculée passe par une sonde retirée ensuite, et la feuille d'impression donne une variable par couleur. */
import fs from "node:fs";
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { COULEURS_DE_LA_CHARTE, couleurCalculee, couleurDeCharte, feuilleDeCharte } from "../../src/coeur/palette.js";

/* les variables --rf-* de la charte dont la valeur est une couleur (et pas une ombre, un rayon, une taille ou un plan) */
function couleursEcritesDansLaCharte() {
  const charte = fs.readFileSync(new URL("../../src/styles/charte.css", import.meta.url), "utf8");
  const racine = charte.slice(charte.indexOf(":root {"), charte.indexOf("\n}", charte.indexOf(":root {")));
  const sansCommentaires = racine.replace(/\/\*[\s\S]*?\*\//g, "");
  const noms = [];
  for (const [, nom, valeur] of sansCommentaires.matchAll(/--rf-([a-z0-9-]+):\s*([^;]+);/g)) {
    const estUneCouleur = /^(#|color-mix\(|var\(--(bg|soft|accent|rf-reduire)\))/.test(valeur.trim());
    if (estUneCouleur) noms.push(nom);
  }
  return noms;
}

bloc("palette : les couleurs offertes sont exactement celles de la charte", () => {
  egal([...COULEURS_DE_LA_CHARTE].sort(), couleursEcritesDansLaCharte().sort());
  vrai(Object.isFrozen(COULEURS_DE_LA_CHARTE), "la liste ne se modifie pas");
});

bloc("palette : un nom de la charte donne sa variable, un nom inconnu est refusé", () => {
  egal(couleurDeCharte("texte"), "var(--rf-texte)");
  egal(couleurDeCharte("sel-doux"), "var(--rf-sel-doux)");
  let refus = "";
  try {
    couleurDeCharte(/** @type {any} */ ("bleu-glacis"));
  } catch (erreur) {
    refus = String(erreur);
  }
  vrai(refus.includes("bleu-glacis"), "le nom fautif est dit");
});

/* une page où chaque élément créé note s'il a été retiré, et où le style calculé répète la couleur demandée */
function avecUnePageQuiCalcule(essai) {
  const creerVraiment = document.createElement;
  const lireVraiment = globalThis.getComputedStyle;
  const sondes = [];
  // chaque élément créé est gardé, avec un style vide et un retrait noté
  document.createElement = balise => {
    const sonde = Object.assign(creerVraiment.call(document, balise), { style: {}, retiree: false });
    sonde.remove = () => (sonde.retiree = true);
    sondes.push(sonde);
    return sonde;
  };
  globalThis.getComputedStyle = sonde => ({ color: `calculée(${sonde.style.color})` });
  try {
    essai(sondes);
  } finally {
    document.createElement = creerVraiment;
    globalThis.getComputedStyle = lireVraiment;
  }
}

bloc("palette : la couleur calculée vient d'une sonde posée puis retirée", () =>
  avecUnePageQuiCalcule(sondes => {
    const posees = [];
    const hote = { append: sonde => posees.push(sonde) };
    egal(couleurCalculee("sel", /** @type {any} */ (hote)), "calculée(var(--rf-sel))");
    egal(posees.length, 1, "une seule sonde posée dans l'hôte");
    vrai(sondes[0].retiree, "la sonde est retirée");
  })
);

bloc("palette : la feuille d'impression donne une variable par couleur", () => {
  const feuille = feuilleDeCharte(nom => `<${nom}>`);
  vrai(feuille.startsWith(":root {\n") && feuille.endsWith("\n}"), "une seule règle :root");
  egal(feuille.split("\n").length, COULEURS_DE_LA_CHARTE.length + 2);
  vrai(feuille.includes("  --rf-texte: <texte>;"));
  vrai(feuille.includes("  --rf-danger: <danger>;"));
});
