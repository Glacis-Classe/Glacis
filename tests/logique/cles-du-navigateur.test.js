// couvre: coeur/cles-du-navigateur.js
/* Chaque clé que Glacis garde dans le navigateur est rangée : elle peut citer un élève, ou non. Une clé neuve pas rangée, ou pas
   décrite dans docs/reference/DONNEES.md § 4, s'arrête ici, en quelques secondes ; tests/eleve_temoin.py contrôle de même les
   clés qu'une vraie journée laisse dans un vrai navigateur. */
import "./page-glacis.mjs";
import fs from "node:fs";
import path from "node:path";
import { transformSync } from "esbuild";
import { bloc, egal, vrai } from "./verifications.mjs";
import { BASE_DU_NAVIGATEUR, peutCiterUnEleve, STOCKAGE_LOCAL } from "../../src/coeur/cles-du-navigateur.js";

const RACINE = path.resolve(import.meta.dirname, "../..");
/** Des noms qui commencent comme une clé et n'en sont pas : des repères de la page, un message entre deux cadres, un verrou
 *  du navigateur, le début d'une classe de style et celui d'une bulle. */
const PAS_DES_CLES = new Set([
  "glacis-publication",
  "glacis-version",
  "glacis-demo:quitter",
  "glacis-fenetre",
  "glacis-",
]);

/** Le programme, fichier par fichier, sans commentaires et sur une ligne (esbuild) ; les noms de clés y sont entiers. */
const PROGRAMME = fs
  .readdirSync(path.join(RACINE, "src"), { recursive: true, encoding: "utf8" })
  .filter(nom => nom.endsWith(".js") && !nom.endsWith("cles-du-navigateur.js"))
  .map(nom => {
    const code = fs.readFileSync(path.join(RACINE, "src", nom), "utf8");
    return transformSync(code, { charset: "utf8", minifyWhitespace: true }).code.replace(
      /PREFIXE_DES_CLES\+"/g,
      '"glacis'
    );
  });
/** Tout ce qu'un motif trouve dans le programme, une fois chacun. @param {RegExp} motif */
const trouver = motif => [...new Set(PROGRAMME.flatMap(texte => [...texte.matchAll(motif)].map(trouve => trouve[1])))];
/** La valeur d'une constante du programme ; une valeur déjà écrite reste telle quelle. @param {string} ecrit « A_RANGER » */
function valeurDe(ecrit) {
  if (ecrit.startsWith('"')) return JSON.parse(ecrit);
  return trouver(new RegExp(`\\b${ecrit.split(".").pop()}[=:]"([^"]+)"`, "g"))[0];
}
/** Les clés d'un tableau de DONNEES.md (première colonne), « <…> » retiré. @param {string} titre */
function clesDecrites(titre) {
  const texte = fs.readFileSync(path.join(RACINE, "docs/reference/DONNEES.md"), "utf8"),
    partie = texte.slice(texte.indexOf(titre)).split(/\n#{2,3} /, 2)[0];
  return [...partie.matchAll(/^\| (`[^|]+`)[^|]*\|/gm)].flatMap(([, cles]) =>
    [...cles.matchAll(/`([^`]+)`/g)].map(([, cle]) => cle.replace(/<.*$/, ""))
  );
}

bloc("chaque clé du stockage local employée par le programme est rangée", () => {
  const cles = trouver(/"((?:glacis|gl)[-:][^"\s]*)"/g).filter(cle => !PAS_DES_CLES.has(cle));
  vrai(cles.length > 25, `clés lues : ${cles.length}`);
  egal(
    cles.filter(cle => peutCiterUnEleve(STOCKAGE_LOCAL, cle) === undefined),
    [],
    "une clé neuve : la ranger dans STOCKAGE_LOCAL (coeur/cles-du-navigateur.js) et la décrire (DONNEES.md § 4.1)"
  );
});
bloc("chaque clé de la base du navigateur employée par le programme est rangée", () => {
  const ecrites = trouver(/DossierRetenu\.(?:get|set)\(("[^"]+"|[\w.]+)/g).filter(ecrit => ecrit !== "cle"),
    cles = ecrites.map(valeurDe);
  vrai(cles.length > 7 && cles.every(Boolean), `clés lues : ${ecrites} ; ${cles}`);
  egal(
    cles.filter(cle => peutCiterUnEleve(BASE_DU_NAVIGATEUR, cle) === undefined),
    [],
    "une clé neuve : la ranger dans BASE_DU_NAVIGATEUR (coeur/cles-du-navigateur.js) et la décrire (DONNEES.md § 4.2)"
  );
});
bloc("les deux listes et DONNEES.md § 4 disent la même chose", () => {
  for (const [titre, rangees] of /** @type {const} */ ([
    ["### 4.1", STOCKAGE_LOCAL],
    ["### 4.2", BASE_DU_NAVIGATEUR],
  ])) {
    const decrites = clesDecrites(titre).filter(cle => !PAS_DES_CLES.has(cle) && !cle.startsWith("gldemo"));
    egal(
      decrites.filter(cle => peutCiterUnEleve(rangees, cle) === undefined),
      [],
      `${titre} : décrites, pas rangées`
    );
    // « store: » est décrite par « store:atelier »
    const estDecrite = cle =>
      decrites.some(decrite => decrite === cle || (/[:-]$/.test(cle) && decrite.startsWith(cle)));
    egal(
      [...rangees.keys()].filter(cle => !estDecrite(cle)),
      [],
      `${titre} : rangées, pas décrites`
    );
  }
});
bloc("une clé rangée par son début, par son nom entier, ou pas rangée", () => {
  egal(
    ["glacis:suivi", "glacis-poste", "glacis-poste-id", "glacis-poste-neuf"].map(cle =>
      peutCiterUnEleve(STOCKAGE_LOCAL, cle)
    ),
    [true, false, false, undefined]
  );
  egal(peutCiterUnEleve(BASE_DU_NAVIGATEUR, "depart:atelier"), true);
});
