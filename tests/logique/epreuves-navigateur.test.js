// couvre: coeur/stockage.js coeur/stockage-ecritures.js coeur/stockage-navigateur.js
/* Ce que garde le navigateur quand le dossier refuse une écriture, ou quand Glacis se ferme : gardé veut dire vraiment
   gardé, la copie la plus récente revient, et quand rien n'a pu être gardé, l'enseignant le sait. */
import { baseDuNavigateur, remplirLeNavigateur } from "./base-en-memoire.mjs";
import {
  COUPURE,
  Dossier,
  Store,
  allumerGlacis,
  eteindreGlacis,
  messages,
  photo,
  surveiller,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { evenementDeLaFenetre } from "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { CopieEnBase, DossierRetenu, HorsLigne } from "../../src/coeur/stockage-navigateur.js";
import { declarerDonnee } from "../../src/coeur/stockage.js";

declarerDonnee("grosse", "essais/grosse.json", { fiches: [] }, { gros: true });
/** Une grosse donnée reconnaissable, trop longue pour un navigateur presque plein. */
const grosse = nom => ({ fiches: [nom], image: "x".repeat(500) });
const petite = nom => ({ fiches: [nom] });
/** Un navigateur et une base neufs. */
function navigateurNeuf() {
  remplirLeNavigateur();
  localStorage.clear();
  baseDuNavigateur.contenu.clear();
  baseDuNavigateur.panne = null;
}
/** Une classe branchée dont le dossier refuse les écritures demandées. */
async function classeBranchee(fichiers = {}) {
  navigateurNeuf();
  const vraiDossier = unDossier(fichiers),
    panne = { refuser: null },
    { dossier } = surveiller(vraiDossier, ({ change, chemin }) =>
      change && panne.refuser?.test(chemin)
        ? (panne.erreur ?? new DOMException("plein", "QuotaExceededError"))
        : undefined
    );
  egal(await allumerGlacis(dossier), undefined);
  return { vraiDossier, panne };
}
/** Ferme la fenêtre : dernière copie, puis plus rien ne répond. */
async function fermerLaFenetre(panne) {
  panne.refuser = /./;
  panne.erreur = COUPURE;
  evenementDeLaFenetre("pagehide");
  await new Promise(finie => setTimeout(finie, 30));
}

bloc("base du navigateur : une écriture abandonnée répond « pas gardée », au lieu de ne jamais répondre", async () => {
  navigateurNeuf();
  egal(await DossierRetenu.set("essai", 1), true);
  baseDuNavigateur.panne = "pleine";
  egal(await DossierRetenu.set("essai", 2), false);
  baseDuNavigateur.panne = null;
  egal(await DossierRetenu.get("essai"), 1, "l'ancienne valeur reste");
});

bloc("fermeture, navigateur plein : la grosse donnée passe par la base et revient dans le dossier", async () => {
  const { vraiDossier, panne } = await classeBranchee({ "essais/grosse.json": petite("ancienne") });
  Store.set("grosse", grosse("nouvelle"));
  remplirLeNavigateur(300);
  await fermerLaFenetre(panne);
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Store.get("grosse").fiches, ["nouvelle"]);
  egal(JSON.parse((await photo(vraiDossier))["essais/grosse.json"]).fiches, ["nouvelle"]);
  egal(HorsLigne.liste(), []);
});

for (const fin of ["pleine", "fermée"])
  bloc(
    `fermeture, navigateur plein et base ${fin} : la copie d'avant reste, elle n'est pas effacée pour rien`,
    async () => {
      const { vraiDossier, panne } = await classeBranchee({ "essais/grosse.json": petite("ancienne") });
      panne.refuser = /grosse/;
      Store.set("grosse", petite("premier jet"));
      await Store.vider(); // refusée : copie dans le stockage local
      Store.set("grosse", grosse("second jet"));
      remplirLeNavigateur(300);
      baseDuNavigateur.panne = fin;
      await fermerLaFenetre(panne);
      baseDuNavigateur.panne = null;
      remplirLeNavigateur();
      egal(await allumerGlacis(vraiDossier), undefined);
      egal(Store.get("grosse").fiches, ["premier jet"], "la dernière version gardée, pas celle d'avant le travail");
    }
  );

