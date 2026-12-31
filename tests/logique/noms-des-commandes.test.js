// couvre: accompagnement/reglages.js
/* Un texte qui dit « cliquez sur … » nomme une commande qui existe. Un bouton renommé laissait derrière lui des consignes
   impossibles à suivre (« Adapter le fichier aux niveaux », « Heure cachée »…). Ici, chaque nom entre guillemets écrit dans
   l'interface se retrouve ailleurs dans le programme, hors guillemets : le bouton, l'onglet ou le titre qui le porte. Et un
   chemin « Réglages › … » mène à une rubrique du sommaire des Réglages. */
import fs from "node:fs";
import path from "node:path";
import { transformSync } from "esbuild";
import { bloc, egal, vrai } from "./verifications.mjs";

const SOURCES = path.resolve(import.meta.dirname, "../../src");
/* des textes pour la classe ou les familles, pas pour l'interface : titres de livres, phrases à lire, énoncés, livret */
const CONTENUS =
  /banque-[a-z-]+\.js$|culture-ephemeride\.js$|programme[a-z-]*\.js$|progression-problemes\.js$|propositions-themes[a-z-]*\.js$/;
/* ce qui n'est pas écrit tel quel dans le programme : le nom, et où il se trouve */
const AILLEURS = new Map([
  ["Enregistrer au format PDF", "la fenêtre d'impression du navigateur"],
  ["Autoriser à chaque visite", "la question du navigateur sur le dossier"],
  ["Masquer le bilan", "le bouton du jour préparé, qui alterne « Afficher » et « Masquer »"],
  ["Freeze", "la télécommande du vidéoprojecteur"],
  ["Semaine type", "une feuille du classeur Excel"],
  ["Lundi 2 novembre", "un titre à écrire dans le cahier journal Word"],
  ["Livret (LSU)", "la fenêtre retirée, que ce message annonce"],
  ["Glacis est peut-être ouvert sur …", "un message composé avec le nom de l'autre poste"],
]);

/** Un texte sans ses détails de typographie : espaces insécables, apostrophes. @param {string} texte */
const simple = texte => texte.replace(/’/g, "'").replace(/\s+/g, " ");
/** Le programme, fichier par fichier : sans commentaires, les phrases coupées en deux recollées (esbuild).
 *  @returns {{nom: string, texte: string}[]} */
function programme() {
  const fichiers = fs.readdirSync(SOURCES, { recursive: true, encoding: "utf8" }).filter(nom => nom.endsWith(".js"));
  return fichiers.map(nom => {
    const code = fs.readFileSync(path.join(SOURCES, nom), "utf8");
    const { code: serre } = transformSync(code, { charset: "utf8", minifyWhitespace: true, minifySyntax: true });
    return { nom, texte: simple(serre.replace(/\\\n/g, "")) }; // « \ » en fin de ligne : la phrase continue
  });
}
const PROGRAMME = programme();

bloc("chaque commande nommée entre guillemets existe à l'écran", () => {
  const horsGuillemets = PROGRAMME.map(({ texte }) => texte.replace(/« [^»]{1,90} »/g, " ")).join("\n");
  const introuvables = new Set();
  let nommes = 0;
  for (const { nom, texte } of PROGRAMME.filter(({ nom }) => !CONTENUS.test(nom)))
    for (const [, commande] of texte.matchAll(/« ([A-ZÀ-Ý][^»$<]{2,80}?) »/g)) {
      nommes++;
      if (!AILLEURS.has(commande) && !commande.startsWith("Glacis/") && !horsGuillemets.includes(commande))
        introuvables.add(`${nom} : « ${commande} »`);
    }
  vrai(nommes > 300, `les noms entre guillemets se lisent bien (${nommes})`);
  egal([...introuvables], []);
});

bloc("« Réglages › … » mène à une rubrique du sommaire", () => {
  const { texte } = PROGRAMME.find(({ nom }) => nom === path.join("accompagnement", "reglages.js"));
  // « Mises à jour, à propos » : on la nomme par son début
  const rubriques = [...texte.matchAll(/\{id:"\w+",nom:"([^",]+)[^"]*",icone:/g)].map(([, nom]) => nom);
  vrai(rubriques.includes("La classe") && rubriques.length >= 9, `les rubriques des Réglages : ${rubriques}`);
  const perdus = PROGRAMME.flatMap(({ nom, texte }) =>
    [...texte.matchAll(/Réglages › ([^<>"`.;:,)($›»]+)/g)]
      .map(([, chemin]) => chemin.trim())
      .filter(chemin => !rubriques.some(rubrique => chemin.startsWith(rubrique) || rubrique.startsWith(chemin)))
      .map(chemin => `${nom} : Réglages › ${chemin}`)
  );
  egal(perdus, []);
});
