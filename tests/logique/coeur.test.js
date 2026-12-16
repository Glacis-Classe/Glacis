// couvre: coeur/cadence.js coeur/icones.js coeur/donnees-par-defaut.js
/* Petits modules du cœur, appelés au démarrage de chaque scénario mais jamais vérifiés (docs/COUVERTURE.md § 2) :
   horloge unique (coeur/cadence.js), pictogrammes (coeur/icones.js), journée type par défaut (coeur/donnees-par-defaut.js). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { Cadence } from "../../src/coeur/cadence.js";
import { icone, ICONES, svg } from "../../src/coeur/icones.js";
import { EDT_DEFAUT, ELEVES_DEFAUT } from "../../src/coeur/donnees-par-defaut.js";

/* une horloge simulée (Date.now) pendant f, qu'on avance de d secondes ; la vraie est remise ensuite */
const horloge = async f => {
  const vrai0 = Date.now;
  let t = 1_000_000;
  Date.now = () => t;
  try {
    await f(d => (t += d * 1000));
  } finally {
    Date.now = vrai0;
  }
};
bloc("cadence : chaque tâche à son rythme, en retard une seule fois, erreur notée sans bloquer", () =>
  horloge(avance => {
    const vus = { a: 0, b: 0, c: 0, d: 0 },
      erreurs = [];
    Cadence.taches = [];
    const sig = Crochets.signaler;
    Crochets.signaler = (o, e) => erreurs.push([o, e.message]);
    try {
      Cadence.chaque(1, () => vus.a++);
      Cadence.chaque(5, () => vus.b++);
      Cadence.chaque(1, () => {
        vus.c++;
        throw new Error("panne");
      });
      Cadence.chaque(1, () => vus.d++, { visible: true });
      Cadence.tic();
      egal(vus, { a: 0, b: 0, c: 0, d: 0 }, "rien avant la première échéance");
      for (let i = 0; i < 10; i++) {
        avance(1);
        Cadence.tic();
      }
      egal(
        [vus.a, vus.b, vus.c],
        [10, 2, 10],
        "toutes les secondes, toutes les 5 s ; la tâche en panne n'arrête pas les autres"
      );
      egal(erreurs.length, 10);
      egal(erreurs[0], ["horloge", "panne"]);
      const avant = { ...vus };
      avance(60);
      Cadence.tic(); // page ralentie, PC sorti de veille : rattrapé une seule fois
      egal([vus.a - avant.a, vus.b - avant.b], [1, 1], "une minute de retard : une seule exécution");
      document.visibilityState = "hidden";
      const d0 = vus.d;
      avance(1);
      Cadence.tic();
      egal(vus.d, d0, "tâche « visible » suspendue quand la page est cachée");
      document.visibilityState = "visible";
      avance(1);
      Cadence.tic();
      egal(vus.d, d0 + 1, "reprise quand la page est affichée");
      Cadence.taches = [];
      Cadence.chaque(0, () => vus.a++);
      egal(Cadence.taches[0].intervalle, 1000, "jamais plus d'une fois par seconde");
    } finally {
      Crochets.signaler = sig;
      Cadence.taches = [];
      document.visibilityState = undefined;
    }
  })
);
bloc("pictogrammes : chaque dessin est complet, un nom inconnu donne un dessin vide signalé une fois", () => {
  const noms = Object.keys(ICONES);
  vrai(noms.length > 150, "pictogrammes : " + noms.length);
  for (const n of noms) {
    const d = ICONES[n];
    vrai(typeof d === "string" && d.trim().startsWith("<"), n + " : dessin");
    vrai(!/undefined|NaN|null/.test(d), n + " : valeur manquante");
    for (const b of ["g", "svg", "text", "defs", "clipPath", "mask", "linearGradient"]) {
      const o = (d.match(new RegExp(`<${b}[\\s>]`, "g")) || []).length,
        f = (d.match(new RegExp(`</${b}>`, "g")) || []).length;
      egal(o, f, `${n} : balises <${b}> fermées`);
    }
  }
  egal(svg("crayon", "x"), `<svg class="x" viewBox="0 0 24 24" aria-hidden="true">${ICONES.crayon}</svg>`);
  const w = console.warn,
    notes = [];
  console.warn = (...a) => notes.push(a.join(" "));
  try {
    egal(icone("pas-une-icone"), "");
    egal(icone("pas-une-icone"), "");
  } finally {
    console.warn = w;
  }
  egal(notes, ["icône inconnue : pas-une-icone"], "signalée une seule fois");
});
bloc("journée type par défaut : quatre jours, de 8 h 30 à 16 h 30, sans trou ni chevauchement", () => {
  const min = h => +h.slice(0, 2) * 60 + +h.slice(3),
    TYPES = ["rituel", "francais", "maths", "eps", "anglais", "musique", "arts", "qlm", "emc", "pause"];
  egal(Object.keys(EDT_DEFAUT.jours), ["lundi", "mardi", "jeudi", "vendredi"], "semaine de quatre jours");
  for (const [j, l] of Object.entries(EDT_DEFAUT.jours)) {
    egal(l[0].debut, "08:30", j + " : début");
    egal(l.at(-1).fin, "16:30", j + " : fin");
    l.forEach((s, i) => {
      vrai(min(s.fin) > min(s.debut), `${j} ${s.titre} : durée`);
      if (i) egal(s.debut, l[i - 1].fin, `${j} : ${l[i - 1].titre} puis ${s.titre}`);
      vrai(TYPES.includes(s.type), `${j} ${s.titre} : type ${s.type}`);
      vrai(s.icone in ICONES, `${j} ${s.titre} : pictogramme ${s.icone}`);
      // seulement le nom de la matière : le détail reste à écrire par chacun (11 décembre 2026)
      vrai(s.titre && s.detail === "", `${j} ${s.titre} : un titre, pas de détail`);
    });
    egal(
      l.filter(s => s.type === "pause").reduce((t, s) => t + min(s.fin) - min(s.debut), 0),
      150,
      j + " : deux récréations (20 et 10 min) et la pause de midi (2 h)"
    );
  }
  egal(ELEVES_DEFAUT.liste, [], "aucun prénom dans le dépôt (la liste vient de la configuration locale)");
});
