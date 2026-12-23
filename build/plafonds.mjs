/* Plafonds par fichier des règles de taille et de ramification du JavaScript, et des écarts de propreté des feuilles de
   style (docs/REGLES_DU_CODE.md § 2).

       node build/plafonds.mjs --verifier   échoue (code 1) si un fichier de src/ dépasse son plafond (npm run verifier:code)
       node build/plafonds.mjs --ecrire     réécrit build/plafonds.json avec les valeurs du jour (npm run plafonds)
       node build/plafonds.mjs --coller     resserre le plafond des seuls fichiers modifiés (plafond collant, G1) ; avec
                                            --indexer, met build/plafonds.json dans l'index de Git (garde avant commit)

   Options : « --fichiers a b » ou « --depuis REF » disent quels fichiers comptent comme modifiés (par défaut : depuis le
   dernier commit) ; avec --verifier, ils font aussi refuser un plafond resté au-dessus de la mesure d'un de ces fichiers.
   « --atelier » (une fois, par --ecrire) fait entrer atelier-applis/ au même régime que src/ : ses nombres du jour sont
   gelés, puis build/plafonds.json le dit (« "atelier": true ») et chaque contrôle le mesure.

   Les règles du JavaScript sont celles d'ESLint, au seuil standard (build/plafonds-regles.mjs) ; celles des feuilles de
   style sont celles de Stylelint (build/plafonds-css.mjs : couleurs et rayons en dur, !important, z-index en nombre).
   Un fichier ancien au-dessus d'un seuil
   est gelé à la valeur mesurée : « --ecrire » ne fait que BAISSER une valeur ou retirer le fichier de la liste quand il
   repasse sous le seuil ; il REFUSE toute hausse et tout fichier nouveau au-dessus d'un seuil. Il n'y a donc aucun moyen
   d'augmenter un plafond sans écrire à la main dans build/plafonds.json, ce qui demande l'accord du responsable du projet, expliqué
   dans le message du commit. Seule exception : la première écriture, quand le fichier n'existe pas encore. */
import fs from "node:fs";
import path from "node:path";
import { ESLint } from "eslint";
import {
  REGLES_COMPTEES,
  EXEMPTES_MAX_LINES,
  reglesStrictes,
  optionsDeLangageAtelier,
  fichiersIgnoresAtelier,
  PREFIXE_ATELIER,
} from "./plafonds-regles.mjs";
import { optionsDeLangage, fichiersIgnores } from "./eslint-commun.mjs";
import { conseilsDesFeuilles, mesurerFeuilles } from "./plafonds-css.mjs";
import { plafondsLaches, plafondsResserres, fichiersModifies, indexer } from "./plafonds-collant.mjs";
import { RACINE } from "./fichiers-du-depot.mjs";

const ARGUMENTS = process.argv.slice(2);
const FICHIER = path.join(RACINE, "build", "plafonds.json");

/** Les plafonds enregistrés et le drapeau « l'atelier des applis est mesuré » (« null » si le fichier n'existe pas encore). */
function lirePlafonds() {
  if (!fs.existsSync(FICHIER)) return null;
  const { plafonds, atelier } = JSON.parse(fs.readFileSync(FICHIER, "utf8"));
  return { plafonds, atelier: atelier === true };
}

/** Les valeurs qui suivent une option dans la ligne de commande, jusqu'à l'option suivante (« --fichiers a b » -> [a, b]).
 *  @param {string} option le nom de l'option
 *  @returns {string[] | null} « null » si l'option n'est pas écrite */
function valeursDeLOption(option) {
  const rang = ARGUMENTS.indexOf(option);
  if (rang < 0) return null;
  const suite = ARGUMENTS.slice(rang + 1);
  const fin = suite.findIndex(argument => argument.startsWith("--"));
  return fin < 0 ? suite : suite.slice(0, fin);
}

/** Les fichiers comptés comme modifiés : ceux de « --fichiers », ceux que Git voit depuis « --depuis REF », sinon depuis
 *  le dernier commit. « null » quand aucune des deux options n'est écrite (le contrôle ne regarde alors aucun fichier). */
function fichiersATraiter() {
  const nommes = valeursDeLOption("--fichiers");
  if (nommes) return nommes;
  const reference = valeursDeLOption("--depuis");
  return reference ? fichiersModifies(RACINE, reference[0]) : null;
}

