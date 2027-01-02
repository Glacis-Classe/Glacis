// couvre: coeur/page.js coeur/temps.js coeur/preferences.js eleves/eleves-et-appel.js rituels/rituels.js rituels/problemes-donnees.js rituels/problemes-enonces.js rituels/problemes.js rituels/problemes-dessins.js rituels/rituels-multi-niveaux.js rituels/rituel-date.js rituels/rituel-nombre.js rituels/rituel-fluence.js rituels/rituel-calcul.js rituels/rituel-lecture.js rituels/rituels-registre.js rituels/garder-imprimer.js outils/numeration-dessin.js outils/fleur-dessins.js rituels/fleur-des-nombres.js rituels/progression-banque.js rituels/progression.js rituels/progression-problemes.js rituels/organisation.js rituels/seances.js rituels/textes-mis-en-forme.js rituels/onglet-rituels.js rituels/serie-de-cartes.js rituels/cartes-des-rituels.js rituels/procedures-calcul.js rituels/rituel-mot.js rituels/problemes-manipuler.js
/* Rituels de maths (rituels/) : les cartes de calcul et les problèmes fabriqués au hasard sont justes et restent dans
   les nombres de la période ; une séance enregistrée dans le dossier est contrôlée avant d'être reprise. */
import "./page-glacis.mjs";
import { avecUneAutreValeur, valeurs } from "./fichiers-recus.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { Store } from "../../src/coeur/stockage.js";
import { PB_NOMS_TYPES, PB_OBJETS } from "../../src/rituels/problemes-donnees.js";
import { alea, choix, ritPrefs, ritRegler } from "../../src/rituels/rituels.js";
import { contexteEnonce, ENONCES } from "../../src/rituels/problemes-enonces.js";
import { ritNiveau } from "../../src/rituels/rituels-multi-niveaux.js";
import { RIT_ANNEE, RIT_CALCULS, RIT_PROBLEMES } from "../../src/rituels/progression-banque.js";
import { RitProgression } from "../../src/rituels/progression.js";
import { RitMemo } from "../../src/rituels/garder-imprimer.js";
import { RitFluence } from "../../src/rituels/rituel-fluence.js";
import { Probleme } from "../../src/rituels/problemes.js";
import { RitProblemes } from "../../src/rituels/progression-problemes.js";
import { RITUELS } from "../../src/rituels/rituels-registre.js";
import "../../src/rituels/problemes-dessins.js";
import { RitSeances } from "../../src/rituels/seances.js";

/* un calcul écrit en toutes lettres (× ÷ :, moitié, double) traduit en opérations de JavaScript */
const lire = texte =>
  String(texte)
    .replace(/(\d)\s(?=\d{3}\b)/g, "$1")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/×/g, "*")
    .replace(/[−–]/g, "-")
    .replace(/÷|:/g, "/")
    .replace(/moitié de (\d+(?:\.\d+)?)/g, "($1/2)")
    .replace(/double de (\d+(?:\.\d+)?)/g, "($1*2)");
/** Résultat d'un calcul écrit (signes de l'écran compris) ; refuse ce qui n'est pas un calcul. */
const calc = texte => {
  const operation = lire(texte);
  if (!/^[\d.\s+\-*/()]+$/.test(operation)) throw new Error("calcul illisible : " + texte);
  return Function(`return (${operation})`)();
};
const proche = (premier, second) => Math.abs(premier - second) < 1e-9;
const propre = reponse =>
  typeof reponse !== "number" || Number.isInteger(reponse) || String(reponse).split(".")[1].length <= 3; // ni 0.06000000000000005, ni NaN
const reglerNiveau = (niveau, periode) => {
  Store.memoire.prefs = { rituels: { niveau: niveau, progression: { [niveau]: { periodeFixe: true, periode } } } };
};
const tous = essayer => {
  for (const [niveau, annee] of Object.entries(RIT_ANNEE)) for (let k = 0; k < 5; k++) essayer(niveau, k + 1, annee);
};

