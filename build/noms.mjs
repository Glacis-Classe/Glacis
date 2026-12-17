/* Noms et commentaires : des cliquets pour qu'un débutant puisse lire le code (règles dans docs/REGLES_DU_CODE.md §§ 3 et 4).

       node build/noms.mjs               affiche le résumé (total et dossiers les plus touchés)
       node build/noms.mjs --verifier    échoue (code 1) si un fichier dépasse son plafond
       node build/noms.mjs --abaisser    réécrit build/noms-autorises.txt avec les nombres d'aujourd'hui (jamais plus haut)
       node build/noms.mjs --module outils/chronometre.js   détaille un fichier (noms et lignes)
       node build/noms.mjs --noms-html 30   les 30 noms de classe, d'identifiant et d'attribut data- les plus employés
       node build/noms.mjs --abaisser --semer MESURE|DOSSIER…   donne un premier plafond à une mesure ou à des
                                         fichiers nouvellement mesurés (seulement avec l'accord du responsable du projet)

   Fichiers lus par un véritable analyseur de JavaScript : les modules .js de src/, le script des applis intégrées
   (dist/applis/<id>/index.html, construit depuis l'atelier par build/construire.py), les scripts .js et .mjs de build/
   et de tests/. Mesures :
   - nom-court : un nom déclaré (variable, paramètre, fonction, classe, prise dans une déstructuration) d'une ou deux
     lettres. Restent libres, parce que tout programmeur les lit sans hésiter : les compteurs i, j, k ; les coordonnées
     x, y, dx, dy, x1, y1, x2, y2, w, h ; l'erreur ou l'évènement e ; le nombre n ; id ; le « rien » _.
   - lettre-fourre-tout : une de ces lettres libres prise pour autre chose que son sens, comme paramètre d'un rappel
     de liste (« eleves.filter(x => x.absent) ») : x n'est pas une abscisse, mais un élève. « eleve => » le dit. Une
     paire de coordonnées déstructurée (« points.map(([x, y]) => … ») n'est pas comptée.
   - propriete-courte : une propriété d'une ou deux lettres qu'on crée (« { c: 3 } », « this.p = … », méthode « m() »).
     Restent permises les lettres libres, les codes en capitales (CP, A4, PA) et les petits mots (ok, de, en…).
   - abreviation : un nom déclaré qui commence par une abréviation de build/abreviations.txt (« txt », « nbEleves »,
     « btnOk ») : le message donne le mot entier à écrire à la place.
   - fonction-muette : une fonction qui a un nom à elle, de 5 lignes ou plus, sans commentaire juste avant elle (ou
     juste avant la variable ou la propriété qui la reçoit). Un rappel passé à une autre fonction ou posé sur un élément
     de la page (« bouton.onclick = () => … ») fait partie de celle qui le contient : rien n'est demandé.
   - fonction-sans-etapes : une fonction de 40 lignes ou plus sans aucun commentaire dans son corps : ses grandes étapes
     doivent se lire (un « pourquoi » ou un titre d'étape suffit : « lire les réglages », « dessiner la grille »).
     Une fonction si longue se coupe d'abord en fonctions nommées ; sinon, on écrit ses étapes.
   - commentaire-date : un commentaire qui raconte l'histoire (le numéro d'un lot ou d'un essai) au lieu de dire ce qui
     est vrai aujourd'hui. Une date reste permise : elle peut citer une source (un arrêté), donner un exemple ou dater
     une décision. L'histoire va dans les messages de commit, pas dans le code.
     Mesurée aussi dans les feuilles de style de src/.

   - nom-html-court : une classe CSS de 4 caractères ou moins, un identifiant de 5 ou moins, un attribut « data- » dont le
     nom a 2 caractères ou moins, posé dans le HTML des gabarits, les styles (.css) ou le JavaScript de src/ et des applis
     intégrées (« mtG », « mtRe », « data-c »). Un nom compte une fois par fichier. Les noms courants et compris de
     build/noms-html-admis.txt ne comptent pas. Détail de ce qui est lu : build/noms-html.mjs.
   - lot-en-lettre : un commentaire qui cite un lot par une lettre capitale (la lettre après « lot »), comme « commentaire-date »
     le fait pour un numéro. Permis : un commentaire qui écrit aussi une date (« audit du 11 novembre 2026, lot A » :
     une source). Mesure à part, pour qu'aucun plafond de « commentaire-date » ne monte.
   - propriete-abregee : une propriété de 3 lettres ou plus qu'on crée et qui commence par une abréviation de
     build/abreviations.txt (« this.sel = … », « { niveau: 1, fenX: 2 } » pour « fenX »). Les propriétés décrivent les
     données : « this.selection » se lit sans ouvrir un autre module. Celles d'une ou deux lettres sont déjà comptées
     par « propriete-courte ».
   - ligne-longue, condition-imbriquee, fonction-ramifiee : la densité (lignes de plus de 200 caractères, « ? : » dans
     un « ? : », fonctions de 15 embranchements ou plus) ; détail et raisons dans build/densite.mjs.
   - texte-non-echappe : un champ de texte (titre, nom, libellé…) posé tel quel dans un gabarit HTML, sans esc() ;
     seulement dans les modules de src/. Détail et raisons dans build/echappement.mjs.

   Les nombres permis sont dans build/noms-autorises.txt (« fichier mesure nombre ») : ils ne peuvent que DIMINUER ; un
   fichier absent de la liste n'a droit à rien. Lancé par « npm run verifier:code ». N'augmenter un nombre, ou semer une
   mesure, qu'exceptionnellement, en expliquant pourquoi dans le message du commit. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import estraverse from "estraverse";
import { lireNomsAdmis, nomsDuNoeud, nomsDeLaFeuille, nomsDeLaPage, blocsDeStyle } from "./noms-html.mjs";
import { estModuleDeDonnees, noterLignesLongues, suiviDeDensite } from "./densite.mjs";
import { noterTextesNonEchappes } from "./echappement.mjs";

const ARGUMENTS = process.argv.slice(2);
// « --racine DOSSIER » : un autre dépôt (les tests rapides en fabriquent un minuscule pour essayer le contrôle)
const RACINE = ARGUMENTS.includes("--racine")
  ? path.resolve(ARGUMENTS[ARGUMENTS.indexOf("--racine") + 1])
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(RACINE, "src");
const LISTE = path.join(RACINE, "build", "noms-autorises.txt");
const LISTE_ABREVIATIONS = path.join(RACINE, "build", "abreviations.txt");
const LIBRES = new Set(["i", "j", "k", "x", "y", "dx", "dy", "x1", "y1", "x2", "y2", "w", "h", "e", "n", "id", "_"]);
// lettres libres qui, en paramètre d'un rappel de liste, désignent presque toujours un élément quelconque
const LETTRES_FOURRE_TOUT = new Set(["x", "y", "k", "e", "n", "w", "h"]);
// lettres qui, prises ensemble dans une déstructuration, sont des coordonnées ou des dimensions
const COORDONNEES = new Set(["x", "y", "w", "h"]);
// méthodes qui appellent un rappel pour chaque élément d'une liste
const METHODES_DE_LISTE = new Set([
  "map",
  "filter",
  "find",
  "findIndex",
  "findLast",
  "findLastIndex",
  "some",
  "every",
  "forEach",
  "flatMap",
  "reduce",
  "reduceRight",
  "sort",
  "toSorted",
]);
// propriétés courtes qui sont de vrais mots, ou des formats de papier
const PROPRIETES_PERMISES = new Set([
  "ok",
  "on",
  "de",
  "du",
  "au",
  "en",
  "et",
  "ou",
  "si",
  "le",
  "la",
  "un",
  "a3",
  "a4",
  "a5",
]);
const MOIS =
  "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre";
const HISTOIRE = /\blots?\s+[A-Z]?\d+\b|\bessais?\s+(?:\d+\.)*\d+\b|\bbeta\.\d+/i;
// un lot en lettre capitale (« un lot a été » n'en est pas un)
const LOT_EN_LETTRE = /\b[Ll]ots?\s+[A-Z]\b(?!['’])/;
// une date écrite en toutes lettres (« 11 novembre 2026 », « novembre 2026 ») : le lot est alors cité avec sa source
const DATE_ECRITE = new RegExp(`\\b\\d{1,2}(?:er)?\\s+(?:${MOIS})\\b|\\b(?:${MOIS})\\s+20\\d\\d\\b`, "i");
const LIGNES_SANS_COMMENTAIRE = 5;
const LIGNES_SANS_ETAPES = 40;
const MESURES = [
  "nom-court",
  "lettre-fourre-tout",
  "propriete-courte",
  "abreviation",
  "fonction-muette",
  "fonction-sans-etapes",
  "commentaire-date",
  "lot-en-lettre",
  "nom-html-court",
  "propriete-abregee",
  "ligne-longue",
  "condition-imbriquee",
  "fonction-ramifiee",
  "texte-non-echappe",
];
// ce qu'il faut faire quand une mesure dépasse son plafond (message de « --verifier »)
const CONSEILS = {
  "nom-court": "un nom qui dit ce que la variable contient (« eleve » plutôt que « x »)",
  "lettre-fourre-tout": "dans un rappel de liste, le nom de l'élément (« eleves.map(eleve => …) »)",
  "propriete-courte": "une propriété au nom entier (« { couleur: … } » plutôt que « { c: … } »)",
  abreviation: "le mot entier donné entre parenthèses (« texte » plutôt que « txt »)",
  "fonction-muette": "une ligne de commentaire au-dessus de la fonction : ce qu'elle fait",
  "fonction-sans-etapes": "les grandes étapes de la fonction en commentaires, ou la couper en fonctions nommées",
  "commentaire-date": "un commentaire qui dit ce qui est vrai aujourd'hui (l'histoire va dans le journal)",
  "lot-en-lettre": "un commentaire qui dit ce qui est vrai aujourd'hui (l'histoire va dans le journal)",
  "nom-html-court": "une classe, un identifiant ou un attribut data- qui se lit sans ouvrir la feuille de style",
  "propriete-abregee": "le mot entier, comme pour une variable (« this.selection » plutôt que « this.sel »)",
  "ligne-longue": "couper le gabarit en petites fonctions nommées, une par morceau de la page",
  "condition-imbriquee": "un « if », ou une table de correspondance, à la place des « ? : » emboîtés",
  "fonction-ramifiee": "couper la fonction : chaque petite fonction nommée répond à une seule question",
  "texte-non-echappe": "esc(…) autour du texte (« ${esc(creneau.titre)} »)",
};

/** Les modules .js de src/, en chemins relatifs à src/ (« outils/chronometre.js »), triés. */
function modules() {
  return fichiersDe(SRC, nom => nom.endsWith(".js"))
    .map(chemin => path.relative(SRC, chemin).split(path.sep).join("/"))
    .sort();
}

