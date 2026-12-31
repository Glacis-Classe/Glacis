// couvre: coeur/icones-gamme.js coeur/icones-illustrees.js eleves/metiers-images.js outils/manipuler-tuiles.js
/* La gamme des icônes illustrées : une seule famille (la page de cahier, l'encre, les crayons), et des repères qui
   restent des repères. Une icône ajoutée plus tard hors de la gamme fait échouer ces essais. */
import "./page-glacis.mjs";
import fs from "node:fs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CRAYONS, ENCRE_DES_ICONES, PAPIER_DES_ICONES } from "../../src/coeur/icones-gamme.js";
import { iconeOutil, ICONES_ILLUSTREES, tuileIllustree } from "../../src/coeur/icones-illustrees.js";
import { iconeDuMetier, METIERS_ILLUSTRES } from "../../src/eleves/metiers-images.js";
import "../../src/outils/comparer-nombres.js";
import "../../src/outils/manipuler-tuiles.js";
import "../../src/outils/projecteur.js";

const RACINE = new URL("../../", import.meta.url),
  lire = chemin => fs.readFileSync(new URL(chemin, RACINE), "utf8"),
  ESSENTIELLES = ["rituels", "tableau", "eleves", "atelier", "preparer", "resultats", "visu"],
  REPERES = ["accueil", "explorer"],
  APPLIS = ["dizaine-cachee", "echecs", "labo-signes", "les-sons"],
  DE_LA_GAMME = new Set([...Object.values(CRAYONS), ENCRE_DES_ICONES, PAPIER_DES_ICONES]);
const dessinDe = tuile => (typeof tuile.dessin === "function" ? tuile.dessin() : tuile.dessin);
const couleursDe = texte => [...texte.matchAll(/#[0-9a-f]{6}\b/gi)].map(trouve => trouve[0].toLowerCase());
/** La luminance d'une couleur « #rrggbb » (calcul des règles d'accessibilité WCAG). */
const luminance = couleur => {
  const [rouge, vert, bleu] = [1, 3, 5]
    .map(debut => parseInt(couleur.slice(debut, debut + 2), 16) / 255)
    .map(part => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu;
};
const contraste = (premiere, seconde) => {
  const [claire, sombre] = [luminance(premiere), luminance(seconde)].sort((une, autre) => autre - une);
  return (claire + 0.05) / (sombre + 0.05);
};

bloc("chaque essentielle a son dos de cahier, d'une couleur qu'elle ne partage avec aucune autre", () => {
  const dos = ESSENTIELLES.map(id => ICONES_ILLUSTREES[id].dos);
  vrai(dos.every(Boolean), `un dos manque : ${dos}`);
  egal(new Set(dos).size, ESSENTIELLES.length, "deux essentielles ont le même dos");
  for (const [rang, id] of ESSENTIELLES.entries())
    vrai(
      String(tuileIllustree(ICONES_ILLUSTREES[id])).includes(`fill="${dos[rang]}"`),
      `${id} : le dos n'est pas dessiné`
    );
});

bloc(
  "les outils et les réglages sont sur la page de cahier, sans dos ; l'Accueil et Explorer ont leur propre fond",
  () => {
    for (const [id, tuile] of Object.entries(ICONES_ILLUSTREES)) {
      const dessinee = String(tuileIllustree(tuile)),
        repere = REPERES.includes(id);
      egal(dessinee.includes("lignesFinesDuCahier"), !repere, `${id} : la page de cahier`);
      egal(Boolean(tuile.fond), repere, `${id} : un fond à lui`);
      egal(Boolean(tuile.dos), ESSENTIELLES.includes(id), `${id} : un dos`);
    }
  }
);

bloc("un dessin par icône, aux couleurs de la gamme", () => {
  const dessins = Object.entries(ICONES_ILLUSTREES).map(([id, tuile]) => [id, dessinDe(tuile)]);
  egal(new Set(dessins.map(([, dessin]) => dessin)).size, dessins.length, "deux icônes ont le même dessin");
  for (const [id, dessin] of dessins) {
    vrai(dessin.length > 60, `${id} : dessin vide`);
    vrai(!/\bid=/.test(dessin), `${id} : un identifiant serait répété dans la page`);
    /* les réglettes gardent les couleurs du matériel ; l'Accueil et Explorer, les leurs */
    if ([...REPERES, "reglettes"].includes(id)) continue;
    const ailleurs = couleursDe(dessin).filter(couleur => !DE_LA_GAMME.has(couleur));
    egal(ailleurs, [], `${id} : des couleurs hors de la gamme`);
  }
});

bloc("le dégradé de l'Accueil est écrit dans la page, dans un dessin qui n'est jamais masqué", () => {
  const [, identifiant] = dessinDe(ICONES_ILLUSTREES.accueil).match(/url\(#(\w+)\)/) || [];
  vrai(identifiant, "l'Accueil ne demande plus de dégradé partagé");
  const page = lire("src/index.html");
  egal(page.split(`id="${identifiant}"`).length - 1, 1, "le dégradé doit être écrit une fois");
  const balise = page.slice(page.lastIndexOf("<svg", page.indexOf(`id="${identifiant}"`)));
  vrai(
    !/hidden(?!=)|display:\s*none/.test(balise.slice(0, balise.indexOf(">")).replace("aria-hidden", "")),
    "svg masqué"
  );
});

bloc("un outil sans tuile à lui garde un pictogramme ; le piano de lecture prend le dessin du piano", () => {
  vrai(!String(iconeOutil("outil-inconnu", "de")).includes("outIllu"));
  vrai(String(iconeOutil("p:abc", "piano")).includes("outIllu"));
});

bloc("les métiers sont des gommettes rondes, jamais des tuiles d'outil, et l'encre s'y lit", () => {
  egal(Object.keys(METIERS_ILLUSTRES).length, 18);
  for (const [id, image] of Object.entries(METIERS_ILLUSTRES)) {
    const icone = String(iconeDuMetier("metier-" + id));
    vrai(icone.includes("gommetteDeMetier") && !icone.includes("outIllu"), `${id} : pas une gommette`);
    vrai(image.nom && image.dessin.startsWith("<"), `${id} : nom ou dessin absent`);
    vrai(contraste(ENCRE_DES_ICONES, image.fond) >= 3, `${id} : l'encre se perd sur ${image.fond}`);
    const ailleurs = couleursDe(image.dessin).filter(couleur => !DE_LA_GAMME.has(couleur));
    egal(ailleurs, [], `${id} : des couleurs hors de la gamme`);
  }
});

bloc("les applis sont des couvertures : la même réglure blanche, des identifiants à elles", () => {
  const identifiants = [];
  for (const appli of APPLIS) {
    const icone = lire(`atelier-applis/${appli}/icone.svg`);
    vrai(icone.includes('viewBox="0 0 64 64"') && icone.includes('stroke="#fff"'), `${appli} : pas une couverture`);
    identifiants.push(...[...icone.matchAll(/\bid="([^"]+)"/g)].map(trouve => trouve[1]));
  }
  egal(new Set(identifiants).size, identifiants.length, "deux applis emploient le même identifiant");
});