bloc("progressions : chaque objectif conseillé existe, pour chaque niveau et chaque période", () => {
  tous((niveau, periode, annee) => {
    for (const id of annee.calcul[periode - 1]) vrai(RIT_CALCULS[id], `${niveau} P${periode} calcul ${id}`);
    for (const id of annee.problemes[periode - 1]) vrai(RIT_PROBLEMES[id], `${niveau} P${periode} problème ${id}`);
    vrai(annee.n[periode - 1] >= annee.n[Math.max(0, periode - 2)], `${niveau} : nombres croissants`);
  });
});
bloc("niveau et période d'après les réglages des rituels", () => {
  reglerNiveau("CE1", 3);
  egal(ritNiveau(), "CE1");
  egal(RitProgression.config().periode, 3);
  egal(RitProgression.contexte().max, RIT_ANNEE.CE1.n[2]);
  Store.memoire.prefs = {};
  Store.memoire.cal = {
    vacances: [
      { nom: "Vacances de la Toussaint", debut: "2026-10-17" },
      { nom: "Vacances de Noël", debut: "2026-12-19" },
    ],
  };
  egal(ritNiveau(), "CP", "par défaut : le niveau de la classe");
  egal(RitProgression.config().periode, 2, "5 novembre : période 2 d'après le calendrier");
});
/** La carte a une question et une réponse, sans valeur manquante. */
const carteComplete = ({ question, reponse, explication }) =>
  typeof question === "string" &&
  reponse !== undefined &&
  reponse !== "" &&
  !/undefined|NaN/.test(question + reponse + explication);
/** La réponse est juste ; dans une carte à trou, elle est remise dans le trou et l'égalité est vérifiée. */
const reponseJuste = (question, reponse) => {
  if (!question.includes("…")) return proche(calc(question), reponse);
  const [gauche, droite] = question.split("=");
  return proche(calc(gauche.replace("…", `(${reponse})`)), calc(droite));
};
/** Ce qui ne va pas dans une carte complète ; `max` : le plus grand nombre permis (rien pour un objectif d'une autre période). */
const defautsDeLaCarte = (carte, max = Infinity) => {
  const defauts = [],
    reponse = typeof carte.reponse === "string" ? calc(carte.reponse) : carte.reponse,
    nombres = (lire(carte.question).match(/\d+(\.\d+)?/g) || []).map(Number).concat([reponse]);
  if (!propre(carte.reponse)) defauts.push("nombre mal arrondi");
  if (!reponseJuste(carte.question, reponse)) defauts.push("faux");
  if (reponse < 0) defauts.push("négatif");
  if (nombres.some(nombre => nombre > max)) defauts.push("au-delà de " + max);
  return defauts;
};
bloc(
  "cartes de calcul : réponse juste, nombre propre, dans les nombres de la période (tous niveaux, 200 cartes par objectif)",
  () => {
    const ennuis = [];
    let verifiees = 0,
      trous = 0;
    /** Tire une carte et note ses défauts. */
    const essayer = (id, contexte, max) => {
      const carte = RIT_CALCULS[id].generateur(contexte),
        dit = `${contexte.niveau} P${contexte.periode} ${id} : ${carte.question} → ${carte.reponse}`;
      if (!carteComplete(carte)) {
        ennuis.push("incomplet " + dit);
        return;
      }
      verifiees++;
      if (carte.question.includes("…")) trous++;
      try {
        ennuis.push(...defautsDeLaCarte(carte, max).map(defaut => `${defaut} ${dit}`));
      } catch (e) {
        ennuis.push(e.message + " · " + dit);
      }
    };
    tous((niveau, periode, annee) => {
      // le contexte de la période : nombres maximum, tables de 2 à 10, pas de limite choisie
      const contexte = {
        niveau,
        periode,
        max: annee.n[periode - 1],
        pbMax: annee.pb[periode - 1],
        tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
        limite: null,
      };
      for (const id of new Set(annee.calcul.flat())) {
        const max = annee.calcul[periode - 1].includes(id) ? contexte.max : undefined;
        for (let i = 0; i < 200; i++) essayer(id, contexte, max);
      }
    });
    egal(ennuis.slice(0, 6), [], `${ennuis.length} carte(s) en défaut`);
    vrai(verifiees > 20000 && trous > 2000, `${verifiees} cartes, ${trous} à trou`);
  }
);
/** Les deux membres calculés d'une égalité de la solution ; null si c'est autre chose (un calcul écrit en mots). */
const membresCalcules = solution => {
  const membres = String(solution).split("=");
  if (membres.length !== 2) return null;
  try {
    return membres.map(calc);
  } catch {
    return null;
  }
};
/** Ce qui ne va pas dans l'énoncé ou la réponse d'un problème. */
const defautsDuProbleme = ({ texte, reponse, resultat }) => {
  const defauts = [];
  if (typeof texte !== "string" || !texte.trim() || /undefined|NaN|null/.test(texte + reponse))
    defauts.push("incomplet");
  if (typeof resultat === "number" && (!(resultat >= 0) || !propre(resultat))) defauts.push("réponse " + resultat);
  return defauts;
};
bloc(
  "problèmes : calculs de la solution justes, réponse donnée, nombres de la période (tous niveaux, 40 par objectif)",
  () => {
    const ennuis = [];
    let n = 0,
      egalites = 0;
    /** Tire un problème de l'objectif et note ses défauts ; `origine` : le niveau, la période et l'objectif. */
    const essayer = (id, origine) => {
      const probleme = RitProblemes.tirer(id);
      if (!probleme) {
        ennuis.push(`${origine} : rien`);
        return;
      }
      n++;
      const dit = `${origine} : ${probleme.texte} → ${probleme.reponse}`,
        calculs = (probleme.calcSol || []).map(membresCalcules).filter(Boolean),
        defauts = defautsDuProbleme(probleme);
      egalites += calculs.length;
      for (const [gauche, droite] of calculs) if (!proche(gauche, droite)) defauts.push(`faux (${gauche} = ${droite})`);
      ennuis.push(...defauts.map(defaut => `${defaut} ${dit}`));
    };
    tous((niveau, periode, annee) => {
      reglerNiveau(niveau, periode);
      for (const id of annee.problemes[periode - 1])
        for (let i = 0; i < 40; i++) essayer(id, `${niveau} P${periode} ${id}`);
    });
    egal(ennuis.slice(0, 6), [], `${ennuis.length} problème(s) en défaut`);
    vrai(n > 1000, `${n} problèmes`);
    vrai(egalites > n / 2, `${egalites} calculs vérifiés pour ${n} problèmes`);
  }
);

