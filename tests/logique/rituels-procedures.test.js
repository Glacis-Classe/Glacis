// couvre: rituels/procedures-calcul.js
/* Procédures du calcul mental (« Comment je fais ? ») : le choix de la procédure par niveau (la GS a les siennes, dites
   avec les doigts ; les autres niveaux partagent la même), chaque objectif proposé par la progression a la sienne,
   complète, et chaque exemple en étapes tombe juste (le résultat de la dernière étape est celui du calcul). */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { RIT_ANNEE } from "../../src/rituels/progression-banque.js";
import { procedureDe } from "../../src/rituels/procedures-calcul.js";

const NIVEAUX_TESTES = ["GS", "CP", "CE1", "CE2", "CM1", "CM2"];
const SANS_OBJECTIF = ["moins9", "fois9", "fois11", "fois20", "fois50", "diviser5", "diviser10", "pourcentages"];

/* les objectifs de calcul proposés pour un niveau, toutes périodes, sans « Choisir et comparer » (le répertoire) */
const objectifsDu = niveau => [...new Set(RIT_ANNEE[niveau].calcul.flat())].filter(id => id !== "strategie");

/* un nombre écrit à la française (« 1 000 », « 0,35 ») en nombre */
const lireNombre = texte => Number(texte.replace(/\s/g, "").replace(",", "."));

/* le résultat d'un calcul « a + b », « a − b », « a × b », « a ÷ b » ou « a + … = c », ou null pour une autre forme */
const resultatDu = calcul => {
  const nombre = "(\\d[\\d ]*(?:,\\d+)?)",
    trou = new RegExp(`^${nombre} \\+ … = ${nombre}$`).exec(calcul);
  if (trou) return lireNombre(trou[2]) - lireNombre(trou[1]);
  const operation = new RegExp(`^${nombre} ([+−×÷]) ${nombre}$`).exec(calcul);
  if (!operation) return null;
  const [gauche, droite] = [lireNombre(operation[1]), lireNombre(operation[3])];
  return { "+": gauche + droite, "−": gauche - droite, "×": gauche * droite, "÷": gauche / droite }[operation[2]];
};

bloc("procédures : choix par niveau (la GS a les siennes, les autres niveaux partagent la même)", () => {
  vrai(procedureDe("doubles", "GS").dire.includes("doigts"), "GS : les doubles avec les doigts");
  egal(procedureDe("doubles", "CP").dire.includes("doigts"), false, "CP : pas de doigts");
  egal(procedureDe("doubles", "CE1"), procedureDe("doubles", "CP"), "CE1 et CP : la même procédure");
  egal(procedureDe("plus10", "GS"), procedureDe("plus10", "CP"), "GS sans procédure propre : la commune");
  egal(procedureDe("inconnu", "CP"), null, "objectif inconnu : rien");
  egal(procedureDe("strategie", "CP"), null, "« Choisir et comparer » : pas de procédure (le répertoire)");
  vrai(procedureDe("quasidoubles", "CP").regarde.includes("presque-double"), "le mot de la formation : presque-double");
});

bloc("procédures : chaque objectif proposé par la progression a une procédure complète", () => {
  NIVEAUX_TESTES.forEach(niveau =>
    objectifsDu(niveau).forEach(id => {
      const procedure = procedureDe(id, niveau);
      vrai(procedure, `${niveau} › ${id} : une procédure`);
      if (!procedure) return;
      vrai(procedure.regarde && procedure.dire, `${niveau} › ${id} : ce que je regarde et la phrase à dire`);
      vrai(procedure.etapes.length >= 2, `${niveau} › ${id} : au moins deux étapes`);
      egal(procedure.dire.split("*").length % 2, 1, `${niveau} › ${id} : astérisques par paires`);
    })
  );
  SANS_OBJECTIF.forEach(id => vrai(procedureDe(id, "CM2")?.nom, `${id} : sans objectif, mais avec son nom`));
});

bloc("procédures : les barres et les cubes dessinés arrivent au résultat de l'exemple", () => {
  const ids = [...new Set(NIVEAUX_TESTES.flatMap(objectifsDu))];
  const dessinees = ids.map(id => [id, procedureDe(id, "CP")]).filter(([, procedure]) => procedure?.dessin?.dizaines);
  dessinees.forEach(([id, { dessin, etapes }]) => {
    const { dizaines, unites, ajoutees = 0, retirees = 0, unitesAjoutees = 0, unitesRetirees = 0 } = dessin.dizaines,
      dessine = (dizaines + ajoutees - retirees) * 10 + unites + unitesAjoutees - unitesRetirees;
    egal(dessine, lireNombre(etapes.at(-1)[0]), `${id} : ${etapes[0][0]}`);
  });
  vrai(dessinees.length >= 6, `au moins six dessins en barres et cubes (${dessinees.length})`);
});

bloc("procédures : chaque exemple tombe juste (dernière étape = résultat du calcul)", () => {
  const ids = [...new Set([...NIVEAUX_TESTES.flatMap(objectifsDu), ...SANS_OBJECTIF])];
  let verifies = 0;
  ["GS", "CP"].forEach(niveau =>
    ids.forEach(id => {
      const procedure = procedureDe(id, niveau),
        attendu = procedure && resultatDu(procedure.etapes[0][0]);
      if (attendu === null || !procedure) return;
      verifies += 1;
      const dernier = lireNombre(procedure.etapes.at(-1)[0]);
      vrai(
        Math.abs(dernier - attendu) < 1e-9,
        `${niveau} › ${id} : ${procedure.etapes[0][0]} = ${attendu}, pas ${dernier}`
      );
    })
  );
  vrai(verifies >= 30, `au moins 30 exemples vérifiés (${verifies})`);
});