/** Tous les fichiers mesurés, avec leur clé dans la liste des plafonds : relative à src/ pour ce qui est dans src/
    (modules, feuilles de style), relative à la racine pour les applis intégrées construites, build/ et tests/. */
function fichiersMesures() {
  const dansSrc = fichiersDe(SRC, nom => /\.(js|css)$/.test(nom)).map(chemin => path.relative(SRC, chemin));
  const applis = pagesDesApplis().map(chemin => path.relative(RACINE, chemin));
  const scripts = ["build", "tests"].flatMap(dossier =>
    fichiersDe(path.join(RACINE, dossier), nom => /\.m?js$/.test(nom), "sorties").map(chemin =>
      path.relative(RACINE, chemin)
    )
  );
  return [...dansSrc, ...applis, ...scripts].map(cle => cle.split(path.sep).join("/")).sort();
}

/** Les fichiers d'un dossier et de ses sous-dossiers qui passent le filtre, sauf un sous-dossier à sauter. */
function fichiersDe(dossier, garder, sousDossierSaute = null) {
  const trouves = [];
  if (!fs.existsSync(dossier)) return trouves;
  // descend dans chaque sous-dossier et garde les fichiers qui passent le filtre
  const parcourir = courant => {
    for (const entree of fs.readdirSync(courant, { withFileTypes: true })) {
      const chemin = path.join(courant, entree.name);
      const relatif = path.relative(dossier, chemin).split(path.sep).join("/");
      if (sousDossierSaute && relatif.startsWith(sousDossierSaute)) continue;
      if (entree.isDirectory()) parcourir(chemin);
      else if (garder(entree.name)) trouves.push(chemin);
    }
  };
  parcourir(dossier);
  return trouves;
}

