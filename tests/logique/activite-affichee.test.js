// couvre: journee/activite-affichee.js
/* L'activité que l'écran montre, retrouvée dans la liste d'aujourd'hui : par son identifiant, sinon par ce qu'elle montre. */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { aGardeSaPlace, rangDeLActiviteAffichee } from "../../src/journee/activite-affichee.js";

const MATHS = { id: "m", titre: "Maths", debut: "10:15", fin: "11:00", type: "maths" },
  ANGLAIS = { id: "a", titre: "Anglais", debut: "11:00", fin: "11:30", type: "anglais" };

bloc("activité affichée : retrouvée par son identifiant, où qu'elle soit et quoi qu'elle dise", () => {
  egal(rangDeLActiviteAffichee([MATHS, ANGLAIS], ANGLAIS), 1);
  egal(rangDeLActiviteAffichee([ANGLAIS, { ...MATHS, titre: "Calcul", debut: "14:30" }], MATHS), 1);
  egal(rangDeLActiviteAffichee([ANGLAIS], MATHS), -1, "retirée");
  egal(rangDeLActiviteAffichee([{ ...MATHS, id: "autre" }], MATHS), -1, "une autre, pareille, n'est pas elle");
});

bloc("activité affichée : sans identifiant, retrouvée par ce qu'elle montre", () => {
  const { id: _identifiant, ...sansIdentifiant } = ANGLAIS;
  egal(rangDeLActiviteAffichee([MATHS, ANGLAIS], sansIdentifiant), 1);
  egal(rangDeLActiviteAffichee([MATHS, { ...ANGLAIS, debut: "13:30" }], sansIdentifiant), -1);
  egal(rangDeLActiviteAffichee([null, sansIdentifiant], ANGLAIS), 1, "l'identifiant n'est venu qu'ici");
});

bloc("activité affichée : deux au même identifiant, celle qui ressemble le plus à ce que l'on voit", () => {
  const jumelle = { ...ANGLAIS, id: MATHS.id };
  egal(rangDeLActiviteAffichee([{ ...MATHS }, { ...jumelle }], jumelle), 1);
  egal(rangDeLActiviteAffichee([{ ...MATHS }, { ...jumelle }], MATHS), 0);
  egal(rangDeLActiviteAffichee([{ ...MATHS }, { ...jumelle, titre: "Chant" }], jumelle), 1, "son titre a changé");
});

bloc("activité affichée : garde-t-elle sa place ?", () => {
  egal(aGardeSaPlace({ ...MATHS, titre: "Calcul" }, MATHS), true);
  egal(aGardeSaPlace({ ...MATHS, fin: "11:15" }, MATHS), false);
  egal(aGardeSaPlace({ ...MATHS, type: "pause" }, MATHS), false, "devenue une pause");
  egal(aGardeSaPlace({ ...MATHS, niveau: "" }, MATHS), true, "vide et absent se valent");
});