/** Mesure chaque fichier de src/ (et de atelier-applis/ s'il est mesuré) : « fichier » -> « règle » -> pire valeur (ou
 *  nombre de cas). Les .js passent par les règles strictes d'ESLint, les feuilles .css par les règles de Stylelint.
 *  @param {boolean} avecAtelier vrai quand atelier-applis/ est au même régime que src/ */
async function mesurer(avecAtelier) {
  const eslint = new ESLint({
    cwd: RACINE,
    errorOnUnmatchedPattern: false,
    overrideConfigFile: true,
    overrideConfig: [
      { ignores: [...fichiersIgnores, ...fichiersIgnoresAtelier] },
      { files: ["src/**/*.js"], languageOptions: optionsDeLangage, rules: reglesStrictes },
      { files: [`${PREFIXE_ATELIER}**/*.js`], languageOptions: optionsDeLangageAtelier, rules: reglesStrictes },
      ...Object.keys(EXEMPTES_MAX_LINES).map(exempte => ({ files: [exempte], rules: { "max-lines": "off" } })),
    ],
  });
  const mesures = {};
  for (const resultat of await eslint.lintFiles(avecAtelier ? ["src", PREFIXE_ATELIER] : ["src"])) {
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
  return { ...mesures, ...(await mesurerFeuilles(RACINE, avecAtelier)) };
}

/** Les hausses : phrases décrivant chaque mesure au-dessus de son plafond (ou sans plafond). */
function hausses(mesures, plafonds) {
  const phrases = [];
  for (const [fichier, valeurs] of Object.entries(mesures))
    for (const [regle, valeur] of Object.entries(valeurs)) {
      const permis = plafonds[fichier]?.[regle];
      if (permis === undefined || valeur > permis)
        phrases.push(
          `${fichier} : ${regle} ${valeur}${permis === undefined ? " (aucun plafond enregistré : seuil standard, zéro pour une feuille)" : `, plafond ${permis}`}`
        );
    }
  return phrases;
}

/** Les plafonds d'aujourd'hui : les mesures, rangées par fichier. */
function plafondsDuJour(mesures) {
  return Object.fromEntries(Object.entries(mesures).sort(([nomA], [nomB]) => nomA.localeCompare(nomB)));
}

/** Dit ce qu'il faut écrire à la place, pour chaque mesure de feuille de style qui dépasse son plafond.
 *  @param {string[]} fautes les phrases rendues par hausses() */
function conseillerPourLesFeuilles(fautes) {
  const mesuresEnFaute = Object.keys(conseilsDesFeuilles).filter(mesure =>
    fautes.some(faute => faute.includes(` ${mesure} `))
  );
  for (const mesure of mesuresEnFaute) console.error(`  ${mesure} : écrire plutôt ${conseilsDesFeuilles[mesure]}.`);
}

/** Écrit build/plafonds.json : l'explication, le drapeau de l'atelier s'il est mesuré, puis les plafonds.
 *  @param {Record<string, Record<string, number>>} plafonds « fichier » -> « règle » -> valeur
 *  @param {boolean} avecAtelier vrai quand atelier-applis/ est au même régime que src/ */
function ecrireLeFichier(plafonds, avecAtelier) {
  const contenu = {
    explication:
      "Plafonds par fichier : règles ESLint de taille (build/plafonds-regles.mjs) et écarts de propreté des feuilles " +
      "de style, par Stylelint (build/plafonds-css.mjs). Ne peuvent que baisser : « npm run plafonds » les met à jour, " +
      "refuse toute hausse.",
    ...(avecAtelier ? { atelier: true } : {}),
    plafonds,
  };
  fs.writeFileSync(FICHIER, JSON.stringify(contenu, null, 2) + "\n");
}

/** Première écriture de l'atelier : ses fichiers au-dessus d'un seuil sont gelés à leur mesure du jour (c'est le seul
 *  moment où un fichier sans plafond est accepté au-dessus du seuil).
 *  @param {Record<string, Record<string, number>>} enregistres les plafonds de src/ déjà gelés
 *  @param {Record<string, Record<string, number>>} mesures les mesures du jour
 *  @returns {Record<string, Record<string, number>>} */
function avecLAtelierGele(enregistres, mesures) {
  const geles = { ...enregistres };
  for (const [fichier, valeurs] of Object.entries(mesures))
    if (fichier.startsWith(PREFIXE_ATELIER)) geles[fichier] ??= valeurs;
  return geles;
}

/** Refuse (code 1) toute mesure au-dessus de son plafond, avec le conseil de chaque mesure de feuille de style. */
function refuserLesHausses(mesures, enregistres) {
  const fautes = enregistres ? hausses(mesures, enregistres) : [];
  if (!fautes.length) return;
  console.error(`Plafonds dépassés (${fautes.length}) : réduire le code, ne pas relever le plafond.`);
  for (const faute of fautes) console.error("  " + faute);
  conseillerPourLesFeuilles(fautes);
  process.exit(1);
}

/** Dit, une ligne par marge, ce que le plafond d'un fichier modifié laisse au-dessus de sa mesure du jour.
 *  @param {{ fichier: string, regle: string, plafond: number, mesure: number }[]} laches ce que rend plafondsLaches */
function direLesMarges(laches) {
  for (const { fichier, regle, plafond, mesure } of laches)
    console.error(`  ${fichier} : ${regle} ${mesure}, plafond ${plafond}`);
}

/** Plafond collant (G1) : resserre sur la mesure du jour le plafond des fichiers modifiés, et l'écrit. */
function coller(mesures, enregistres, avecAtelier) {
  const laches = plafondsLaches(enregistres, mesures, fichiersATraiter() ?? fichiersModifies(RACINE));
  if (!laches.length) return console.log("Plafonds collants : aucune marge sur les fichiers modifiés.");
  ecrireLeFichier(plafondsResserres(enregistres, laches), avecAtelier);
  console.log(`Plafonds collants : ${laches.length} marge(s) resserrée(s) sur les fichiers modifiés.`);
  direLesMarges(laches);
  if (ARGUMENTS.includes("--indexer")) indexer(RACINE, path.relative(RACINE, FICHIER));
}

/** Vérification : refuse une marge restée sur un fichier dit modifié (« --fichiers », « --depuis »), annonce celles des
 *  autres fichiers, et compte les fichiers anciens. */
function verifier(mesures, enregistres) {
  const touches = fichiersATraiter();
  const laches = touches ? plafondsLaches(enregistres, mesures, touches) : [];
  if (laches.length) {
    console.error(
      `Plafonds collants (${laches.length}) : un fichier modifié garde un plafond au-dessus de sa taille réelle.`
    );
    direLesMarges(laches);
    console.error(
      "  Lancer « node build/plafonds.mjs --coller » : il resserre ces plafonds (la garde avant commit le fait seule)."
    );
    process.exit(1);
  }
  const duJour = plafondsDuJour(mesures);
  if (JSON.stringify(duJour) !== JSON.stringify(enregistres))
    console.log("Plafonds plus hauts que le code : « npm run plafonds » les abaisse.");
  console.log(`Plafonds : ${Object.keys(duJour).length} fichiers anciens, aucune hausse.`);
}

/** Lance la vérification, la réécriture ou le resserrement des plafonds, selon l'option reçue. */
async function principal() {
  const mode = ARGUMENTS.find(argument => ["--verifier", "--ecrire", "--coller"].includes(argument));
  if (!mode) {
    console.error("Usage : node build/plafonds.mjs --verifier | --ecrire | --coller");
    process.exit(2);
  }
  const lus = lirePlafonds();
  const avecAtelier = Boolean(lus?.atelier) || ARGUMENTS.includes("--atelier");
  const mesures = await mesurer(avecAtelier);
  const gel = mode === "--ecrire" && avecAtelier && !lus?.atelier && lus;
  const enregistres = gel ? avecLAtelierGele(lus.plafonds, mesures) : lus?.plafonds;
  refuserLesHausses(mesures, enregistres);
  if (mode === "--ecrire") {
    ecrireLeFichier(plafondsDuJour(mesures), avecAtelier);
    const total = Object.keys(mesures).length;
    console.log(`build/plafonds.json : ${total} fichiers anciens gelés${lus ? "" : " (première écriture)"}.`);
  } else if (!enregistres) {
    console.error("build/plafonds.json est absent : lancer « npm run plafonds ».");
    process.exit(1);
  } else if (mode === "--coller") coller(mesures, enregistres, avecAtelier);
  else verifier(mesures, enregistres);
}

principal();