/* une séance enregistrée minimale (documents/rituels/*.rituels.json), comme RitSeances.donnees() l'écrit */
const seance = () => ({
  format: "ma-classe-rituels",
  version: 1,
  date: "2026-11-05T09:00:00.000Z",
  niveau: "CP",
  configuration: { periode: 2, mode: "entrainer", tables: [2, 5, 10] },
  reglages: { flash: { min: 0, max: 10, representations: ["de", "doigts"], duree: 2 } },
  visibles: ["flash", "calcul"],
  series: {
    calcul: { cartes: [{ question: "3 + 4", reponse: 7 }], exemple: { question: "2 + 2", reponse: 4 } },
    fluence: [{ question: "5 + … = 10", reponse: 5 }],
  },
  verrous: {},
  flash: { n: null, representation: "de", phase: "vide", cartesMontrees: 0 },
  mot: { mot: "", phrase: "" },
});
/** Une séance modifiée par `muter` doit être refusée, avec un message qui répond au motif. */
const refusee = (muter, motif) => {
  const brouillon = seance();
  muter(brouillon);
  try {
    RitSeances.valider(brouillon);
  } catch (e) {
    vrai(motif.test(e.message), e.message);
    return;
  }
  throw new Error("séance acceptée à tort");
};
bloc("séance enregistrée : reprise telle quelle si elle est complète", () => {
  const brouillon = seance();
  egal(RitSeances.valider(brouillon), seance());
});
bloc("séance enregistrée : fichier abîmé ou d'un autre format refusé", () => {
  refusee(brouillon => (brouillon.format = "autre"), /incompatible/);
  refusee(brouillon => (brouillon.niveau = "6e"), /incompatible/);
  refusee(brouillon => (brouillon.visibles = ["inconnu"]), /incompatible/);
  refusee(brouillon => (brouillon.configuration.tables = [1, 11]), /progression invalides/);
  refusee(brouillon => (brouillon.configuration.mode = "jouer"), /progression invalides/);
  refusee(brouillon => (brouillon.series.calcul.cartes = [{ question: 3, reponse: 7 }]), /Calculs incomplets/);
  refusee(brouillon => delete brouillon.series.fluence, /manquants/);
  refusee(brouillon => (brouillon.reglages.flash.representations = ["tambour"]), /Flash invalides/);
  refusee(brouillon => (brouillon.reglages.flash.max = -1), /Flash invalides/);
  refusee(brouillon => (brouillon.reglages.palier = "inconnu"), /Palier invalide/);
  refusee(brouillon => (brouillon.flash.phase = "ailleurs"), /Carte Flash invalide/);
  refusee(brouillon => (brouillon.mot.mot = 3), /Mot ou phrase/);
});
/* un piège sans danger : s'il devenait une balise, il laisserait une trace */
const PIEGE = `<img src=x onerror="window.__piege=1">`,
  PIEGE_EN_TEXTE = `&lt;img src=x onerror="window.__piege=1"&gt;`;
