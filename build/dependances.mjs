/* Dépendances exactes entre les modules de src/ (audit de lisibilité).

       npm install                      une fois (outils de contrôle : acorn, eslint-scope, estraverse ; voir package.json)
       node build/dependances.mjs       affiche le résumé
       node build/dependances.mjs --liens journee/rendu.js     ce que ce module emploie, et qui l'emploie

   Contrairement à un repérage par motifs, chaque module est lu par un véritable analyseur JavaScript :
   les chiffres sont exacts. La construction de la page (build/construire.py) n'a pas besoin de cet outil.

   Pour chaque module :
   - les noms qu'il déclare au premier niveau (const, let, function, class) : tous visibles de tous les autres modules ;
   - les noms qu'il emploie sans les déclarer : ceux d'un autre module (un lien), ou ceux du navigateur ;
   - si l'emploi a lieu AU CHARGEMENT du module (hors de toute fonction : l'autre module doit s'exécuter avant lui, ce
     que son import garantit, sauf dans une boucle) ou seulement À L'APPEL (dans une fonction : l'ordre n'importe pas) ;
   - s'il ÉCRIT dans un nom d'un autre module (X = …), dans un de ses membres (X.m = …) ou le complète (Object.assign(X, …)).

   Puis, sur l'ensemble : les boucles (modules qui dépendent les uns des autres en rond), et la place de chaque module
   dans les couches proposées par l'audit (socle ← fonctions ← accompagnement et démarrage). */
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
import { analyze } from "eslint-scope";
import estraverse from "estraverse";
import { sansImportExport } from "./modules-standard.mjs";
import { boucles } from "./boucles.mjs";
import { RACINE, modulesListes } from "./fichiers-du-depot.mjs";

/* --racine DOSSIER : lit build/modules.txt et src/ d'un autre dépôt (tests/controleurs.mjs : dépôts minuscules de contrôle) */
const MODULES = modulesListes();
const dossier = module => module.split("/")[0];

/* Les trois couches (docs/REGLES_DU_CODE.md § 2) : le socle (coeur/), les fonctions, et le haut : l'accompagnement et
   le démarrage (accompagnement/, demarrage/ ; ils ne font pas partie du socle). */
const HAUT_DOSSIERS = new Set(["accompagnement", "demarrage"]);
const HAUT = new Set(MODULES.filter(module => HAUT_DOSSIERS.has(dossier(module))));
const estSocle = module => dossier(module) === "coeur";

/** Les écritures de membre que la méthode d'un objet peut faire (« X.liste.push(…) ») : ce qui modifie une liste ou un
    ensemble sans passer par « = ». */
const METHODES_QUI_MODIFIENT = new Set([
  "push",
  "splice",
  "add",
  "set",
  "delete",
  "unshift",
  "pop",
  "shift",
  "sort",
  "clear",
  "reverse",
  "fill",
]);

/** Les noms déclarés au premier niveau du module. */
function nomsDeclares(portee) {
  return new Set(portee.variables.filter(variable => variable.defs[0]).map(variable => variable.name));
}

/** Vrai si une valeur est un conteneur de données : une liste « [ … ] », un « new Map / Set / Array(…) », un « Array.from(…) ». */
function estUnConteneur(valeur) {
  if (!valeur) return false;
  if (valeur.type === "ArrayExpression") return true;
  if (valeur.type === "NewExpression")
    return ["Map", "Set", "WeakMap", "WeakSet", "Array"].includes(valeur.callee.name);
  return (
    valeur.type === "CallExpression" &&
    valeur.callee.type === "MemberExpression" &&
    valeur.callee.object.name === "Array" &&
    ["from", "of"].includes(valeur.callee.property.name)
  );
}

/** Les noms déclarés au premier niveau qui sont des conteneurs de données (liste, Map, Set) : « X.push(…) » y modifie
    la liste elle-même ; sur un autre objet (« Store.set(…) »), c'est l'appel d'une fonction du propriétaire, permis. */