bloc("fermeture entre les deux : la copie de la base, plus récente, passe devant celle du stockage local", async () => {
  const { vraiDossier, panne } = await classeBranchee({ "essais/grosse.json": petite("ancienne") });
  panne.refuser = /grosse/;
  Store.set("grosse", petite("premier jet"));
  await Store.vider();
  const garde = localStorage.getItem("glacis:grosse");
  vrai(garde, "le premier jet est dans le stockage local");
  Store.set("grosse", grosse("second jet"));
  remplirLeNavigateur(300);
  // la base finit d'écrire, mais la page est fermée avant de le savoir : l'ancienne copie n'a pas été retirée
  const retirer = localStorage.removeItem;
  Object.defineProperty(localStorage, "removeItem", { configurable: true, value() {} });
  await fermerLaFenetre(panne);
  Object.defineProperty(localStorage, "removeItem", { configurable: true, value: retirer });
  remplirLeNavigateur();
  egal(localStorage.getItem("glacis:grosse"), garde);
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Store.get("grosse").fiches, ["second jet"]);
  delete localStorage.removeItem;
});

bloc("écriture refusée et navigateur plein : l'enseignant sait que rien n'est gardé, une seule fois", async () => {
  const { vraiDossier, panne } = await classeBranchee({ "reglages/tirage.json": { passes: [], nombre: 1 } });
  panne.refuser = /tirage/;
  Store.set("tirage", { passes: ["Alice"], nombre: 1 });
  await Store.vider();
  egal(messages.length, 1);
  vrai(messages[0].endsWith("Gardé dans ce navigateur en attendant."), messages[0]);
  remplirLeNavigateur(20);
  for (const prenom of ["Bruno", "Chloé"]) {
    Store.set("tirage", { passes: [prenom], nombre: 1 });
    await Store.vider();
  }
  egal(messages.length, 2, "dit une fois : " + messages.join(" | "));
  vrai(messages[1].includes("Laissez Glacis ouvert"), messages[1]);
  vrai(Store.risqueDePerte(), "le navigateur demande avant de fermer");
  panne.refuser = null;
  for (const cle of Store.aReprendre) Store.attente.add(cle);
  await Store.vider();
  egal(JSON.parse((await photo(vraiDossier))["reglages/tirage.json"]).passes, ["Chloé"], "écrit dès que possible");
  vrai(!Store.risqueDePerte(), "plus rien à perdre");
});

bloc("sans dossier, navigateur plein : dit une fois ; une grosse donnée refusée par la base aussi", async () => {
  navigateurNeuf();
  eteindreGlacis();
  remplirLeNavigateur(20);
  Store.set("tirage", { passes: ["Alice"], nombre: 1 });
  Store.set("tirage", { passes: ["Bruno"], nombre: 1 });
  egal(messages.length, 1, messages.join(" | "));
  vrai(messages[0].includes("dossier"), messages[0]);
  navigateurNeuf();
  eteindreGlacis();
  baseDuNavigateur.panne = "pleine";
  Store.set("grosse", grosse("perdue"));
  await new Promise(finie => setTimeout(finie, 10));
  egal(messages.length, 1);
});

bloc("rien à perdre : une fermeture normale ne demande rien", async () => {
  await classeBranchee({ "reglages/tirage.json": { passes: [], nombre: 1 } });
  vrai(!Store.risqueDePerte());
  Store.set("tirage", { passes: ["Alice"], nombre: 1 });
  vrai(!Store.risqueDePerte(), "la copie tient dans le navigateur");
  egal(JSON.parse(localStorage.getItem("glacis:tirage")).passes, ["Alice"]);
  vrai(HorsLigne.liste().includes("tirage"), "et elle sera versée au prochain démarrage");
});