bloc("séance reçue d'un collègue : une balise étrangère devient du texte, la mise en forme de Glacis reste", () => {
  const recue = seance();
  recue.series.calcul.cartes[0] = { question: PIEGE, reponse: PIEGE };
  recue.series.calcul.exemple = { question: PIEGE, reponse: 4 };
  recue.series.fluence = [
    {
      question: `5 + <i class='rituelEquationTrou'>…</i> = 10${PIEGE}`,
      reponse: `5 + <b>5</b> = 10`,
      explication: `<b>5</b>${PIEGE}`,
    },
    { question: `<i class="eqT">…</i>`, reponse: `<b onclick="x()">1</b><script>x()</script><b class="autre">2</b>` },
  ];
  recue.series.pb = { texte: `<b class="pbN">3</b> < 5 ${PIEGE}<svg/onload=x()>`, reponse: "Il en reste 2." };
  const { calcul, fluence, pb: probleme } = RitSeances.valider(recue).series;
  egal(calcul.cartes[0], { question: PIEGE_EN_TEXTE, reponse: PIEGE_EN_TEXTE });
  egal(calcul.exemple, { question: PIEGE_EN_TEXTE, reponse: 4 });
  egal(fluence[0].question, `5 + <i class='rituelEquationTrou'>…</i> = 10${PIEGE_EN_TEXTE}`);
  egal(fluence[0].reponse, "5 + <b>5</b> = 10");
  egal(fluence[0].explication, `<b>5</b>${PIEGE_EN_TEXTE}`);
  egal(fluence[1].question, `<i class="rituelEquationTrou">…</i>`);
  egal(fluence[1].reponse, `&lt;b onclick="x()"&gt;1</b>&lt;script&gt;x()&lt;/script&gt;<b>2</b>`);
  egal(probleme.texte, `<b class="problemeNombreGras">3</b> &lt; 5 ${PIEGE_EN_TEXTE}&lt;svg/onload=x()&gt;`);
  // une séance est filtrée à la lecture, puis à la reprise : la seconde fois ne change plus rien
  const filtree = JSON.stringify(recue);
  egal(JSON.stringify(RitSeances.valider(recue)), filtree);
});
bloc("série gardée : relue du dossier, ses textes mis en forme sont filtrés à chaque usage", () => {
  const verrous = {};
  const garder = (id, data) => (verrous[RitMemo.cle(id)] = { data, le: "2026-11-05", niveau: ritNiveau() });
  garder("calcul", { cartes: [{ question: PIEGE, reponse: PIEGE }], exemple: { question: "3 + 4", reponse: 7 } });
  garder("fluence", [{ question: PIEGE, reponse: `<b class="pbN">5</b>`, explication: PIEGE }]);
  garder("pb", { texte: `<b>3</b> billes${PIEGE}`, reponse: "5 billes" });
  garder("nombre", { questions: [12, 15] });
  // la clé d'une ancienne série ne nomme plus son rituel, et ses données peuvent être de n'importe quelle forme
  verrous["ancienne-serie"] = { data: { cartes: [null, { question: { toString: 1 }, reponse: [PIEGE] }], texte: 12 } };
  const avant = JSON.stringify(verrous);
  ritRegler(prefs => (prefs.verrous = verrous));

  const calcul = RitMemo.verrou("calcul").data;
  egal(calcul.cartes, [{ question: PIEGE_EN_TEXTE, reponse: PIEGE_EN_TEXTE }]);
  egal(calcul.exemple, { question: "3 + 4", reponse: 7 }, "un résultat en nombre reste un nombre");
  egal(RitMemo.verrou("pb").data.texte, `<b>3</b> billes${PIEGE_EN_TEXTE}`);
  egal(RitMemo.verrou("nombre").data, { questions: [12, 15] });
  egal(RitMemo.verrou("lecture"), null, "aucune série gardée");
  egal(
    RitMemo.prendre("fluence", "une clé", () => vrai(false, "la série gardée passe avant une neuve")),
    [{ question: PIEGE_EN_TEXTE, reponse: `<b class="problemeNombreGras">5</b>`, explication: PIEGE_EN_TEXTE }]
  );
  egal(RitMemo.verrous()["ancienne-serie"].data, { cartes: [null, { question: "", reponse: "" }], texte: "12" });
  vrai(!/<img/.test(JSON.stringify(RitMemo.verrous())), "aucune balise étrangère");
  egal(JSON.stringify(ritPrefs().verrous), avant, "ce que l'enseignant a gardé n'est pas réécrit");
  ritRegler(prefs => delete prefs.verrous);
});
bloc("séance reçue d'un collègue : un schéma sans vrais nombres est refusé", () => {
  const partie = { valeur: 2 };
  const avecSchema = schema => recue =>
    (recue.series.pb = { texte: "Un problème.", reponse: "Une réponse.", schemas: [schema] });
  for (const schema of [
    "schéma",
    { k: "autre", tout: partie },
    { k: "pt", tout: { valeur: PIEGE }, parties: [partie] },
    { k: "pt", tout: partie, parties: [{ valeur: PIEGE }] },
    { k: "comp", comparees: [partie], ecart: partie },
    { k: "comp", comparees: [partie, partie], ecart: { valeur: PIEGE } },
    { k: "mult", n: PIEGE, part: partie, tout: partie },
    { k: "mult", n: 1e9, part: partie, tout: partie },
    { k: "mult", n: -2, part: partie, tout: partie },
    { k: "pt", tout: partie, parties: [{ valeur: -5 }] },
    { k: "pt", tout: partie, parties: [{ valeur: 1e12 }] },
    { k: "pt", tout: partie, parties: [{ valeur: 2, etiquette: { texte: "a" } }] },
    { k: "pt", tout: { valeur: 2, inconnue: PIEGE }, parties: [partie] },
    // un écart plus grand que les deux quantités, ou deux quantités nulles : rien à comparer
    { k: "comp", comparees: [partie, partie], ecart: { valeur: 3 }, tout: { valeur: 4 } },
    { k: "comp", comparees: [{ valeur: 0 }, { valeur: 0 }], ecart: { valeur: 0 }, tout: { valeur: 0 } },
  ])
    refusee(avecSchema(schema), /Problème incomplet/);
});
/** Une séance où chaque rituel a gardé quelque chose. */
const seanceComplete = () => {
  const complete = seance();
  complete.verrous = { calcul: "2026-11-05" };
  complete.flash = { n: 4, representation: "de", phase: "vide", cartesMontrees: 1 };
  complete.mot = { mot: "la lune", phrase: "La lune brille." };
  complete.affichage = { problemes: { phase: 1, aides: { schema: true } }, lecture: { i: 0, phase: "mot" } };
  complete.series.calcul.cartes[0] = { question: "3 + 4", reponse: 7, explication: "7, c'est 3 et 4", trou: true };
  complete.series.fluence[0].explication = "5 et 5";
  complete.series.pb = {
    texte: "Un problème.",
    reponse: "5 billes",
    resultat: 5,
    calculs: ["4 + 1 = ?"],
    calcSol: ["4 + 1 = 5"],
    quantites: [[4, "🔵"]],
    pictogramme: "🔵",
    typeProbleme: "tout",
    unite: "billes",
    suite: false,
    schemas: [
      { k: "pt", tout: { valeur: 5, inconnue: true }, parties: [{ valeur: 4, etiquette: "a" }, { valeur: 1 }] },
      { k: "mult", n: 2, part: { valeur: 4 }, tout: { valeur: 8 } },
    ],
  };
  return complete;
};
bloc(
  "séance reçue d'un collègue : un objet ou une liste ne remplace jamais un texte, un nombre ou un oui ou non",
  () => {
    const avant = JSON.stringify(seanceComplete());
    egal(JSON.stringify(RitSeances.valider(seanceComplete())), avant);
    // ni la date (celle du fichier, jamais affichée), ni un verrou (oui ou non, quelle que soit sa valeur) ne s'affichent
    const sansEffet = /^(date|verrous)/;
    for (const [chemin] of valeurs(seanceComplete())) {
      if (sansEffet.test(chemin[0])) continue;
      for (const valeur of [{ texte: PIEGE }, [PIEGE]]) {
        let refus = "";
        try {
          RitSeances.valider(avecUneAutreValeur(seanceComplete(), chemin, valeur));
        } catch (e) {
          refus = e.message;
        }
        vrai(refus, chemin.join(".") + " accepté : " + JSON.stringify(valeur));
      }
    }
  }
);
bloc("séance enregistrée : tout ce que tirent les rituels est repris sans une retouche, à chaque niveau", () => {
  graine(2029);
  tous((niveau, periode, annee) => {
    reglerNiveau(niveau, periode);
    const recue = seance();
    /** Reprend la séance et compare ses séries à celles d'avant. */
    const intacte = motif => {
      const avant = JSON.stringify(recue.series);
      egal(JSON.stringify(RitSeances.valider(recue).series), avant, `${niveau} P${periode} ${motif}`);
    };
    for (const id of annee.calcul[periode - 1]) {
      const cartes = Array.from({ length: 6 }, () => RIT_CALCULS[id].generateur(RitProgression.contexte()));
      recue.series.calcul = { cartes, exemple: cartes[0] };
      intacte(id);
    }
    for (const id of annee.problemes[periode - 1])
      for (let i = 0; i < 4; i++) {
        recue.series.pb = RitProblemes.tirerUn(id);
        intacte(id);
      }
    recue.series.fluence = RitFluence.preparer();
    intacte("fluence");
  });
  for (const type of Object.keys(PB_NOMS_TYPES))
    for (const max of [5, 20, 100]) {
      Probleme.fabriquer(type, max);
      const recue = seance();
      recue.series.pb = Probleme.problemeCourant;
      const avant = JSON.stringify(recue.series);
      egal(JSON.stringify(RitSeances.valider(recue).series), avant, type);
    }
  Store.memoire.prefs = {};
});
bloc("dessin d'un problème : le pictogramme et les quantités sont posés comme du texte", () => {
  const schema = { k: "pt", tout: { valeur: 3 }, parties: [{ valeur: 1 }, { valeur: PIEGE }] };
  vrai(!Probleme.schema(schema, PIEGE, true).includes("<img"), "schéma illustré");
  vrai(!Probleme.dessins([[2, PIEGE]]).includes("<img"), "petits dessins");
});
bloc("ancienne séance : « Mon rituel de Maths / de Français » retirés sans bloquer le reste", () => {
  const brouillon = seance();
  brouillon.visibles.push("p2maths");
  brouillon.series.p2maths = { x: 1 };
  brouillon.verrous.p2maths = null;
  const reprise = RitSeances.valider(brouillon);
  egal(reprise.visibles, ["flash", "calcul"]);
  egal("p2maths" in reprise.series, false);
  refusee(x => {
    x.visibles = ["p2maths"];
  }, /ne contenait que Mon rituel/);
});
bloc("nom de fichier d'une séance : sans chemin ni caractère spécial", () => {
  egal(RitSeances.chemin("lundi-matin.rituels.json"), "documents/rituels/lundi-matin.rituels.json");
  for (const nom of ["../prefs.rituels.json", "a/b.rituels.json", "x.json", "", null]) {
    let refuse = false;
    try {
      RitSeances.chemin(nom);
    } catch {
      refuse = true;
    }
    vrai(refuse, String(nom));
  }
});