function nomsDeConteneurs(portee) {
  const noms = new Set();
  for (const variable of portee.variables) {
    const definition = variable.defs[0];
    if (definition?.type === "Variable" && estUnConteneur(definition.node.init)) noms.add(variable.name);
  }
  return noms;
}

/** Les méthodes de lecture qui rendent un ÉLÉMENT de l'objet lui-même, pas une copie : écrire dans ce qu'elles rendent,
    c'est écrire dans l'objet d'origine (« X.find(…).n = 1 » modifie un élément de X). */
const METHODES_QUI_RENDENT_UN_ELEMENT = new Set(["find", "findLast", "at", "get"]);

/** Les méthodes de lecture qui rendent une COPIE de la liste : la copie se modifie sans toucher X (« X.filter(…).sort() »),
    mais ses éléments sont ceux de X (« X.filter(…)[0].n = 1 » modifie X). */
const METHODES_QUI_RENDENT_UNE_COPIE = new Set([
  "filter",
  "slice",
  "concat",
  "flat",
  "flatMap",
  "map",
  "toSorted",
  "toReversed",
  "toSpliced",
  "with",
  "values",
  "keys",
  "entries",
]);

/** Les fonctions de Object qui modifient leur premier argument. */
const FONCTIONS_QUI_MODIFIENT_LEUR_ARGUMENT = new Set([
  "assign",
  "defineProperty",
  "defineProperties",
  "setPrototypeOf",
]);

/** Vrai si le parent fait du nœud une cible d'écriture : « n = … », « n += … », « n++ », « delete n », « for (n of …) ». */
function estCibleDirecte(pere, noeud) {
  if (pere.type === "AssignmentExpression") return pere.left === noeud;
  if (pere.type === "UpdateExpression") return true;
  if (pere.type === "UnaryExpression") return pere.operator === "delete";
  return (pere.type === "ForOfStatement" || pere.type === "ForInStatement") && pere.left === noeud;
}

/** Vrai si le parent est un motif de déstructuration qui contient le nœud : « [n] = … », « ({ a: n } = … », « [n = 1] = … ». */
function estMotifQuiContient(pere, noeud, parent) {
  if (pere.type === "ArrayPattern" || pere.type === "RestElement") return true;
  if (pere.type === "AssignmentPattern") return pere.left === noeud;
  return pere.type === "Property" && pere.value === noeud && parent.get(pere)?.type === "ObjectPattern";
}

/** Vrai si le nœud est la cible d'une écriture, directement ou dans un motif de déstructuration (on remonte au motif entier). */
function estCibleDEcriture(noeud, parent) {
  let courant = noeud;
  for (let pere = parent.get(courant); pere; pere = parent.get(courant)) {
    if (estCibleDirecte(pere, courant)) return true;
    if (!estMotifQuiContient(pere, courant, parent)) return false;
    courant = pere.type === "Property" ? parent.get(pere) : pere;
  }
  return false;
}

/** Vrai si le nœud est le premier argument d'un « Object.assign(…) » ou d'une fonction de Object qui modifie son argument. */
function estArgumentModifie(noeud, parent) {
  const pere = parent.get(noeud);
  return (
    pere?.type === "CallExpression" &&
    pere.arguments[0] === noeud &&
    pere.callee.type === "MemberExpression" &&
    pere.callee.object.name === "Object" &&
    FONCTIONS_QUI_MODIFIENT_LEUR_ARGUMENT.has(pere.callee.property.name)
  );
}

/** Une étape de la chaîne sur un membre qui n'est pas appelé (« X.m », « X[i] ») : le membre d'une copie
    (« X.filter(…).length ») n'est pas un membre de X, sa case (« [0] ») est un élément de X. */
function etapeMembre(membre, etat) {
  if (!etat.partage && !membre.computed) {
    etat.arret = true;
    return null;
  }
  etat.chemin.push(membre.computed ? "[…]" : membre.property.name);
  etat.partage = true;
  etat.finParUnAppel = false;
  return membre;
}

/** Une étape de la chaîne sur un membre appelé (« X.push(…) », « X.find(…) ») : une méthode qui modifie, une qui rend un
    élément de X, une qui rend une copie, ou une autre fonction du module (ce qu'elle rend n'est pas suivi). */
