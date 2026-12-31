// couvre: tableaux/operations-limites.js tableaux/operations-posees.js tableaux/operations-posees-addition.js tableaux/operations-posees-soustraction.js
// couvre: tableaux/operations-posees-multiplication.js tableaux/operations-posees-division.js
/* Les opérations posées, au hasard : des entiers et des décimaux, du plus simple au plus long. Ou bien Glacis refuse, avec une
   phrase ; ou bien le résultat lu dans la grille, case par case, est le résultat juste, chaque case ne contient qu'un chiffre ou un
   signe, et aucune phrase n'a de mot qui manque. Les résultats attendus sont calculés à part, sur des nombres entiers exacts
   (BigInt), jamais avec le code qu'on vérifie. */
import "./page-vide.mjs";
import { auHasard } from "./au-hasard.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Prefs } from "../../src/coeur/preferences.js";
import { OpsTab } from "../../src/tableaux/operations.js";

const CHIFFRE_OU_SIGNE = /^(\d|[+−×])?$/;

/** Le nombre écrit sur une ligne de la grille : ses chiffres (une classe, pas l'autre), et combien sont après la virgule. */
function nombreSurLaLigne(plan, ligne, classe, pasCelleLa) {
  const colonnes = Object.keys(plan.lignes[ligne].cases)
      .map(Number)
      .filter(colonne => plan.lignes[ligne].cases[colonne].cls.split(" ").includes(classe))
      .filter(colonne => !plan.lignes[ligne].cases[colonne].cls.split(" ").includes(pasCelleLa))
      .sort((gauche, droite) => gauche - droite),
    derniere = colonnes.at(-1),
    virgule = plan.deco.find(trait => trait.type === "virg" && trait.ligne === ligne);
  egal(
    colonnes,
    Array.from({ length: colonnes.length }, (_, rang) => derniere - colonnes.length + 1 + rang),
    "un trou"
  );
  return {
    chiffres: BigInt(colonnes.map(colonne => plan.lignes[ligne].cases[colonne].texte).join("")),
    apresLaVirgule: virgule ? derniere - virgule.colonne : 0,
  };
}
/** « 12,5 » → { chiffres: 125n, k: 1 }. */
const exact = texte => ({ chiffres: BigInt(texte.replace(",", "")), k: texte.split(",")[1]?.length || 0 });
/** Le même nombre avec k chiffres après la virgule. */
const avecDecimales = (nombre, k) => nombre.chiffres * 10n ** BigInt(k - nombre.k);

/** Ce que doit donner chaque opération, et sur quelle ligne le lire. */
function verifierLeResultat(operation, plan, premier, second) {
  if (operation === "div") return verifierLaDivision(plan, premier, second);
  const k = operation === "mul" ? premier.k + second.k : Math.max(premier.k, second.k),
    juste = {
      add: () => avecDecimales(premier, k) + avecDecimales(second, k),
      cas: () => avecDecimales(premier, k) - avecDecimales(second, k),
      comp: () => avecDecimales(premier, k) - avecDecimales(second, k),
      mul: () => premier.chiffres * second.chiffres,
    }[operation]();
  egal(nombreSurLaLigne(plan, plan.lignes.length - 1, "res"), { chiffres: juste, apresLaVirgule: k });
}
/** La division : le dividende posé est celui qu'on a tapé (des zéros s'ajoutent après la virgule) ; le quotient lu sous la
 *  potence, et le reste, le redonnent. */