/** Le chemin sur le disque d'une clé de la liste (« outils/minuteur.js », « build/noms.mjs » ou
    « dist/applis/echecs/index.html »). */
function cheminDe(cle) {
  return /^(build|tests|dist)\//.test(cle) ? path.join(RACINE, cle) : path.join(SRC, cle);
}

/** Les pages construites des applis intégrées (dist/applis/<id>/index.html). Elles ne sont pas dans Git : sans elles,
    leurs plafonds ne seraient plus tenus, alors on refuse de mesurer tant que la page de Glacis n'est pas construite. */
function pagesDesApplis() {
  const construites = path.join(RACINE, "dist", "applis");
  const atelier = path.join(RACINE, "atelier-applis", "_sources");
  if (!fs.existsSync(atelier)) return [];
  if (!fs.existsSync(construites)) {
    console.error("Noms et commentaires : les applis intégrées ne sont pas construites : python3 build/construire.py");
    process.exit(1);
  }
  return fichiersDe(construites, nom => nom === "index.html");
}

/** Les abréviations refusées : Map « abréviation » → « mot entier à écrire ». */
function lireAbreviations() {
  const abreviations = new Map();
  if (!fs.existsSync(LISTE_ABREVIATIONS)) return abreviations;
  for (const ligne of fs.readFileSync(LISTE_ABREVIATIONS, "utf8").split("\n")) {
    if (!ligne.trim() || ligne.startsWith("#")) continue;
    const [abreviation, ...motEntier] = ligne.trim().split(/\s+/);
    abreviations.set(abreviation, motEntier.join(" "));
  }
  return abreviations;
}
const ABREVIATIONS = lireAbreviations();
const NOMS_ADMIS = lireNomsAdmis(RACINE);

/** L'abréviation par laquelle commence un nom (« txtAide » → « txt », « nbEleves » → « nb », « cols » → « col »),
    ou null. Seul le premier morceau du nom compte : « colonne » ou « valeur » ne sont pas des abréviations. */