function etapeAppel(membre, appel, etat) {
  if (membre.computed) {
    etat.arret = true; // « X[nom](…) » : on ne sait pas quelle méthode
    return null;
  }
  const methode = membre.property.name;
  etat.chemin.push(methode + "()");
  etat.finParUnAppel = true;
  if (METHODES_QUI_MODIFIENT.has(methode)) {
    etat.modification = etat.partage;
    etat.arret = true;
    return null;
  }
  if (METHODES_QUI_RENDENT_UN_ELEMENT.has(methode)) etat.partage = true;
  else if (METHODES_QUI_RENDENT_UNE_COPIE.has(methode)) etat.partage = false;
  else {
    etat.arret = true;
    return null;
  }
  return appel;
}

/** L'étape suivante de la chaîne qui part de « courant » : le nœud où elle arrive, ou null quand elle se termine. */
function etapeSuivante(courant, parent, etat) {
  const pere = parent.get(courant);
  if (pere?.type === "ChainExpression") return pere;
  if (pere?.type !== "MemberExpression" || pere.object !== courant) return null;
  const appel = parent.get(pere);
  const appelee = appel?.type === "CallExpression" && appel.callee === pere;
  return appelee ? etapeAppel(pere, appel, etat) : etapeMembre(pere, etat);
}

/** Les écritures faites dans ce que désigne un nom d'un autre module, par toute chaîne qui part de ce nom (membres,
    cases, appels de lecture) : X.m = …, X[i] = …, X.m.n = …, X.m++, delete X.m, X.m.push(…), X.push(…), X.splice(…),
    X.find(…).n = …, X.at(-1).n++, Object.assign(X, …), Object.assign(X.m, …). Liste d'écritures (voir « ecriture »).
    Une copie (« X.filter(…) », « X.slice() ») se modifie sans toucher X : « X.slice().sort() » passe,
    « X.filter(…)[0].n = 1 » ne passe pas (l'élément est celui de X). Limite : un alias (« const l = X; l.push() »)
    et un rappel (« X.forEach(e => { e.n = 1 }) ») ne sont pas suivis. */
function membresEcritsParReference(reference, parent) {
  // « partage » : vrai tant que le nœud est X lui-même ou un de ses éléments (le modifier modifie X)
  const etat = { chemin: [], partage: true, finParUnAppel: false, modification: false, arret: false };
  let courant = reference.identifier;
  for (let suivant = etapeSuivante(courant, parent, etat); suivant; suivant = etapeSuivante(courant, parent, etat))
    courant = suivant;
  if (etat.modification) return [ecriture(etat.chemin)];
  if (etat.arret || !etat.partage) return [];
  if (estArgumentModifie(courant, parent)) {
    const phrase = etat.chemin.length ? ecriture(etat.chemin).phrase + " (Object.assign)" : "(Object.assign)";
    return [ecriture(etat.chemin, phrase)];
  }
  if (!etat.chemin.length || etat.finParUnAppel) return [];
  return estCibleDEcriture(courant, parent) ? [ecriture(etat.chemin)] : [];
}

/** La phrase brève d'une chaîne : « m », « m.n », « mem[…] », « push() », « find().n ». */
function phraseDeChemin(chemin) {
  return chemin.map((etape, rang) => (etape === "[…]" || !rang ? etape : "." + etape)).join("");
}

/** Une écriture trouvée : sa phrase, et « surLeNomLuiMeme » quand la chaîne commence par l'appel d'une méthode sur le
    nom importé (« X.push(…) », « X.find(…).n = … ») : permis si ce nom n'est pas un conteneur (« Store.set(…) »). */
function ecriture(chemin, phrase = phraseDeChemin(chemin)) {
  return { phrase, surLeNomLuiMeme: chemin[0]?.endsWith("()") ?? false };
}

/** Les noms que le module emploie sans les déclarer : pour chacun, combien d'emplois, d'écritures, d'emplois au
    chargement, et quels membres il écrit. « auChargement » dit si une portée s'exécute au chargement du module : aucune
    fonction entre elle et le premier niveau, sauf une fonction appelée sur place — (() => { … })(). */