/* ---------- rituels/ découpé en modules (énoncés, dessins, un fichier par rituel, registre) ---------- */
/* un tirage à graine fixe : les mêmes nombres sortent dans le même ordre qu'avant la découpe (les empreintes ont été relevées sur l'ancien code) */
const graine = n => {
  let etat = n >>> 0;
  Math.random = () => (etat = (Math.imul(etat, 1664525) + 1013904223) >>> 0) / 4294967296;
};
/* Les trois empreintes ont été relevées de nouveau le 28 décembre 2026, quand les tirages sont passés à melanger
   (coeur/hasard.js) : avec l'ancien tri au hasard remis dans melanger, les empreintes d'origine sortaient encore, donc seul
   l'ordre tiré a changé. */
/** Empreinte d'un texte (FNV-1a sur 32 bits) : une longue suite de tirages se compare en un nombre. */
const empreinte = texte => {
  let empreinteCourante = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    empreinteCourante ^= texte.charCodeAt(i);
    empreinteCourante = Math.imul(empreinteCourante, 16777619) >>> 0;
  }
  return empreinteCourante >>> 0;
};
bloc(
  "énoncés : un générateur par type ; un type imposé inconnu est ignoré, un nom hérité de Object tombe sur « prixTotal »",
  () => {
    egal(Object.keys(ENONCES).sort(), Object.keys(PB_NOMS_TYPES).sort(), "chaque type nommé a son énoncé");
    for (const type of ["inconnu", null]) {
      Probleme.fabriquer(type, 10);
      vrai(
        PB_NOMS_TYPES[Probleme.problemeCourant.typeProbleme] &&
          Object.hasOwn(PB_NOMS_TYPES, Probleme.problemeCourant.typeProbleme),
        `${type} : ${Probleme.problemeCourant.typeProbleme}`
      );
    }
    for (const type of ["toString", "constructor"]) {
      Probleme.fabriquer(type, 10);
      egal(Probleme.problemeCourant.typeProbleme, "prixTotal", type);
      vrai(Probleme.problemeCourant.texte && Probleme.problemeCourant.resultat >= 2, type);
    }
  }
);
/** Les noms d'avant le renommage du 4 décembre 2026 (problème, schéma, quantité) : les tirages à graine fixe se comparent
 *  à l'empreinte d'origine, preuve que seuls les noms ont changé, pas les valeurs ni leur ordre. */
