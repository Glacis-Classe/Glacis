// couvre: coeur/page.js coeur/temps.js journee/widgets.js journee/widgets-types.js journee/widgets-classe.js
/* Accueil à widgets (journee/widgets.js) : une disposition lue dans le dossier (prefs.accueil) est remise d'aplomb,
   et un widget déplacé ou agrandi pousse les autres sans jamais en faire disparaître. Grille de 4 × 4. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { WG_DEFAUT, Widgets } from "../../src/journee/widgets.js";
import "../../src/journee/widgets-types.js";
import "../../src/journee/widgets-classe.js";

/** Nombre de cases occupées par une disposition ; null si deux widgets se chevauchent. */
const cases = disposition => {
  const casesPrises = new Set();
  for (const widget of disposition) {
    const [w, h] = Widgets.dim(widget);
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        const cle = `${widget.x + i},${widget.y + j}`;
        if (casesPrises.has(cle)) return null;
        casesPrises.add(cle);
      }
  }
  return casesPrises.size;
};
/** Une disposition saine : chaque widget dans la grille, sans chevauchement ni doublon. */
const sain = (disposition, message) => {
  for (const widget of disposition)
    vrai(Widgets.types[widget.type] && Widgets.dedans(widget), `${message} : ${JSON.stringify(widget)} hors grille`);
  vrai(cases(disposition) !== null, `${message} : chevauchement`);
  egal(new Set(disposition.map(widget => widget.type)).size, disposition.length, `${message} : doublon`);
};
bloc("types déclarés par les modules, chacun avec ses tailles", () => {
  for (const type of ["maintenant", "ensuite", "journee", "minuteur", "tirage", "metiers"])
    vrai(Widgets.types[type], type);
  for (const [type, description] of Object.entries(Widgets.types))
    vrai(description.tailles[description.defaut], `${type} : taille par défaut ${description.defaut}`);
});
bloc("disposition par défaut : valide telle quelle", () => {
  egal(
    Widgets.verifier(structuredClone(WG_DEFAUT)),
    WG_DEFAUT.slice().sort((premier, second) => premier.y - second.y || premier.x - second.x)
  );
  sain(WG_DEFAUT, "défaut");
});
bloc("fichier abîmé : types inconnus, doublons, tailles et places impossibles", () => {
  const disposition = Widgets.verifier([
    { type: "inconnu", x: 1, y: 1, taille: "petit" },
    { type: "minuteur", x: 1, y: 4, taille: "geant" },
    { type: "minuteur", x: 3, y: 3, taille: "petit" },
    { type: "maintenant", x: "1", y: 1.4, taille: "grand" },
    null,
    { type: "journee", x: 3, y: 1, taille: "grand" },
    { type: "tirage", x: 9, y: -2, taille: "petit" },
  ]);
  sain(disposition, "réparée");
  egal(disposition.map(widget => widget.type).sort(), ["journee", "maintenant", "minuteur", "tirage"]);
  egal(cases(disposition), 16);
  egal(disposition.find(widget => widget.type === "minuteur").taille, "petit", "taille inconnue : celle par défaut");
  egal(
    disposition.find(widget => widget.type === "tirage"),
    { type: "tirage", x: 2, y: 4, taille: "petit" },
    "hors de la grille : première place libre"
  );
});
bloc("grille pleine : ce qui ne tient plus est laissé de côté", () => {
  const autres = Object.keys(Widgets.types).filter(type => !["maintenant", "journee"].includes(type));
  const disposition = Widgets.verifier([
    { type: "maintenant", x: 1, y: 1, taille: "grand" },
    { type: "journee", x: 3, y: 1, taille: "grand" },
    ...autres.map(type => ({ type: type, x: 1, y: 1, taille: Object.keys(Widgets.types[type].tailles)[0] })),
  ]);
  sain(disposition, "pleine");
  egal(cases(disposition), 16);
  vrai(disposition.length < autres.length + 2, "des widgets laissés de côté");
  vrai(
    disposition.some(widget => widget.type === "journee"),
    "les premiers gardés"
  );
});
bloc("déplacer un widget sur un autre : l'autre prend la place quittée", () => {
  const disposition = Widgets.verifier(structuredClone(WG_DEFAUT)),
    journee = disposition.find(widget => widget.type === "journee"),
    maintenant = disposition.find(widget => widget.type === "maintenant");
  const apres = Widgets.poser(disposition, { ...journee, x: 1, y: 1 }, { x: journee.x, y: journee.y });
  sain(apres, "après le geste");
  egal(apres.find(widget => widget.type === "maintenant").x, 3, "échange des places");
  egal(apres.length, disposition.length);
});
bloc("geste refusé s'il ne reste plus de place pour un widget poussé", () => {
  const plein = [
    { type: "maintenant", x: 1, y: 1, taille: "grand" },
    { type: "journee", x: 3, y: 1, taille: "grand" },
    { type: "ensuite", x: 1, y: 4, taille: "moyen" },
  ];
  egal(
    Widgets.poser(plein, { type: "horloge", x: 1, y: 1, taille: "grand" }, null),
    null,
    "« En ce moment » n'a plus de place"
  );
  egal(
    Widgets.poser(plein, { type: "journee", x: 4, y: 1, taille: "grand" }, { x: 3, y: 1 }),
    null,
    "hors de la grille"
  );
  egal(Widgets.poser(plein, { type: "inconnu", x: 1, y: 1, taille: "petit" }, null), null);
});
let x = 99;
const hasard = () => (x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32;
bloc("1 000 gestes au hasard : jamais de chevauchement, jamais de widget perdu", () => {
  const types = Object.keys(Widgets.types);
  let disposition = Widgets.verifier(structuredClone(WG_DEFAUT)),
    refus = 0;
  for (let i = 0; i < 1000; i++) {
    const type = types[Math.floor(hasard() * types.length)],
      tailles = Object.keys(Widgets.types[type].tailles),
      taille = tailles[Math.floor(hasard() * tailles.length)];
    const avant = disposition.find(widget => widget.type === type),
      nouveau = { type: type, taille, x: 1 + Math.floor(hasard() * 4), y: 1 + Math.floor(hasard() * 4) };
    const apres = Widgets.poser(disposition, nouveau, avant ? { x: avant.x, y: avant.y } : null);
    if (!apres) {
      refus++;
      continue;
    }
    sain(apres, `geste ${i}`);
    for (const widget of disposition)
      vrai(
        apres.some(autre => autre.type === widget.type),
        `geste ${i} : ${widget.type} perdu`
      );
    disposition = apres;
  }
  vrai(refus < 1000, "quelques gestes acceptés");
});