function emploisSansDeclaration(portee, parent, declares) {
  const appeleeSurPlace = fonction => {
    const pere = parent.get(fonction);
    return pere && pere.type === "CallExpression" && pere.callee === fonction;
  };
  // « true » si l'emploi a lieu dès que le module s'exécute, et non à l'appel d'une fonction
  const auChargement = etendue => {
    for (let courante = etendue; courante && courante !== portee; courante = courante.upper)
      if (courante.type === "function" && !appeleeSurPlace(courante.block)) return false;
    return true;
  };
  const emplois = {};
  for (const reference of portee.through) {
    const nom = reference.identifier.name;
    if (declares.has(nom)) continue;
    const fiche = (emplois[nom] ||= { ecritures: 0, auChargement: 0, membresEcrits: [] });
    if (reference.isWrite()) fiche.ecritures++;
    if (auChargement(reference.from)) fiche.auChargement++;
    fiche.membresEcrits.push(...membresEcritsParReference(reference, parent));
  }
  return emplois;
}

/** Les objets que ce module complète au premier niveau par X.declarerPartie({…}) : il en est l'une des parties. */
function objetsCompletesParPartie(arbre) {
  const parties = new Set();
  for (const instruction of arbre.body) {
    const appel = instruction.type === "ExpressionStatement" && instruction.expression;
    if (
      appel?.type === "CallExpression" &&
      appel.callee.type === "MemberExpression" &&
      appel.callee.property.name === "declarerPartie" &&
      appel.callee.object.type === "Identifier"
    )
      parties.add(appel.callee.object.name);
  }
  return parties;
}

/** Lit un module : { decl (ses noms de premier niveau), refs (ce qu'il emploie sans le déclarer), parties }.
    Étapes : le texte sans import / export, l'arbre et le parent de chaque nœud, les portées, puis les trois relevés. */
function analyser(module) {
  /* le texte mis dans la page, sans les import / export : l'analyse retrouve les liens d'après les emplois réels,
     puis --verifier compare ces liens aux import écrits */
  const code = sansImportExport(fs.readFileSync(path.join(RACINE, "src", module), "utf8"), module);
  const ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "script", ranges: true, locations: true });
  const parent = new Map();
  estraverse.traverse(ast, {
    enter(noeud, pere) {
      parent.set(noeud, pere);
    },
    fallback: "iteration",
  });
  const portee = analyze(ast, {
    ecmaVersion: 2022,
    sourceType: "script",
    optimistic: true,
    fallback: "iteration",
  }).globalScope;
  const decl = nomsDeclares(portee);
  const refs = emploisSansDeclaration(portee, parent, decl);
  return { decl, refs, parties: objetsCompletesParPartie(ast), conteneurs: nomsDeConteneurs(portee) };
}

const ANALYSES = Object.fromEntries(MODULES.map(module => [module, analyser(module)]));
const proprio = {};
const doubles = [];
for (const module of MODULES)
  for (const nom of ANALYSES[module].decl) {
    if (nom in proprio) doubles.push(nom);
    else proprio[nom] = module;
  }
const liens = new Map(MODULES.map(module => [module, new Set()])),
  liensCharge = new Map(MODULES.map(module => [module, new Set()]));
/* Les objets dont les parties peuvent écrire les membres (exemption de « chacun chez soi », limitée à cette liste le
   26 novembre 2026) : l'Atelier, dont tout l'état (cur, sel, zoom, doc, FL…) est lu et écrit par sept fichiers. Les
   autres objets écrits en parties (Tableau, Resultats, Applis…) passent par X.declarerPartie({…}) et n'écrivent aucun
   membre à la main : un nouvel objet qui voudrait l'exemption doit s'inscrire ici, donc être relu (docs/REGLES_DU_CODE.md,
   « Chacun chez soi »). Piste : sortir l'état de l'Atelier dans un objet que ses parties appellent, puis vider la liste. */
