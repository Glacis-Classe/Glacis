/* Calcul mental explicité (rituel) : un objectif, une procédure modèle dite à voix haute, puis une série de cartes de calcul.
   Couche : fonctions (rituels/).
   Données : lit la progression (RitProgression : objectifs de la période) et les réglages des rituels ; écrit la série gardée
     (RitMemo) et l'objectif choisi (RitProgression.modifier).
   Accroches : aucune.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js, un fichier par rituel ; les procédures (PROC) sont des textes
     d'enseignant, écrits par niveau.
     Boucle admise : l'un des 15 modules de la boucle des rituels (cause : tous appellent Rituels.rendre).
     Piste : une boucle propre de 15 modules. */

import { $, esc } from "../coeur/page.js";
import { alea, choix } from "./rituels.js";
import { ritImprimerCartes, RitMemo } from "./garder-imprimer.js";
import { RitOrganisation } from "./organisation.js";
import { Rituels } from "./problemes.js";
import { RIT_CALCULS } from "./progression-banque.js";
import { ritCarteCalcul, RitProgression, ritSerieCalculs } from "./progression.js";
import { RitFluence } from "./rituel-fluence.js";
import { nombreALaFrancaise, RitCartes, ritColonnes, ritNiveau, ritPalier, RitSerie } from "./rituels-multi-niveaux.js";