bloc("la base du navigateur ne se lit pas : la grosse donnée reste à verser, elle n'est pas oubliée", async () => {
  const { vraiDossier, panne } = await classeBranchee({ "essais/grosse.json": petite("ancienne") });
  Store.set("grosse", grosse("nouvelle"));
  remplirLeNavigateur(300);
  await fermerLaFenetre(panne);
  remplirLeNavigateur();
  baseDuNavigateur.panne = "illisible";
  egal(await allumerGlacis(vraiDossier), undefined);
  vrai(HorsLigne.liste().includes("grosse"), "elle attend le prochain démarrage");
  baseDuNavigateur.panne = null;
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(JSON.parse((await photo(vraiDossier))["essais/grosse.json"]).fiches, ["nouvelle"]);
});

bloc("débranché en pleine séance : ce qui attendait d'être écrit revient au branchement suivant", async () => {
  const { vraiDossier, panne } = await classeBranchee({ "reglages/tirage.json": { passes: [], nombre: 1 } });
  Store.set("tirage", { passes: ["Alice"], nombre: 1 });
  remplirLeNavigateur(20); // le navigateur ne peut rien garder : seule la mémoire de cette séance a la donnée
  Dossier.debrancher(new DOMException("parti", "NotFoundError"));
  remplirLeNavigateur();
  panne.refuser = null;
  await Dossier.brancher(vraiDossier);
  egal(Store.get("tirage").passes, ["Alice"], "la mémoire n'est pas remplacée par l'ancien fichier");
  for (const cle of Store.aReprendre) Store.attente.add(cle);
  await Store.vider();
  egal(JSON.parse((await photo(vraiDossier))["reglages/tirage.json"]).passes, ["Alice"]);
});

bloc("réglage changé juste avant que le dossier parte : il s'y écrit tout seul à son retour", async () => {
  const { vraiDossier } = await classeBranchee();
  Store.set("prefs", { ...Store.get("prefs"), essai: "changé" }); // rien n'a encore essayé de l'écrire
  Dossier.debrancher(new DOMException("parti", "NotFoundError"));
  clearTimeout(Store.reprise); // celle d'une épreuve d'avant
  Object.assign(Store, { reprise: null, delaiReprise: 1 });
  await Dossier.brancher(vraiDossier);
  egal(Store.get("prefs").essai, "changé", "la mémoire n'est pas remplacée par l'ancien fichier");
  await new Promise(fin => setTimeout(fin, 20));
  await Store.file;
  egal(JSON.parse((await photo(vraiDossier))["reglages/preferences.json"]).essai, "changé");
});

/** Une grosse donnée passée dans la base (navigateur plein), puis une petite, plus récente, dans le stockage local. */
async function baseEnRetard() {
  const classe = await classeBranchee({ "essais/grosse.json": petite("ancienne") });
  classe.panne.refuser = /grosse/;
  remplirLeNavigateur(300);
  Store.set("grosse", grosse("dans la base"));
  await Store.vider();
  egal(baseDuNavigateur.contenu.get("store:grosse")?.fiches, ["dans la base"]);
  remplirLeNavigateur();
  Store.set("grosse", petite("plus récente"));
  await Store.vider();
  return classe;
}

bloc("la base garde une vieille copie : celle du stockage local, plus récente, passe devant", async () => {
  const { vraiDossier, panne } = await baseEnRetard();
  baseDuNavigateur.contenu.set("store:grosse", grosse("dans la base")); // la base n'a pas pu être vidée
  await fermerLaFenetre(panne);
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Store.get("grosse").fiches, ["plus récente"]);
});

bloc("la base n'a jamais reçu la dernière copie : celle qu'elle a encore n'est pas prise pour elle", async () => {
  const { vraiDossier, panne } = await baseEnRetard();
  baseDuNavigateur.contenu.set("store:grosse", grosse("dans la base"));
  baseDuNavigateur.panne = "fermée";
  remplirLeNavigateur(300);
  Store.set("grosse", grosse("jamais arrivée"));
  await fermerLaFenetre(panne);
  baseDuNavigateur.panne = null;
  remplirLeNavigateur();
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Store.get("grosse").fiches, ["plus récente"], "la dernière vraiment gardée");
});

bloc("la base finit d'écrire après une copie plus récente : elle ne la fait pas disparaître", async () => {
  await classeBranchee({ "essais/grosse.json": petite("ancienne") });
  localStorage.setItem("glacis:grosse", JSON.stringify(petite("premier jet")));
  const lente = CopieEnBase.garder("grosse", grosse("second jet"));
  Store.set("grosse", petite("troisième jet"));
  egal(await Store.copieDeSecours("grosse"), true);
  egal(await lente, true);
  egal(JSON.parse(localStorage.getItem("glacis:grosse")).fiches, ["troisième jet"]);
});