const OBJETS_A_ETAT_PARTAGE = ["Atelier"];
const nomsEcrits = [],
  membresEcrits = [],
  emploisParNom = {};
for (const module of MODULES)
  for (const [nom, e] of Object.entries(ANALYSES[module].refs)) {
    const origine = proprio[nom];
    if (!origine) continue;
    liens.get(module).add(origine);
    emploisParNom[nom] = (emploisParNom[nom] || 0) + 1;
    if (e.auChargement) liensCharge.get(module).add(origine);
    if (e.ecritures) nomsEcrits.push({ nom, de: origine, par: module, fois: e.ecritures });
    /* une partie de X écrit les membres de X : c'est le même objet, écrit en plusieurs fichiers, mais seulement
       pour les objets de OBJETS_A_ETAT_PARTAGE */
    if (!(ANALYSES[module].parties.has(nom) && OBJETS_A_ETAT_PARTAGE.includes(nom)))
      for (const ecriture of e.membresEcrits)
        if (!ecriture.surLeNomLuiMeme || ANALYSES[origine].conteneurs.has(nom))
          membresEcrits.push({ objet: nom, membre: ecriture.phrase, de: origine, par: module });
  }
const boucleDe = new Map();
for (const boucle of boucles(MODULES, liens)) for (const module of boucle) boucleDe.set(module, boucle);
const somme = carte => [...carte.values()].reduce((total, ensemble) => total + ensemble.size, 0);
const fonctions = MODULES.filter(module => !estSocle(module) && !HAUT.has(module));

const RESULTATS = {
  modules: MODULES.length,
  noms: Object.keys(proprio).length,
  nomsEnDouble: doubles,
  nomsJamaisEmployesAilleurs: Object.keys(proprio).filter(nom => !emploisParNom[nom]).length,
  liens: somme(liens),
  liensAuChargement: somme(liensCharge),
  liensAuChargementDansUneBoucle: MODULES.flatMap(module =>
    [...liensCharge.get(module)]
      .filter(origine => boucleDe.has(module) && boucleDe.get(module) === boucleDe.get(origine))
      .map(origine => `${module} → ${origine}`)
  ),
  boucles: boucles(MODULES, liens).map(boucle => boucle.length),
  modulesHorsBoucle: MODULES.length - boucles(MODULES, liens).reduce((total, boucle) => total + boucle.length, 0),
  nomsEcritsParUnAutreModule: nomsEcrits,
  membresEcritsHorsModule: membresEcrits.length,
  couches: {
    socle: MODULES.filter(estSocle).length,
    fonctions: fonctions.length,
    haut: HAUT.size,
    liensDuSocleVersLeReste: MODULES.filter(estSocle).flatMap(module =>
      [...liens.get(module)].filter(origine => !estSocle(origine)).map(origine => `${module} → ${origine}`)
    ),
    liensVersLeHaut: MODULES.filter(module => !HAUT.has(module)).flatMap(module =>
      [...liens.get(module)].filter(origine => HAUT.has(origine)).map(origine => `${module} → ${origine}`)
    ),
    bouclesDesFonctionsSeules: boucles(fonctions, liens).map(boucle => boucle.length),
  },
};

/* --verifier (npm run verifier:code) : deux cliquets.
   1. Aucun emploi AU CHARGEMENT d'un module de la même boucle : esbuild exécute un module après ceux qu'il importe
      (build/fabriquer.mjs), sauf dans une boucle, où l'ordre dépend du rangement des import et n'est décrit nulle part ;
      un tel emploi pourrait échouer (nom pas encore défini). Hors des boucles, un emploi au chargement est sûr : le nom
      est importé (build/imports.mjs), son module s'exécute avant. C'est aussi la règle des inscriptions : le module qui
      s'inscrit importe le registre (vues, dock, visites…), qui s'exécute donc avant lui.
   2. La plus grande boucle ne grandit pas : PLAFOND_BOUCLE ne fait que DESCENDRE (4 : l'onglet des rituels n'importe plus les rituels).
   3. Aucune écriture dans un nom ou dans l'objet d'un autre module, sauf les parties de l'Atelier : cet objet, écrit
      en plusieurs fichiers par Atelier.declarerPartie({…}), reste un seul objet, que ses parties écrivent
      (OBJETS_A_ETAT_PARTAGE ; les autres objets en parties n'écrivent aucun membre à la main).
   4. Les dossiers de HORS_BOUCLE ne sont dans aucune boucle de dossiers : en suivant les liens d'un dossier à
      l'autre, aucun d'eux ne revient à lui-même. La liste ne fait que grandir ; elle compte tous les dossiers quand il
      n'y a plus de boucle entre dossiers (docs/REGLES_DU_CODE.md, « Aucune boucle entre dossiers ») : c'est le cas des
      dix-huit dossiers de src/. */