function abreviationDe(nom) {
  const premierMorceau = (nom.match(/^[a-z]+/) || [""])[0];
  if (ABREVIATIONS.has(premierMorceau)) return premierMorceau;
  const sansPluriel = premierMorceau.replace(/s$/, "");
  return premierMorceau.length > 2 && ABREVIATIONS.has(sansPluriel) ? sansPluriel : null;
}

/** Les noms déclarés par un motif (« a », « { a, b: c } », « [a, ...b] », « a = 1 »). */
function nomsDuMotif(motif, sortie) {
  if (!motif) return;
  if (motif.type === "Identifier") sortie.push(motif);
  else if (motif.type === "ObjectPattern")
    for (const propriete of motif.properties)
      nomsDuMotif(propriete.type === "RestElement" ? propriete.argument : propriete.value, sortie);
  else if (motif.type === "ArrayPattern") for (const element of motif.elements) nomsDuMotif(element, sortie);
  else if (motif.type === "RestElement") nomsDuMotif(motif.argument, sortie);
  else if (motif.type === "AssignmentPattern") nomsDuMotif(motif.left, sortie);
}

/** La ligne au-dessus de laquelle s'écrit le commentaire d'une fonction : celle de la fonction, ou de ce qui la « porte »
    (la propriété, la méthode, l'affectation, la variable qui la reçoit ; la ligne « const » si c'est la première variable
    de la déclaration ; la ligne « export » le cas échéant). */
function debutPorteur(noeud, parents) {
  let debut = noeud.loc.start.line;
  let dessous = noeud;
  for (let i = parents.length - 1; i >= 0; i--) {
    const parent = parents[i];
    if (["VariableDeclarator", "Property", "MethodDefinition", "PropertyDefinition"].includes(parent.type))
      debut = parent.loc.start.line;
    else if (parent.type === "VariableDeclaration") {
      if (parent.declarations[0] !== dessous) break; // une variable suivante de la même déclaration : son commentaire est à elle
      debut = parent.loc.start.line;
    } else if (parent.type === "ExportNamedDeclaration" || parent.type === "ExportDefaultDeclaration")
      debut = parent.loc.start.line;
    else if (parent.type === "AssignmentExpression" || parent.type === "ExpressionStatement")
      debut = parent.loc.start.line;
    else break;
    dessous = parent;
  }
  return debut;
}

/** Vrai pour une fonction passée en rappel à une méthode de liste (« liste.map(fonction) »). */
function estRappelDeListe(noeud, parents) {
  const parent = parents[parents.length - 1];
  return (
    parent?.type === "CallExpression" &&
    parent.arguments.includes(noeud) &&
    parent.callee.type === "MemberExpression" &&
    METHODES_DE_LISTE.has(parent.callee.property?.name)
  );
}

/** Vrai pour un nom de propriété trop court pour dire ce qu'il contient. */
function proprieteTropCourte(nom) {
  return (
    typeof nom === "string" &&
    nom.length <= 2 &&
    !LIBRES.has(nom) &&
    !PROPRIETES_PERMISES.has(nom) &&
    !/^[A-Z0-9]+$/.test(nom)
  );
}

/** Les propriétés qu'un nœud crée : clés d'un objet écrit (« { c: 3 } »), « this.p = … », méthodes et champs d'une
    classe. Les clés d'une déstructuration (« const { c } = objet ») lisent des propriétés qui existent déjà : non. */
function proprietesCreees(noeud) {
  if (noeud.type === "ObjectExpression")
    return noeud.properties
      .filter(propriete => propriete.type === "Property" && !propriete.computed && !propriete.shorthand)
      .map(propriete => propriete.key);
  if (
    noeud.type === "AssignmentExpression" &&
    noeud.left.type === "MemberExpression" &&
    noeud.left.object.type === "ThisExpression" &&
    !noeud.left.computed
  )
    return [noeud.left.property];
  if ((noeud.type === "MethodDefinition" || noeud.type === "PropertyDefinition") && !noeud.computed) return [noeud.key];
  return [];
}

/** Les mesures vides d'un fichier : un objet { mesure: [] } pour chaque mesure. */
function mesuresVides() {
  return Object.fromEntries(MESURES.map(mesure => [mesure, []]));
}

/** Ce qui, dans le texte d'un commentaire, raconte l'histoire (numéro d'un lot ou d'un essai), ou null. */
function histoireDe(texte) {
  return texte.match(HISTOIRE)?.[0] ?? null;
}

/** Un lot en lettre dans le texte d'un commentaire, ou null. Accompagné d'une date écrite, c'est une source datée :
    permis, comme toute date. */
function lotEnLettreDe(texte) {
  const lettre = texte.match(LOT_EN_LETTRE);
  return lettre && !DATE_ECRITE.test(texte) ? lettre[0] : null;
}

