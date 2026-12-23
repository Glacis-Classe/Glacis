/* Renommer une classe ou un identifiant du HTML partout à la fois : JavaScript et feuilles de src/, applis de l'atelier,
   scénarios (tests/), scènes du mode d'emploi (docs/manuel/scenes.json).

       node build/renommer-nom-html.mjs classe tbOpts                       où le nom paraît (dossiers, lignes)
       node build/renommer-nom-html.mjs classe tbOpts reglagesDuTableau     ce qui changerait, sans rien écrire
       node build/renommer-nom-html.mjs id mtRe resteDuMinuteur --ecrire    écrit le renommage

   Pourquoi un outil : le JavaScript pose le nom, la feuille le style, les scénarios et les scènes le cherchent ; un
   rechercher-remplacer changerait aussi une variable, une propriété ou un mot d'un texte qui s'écrivent pareil. L'outil
   ne change un emploi que là où il est sûr que c'est le nom du HTML :
   - un sélecteur : « .nom » ou « #nom » au début d'un sélecteur, après une balise (« div.nom »), un espace, une virgule,
     un « > », une parenthèse ou un guillemet ; dans une feuille de style, tout « .nom » ou « #nom » ;
   - une classe : dans « class="…" », « className », « { class: "…" } », « classList.add / remove / toggle / contains /
     replace(…) », « setAttribute("class", …) » ;
   - un identifiant : dans « id="…" », « for="…" », « aria-…="…" », « getElementById(…) », « setAttribute("id", …) »,
     « el("div", { id: "…" }) », « href="#…" », « url(#…) ».
   Dans le JavaScript, seuls les chaînes et les gabarits sont lus (le code lui-même n'est pas du HTML). Tout autre emploi
   du mot (« element.id = … », un sélecteur composé « .a.nom », un mot de la documentation) est montré « à relire » et
   n'est pas changé : un renommage se relit au sens (docs/REGLES_DU_CODE.md § 3).

   L'outil refuse un nouveau nom déjà pris (comme classe ou comme identifiant) et un nouveau nom que build/noms.mjs
   compterait encore (court, collé ou moyen). Il dit les dossiers où paraît le nom : un lot ne renomme que les noms qui
   ne paraissent que dans ses dossiers. Ensuite : python3 build/verifier.py, les scénarios des dossiers touchés, et les
   captures (tests/captures.py --comparer). */
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
import { RACINE, fichiersDe } from "./fichiers-du-depot.mjs";
import { lireNomsAdmis, mesureDuNom } from "./noms-html.mjs";

// où l'on cherche, et comment le fichier se lit : « css » (une feuille), « js » (ses seules chaînes) ou « texte » (tout)
const ENDROITS = [
  { dossier: "src", sorte: nom => (nom.endsWith(".css") ? "css" : nom.endsWith(".js") && "js") },
  { dossier: "atelier-applis", sorte: nom => ({ ".css": "css", ".js": "js", ".html": "texte" })[path.extname(nom)] },
  { dossier: "tests", sorte: nom => (/\.m?js$/.test(nom) ? "js" : /\.(py|json)$/.test(nom) && "texte") },
  { dossier: "docs/manuel", sorte: nom => nom === "scenes.json" && "texte" },
];
// les dossiers de données des scénarios et les sorties : des fichiers enregistrés, qu'un renommage ne réécrit pas
const SAUTES = new Set(["node_modules", "sorties", "dossier-temoin", "dossiers-anciens", "fichiers", "polices"]);
// les balises qui peuvent précéder « .nom » dans un sélecteur (« div.nom ») ; un autre mot est une variable (« objet.nom »)
const BALISES =
  "a|b|i|p|g|br|hr|em|li|ol|ul|td|th|tr|h[1-6]|div|span|button|input|label|select|option|textarea|img|svg|path|rect|" +
  "circle|line|text|use|canvas|section|header|footer|nav|main|aside|article|strong|small|table|thead|tbody|form|details|" +
  "summary|dialog|iframe|video|audio|body|figure|pre|code|kbd|mark|fieldset|legend|output|progress|template";
