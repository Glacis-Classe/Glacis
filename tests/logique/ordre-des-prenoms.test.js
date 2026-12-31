// couvre: eleves/ordre-des-prenoms.js eleves/colonnes-de-prenoms.js coeur/stockage-reunion.js
/* L'ordre des prénoms, fonctionnalité par fonctionnalité : les trois choix, « Mon ordre » quand la classe change (élève ajouté,
   renommé, parti, revenu, effacé), la disposition en colonnes, deux postes en même temps. La liste de la classe
   (reglages/eleves.json) n'est jamais réécrite. Prénoms fictifs. */
import { lireFichier, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { reunirSections } from "../../src/coeur/stockage-reunion.js";
import { colonnesRemplies } from "../../src/eleves/colonnes-de-prenoms.js";
import {
  elevesConnus,
  OrdreDesPrenoms,
  rangerLesPrenoms,
  sectionAvecDeplacement,
} from "../../src/eleves/ordre-des-prenoms.js";
import { PrenomsSuivis } from "../../src/eleves/prenoms-suivis.js";

const CLASSE = ["Zoé", "Élio", "Emma", "Bruno"],
  CHEMIN = "reglages/ordre-des-prenoms.json";
/** Une classe neuve, sans aucun choix d'ordre. @param {object} [reste] ce que porte aussi la liste des élèves */
const classe = (reste = {}) => {
  relierUnDossier({ "reglages/eleves.json": { liste: CLASSE, ...reste } });
  Store.memoire.eleves = { liste: [...CLASSE], ...structuredClone(reste) };
};
/** L'appel rangé dans « Mon ordre » : Emma, Bruno, Zoé, Élio. */
const monOrdrePourLAppel = () => {
  OrdreDesPrenoms.enregistrer("appel", { choix: "defini", liste: ["Emma", "Bruno", "Zoé", "Élio"] });
};
/** Un geste dans « Mon ordre » de l'appel. */
const deplacer = (prenom, voisin, cote) =>
  OrdreDesPrenoms.enregistrer(
    "appel",
    sectionAvecDeplacement(OrdreDesPrenoms.reglage("appel"), elevesConnus(), prenom, voisin, cote)
  );

bloc("sans choix, l'ordre est celui des réglages, et la liste reçue n'est jamais changée", () => {
  const recus = Object.freeze([...CLASSE]);
  egal(rangerLesPrenoms(recus, {}), CLASSE);
  egal(rangerLesPrenoms(recus, { choix: "reglages", liste: ["Bruno"] }), CLASSE);
  egal(rangerLesPrenoms(recus, { choix: "inconnu" }), CLASSE, "un choix abîmé dans le fichier vaut celui des réglages");
  egal(rangerLesPrenoms(recus, { choix: "alphabetique" }), ["Bruno", "Élio", "Emma", "Zoé"]);
});
bloc("« Mon ordre » : un prénom qui n'y est pas vient à la fin, un prénom absent de l'écran ne paraît pas", () => {
  const section = { choix: "defini", liste: ["Emma", "Parti", "Zoé"] };
  egal(rangerLesPrenoms(CLASSE, section), ["Emma", "Zoé", "Élio", "Bruno"]);
  egal(
    rangerLesPrenoms(["Parti", ...CLASSE], section)[1],
    "Parti",
    "là où l'écran montre un élève parti, il a sa place"
  );
  egal(rangerLesPrenoms(CLASSE, { choix: "defini", liste: "Zoé" }), CLASSE, "une liste abîmée ne perd personne");
});
bloc("chaque fonctionnalité a son choix, sa liste et sa disposition", async () => {
  classe();
  const avant = await lireFichier("reglages/eleves.json");
  OrdreDesPrenoms.choisir("appel", "alphabetique");
  egal(OrdreDesPrenoms.eleves("appel"), ["Bruno", "Élio", "Emma", "Zoé"]);
  egal(OrdreDesPrenoms.eleves("cantine"), CLASSE, "la cantine n'a pas changé");
  OrdreDesPrenoms.disposer("cantine", "colonnes");
  egal([OrdreDesPrenoms.enColonnes("appel"), OrdreDesPrenoms.enColonnes("cantine")], [false, true]);
  egal(OrdreDesPrenoms.eleves("cantine"), CLASSE, "la disposition ne change pas l'ordre");
  await Store.vider();
  egal(await lireFichier(CHEMIN), { appel: { choix: "alphabetique" }, cantine: { disposition: "colonnes" } });
  egal(await lireFichier("reglages/eleves.json"), avant, "la liste de la classe est la même");
});
bloc("« Mon ordre » part de l'ordre affiché, et un autre choix ne le perd pas", () => {
  classe({ anciens: ["Alix"] });
  OrdreDesPrenoms.choisir("appel", "alphabetique");
  OrdreDesPrenoms.choisir("appel", "defini");
  egal(OrdreDesPrenoms.reglage("appel").liste, ["Alix", "Bruno", "Élio", "Emma", "Zoé"]);
  deplacer("Zoé", "Bruno", "avant");
  OrdreDesPrenoms.choisir("appel", "reglages");
  egal(OrdreDesPrenoms.eleves("appel"), CLASSE);
  OrdreDesPrenoms.choisir("appel", "defini");
  egal(OrdreDesPrenoms.eleves("appel"), ["Zoé", "Bruno", "Élio", "Emma"], "la liste d'avant est revenue");
});
bloc("déplacer un prénom : juste avant ou juste après un voisin, sans déplacer un élève parti", () => {
  const section = { choix: "defini", liste: ["Emma", "Alix", "Bruno", "Zoé"] },
    connus = ["Emma", "Alix", "Bruno", "Zoé", "Élio"];
  egal(sectionAvecDeplacement(section, connus, "Emma", "Bruno", "apres").liste, [
    "Alix",
    "Bruno",
    "Emma",
    "Zoé",
    "Élio",
  ]);
  egal(sectionAvecDeplacement(section, connus, "Élio", "Emma", "avant").liste, [
    "Élio",
    "Emma",
    "Alix",
    "Bruno",
    "Zoé",
  ]);
  egal(
    sectionAvecDeplacement(section, connus, "Emma", "Inconnu", "avant"),
    section,
    "un voisin disparu : rien ne bouge"
  );
  egal(sectionAvecDeplacement(section, connus, "Inconnu", "Emma", "avant"), section);
  egal(sectionAvecDeplacement(section, connus, "Emma", "Emma", "avant"), section);
});
bloc("élève ajouté, renommé, parti, revenu, effacé", async () => {
  classe();
  monOrdrePourLAppel();
  Store.memoire.eleves.liste.unshift("Aya");
  egal(OrdreDesPrenoms.eleves("appel"), ["Emma", "Bruno", "Zoé", "Élio", "Aya"], "ajoutée : à la fin");

  await PrenomsSuivis.renommer("Bruno", "Brune", {
    changerLaListe: () => (Store.memoire.eleves.liste = ["Aya", "Zoé", "Élio", "Emma", "Brune"]),
    redessiner: () => {},
  });
  egal(OrdreDesPrenoms.eleves("appel"), ["Emma", "Brune", "Zoé", "Élio", "Aya"], "renommé : il garde sa place");

  Store.memoire.eleves = { liste: ["Aya", "Élio", "Emma", "Brune"], anciens: ["Zoé"] };
  egal(OrdreDesPrenoms.eleves("appel"), ["Emma", "Brune", "Élio", "Aya"], "partie : on ne la voit plus");
  deplacer("Aya", "Emma", "avant");
  Store.memoire.eleves = { liste: ["Aya", "Élio", "Emma", "Brune", "Zoé"] };
  egal(OrdreDesPrenoms.eleves("appel"), ["Aya", "Emma", "Brune", "Zoé", "Élio"], "revenue : elle retrouve sa place");

  OrdreDesPrenoms.enregistrer("fluence", { choix: "defini", liste: ["Emma"] });
  for (const { changer } of PrenomsSuivis.sources)
    changer(prenom => (prenom === "Emma" ? null : prenom), { effacement: true });
  egal(JSON.stringify(Store.get("ordreDesPrenoms")).includes("Emma"), false, "effacée : elle n'est dans aucune liste");
});
bloc("une fenêtre ouverte avant l'effacement d'un élève ne le remet pas dans « Mon ordre »", () => {
  classe();
  OrdreDesPrenoms.enregistrer("resultats", { choix: "defini", liste: ["Emma", "Effacée", "Zoé"] });
  egal(OrdreDesPrenoms.reglage("resultats").liste, ["Emma", "Zoé"]);
});
bloc("un changement est annoncé aux écrans de sa fonctionnalité, et à eux seuls", () => {
  classe();
  const annonces = [];
  Crochets.sur("ordre:change", fonctionnalite => annonces.push(fonctionnalite));
  OrdreDesPrenoms.choisir("tirage", "alphabetique");
  OrdreDesPrenoms.disposer("cantine", "colonnes");
  egal(annonces, ["tirage", "cantine"]);
  Crochets.annoncer("rafraichir"); // les premiers noms montrés sont retenus
  annonces.length = 0;
  Crochets.annoncer("rafraichir");
  egal(annonces, [], "dossier relu, rien de changé : rien ne bouge sous le doigt");
  Store.memoire.ordreDesPrenoms = { ...Store.memoire.ordreDesPrenoms, metiers: { choix: "alphabetique" } };
  Crochets.annoncer("rafraichir");
  egal(annonces, ["metiers"], "un autre poste a rangé les métiers");
});
bloc("un fichier abîmé à la main ne casse aucun écran", () => {
  classe();
  for (const abime of [
    null,
    [],
    "x",
    { appel: null },
    { appel: "x" },
    { appel: { choix: 3, liste: [1, null, "Emma"] } },
  ]) {
    Store.memoire.ordreDesPrenoms = abime;
    egal(OrdreDesPrenoms.eleves("appel"), CLASSE);
    egal(OrdreDesPrenoms.enColonnes("appel"), false);
  }
  OrdreDesPrenoms.choisir("appel", "defini");
  egal(OrdreDesPrenoms.eleves("appel"), ["Emma", "Zoé", "Élio", "Bruno"], "la liste ne garde que des prénoms");
});
bloc("deux postes : l'un range l'appel, l'autre la cantine, les deux choix restent", () => {
  const appel = { choix: "alphabetique" },
    cantine = { choix: "defini", liste: ["Emma", "Zoé"] };
  const { donnee, opposees } = reunirSections("ordreDesPrenoms", {}, { appel }, { cantine });
  egal(donnee, { appel, cantine });
  egal(opposees, []);
});
bloc("colonnes : pas de colonne vide à droite", () => {
  egal(colonnesRemplies(6, 20), 5, "20 prénoms sur 6 colonnes possibles : 4 par colonne, 5 colonnes");
  egal(colonnesRemplies(6, 24), 6);
  egal(colonnesRemplies(4, 3), 3);
  egal(colonnesRemplies(0, 12), 1);
  egal(colonnesRemplies(5, 0), 1);
  for (let effectif = 1; effectif <= 35; effectif++)
    for (let possibles = 1; possibles <= 10; possibles++) {
      const colonnes = colonnesRemplies(possibles, effectif),
        parColonne = Math.ceil(effectif / colonnes);
      vrai(colonnes <= possibles && Math.ceil(effectif / parColonne) === colonnes, `${effectif} sur ${possibles}`);
    }
});