/* ---------- CALCUL MENTAL EXPLICITÉ : une procédure, un modèle, une série ---------- */
const PROC = {
  GS: [
    {
      nom: "Ajouter 1",
      objectif: "Ajouter 1, c'est dire le nombre suivant.",
      generateur: palier => {
        const nombre = alea(1, palier.x ? 15 : 8);
        return { question: `${nombre} + 1`, reponse: nombre + 1, explication: `après ${nombre}, il y a ${nombre + 1}` };
      },
    },
    {
      nom: "Les doubles",
      objectif: "Je connais les doubles avec mes doigts.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(1, 5);
        return {
          question: `${nombre} + ${nombre}`,
          reponse: 2 * nombre,
          explication: `${nombre} doigts et ${nombre} doigts`,
        };
      },
    },
  ],
  CP: [
    {
      nom: "Ajouter 10",
      objectif: "Pour ajouter 10, j'ajoute une dizaine : le chiffre des dizaines augmente de 1.",
      generateur: palier => {
        const nombre = alea(1, palier.e ? 39 : 89);
        return { question: `${nombre} + 10`, reponse: nombre + 10, explication: `${nombre} + 1 dizaine` };
      },
    },
    {
      nom: "Ajouter 9",
      objectif: "Pour ajouter 9, j'ajoute 10, puis j'enlève 1.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(2, palier.e ? 20 : 80);
        return {
          question: `${nombre} + 9`,
          reponse: nombre + 9,
          explication: `${nombre} + 10 − 1 = ${nombre + 10} − 1`,
        };
      },
    },
    {
      nom: "Les doubles",
      objectif: "Je connais les doubles jusqu'à 10 + 10.",
      generateur: palier => {
        const nombre = alea(1, palier.x ? 15 : 10);
        return { question: `${nombre} + ${nombre}`, reponse: 2 * nombre, explication: `le double de ${nombre}` };
      },
    },
    {
      nom: "Presque doubles",
      objectif: "6 + 7, c'est le double de 6, plus 1.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(2, 9);
        return {
          question: `${nombre} + ${nombre + 1}`,
          reponse: 2 * nombre + 1,
          explication: `${nombre} + ${nombre} + 1 = ${2 * nombre} + 1`,
        };
      },
    },
    {
      nom: "Compléments à 10",
      objectif: "Je connais les nombres qui vont ensemble pour faire 10.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(1, 9);
        return {
          question: `${nombre} + … = 10`,
          reponse: 10 - nombre,
          explication: `${nombre} + ${10 - nombre} = 10`,
          trou: true,
        };
      },
    },
    {
      nom: "Passer la dizaine",
      objectif: "8 + 5 : je complète d'abord à 10, puis j'ajoute ce qui reste.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(6, 9),
          autre = alea(11 - nombre, 9);
        return {
          question: `${nombre} + ${autre}`,
          reponse: nombre + autre,
          explication: `${nombre} + ${10 - nombre} + ${autre - (10 - nombre)} = 10 + ${autre - (10 - nombre)}`,
        };
      },
    },
    {
      nom: "Retirer 10",
      objectif: "Pour retirer 10, j'enlève une dizaine.",
      generateur: palier => {
        const nombre = alea(11, palier.e ? 40 : 99);
        return { question: `${nombre} − 10`, reponse: nombre - 10, explication: `${nombre} − 1 dizaine` };
      },
    },
  ],
  CE1: [
    {
      nom: "Ajouter 9 et 11",
      objectif: "+ 9, c'est + 10 − 1 ; + 11, c'est + 10 + 1.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(10, palier.e ? 50 : 88),
          k = choix([9, 11]);
        return {
          question: `${nombre} + ${k}`,
          reponse: nombre + k,
          explication: `${nombre} + 10 ${k === 9 ? "− 1" : "+ 1"}`,
        };
      },
    },
    {
      nom: "Soustraire 9",
      objectif: "Pour soustraire 9, j'enlève 10, puis j'ajoute 1.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(20, palier.e ? 60 : 99);
        return {
          question: `${nombre} − 9`,
          reponse: nombre - 9,
          explication: `${nombre} − 10 + 1 = ${nombre - 10} + 1`,
        };
      },
    },
    {
      nom: "Ajouter des dizaines",
      objectif: "34 + 20 : j'ajoute 2 dizaines au chiffre des dizaines.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(11, 59),
          nombreDizaines = alea(1, palier.x ? 6 : 4) * 10;
        return {
          question: `${nombre} + ${nombreDizaines}`,
          reponse: nombre + nombreDizaines,
          explication: `${Math.floor(nombre / 10)} + ${nombreDizaines / 10} dizaines, ${nombre % 10} unités`,
        };
      },
    },
    {
      nom: "Aller à la dizaine",
      objectif: "37 + … = 40 : je cherche le complément à la dizaine suivante.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(11, 89);
        const complement = 10 - (nombre % 10) || 10;
        return {
          question: `${nombre} + … = ${nombre + complement}`,
          reponse: complement,
          explication: `${nombre} + ${complement} = ${nombre + complement}`,
          trou: true,
        };
      },
    },
    {
      nom: "Doubles et moitiés",
      objectif: "Le double de 34 : double des dizaines et double des unités.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(11, palier.e ? 25 : 49);
        return Math.random() < 0.5
          ? {
              question: `double de ${nombre}`,
              reponse: 2 * nombre,
              explication: `${2 * Math.floor(nombre / 10) * 10} + ${2 * (nombre % 10)}`,
            }
          : {
              question: `moitié de ${2 * nombre}`,
              reponse: nombre,
              explication: `car ${nombre} + ${nombre} = ${2 * nombre}`,
            };
      },
    },
    {
      nom: "Multiplier par 10",
      objectif: "× 10 : chaque chiffre prend une valeur dix fois plus grande (unités → dizaines).",
      generateur: palier => {
        const nombre = alea(2, palier.x ? 99 : 30);
        return { question: `${nombre} × 10`, reponse: nombre * 10, explication: `${nombre} dizaines` };
      },
    },
  ],
  CE2: [
    {
      nom: "Multiplier par 5",
      objectif: "× 5, c'est × 10, puis la moitié.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(2, palier.e ? 20 : 48) * (palier.x ? 1 : 2);
        return {
          question: `${nombre} × 5`,
          reponse: nombre * 5,
          explication: `${nombre} × 10 = ${nombre * 10}, puis la moitié`,
        };
      },
    },
    {
      nom: "Multiplier par 20",
      objectif: "× 20, c'est × 2, puis × 10.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(2, palier.e ? 9 : 25);
        return {
          question: `${nombre} × 20`,
          reponse: nombre * 20,
          explication: `${nombre} × 2 = ${nombre * 2}, puis × 10`,
        };
      },
    },
    {
      nom: "Ajouter 19 et 21",
      objectif: "+ 19, c'est + 20 − 1 ; + 21, c'est + 20 + 1.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(20, 170),
          k = choix([19, 21, 29, 31]);
        const dizaineProche = Math.round(k / 10) * 10;
        return {
          question: `${nombre} + ${k}`,
          reponse: nombre + k,
          explication: `${nombre} + ${dizaineProche} ${k > dizaineProche ? "+" : "−"} ${Math.abs(k - dizaineProche)}`,
        };
      },
    },
    {
      nom: "Compléments à 100",
      objectif: "64 + … = 100 : je vais d'abord à la dizaine (70), puis à 100.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(11, 89);
        return {
          question: `${nombre} + … = 100`,
          reponse: 100 - nombre,
          explication:
            nombre % 10
              ? `${nombre} → ${Math.ceil(nombre / 10) * 10} → 100 : ${10 - (nombre % 10)} + ${100 - Math.ceil(nombre / 10) * 10}`
              : `${nombre} + ${100 - nombre} = 100`,
          trou: true,
        };
      },
    },
    {
      nom: "Décomposer pour multiplier",
      objectif: "23 × 4 = 20 × 4 + 3 × 4.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(11, palier.x ? 49 : 29),
          autre = alea(2, palier.e ? 4 : 9);
        return {
          question: `${nombre} × ${autre}`,
          reponse: nombre * autre,
          explication: `${Math.floor(nombre / 10) * 10} × ${autre} + ${nombre % 10} × ${autre} = ${Math.floor(nombre / 10) * 10 * autre} + ${(nombre % 10) * autre}`,
        };
      },
    },
    {
      nom: "Soustraire en passant par la dizaine",
      objectif: "52 − 7 : j'enlève 2 pour arriver à 50, puis encore 5.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(21, 98),
          unites = nombre % 10 || 1,
          autre = alea(unites + 1, 9);
        return {
          question: `${nombre} − ${autre}`,
          reponse: nombre - autre,
          explication: `${nombre} − ${unites} − ${autre - unites} = ${nombre - unites} − ${autre - unites}`,
        };
      },
    },
  ],
  CM1: [
    {
      nom: "Multiplier par 4",
      objectif: "× 4, c'est le double du double.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: palier => {
        const nombre = alea(12, palier.x ? 250 : 60);
        return {
          question: `${nombre} × 4`,
          reponse: nombre * 4,
          explication: `${nombre} → ${nombre * 2} → ${nombre * 4}`,
        };
      },
    },
    {
      nom: "Multiplier par 25",
      objectif: "× 25, c'est × 100, puis divisé par 4.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(1, 12) * 4;
        return {
          question: `${nombre} × 25`,
          reponse: nombre * 25,
          explication: `${nombre} × 100 = ${nombre * 100}, puis ÷ 4`,
        };
      },
    },
    {
      nom: "Compléments à 1 000",
      objectif: "650 + … = 1 000 : je complète à la centaine, puis à 1 000.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(11, 99) * 10;
        return {
          question: `${nombre} + … = 1 000`,
          reponse: 1000 - nombre,
          explication: `${nombre} → ${Math.ceil(nombre / 100) * 100} → 1 000`,
          trou: true,
        };
      },
    },
    {
      nom: "× 10, × 100, × 1 000",
      objectif: "Multiplier par 10, 100, 1 000 : chaque chiffre glisse de 1, 2 ou 3 rangs vers la gauche.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(2, 999),
          k = choix([10, 100, 1000]);
        return {
          question: `${nombre} × ${nombreALaFrancaise(k)}`,
          reponse: nombre * k,
          explication: `${String(k).length - 1} rang${k > 10 ? "s" : ""} vers la gauche`,
        };
      },
    },
    {
      nom: "Diviser par 10 et 100",
      objectif: "÷ 10 : chaque chiffre glisse d'un rang vers la droite ; on peut obtenir un nombre décimal.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(11, 999),
          k = choix([10, 100]);
        return {
          question: `${nombre} ÷ ${k}`,
          reponse: +(nombre / k).toFixed(2),
          explication: `${k === 10 ? "un rang" : "deux rangs"} vers la droite`,
        };
      },
    },
    {
      nom: "Multiplier par 9",
      objectif: "× 9, c'est × 10, puis on retire une fois le nombre.",
      generateur: () => {
        const nombre = alea(12, 60);
        return { question: `${nombre} × 9`, reponse: nombre * 9, explication: `${nombre * 10} − ${nombre}` };
      },
    },
  ],
  CM2: [
    {
      nom: "Multiplier par 50",
      objectif: "× 50, c'est × 100, puis la moitié.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(2, 40) * 2;
        return {
          question: `${nombre} × 50`,
          reponse: nombre * 50,
          explication: `${nombre} × 100 = ${nombre * 100}, puis ÷ 2`,
        };
      },
    },
    {
      nom: "Multiplier par 11",
      objectif: "× 11, c'est × 10, plus une fois le nombre.",
      generateur: () => {
        const nombre = alea(12, 90);
        return { question: `${nombre} × 11`, reponse: nombre * 11, explication: `${nombre * 10} + ${nombre}` };
      },
    },
    {
      nom: "Prendre 10 % et 50 %",
      objectif: "10 %, c'est diviser par 10 ; 50 %, c'est la moitié.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(2, 90) * 10,
          k = choix([10, 50]);
        return {
          question: `${k} % de ${nombre}`,
          reponse: (nombre * k) / 100,
          explication: k === 10 ? `${nombre} ÷ 10` : `la moitié de ${nombre}`,
        };
      },
    },
    {
      nom: "Diviser par 5",
      objectif: "÷ 5, c'est × 2, puis ÷ 10.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(2, 90) * 5;
        return {
          question: `${nombre} ÷ 5`,
          reponse: nombre / 5,
          explication: `${nombre} × 2 = ${nombre * 2}, puis ÷ 10`,
        };
      },
    },
    {
      nom: "Compléments à l'unité",
      objectif: "0,35 + … = 1 : je complète les centièmes, puis les dixièmes.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(1, 99);
        return {
          question: `${nombreALaFrancaise(nombre / 100)} + … = 1`,
          reponse: +(1 - nombre / 100).toFixed(2),
          explication: `${nombre} centièmes + ${100 - nombre} centièmes = 100 centièmes`,
          trou: true,
        };
      },
    },
    {
      nom: "Multiplier un décimal par 10, 100, 1 000",
      objectif: "× 10 : la virgule… ne bouge pas ! Ce sont les chiffres qui glissent d'un rang vers la gauche.",
      /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
      generateur: () => {
        const nombre = alea(11, 9999) / 100,
          k = choix([10, 100, 1000]);
        return {
          question: `${nombreALaFrancaise(nombre)} × ${nombreALaFrancaise(k)}`,
          reponse: +(nombre * k).toFixed(2),
          explication: `${String(k).length - 1} rang${k > 10 ? "s" : ""} vers la gauche`,
        };
      },
    },
  ],
};
/* ---------- CALCUL MENTAL : 6 à 12 calculs (avec aide, deux de moins, au moins 4), minuteur, lignes de couleurs, plan à
   plastifier (socle commun RitSerie, plus haut) ; les mêmes couleurs dans le widget « Calcul mental » de l'Accueil ---------- */
