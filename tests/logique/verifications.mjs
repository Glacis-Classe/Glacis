/* Les mots des tests de logique, posés sur le lanceur de tests de Node (node:test) :
       bloc("nom", () => { egal(obtenu, attendu, "message"); vrai(condition, "message"); });   // ou async () => { await … }
   Un bloc est un test de node:test : les blocs d'un fichier s'exécutent l'un après l'autre, dans l'ordre où ils sont
   écrits (tests/logique.py leur donne 10 secondes chacun au plus : --test-timeout). Lancement : python3 tests/logique.py
   (voir docs/TESTS.md § 1 quater). */
import fs from "node:fs";
import { test } from "node:test";
import { isDeepStrictEqual, inspect } from "node:util";

/* Déclare un bloc de vérifications : bloc(nom, () => { … }). C'est test de node:test tel quel, pour que le rapport
   (tests/logique/rapport.mjs) sache de quel fichier vient chaque bloc. */
const bloc = test;

/** Deux valeurs égales en profondeur. Les deux côtés sont d'abord copiés par structuredClone, pour comparer des données
 *  (un objet d'une classe et le même objet écrit à la main sont égaux) ; une valeur que structuredClone ne copie pas
 *  (une fonction) est comparée telle quelle. */
function egal(obtenu, attendu, message) {
  let pareils;
  try {
    pareils = isDeepStrictEqual(structuredClone(obtenu), structuredClone(attendu));
  } catch {
    pareils = isDeepStrictEqual(obtenu, attendu);
  }
  if (pareils) return;
  const voir = valeur => inspect(valeur, { depth: 4, breakLength: 160 });
  throw new Error((message ? message + " : " : "") + "obtenu " + voir(obtenu) + ", attendu " + voir(attendu));
}

/** Une condition vraie. */
const vrai = (condition, message) => {
  if (!condition) throw new Error(message || "faux");
};

/** Des valeurs que tests/logique.py compare avec les outils Python (une ligne JSON par appel, dans le fichier nommé par
 *  la variable d'environnement LOGIQUE_EXPORT ; rien si elle n'est pas donnée). */
const exporterPourPython = valeurs => {
  if (process.env.LOGIQUE_EXPORT) fs.appendFileSync(process.env.LOGIQUE_EXPORT, JSON.stringify(valeurs) + "\n");
};

export { bloc, egal, vrai, exporterPourPython };
