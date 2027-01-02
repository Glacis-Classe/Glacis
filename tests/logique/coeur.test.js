// couvre: coeur/cadence.js coeur/icones.js coeur/donnees-par-defaut.js
/* Petits modules du cœur, appelés au démarrage de chaque scénario mais jamais vérifiés (docs/COUVERTURE.md § 2) :
   horloge unique (coeur/cadence.js), pictogrammes (coeur/icones.js), journée type par défaut (coeur/donnees-par-defaut.js). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { Cadence } from "../../src/coeur/cadence.js";
import { dessinDePictogramme, ICONES, svg } from "../../src/coeur/icones.js";
import { EDT_DEFAUT, ELEVES_DEFAUT } from "../../src/coeur/donnees-par-defaut.js";
import { matieresDeGlacis } from "../../src/journee/edt-modele.js";
import { pictogrammeDuCreneau } from "../../src/journee/pictogramme-du-creneau.js";

/* une horloge simulée (Date.now) pendant f, qu'on avance de d secondes ; la vraie est remise ensuite */
const horloge = async essai => {
  const vrai0 = Date.now;
  let instant = 1_000_000;
  Date.now = () => instant;
  try {
    await essai(secondes => (instant += secondes * 1000));
  } finally {
    Date.now = vrai0;
  }
};
bloc("cadence : chaque tâche à son rythme, en retard une seule fois, erreur notée sans bloquer", () =>
  horloge(avance => {
    const vus = { seconde: 0, cinqSecondes: 0, panne: 0, visible: 0 },
      erreurs = [];
    Cadence.taches = [];
    const sig = Crochets.signaler;
    Crochets.signaler = (origine, e) => erreurs.push([origine, e.message]);
    try {
      Cadence.chaque(1, () => vus.seconde++);
      Cadence.chaque(5, () => vus.cinqSecondes++);
      Cadence.chaque(1, () => {
        vus.panne++;
        throw new Error("panne");
      });
      Cadence.chaque(1, () => vus.visible++, { visible: true });
      Cadence.tic();
      egal(vus, { seconde: 0, cinqSecondes: 0, panne: 0, visible: 0 }, "rien avant la première échéance");
      for (let i = 0; i < 10; i++) {
        avance(1);
        Cadence.tic();
      }
      egal(
        [vus.seconde, vus.cinqSecondes, vus.panne],
        [10, 2, 10],
        "toutes les secondes, toutes les 5 s ; la tâche en panne n'arrête pas les autres"
      );
      egal(erreurs.length, 10);
      egal(erreurs[0], ["horloge", "panne"]);
      const avant = { ...vus };
      avance(60);
      Cadence.tic(); // page ralentie, PC sorti de veille : rattrapé une seule fois
      egal(
        [vus.seconde - avant.seconde, vus.cinqSecondes - avant.cinqSecondes],
        [1, 1],
        "une minute de retard : une seule exécution"
      );
      document.visibilityState = "hidden";
      const toursAvant = vus.visible;
      avance(1);
      Cadence.tic();
      egal(vus.visible, toursAvant, "tâche « visible » suspendue quand la page est cachée");
      document.visibilityState = "visible";
      avance(1);
      Cadence.tic();
      egal(vus.visible, toursAvant + 1, "reprise quand la page est affichée");
      Cadence.taches = [];
      Cadence.chaque(0, () => vus.seconde++);
      egal(Cadence.taches[0].intervalle, 1000, "jamais plus d'une fois par seconde");
    } finally {
      Crochets.signaler = sig;
      Cadence.taches = [];
      document.visibilityState = undefined;
    }
  })
);
bloc("cadence : le préalable passe avant les tâches, et les retient tant qu'il n'a pas fini", () =>
  horloge(async avance => {
    const ordre = [],
      erreurs = [],
      signaler = Crochets.signaler;
    let terminer = null;
    Cadence.taches = [];
    Crochets.signaler = (origine, erreur) => erreurs.push([origine, erreur.message]);
    try {
      let verrous = 0;
      Cadence.chaque(1, () => ordre.push("tâche"));
      Cadence.chaque(1, () => verrous++, { sansAttendre: true });
      Cadence.declarerPrealable(() => {
        ordre.push("préalable");
        return ordre.length === 1 ? new Promise(resoudre => (terminer = resoudre)) : null;
      });
      avance(1);
      Cadence.tic();
      avance(1);
      Cadence.tic();
      egal(ordre, ["préalable"], "le jour se lit : aucune tâche, et le préalable n'est pas relancé");
      egal(verrous, 2, "ce qui ne peut pas attendre (le verrou du code) part à chaque tour");
      terminer();
      await new Promise(resoudre => setTimeout(resoudre));
      Cadence.tic();
      egal(ordre, ["préalable", "préalable", "tâche"], "la tâche en retard part au tour suivant, une fois");
      Cadence.declarerPrealable(() => Promise.reject(new Error("dossier absent")));
      avance(1);
      Cadence.tic();
      await new Promise(resoudre => setTimeout(resoudre));
      egal(erreurs, [["horloge", "dossier absent"]]);
      egal(Cadence.attendLePrealable, false, "un préalable en échec n'arrête pas l'horloge");
    } finally {
      Crochets.signaler = signaler;
      Cadence.declarerPrealable(() => null);
      Cadence.taches = [];
    }
  })
);
bloc("pictogrammes : chaque dessin est complet, un nom inconnu donne un dessin vide signalé une fois", () => {
  const noms = Object.keys(ICONES);
  vrai(noms.length > 150, "pictogrammes : " + noms.length);
  for (const nom of noms) {
    const dessin = ICONES[nom];
    vrai(typeof dessin === "string" && dessin.trim().startsWith("<"), nom + " : dessin");
    vrai(!/undefined|NaN|null/.test(dessin), nom + " : valeur manquante");
    for (const balise of ["g", "svg", "text", "defs", "clipPath", "mask", "linearGradient"]) {
      const ouvertures = (dessin.match(new RegExp(`<${balise}[\\s>]`, "g")) || []).length,
        fermetures = (dessin.match(new RegExp(`</${balise}>`, "g")) || []).length;
      egal(ouvertures, fermetures, `${nom} : balises <${balise}> fermées`);
    }
  }
  egal(String(svg("crayon", "x")), `<svg class="x" viewBox="0 0 24 24" aria-hidden="true">${ICONES.crayon}</svg>`);
  const w = console.warn,
    notes = [];
  console.warn = (...morceaux) => notes.push(morceaux.join(" "));
  try {
    egal(String(dessinDePictogramme("pas-une-icone")), "");
    egal(String(dessinDePictogramme("pas-une-icone")), "");
  } finally {
    console.warn = w;
  }
  egal(notes, ["icône inconnue : pas-une-icone"], "signalée une seule fois");
});
bloc("journée type par défaut : quatre jours, de 8 h 30 à 16 h 30, sans trou ni chevauchement", () => {
  const min = h => +h.slice(0, 2) * 60 + +h.slice(3),
    TYPES = Object.keys(matieresDeGlacis()).filter(type => type !== "qlm"); // celles du CP de 2026
  egal(Object.keys(EDT_DEFAUT.jours), ["lundi", "mardi", "jeudi", "vendredi"], "semaine de quatre jours");
  for (const [j, creneaux] of Object.entries(EDT_DEFAUT.jours)) {
    egal(creneaux[0].debut, "08:30", j + " : début");
    egal(creneaux.at(-1).fin, "16:30", j + " : fin");
    creneaux.forEach((creneau, i) => {
      vrai(min(creneau.fin) > min(creneau.debut), `${j} ${creneau.titre} : durée`);
      if (i) egal(creneau.debut, creneaux[i - 1].fin, `${j} : ${creneaux[i - 1].titre} puis ${creneau.titre}`);
      vrai(TYPES.includes(creneau.type), `${j} ${creneau.titre} : type ${creneau.type}`);
      const pictogramme = pictogrammeDuCreneau(creneau);
      vrai(!("icone" in creneau) && pictogramme in ICONES, `${j} ${creneau.titre} : pictogramme ${pictogramme}`);
      // seulement le nom de la matière : le détail reste à écrire par chacun (11 décembre 2026)
      vrai(creneau.titre && creneau.detail === "", `${j} ${creneau.titre} : un titre, pas de détail`);
    });
    egal(
      creneaux
        .filter(creneau => creneau.type === "pause")
        .reduce((total, creneau) => total + min(creneau.fin) - min(creneau.debut), 0),
      150,
      j + " : deux récréations (20 et 10 min) et la pause de midi (2 h)"
    );
  }
  egal(ELEVES_DEFAUT.liste, [], "aucun prénom dans le dépôt (la liste vient de la configuration locale)");
});
