// couvre: coeur/stockage-autre-classe.js coeur/oubli-de-la-classe.js coeur/stockage-navigateur.js coeur/stockage.js
/* Changer de dossier de classe quand tout ne répond pas : un navigateur plein, sa base en panne, un disque lent, un module en erreur.
   La classe choisie s'ouvre seule, ou celle d'avant reste ; un travail ne s'oublie jamais sans que l'enseignant l'ait dit. */
import { baseDuNavigateur, remplirLeNavigateur } from "./base-en-memoire.mjs";
import {
  HIER,
  PLACE,
  SECONDE,
  TROIS,
  TROP_LONGUE,
  aCote,
  attendre,
  choisirLeDossier,
  disqueLent,
  dossierParti,
  lireLaListe,
  navigateurNeuf,
  nouvellePage,
  ouvrirLaPage,
  premiereClasse,
  restesDeLaPremiere,
} from "./changer-de-classe.mjs";
import { Dossier, Store, messages, photo, surveiller, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { EcransProteges } from "../../src/coeur/ecrans-proteges.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { declarerUnTravailGarde } from "../../src/coeur/stockage-autre-classe.js";
import { DossierRetenu } from "../../src/coeur/stockage-navigateur.js";

/** Change de dossier, et note l'état de Glacis entre l'oubli de la première classe et la lecture de la seconde.
 *  @param {object} dossier @param {string|(() => unknown)} [reponse] */
async function etatEntreLesDeux(dossier, reponse) {
  const { retenir } = DossierRetenu,
    { fermerLesFenetres } = EcransProteges,
    entreLesDeux = [];
  DossierRetenu.retenir = (...choisi) => {
    entreLesDeux.push([Store.dir, Dossier.enAttente(), [...Store.sansCopie].join()]);
    return retenir.apply(DossierRetenu, choisi);
  };
  EcransProteges.fermerLesFenetres = gardees => entreLesDeux.push(gardees);
  const { issue } = await choisirLeDossier(dossier, reponse);
  Object.assign(DossierRetenu, { retenir });
  Object.assign(EcransProteges, { fermerLesFenetres });
  egal(issue, true);
  return entreLesDeux;
}
bloc("un travail que seule cette fenêtre garde : il entre dans le dossier choisi, sans rouvrir la page", async () => {
  await premiereClasse();
  dossierParti();
  remplirLeNavigateur(PLACE);
  Store.set("eleves", { liste: TROP_LONGUE });
  vrai(Store.sansCopie.has("eleves"));
  const deplace = unDossier(SECONDE);
  egal((await choisirLeDossier(deplace, "verser")).issue, true);
  vrai((await photo(deplace))["reglages/eleves.json"].includes("Élève 199"));
  egal(Prefs.lire().codeHash, undefined, "les réglages, eux, sont ceux du dossier choisi");
  egal((await Store.lireCle(HIER)).appel, { Zohra: "retard" });
});

bloc("le navigateur ne retient rien : la classe ouverte reste, et Glacis le dit", async () => {
  const { dossier, vraiDossier } = await premiereClasse(),
    seconde = unDossier(SECONDE);
  baseDuNavigateur.panne = "pleine";
  egal((await choisirLeDossier(seconde)).issue, false);
  vrai(messages.at(-1).includes("Fermez Glacis"), messages.at(-1));
  egal([Dossier.handle === dossier, Store.get("eleves").liste], [true, ["Alice", "Bruno"]]);
  egal([Object.keys(await photo(seconde)).length, localStorage.getItem("glacis-classe-a-oublier")], [3, null]);
  Store.set("eleves", { liste: TROIS });
  egal([await Store.vider(), await lireLaListe(vraiDossier)], [true, TROIS], "elle s'enregistre toujours");
  baseDuNavigateur.panne = null;
  egal(await DossierRetenu.set("numero:sons", "1"), true, "et la base sert encore, si elle se remet");
});

bloc("une base du navigateur en panne depuis le démarrage : le dossier choisi s'ouvre, et lui seul", async () => {
  const { vraiDossier } = await premiereClasse(),
    seconde = unDossier(SECONDE);
  baseDuNavigateur.panne = "illisible";
  egal((await ouvrirLaPage()).issue, false, "elle ne rend plus le dossier");
  baseDuNavigateur.panne = "pleine";
  egal((await choisirLeDossier(seconde)).issue, true);
  egal([Store.get("eleves").liste, await restesDeLaPremiere(seconde)], [["Zohra"], []]);
  // la page se ferme avant d'avoir écrit ; la base répond de nouveau, et rend encore le dossier de la première classe
  Store.set("eleves", { liste: ["Zohra", "Yanis"] });
  Store.sauverAvantFermeture();
  baseDuNavigateur.panne = null;
  egal((await ouvrirLaPage()).issue, false, "aucun dossier ne se rouvre tout seul");
  egal(JSON.parse((await photo(vraiDossier))["reglages/eleves.json"]).liste, ["Alice", "Bruno"]);
  const { issue, questions } = await choisirLeDossier(seconde, "verser");
  egal([issue, questions.length], ["rouverte", 1]);
  egal(JSON.parse((await photo(seconde))["reglages/eleves.json"]).liste, ["Zohra", "Yanis"]);
  egal((await ouvrirLaPage()).issue, true, "la base le retient, il se rouvre");
});

bloc("un disque lent n'a pas fini d'écrire : la question se pose, et ce travail suit la même classe", async () => {
  // il finit une fois la page rouverte, pendant que l'enseignant lit la question, ou jamais
  for (const moment of ["après", "pendant", "jamais"]) {
    const { vraiDossier, finir } = await disqueLent(),
      deplace = unDossier(await photo(vraiDossier));
    egal((await choisirLeDossier(deplace, "annuler")).questions.length, 1);
    const { issue } = await choisirLeDossier(deplace, () => {
      if (moment === "pendant") finir();
      return new Promise(suite => attendre(suite, 20, "verser"));
    });
    if (moment === "après") finir();
    egal([issue, await lireLaListe(deplace), Store.get("eleves").liste], ["rouverte", TROIS, TROIS], moment);
    egal(aCote(await photo(deplace)), [], moment);
  }
});

bloc("changer sans rouvrir la page : l'écriture en cours finit d'abord, puis plus rien ne s'écrit", async () => {
  // dans le navigateur, une note courte tient encore, ou presque plus rien
  for (const { place, pendantLaQuestion } of [
    { place: PLACE },
    { place: 30 },
    { place: 30, pendantLaQuestion: true },
  ]) {
    const { vraiDossier, finir } = await disqueLent(TROP_LONGUE),
      niveaux = ["CP", "CE1"], // la copie a été ouverte ailleurs
      copie = { liste: ["Alice", "Bruno"], niveaux },
      deplace = unDossier({ ...(await photo(vraiDossier)), "reglages/eleves.json": copie });
    remplirLeNavigateur(place); // seule cette fenêtre garde le travail
    if (!pendantLaQuestion) attendre(finir, 30);
    /** L'enseignant répond ; l'écriture finit avant, ou après. */
    const repondre = async () => {
      if (pendantLaQuestion) finir();
      await new Promise(suite => attendre(suite, 5));
      return "verser";
    };
    egal(
      await etatEntreLesDeux(deplace, repondre),
      [[], [null, true, "eleves"]],
      "les fenêtres sont fermées ; aucun dossier, et ses données sont attendues"
    );
    egal([await lireLaListe(vraiDossier), await lireLaListe(deplace)], [TROP_LONGUE, TROP_LONGUE]);
    egal(Store.get("eleves").niveaux, niveaux, "réuni avec ce que contient la copie");
    egal(Store.connus.eleves, (await photo(deplace))["reglages/eleves.json"], "la version que Glacis lui connaît");
    egal(aCote(await photo(deplace)), []);
  }
});

bloc(
  "même classe, pendant un remplacement : le dossier choisi reçoit le travail de l'enseignant, pas les essais",
  async () => {
    for (const refuse of [false, true]) {
      const { vraiDossier, panne } = await premiereClasse(),
        deplace = unDossier(await photo(vraiDossier));
      if (refuse) panne.regle = ({ change }) => (change ? new DOMException("plein", "QuotaExceededError") : undefined);
      else dossierParti();
      Prefs.ecrire({ nomClasse: "CP de l'enseignant" });
      await Store.vider();
      ModeRemplacant.noter(true);
      Prefs.ecrire({ nomClasse: "essai du remplaçant" });
      egal((await choisirLeDossier(deplace, "verser")).issue, "rouverte");
      ModeRemplacant.noter(false);
      egal(JSON.parse((await photo(deplace))["reglages/preferences.json"]).nomClasse, "CP de l'enseignant");
    }
  }
);

bloc(
  "même classe, une fiche que la base n'a pas su lire au démarrage : elle entre dans le dossier choisi",
  async () => {
    for (const place of [undefined, PLACE]) {
      const { vraiDossier } = await premiereClasse({
        "reglages/eleves.json": { liste: TROIS },
        "atelier/fiches.json": { fiches: ["une"] },
      });
      dossierParti();
      Store.set("atelier", { fiches: ["une", "deux"] });
      await new Promise(suite => attendre(suite, 5)); // la base l'a rangée
      nouvellePage();
      baseDuNavigateur.panne = "illisible";
      await Store.prechargerGros();
      egal(Store.get("atelier").fiches, [], "un écran les demande : rien à montrer");
      baseDuNavigateur.panne = null;
      remplirLeNavigateur(place);
      Store.set("eleves", { liste: TROP_LONGUE }); // la seconde fois, seule cette fenêtre la garde
      const deplace = unDossier(await photo(vraiDossier)),
        { issue } = await choisirLeDossier(deplace, "verser");
      remplirLeNavigateur();
      egal([issue, await lireLaListe(deplace)], [place ? true : "rouverte", TROP_LONGUE]);
      egal(JSON.parse((await photo(deplace))["atelier/fiches.json"]).fiches, ["une", "deux"]);
    }
  }
);

bloc("une autre classe : la page se rouvre sans que le navigateur demande s'il faut la quitter", async () => {
  await premiereClasse();
  dossierParti();
  remplirLeNavigateur(PLACE);
  Store.set("eleves", { liste: TROP_LONGUE });
  const { demandes } = await choisirLeDossier(unDossier(SECONDE), "oublier");
  egal([demandes, Store.get("eleves").liste, Store.gele], [0, ["Zohra"], false]);
  remplirLeNavigateur();
});

bloc("un navigateur plein : la classe d'avant s'efface pour faire la place", async () => {
  await premiereClasse();
  dossierParti();
  Store.set("eleves", { liste: TROIS });
  const garder = localStorage.setItem;
  Object.defineProperty(localStorage, "setItem", {
    configurable: true,
    enumerable: false,
    value(cle, valeur) {
      if (localStorage.getItem("glacis:eleves")) throw new DOMException("plus de place", "QuotaExceededError");
      garder.call(localStorage, cle, valeur);
    },
  });
  const seconde = unDossier(SECONDE);
  egal((await choisirLeDossier(seconde, "oublier")).issue, "rouverte");
  egal([Store.get("eleves").liste, await restesDeLaPremiere(seconde)], [["Zohra"], []]);
  remplirLeNavigateur();
});

bloc("une fiche que seule la base du navigateur garde : la question se pose aussi pour elle", async () => {
  await premiereClasse();
  await DossierRetenu.ecrire({ "store:atelier": { fiches: ["fiche de la premiere"] } });
  const { issue, questions } = await choisirLeDossier(unDossier(SECONDE), "annuler");
  egal([issue, questions.length], [false, 1]);
});

bloc("un module qui ne peut pas dire si un travail attend : la question vaut mieux qu'un oubli", async () => {
  let enPanne = true;
  declarerUnTravailGarde({
    nom: "un travail illisible",
    cles: [],
    async attend() {
      if (enPanne) throw new Error("illisible");
      return false;
    },
  });
  await premiereClasse();
  const { issue, questions } = await choisirLeDossier(unDossier(SECONDE), "annuler");
  enPanne = false;
  egal([issue, questions.length], [false, 1]);
  vrai(questions[0].includes("un travail illisible"), questions[0]);
});

bloc("une base toujours en panne : Glacis rouvert, un travail s'oublie quand l'enseignant le dit", async () => {
  await premiereClasse();
  dossierParti();
  Store.set("eleves", { liste: TROIS });
  baseDuNavigateur.panne = "pleine";
  const seconde = unDossier(SECONDE);
  egal((await choisirLeDossier(seconde, "oublier")).issue, false, "les modules ont lu la première classe");
  nouvellePage();
  egal((await choisirLeDossier(seconde, "oublier")).issue, true);
  egal([Store.get("eleves").liste, await restesDeLaPremiere(seconde)], [["Zohra"], []]);
  baseDuNavigateur.panne = null;
});

bloc(
  "le même dossier choisi de nouveau, dans une base pleine qui le retient déjà : il se rouvre tout seul",
  async () => {
    const { dossier } = await premiereClasse();
    baseDuNavigateur.panne = "pleine";
    egal((await choisirLeDossier(dossier)).issue, true);
    egal((await ouvrirLaPage()).issue, true);
    baseDuNavigateur.panne = null;
  }
);

bloc("même classe, une base muette toute la séance : la fiche qu'elle garde entre quand elle répond", async () => {
  const { vraiDossier, dossier } = await premiereClasse({
      "reglages/eleves.json": { liste: TROIS },
      "atelier/fiches.json": { fiches: ["une"] },
    }),
    deplace = unDossier(await photo(vraiDossier));
  dossierParti();
  Store.set("atelier", { fiches: ["une", "deux"] });
  await new Promise(suite => attendre(suite, 5)); // la base l'a rangée
  nouvellePage();
  Object.assign(DossierRetenu, { muette: true });
  await Store.prechargerGros();
  Dossier.handle = dossier;
  await Dossier.brancher(dossier);
  egal(Store.get("atelier").fiches, [], "un écran les demande : rien à montrer");
  await Store.relireModifiees(); // un autre poste existe : le fichier du dossier passe en mémoire
  egal(Store.get("atelier").fiches, ["une"]);
  egal((await choisirLeDossier(deplace, "verser")).issue, true);
  nouvellePage();
  await Store.prechargerGros();
  Dossier.handle = deplace;
  await Dossier.brancher(deplace);
  egal(JSON.parse((await photo(deplace))["atelier/fiches.json"]).fiches, ["une", "deux"]);
});

bloc("une autre classe, une base muette toute la séance : elle oublie la première dès qu'elle répond", async () => {
  await premiereClasse({
    "reglages/eleves.json": { liste: ["Alice"] },
    "atelier/fiches.json": { fiches: ["fiche de la premiere"] },
  });
  dossierParti();
  Store.set("atelier", { fiches: ["fiche de la premiere", "une autre de la premiere"] });
  await new Promise(suite => attendre(suite, 5)); // la base l'a rangée
  nouvellePage();
  Object.assign(DossierRetenu, { muette: true });
  await Store.prechargerGros();
  const seconde = unDossier(SECONDE);
  egal((await choisirLeDossier(seconde, "oublier")).issue, true);
  egal((await ouvrirLaPage()).issue, false, "la base répond, mais n'a pas retenu ce dossier");
  egal([(await choisirLeDossier(seconde, "verser")).questions, await restesDeLaPremiere(seconde)], [[], []]);
  egal(localStorage.getItem("glacis-base-a-oublier"), null);
});

bloc(
  "le dossier choisi refuse ce que seule cette fenêtre garde : Glacis le dit, et demande avant de fermer",
  async () => {
    const { vraiDossier } = await premiereClasse(),
      { dossier: deplace } = surveiller(unDossier(await photo(vraiDossier)), ({ change, chemin }) =>
        change && chemin === "reglages/eleves.json"
          ? new DOMException("protégé", "NoModificationAllowedError")
          : undefined
      );
    dossierParti();
    remplirLeNavigateur(PLACE);
    Store.set("eleves", { liste: TROP_LONGUE });
    messages.length = 0;
    egal((await choisirLeDossier(deplace, "verser")).issue, true);
    vrai(
      messages.some(message => message.includes("reglages/eleves.json") && message.includes("Laissez Glacis ouvert")),
      messages.join(" | ")
    );
    egal([Store.sansCopie.has("eleves"), Store.risqueDePerte()], [true, true]);
    remplirLeNavigateur();
  }
);