const PLAFOND_BOUCLE = 4;
/* Les écritures dans un autre module qui existent encore, nommées une à une (« module écrivain, objet, membre, nombre de
   fois »). Cliquet : une écriture absente de cette liste est refusée, et une exception qui n'a plus lieu est refusée
   aussi (à retirer d'ici) : la liste ne fait que DIMINUER. Chaque ligne se corrige en donnant au propriétaire une
   fonction publique que l'écrivain appelle (docs/REGLES_DU_CODE.md, « Chacun chez soi »). */
const ECRITURES_TOLEREES = [];

/** Les phrases de refus des écritures dans un autre module : celles qui ne sont pas tolérées, et les exceptions de la liste
    qui n'ont plus lieu (seulement pour les modules présents : un dépôt minuscule de contrôle n'a pas les vrais). */
function refusDesEcritures(ecritures) {
  const trouvees = new Map();
  for (const trouvee of ecritures) {
    const cle = `${trouvee.par} ${trouvee.objet} ${trouvee.membre}`;
    trouvees.set(cle, [...(trouvees.get(cle) || []), trouvee]);
  }
  const fautes = [];
  for (const [cle, liste] of trouvees) {
    const toleree =
      ECRITURES_TOLEREES.find(tolerance => `${tolerance.par} ${tolerance.objet} ${tolerance.membre}` === cle)?.fois ??
      0;
    for (const trouvee of liste.slice(toleree))
      fautes.push(`${trouvee.par} écrit ${trouvee.objet}.${trouvee.membre} (de ${trouvee.de})`);
  }
  for (const tolerance of ECRITURES_TOLEREES) {
    const fois = trouvees.get(`${tolerance.par} ${tolerance.objet} ${tolerance.membre}`)?.length ?? 0;
    if (MODULES.includes(tolerance.par) && fois < tolerance.fois)
      fautes.push(
        `exception périmée : ${tolerance.par} écrit ${tolerance.objet}.${tolerance.membre} ${fois} fois, ${tolerance.fois} tolérée(s) : ` +
          "baisser ou retirer sa ligne de ECRITURES_TOLEREES (build/dependances.mjs)"
      );
  }
  return fautes;
}
const HORS_BOUCLE = [
  "accompagnement",
  "applis",
  "atelier",
  "calendrier",
  "coeur",
  "demarrage",
  "documents",
  "eleves",
  "entete",
  "journee",
  "lecture",
  "outils",
  "preparer",
  "remplacant",
  "resultats",
  "rituels",
  "tableaux",
  "themes",
];
/* les boucles de dossiers : les liens entre modules de deux dossiers différents, ramenés aux dossiers */
function bouclesDeDossiers() {
  const dossiers = [...new Set(MODULES.map(dossier))],
    liensDesDossiers = new Map(dossiers.map(nomDeDossier => [nomDeDossier, new Set()]));
  for (const module of MODULES)
    for (const origine of liens.get(module))
      if (dossier(origine) !== dossier(module)) liensDesDossiers.get(dossier(module)).add(dossier(origine));
  return boucles(dossiers, liensDesDossiers);
}
if (process.argv.includes("--verifier")) {
  const fautes = [
    ...RESULTATS.liensAuChargementDansUneBoucle.map(
      lien => "emploi au chargement d'un module de la même boucle : " + lien
    ),
  ];
  if ((RESULTATS.boucles[0] || 0) > PLAFOND_BOUCLE)
    fautes.push(`plus grande boucle : ${RESULTATS.boucles[0]} modules, plafond ${PLAFOND_BOUCLE}`);
  /* 3. Chacun chez soi (cliquet 3) : aucun module n'écrit dans un nom ni dans l'objet d'un autre module ; il
        appelle une fonction publique du propriétaire (declarerDonnee, retablir, declarerPartie…). */
  for (const trouvee of RESULTATS.nomsEcritsParUnAutreModule)
    fautes.push(`${trouvee.par} écrit ${trouvee.nom} (de ${trouvee.de})`);
  fautes.push(...refusDesEcritures(membresEcrits));
  /* 4. Les dossiers sortis des boucles n'y reviennent pas . */
  for (const boucle of bouclesDeDossiers())
    for (const nomDeDossier of boucle.filter(nomDeDossier => HORS_BOUCLE.includes(nomDeDossier)))
      fautes.push(`le dossier ${nomDeDossier} est dans une boucle de dossiers : ${boucle.sort().join(", ")}`);
  if (fautes.length) {
    console.log("Dépendances refusées :\n  " + fautes.join("\n  "));
    process.exit(1);
  }
  console.log(
    `Dépendances : aucun emploi au chargement dans une boucle ; plus grande boucle ${RESULTATS.boucles[0] || 0} (plafond ${PLAFOND_BOUCLE}) ; ` +
      `aucune écriture dans un autre module hors les ${ECRITURES_TOLEREES.length} exceptions nommées ; ${HORS_BOUCLE.length} dossiers hors de toute boucle de dossiers.`
  );
  process.exit(0);
}
const i = process.argv.indexOf("--liens");
if (i > 0) {
  const module = process.argv[i + 1];
  if (!ANALYSES[module]) {
    console.error("Module inconnu :", module);
    process.exit(1);
  }
  console.log(`${module} emploie :`);
  for (const origine of [...liens.get(module)].sort())
    console.log(
      "  ",
      origine,
      ":",
      Object.keys(ANALYSES[module].refs)
        .filter(nom => proprio[nom] === origine)
        .sort()
        .join(", "),
      liensCharge.get(module).has(origine) ? "(au chargement)" : ""
    );
  console.log(`${module} est employé par :`);
  for (const autre of MODULES.filter(autre => liens.get(autre).has(module)))
    console.log(
      "  ",
      autre,
      ":",
      Object.keys(ANALYSES[autre].refs)
        .filter(nom => proprio[nom] === module)
        .sort()
        .join(", ")
    );
  process.exit(0);
}
console.log(
  `${RESULTATS.modules} modules, ${RESULTATS.noms} noms au premier niveau (${RESULTATS.nomsEnDouble.length} en double, ${RESULTATS.nomsJamaisEmployesAilleurs} jamais employés hors de leur module)`
);
console.log(
  `${RESULTATS.liens} liens entre modules, dont ${RESULTATS.liensAuChargement} au chargement (${RESULTATS.liensAuChargementDansUneBoucle.length} dans une boucle)`
);
console.log(
  `Boucles : ${RESULTATS.boucles.join(", ") || "aucune"} modules ; ${RESULTATS.modulesHorsBoucle} modules hors de toute boucle`
);
console.log(
  `Écritures hors module : ${RESULTATS.nomsEcritsParUnAutreModule.length} sur un nom, ${RESULTATS.membresEcritsHorsModule} sur un membre`
);
console.log(
  `Couches proposées : socle ${RESULTATS.couches.socle}, fonctions ${RESULTATS.couches.fonctions}, haut ${RESULTATS.couches.haut} ; ` +
    `liens du socle vers le reste : ${RESULTATS.couches.liensDuSocleVersLeReste.length} ; ` +
    `liens vers le haut : ${RESULTATS.couches.liensVersLeHaut.length} ; plus grande boucle des fonctions seules : ${RESULTATS.couches.bouclesDesFonctionsSeules[0] || 0}`
);
