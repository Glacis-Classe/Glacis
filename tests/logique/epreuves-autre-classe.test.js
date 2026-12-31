// couvre: coeur/stockage-autre-classe.js coeur/oubli-de-la-classe.js coeur/cles-du-navigateur.js coeur/stockage-navigateur.js
/* Changer de dossier de classe : un autre dossier, c'est une autre classe. Rien ne passe de l'une à l'autre, ni par le dossier, ni
   par le navigateur, ni par la mémoire ; ce qui n'est pas encore enregistré ne s'oublie pas sans que l'enseignant l'ait dit ; le
   premier dossier de l'ordinateur, et celui d'avant choisi de nouveau, reçoivent tout, comme toujours. Un navigateur plein, une base
   en panne, un disque lent : epreuves-autre-classe-pannes.test.js. */
import {
  HIER,
  SECONDE,
  choisirLeDossier,
  dossierParti,
  navigateurNeuf,
  nouvellePage,
  premiereClasse,
  restesDeLaPremiere,
} from "./changer-de-classe.mjs";
import { Dossier, Store, finDesSuites, messages, photo, surveiller, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { declarerUnTravailGarde } from "../../src/coeur/stockage-autre-classe.js";
import { DossierRetenu, HorsLigne } from "../../src/coeur/stockage-navigateur.js";

const PREFERENCES = "reglages/preferences.json",
  AUJOURD_HUI = "jour:2026-11-05";
/** Un travail qu'un module garde lui-même : une notice, dans la base du navigateur. */
declarerUnTravailGarde({
  nom: "une notice",
  cles: ["notice-a-ranger"],
  attend: async () => !!(await DossierRetenu.get("notice-a-ranger")),
});

/** Des élèves, une journée, un code et une notice qui attendent le dossier de la première classe. */
async function travailQuiAttend() {
  const classe = await premiereClasse();
  dossierParti();
  Store.set("eleves", { liste: ["Alice", "Bruno", "Chloé"] });
  Store.set(AUJOURD_HUI, { appel: { Alice: "absent" } });
  await DossierRetenu.set("notice-a-ranger", "notice de la premiere");
  return classe;
}

bloc("un autre dossier, et rien qui attend : aucune question, et rien de la première classe", async () => {
  const { vraiDossier } = await premiereClasse(),
    seconde = unDossier(SECONDE);
  Store.set(AUJOURD_HUI, { appel: { Alice: "absent" }, notes: "NOTE de la premiere" }); // pas encore écrit
  const { issue, questions } = await choisirLeDossier(seconde);
  egal([issue, questions], ["rouverte", []]);
  egal(
    JSON.parse((await photo(vraiDossier))["suivi/2026-11-05.json"]).notes,
    "NOTE de la premiere",
    "enregistré chez elle"
  );
  Store.set(AUJOURD_HUI, { ...Store.get(AUJOURD_HUI), notes: "ici" });
  await Store.vider();
  egal((await Store.lireCle(HIER)).appel, { Zohra: "retard" });
  egal([Store.get("eleves").liste, Prefs.lire().codeHash], [["Zohra"], undefined]);
  egal(await restesDeLaPremiere(seconde), []);
  egal(
    messages.filter(texte => /plus dans le dossier/.test(texte)),
    [],
    "ses fichiers à elle ne sont pas attendus ici"
  );
});

bloc("un dossier vide : Glacis le dit, puis ouvre une classe neuve ; ou rien ne change", async () => {
  await premiereClasse();
  const avant = JSON.stringify({ ...localStorage }),
    vide = unDossier();
  const renonce = await choisirLeDossier(vide, null, { neuve: "annuler" });
  egal([renonce.issue, renonce.questions.length], [false, 1]);
  vrai(renonce.questions[0].includes("copiez tout son dossier"), renonce.questions[0]);
  egal([JSON.stringify({ ...localStorage }), Object.keys(await photo(vide))], [avant, []]);
  egal(Store.get("eleves").liste, ["Alice", "Bruno"]);
  egal((await choisirLeDossier(vide)).issue, "rouverte");
  await Store.vider();
  egal(Store.get("eleves").liste, []);
  egal(await restesDeLaPremiere(vide), []);
});

bloc(
  "une autre classe, le travail oublié : le navigateur n'en garde rien, même ce qu'aucune liste ne nomme",
  async () => {
    await travailQuiAttend();
    localStorage.setItem("glacis:cantine", JSON.stringify({ habitudes: { Alice: [1] } })); // une copie que rien n'annonce
    localStorage.setItem("glacis-appli:dictee:notes.json", '"Alice"');
    await DossierRetenu.ecrire({
      "store:atelier": { fiches: ["fiche de la premiere"] },
      "atelier:brouillon": { doc: "fiche de la premiere" },
    });
    localStorage.setItem("glacis-poste", "PC de la classe");
    const seconde = unDossier(SECONDE),
      { issue, questions } = await choisirLeDossier(seconde, "oublier");
    egal([issue, questions.length], ["rouverte", 1]);
    vrai(questions[0].includes("des données de la classe, une notice"), questions[0]);
    egal([await restesDeLaPremiere(seconde), HorsLigne.liste()], [[], []]);
    egal(JSON.parse((await photo(seconde))["reglages/eleves.json"]), SECONDE["reglages/eleves.json"]);
    egal(localStorage.getItem("glacis-poste"), "PC de la classe", "les réglages de l'ordinateur restent");
    vrai(Dossier.relie(), "et le lien avec un dossier");
  }
);

bloc("la même classe, déplacée : son travail y est enregistré, et lui seul", async () => {
  const { vraiDossier } = await travailQuiAttend(),
    deplace = unDossier(await photo(vraiDossier));
  egal((await choisirLeDossier(deplace, "annuler")).issue, false);
  egal((await choisirLeDossier(deplace, null)).issue, false, "Échap");
  egal([Store.dir, HorsLigne.liste().sort()], [null, ["eleves", AUJOURD_HUI].sort()]);
  egal((await choisirLeDossier(deplace, "verser")).issue, "rouverte");
  egal(Store.get("eleves").liste, ["Alice", "Bruno", "Chloé"]);
  const fichiers = await photo(deplace);
  egal(JSON.parse(fichiers["reglages/eleves.json"]).liste, ["Alice", "Bruno", "Chloé"]);
  egal(JSON.parse(fichiers["suivi/2026-11-05.json"]).appel, { Alice: "absent" });
  egal(await DossierRetenu.get("notice-a-ranger"), "notice de la premiere", "gardée pour ce dossier");
  egal(
    Object.keys(fichiers).filter(chemin => chemin.includes(".conflit-")),
    []
  );
  // un dossier neuf ne reçoit que ce travail : ni les réglages, ni la journée d'hier
  await travailQuiAttend();
  const neuf = unDossier();
  await choisirLeDossier(neuf, "verser");
  const recus = await photo(neuf);
  egal(
    Object.keys(recus)
      .filter(chemin => /Alice|de la premiere/.test(recus[chemin]))
      .sort(),
    ["reglages/eleves.json", "suivi/2026-11-05.json"]
  );
});

bloc("le même dossier, choisi de nouveau : tout y entre, quelle que soit la réponse", async () => {
  for (const reponse of ["verser", "oublier"]) {
    const { vraiDossier, dossier } = await travailQuiAttend();
    egal((await choisirLeDossier(dossier, reponse)).issue, true, reponse);
    egal(JSON.parse((await photo(vraiDossier))["reglages/eleves.json"]).liste, ["Alice", "Bruno", "Chloé"], reponse);
    egal(Store.get("eleves").liste, ["Alice", "Bruno", "Chloé"], reponse);
  }
});

bloc("le premier dossier de l'ordinateur : tout ce qui s'est fait sans lui y entre, sans question", async () => {
  navigateurNeuf();
  Store.set("eleves", { liste: ["Alice"] });
  Store.set(HIER, { appel: { Alice: "absent" } });
  Store.set("atelier", { fiches: ["fiche de la premiere"] });
  const premier = unDossier(),
    { issue, questions } = await choisirLeDossier(premier);
  egal([issue, questions], [true, []]);
  await Store.vider();
  const fichiers = await photo(premier);
  egal(JSON.parse(fichiers["reglages/eleves.json"]), { liste: ["Alice"] });
  egal(JSON.parse(fichiers["suivi/2026-11-04.json"]), { appel: { Alice: "absent" } });
  egal(JSON.parse(fichiers["atelier/fiches.json"]), { fiches: ["fiche de la premiere"] });
  await finDesSuites();
  egal(await DossierRetenu.get("store:atelier"), undefined, "le navigateur n'en garde pas de copie");
});

bloc("un premier branchement arrêté en route : le travail fait sans dossier ne s'oublie pas sans le dire", async () => {
  let demandes = 0;
  for (let rang = 1; ; rang++) {
    navigateurNeuf();
    Store.set("eleves", { liste: ["Alice"] });
    const premier = unDossier({ [PREFERENCES]: {} }),
      { dossier } = surveiller(premier, acces =>
        acces.rang >= rang ? new DOMException("parti", "NotFoundError") : undefined
      );
    if ((await choisirLeDossier(dossier)).issue) break;
    const seconde = unDossier({ [PREFERENCES]: {} }),
      { issue, questions } = await choisirLeDossier(seconde, "annuler");
    demandes += questions.length;
    egal(issue, !questions.length, `dès l'accès n° ${rang}`); // sans question, c'est encore le premier : tout y entre
    const { liste } = questions.length
      ? Store.get("eleves")
      : JSON.parse((await photo(seconde))["reglages/eleves.json"]);
    vrai(liste.includes("Alice"), `dès l'accès n° ${rang}`);
  }
  vrai(demandes > 3, String(demandes));
});

bloc("ce travail, versé dans le dossier de la même classe, s'y réunit avec ce qu'il contient", async () => {
  navigateurNeuf();
  Store.set("eleves", { liste: ["Alice"] });
  const { dossier } = surveiller(unDossier({ [PREFERENCES]: {} }), ({ chemin }) =>
    chemin === "reglages/eleves.json" ? new DOMException("illisible", "NotReadableError") : undefined
  );
  egal((await choisirLeDossier(dossier)).issue, false);
  const seconde = unDossier({ "reglages/eleves.json": { liste: ["Zohra"] } });
  egal((await choisirLeDossier(seconde, "verser")).issue, "rouverte");
  const fichiers = await photo(seconde),
    aCote = Object.keys(fichiers).find(chemin => chemin.startsWith("reglages/eleves.json.conflit-"));
  vrai(fichiers["reglages/eleves.json"].includes("Alice"), fichiers["reglages/eleves.json"]);
  vrai(aCote && fichiers[aCote].includes("Zohra"), Object.keys(fichiers).join());
});

bloc("l'ancien dossier refuse la dernière écriture : la question se pose", async () => {
  const { panne } = await premiereClasse();
  panne.regle = ({ change }) => (change ? new DOMException("plein", "QuotaExceededError") : undefined);
  Store.set("eleves", { liste: ["Alice", "Bruno", "Chloé"] });
  const { issue, questions } = await choisirLeDossier(unDossier(SECONDE), "annuler");
  egal([issue, questions.length], [false, 1]);
  egal(Store.get("eleves").liste, ["Alice", "Bruno", "Chloé"]);
});

bloc(
  "ce qui change pendant le choix du dossier : enregistré chez la première, sinon la question se pose après",
  async () => {
    const { vraiDossier, panne } = await premiereClasse(),
      seconde = unDossier(SECONDE),
      changer = () => Store.set("eleves", { liste: ["Alice", "Bruno", "Chloé"] });
    /** La fenêtre du système est ouverte : Glacis continue derrière elle. @param {() => void} quoi */
    const ouvrirLaFenetre = quoi => {
      const comparer = Dossier.handle.isSameEntry;
      Dossier.handle.isSameEntry = async autre => (quoi(), comparer.call(Dossier.handle, autre));
    };
    ouvrirLaFenetre(changer);
    egal((await choisirLeDossier(seconde)).questions, []);
    egal(JSON.parse((await photo(vraiDossier))["reglages/eleves.json"]).liste, ["Alice", "Bruno", "Chloé"]);
    egal(await restesDeLaPremiere(seconde), []);

    const suivante = await premiereClasse();
    ouvrirLaFenetre(() => {
      suivante.panne.regle = ({ change }) => (change ? new DOMException("refus", "NotAllowedError") : undefined);
      changer();
    });
    egal((await choisirLeDossier(seconde, "annuler")).issue, false);
    egal(Store.get("eleves").liste, ["Alice", "Bruno", "Chloé"], "il est encore temps de renoncer");
    const { questions } = await choisirLeDossier(seconde, "oublier");
    egal(questions.length, 1);
    egal(await restesDeLaPremiere(seconde), []);
    egal(panne.regle, null);
  }
);

bloc("une autre fenêtre de Glacis est ouverte : rien ne change tant qu'elle l'est", async () => {
  await premiereClasse();
  const fenetres = [{ name: "glacis-fenetre" }, { name: "glacis-fenetre" }];
  Object.defineProperty(navigator, "locks", {
    value: { query: async () => ({ held: fenetres }), request: (_nom, travail) => travail() },
    configurable: true,
  });
  const avant = JSON.stringify({ ...localStorage });
  egal((await choisirLeDossier(unDossier(SECONDE))).issue, false);
  vrai(messages.at(-1).includes("autre fenêtre"), messages.at(-1));
  egal(JSON.stringify({ ...localStorage }), avant);
  fenetres.pop();
  /** Une seconde fenêtre s'ouvre pendant que la question attend. */
  const vide = unDossier();
  vide.getDirectoryHandle = async () => {
    fenetres.push({ name: "glacis-fenetre" });
    throw new DOMException("absent", "NotFoundError");
  };
  egal([(await choisirLeDossier(vide)).issue, JSON.stringify({ ...localStorage })], [false, avant]);
  fenetres.pop();
  egal((await choisirLeDossier(unDossier(SECONDE))).issue, "rouverte");
  delete navigator.locks;
});

bloc("un module écrit encore pendant que la page se ferme : la page suivante l'efface avant de le lire", async () => {
  await premiereClasse();
  const seconde = unDossier(SECONDE);
  await choisirLeDossier(seconde, null, {
    /** Un minuteur de l'ancienne page, parti trop tard. */
    avantDeRouvrir() {
      localStorage.setItem("glacis:eleves", JSON.stringify({ liste: ["Alice"] }));
      localStorage.setItem("glacis-horsligne", '["eleves"]');
      DossierRetenu.set("atelier:brouillon", { doc: "fiche de la premiere" });
    },
  });
  egal(await restesDeLaPremiere(seconde), []);
  egal(Store.get("eleves").liste, ["Zohra"]);
});

bloc("un dossier retenu, sans la marque qui le dit : c'est quand même celui d'une classe", async () => {
  await premiereClasse();
  nouvellePage();
  localStorage.removeItem("glacis-dossier");
  Dossier.handle = await DossierRetenu.aRouvrir();
  const seconde = unDossier(SECONDE);
  egal((await choisirLeDossier(seconde)).issue, "rouverte");
  egal(await restesDeLaPremiere(seconde), []);
});

bloc("un remplaçant ne peut pas faire oublier le travail de l'enseignant", async () => {
  await travailQuiAttend();
  const actif = ModeRemplacant.actif;
  ModeRemplacant.actif = () => true;
  const { questions } = await choisirLeDossier(unDossier(SECONDE), "annuler");
  ModeRemplacant.actif = actif;
  vrai(!/oublie/.test(questions[0]) && questions[0].includes('data-reponse="verser"'), questions[0]);
});

bloc("deux clics de suite : un seul choix", async () => {
  await premiereClasse();
  let choix = 0;
  window.showDirectoryPicker = async () => {
    choix++;
    throw new DOMException("annulé", "AbortError");
  };
  egal(await Promise.all([Dossier.choisir(), Dossier.choisir()]), [false, false]);
  egal(choix, 1);
  egal(await Dossier.choisir(), false);
  egal(choix, 2);
});
