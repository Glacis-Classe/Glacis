/* Dépendances exactes entre les modules de src/ (audit de lisibilité).

       npm install                      une fois (outils de contrôle : acorn, eslint-scope, estraverse ; voir package.json)
       node build/dependances.mjs       affiche le résumé et écrit build/dependances-mesures.json
       node build/dependances.mjs --liens journee/rendu.js     ce que ce module emploie, et qui l'emploie

   Contrairement à build/lisibilite.py (repérage par motifs), chaque module est lu par un véritable analyseur JavaScript :
   les chiffres sont exacts. La construction de la page (build/construire.py) n'a pas besoin de cet outil.

   Pour chaque module :
   - les noms qu'il déclare au premier niveau (const, let, function, class) : tous visibles de tous les autres modules ;
   - les noms qu'il emploie sans les déclarer : ceux d'un autre module (un lien), ou ceux du navigateur ;
   - si l'emploi a lieu AU CHARGEMENT du module (hors de toute fonction : l'autre module doit être placé avant dans
     build/modules.txt) ou seulement À L'APPEL (dans une fonction : l'ordre n'importe pas) ;
   - s'il ÉCRIT dans un nom d'un autre module (X = …), dans un de ses membres (X.m = …) ou le complète (Object.assign(X, …)).

   Puis, sur l'ensemble : les boucles (modules qui dépendent les uns des autres en rond), et la place de chaque module
   dans les couches proposées par l'audit (socle ← fonctions ← accompagnement et démarrage). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import { analyze } from "eslint-scope";
import estraverse from "estraverse";
import { sansImportExport } from "./modules-standard.mjs";
import { boucles } from "./boucles.mjs";

/* --racine DOSSIER : lit build/modules.txt et src/ d'un autre dépôt (tests/controleurs.mjs : dépôts minuscules de contrôle) */
const iRacine = process.argv.indexOf("--racine");
const RACINE =
  iRacine > 0
    ? path.resolve(process.argv[iRacine + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MODULES = fs
  .readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8")
  .split("\n")
  .map(l => l.trim())
  .filter(l => l.endsWith(".js") && !l.startsWith("#"));
const dossier = m => m.split("/")[0];

/* Les trois couches (docs/REGLES_DU_CODE.md § 2) : le socle (coeur/), les fonctions, et le haut : l'accompagnement et
   le démarrage (accompagnement/, demarrage/ ; jusqu'au lot 3, ces modules étaient rangés dans coeur/). */
const HAUT_DOSSIERS = new Set(["accompagnement", "demarrage"]);
const HAUT = new Set(MODULES.filter(m => HAUT_DOSSIERS.has(dossier(m))));
const estSocle = m => dossier(m) === "coeur";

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

/** Pour chaque nom déclaré au premier niveau du module, sa sorte : « const », « let », « function », « class »… */
function sortesDeDeclarations(portee) {
  const sortes = {};
  for (const variable of portee.variables) {
    const definition = variable.defs[0];
    if (!definition) continue;
    if (definition.type === "Variable") sortes[variable.name] = definition.parent.kind;
    else if (definition.type === "FunctionName") sortes[variable.name] = "function";
    else if (definition.type === "ClassName") sortes[variable.name] = "class";
    else sortes[variable.name] = definition.type;
  }
  return sortes;
}

/** Les écritures d'un membre d'un autre module faites à partir d'une référence : X.m = …, X[m] = …, X.m.n = …, X.m++,
    delete X.m, X.m.push(…), X.m.add(…), et Object.assign(X, …). Liste de phrases brèves (« m », « m.… », « m.push() »). */
function membresEcritsParReference(reference, parent) {
  const ecrits = [];
  const identifiant = reference.identifier;
  const pere = parent.get(identifiant);
  const grandPere = pere && parent.get(pere);
  if (pere?.type === "MemberExpression" && pere.object === identifiant) {
    const nomDuMembre = pere.computed ? "[…]" : pere.property.name;
    if (
      (grandPere?.type === "AssignmentExpression" && grandPere.left === pere) ||
      grandPere?.type === "UpdateExpression" ||
      (grandPere?.type === "UnaryExpression" && grandPere.operator === "delete")
    )
      ecrits.push(nomDuMembre);
    else if (grandPere?.type === "MemberExpression" && grandPere.object === pere) {
      const arrierePere = parent.get(grandPere);
      if (
        (arrierePere?.type === "AssignmentExpression" && arrierePere.left === grandPere) ||
        arrierePere?.type === "UpdateExpression"
      )
        ecrits.push(nomDuMembre + ".…");
      else if (
        arrierePere?.type === "CallExpression" &&
        arrierePere.callee === grandPere &&
        !grandPere.computed &&
        METHODES_QUI_MODIFIENT.has(grandPere.property.name)
      )
        ecrits.push(nomDuMembre + "." + grandPere.property.name + "()");
    }
  }
  if (
    pere?.type === "CallExpression" &&
    pere.arguments[0] === identifiant &&
    pere.callee.type === "MemberExpression" &&
    pere.callee.object.name === "Object" &&
    pere.callee.property.name === "assign"
  )
    ecrits.push("(Object.assign)");
  return ecrits;
}

/** Les noms que le module emploie sans les déclarer : pour chacun, combien d'emplois, d'écritures, d'emplois au
    chargement, et quels membres il écrit. « auChargement » dit si une portée s'exécute au chargement du module : aucune
    fonction entre elle et le premier niveau, sauf une fonction appelée sur place — (() => { … })(). */
function emploisSansDeclaration(portee, parent, sortes) {
  const appeleeSurPlace = fonction => {
    const pere = parent.get(fonction);
    return pere && pere.type === "CallExpression" && pere.callee === fonction;
  };
  const auChargement = etendue => {
    for (let courante = etendue; courante && courante !== portee; courante = courante.upper)
      if (courante.type === "function" && !appeleeSurPlace(courante.block)) return false;
    return true;
  };
  const emplois = {};
  for (const reference of portee.through) {
    const nom = reference.identifier.name;
    if (nom in sortes) continue;
    const fiche = (emplois[nom] ||= { emplois: 0, ecritures: 0, auChargement: 0, membresEcrits: [] });
    fiche.emplois++;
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

/** Lit un module : { decl (ses noms de premier niveau et leur sorte), refs (ce qu'il emploie sans le déclarer), parties }.
    Étapes : le texte sans import / export, l'arbre et le parent de chaque nœud, les portées, puis les trois relevés. */
function analyser(m) {
  /* le texte mis dans la page, sans les import / export : l'analyse retrouve les liens d'après les emplois réels,
     puis --verifier compare ces liens aux import écrits */
  const code = sansImportExport(fs.readFileSync(path.join(RACINE, "src", m), "utf8"), m);
  const ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "script", ranges: true, locations: true });
  const parent = new Map();
  estraverse.traverse(ast, {
    enter(n, p) {
      parent.set(n, p);
    },
    fallback: "iteration",
  });
  const portee = analyze(ast, {
    ecmaVersion: 2022,
    sourceType: "script",
    optimistic: true,
    fallback: "iteration",
  }).globalScope;
  const decl = sortesDeDeclarations(portee);
  const refs = emploisSansDeclaration(portee, parent, decl);
  return { decl, refs, parties: objetsCompletesParPartie(ast) };
}

const A = Object.fromEntries(MODULES.map(m => [m, analyser(m)]));
const proprio = {};
const doubles = [];
for (const m of MODULES)
  for (const nom of Object.keys(A[m].decl)) {
    if (nom in proprio) doubles.push(nom);
    else proprio[nom] = m;
  }
const liens = new Map(MODULES.map(m => [m, new Set()])),
  liensCharge = new Map(MODULES.map(m => [m, new Set()]));
/* Les objets dont les parties peuvent écrire les membres (exemption de « chacun chez soi », lot 6, limitée à cette liste le
   26 novembre 2026) : l'Atelier, dont tout l'état (cur, sel, zoom, doc, FL…) est lu et écrit par sept fichiers. Les
   autres objets écrits en parties (Tableau, Resultats, Applis…) passent par X.declarerPartie({…}) et n'écrivent aucun
   membre à la main : un nouvel objet qui voudrait l'exemption doit s'inscrire ici, donc être relu (docs/REGLES_DU_CODE.md,
   « Chacun chez soi »). Piste : sortir l'état de l'Atelier dans un objet que ses parties appellent, puis vider la liste. */
const OBJETS_A_ETAT_PARTAGE = ["Atelier"];
const nomsEcrits = [],
  membresEcrits = [],
  emploisParNom = {};
for (const m of MODULES)
  for (const [nom, e] of Object.entries(A[m].refs)) {
    const p = proprio[nom];
    if (!p) continue;
    liens.get(m).add(p);
    emploisParNom[nom] = (emploisParNom[nom] || 0) + 1;
    if (e.auChargement) liensCharge.get(m).add(p);
    if (e.ecritures) nomsEcrits.push({ nom, de: p, par: m, fois: e.ecritures });
    /* une partie de X écrit les membres de X : c'est le même objet, écrit en plusieurs fichiers (lot 6), mais seulement
       pour les objets de OBJETS_A_ETAT_PARTAGE */
    if (!(A[m].parties.has(nom) && OBJETS_A_ETAT_PARTAGE.includes(nom)))
      for (const k of e.membresEcrits) membresEcrits.push({ objet: nom, membre: k, de: p, par: m });
  }
const rang = Object.fromEntries(MODULES.map((m, i) => [m, i]));
const somme = carte => [...carte.values()].reduce((t, s) => t + s.size, 0);
const fonctions = MODULES.filter(m => !estSocle(m) && !HAUT.has(m));
const compte = l => Object.entries(l.reduce((t, x) => ((t[x] = (t[x] || 0) + 1), t), {})).sort((a, b) => b[1] - a[1]);

const R = {
  modules: MODULES.length,
  noms: Object.keys(proprio).length,
  nomsEnDouble: doubles,
  nomsJamaisEmployesAilleurs: Object.keys(proprio).filter(n => !emploisParNom[n]).length,
  liens: somme(liens),
  liensAuChargement: somme(liensCharge),
  liensAuChargementVersUnModulePlaceApres: MODULES.flatMap(m =>
    [...liensCharge.get(m)].filter(o => rang[o] > rang[m]).map(o => `${m} → ${o}`)
  ),
  boucles: boucles(MODULES, liens).map(c => c.length),
  modulesHorsBoucle: MODULES.length - boucles(MODULES, liens).reduce((t, c) => t + c.length, 0),
  nomsEcritsParUnAutreModule: nomsEcrits,
  membresEcritsHorsModule: membresEcrits.length,
  membresEcritsParObjet: compte(membresEcrits.map(x => `${x.objet} (${x.de})`)),
  couches: {
    socle: MODULES.filter(estSocle).length,
    fonctions: fonctions.length,
    haut: HAUT.size,
    liensDuSocleVersLeReste: MODULES.filter(estSocle).flatMap(m =>
      [...liens.get(m)].filter(o => !estSocle(o)).map(o => `${m} → ${o}`)
    ),
    liensVersLeHaut: MODULES.filter(m => !HAUT.has(m)).flatMap(m =>
      [...liens.get(m)].filter(o => HAUT.has(o)).map(o => `${m} → ${o}`)
    ),
    bouclesDuSocleSeul: boucles(MODULES.filter(estSocle), liens).map(c => c.sort()),
    bouclesDesFonctionsSeules: boucles(fonctions, liens).map(c => c.length),
    bouclesParDossier: Object.fromEntries(
      [...new Set(fonctions.map(dossier))].map(d => [
        d,
        boucles(
          fonctions.filter(m => dossier(m) === d),
          liens
        ).map(c => c.length),
      ])
    ),
  },
  liensEntreDossiers: compte(
    MODULES.flatMap(m =>
      [...liens.get(m)].filter(o => dossier(o) !== dossier(m)).map(o => `${dossier(m)} → ${dossier(o)}`)
    )
  ),
  parModule: Object.fromEntries(
    MODULES.map(m => [
      m,
      {
        emploie: [...liens.get(m)].sort(),
        auChargement: [...liensCharge.get(m)].sort(),
        employePar: MODULES.filter(x => liens.get(x).has(m)).length,
        offre: Object.keys(A[m].decl).filter(n => emploisParNom[n]).length,
        declare: Object.keys(A[m].decl).length,
      },
    ])
  ),
};

/* --verifier (npm run verifier:code, depuis le lot 3 de la restructuration) : deux cliquets.
   1. Aucun emploi AU CHARGEMENT d'un module placé après dans build/modules.txt : un tel emploi échouerait (nom pas encore
      défini). Depuis le lot 13, la liste est l'ordre réel où esbuild exécute les modules (build/fabriquer.mjs le vérifie) ;
      esbuild exécute toujours un module après ceux qu'il importe, sauf dans une boucle, où ce contrôle reste le seul
      garde-fou. C'est aussi la règle des inscriptions : le registre (vues, dock, visites…) est placé avant les modules qui
      s'y inscrivent.
   2. La plus grande boucle ne grandit pas : PLAFOND_BOUCLE ne fait que DESCENDRE (78 au lot 3, 72 au lot 5, 71 au lot 6, 69 au lot 7, 56 au lot 8, 46 au lot 9, 37 au lot 10, 15 ensuite (la boucle des rituels), 4 en décembre 2026 : l'onglet des rituels n'importe plus les rituels ; docs/AUDIT_LISIBILITE.md).
   3. Aucune écriture dans un nom ou dans l'objet d'un autre module (lot 4), sauf les parties de l'Atelier : cet objet, écrit
      en plusieurs fichiers par Atelier.declarerPartie({…}) (lot 6), reste un seul objet, que ses parties écrivent
      (OBJETS_A_ETAT_PARTAGE ; les autres objets en parties n'écrivent aucun membre à la main).
   4. Les dossiers de HORS_BOUCLE (lot 11) ne sont dans aucune boucle de dossiers : en suivant les liens d'un dossier à
      l'autre, aucun d'eux ne revient à lui-même. La liste ne fait que grandir ; elle compte tous les dossiers quand il
      n'y a plus de boucle entre dossiers (docs/REGLES_DU_CODE.md, « Aucune boucle entre dossiers ») : c'est le cas depuis le
      lot 12 (les dix-huit dossiers de src/). */
const PLAFOND_BOUCLE = 4;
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
  const ds = [...new Set(MODULES.map(dossier))],
    L = new Map(ds.map(d => [d, new Set()]));
  for (const m of MODULES)
    for (const p of liens.get(m)) if (dossier(p) !== dossier(m)) L.get(dossier(m)).add(dossier(p));
  return boucles(ds, L);
}
if (process.argv.includes("--verifier")) {
  const fautes = [
    ...R.liensAuChargementVersUnModulePlaceApres.map(l => "emploi au chargement d'un module placé après : " + l),
  ];
  if ((R.boucles[0] || 0) > PLAFOND_BOUCLE)
    fautes.push(`plus grande boucle : ${R.boucles[0]} modules, plafond ${PLAFOND_BOUCLE}`);
  /* 3. Chacun chez soi (depuis le lot 4) : aucun module n'écrit dans un nom ni dans l'objet d'un autre module ; il
        appelle une fonction publique du propriétaire (declarerDonnee, retablir, declarerPartie…). */
  for (const x of R.nomsEcritsParUnAutreModule) fautes.push(`${x.par} écrit ${x.nom} (de ${x.de})`);
  for (const x of membresEcrits) fautes.push(`${x.par} écrit ${x.objet}.${x.membre} (de ${x.de})`);
  /* 4. Les dossiers sortis des boucles n'y reviennent pas (depuis le lot 11). */
  for (const b of bouclesDeDossiers())
    for (const d of b.filter(x => HORS_BOUCLE.includes(x)))
      fautes.push(`le dossier ${d} est dans une boucle de dossiers : ${b.sort().join(", ")}`);
  if (fautes.length) {
    console.log("Dépendances refusées :\n  " + fautes.join("\n  "));
    process.exit(1);
  }
  console.log(
    `Dépendances : aucun emploi au chargement d'un module placé après ; plus grande boucle ${R.boucles[0] || 0} (plafond ${PLAFOND_BOUCLE}) ; aucune écriture dans un autre module ; ${HORS_BOUCLE.length} dossiers hors de toute boucle de dossiers.`
  );
  process.exit(0);
}
const i = process.argv.indexOf("--liens");
if (i > 0) {
  const m = process.argv[i + 1];
  if (!A[m]) {
    console.error("Module inconnu :", m);
    process.exit(1);
  }
  console.log(`${m} emploie :`);
  for (const o of [...liens.get(m)].sort())
    console.log(
      "  ",
      o,
      ":",
      Object.keys(A[m].refs)
        .filter(n => proprio[n] === o)
        .sort()
        .join(", "),
      liensCharge.get(m).has(o) ? "(au chargement)" : ""
    );
  console.log(`${m} est employé par :`);
  for (const x of MODULES.filter(x => liens.get(x).has(m)))
    console.log(
      "  ",
      x,
      ":",
      Object.keys(A[x].refs)
        .filter(n => proprio[n] === m)
        .sort()
        .join(", ")
    );
  process.exit(0);
}
fs.writeFileSync(path.join(RACINE, "build", "dependances-mesures.json"), JSON.stringify(R, null, 1), "utf8");
console.log(
  `${R.modules} modules, ${R.noms} noms au premier niveau (${R.nomsEnDouble.length} en double, ${R.nomsJamaisEmployesAilleurs} jamais employés hors de leur module)`
);
console.log(
  `${R.liens} liens entre modules, dont ${R.liensAuChargement} au chargement (${R.liensAuChargementVersUnModulePlaceApres.length} vers un module placé après)`
);
console.log(
  `Boucles : ${R.boucles.join(", ") || "aucune"} modules ; ${R.modulesHorsBoucle} modules hors de toute boucle`
);
console.log(
  `Écritures hors module : ${R.nomsEcritsParUnAutreModule.length} sur un nom, ${R.membresEcritsHorsModule} sur un membre`
);
console.log(
  `Couches proposées : socle ${R.couches.socle}, fonctions ${R.couches.fonctions}, haut ${R.couches.haut} ; liens du socle vers le reste : ${R.couches.liensDuSocleVersLeReste.length} ; liens vers le haut : ${R.couches.liensVersLeHaut.length} ; plus grande boucle des fonctions seules : ${R.couches.bouclesDesFonctionsSeules[0] || 0}`
);
console.log("Mesures écrites : build/dependances-mesures.json");
