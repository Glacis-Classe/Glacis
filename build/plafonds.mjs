/* Plafonds par fichier des règles de taille et de ramification (docs/REGLES_DU_CODE.md § 2).

       node build/plafonds.mjs --verifier   échoue (code 1) si un fichier de src/ dépasse son plafond (npm run verifier:code)
       node build/plafonds.mjs --ecrire     réécrit build/plafonds.json avec les valeurs du jour (npm run plafonds)

   Les règles sont celles d'ESLint, au seuil standard (build/plafonds-regles.mjs). Un fichier ancien au-dessus d'un seuil
   est gelé à la valeur mesurée : « --ecrire » ne fait que BAISSER une valeur ou retirer le fichier de la liste quand il
   repasse sous le seuil ; il REFUSE toute hausse et tout fichier nouveau au-dessus d'un seuil. Il n'y a donc aucun moyen
   d'augmenter un plafond sans écrire à la main dans build/plafonds.json, ce qui demande l'accord du responsable du projet et se note
   dans docs/JOURNAL_INTERVENTIONS.md. Seule exception : la première écriture, quand le fichier n'existe pas encore. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { REGLES_COMPTEES, EXEMPTES_MAX_LINES, reglesStrictes } from "./plafonds-regles.mjs";
import { optionsDeLangage, fichiersIgnores } from "./eslint-commun.mjs";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FICHIER = path.join(RACINE, "build", "plafonds.json");

/** Les plafonds enregistrés (objet vide si le fichier n'existe pas encore). */
function lirePlafonds() {
  if (!fs.existsSync(FICHIER)) return null;
  const { plafonds } = JSON.parse(fs.readFileSync(FICHIER, "utf8"));
  return plafonds;
}

/** Mesure chaque fichier de src/ avec les règles strictes : « fichier » -> « règle » -> pire valeur (ou nombre de cas). */
async function mesurer() {
  const eslint = new ESLint({
    cwd: RACINE,
    overrideConfigFile: true,
    overrideConfig: [
      { ignores: fichiersIgnores },
      { files: ["src/**/*.js"], languageOptions: optionsDeLangage, rules: reglesStrictes },
      ...Object.keys(EXEMPTES_MAX_LINES).map(exempte => ({ files: [exempte], rules: { "max-lines": "off" } })),
    ],
  });
  const mesures = {};
  for (const resultat of await eslint.lintFiles(["src"])) {
    const fichier = path.relative(RACINE, resultat.filePath).split(path.sep).join("/");
    for (const message of resultat.messages) {
      if (!message.ruleId) {
        console.error(`${fichier}:${message.line} ${message.message}`);
        process.exit(1);
      }
      const valeurs = (mesures[fichier] ??= {});
      const nombre = Number((message.message.match(/\((\d+)\)|complexity of (\d+)/) || []).slice(1).find(Boolean));
      if (REGLES_COMPTEES.includes(message.ruleId)) valeurs[message.ruleId] = (valeurs[message.ruleId] || 0) + 1;
      else valeurs[message.ruleId] = Math.max(valeurs[message.ruleId] || 0, nombre);
    }
  }
  return mesures;
}

/** Les hausses : phrases décrivant chaque mesure au-dessus de son plafond (ou sans plafond). */
function hausses(mesures, plafonds) {
  const phrases = [];
  for (const [fichier, valeurs] of Object.entries(mesures))
    for (const [regle, valeur] of Object.entries(valeurs)) {
      const permis = plafonds[fichier]?.[regle];
      if (permis === undefined || valeur > permis)
        phrases.push(
          `${fichier} : ${regle} ${valeur}${permis === undefined ? " (aucun plafond : seuil standard)" : `, plafond ${permis}`}`
        );
    }
  return phrases;
}

/** Les plafonds d'aujourd'hui : les mesures, rangées par fichier. */
function plafondsDuJour(mesures) {
  return Object.fromEntries(Object.entries(mesures).sort(([nomA], [nomB]) => nomA.localeCompare(nomB)));
}

/** Lance la vérification ou la réécriture des plafonds, selon l'option reçue. */
async function principal() {
  const mode = process.argv[2];
  if (mode !== "--verifier" && mode !== "--ecrire") {
    console.error("Usage : node build/plafonds.mjs --verifier | --ecrire");
    process.exit(2);
  }
  const mesures = await mesurer();
  const enregistres = lirePlafonds();
  const fautes = enregistres ? hausses(mesures, enregistres) : [];
  if (fautes.length) {
    console.error(`Plafonds dépassés (${fautes.length}) : réduire le code, ne pas relever le plafond.`);
    for (const faute of fautes) console.error("  " + faute);
    process.exit(1);
  }
  const duJour = plafondsDuJour(mesures);
  if (mode === "--ecrire") {
    const entete = {
      explication:
        "Plafonds par fichier des règles ESLint de taille (build/plafonds-regles.mjs). Ne peuvent que baisser : « npm run plafonds » les met à jour, refuse toute hausse.",
      plafonds: duJour,
    };
    fs.writeFileSync(FICHIER, JSON.stringify(entete, null, 2) + "\n");
    const total = Object.keys(duJour).length;
    console.log(`build/plafonds.json : ${total} fichiers anciens gelés${enregistres ? "" : " (première écriture)"}.`);
    return;
  }
  if (!enregistres) {
    console.error("build/plafonds.json est absent : lancer « npm run plafonds ».");
    process.exit(1);
  }
  if (JSON.stringify(duJour) !== JSON.stringify(enregistres))
    console.log("Plafonds plus hauts que le code : « npm run plafonds » les abaisse.");
  console.log(`Plafonds : ${Object.keys(duJour).length} fichiers anciens, aucune hausse.`);
}

principal();
