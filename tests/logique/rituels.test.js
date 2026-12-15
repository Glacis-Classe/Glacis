// couvre: coeur/page.js coeur/temps.js coeur/preferences.js eleves/eleves-et-appel.js rituels/rituels.js rituels/problemes-donnees.js rituels/problemes-enonces.js rituels/problemes.js rituels/problemes-dessins.js rituels/rituels-multi-niveaux.js rituels/rituel-date.js rituels/rituel-nombre.js rituels/rituel-fluence.js rituels/rituel-calcul.js rituels/rituel-lecture.js rituels/rituels-registre.js rituels/garder-imprimer.js outils/numeration-dessin.js outils/fleur-dessins.js rituels/fleur-des-nombres.js rituels/progression-banque.js rituels/progression.js rituels/progression-problemes.js rituels/organisation.js rituels/seances.js rituels/onglet-rituels.js rituels/serie-de-cartes.js rituels/cartes-des-rituels.js rituels/procedures-calcul.js rituels/rituel-mot.js rituels/problemes-manipuler.js
/* Rituels de maths (rituels/) : les cartes de calcul et les problèmes fabriqués au hasard sont justes et restent dans
   les nombres de la période ; une séance enregistrée dans le dossier est contrôlée avant d'être reprise. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { PB_NOMS_TYPES, PB_OBJETS } from "../../src/rituels/problemes-donnees.js";
import { alea, choix } from "../../src/rituels/rituels.js";
import { contexteEnonce, ENONCES } from "../../src/rituels/problemes-enonces.js";
import { ritNiveau } from "../../src/rituels/rituels-multi-niveaux.js";
import { RIT_ANNEE, RIT_CALCULS, RIT_PROBLEMES } from "../../src/rituels/progression-banque.js";
import { RitProgression } from "../../src/rituels/progression.js";
import { RitFluence } from "../../src/rituels/rituel-fluence.js";
import { Probleme } from "../../src/rituels/problemes.js";
import { RitProblemes } from "../../src/rituels/progression-problemes.js";
import { RITUELS } from "../../src/rituels/rituels-registre.js";
import "../../src/rituels/problemes-dessins.js";
import { RitSeances } from "../../src/rituels/seances.js";

/* un calcul écrit en toutes lettres (× ÷ :, moitié, double) traduit en opérations de JavaScript */
const lire = t =>
  String(t)
    .replace(/(\d)\s(?=\d{3}\b)/g, "$1")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/×/g, "*")
    .replace(/[−–]/g, "-")
    .replace(/÷|:/g, "/")
    .replace(/moitié de (\d+(?:\.\d+)?)/g, "($1/2)")
    .replace(/double de (\d+(?:\.\d+)?)/g, "($1*2)");
const calc = t => {
  const e = lire(t);
  if (!/^[\d.\s+\-*/()]+$/.test(e)) throw new Error("calcul illisible : " + t);
  return Function(`return (${e})`)();
};
const proche = (a, b) => Math.abs(a - b) < 1e-9;
const propre = r => typeof r !== "number" || Number.isInteger(r) || String(r).split(".")[1].length <= 3; // ni 0.06000000000000005, ni NaN
const reglerNiveau = (niv, periode) => {
  Store.mem.prefs = { rituels: { niveau: niv, progression: { [niv]: { periodeFixe: true, periode } } } };
};
const tous = f => {
  for (const [niv, a] of Object.entries(RIT_ANNEE)) for (let k = 0; k < 5; k++) f(niv, k + 1, a);
};

