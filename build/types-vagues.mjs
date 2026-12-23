/* Le cliquet « type-vague » (build/typage.mjs, contrôle 6) : combien de fois un fichier de src/ écrit un type qui veut
   dire « n'importe quoi » : « * », « any », « ? » seul, « Function » ou « Object » sans précision. Sur une telle valeur,
   TypeScript ne vérifie plus rien. « unknown » et « object » ne comptent pas : il faut vérifier la valeur avant de la lire.
   Plafonds par fichier dans build/typage-vague.txt ; ils ne font que baisser. Lequel prendre à la place :
   docs/REGLES_DU_CODE.md § 7, « Dire les types ». */
import fs from "node:fs";
import path from "node:path";
import typescript from "typescript";
import { RACINE, fichiersDe } from "./fichiers-du-depot.mjs";
import { abaisserPlafonds, afficherResume, depassements, lirePlafonds } from "./cliquet-liste.mjs";

const { SyntaxKind: SORTE } = typescript;
const MESURES = ["type-vague"];
const TOUJOURS_VAGUES = new Set([SORTE.JSDocAllType, SORTE.JSDocUnknownType, SORTE.AnyKeyword]);
const ENTETE =
  "# Types « n'importe quoi » (*, any, Function, Object) par fichier de src/ (build/types-vagues.mjs) : « fichier mesure\n" +
  "# nombre », des nombres qui ne font que BAISSER (« node build/typage.mjs --abaisser-vagues ») ; en monter un, ou en\n" +
  "# donner un à un fichier qui n'en a pas (« --semer »), demande l'accord du responsable du projet.\n";

/** Vrai pour un type qui veut dire « n'importe quoi ». */
function estVague(noeud) {
  if (TOUJOURS_VAGUES.has(noeud.kind)) return true;
  const nom = typescript.isTypeReferenceNode(noeud) && !noeud.typeArguments && noeud.typeName.escapedText;
  return nom === "Function" || nom === "Object";
}

/** Les types vagues d'un fichier : { "type-vague": [{ nom : la ligne où il est écrit, ligne : son numéro }] }. */
function typesVaguesDe(chemin) {
  const texte = fs.readFileSync(chemin, "utf8");
  const source = typescript.createSourceFile(chemin, texte, typescript.ScriptTarget.Latest, true);
  const lignes = texte.split("\n");
  const trouves = [];
  const vus = new Set(); // un même commentaire JSDoc est attaché à plusieurs nœuds
  const visiter = noeud => {
    if (vus.has(noeud)) return;
    vus.add(noeud);
    if (estVague(noeud)) {
      const { line } = source.getLineAndCharacterOfPosition(noeud.getStart(source));
      trouves.push({ nom: lignes[line].trim().slice(0, 140), ligne: line + 1 });
    }
    for (const commentaire of noeud.jsDoc ?? []) visiter(commentaire);
    typescript.forEachChild(noeud, visiter);
  };
  visiter(source);
  return { "type-vague": trouves };
}

/** Le cliquet du dépôt : ses écarts, son résumé par dossier ou ligne par ligne, l'abaissement de ses plafonds. */
function cliquetDesTypesVagues() {
  const liste = path.join(RACINE, "build", "typage-vague.txt");
  const fichiers = fichiersDe(RACINE, "src", nom => /\.(js|ts)$/.test(nom));
  const mesures = new Map(fichiers.map(fichier => [fichier, typesVaguesDe(path.join(RACINE, fichier))]));
  return {
    ecarts: () =>
      depassements(mesures, MESURES, lirePlafonds(liste)).trop.map(
        phrase => `${phrase} : dire le vrai type (docs/REGLES_DU_CODE.md § 7 ; node build/typage.mjs --vagues DOSSIER)`
      ),
    abaisser: semer => abaisserPlafonds(liste, ENTETE, mesures, MESURES, () => semer),
    // sans dossier : le total de chaque dossier ; avec : chaque ligne en cause de ses fichiers
    afficher(dossier) {
      if (!dossier) return afficherResume(mesures, MESURES, fichier => path.posix.dirname(fichier), 12);
      for (const [fichier, { "type-vague": trouves }] of mesures)
        if (fichier.startsWith(dossier))
          for (const { nom, ligne } of trouves) console.log(`${fichier}:${ligne} ${nom}`);
    },
  };
}

export { cliquetDesTypesVagues };
