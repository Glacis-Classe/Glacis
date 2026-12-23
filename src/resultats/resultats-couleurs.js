/* Résultats › les couleurs partagées par plusieurs modules : celle de chaque discipline et celle de chaque code.
   Couche : données (resultats/). N'emploie aucun module ; employé par programme-cp.js, programmes-niveaux.js,
     resultats.js, resultats-bilan.js et reglages-resultats.js.
   Données : aucune ; rien ne s'écrit.
   Accroches : aucune.
   Pourquoi ainsi : ces couleurs sont des données (elles désignent une discipline ou un code), pas des couleurs
     d'interface : elles ne suivent pas le thème, et sont aussi celles des pages imprimées. */

/** La couleur qui désigne chaque discipline, par clé. @type {Readonly<Record<string, string>>} */
const COULEURS_DISCIPLINES = Object.freeze({
  francais: "#2f6fd6",
  maths: "#e0791a",
  qlm: "#2a8f51",
  emc: "#8e44ad",
  eps: "#c0392b",
  anglais: "#138d75",
  arts: "#b9770e",
  autre: "#6c7a89",
  sciences: "#1f9e89",
  histoireGeographie: "#a0522d",
  evar: "#d6577a",
});

/** La couleur d'origine du texte de chaque code de résultat ; le fond en est une teinte claire.
 *  @type {Readonly<Record<string, string>>} */
const COULEURS_CODES_RESULTAT = Object.freeze({
  NA: "#b42318",
  PA: "#9a5b00",
  A: "#1d7a43",
  D: "#1f4fa3",
  Abs: "#5a6470",
});

export { COULEURS_DISCIPLINES, COULEURS_CODES_RESULTAT };