function verifierLaDivision(plan, dividende, diviseur) {
  const pose = nombreSurLaLigne(plan, 0, "don", "dv"),
    decimalesPosees = Math.max(pose.apresLaVirgule, dividende.k);
  egal(
    pose.chiffres * 10n ** BigInt(decimalesPosees - pose.apresLaVirgule),
    avecDecimales(dividende, decimalesPosees),
    "le dividende posé"
  );
  const quotient = nombreSurLaLigne(plan, 1, "quo"),
    k = Math.max(quotient.apresLaVirgule, dividende.k),
    entier = diviseur.chiffres / 10n ** BigInt(diviseur.k),
    produit = quotient.chiffres * 10n ** BigInt(k - quotient.apresLaVirgule) * entier,
    reste = avecDecimales(dividende, k) - produit;
  egal(quotient.apresLaVirgule, plan.k, "la virgule du quotient");
  egal(BigInt(plan.resultat), quotient.chiffres);
  egal(BigInt(plan.reste) * 10n ** BigInt(k - Math.max(plan.k, plan.resultat ? 0 : dividende.k)), reste, "le reste");
  vrai(reste >= 0n && reste < entier * 10n ** BigInt(k - plan.k), "le reste est plus petit que le diviseur");
}
/** Tout ce que montre l'opération, cases et phrases. */
function verifierLesTextes(plan) {
  for (const { cases } of plan.lignes)
    for (const [colonne, { texte, sup }] of Object.entries(cases)) {
      vrai(CHIFFRE_OU_SIGNE.test(texte) && (!sup || sup.texte === "1"), `case « ${texte} »`);
      vrai(+colonne >= 0 && +colonne < plan.C, `case hors de la grille : colonne ${colonne}`);
    }
  for (const phrase of [...plan.etapes, plan.titre, plan.egalite || ""])
    vrai(!/undefined|NaN|null|Infinity|\brang \d|e\+/.test(phrase), phrase);
}
/** Un nombre au hasard : quelques chiffres, une virgule une fois sur deux, plus de trois décimales une fois sur dix. */
function nombreAuHasard({ hasard, entier, choisir }, chiffresAuPlus) {
  const chiffres = nombre => Array.from({ length: nombre }, () => choisir([..."0001234567899"])).join(""),
    avant = String(+chiffres(entier(1, chiffresAuPlus)));
  if (hasard() < 0.5) return avant;
  return `${avant},${chiffres(hasard() < 0.1 ? entier(4, 6) : entier(1, 3))}`;
}
/** Pose une opération comme l'écran le fait ; rend l'opération posée, ou la raison du refus. */
function poser(reglages) {
  Prefs.ecrire({ tableau: { ops: { liste: [reglages] } } });
  return OpsTab.construireOp();
}

bloc(
  "au hasard : le résultat posé est juste, chaque case n'a qu'un chiffre, ou l'opération est refusée par une phrase",
  () => {
    const poses = { add: 0, cas: 0, comp: 0, mul: 0, div: 0 };
    auHasard(6000, sort => {
      const operation = sort.choisir(Object.keys(poses)),
        premier = nombreAuHasard(sort, 9),
        chiffresDuSecond = operation === "mul" ? 4 : 9,
        second = operation === "div" ? String(sort.entier(0, 120)) : nombreAuHasard(sort, chiffresDuSecond),
        reglages = { operation, premier, second, posees: sort.hasard() < 0.5, decimalesDuQuotient: sort.entier(0, 3) },
        plan = poser(reglages),
        cas = `${premier} ${operation} ${second} (quotient à ${reglages.decimalesDuQuotient} décimales)`;
      try {
        if (plan.erreur) return vrai(/^[A-ZÉÀ].*\.$/.test(plan.erreur), plan.erreur);
        poses[operation]++;
        verifierLesTextes(plan);
        verifierLeResultat(operation, plan, exact(premier), exact(second));
      } catch (erreur) {
        throw new Error(`${cas} : ${erreur.message}`, { cause: erreur });
      }
    });
    if (!process.env.HASARD_TIRAGES) vrai(Math.min(...Object.values(poses)) > 300, JSON.stringify(poses));
  }
);
bloc("ce qui dépasse le programme est refusé ; ce qui y est, jamais", () => {
  const refus = (operation, premier, second) => poser({ operation, premier, second }).erreur || "";
  vrai(/trois chiffres après la virgule/.test(refus("add", "1,23456", "2,3")));
  vrai(/plus petits qu'un milliard/.test(refus("add", "1000000000", "1")));
  vrai(/trop long à poser/.test(refus("mul", "999999999", "9999")));
  vrai(/le premier nombre doit être le plus grand/.test(refus("cas", "2,5", "2,51")));
  vrai(/diviser par 0/.test(refus("div", "12", "0")) && /nombre entier/.test(refus("div", "12", "2,5")));
  egal(
    [
      ["add", "999999999", "999999999"],
      ["add", "999999,999", "0,001"],
      ["cas", "100000,001", "0,002"],
      ["mul", "999999,999", "999"],
      ["mul", "1,234", "2,345"],
      ["div", "999999,999", "999"],
      ["div", "12", "4,0"],
    ].map(calcul => refus(...calcul)),
    Array(7).fill("")
  );
});
bloc(
  "multiplier par des milliers : les trois zéros sont écrits au rang des unités, des dizaines et des centaines",
  () => {
    const { etapes } = poser({ operation: "mul", premier: "1234", second: "1111" }),
      zeros = etapes.filter(phrase => phrase.includes("j'écris d'abord")).map(phrase => phrase.split("au rang ")[1]);
    egal(zeros, ["des unités.", "des unités et des dizaines.", "des unités, des dizaines et des centaines."]);
  }
);
