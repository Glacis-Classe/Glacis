/* Les textes posés dans le HTML sans passer par esc() : mesure « texte-non-echappe », lue par build/noms.mjs pour src/
   (plafonds dans build/noms-autorises.txt) ; ce fichier ne fait que les trouver. Lancé comme programme, il mesure aussi
   deux choses, avec ses propres plafonds (build/echappement-autorises.txt) :
   - « html-brut » : dans src/ et dans les applis de atelier-applis/, toute écriture de HTML qui ne passe pas par html`…`
     (« zone.innerHTML = texte », « zone.innerHTML += `<b>${…}</b>` », « outerHTML = … », « insertAdjacentHTML(…, texte) »,
     « { innerHTML: texte } »). Ne comptent pas : un gabarit html`…` (qui échappe seul), un texte vide (« innerHTML = "" »),
     une condition ou un « || » dont toutes les réponses sont ainsi. Un gabarit ordinaire à « ${…} » compte : rien ne dit que
     chaque valeur y est échappée. Plafond par fichier, qui ne fait que baisser : un fichier qu'on retouche convertit ses
     gabarits (docs/REGLES_DU_CODE.md § 3) et abaisse son plafond ;
   - « texte-non-echappe » dans atelier-applis/ (src/ reste mesuré par build/noms.mjs), avec la même lecture.

       node build/echappement.mjs                 résumé par dossier
       node build/echappement.mjs --fichier CHEMIN le détail d'un fichier (ligne par ligne)
       node build/echappement.mjs --verifier       refuse un fichier au-delà de son plafond (npm run verifier:code)
       node build/echappement.mjs --abaisser       abaisse les plafonds au niveau d'aujourd'hui ; avec --semer : donne aussi
                                                   un premier plafond aux fichiers qui n'en ont pas (accord)
       --racine DOSSIER                            un autre dépôt (les tests rapides en fabriquent un minuscule)

   Pourquoi : Glacis écrit ses écrans en gabarits HTML (« zone.innerHTML = `<b>${…}</b>` »). Un texte venu des données
   ou de l'enseignant (un titre d'activité, un prénom, un motif d'absence) doit y passer par esc() (coeur/temps.js) :
   sinon un « < » ou un « & » tapé dans un titre casse l'écran, ou y glisse du code. Aucun autre contrôle ne le voit.

   Ce qui compte : dans un gabarit qui contient une balise (« <b> », « </div> »), un « ${…} » qui lit tel quel un champ
   de texte, c'est-à-dire un nom de CHAMPS_DE_TEXTE (« ${creneau.titre} », « ${nom} »), seul ou comme réponse d'une
   condition (« ${a ? item.titre : ""} »), d'un « || » ou d'un « + ». Ne comptent pas : « ${esc(item.titre)} », tout
   autre appel de fonction (on ne sait pas ce qu'il rend), un nombre, un gabarit rangé à l'intérieur (il est lu à part).

   Ce qu'on ne voit pas : un champ de texte au nom absent de la liste, ou recopié d'abord dans une variable au nom
   neutre. La liste peut grandir ; un nom qui contient déjà du HTML se termine par « Html » (« corpsHtml ») et n'est pas
   lu comme un texte.

   Le gabarit html`…` (coeur/page.js) échappe seul chaque valeur : il est sûr et n'est pas lu. Seul html.brut(…), qui
   pose un HTML tel quel, est regardé : il n'accepte qu'un HTML écrit dans le code (un texte entre guillemets, un gabarit
   sans « ${…} », une constante en CAPITALES ou une de ses entrées, un nom ou un appel qui finit par « Html ») ; tout
   autre argument compte comme un texte non échappé. */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import estraverse from "estraverse";
import { RACINE, fichiersDe } from "./fichiers-du-depot.mjs";
import { abaisserPlafonds, verifierPlafonds, afficherResume, afficherDetail } from "./cliquet-liste.mjs";