const ANCIENS_NOMS_PROBLEME = {
  texte: "txt",
  reponse: "rep",
  calculs: "calc",
  resultat: "res",
  schemas: "sch",
  quantites: "qte",
  verification: "reg",
  pictogramme: "e",
  typeProbleme: "t",
  categorie: "cat",
  comparees: "l",
  etiquette: "l",
  nombreInconnu: "nq",
  valeur: "v",
  inconnue: "q",
};
/** La même valeur, avec les anciens noms de propriétés à la place des nouveaux (copie, ordre des clés gardé). */
const enAnciensNoms = valeur => {
  if (Array.isArray(valeur)) return valeur.map(enAnciensNoms);
  if (!valeur || typeof valeur !== "object") return valeur;
  return Object.fromEntries(
    Object.entries(valeur).map(([nom, contenu]) => [ANCIENS_NOMS_PROBLEME[nom] ?? nom, enAnciensNoms(contenu)])
  );
};
/** Le même texte, avec les anciens noms de classes à la place des nouveaux : les empreintes datent d'avant le renommage. */
const enAnciennesClasses = texte =>
  texte
    .replaceAll("problemeNombreGras", "pbN")
    .replaceAll("problemeDessinLibelle", "pbL")
    .replaceAll("problemeDessinTexte", "pbE")
    .replaceAll("problemeQuantitesDessin", "pbD")
    .replaceAll("problemeGroupeSymboles", "pbG")
    .replaceAll("problemeNomPartie", "pbNom")
    .replaceAll("problemeObjet", "pbObj")
    .replaceAll("problemePiece", "pbPiece");