bloc("progressions : chaque objectif conseillé existe, pour chaque niveau et chaque période", () => {
  tous((niv, p, a) => {
    for (const id of a.calcul[p - 1]) vrai(RIT_CALCULS[id], `${niv} P${p} calcul ${id}`);
    for (const id of a.problemes[p - 1]) vrai(RIT_PROBLEMES[id], `${niv} P${p} problème ${id}`);
    vrai(a.n[p - 1] >= a.n[Math.max(0, p - 2)], `${niv} : nombres croissants`);
  });
});
bloc("niveau et période d'après les réglages des rituels", () => {
  reglerNiveau("CE1", 3);
  egal(ritNiveau(), "CE1");
  egal(RitProgression.config().periode, 3);
  egal(RitProgression.contexte().max, RIT_ANNEE.CE1.n[2]);
  Store.mem.prefs = {};
  Store.mem.cal = {
    vacances: [
      { nom: "Vacances de la Toussaint", debut: "2026-10-17" },
      { nom: "Vacances de Noël", debut: "2026-12-19" },
    ],
  };
  egal(ritNiveau(), "CP", "par défaut : le niveau de la classe");
  egal(RitProgression.config().periode, 2, "5 novembre : période 2 d'après le calendrier");
});
bloc(
  "cartes de calcul : réponse juste, nombre propre, dans les nombres de la période (tous niveaux, 200 cartes par objectif)",
  () => {
    // pour chaque niveau et chaque période, 200 cartes par objectif sont tirées ; chaque défaut est noté dans « ennuis »
    const ennuis = [];
    let verifiees = 0,
      trous = 0;
    tous((niv, p, a) => {
      // le contexte de la période : nombres maximum, tables de 2 à 10, pas de limite choisie
      const c = {
        niveau: niv,
        periode: p,
        max: a.n[p - 1],
        pbMax: a.pb[p - 1],
        tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
        limite: null,
      };
      for (const id of new Set(a.calcul.flat()))
        for (let i = 0; i < 200; i++) {
          const x = RIT_CALCULS[id].generateur(c),
            dit = `${niv} P${p} ${id} : ${x.question} → ${x.reponse}`;
          // une carte doit être complète, avec un nombre propre, puis juste
          try {
            if (
              typeof x.question !== "string" ||
              x.reponse === undefined ||
              x.reponse === "" ||
              /undefined|NaN/.test(x.question + x.reponse + x.explication)
            ) {
              ennuis.push("incomplet " + dit);
              continue;
            }
            if (!propre(x.reponse)) ennuis.push("nombre mal arrondi " + dit);
            const r = typeof x.reponse === "string" ? calc(x.reponse) : x.reponse;
            // carte à trou : la réponse est remise dans le trou et l'égalité est vérifiée
            if (x.question.includes("…")) {
              const [g, d] = x.question.split("=");
              trous++;
              if (!proche(calc(g.replace("…", `(${r})`)), calc(d))) ennuis.push("faux " + dit);
            } else if (!proche(calc(x.question), r)) ennuis.push("faux " + dit);
            verifiees++;
            // pas de résultat négatif ; pour les objectifs de la période, les nombres de la question et la réponse restent sous le maximum
            if (r < 0) ennuis.push("négatif " + dit);
            if (
              a.calcul[p - 1].includes(id) &&
              (lire(x.question).match(/\d+(\.\d+)?/g) || [])
                .map(Number)
                .concat([r])
                .some(v => v > c.max)
            )
              ennuis.push("au-delà de " + c.max + " " + dit);
          } catch (e) {
            ennuis.push(e.message + " · " + dit);
          }
        }
    });
    egal(ennuis.slice(0, 6), [], `${ennuis.length} carte(s) en défaut`);
    vrai(verifiees > 20000 && trous > 2000, `${verifiees} cartes, ${trous} à trou`);
  }
);
bloc(
  "problèmes : calculs de la solution justes, réponse donnée, nombres de la période (tous niveaux, 40 par objectif)",
  () => {
    const ennuis = [];
    let n = 0,
      egalites = 0;
    tous((niv, p, a) => {
      reglerNiveau(niv, p);
      for (const id of a.problemes[p - 1])
        for (let i = 0; i < 40; i++) {
          const x = RitProblemes.tirer(id);
          if (!x) {
            ennuis.push(`${niv} P${p} ${id} : rien`);
            continue;
          }
          n++;
          const dit = `${niv} P${p} ${id} : ${x.texte} → ${x.reponse}`;
          if (typeof x.texte !== "string" || !x.texte.trim() || /undefined|NaN|null/.test(x.texte + x.reponse))
            ennuis.push("incomplet " + dit);
          if (typeof x.resultat === "number" && (!(x.resultat >= 0) || !propre(x.resultat)))
            ennuis.push("réponse " + x.resultat + " " + dit);
          for (const s of x.calcSol || []) {
            const m = String(s).split("=");
            if (m.length !== 2) continue;
            try {
              const g = calc(m[0]),
                d = calc(m[1]);
              egalites++;
              if (!proche(g, d)) ennuis.push(`faux : ${s} · ${dit}`);
            } catch {
              /* calcul écrit en mots : non vérifié */
            }
          }
        }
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
const refusee = (muter, motif) => {
  const d = seance();
  muter(d);
  try {
    RitSeances.valider(d);
  } catch (e) {
    vrai(motif.test(e.message), e.message);
    return;
  }
  throw new Error("séance acceptée à tort");
};
bloc("séance enregistrée : reprise telle quelle si elle est complète", () => {
  const d = seance();
  egal(RitSeances.valider(d), seance());
});
bloc("séance enregistrée : fichier abîmé ou d'un autre format refusé", () => {
  refusee(d => (d.format = "autre"), /incompatible/);
  refusee(d => (d.niveau = "6e"), /incompatible/);
  refusee(d => (d.visibles = ["inconnu"]), /incompatible/);
  refusee(d => (d.configuration.tables = [1, 11]), /progression invalides/);
  refusee(d => (d.configuration.mode = "jouer"), /progression invalides/);
  refusee(d => (d.series.calcul.cartes = [{ question: 3, reponse: 7 }]), /Calculs incomplets/);
  refusee(d => delete d.series.fluence, /manquants/);
  refusee(d => (d.reglages.flash.representations = ["tambour"]), /Flash invalides/);
  refusee(d => (d.reglages.flash.max = -1), /Flash invalides/);
  refusee(d => (d.reglages.palier = "inconnu"), /Palier invalide/);
  refusee(d => (d.flash.phase = "ailleurs"), /Carte Flash invalide/);
  refusee(d => (d.mot.mot = 3), /Mot ou phrase/);
});
bloc("ancienne séance : « Mon rituel de Maths / de Français » retirés sans bloquer le reste", () => {
  const d = seance();
  d.visibles.push("p2maths");
  d.series.p2maths = { x: 1 };
  d.verrous.p2maths = null;
  const r = RitSeances.valider(d);
  egal(r.visibles, ["flash", "calcul"]);
  egal("p2maths" in r.series, false);
  refusee(x => {
    x.visibles = ["p2maths"];
  }, /ne contenait que Mon rituel/);
});
bloc("nom de fichier d'une séance : sans chemin ni caractère spécial", () => {
  egal(RitSeances.chemin("lundi-matin.rituels.json"), "documents/rituels/lundi-matin.rituels.json");
  for (const f of ["../prefs.rituels.json", "a/b.rituels.json", "x.json", "", null]) {
    let ok = false;
    try {
      RitSeances.chemin(f);
    } catch {
      ok = true;
    }
    vrai(ok, String(f));
  }
});

/* ---------- rituels/ découpé en modules (énoncés, dessins, un fichier par rituel, registre) ---------- */
/* un tirage à graine fixe : les mêmes nombres sortent dans le même ordre qu'avant la découpe (les empreintes ont été relevées sur l'ancien code) */
const graine = n => {
  let s = n >>> 0;
  Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
};
const empreinte = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
};
bloc(
  "énoncés : un générateur par type ; un type imposé inconnu est ignoré, un nom hérité de Object tombe sur « prixTotal »",
  () => {
    egal(Object.keys(ENONCES).sort(), Object.keys(PB_NOMS_TYPES).sort(), "chaque type nommé a son énoncé");
    for (const t of ["inconnu", null]) {
      Probleme.fabriquer(t, 10);
      vrai(
        PB_NOMS_TYPES[Probleme.problemeCourant.typeProbleme] &&
          Object.hasOwn(PB_NOMS_TYPES, Probleme.problemeCourant.typeProbleme),
        `${t} : ${Probleme.problemeCourant.typeProbleme}`
      );
    }
    for (const t of ["toString", "constructor"]) {
      Probleme.fabriquer(t, 10);
      egal(Probleme.problemeCourant.typeProbleme, "prixTotal", t);
      vrai(Probleme.problemeCourant.texte && Probleme.problemeCourant.resultat >= 2, t);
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
const enAnciensNoms = valeur =>
  Array.isArray(valeur)
    ? valeur.map(enAnciensNoms)
    : valeur && typeof valeur === "object"
      ? Object.fromEntries(
          Object.entries(valeur).map(([nom, x]) => [ANCIENS_NOMS_PROBLEME[nom] ?? nom, enAnciensNoms(x)])
        )
      : valeur;
/** Le même texte, avec les anciens noms de classes à la place des nouveaux : les empreintes datent d'avant le renommage. */
const enAnciennesClasses = texte =>
  texte
    .replaceAll("problemeNombreGras", "pbN")
    .replaceAll("problemeDessinLibelle", "pbL")
    .replaceAll("problemeDessinTexte", "pbE")
    .replaceAll("problemeQuantitesDessin", "pbD")
    .replaceAll("problemeGroupeSymboles", "pbG");
bloc("énoncés : tirage à graine fixe identique à celui d'avant la découpe (ordre des nombres au hasard)", () => {
  graine(2026);
  let acc = "";
  for (const t of Object.keys(PB_NOMS_TYPES))
    for (const max of [5, 10, 20, 100])
      for (let k = 0; k < 5; k++) {
        Probleme.fabriquer(t, max);
        acc += enAnciennesClasses(JSON.stringify(enAnciensNoms(Probleme.problemeCourant)));
      }
  egal(empreinte(acc), 480340590);
});
bloc("situations du cours moyen : tirage à graine fixe identique à celui d'avant la découpe de tirerUn", () => {
  graine(2027);
  let acc = "";
  reglerNiveau("CE2", 4);
  for (const id of Object.keys(RIT_PROBLEMES))
    for (let k = 0; k < 3; k++) acc += enAnciennesClasses(JSON.stringify(enAnciensNoms(RitProblemes.tirerUn(id))));
  egal(empreinte(acc), 1377539423);
});
bloc(
  "schémas en barres : un SVG pour chaque type, seul, illustré et corrigé (les trois formes : parties-tout, comparaison, groupes)",
  () => {
    graine(2028);
    let acc = "";
    for (const t of Object.keys(PB_NOMS_TYPES)) {
      Probleme.fabriquer(t, 30);
      for (const s of Probleme.problemeCourant.schemas)
        for (const e of ["", "🍎"])
          for (const sol of [false, true]) {
            const v = Probleme.schema(s, e, sol);
            vrai(v.startsWith("<svg") && v.endsWith("</svg>"), `${t} ${e} ${sol}`);
            // l'empreinte date d'avant le renommage des classes : on remet les anciens noms (pbS, pbT, pbL, pbE, pbD, pbG) pour la garder
            acc += enAnciennesClasses(
              v.replaceAll("cadreSchemaProbleme", "pbS").replaceAll("etiquetteSchemaProbleme", "pbT")
            );
          }
    }
    egal(empreinte(acc), 223036780);
  }
);
bloc("registre des rituels : les six onglets, dans l'ordre", () => {
  egal(
    RITUELS.map(x => x.id),
    ["calcul", "flash", "nombre", "lecture", "mot", "pb"]
  );
});
bloc("alea et choix : bornes comprises, et la borne basse si l'intervalle est vide", () => {
  graine(7);
  for (let k = 0; k < 500; k++) {
    const a = alea(3, 6);
    vrai(a >= 3 && a <= 6 && Number.isInteger(a), String(a));
  }
  egal(alea(5, 2), 5);
  egal(alea(4, 4), 4);
  const l = ["a", "b", "c"];
  for (let k = 0; k < 50; k++) vrai(l.includes(choix(l)));
});
bloc("fluence : le pied de la série (repère de fin d'année, tables choisies, procédure, maternelle)", () => {
  const c = { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10] };
  vrai(
    RitFluence.pied({ niveau: "CE1", periode: 3 }, c, "addition", 60).includes(
      "Repère de fin de CE1 : 12 faits justes en 1 minute"
    ),
    "repère CE1"
  );
  vrai(
    !RitFluence.pied({ niveau: "CP", periode: 2 }, c, "addition", 60).includes("Repère de fin"),
    "pas de repère au début de CP"
  );
  vrai(
    RitFluence.pied({ niveau: "CE1", periode: 3 }, { tables: [2, 3] }, "multiplication", 60).includes(
      "Tables sélectionnées"
    ),
    "tables choisies"
  );
  vrai(RitFluence.pied({ niveau: "CE2", periode: 3 }, c, "procedure", 180).includes("protocole national"), "procédure");
  vrai(RitFluence.pied({ niveau: "GS", periode: 3 }, c, "addition", 0).startsWith("Jeu de quantités"), "maternelle");
});
bloc(
  "séance enregistrée : les contrôles se font dans l'ordre (format, puis séries, puis réglages, puis affichage)",
  () => {
    refusee(d => {
      d.format = "autre";
      d.series.calcul.cartes = [{ question: 3, reponse: 7 }];
      d.reglages.flash.max = -1;
      d.mot.mot = 3;
    }, /incompatible/);
    refusee(d => {
      d.series.calcul.cartes = [{ question: 3, reponse: 7 }];
      d.reglages.flash.max = -1;
      d.mot.mot = 3;
    }, /Calculs incomplets/);
    refusee(d => {
      d.reglages.flash.max = -1;
      d.mot.mot = 3;
    }, /Flash invalides/);
    refusee(d => {
      d.mot.mot = 3;
    }, /Mot ou phrase/);
  }
);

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