// les noms de champ qui contiennent, dans Glacis, un texte écrit par quelqu'un (et non du HTML)
const CHAMPS_DE_TEXTE = new Set([
  "titre",
  "nom",
  "prenom",
  "texte",
  "libelle",
  "label",
  "note",
  "notes",
  "motif",
  "lieu",
  "intervenant",
  "contenu",
  "description",
  "consigne",
  "message",
  "phrase",
  "mot",
  "etiquette",
  "variante",
  "commentaire",
  "legende",
  "appreciation",
  "intitule",
]);

/** Le nom lu par une expression (« titre » pour « titre » ou « creneau.titre »), ou null pour une autre expression. */
function nomLu(expression) {
  if (expression.type === "Identifier") return expression.name;
  if (expression.type === "MemberExpression" && !expression.computed) return expression.property.name;
  return null;
}

/** Ajoute à « trouves » les lectures de champs de texte d'une expression : elle-même, ou les réponses d'une condition,
 *  les deux côtés d'un « || », « && », « ?? » ou d'un « + ». La question d'une condition n'est pas posée dans la page.
 *  @param {object} expression une expression placée dans « ${…} »
 *  @param {object[]} trouves la liste à compléter */
function lecturesDeTexte(expression, trouves) {
  if (expression.type === "ChainExpression") return lecturesDeTexte(expression.expression, trouves);
  if (expression.type === "ConditionalExpression") {
    lecturesDeTexte(expression.consequent, trouves);
    lecturesDeTexte(expression.alternate, trouves);
    return;
  }
  const additionDeTextes = expression.type === "BinaryExpression" && expression.operator === "+";
  if (expression.type === "LogicalExpression" || additionDeTextes) {
    lecturesDeTexte(expression.left, trouves);
    lecturesDeTexte(expression.right, trouves);
    return;
  }
  if (CHAMPS_DE_TEXTE.has(nomLu(expression))) trouves.push(expression);
}

// les gabarits marqués html`…` déjà rencontrés : leur étiquette est lue avant eux (le parent avant l'enfant)
const gabaritsSurs = new WeakSet();

/** Vrai si une expression est l'étiquette html, ou html.brut quand « brut » est vrai. */
function estEtiquetteHtml(expression, brut = false) {
  if (!brut) return expression.type === "Identifier" && expression.name === "html";
  return (
    expression.type === "MemberExpression" &&
    !expression.computed &&
    estEtiquetteHtml(expression.object) &&
    expression.property.name === "brut"
  );
}

/** Vrai si l'argument de html.brut(…) est un HTML écrit dans le code : un texte entre guillemets, un gabarit sans
 *  « ${…} », une constante en CAPITALES ou une de ses entrées (ICONES[nom]), un nom ou un appel de fonction qui finit
 *  par « Html ». */
function estHtmlDuCode(argument) {
  if (!argument) return true;
  if (argument.type === "Literal") return typeof argument.value === "string";
  if (argument.type === "TemplateLiteral") return argument.expressions.length === 0;
  if (argument.type === "CallExpression") {
    return /Html$/.test(nomLu(argument.callee) || ""); // svg(…) rend déjà un morceau : html.brut y est de trop
  }
  // une entrée d'une table du code : ICONES[nomIcone]
  if (argument.type === "MemberExpression" && argument.computed) return estHtmlDuCode(argument.object);
  const nom = nomLu(argument);
  return nom !== null && (/Html$/.test(nom) || /^[A-Z][A-Z0-9_]*$/.test(nom));
}

/** Note un html.brut(…) qui ne reçoit pas un HTML écrit dans le code, et retient les gabarits html`…` (sûrs).
 *  @param {object} noeud un nœud de l'arbre @param {object} resultat les mesures du fichier */
function noterGabaritHtml(noeud, resultat) {
  if (noeud.type === "TaggedTemplateExpression" && estEtiquetteHtml(noeud.tag)) gabaritsSurs.add(noeud.quasi);
  if (noeud.type !== "CallExpression" || !estEtiquetteHtml(noeud.callee, true)) return;
  if (!estHtmlDuCode(noeud.arguments[0]))
    resultat["texte-non-echappe"].push({
      nom: "html.brut d'un texte qui ne vient pas du code",
      ligne: noeud.loc.start.line,
    });
}