/** Un commentaire qui raconte l'histoire (mesure « commentaire-date ») ou cite un lot en lettre (« lot-en-lettre »). */
function noterCommentaire(texte, ligne, resultat) {
  const histoire = histoireDe(texte);
  if (histoire) resultat["commentaire-date"].push({ nom: histoire, ligne });
  const lettre = lotEnLettreDe(texte);
  if (lettre) resultat["lot-en-lettre"].push({ nom: lettre, ligne });
}

/** Les commentaires d'un script qui racontent l'histoire. */
function noterHistoire(commentaires, resultat) {
  for (const commentaire of commentaires) {
    noterCommentaire(commentaire.value, commentaire.loc.start.line, resultat);
  }
}

/** Analyse un morceau de JavaScript et ajoute ses mesures au résultat. « decalage » : nombre de lignes avant lui dans le
    fichier (le script d'une page HTML), pour que les numéros de ligne soient ceux du fichier. */
function mesurerScript(texte, resultat, { module, decalage = 0, nomsHtml = false }) {
  const commentaires = [];
  const arbre = acorn.parse("\n".repeat(decalage) + texte, {
    ecmaVersion: "latest",
    sourceType: module ? "module" : "script",
    allowHashBang: true,
    locations: true,
    onComment: commentaires,
  });
  noterHistoire(commentaires, resultat);
  if (!estModuleDeDonnees(commentaires)) noterLignesLongues(texte, resultat, decalage);
  const finsDeCommentaire = new Set(commentaires.map(commentaire => commentaire.loc.end.line));
  const parents = [];
  const densite = suiviDeDensite(resultat);
  estraverse.traverse(arbre, {
    fallback: "iteration",
    // à chaque nœud : les mesures du JavaScript, la densité, puis (dans src/) le HTML : noms posés, textes non échappés
    enter(noeud) {
      mesurerNoeud(noeud, parents, finsDeCommentaire, resultat);
      densite.entrer(noeud, () => ({ nom: nomDeFonction(noeud, parents), ligne: debutPorteur(noeud, parents) }));
      if (nomsHtml) nomsDuNoeud(noeud, resultat, NOMS_ADMIS);
      if (nomsHtml && module) noterTextesNonEchappes(noeud, resultat);
      parents.push(noeud);
    },
    leave(noeud) {
      densite.sortir(noeud);
      parents.pop();
    },
  });
}

/** Les lettres libres prises pour un élément quelconque, parmi les paramètres d'un rappel de liste. Une paire
    déstructurée de coordonnées (« points.map(([x, y]) => … ») garde son sens : x, y, w et h n'y sont pas comptés. */
function noterFourreTout(parametres, resultat) {
  for (const parametre of parametres) {
    const noms = [];
    nomsDuMotif(parametre, noms);
    const destructure = parametre.type !== "Identifier";
    for (const nom of noms)
      if (LETTRES_FOURRE_TOUT.has(nom.name) && !(destructure && COORDONNEES.has(nom.name)))
        resultat["lettre-fourre-tout"].push({ nom: nom.name, ligne: nom.loc.start.line });
  }
}

/** Vrai si un commentaire se termine à l'intérieur du corps de la fonction (entre sa première et sa dernière ligne),
    ou si ce corps n'a qu'une instruction (une fonction qui rend une liste de données n'a pas d'étapes à nommer). */
function commenteDedans(noeud, finsDeCommentaire) {
  if (noeud.body.type !== "BlockStatement" || noeud.body.body.length <= 1) return true;
  for (let ligne = noeud.loc.start.line + 1; ligne < noeud.loc.end.line; ligne++)
    if (finsDeCommentaire.has(ligne)) return true;
  return false;
}

/** Les mesures d'un seul nœud de l'arbre : noms qu'il déclare, propriétés qu'il crée, fonction sans commentaire. */
function mesurerNoeud(noeud, parents, finsDeCommentaire, resultat) {
  const declares = [];
  if (noeud.type === "VariableDeclarator") nomsDuMotif(noeud.id, declares);
  if (/Function/.test(noeud.type)) {
    if (noeud.id) declares.push(noeud.id);
    for (const parametre of noeud.params) nomsDuMotif(parametre, declares);
    mesurerFonction(noeud, parents, finsDeCommentaire, resultat);
  }
  if (noeud.type === "ClassDeclaration" && noeud.id) declares.push(noeud.id);
  if (noeud.type === "CatchClause") nomsDuMotif(noeud.param, declares);
  for (const declare of declares) noterNomDeclare(declare, resultat);
  for (const cle of proprietesCreees(noeud)) noterPropriete(cle, resultat);
}

/** Les mesures propres à une fonction : lettres fourre-tout d'un rappel de liste, commentaire au-dessus d'elle (5 lignes
    ou plus), étapes dans son corps (40 lignes ou plus). */
