// couvre: coeur/page.js coeur/temps.js journee/widgets.js journee/widgets-types.js journee/widgets-classe.js
/* Accueil à widgets (journee/widgets.js) : une disposition lue dans le dossier (prefs.accueil) est remise d'aplomb,
   et un widget déplacé ou agrandi pousse les autres sans jamais en faire disparaître. Grille de 4 × 4. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { WG_DEFAUT, Widgets } from "../../src/journee/widgets.js";
import "../../src/journee/widgets-types.js";
import "../../src/journee/widgets-classe.js";

const W = Widgets,
  cases = l => {
    const g = new Set();
    for (const p of l) {
      const [w, h] = W.dim(p);
      for (let i = 0; i < w; i++)
        for (let j = 0; j < h; j++) {
          const k = `${p.x + i},${p.y + j}`;
          if (g.has(k)) return null;
          g.add(k);
        }
    }
    return g.size;
  };
const sain = (l, m) => {
  for (const p of l) vrai(W.types[p.type] && W.dedans(p), `${m} : ${JSON.stringify(p)} hors grille`);
  vrai(cases(l) !== null, `${m} : chevauchement`);
  egal(new Set(l.map(p => p.type)).size, l.length, `${m} : doublon`);
};
bloc("types déclarés par les modules, chacun avec ses tailles", () => {
  for (const t of ["maintenant", "ensuite", "journee", "minuteur", "tirage", "metiers"]) vrai(W.types[t], t);
  for (const [t, d] of Object.entries(W.types)) vrai(d.tailles[d.defaut], `${t} : taille par défaut ${d.defaut}`);
});
bloc("disposition par défaut : valide telle quelle", () => {
  egal(
    W.verifier(structuredClone(WG_DEFAUT)),
    WG_DEFAUT.slice().sort((a, b) => a.y - b.y || a.x - b.x)
  );
  sain(WG_DEFAUT, "défaut");
});
bloc("fichier abîmé : types inconnus, doublons, tailles et places impossibles", () => {
  const l = W.verifier([
    { type: "inconnu", x: 1, y: 1, taille: "petit" },
    { type: "minuteur", x: 1, y: 4, taille: "geant" },
    { type: "minuteur", x: 3, y: 3, taille: "petit" },
    { type: "maintenant", x: "1", y: 1.4, taille: "grand" },
    null,
    { type: "journee", x: 3, y: 1, taille: "grand" },
    { type: "tirage", x: 9, y: -2, taille: "petit" },
  ]);
  sain(l, "réparée");
  egal(l.map(p => p.type).sort(), ["journee", "maintenant", "minuteur", "tirage"]);
  egal(cases(l), 16);
  egal(l.find(p => p.type === "minuteur").taille, "petit", "taille inconnue : celle par défaut");
  egal(
    l.find(p => p.type === "tirage"),
    { type: "tirage", x: 2, y: 4, taille: "petit" },
    "hors de la grille : première place libre"
  );
});
bloc("grille pleine : ce qui ne tient plus est laissé de côté", () => {
  const autres = Object.keys(W.types).filter(t => !["maintenant", "journee"].includes(t));
  const l = W.verifier([
    { type: "maintenant", x: 1, y: 1, taille: "grand" },
    { type: "journee", x: 3, y: 1, taille: "grand" },
    ...autres.map(t => ({ type: t, x: 1, y: 1, taille: Object.keys(W.types[t].tailles)[0] })),
  ]);
  sain(l, "pleine");
  egal(cases(l), 16);
  vrai(l.length < autres.length + 2, "des widgets laissés de côté");
  vrai(
    l.some(p => p.type === "journee"),
    "les premiers gardés"
  );
});
bloc("déplacer un widget sur un autre : l'autre prend la place quittée", () => {
  const l = W.verifier(structuredClone(WG_DEFAUT)),
    j = l.find(p => p.type === "journee"),
    m = l.find(p => p.type === "maintenant");
  const r = W.poser(l, { ...j, x: 1, y: 1 }, { x: j.x, y: j.y });
  sain(r, "après le geste");
  egal(r.find(p => p.type === "maintenant").x, 3, "échange des places");
  egal(r.length, l.length);
});
bloc("geste refusé s'il ne reste plus de place pour un widget poussé", () => {
  const plein = [
    { type: "maintenant", x: 1, y: 1, taille: "grand" },
    { type: "journee", x: 3, y: 1, taille: "grand" },
    { type: "ensuite", x: 1, y: 4, taille: "moyen" },
  ];
  egal(
    W.poser(plein, { type: "horloge", x: 1, y: 1, taille: "grand" }, null),
    null,
    "« En ce moment » n'a plus de place"
  );
  egal(W.poser(plein, { type: "journee", x: 4, y: 1, taille: "grand" }, { x: 3, y: 1 }), null, "hors de la grille");
  egal(W.poser(plein, { type: "inconnu", x: 1, y: 1, taille: "petit" }, null), null);
});
let x = 99;
const hasard = () => (x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32;
bloc("1 000 gestes au hasard : jamais de chevauchement, jamais de widget perdu", () => {
  const T = Object.keys(W.types);
  let l = W.verifier(structuredClone(WG_DEFAUT)),
    refus = 0;
  for (let i = 0; i < 1000; i++) {
    const t = T[Math.floor(hasard() * T.length)],
      tailles = Object.keys(W.types[t].tailles),
      taille = tailles[Math.floor(hasard() * tailles.length)];
    const avant = l.find(p => p.type === t),
      p = { type: t, taille, x: 1 + Math.floor(hasard() * 4), y: 1 + Math.floor(hasard() * 4) };
    const r = W.poser(l, p, avant ? { x: avant.x, y: avant.y } : null);
    if (!r) {
      refus++;
      continue;
    }
    sain(r, `geste ${i}`);
    for (const o of l)
      vrai(
        r.some(q => q.type === o.type),
        `geste ${i} : ${o.type} perdu`
      );
    l = r;
  }
  vrai(refus < 1000, "quelques gestes acceptés");
});
