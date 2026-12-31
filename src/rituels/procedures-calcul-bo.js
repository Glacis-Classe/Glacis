/* Les procédures des quatre calculs mentaux ajoutés au CP (voir calculs-cp-bo.js), au même format que
   procedures-calcul.js : ce que je regarde, la phrase à dire, un exemple fixe en étapes « ardoise », l'erreur fréquente,
   un dessin. Le panneau « Comment je fais ? » (procedure-panneau.js) les affiche.
   Couche : fonctions (rituels/), données.
   Données : rien lu ni écrit : des textes d'enseignant écrits une fois pour toutes.
   Accroches : aucune.
   Pourquoi ainsi : traces intermédiaires du B.O. du 31 octobre 2024 (47 + 8, 76 − 30, 50 − 6, 47 + 28) dites comme
     celles de procedures-calcul.js (mots entre astérisques mis en valeur) ; sortis de ce fichier, déjà au plafond de
     taille. Textes validés le 15 décembre 2026 ; 50 − 6 et 47 + 28 repris le 27 décembre, avec son accord,
     pour mener d'abord le calcul comme le programme : casser une dizaine, réunir dizaines et unités. L'ancienne façon
     reste proposée comme une autre façon de faire. */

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
    dire: "Je *casse une dizaine* : 50, c'est *40 et 10*. J'enlève 6 à 10.",
    etapes: [
      ["50 − 6", "le calcul"],
      ["40 + 10", "je casse une dizaine"],
      ["40 + 4", "10 − 6 = 4 : j'enlève aux 10 unités"],
      ["44", ""],
    ],
    attention: "J'ai cassé une dizaine, il en reste une de moins : 50 − 6 ne fait pas 54.",
    dessin: { dizaines: { dizaines: 4, unites: 10, unitesRetirees: 6 } },
    autre: { nom: "Enlever 10, puis rendre 4", etapes: ["50 − 6", "50 − 10 + 4", "40 + 4", "44"] },
  },
  plusdeuxnombres: {
    regarde: "Les deux nombres ont des dizaines et des unités.",
    dire: "J'ajoute les *dizaines entre elles*, puis les *unités entre elles*.",
    etapes: [
      ["47 + 28", "le calcul"],
      ["40 + 20 = 60", "les dizaines"],
      ["7 + 8 = 15", "les unités"],
      ["75", "60 + 15"],
    ],
    attention: "7 et 8 font 15, une dizaine de plus : 47 + 28 ne fait pas 615.",
    dessin: { dizaines: { dizaines: 4, unites: 7, ajoutees: 2, unitesAjoutees: 8 } },
    autre: { nom: "Ajouter 28 en deux fois", etapes: ["47 + 28", "47 + 20 + 8", "67 + 8", "75"] },
  },
};

export { PROCEDURES_BO };