function mesurerFonction(noeud, parents, finsDeCommentaire, resultat) {
  if (estRappelDeListe(noeud, parents)) noterFourreTout(noeud.params, resultat);
  const lignes = noeud.loc.end.line - noeud.loc.start.line + 1;
  const debut = debutPorteur(noeud, parents);
  const commente = finsDeCommentaire.has(debut - 1) || finsDeCommentaire.has(debut);
  if (lignes >= LIGNES_SANS_COMMENTAIRE && !commente && porteNom(noeud, parents))
    resultat["fonction-muette"].push({ nom: nomDeFonction(noeud, parents), ligne: debut });
  if (lignes >= LIGNES_SANS_ETAPES && !commenteDedans(noeud, finsDeCommentaire))
    resultat["fonction-sans-etapes"].push({ nom: nomDeFonction(noeud, parents), ligne: debut });
}

/** Un nom déclaré (variable, paramètre, fonction, classe) : trop court, ou qui commence par une abréviation. */
function noterNomDeclare(declare, resultat) {
  const position = { nom: declare.name, ligne: declare.loc.start.line, colonne: declare.loc.start.column };
  if (declare.name.length <= 2 && !LIBRES.has(declare.name)) resultat["nom-court"].push(position);
  const abreviation = abreviationDe(declare.name);
  if (abreviation)
    resultat.abreviation.push({
      ...position,
      nom: `${declare.name} (${abreviation} → ${ABREVIATIONS.get(abreviation)})`,
    });
}

/** Une propriété créée (sa clé) : d'une ou deux lettres, ou plus longue mais abrégée. */
function noterPropriete(cle, resultat) {
  if (typeof cle.name !== "string") return;
  if (proprieteTropCourte(cle.name)) resultat["propriete-courte"].push({ nom: cle.name, ligne: cle.loc.start.line });
  const abreviation = cle.name.length > 2 ? abreviationDe(cle.name) : null;
  if (abreviation)
    resultat["propriete-abregee"].push({
      nom: `${cle.name} (${abreviation} → ${ABREVIATIONS.get(abreviation)})`,
      ligne: cle.loc.start.line,
    });
}