/** Le même texte, avec les phrases d'avant le 27 décembre 2026 : « Combien de billes a Tom de plus que Léa ? » s'écrivait
 *  « Combien de billes Tom a de plus que Léa ? ». Une fois remise, l'empreinte d'origine prouve que les nombres n'ont pas changé. */
const enAnciennesQuestions = texte => texte.replace(/ a ([^\s"]+) de plus que ([^\s"]+) \?/g, " $1 a de plus que $2 ?");
/** Les noms que les situations du cours moyen n'accordaient pas (« 1 graines ») avant le 27 décembre 2026. */
const sansLesAccords = texte =>
  texte
    .replace(/(?<![\d,])1 graine\b/g, "1 graines")
    .replace(/(?<![\d,])1 autre graine\b/g, "1 autres graines")
    .replace(/(?<![\d,])1 objet reste\b/g, "1 objets restent");
bloc("énoncés : tirage à graine fixe identique à celui d'avant la découpe (ordre des nombres au hasard)", () => {
  graine(2026);
  let acc = "";
  for (const type of Object.keys(PB_NOMS_TYPES))
    for (const max of [5, 10, 20, 100])
      for (let k = 0; k < 5; k++) {
        Probleme.fabriquer(type, max);
        acc += enAnciennesQuestions(enAnciennesClasses(JSON.stringify(enAnciensNoms(Probleme.problemeCourant))));
      }
  egal(empreinte(acc), 3799343718);
});
bloc("situations du cours moyen : tirage à graine fixe identique à celui d'avant la découpe de tirerUn", () => {
  graine(2027);
  let acc = "";
  reglerNiveau("CE2", 4);
  // la fraction d'une quantité a changé de tirage le 1er janvier 2027 (une part au CM1, plusieurs au CM2) : elle a son essai
  for (const id of Object.keys(RIT_PROBLEMES).filter(id => id !== "fraction"))
    for (let k = 0; k < 3; k++)
      acc += sansLesAccords(
        enAnciennesQuestions(enAnciennesClasses(JSON.stringify(enAnciensNoms(RitProblemes.tirerUn(id)))))
      );
  egal(empreinte(acc), 2084167122);
});
bloc(
  "schémas en barres : un SVG pour chaque type, seul, illustré et corrigé (les trois formes : parties-tout, comparaison, groupes)",
  () => {
    graine(2028);
    let acc = "";
    for (const type of Object.keys(PB_NOMS_TYPES)) {
      Probleme.fabriquer(type, 30);
      for (const schema of Probleme.problemeCourant.schemas)
        for (const symbole of ["", "🍎"])
          for (const corrige of [false, true]) {
            const dessin = Probleme.schema(schema, symbole, corrige);
            vrai(dessin.startsWith("<svg") && dessin.endsWith("</svg>"), `${type} ${symbole} ${corrige}`);
            // l'empreinte date d'avant le renommage des classes : on remet les anciens noms (pbS, pbT, pbL, pbE, pbD, pbG) pour la garder
            acc += enAnciennesClasses(
              dessin.replaceAll("cadreSchemaProbleme", "pbS").replaceAll("etiquetteSchemaProbleme", "pbT")
            );
          }
    }
    egal(empreinte(acc), 2892445092);
  }
);
bloc("registre des rituels : les six onglets, dans l'ordre", () => {
  egal(
    RITUELS.map(rituel => rituel.id),
    ["calcul", "flash", "nombre", "lecture", "mot", "pb"]
  );
});
bloc("alea et choix : bornes comprises, et la borne basse si l'intervalle est vide", () => {
  graine(7);
  for (let k = 0; k < 500; k++) {
    const tirage = alea(3, 6);
    vrai(tirage >= 3 && tirage <= 6 && Number.isInteger(tirage), String(tirage));
  }
  egal(alea(5, 2), 5);
  egal(alea(4, 4), 4);
  const lettres = ["a", "b", "c"];
  for (let k = 0; k < 50; k++) vrai(lettres.includes(choix(lettres)));
});
bloc("fluence : le pied de la série (repère de fin d'année, tables choisies, procédure, maternelle)", () => {
  const configuration = { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10] };
  vrai(
    RitFluence.pied({ niveau: "CE1", periode: 3 }, configuration, "addition", 60).includes(
      "Repère de fin de CE1 : 12 faits justes en 1 minute"
    ),
    "repère CE1"
  );
  vrai(
    !RitFluence.pied({ niveau: "CP", periode: 2 }, configuration, "addition", 60).includes("Repère de fin"),
    "pas de repère au début de CP"
  );
  vrai(
    RitFluence.pied({ niveau: "CE1", periode: 3 }, { tables: [2, 3] }, "multiplication", 60).includes(
      "Tables sélectionnées"
    ),
    "tables choisies"
  );
  vrai(
    RitFluence.pied({ niveau: "CE2", periode: 3 }, configuration, "procedure", 180).includes("protocole national"),
    "procédure"
  );
  vrai(
    RitFluence.pied({ niveau: "GS", periode: 3 }, configuration, "addition", 0).startsWith("Jeu de quantités"),
    "maternelle"
  );
});
bloc(
  "séance enregistrée : les contrôles se font dans l'ordre (format, puis séries, puis réglages, puis affichage)",
  () => {
    refusee(brouillon => {
      brouillon.format = "autre";
      brouillon.series.calcul.cartes = [{ question: 3, reponse: 7 }];
      brouillon.reglages.flash.max = -1;
      brouillon.mot.mot = 3;
    }, /incompatible/);
    refusee(brouillon => {
      brouillon.series.calcul.cartes = [{ question: 3, reponse: 7 }];
      brouillon.reglages.flash.max = -1;
      brouillon.mot.mot = 3;
    }, /Calculs incomplets/);
    refusee(brouillon => {
      brouillon.reglages.flash.max = -1;
      brouillon.mot.mot = 3;
    }, /Flash invalides/);
    refusee(brouillon => {
      brouillon.mot.mot = 3;
    }, /Mot ou phrase/);
  }
);

