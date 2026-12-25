// couvre: coeur/construction.js coeur/page.js coeur/temps.js journee/edt-modele.js themes/themes-de-base.js themes/collection-themes.js themes/themes-importes.js
// couvre: themes/validation-themes.js themes/ornements-themes.js
/* Fichiers de thèmes (themes/themes-importes.js) : un fichier reçu d'un collègue est contrôlé avant d'entrer dans
   le dossier. Les dessins (nettoyerForme) demandent un vrai analyseur SVG : ils restent testés dans le navigateur. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { COULEURS_DU_STYLE, ZONES_DES_ORNEMENTS } from "../../src/themes/ornements-themes.js";
import { Themes } from "../../src/themes/themes-importes.js";
import { validerLesThemes } from "../../src/themes/validation-themes.js";

const valider = fichier => Themes.validerCollection(fichier);
/** Un fichier doit être refusé, avec un message qui répond au motif. */
const refus = (fichier, motif) => {
  try {
    valider(fichier);
  } catch (e) {
    vrai(motif.test(e.message), e.message);
    return;
  }
  throw new Error("accepté à tort");
};
const theme = (champs = {}) => ({ bg: "#ffffff", accent: "#123456", soft: "#abcdef", motif: "#000000", ...champs });
bloc("format reconnu, sinon refus clair", () => {
  refus(null, /pas un fichier de thèmes/);
  refus({ format: "autre", themes: { essai: theme() } }, /pas un fichier de thèmes/);
  refus({ format: "ma-classe-themes" }, /aucun thème/);
  const collection = valider({
    format: "ma-classe-themes",
    nom: "Hiver à l'école",
    themes: { "Neige et Glace": theme() },
  });
  egal(collection.id, "hiver-a-l-ecole");
  egal(Object.keys(collection.themes), ["neige-et-glace"]);
  egal(collection.themes["neige-et-glace"].forme, "point", "forme par défaut");
});
bloc("couleurs au format #rrggbb seulement", () => {
  for (const couleur of ["red", "#fff", "#12345g", "url(#a)", "#1234567", "javascript:x"])
    refus({ format: "ma-classe-themes", themes: { essai: theme({ accent: couleur }) } }, /couleur invalide/);
});
bloc("formes et illustrations inconnues refusées", () => {
  refus({ format: "ma-classe-themes", themes: { essai: theme({ forme: "inexistante" }) } }, /forme inconnue/);
  refus({ format: "ma-classe-themes", themes: { essai: theme({ fond: "absente" }) } }, /illustration inconnue/);
  refus(
    { format: "ma-classe-themes", illustrations: { x: { viewBox: "0 0 abc", svg: "" } }, themes: { essai: theme() } },
    /viewBox/
  );
});
bloc("textes bornés, nombres ramenés dans leurs limites", () => {
  const collection = valider({
    format: "ma-classe-themes",
    nom: "N".repeat(80),
    auteur: "A".repeat(90),
    description: "D".repeat(400),
    themes: { essai: theme({ nom: "T".repeat(40), sceneDuree: 999, fondOpacite: -3, scenePlace: "ailleurs" }) },
  });
  egal(
    [
      collection.nom.length,
      collection.auteur.length,
      collection.description.length,
      collection.themes.essai.nom.length,
    ],
    [40, 60, 300, 24]
  );
  egal(collection.themes.essai.sceneDuree, 60);
  egal(collection.themes.essai.fondOpacite, 0);
  egal(collection.themes.essai.scenePlace, undefined);
});
bloc("thème du mois : douze mois, noms inconnus ignorés", () => {
  const collection = valider({
    format: "ma-classe-themes",
    themes: { Noël: theme(), Été: theme() },
    mois: ["", "", "", "", "", "ete", "Été", "", "", "", "absent", "Noël"],
  });
  egal(collection.mois.length, 12);
  egal(collection.mois[6], "ete");
  egal(collection.mois[11], "noel");
  egal(collection.mois[10], null);
  egal(collection.mois[5], "ete", "« ete » et « Été » : même thème");
});

/* un trait déjà lu : le nettoyage des dessins, qui demande un vrai analyseur SVG, reste vérifié dans le navigateur */
const TRAIT = { localName: "path", attributes: [{ name: "d", value: "M0 0h9" }], childNodes: [], children: [] };
globalThis.DOMParser = class DOMParser {
  parseFromString() {
    return { querySelector: () => null, documentElement: { childNodes: [TRAIT], children: [TRAIT] } };
  }
};
const DESSINS = { chat: { viewBox: "0 0 10 10", svg: "<path d='M0 0h9'/>" } };
/** Vérifie une collection d'un seul thème, ornements et style compris, et rend ce thème. */
const themeVerifie = extra =>
  validerLesThemes({ format: "ma-classe-themes", illustrations: DESSINS, themes: { essai: theme(extra) } }).themes
    .essai;

bloc("ornements : illustration et zone connues, place et taille ramenées dans leurs bornes, soixante au plus", () => {
  const zone = Object.keys(ZONES_DES_ORNEMENTS)[0];
  egal(
    themeVerifie({ ornements: [{ ill: "Chat", zone, x: 999, y: "10", w: -4, rot: 400, opacite: 7, piege: 1 }] })
      .ornements,
    [{ ill: "chat", zone, x: 150, y: 50, w: 1, rot: 360, opacite: 1 }]
  );
  egal(themeVerifie({ ornements: [{ ill: "chat", zone, h: 20, miroir: 1, dessus: "oui", x: NaN }] }).ornements, [
    { ill: "chat", zone, x: 50, y: 50, h: 20, rot: 0, miroir: true, dessus: true, opacite: 1 },
  ]);
  egal(themeVerifie({ ornements: Array(80).fill({ ill: "chat", zone }) }).ornements.length, 60);
  for (const [ornement, motif] of [
    [{ ill: "chien", zone }, /« essai » utilise une illustration inconnue : chien/],
    [{ ill: "chat", zone: "plafond" }, /« essai » utilise une zone inconnue : plafond/],
    [null, /illustration inconnue/],
  ]) {
    let message = "";
    try {
      themeVerifie({ ornements: [ornement] });
    } catch (erreur) {
      message = erreur.message;
    }
    vrai(motif.test(message), "refus attendu, obtenu : " + message);
  }
});

bloc("style : couleurs #rrggbb seulement, texture connue, options vraies seulement", () => {
  const couleur = COULEURS_DU_STYLE[0];
  egal(
    themeVerifie({
      style: {
        [couleur]: "#112233",
        inconnue: "#112233",
        aquarelle: true,
        doux: "oui",
        texture: "chat",
        textureTaille: 900,
      },
    }).style,
    { [couleur]: "#112233", texture: "chat", textureTaille: 60, aquarelle: true }
  );
  egal(themeVerifie({ style: { [couleur]: "url(//pirate)" } }).style, {});
  egal(themeVerifie({ style: "rouge", ornements: "chat" }).ornements, undefined);
});
