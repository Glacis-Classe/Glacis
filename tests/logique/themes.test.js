// couvre: coeur/construction.js coeur/page.js coeur/temps.js journee/edt-modele.js themes/themes-de-base.js themes/collection-themes.js themes/themes-importes.js
/* Fichiers de thèmes (themes/themes-importes.js) : un fichier reçu d'un collègue est contrôlé avant d'entrer dans
   le dossier. Les dessins (nettoyerForme) demandent un vrai analyseur SVG : ils restent testés dans le navigateur. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Themes } from "../../src/themes/themes-importes.js";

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