/** Les commentaires d'une feuille de style qui racontent l'histoire, et ses noms courts (sélecteurs). */
function mesurerFeuille(texte, resultat, decalage = 0, avecNoms = true) {
  for (const trouve of texte.matchAll(/\/\*[\s\S]*?\*\//g)) {
    noterCommentaire(trouve[0], texte.slice(0, trouve.index).split("\n").length + decalage, resultat);
  }
  if (avecNoms) nomsDeLaFeuille(texte, 1 + decalage, resultat, NOMS_ADMIS);
}

/** Une appli intégrée (index.html) : son HTML, ses <style> et ses <script> sans « src », lus à leur place dans la page. */
function mesurerPage(texte, resultat) {
  nomsDeLaPage(texte, resultat, NOMS_ADMIS);
  for (const bloc of blocsDeStyle(texte)) mesurerFeuille(bloc.texte, resultat, bloc.ligne - 1);
  for (const trouve of texte.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    const debut = trouve.index + trouve[0].indexOf(">") + 1;
    const decalage = texte.slice(0, debut).split("\n").length - 1;
    mesurerScript(texte.slice(debut, debut + trouve[1].length), resultat, { module: false, decalage, nomsHtml: true });
  }
}

/** Mesure un fichier (clé de la liste) : { mesure: [{ nom, ligne }] } pour chaque mesure. Les noms du HTML et des styles
    ne se mesurent que dans src/ : les scripts de build/ et de tests/ ne posent pas de page. */
function mesurer(cle) {
  const texte = fs.readFileSync(cheminDe(cle), "utf8");
  const resultat = mesuresVides();
  const dansSrc = !/^(build|tests)\//.test(cle);
  if (cle.endsWith(".css")) mesurerFeuille(texte, resultat);
  else if (cle.endsWith(".html")) mesurerPage(texte, resultat);
  else mesurerScript(texte, resultat, { module: true, nomsHtml: dansSrc });
  return resultat;
}

/** Vrai pour une fonction qui a un nom à elle (déclarée, méthode, propriété, variable, export) ; faux pour un rappel
    passé à une autre fonction (« liste.forEach(x => …) »), qui fait partie de la fonction qui le contient. */
function porteNom(noeud, parents) {
  if (noeud.type === "FunctionDeclaration") return true;
  const parent = parents[parents.length - 1];
  // « bouton.onclick = () => … » : un rappel lui aussi (ce que fait le clic se lit dans la fonction qui pose le bouton)
  if (parent?.type === "AssignmentExpression" && /^on[a-z]/.test(parent.left.property?.name || "")) return false;
  return [
    "VariableDeclarator",
    "Property",
    "MethodDefinition",
    "PropertyDefinition",
    "AssignmentExpression",
    "ExportDefaultDeclaration",
  ].includes(parent?.type);
}

/** Un nom lisible pour une fonction (son nom, celui de sa propriété ou de sa variable, sinon « anonyme »). */
function nomDeFonction(noeud, parents) {
  if (noeud.id) return noeud.id.name;
  const parent = parents[parents.length - 1];
  return parent?.key?.name || parent?.id?.name || parent?.left?.property?.name || "(anonyme)";
}

/** La liste des plafonds : Map « fichier mesure » → nombre. */
function lirePlafonds() {
  const plafonds = new Map();
  if (!fs.existsSync(LISTE)) return plafonds;
  for (const ligne of fs.readFileSync(LISTE, "utf8").split("\n")) {
    if (!ligne.trim() || ligne.startsWith("#")) continue;
    const [fichier, mesure, nombre] = ligne.trim().split(/\s+/);
    plafonds.set(`${fichier} ${mesure}`, Number(nombre));
  }
  return plafonds;
}

const ENTETE = `# Cliquets des noms et des commentaires (voir build/noms.mjs) : « fichier mesure nombre ». Ces nombres ne peuvent que DIMINUER.
# nom-court : noms d'une ou deux lettres (sauf i, j, k, x, y, dx, dy, x1, y1, x2, y2, w, h, e, n, id, _) ;
# lettre-fourre-tout : x, y, k, e, n, w ou h en paramètre d'un rappel de liste (« eleves.map(x => …) ») ;
# propriete-courte : propriété créée d'une ou deux lettres (« { c: 3 } », « this.p = … ») ;
# abreviation : nom qui commence par une abréviation de build/abreviations.txt ;
# fonction-muette : fonctions de 5 lignes ou plus sans commentaire juste avant ;
# commentaire-date : commentaire qui raconte l'histoire (numéro d'un lot ou d'un essai) ;
# lot-en-lettre : commentaire qui cite un lot par une lettre capitale, sans date écrite à côté ;
# nom-html-court : classe CSS (4 caractères ou moins), identifiant (5 ou moins) ou attribut data- (2 ou moins) posé dans
# le HTML, les styles ou le JavaScript de src/, sauf les noms de build/noms-html-admis.txt ;
# propriete-abregee : propriété créée de 3 lettres ou plus qui commence par une abréviation (« this.sel = … ») ;
# ligne-longue : ligne de plus de 200 caractères (sauf modules de données) ; condition-imbriquee : « ? : » dans un
# « ? : » ; fonction-ramifiee : fonction de 15 embranchements ou plus (build/densite.mjs) ;
# texte-non-echappe : champ de texte posé dans un gabarit HTML sans esc() (build/echappement.mjs).
# Après un nettoyage : « node build/noms.mjs --abaisser ». Un fichier absent n'a droit à rien.
# N'augmenter un nombre qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
`;

/** Vrai si le couple (fichier, mesure) reçoit un premier plafond : demandé par « --semer » (une mesure ou un début de
    chemin), ou toute première écriture de la liste. */
function aSemer(fichier, mesure, semis, premiere) {
  return premiere || semis.some(graine => graine === mesure || fichier.startsWith(graine));
}

/** Le plafond d'un couple (fichier, mesure) qui n'en a pas encore : le nombre d'aujourd'hui s'il est semé, sinon 0. */
function premierPlafond(fichier, mesure, actuel, semis, premiere) {
  return aSemer(fichier, mesure, semis, premiere) ? actuel : 0;
}

/** Réécrit la liste : chaque nombre devient le plus petit entre le permis et l'actuel. Un couple absent garde 0, sauf
    s'il est semé (« --semer ») : il reçoit alors le nombre d'aujourd'hui. */
function abaisser(mesures, semis) {
  const plafonds = lirePlafonds();
  const premiere = plafonds.size === 0;
  const lignes = [];
  let baisses = 0;
  for (const [fichier, resultat] of mesures)
    for (const mesure of MESURES) {
      const actuel = resultat[mesure].length;
      const cle = `${fichier} ${mesure}`;
      const permis = plafonds.has(cle) ? plafonds.get(cle) : premierPlafond(fichier, mesure, actuel, semis, premiere);
      const nouveau = Math.min(actuel, permis);
      if (nouveau < permis) baisses++;
      if (nouveau) lignes.push(`${cle} ${nouveau}`);
    }
  fs.writeFileSync(LISTE, ENTETE + lignes.join("\n") + "\n");
  console.log(`build/noms-autorises.txt réécrit : ${lignes.length} lignes, ${baisses} plafond(s) abaissé(s).`);
}

/** Les dépassements (phrases) et le nombre de plafonds qui pourraient être abaissés. */
function verifier(mesures) {
  const plafonds = lirePlafonds();
  const trop = [];
  let allegeables = 0;
  for (const [fichier, resultat] of mesures)
    for (const mesure of MESURES) {
      const actuel = resultat[mesure].length;
      const permis = plafonds.get(`${fichier} ${mesure}`) ?? 0;
      if (actuel > permis) {
        const exemples = resultat[mesure]
          .slice(-3)
          .map(trouve => `« ${trouve.nom} » ligne ${trouve.ligne}`)
          .join(", ");
        trop.push(`${fichier} : ${actuel} ${mesure}, ${permis} permis (par exemple ${exemples})`);
      }
      if (actuel < permis) allegeables++;
    }
  return { trop, allegeables };
}

/** Le résumé : totaux et dossiers, du plus touché au moins touché. */
function resumer(mesures) {
  const dossiers = new Map();
  const totaux = mesuresVides();
  for (const [fichier, resultat] of mesures) {
    const dossier = fichier.startsWith("dist/applis/") ? "applis intégrées" : fichier.split("/")[0];
    const compte = dossiers.get(dossier) || Object.fromEntries(MESURES.map(mesure => [mesure, 0]));
    for (const mesure of MESURES) {
      compte[mesure] += resultat[mesure].length;
      totaux[mesure].push(...resultat[mesure]);
    }
    dossiers.set(dossier, compte);
  }
  console.log(`Noms et commentaires : ${mesures.size} fichiers.`);
  console.log(`  ${"".padEnd(18)} ${MESURES.map(mesure => mesure.padStart(21)).join("")}`);
  const somme = compte => MESURES.reduce((total, mesure) => total + compte[mesure], 0);
  const lignes = [...dossiers].sort((premier, second) => somme(second[1]) - somme(premier[1]));
  for (const [dossier, compte] of [
    ["(total)", Object.fromEntries(MESURES.map(mesure => [mesure, totaux[mesure].length]))],
    ...lignes,
  ])
    console.log(`  ${dossier.padEnd(18)} ${MESURES.map(mesure => String(compte[mesure]).padStart(21)).join("")}`);
}

/** Le détail d'un fichier : chaque mesure, puis chaque nom ou ligne trouvé. */
function detailler(cle) {
  const resultat = mesurer(cle);
  for (const mesure of MESURES) {
    console.log(`${mesure} : ${resultat[mesure].length}`);
    for (const trouve of resultat[mesure]) console.log(`  ligne ${trouve.ligne} : ${trouve.nom}`);
  }
}

/** Les noms HTML courts les plus employés de src/ : « nom : emplois dans N fichiers », pour préparer leur renommage. */
function afficherNomsHtml(mesures, combien) {
  const noms = new Map();
  for (const [fichier, resultat] of mesures)
    for (const trouve of resultat["nom-html-court"]) {
      const fiche = noms.get(trouve.nom) || { emplois: 0, fichiers: [] };
      fiche.emplois += trouve.emplois;
      fiche.fichiers.push(fichier);
      noms.set(trouve.nom, fiche);
    }
  const classes = [...noms].sort((premier, second) => second[1].emplois - premier[1].emplois);
  console.log(`${noms.size} noms HTML courts différents ; les ${combien} les plus employés (emplois, fichiers) :`);
  for (const [nom, fiche] of classes.slice(0, combien))
    console.log(
      `  ${nom.padEnd(18)} ${String(fiche.emplois).padStart(5)} emplois dans ${fiche.fichiers.length} fichier(s)`
    );
}

/** Les valeurs qui suivent « --semer » (jusqu'à l'option suivante). */
function lireSemis(args) {
  if (!args.includes("--semer")) return [];
  const suite = args.slice(args.indexOf("--semer") + 1);
  const fin = suite.findIndex(valeur => valeur.startsWith("--"));
  return fin < 0 ? suite : suite.slice(0, fin);
}

/** Le programme principal : résumé, détail d'un fichier, vérification ou abaissement des plafonds. */
function principal(args) {
  if (args.includes("--module")) return detailler(args[args.indexOf("--module") + 1]);
  const mesures = new Map(fichiersMesures().map(cle => [cle, mesurer(cle)]));
  if (args.includes("--noms-html"))
    return afficherNomsHtml(mesures, Number(args[args.indexOf("--noms-html") + 1]) || 30);
  if (args.includes("--abaisser")) return abaisser(mesures, lireSemis(args));
  if (!args.includes("--verifier")) return resumer(mesures);
  const { trop, allegeables } = verifier(mesures);
  if (trop.length) {
    console.error(`Noms et commentaires : ${trop.length} dépassement(s) :`);
    for (const phrase of trop) console.error("  - " + phrase);
    console.error("Que faire (voir docs/REGLES_DU_CODE.md § 3 et § 4) :");
    const enCause = MESURES.filter(mesure => trop.some(phrase => phrase.includes(` ${mesure}, `)));
    for (const mesure of enCause) console.error(`  - ${mesure} : ${CONSEILS[mesure]}.`);
    process.exit(1);
  }
  console.log(
    `Noms et commentaires : aucun fichier au-delà de son plafond${allegeables ? ` ; ${allegeables} plafond(s) à abaisser : node build/noms.mjs --abaisser` : ""}.`
  );
}

// lancé comme programme (et non importé par un autre outil)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal(ARGUMENTS);

export { mesurer, modules, LIBRES, SRC, RACINE };