/** Vrai si un gabarit écrit du HTML : un de ses morceaux de texte contient une balise (« <b », « </div »). */
function estGabaritHtml(gabarit) {
  return gabarit.quasis.some(morceau => /<\/?[a-zA-Z]/.test(morceau.value.raw));
}

/** Note les champs de texte posés sans esc() dans un gabarit HTML (mesure « texte-non-echappe »), sauf dans un
 *  gabarit html`…`, et les html.brut(…) d'un texte qui ne vient pas du code.
 *  @param {object} noeud un nœud de l'arbre (seuls les gabarits sont lus)
 *  @param {object} resultat les mesures du fichier */
function noterTextesNonEchappes(noeud, resultat) {
  noterGabaritHtml(noeud, resultat);
  if (noeud.type !== "TemplateLiteral" || gabaritsSurs.has(noeud) || !estGabaritHtml(noeud)) return;
  const trouves = [];
  for (const expression of noeud.expressions) lecturesDeTexte(expression, trouves);
  for (const lecture of trouves)
    resultat["texte-non-echappe"].push({ nom: `${nomLu(lecture)} sans esc()`, ligne: lecture.loc.start.line });
}

/* ---- html-brut : le HTML écrit sans gabarit html`…` ---- */

const PROPRIETES_HTML = new Set(["innerHTML", "outerHTML"]);

/** Vrai si une valeur posée comme HTML est sûre : un gabarit html`…` (il échappe seul), un texte vide, ou une condition,
 *  un « || », un « ?? » dont toutes les réponses le sont. */
function estHtmlSur(valeur) {
  if (!valeur) return true;
  if (valeur.type === "TaggedTemplateExpression") return estEtiquetteHtml(valeur.tag);
  if (valeur.type === "Literal") return valeur.value === "";
  if (valeur.type === "TemplateLiteral") return valeur.expressions.length === 0 && valeur.quasis[0].value.raw === "";
  if (valeur.type === "ConditionalExpression") return estHtmlSur(valeur.consequent) && estHtmlSur(valeur.alternate);
  if (valeur.type === "LogicalExpression" && valeur.operator !== "&&")
    return estHtmlSur(valeur.left) && estHtmlSur(valeur.right);
  return false;
}

/** Le nom de la propriété ou de la méthode d'un membre (« innerHTML » pour « zone.innerHTML » et « zone["innerHTML"] »), ou null. */
function nomDuMembre(membre) {
  if (!membre.computed) return membre.property.name;
  return membre.property.type === "Literal" ? membre.property.value : null;
}

/** Note dans « resultat["html-brut"] » une écriture de HTML qui ne passe pas par html`…` : « x.innerHTML = … »,
 *  « x.outerHTML = … » (aussi « += »), « x.insertAdjacentHTML(position, …) » et une propriété « innerHTML: … » d'un objet.
 *  @param {object} noeud un nœud de l'arbre @param {object} resultat les mesures du fichier */
function noterHtmlBrut(noeud, resultat) {
  const note = (nom, valeur) => {
    if (!estHtmlSur(valeur)) resultat["html-brut"].push({ nom, ligne: noeud.loc.start.line });
  };
  if (noeud.type === "AssignmentExpression" && noeud.left.type === "MemberExpression") {
    const nom = nomDuMembre(noeud.left);
    if (PROPRIETES_HTML.has(nom)) note(`${nom} ${noeud.operator} sans html\`…\``, noeud.right);
  } else if (noeud.type === "CallExpression" && noeud.callee.type === "MemberExpression") {
    if (nomDuMembre(noeud.callee) === "insertAdjacentHTML") note("insertAdjacentHTML sans html`…`", noeud.arguments[1]);
  } else if (noeud.type === "Property" && !noeud.computed && PROPRIETES_HTML.has(noeud.key.name ?? noeud.key.value))
    note(`${noeud.key.name ?? noeud.key.value}: sans html\`…\``, noeud.value);
}