/** Le rituel de calcul mental explicité : objectif, procédure modèle, série de cartes. */
const RitCalcul = {
  VALEURS: [6, 7, 8, 9, 10, 11, 12],
  reglages() {
    const reglages = RitSerie.reglages("calcul");
    return { n: this.VALEURS.includes(reglages.n) ? reglages.n : 6, minuteur: reglages.minuteur };
  },
  nombre(aide) {
    const n = this.reglages().n;
    return aide ? Math.max(4, n - 2) : n;
  },
  /* la clé de la série en mémoire (RitMemo) : objectif, palier, candidats et nombre de calculs (aussi pour les séances) */
  cle() {
    const progression = RitProgression;
    return [
      progression.scope("calcul"),
      ritPalier(),
      progression.candidats("calcul").join(","),
      this.nombre(progression.contexte().aide),
    ].join("|");
  },
  colonnes(n) {
    return ritColonnes(n);
  },
  procs() {
    return PROC[ritNiveau()] || PROC.CP;
  },
  /* la série est tirée sous la limite des nombres choisie (progression) */
  preparer(...suite) {
    return RitProgression.sousLimite(() => this.preparerSerie(...suite));
  },
  /** Prépare la série d'opérations de la procédure choisie (gardée en mémoire tant que la clé ne change pas). */
  preparerSerie() {
    const progression = RitProgression,
      contexte = progression.contexte(),
      ids = progression.candidats("calcul");
    if (!ids.length) return null;
    const nombreCalculs = this.nombre(contexte.aide),
      defaut = RIT_CALCULS[progression.objectif("calcul")],
      cle = this.cle();
    /* série toujours complète, même quand « Nombres jusqu'à » est trop petit pour l'objectif : ritSerieCalculs (progression.js) */
    return RitMemo.prendre("calcul", cle, () => ({
      nom: defaut.nom,
      ...ritSerieCalculs(ids, contexte, nombreCalculs),
    }));
  },
  /* calcul réfléchi, ou fluence selon le format choisi (organisation) */
  rendre() {
    RitOrganisation.formatCalcul() === "fluence" ? RitFluence.rendre() : this.rendreCalcul();
    RitOrganisation.format(
      "rcFormat",
      [
        ["calcul", "Calcul réfléchi"],
        ["fluence", "Fluence"],
      ],
      RitOrganisation.formatCalcul(),
      format => {
        RitProgression.modifier(reglages => (reglages.calcFormat = format));
        Rituels.rendre();
      }
    );
  },
  /** Dessine le rituel de calcul mental : procédure, modèle et série d'opérations. */
  rendreCalcul() {
    const progression = RitProgression,
      config = progression.config(),
      contexte = progression.contexte(),
      ids = progression.candidats("calcul");
    $("#ritOpts").innerHTML = progression.selectObjectif("calcul");
    progression.brancherObjectif("calcul");
    if (!ids.length) {
      progression.vide("calcul");
      return;
    }
    const id = progression.objectif("calcul"),
      defaut = RIT_CALCULS[id];
    RitSerie.options("calcul", {
      nom: "Calculs",
      titre: "Nombre de calculs de la série (avec aide : deux de moins)",
      valeurs: this.VALEURS,
      defaut: 6,
    });
    const data = this.preparer(),
      reg = this.reglages(),
      lance = RitSerie.arme("calcul") && reg.minuteur > 0;
    const cartes = data.cartes.map(carte => ritCarteCalcul(carte, contexte.aide)),
      exemple = ritCarteCalcul(data.exemple);
    RitCartes.monter($("#ritZone"), {
      remplace: true,
      taillePolice: cartes.length > 9 ? 2 : 2.3,
      memo: "calcul",
      lignes: true,
      chrono: lance ? { duree: reg.minuteur } : null,
      plan: () => RitSerie.plan({ titre: "Calcul mental", grille: cartes.length }),
      // la fiche des réponses de la série, à imprimer
      corrige: () =>
        RitSerie.corrige({
          titre: "Calcul mental",
          grille: data.cartes.map(carte => nombreALaFrancaise(carte.reponse)),
        }),
      tete: `<div class="rituelCalculTete"><div class="rituelCalculObjectif"><span class="rituelCalculEtiquette">${config.mode === "revoir" ? "Révisions" : "Objectif"}</span>${config.mode === "revoir" ? "Retrouver et choisir parmi les procédures déjà enseignées" : esc(defaut.nom)}</div>
        ${config.mode === "apprendre" ? `<div class="rituelCalculExemple"><span class="rituelCalculEtiquette">Exemple expliqué</span>${exemple.reponse}<small>${exemple.explication}</small></div>` : config.mode === "entrainer" ? `<details class="rpModele"><summary>Un exemple pour aider</summary>${exemple.reponse}<small>${exemple.explication}</small></details>` : ""}
        ${data.limite && data.jusqua > data.limite ? `<div class="rpAppui rpLim">« Nombres jusqu'à ${nombreALaFrancaise(data.limite)} » est trop petit pour ${config.mode === "revoir" ? "ces objectifs" : "cet objectif"} : cette série va jusqu'à ${nombreALaFrancaise(data.jusqua)}.</div>` : ""}
        ${contexte.aide ? `<div class="rpAppui">Appui : ${esc(defaut.pre)} · Jetons, doigts ou trace intermédiaire possibles selon le calcul.</div>` : ""}
        ${ritPalier() === "expert" ? '<div class="rpAppui">Après la recherche : comparer deux démarches, dire laquelle convient aux nombres et vérifier.</div>' : ""}</div>`,
      cartes,
      /** Tire une nouvelle série d'opérations et redessine. */
      regen: () => {
        RitMemo.oublier("calcul");
        RitSerie.armer("calcul");
        this.rendre();
        progression.controles();
      },
      /** Imprime la série d'opérations. */
      imprimer: () =>
        ritImprimerCartes({
          titre: "Calcul mental · " + data.nom,
          consigne: "Calcule, puis vérifie.",
          cartes,
          tete: config.mode === "apprendre" ? `<p>Exemple : ${exemple.reponse}</p>` : "",
        }),
    });
    if (lance) RitCartes.chrono(); // le minuteur part avec la nouvelle série
    progression.fiche("calcul");
  },
};

export { RitCalcul };