bloc("problèmes : un élève effacé quitte l'énoncé en cours, à tous les niveaux ; un énoncé gardé reste", () => {
  Store.memoire.eleves = { liste: ["Zéphyr", "Zéphyr"] };
  const enonces = ["CP", "CE1"].map(niveau => {
    reglerNiveau(niveau, 1);
    Probleme.fabriquer("compEcart");
    RitMemo.poser("pb", "", Probleme.problemeCourant);
    return Probleme.problemeCourant.texte;
  });
  vrai(enonces.every(texte => texte.includes("Zéphyr")));
  RitMemo.verrouiller("pb", true);
  RitMemo.poser("essai", "", { cartes: [] });
  Crochets.annoncer("eleve:efface", "Zéphyr");
  egal(Probleme.problemeCourant, null);
  egal(RitMemo.serieCourante("essai"), { cartes: [] }, "les autres séries restent");
  egal(
    Object.keys(RitMemo.memoire).filter(cle => JSON.parse(cle)[0] === "pb"),
    []
  );
  vrai(RitMemo.serieCourante("pb").texte.includes("Zéphyr"), "le cadenas garde le sien");
  RitMemo.verrouiller("pb", false);
});
bloc("problèmes : un prénom est échappé dans l'énoncé (HTML), gardé tel quel dans la réponse (texte)", () => {
  const prenomPiege = "Zoé & <Léo>";
  for (const [type, fabriquer] of Object.entries(ENONCES)) {
    for (let essai = 0; essai < 5; essai++) {
      const probleme = fabriquer(contexteEnonce(prenomPiege, prenomPiege, PB_OBJETS[0], 30));
      vrai(!String(probleme.texte).includes("<Léo>"), `${type} : prénom brut dans l'énoncé`);
      if (String(probleme.reponse || "").includes("Léo"))
        vrai(!String(probleme.reponse).includes("&lt;"), `${type} : réponse échappée deux fois`);
    }
  }
});
