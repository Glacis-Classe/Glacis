// couvre: coeur/hasard.js
/* Le mélange équitable (coeur/hasard.js) : chaque ordre a la même chance, la liste reçue ne change pas, et aucun module ne
   mélange plus en triant avec un comparateur au hasard (certains élèves passaient alors plus souvent les premiers). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bloc, egal, vrai } from "./verifications.mjs";
import { melanger } from "../../src/coeur/hasard.js";

const SOURCES = fileURLToPath(new URL("../../src/", import.meta.url));

/** Une suite de nombres au hasard toujours la même (mulberry32) : l'essai ne dépend pas de la chance. */
const graine = depart => {
  let etat = depart;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let brouille = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    brouille = (brouille + Math.imul(brouille ^ (brouille >>> 7), 61 | brouille)) ^ brouille;
    return ((brouille ^ (brouille >>> 14)) >>> 0) / 4294967296;
  };
};

bloc("chaque ordre de quatre élèves sort aussi souvent qu'un autre", () => {
  const origine = Math.random,
    TIRAGES = 24000,
    sorties = new Map();
  Math.random = graine(2026);
  for (let tirage = 0; tirage < TIRAGES; tirage++) {
    const ordre = melanger(["Alice", "Bruno", "Chloé", "David"]).join();
    sorties.set(ordre, (sorties.get(ordre) || 0) + 1);
  }
  Math.random = origine;
  egal(sorties.size, 24, "les vingt-quatre ordres possibles sortent tous");
  const attendu = TIRAGES / 24,
    ecarts = [...sorties.values()].map(nombre => Math.abs(nombre - attendu) / attendu);
  vrai(Math.max(...ecarts) < 0.15, `aucun ordre ne s'écarte de plus de 15 % (${Math.max(...ecarts).toFixed(2)})`);
});
bloc("la liste reçue ne change pas ; une liste vide ou d'un seul élément reste la même", () => {
  const liste = Object.freeze([1, 2, 3]);
  egal(melanger(liste).sort(), [1, 2, 3]);
  egal([melanger([]), melanger(["Alice"])], [[], ["Alice"]]);
});
bloc("aucun module ne mélange en triant au hasard", () => {
  const modules = fs.readdirSync(SOURCES, { recursive: true }).filter(chemin => chemin.endsWith(".js"));
  vrai(modules.length > 600, "les modules sont bien lus");
  egal(
    modules.filter(chemin =>
      /\.sort\(\s*\([^)]*\)\s*=>[^;]{0,40}Math\.random\(/.test(fs.readFileSync(path.join(SOURCES, chemin), "utf8"))
    ),
    []
  );
});
