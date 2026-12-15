// couvre: coeur/construction.js coeur/page.js coeur/temps.js journee/edt-modele.js themes/themes-de-base.js themes/collection-themes.js themes/themes-importes.js
/* Fichiers de thèmes (themes/themes-importes.js) : un fichier reçu d'un collègue est contrôlé avant d'entrer dans
   le dossier. Les dessins (nettoyerForme) demandent un vrai analyseur SVG : ils restent testés dans le navigateur. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Themes } from "../../src/themes/themes-importes.js";

const V = o => Themes.validerCollection(o),
  refus = (o, motif) => {
    try {
      V(o);
    } catch (e) {
      vrai(motif.test(e.message), e.message);
      return;
    }
    throw new Error("accepté à tort");
  };
const theme = (x = {}) => ({ bg: "#ffffff", accent: "#123456", soft: "#abcdef", motif: "#000000", ...x });
bloc("format reconnu, sinon refus clair", () => {
  refus(null, /pas un fichier de thèmes/);
  refus({ format: "autre", themes: { a: theme() } }, /pas un fichier de thèmes/);
  refus({ format: "ma-classe-themes" }, /aucun thème/);
  const r = V({ format: "ma-classe-themes", nom: "Hiver à l'école", themes: { "Neige et Glace": theme() } });
  egal(r.id, "hiver-a-l-ecole");
  egal(Object.keys(r.themes), ["neige-et-glace"]);
  egal(r.themes["neige-et-glace"].forme, "point", "forme par défaut");
});
bloc("couleurs au format #rrggbb seulement", () => {
  for (const c of ["red", "#fff", "#12345g", "url(#a)", "#1234567", "javascript:x"])
    refus({ format: "ma-classe-themes", themes: { a: theme({ accent: c }) } }, /couleur invalide/);
});
bloc("formes et illustrations inconnues refusées", () => {
  refus({ format: "ma-classe-themes", themes: { a: theme({ forme: "inexistante" }) } }, /forme inconnue/);
  refus({ format: "ma-classe-themes", themes: { a: theme({ fond: "absente" }) } }, /illustration inconnue/);
  refus(
    { format: "ma-classe-themes", illustrations: { x: { viewBox: "0 0 abc", svg: "" } }, themes: { a: theme() } },
    /viewBox/
  );
});
bloc("textes bornés, nombres ramenés dans leurs limites", () => {
  const r = V({
    format: "ma-classe-themes",
    nom: "N".repeat(80),
    auteur: "A".repeat(90),
    description: "D".repeat(400),
    themes: { a: theme({ nom: "T".repeat(40), sceneDuree: 999, fondOpacite: -3, scenePlace: "ailleurs" }) },
  });
  egal([r.nom.length, r.auteur.length, r.description.length, r.themes.a.nom.length], [40, 60, 300, 24]);
  egal(r.themes.a.sceneDuree, 60);
  egal(r.themes.a.fondOpacite, 0);
  egal(r.themes.a.scenePlace, undefined);
});
bloc("thème du mois : douze mois, noms inconnus ignorés", () => {
  const r = V({
    format: "ma-classe-themes",
    themes: { Noël: theme(), Été: theme() },
    mois: ["", "", "", "", "", "ete", "Été", "", "", "", "absent", "Noël"],
  });
  egal(r.mois.length, 12);
  egal(r.mois[6], "ete");
  egal(r.mois[11], "noel");
  egal(r.mois[10], null);
  egal(r.mois[5], "ete", "« ete » et « Été » : même thème");
});
