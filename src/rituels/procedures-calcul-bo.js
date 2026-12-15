/* Les procédures des quatre calculs mentaux ajoutés au CP (voir calculs-cp-bo.js), au même format que
   procedures-calcul.js : ce que je regarde, la phrase à dire, un exemple fixe en étapes « ardoise », l'erreur fréquente,
   un dessin. Le panneau « Comment je fais ? » (procedure-panneau.js) les affiche.
   Couche : fonctions (rituels/), données.
   Données : rien lu ni écrit : des textes d'enseignant écrits une fois pour toutes.
   Accroches : aucune.
   Pourquoi ainsi : traces intermédiaires du B.O. du 31 octobre 2024 (47 + 8, 76 − 30, 50 − 6, 47 + 28) dites comme
     celles de procedures-calcul.js (mots entre astérisques mis en valeur) ; sortis de ce fichier, déjà au plafond de
     taille. Textes validés par Franck le 15 décembre 2026. */

/** Les procédures de ces objectifs, par objectif du rituel (mêmes clés que RIT_CALCULS). */
const PROCEDURES_BO = {
  plusunites: {
    regarde: "7 est tout près de la dizaine : il lui manque 3.",
    dire: "Je *complète la dizaine*, puis j'*ajoute ce qui reste*.",
    etapes: [
      ["47 + 8", "le calcul"],
      ["47 + 3 + 5", "8, c'est 3 et 5"],
      ["50 + 5", "j'ajoute ce qui reste"],
      ["55", ""],
    ],
    attention: "Après 50, j'ajoute 5, pas 8 (j'ai déjà ajouté 3).",
    dessin: { boites: { rouges: 7, bleus: 8 } },
  },
  moinsdizaines: {
    regarde: "J'enlève des dizaines entières : 10, 20, 30…",
    dire: "J'enlève les *dizaines aux dizaines* ; les unités ne bougent pas.",
    etapes: [
      ["76 − 30", "le calcul"],
      ["7 d 6 u − 3 d", "76, c'est 7 d et 6 u"],
      ["4 d 6 u", "trois dizaines de moins"],
      ["46", ""],
    ],
    attention: "Le chiffre des unités ne change pas.",
    dessin: { dizaines: { dizaines: 7, unites: 6, retirees: 3 } },
  },
  moinsunites: {
    regarde: "J'enlève un petit nombre à des dizaines entières.",
    dire: "J'*enlève 10*, puis je cherche *ce qu'il faut ajouter pour faire 10*.",
    etapes: [
      ["50 − 6", "le calcul"],
      ["50 − 10 = 40", "j'enlève 10"],
      ["40 + 4", "6 et 4 font 10 : je rends 4"],
      ["44", ""],
    ],
    attention: "J'ai enlevé 10 au lieu de 6 : je dois rendre 4, pas en enlever encore.",
    dessin: { dizaines: { dizaines: 5, unites: 0, retirees: 1 } },
    autre: { nom: "Passer par la dizaine", etapes: ["50 − 6", "50 − 5 − 1", "45 − 1", "44"] },
  },
  plusdeuxnombres: {
    regarde: "J'ajoute un nombre avec des dizaines et des unités.",
    dire: "J'ajoute d'abord les *dizaines*, puis les *unités*.",
    etapes: [
      ["47 + 28", "le calcul"],
      ["47 + 20 = 67", "j'ajoute les dizaines de 28"],
      ["67 + 8", "j'ajoute les unités de 28"],
      ["75", ""],
    ],
    attention: "28, c'est 2 dizaines et 8 unités : je ne les ajoute pas ensemble.",
    dessin: { dizaines: { dizaines: 4, unites: 7, ajoutees: 2 } },
    autre: { nom: "Passer par la dizaine", etapes: ["47 + 28", "47 + 3 + 25", "50 + 25", "75"] },
  },
};

export { PROCEDURES_BO };