bloc("sans dossier et navigateur plein : dit une fois, et Glacis demande avant de se fermer", async () => {
  navigateurNeuf();
  eteindreGlacis();
  remplirLeNavigateur(20);
  for (const prenom of ["Alice", "Bruno"]) Store.set("tirage", { passes: [prenom], nombre: 1 });
  egal(messages.length, 1, "dit une fois : " + messages);
  vrai(messages[0].includes("sera perdu à la fermeture"), messages[0]);
  vrai(Store.risqueDePerte(), "le navigateur demande avant de fermer");
  remplirLeNavigateur();
  Store.set("tirage", { passes: ["Chloé"], nombre: 1 });
  vrai(!Store.risqueDePerte(), "gardé cette fois");
});

bloc("navigateur qui refuse son stockage : le poste ne se croit pas relié à un dossier", () => {
  navigateurNeuf();
  localStorage.setItem("glacis-dossier", "1");
  egal(Dossier.relie(), true);
  const lire = localStorage.getItem;
  Object.getPrototypeOf(localStorage).getItem = () => {
    throw new DOMException("refusé", "SecurityError");
  };
  try {
    egal(Dossier.relie(), false);
  } finally {
    Object.getPrototypeOf(localStorage).getItem = lire;
  }
});

bloc("mode remplaçant : une écriture refusée se dit, au plus une fois par minute", () => {
  messages.length = 0;
  Store.refusDit = 0;
  Store.refuser("eleves");
  Store.refuser("eleves");
  egal(messages.length, 1);
  Store.refusDit = Date.now() - 61000;
  Store.refuser("eleves");
  egal(messages.length, 2);
});

bloc("le dossier revient et refuse d'écrire : la copie du navigateur, plus juste que la mémoire, reste", async () => {
  /** Le dossier part, un travail s'y ajoute sans lui ; il revient, refuse, puis Glacis se rouvre : ce qu'il contient alors. */
  const apresUnRefus = async (chemin, travailler, pendantLeRefus = () => {}) => {
    const { vraiDossier, panne } = await classeBranchee({ "reglages/eleves.json": { liste: ["Alice"] } }),
      { dir } = Store;
    Dossier.debrancher(new DOMException("parti", "NotFoundError"));
    travailler();
    panne.refuser = {
      /** Refuse ce fichier, et laisse arriver le reste. */
      test(vise) {
        if (vise !== chemin) return false;
        pendantLeRefus();
        return true;
      },
    };
    await Dossier.brancher(dir);
    ModeRemplacant.noter(false);
    await fermerLaFenetre(panne);
    egal(await allumerGlacis(vraiDossier), undefined);
    return JSON.parse((await photo(vraiDossier))[chemin]);
  };
  // la seconde fois, une version de plus n'avait pas tenu dans le navigateur
  for (const sansCopie of [[], ["prefs"]]) {
    const reglages = await apresUnRefus(
      "reglages/preferences.json",
      () => {
        Store.set("prefs", { ...Store.get("prefs"), nomClasse: "CP de l'enseignant" });
        Store.retablir({ sansCopie: new Set(sansCopie) });
        ModeRemplacant.noter(true);
      },
      () => Store.set("prefs", { ...Store.get("prefs"), nomClasse: "essai du remplaçant" })
    );
    egal(reglages.nomClasse, "CP de l'enseignant", sansCopie.join());
  }
  const eleves = await apresUnRefus("reglages/eleves.json", () => {
    // une autre fenêtre, fermée depuis, a ajouté un élève : la mémoire d'ici ne le sait pas
    HorsLigne.ajouter("eleves");
    HorsLigne.garderLeDepart("eleves", JSON.stringify(Store.get("eleves")), false);
    localStorage.setItem("glacis:eleves", JSON.stringify({ liste: ["Alice", "Bruno"] }));
  });
  egal(eleves.liste, ["Alice", "Bruno"]);
});