/* ---- le programme : mesurer src/ et atelier-applis/, comparer aux plafonds ---- */

const MESURES = ["html-brut", "texte-non-echappe"];
const CONSEILS = {
  "html-brut":
    "un gabarit html`…` à la place du texte posé (« zone.innerHTML = html`<b>${titre}</b>` ») : il échappe seul",
  "texte-non-echappe": "esc(…) autour du texte, ou un gabarit html`…` qui échappe seul",
};
const ARGUMENTS = process.argv.slice(2);
const LISTE = path.join(RACINE, "build", "echappement-autorises.txt");
const ENTETE = `# Cliquets des écritures de HTML (voir build/echappement.mjs) : « fichier mesure nombre ». Ces nombres ne peuvent que DIMINUER.
# html-brut : écriture de HTML sans gabarit html\`…\` (innerHTML, outerHTML, insertAdjacentHTML) dans src/ et atelier-applis/ ;
# texte-non-echappe : champ de texte posé dans un gabarit HTML sans esc(), dans atelier-applis/ seulement (src/ : build/noms.mjs).
# Après un nettoyage : « node build/echappement.mjs --abaisser ». Un fichier absent n'a droit à rien.
# N'augmenter un nombre qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
`;

/** L'arbre d'un fichier : module, sinon script (les applis de l'atelier sont des scripts de page). */
function lire(texte) {
  const options = { ecmaVersion: "latest", locations: true, allowHashBang: true };
  try {
    return acorn.parse(texte, { ...options, sourceType: "module" });
  } catch {
    return acorn.parse(texte, { ...options, sourceType: "script" });
  }
}

/** Les mesures d'un fichier : { mesure: [{ nom, ligne }] }. « texte-non-echappe » ne se mesure ici que dans l'atelier. */
function mesurer(cle) {
  const resultat = Object.fromEntries(MESURES.map(mesure => [mesure, []]));
  const dansAtelier = cle.startsWith("atelier-applis/");
  estraverse.traverse(lire(fs.readFileSync(path.join(RACINE, cle), "utf8")), {
    fallback: "iteration",
    enter(noeud) {
      noterHtmlBrut(noeud, resultat);
      if (dansAtelier) noterTextesNonEchappes(noeud, resultat);
    },
  });
  return resultat;
}

/** Les fichiers à mesurer : tout src/ et les applis de l'atelier. */
function fichiersMesures() {
  const garde = nom => nom.endsWith(".js") && nom !== "eslint.config.js";
  const saute = nom => nom === "node_modules" || nom === "tests";
  return ["src", "atelier-applis"].flatMap(dossier => fichiersDe(RACINE, dossier, garde, saute));
}

/** Le dossier d'un fichier pour le résumé : « src/coeur », ou « atelier-applis ». */
function dossierDe(fichier) {
  const parties = fichier.split("/");
  return parties[0] === "src" ? `src/${parties[1]}` : "atelier-applis";
}

/** Le programme principal : résumé, détail d'un fichier, vérification ou abaissement des plafonds. */
function principal(args) {
  if (args.includes("--fichier")) return afficherDetail(mesurer(args[args.indexOf("--fichier") + 1]), MESURES);
  const mesures = new Map(fichiersMesures().map(cle => [cle, mesurer(cle)]));
  if (args.includes("--abaisser"))
    return abaisserPlafonds(LISTE, ENTETE, mesures, MESURES, () => args.includes("--semer"));
  if (args.includes("--verifier"))
    return verifierPlafonds({
      titre: "Écritures de HTML",
      outil: "echappement",
      liste: LISTE,
      mesures,
      nomsDesMesures: MESURES,
      conseils: CONSEILS,
      regles: "§ 3",
    });
  console.log(`Écritures de HTML : ${mesures.size} fichiers.`);
  afficherResume(mesures, MESURES, dossierDe, 19);
}

// lancé comme programme (et non importé par build/noms.mjs)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal(ARGUMENTS);

export { noterTextesNonEchappes, noterHtmlBrut };
