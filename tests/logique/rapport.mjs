/* Rapport des tests de logique (rapporteur de node:test) : une ligne par bloc, « ✓ » ou « ✗ » avec la raison, puis le
   total. Lancement : node --test --test-reporter=./tests/logique/rapport.mjs tests/logique/*.test.js (c'est ce que fait
   python3 tests/logique.py). Un fichier qui ne se charge pas (module introuvable, nom manquant) compte comme un échec. */
import path from "node:path";

/** Le nom court d'un fichier de test (« coeur » pour tests/logique/coeur.test.js). */
const nomDuFichier = fichier => path.basename(fichier || "?", ".test.js");

/** La raison d'un échec : le message de l'erreur levée dans le bloc (node:test l'enveloppe dans « cause »). */
const raison = erreur => {
  const cause = erreur?.cause ?? erreur;
  return String(cause?.message ?? cause)
    .split("\n")
    .slice(0, 3)
    .join(" | ");
};

/** Lit les évènements du lanceur de Node et écrit le rapport. */
export default async function* rapport(evenements) {
  let total = 0,
    echecs = 0;
  for await (const { type, data } of evenements) {
    if (type === "test:stdout" || type === "test:stderr") yield data.message;
    if ((type !== "test:pass" && type !== "test:fail") || data.nesting !== 0) continue;
    total++;
    const titre = nomDuFichier(data.file) + " › " + data.name;
    if (type === "test:pass") yield "✓ " + titre + "\n";
    else {
      echecs++;
      yield "✗ " + titre + "\n    " + raison(data.details?.error) + "\n";
    }
  }
  yield `\n${total} bloc(s), ${echecs} échec(s)\n`;
}