// ce qui peut précéder « .nom » ou « #nom » au début d'un sélecteur
const AVANT_UN_SELECTEUR = new RegExp(`(?:^|[\\s,>+~|(\\[{"'\`:*]|(?:^|[\\s,>+~("'\`{])(?:${BALISES}))$`);
// ce qui ouvre une valeur où le nom est une classe, ou un identifiant (les mots déjà lus de la valeur compris)
const AVANT_UNE_CLASSE = [
  /\bclass(?:Name)?\s*[=:]\s*["'`][^"'`]*$/,
  /classList\s*\.\s*(?:add|remove|toggle|contains|replace)\s*\((?:\s*["'`][^"'`]*["'`]\s*,)*\s*["'`]$/,
  /setAttribute\(\s*["']class["']\s*,\s*["'`][^"'`]*$/,
];
const AVANT_UN_IDENTIFIANT = [
  /(?<![\w.$-])(?:id|for|list|form|aria-[a-z]+)=["'][^"']*$/,
  /getElementById\(\s*["'`]$/,
  /setAttribute\(\s*["']id["']\s*,\s*["'`]$/,
  /\bel\(\s*["'][\w-]+["']\s*,\s*\{[^}]*\bid:\s*["'`]$/,
];

/** Les fichiers où l'on cherche : { chemin (depuis la racine), sorte }. */
function fichiersLus() {
  return ENDROITS.flatMap(({ dossier, sorte }) =>
    fichiersDe(RACINE, dossier, sorte, nom => SAUTES.has(nom)).map(chemin => ({
      chemin,
      sorte: sorte(path.basename(chemin)),
    }))
  );
}

/** Les morceaux du fichier où le nom peut être un nom du HTML : [début, fin] de chaque chaîne et gabarit d'un script,
    le fichier entier sinon. */
function morceauxLus(texte, sorte) {
  if (sorte !== "js") return [[0, texte.length]];
  const morceaux = [];
  for (const jeton of acorn.tokenizer(texte, { ecmaVersion: "latest", sourceType: "module", allowHashBang: true }))
    if (jeton.type.label === "string" || jeton.type.label === "template") morceaux.push([jeton.start, jeton.end]);
  return morceaux;
}

/** Vrai si l'emploi du nom qui commence à « debut » est à coup sûr la classe ou l'identifiant (genre) du HTML. */
function estSur(texte, debut, genre, sorte) {
  const avant = texte.slice(Math.max(0, debut - 300), debut);
  const signe = genre === "classe" ? "." : "#";
  if (avant.endsWith(signe)) return sorte === "css" || AVANT_UN_SELECTEUR.test(avant.slice(0, -1));
  return (genre === "classe" ? AVANT_UNE_CLASSE : AVANT_UN_IDENTIFIANT).some(motif => motif.test(avant));
}

/** Les emplois du mot dans un fichier : { debut, ligne, sur } (sur : à changer ; sinon, à relire). */
function emploisDuMot(texte, sorte, genre, nom) {
  const morceaux = morceauxLus(texte, sorte);
  const motif = new RegExp(`(?<![\\w$-])${nom.replace(/[$]/g, "\\$&")}(?![\\w$-])`, "g");
  const autreGenre = genre === "classe" ? "id" : "classe";
  return [...texte.matchAll(motif)].flatMap(trouve => {
    const dedans = morceaux.some(([debut, fin]) => trouve.index > debut && trouve.index < fin);
    // le même mot pris comme identifiant d'une classe (ou l'inverse) n'est pas un emploi de ce nom
    if (dedans && estSur(texte, trouve.index, autreGenre, sorte)) return [];
    const ligne = texte.slice(0, trouve.index).split("\n").length;
    return [{ debut: trouve.index, ligne, sur: dedans && estSur(texte, trouve.index, genre, sorte) }];
  });
}

/** Le dossier où paraît un fichier, pour dire qui peut renommer : « src/journee », « atelier-applis/echecs », « tests ». */
function dossierDe(chemin) {
  const parties = chemin.split("/");
  if (parties[0] === "docs") return "docs/manuel";
  // une appli de l'atelier est un dossier de _sources/ ; le canevas commun est un dossier de l'atelier
  const profondeur = { src: 2, "atelier-applis": parties[1] === "_sources" ? 3 : 2 }[parties[0]] ?? 1;
  return parties.slice(0, profondeur).join("/");
}

/** Tous les emplois du nom : [{ chemin, texte, emplois }] pour chaque fichier où il paraît. */
function emploisDuNom(genre, nom) {
  return fichiersLus()
    .map(({ chemin, sorte }) => {
      const texte = fs.readFileSync(path.join(RACINE, chemin), "utf8");
      return { chemin, texte, emplois: texte.includes(nom) ? emploisDuMot(texte, sorte, genre, nom) : [] };
    })
    .filter(fichier => fichier.emplois.length);
}

/** Les raisons de refuser le nouveau nom : mal formé, encore compté par build/noms.mjs, ou déjà pris. */
function refusDuNouveau(genre, nouveau) {
  if (!/^[A-Za-z_][\w-]*$/.test(nouveau)) return [`« ${nouveau} » n'est pas un nom de ${genre} du HTML`];
  const mesure = mesureDuNom(genre, nouveau, lireNomsAdmis(RACINE));
  if (mesure)
    return [`« ${nouveau} » serait encore compté (${mesure}) : un nom en mots entiers qui dit ce qu'il désigne`];
  return ["classe", "id"].flatMap(genreVoisin => {
    const pris = emploisDuNom(genreVoisin, nouveau).filter(fichier => fichier.emplois.some(emploi => emploi.sur));
    if (!pris.length) return [];
    const exemples = pris.slice(0, 3).map(fichier => fichier.chemin);
    if (pris.length > 3) exemples.push("etc");
    return [`« ${nouveau} » est déjà pris (${genreVoisin}) dans ${pris.length} fichier(s) : ${exemples.join(", ")}`];
  });
}

/** Le texte d'un fichier où chaque emploi sûr du nom est remplacé par le nouveau. */
function texteRenomme(fichier, ancien, nouveau) {
  let texte = fichier.texte;
  for (const emploi of fichier.emplois.filter(trouve => trouve.sur).reverse())
    texte = texte.slice(0, emploi.debut) + nouveau + texte.slice(emploi.debut + ancien.length);
  return texte;
}

/** Montre où paraît le nom : les dossiers, puis chaque emploi à relire (avec sa ligne). */
function montrer(fichiers, genre, nom) {
  const dossiers = new Map();
  for (const fichier of fichiers) {
    const sures = fichier.emplois.filter(emploi => emploi.sur).length;
    const compte = dossiers.get(dossierDe(fichier.chemin)) ?? { sures: 0, aRelire: 0 };
    dossiers.set(dossierDe(fichier.chemin), {
      sures: compte.sures + sures,
      aRelire: compte.aRelire + fichier.emplois.length - sures,
    });
  }
  console.log(`${genre} « ${nom} » : ${dossiers.size ? "" : "nulle part."}`);
  for (const [dossier, compte] of dossiers)
    console.log(`  ${dossier} : ${compte.sures} emploi(s) sûr(s), ${compte.aRelire} à relire`);
  for (const fichier of fichiers)
    for (const emploi of fichier.emplois.filter(trouve => !trouve.sur))
      console.log(
        `  à relire : ${fichier.chemin}:${emploi.ligne} : ${fichier.texte.split("\n")[emploi.ligne - 1].trim().slice(0, 110)}`
      );
}

/** Le programme principal : montre où paraît le nom ; avec un nouveau nom, renomme (« --ecrire ») ou dit ce qui changerait. */
function principal(args) {
  const ecrire = args.includes("--ecrire");
  const [genre, ancien, nouveau] = args.filter(argument => argument !== "--ecrire");
  if (!["classe", "id"].includes(genre) || !ancien) {
    console.error("Usage : node build/renommer-nom-html.mjs classe|id ancienNom [nouveauNom [--ecrire]]");
    process.exit(2);
  }
  const fichiers = emploisDuNom(genre, ancien);
  montrer(fichiers, genre, ancien);
  if (!nouveau) return;
  const refus = refusDuNouveau(genre, nouveau);
  if (refus.length) {
    for (const raison of refus) console.error(`Refusé : ${raison}.`);
    process.exit(1);
  }
  const changes = fichiers.filter(fichier => fichier.emplois.some(emploi => emploi.sur));
  for (const fichier of changes)
    if (ecrire) fs.writeFileSync(path.join(RACINE, fichier.chemin), texteRenomme(fichier, ancien, nouveau));
  const total = changes.reduce((somme, fichier) => somme + fichier.emplois.filter(emploi => emploi.sur).length, 0);
  console.log(
    `${ecrire ? "Renommé" : "À renommer (--ecrire pour écrire)"} : ${total} emploi(s) dans ${changes.length} fichier(s) ; les emplois « à relire » restent à voir à la main.`
  );
}

principal(process.argv.slice(2));
