// couvre: coeur/stockage.js coeur/stockage-ecritures.js coeur/stockage-fichiers.js coeur/stockage-postes.js
/* Coupures : l'ordinateur s'éteint, ou la fenêtre se ferme, pendant une écriture ou un branchement, avant chaque
   changement du dossier l'un après l'autre. Glacis rouvert, chaque donnée dit ce qu'elle disait avant ou ce qu'elle dit
   après, jamais ni l'une ni l'autre. */
import { Dossier, Store, allumerGlacis, couperPartout, messages, photo, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { HorsLigne } from "../../src/coeur/stockage-navigateur.js";

const AVANT = { liste: ["Alice"], horsTirage: [] },
  APRES = { liste: ["Alice", "Bruno"], horsTirage: [] };
const TIRAGE_AVANT = { passes: ["Alice"], nombre: 1 },
  TIRAGE_APRES = { passes: ["Alice", "Bruno"], nombre: 1 };
const CLASSE = { "reglages/eleves.json": AVANT, "reglages/tirage.json": TIRAGE_AVANT };
const pareil = (premiere, seconde) => JSON.stringify(premiere) === JSON.stringify(seconde);
/** La classe déjà branchée une fois sur ce poste. */
async function classeDejaVue() {
  const dossier = unDossier(CLASSE);
  await allumerGlacis(dossier);
  return dossier;
}
/** Deux changements, écrits l'un après l'autre. */
async function changerDeuxDonnees(dossier) {
  await allumerGlacis(dossier);
  Store.set("eleves", APRES);
  Store.set("tirage", TIRAGE_APRES);
  await Store.vider();
}
/** Aucun fichier vide ni copie d'un fichier illisible : la coupure n'a rien abîmé. */
async function rienDAbime(dossier, coupure) {
  const fichiers = await photo(dossier);
  egal(messages, [], coupure);
  for (const [chemin, texte] of Object.entries(fichiers)) {
    vrai(!chemin.includes(".illisible-"), chemin + ", " + coupure);
    if (chemin.endsWith(".json")) vrai(texte !== "", `${chemin} est vide, ${coupure}`);
  }
  return fichiers;
}

bloc("courant coupé pendant une écriture : au réveil, chaque donnée est celle d'avant ou celle d'après", async () => {
  /** Chaque donnée est entière, et le fichier dit la même chose que l'écran. */
  const constater = async (dossier, coupure) => {
    const fichiers = await rienDAbime(dossier, coupure);
    vrai(
      [AVANT, APRES].some(valeur => pareil(Store.get("eleves"), valeur)),
      "élèves, " + coupure
    );
    vrai(
      [TIRAGE_AVANT, TIRAGE_APRES].some(valeur => pareil(Store.get("tirage"), valeur)),
      "tirage, " + coupure
    );
    egal(JSON.parse(fichiers["reglages/eleves.json"]), Store.get("eleves"), "le fichier dit pareil, " + coupure);
  };
  const essayees = await couperPartout({ dossierDeDepart: classeDejaVue, geste: changerDeuxDonnees, constater });
  vrai(essayees >= 10, "chaque étape de deux écritures est coupée, une par une");
});

bloc("fenêtre fermée pendant une écriture : au réveil, rien de ce qui a été fait n'est perdu", async () => {
  let changees = false;
  await couperPartout({
    dossierDeDepart: classeDejaVue,
    /** Change deux données ; la fenêtre se ferme en route. */
    geste: async dossier => {
      changees = false;
      await allumerGlacis(dossier);
      Store.set("eleves", APRES);
      Store.set("tirage", TIRAGE_APRES);
      changees = true;
      await Store.vider();
    },
    auMoment: () => Store.sauverAvantFermeture(),
    /** Ce qui a été fait est à l'écran et dans le dossier. */
    constater: async (dossier, coupure) => {
      const fichiers = await rienDAbime(dossier, coupure);
      if (!changees) return;
      egal(JSON.parse(fichiers["reglages/eleves.json"]), APRES, coupure);
      egal(JSON.parse(fichiers["reglages/tirage.json"]), TIRAGE_APRES, coupure);
      egal(HorsLigne.liste(), [], coupure);
    },
  });
});

bloc("courant coupé pendant le premier branchement d'un dossier vide : rien d'abîmé au second", async () => {
  const essayees = await couperPartout({
    dossierDeDepart: () => unDossier(),
    geste: dossier => Dossier.brancher(dossier),
    constater: rienDAbime,
  });
  vrai(essayees >= 30, "chaque étape du branchement est coupée, une par une");
});

bloc("courant coupé pendant que le travail fait sans le dossier y passe : il y est, ou il attend encore", async () => {
  const JOUR_PASSE = { date: "2026-11-03", absents: ["Alice"] };
  await couperPartout({
    /** Un navigateur qui garde du travail : une donnée à verser, et une journée faite avant d'avoir un dossier. */
    dossierDeDepart: async () => {
      const dossier = await classeDejaVue();
      localStorage.setItem("glacis:eleves", JSON.stringify(APRES));
      HorsLigne.ajouter("eleves");
      HorsLigne.garderLeDepart("eleves", JSON.stringify(AVANT), false);
      localStorage.setItem("glacis:jour:2026-11-03", JSON.stringify(JOUR_PASSE));
      return dossier;
    },
    geste: dossier => allumerGlacis(dossier),
    /** Le travail est dans le dossier. */
    constater: async (dossier, coupure) => {
      const fichiers = await rienDAbime(dossier, coupure);
      egal(JSON.parse(fichiers["reglages/eleves.json"]), APRES, coupure);
      egal(JSON.parse(fichiers["suivi/2026-11-03.json"]), JOUR_PASSE, coupure);
    },
  });
});

bloc("changement de jour : l'appel de la veille, pas encore écrit, va dans le fichier de la veille", async () => {
  const lHeure = Date.now,
    veille = Store.cleJour(),
    VALIDE = { date: "2026-11-05", absents: ["Bruno"] };
  let faite = false,
    demain = false;
  await couperPartout({
    dossierDeDepart: () => {
      Date.now = lHeure;
      return classeDejaVue();
    },
    /** Un appel à 23 h 59 : son écriture se fait le lendemain. */
    geste: async dossier => {
      faite = false;
      await allumerGlacis(dossier);
      Store.set(veille, VALIDE);
      faite = true;
      Date.now = () => lHeure() + 86400000;
      await Store.lireCle(Store.cleJour()); // le nouveau jour se lit
      await Store.vider();
    },
    auMoment: () => Store.sauverAvantFermeture(),
    /** La veille garde son appel, le nouveau jour n'en hérite pas. */
    constater: async (dossier, coupure) => {
      const fichiers = await rienDAbime(dossier, coupure);
      if (faite) egal(JSON.parse(fichiers["suivi/2026-11-05.json"]), VALIDE, coupure);
      if (Store.cleJour() !== veille) egal(Store.get(Store.cleJour()).absents ?? [], [], coupure);
      demain ||= Store.cleJour() !== veille;
    },
  });
  Date.now = lHeure;
  vrai(demain, "le jour a bien changé");
});
