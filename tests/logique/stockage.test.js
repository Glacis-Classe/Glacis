// couvre: coeur/stockage.js coeur/stockage-ecritures.js coeur/stockage-fichiers.js coeur/stockage-postes.js coeur/stockage-format.js coeur/stockage-navigateur.js
/* Stockage des données de la classe, sur un dossier en mémoire : écrire et relire, ne jamais écraser ce qu'un autre
   poste a enregistré, garder ce qui n'a pas pu être écrit, laisser intact un dossier plus récent et copier à côté un
   fichier illisible avant de le remplacer. Le dossier réel et la base du navigateur restent vérifiés dans la page. */
import {
  Store,
  fichiersDuDossier,
  lireFichier,
  messages,
  poserFichier,
  refuserEcriture,
  relierUnDossier,
} from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { HorsLigne } from "../../src/coeur/stockage-navigateur.js";
import { Dossier } from "../../src/coeur/stockage.js";

const JOUR = "jour:2026-11-05",
  FICHIER_DU_JOUR = "suivi/2026-11-05.json";
/** Lit cette donnée dans son fichier, comme au branchement du dossier. */
const lireAuDepart = async cle => {
  await Store.charger([cle]);
  return Store.get(cle);
};
/** Les copies gardées à côté d'un fichier (« ….conflit-… », « ….illisible-… »). */
const copies = async genre => (await fichiersDuDossier()).filter(chemin => chemin.includes("." + genre + "-"));

bloc("écrire puis relire : le fichier dit ce que Glacis a en mémoire ; gelé, plus rien ne part", async () => {
  relierUnDossier();
  Store.set("tirage", { passes: ["a"], nombre: 2 });
  vrai(Store.pasEncoreEcrite("tirage"), "en attente");
  egal(await Store.vider(), true);
  egal(await lireFichier("reglages/tirage.json"), { passes: ["a"], nombre: 2 });
  vrai(!Store.pasEncoreEcrite("tirage"), "écrit");
  egal(localStorage.getItem("glacis:tirage"), null, "le navigateur n'en garde rien");
  Store.set("tirage", { passes: ["b"], nombre: 2 });
  Store.geler();
  Store.set("tirage", { passes: ["c"], nombre: 2 });
  await Store.vider();
  egal((await lireFichier("reglages/tirage.json")).passes, ["a"], "gelé : le fichier n'a pas bougé");
});

bloc("deux postes : des sections différentes sont réunies, sans copie ni avertissement", async () => {
  relierUnDossier({ [FICHIER_DU_JOUR]: { appel: { alice: "present" }, cantine: {} } });
  await lireAuDepart(JOUR);
  Store.set(JOUR, { appel: { alice: "absent" }, cantine: {} });
  poserFichier(FICHIER_DU_JOUR, { appel: { alice: "present" }, cantine: { alice: true }, mot: "sortie" });
  await Store.vider();
  const reuni = { appel: { alice: "absent" }, cantine: { alice: true }, mot: "sortie" };
  egal(await lireFichier(FICHIER_DU_JOUR), reuni);
  egal(Store.get(JOUR), reuni);
  egal([await copies("conflit"), messages, Store.reunions], [[], [], [JOUR]]);
});

bloc("deux postes : une section retirée d'un côté le reste ; la même section changée pareil n'oppose rien", () => {
  relierUnDossier();
  const reunir = (depart, ici, ailleurs) => {
    Store.retablir({ memoire: { x: ici }, connus: { x: JSON.stringify(depart) } });
    return Store.reunir("x", JSON.stringify(ailleurs));
  };
  egal(
    reunir({ alice: 1, bruno: 1 }, { alice: 1 }, { alice: 2, bruno: 1 }),
    { donnee: { alice: 2 }, opposees: [] },
    "retirée ici"
  );
  egal(
    reunir({ alice: 1, bruno: 1 }, { alice: 2, bruno: 1 }, { alice: 1 }),
    { donnee: { alice: 2 }, opposees: [] },
    "retirée ailleurs"
  );
  egal(reunir({ alice: 1 }, { alice: 2 }, { alice: 2 }), { donnee: { alice: 2 }, opposees: [] }, "le même changement");
  egal(
    reunir({ alice: 1 }, { alice: 2 }, { alice: 3 }),
    { donnee: { alice: 2 }, opposees: ["alice"] },
    "deux changements opposés"
  );
  egal(
    reunir({ alice: 1 }, {}, { alice: 3 }),
    { donnee: { alice: 3 }, opposees: ["alice"] },
    "retirée ici, changée ailleurs : le changement reste"
  );
  egal(reunir([1], [1, 2], [1, 3]), null, "une liste ne se réunit pas");
  Store.retablir({ memoire: { x: {} }, connus: { x: "{}" } });
  egal(Store.reunir("x", '{"a'), null, "à moitié écrit");
});

bloc("deux postes : la même section changée des deux côtés garde les deux versions et prévient", async () => {
  relierUnDossier({ [FICHIER_DU_JOUR]: { appel: { alice: "present" } } });
  await lireAuDepart(JOUR);
  Store.set(JOUR, { appel: { alice: "absent" } });
  poserFichier(FICHIER_DU_JOUR, { appel: { alice: "retard" } });
  await Store.vider();
  egal(await lireFichier(FICHIER_DU_JOUR), { appel: { alice: "retard" } }, "l'autre poste n'est pas écrasé");
  egal(Store.get(JOUR), { appel: { alice: "retard" } });
  const [copie] = await copies("conflit");
  egal(await lireFichier(copie), { appel: { alice: "absent" } }, "la version d'ici est à côté");
  egal(Store.conflits, [{ cle: JOUR, copie }]);
  vrai(messages.at(-1).includes("a été modifié sur un autre poste"));
});

bloc("deux postes : un fichier seulement remis en forme n'est pas un changement", async () => {
  relierUnDossier({ [FICHIER_DU_JOUR]: { appel: {} } });
  await lireAuDepart(JOUR);
  poserFichier(FICHIER_DU_JOUR, '{"appel":{}}');
  egal(await Store.changeAilleurs(JOUR), null);
  Dossier.autres.length = 0;
  egal(await Store.relireModifiees(), []);
  poserFichier(FICHIER_DU_JOUR, '{"appel":{"alice":"absent"}}');
  egal(await Store.relireModifiees(), [JOUR], "changé là-bas : repris ici");
  egal(Store.get(JOUR), { appel: { alice: "absent" } });
  poserFichier(FICHIER_DU_JOUR, '{"appel":{"alice":');
  egal(await Store.relireModifiees(), [], "à moitié écrit : on attend");
  Store.set(JOUR, { appel: { alice: "retard" } });
  poserFichier(FICHIER_DU_JOUR, '{"appel":{}}');
  egal(await Store.relireModifiees(), [], "changé ici aussi : l'écriture décidera");
  egal(Store.get(JOUR), { appel: { alice: "retard" } });
});

bloc("écriture : un refus passager est repris ; un refus durable garde une copie et prévient une fois", async () => {
  relierUnDossier();
  const ecrire = Store.ecrire;
  let refus = 2;
  Store.ecrire = async function (chemin, texte) {
    if (refus-- > 0) throw new Error("fichier tenu");
    return ecrire.call(this, chemin, texte);
  };
  Store.set(JOUR, { appel: { alice: "absent" } });
  egal(await Store.vider(), true);
  egal(messages, [], "rien à dire : repris tout seul");

  refuserEcriture(/suivi/);
  Store.set(JOUR, { appel: { alice: "retard" } });
  egal(await Store.vider(), false);
  egal(JSON.parse(localStorage.getItem("glacis:" + JOUR)), { appel: { alice: "retard" } }, "copie de secours");
  egal(HorsLigne.liste(), [JOUR]);
  Store.set(JOUR, { appel: {} });
  await Store.vider();
  egal(messages.length, 1, "un seul avertissement par panne");
  Store.ecrire = ecrire;
  /* la reprise prévue dans trente secondes a lieu tout de suite : elle seule écrit la journée */
  clearTimeout(Store.reprise);
  Object.assign(Store, { reprise: null, delaiReprise: 1 });
  Store.reprendrePlusTard();
  for (let essai = 0; essai < 100 && Store.pasEncoreEcrite(JOUR); essai++)
    await new Promise(suite => setTimeout(suite, 5));
  egal(await lireFichier(FICHIER_DU_JOUR), { appel: {} }, "repris sans rien demander");
  egal([HorsLigne.liste(), localStorage.getItem("glacis:" + JOUR), Store.pasEncoreEcrite(JOUR)], [[], null, false]);
});

bloc("fermeture : ce qui n'est pas encore écrit est gardé, puis versé au prochain branchement", async () => {
  const dossier = relierUnDossier({ [FICHIER_DU_JOUR]: { appel: {}, cantine: {} } });
  await lireAuDepart(JOUR);
  Store.set(JOUR, { appel: { alice: "absent" }, cantine: {} });
  Store.sauverAvantFermeture();
  Store.attente.clear();
  egal(HorsLigne.liste(), [JOUR]);
  /* Glacis est rouvert ; entre-temps, l'autre poste a noté la cantine */
  dossier.poser(FICHIER_DU_JOUR, '{"appel":{},"cantine":{"alice":true}}');
  Store.retablir({ memoire: {}, connus: {} });
  Object.assign(Store, { departs: {} });
  egal(
    await lireAuDepart(JOUR),
    { appel: { alice: "absent" }, cantine: { alice: true } },
    "les deux travaux sont réunis"
  );
  egal(await lireFichier(FICHIER_DU_JOUR), Store.get(JOUR));
  egal([HorsLigne.liste(), await copies("conflit")], [[], []]);
});

bloc("hors ligne : la même section changée des deux côtés garde le travail d'ici et copie le dossier", async () => {
  const dossier = relierUnDossier({ [FICHIER_DU_JOUR]: { appel: {} } });
  await lireAuDepart(JOUR);
  Store.set(JOUR, { appel: { alice: "absent" } });
  Store.sauverAvantFermeture();
  Store.attente.clear();
  dossier.poser(FICHIER_DU_JOUR, '{"appel":{"alice":"retard"},"mot":"sortie"}');
  Store.retablir({ memoire: {}, connus: {} });
  egal(await lireAuDepart(JOUR), { appel: { alice: "absent" }, mot: "sortie" });
  const [copie] = await copies("conflit");
  egal(await lireFichier(copie), { appel: { alice: "retard" }, mot: "sortie" });
  egal(Store.conflits, [{ cle: JOUR, copie }]);
  vrai(messages.at(-1).includes("contenait autre chose que ce que vous avez fait sans le dossier"));
});

bloc("hors ligne : une clé sans aucune copie sort de la liste, et son fichier est lu", async () => {
  relierUnDossier({ [FICHIER_DU_JOUR]: { appel: { alice: "present" } } });
  HorsLigne.ajouter(JOUR);
  egal(await lireAuDepart(JOUR), { appel: { alice: "present" } });
  egal(HorsLigne.liste(), []);
});

bloc("premier dossier : les journées faites sans lui y sont versées, celles qu'il contient sont gardées", async () => {
  relierUnDossier({ [FICHIER_DU_JOUR]: { appel: { alice: "present" } } });
  localStorage.setItem("glacis:" + JOUR, '{"appel":{"alice":"absent"}}');
  localStorage.setItem("glacis:jour:2026-11-03", '{"appel":{"alice":"retard"}}');
  await Store.charger([JOUR]);
  egal(await lireFichier("suivi/2026-11-03.json"), { appel: { alice: "retard" } });
  egal(await lireFichier(FICHIER_DU_JOUR), { appel: { alice: "present" } });
  localStorage.setItem("glacis:prefs", "{}");
  localStorage.setItem("glacis:metiers", "{}");
  localStorage.setItem("glacis:tirage", "{}");
  HorsLigne.ajouter("tirage");
  Store.purgerNavigateur();
  egal(
    ["prefs", "metiers", "tirage", JOUR].map(cle => localStorage.getItem("glacis:" + cle) !== null),
    [true, false, true, false],
    "restent les réglages de l'appareil et ce qui est à verser"
  );
});

bloc("lecture : un fichier illisible est copié à côté ; un fichier absent est créé", async () => {
  relierUnDossier({ [FICHIER_DU_JOUR]: '{"appel":{"alice":' });
  await Store.charger([JOUR, "tirage"]);
  const [copie] = await copies("illisible");
  egal(await Store.lire(copie), '{"appel":{"alice":', "rien n'est perdu");
  vrai(messages[0].startsWith("Fichier illisible : " + FICHIER_DU_JOUR));
  egal(await lireFichier("reglages/tirage.json"), { passes: [], nombre: 1 });
  egal(await Store.lireCle("jour:2026-11-03"), null, "un jour sans fichier");
  poserFichier("suivi/2026-11-03.json", { appel: {} });
  egal(await Store.lireCle("jour:2026-11-03"), { appel: {} });
});

bloc("lecture : un fichier déjà vu, absent un instant (synchronisation), n'est pas recréé vide", async () => {
  relierUnDossier({ [FICHIER_DU_JOUR]: { appel: { alice: "absent" } } });
  await lireAuDepart(JOUR);
  const lire = Store.lire;
  let absences = 2;
  Store.lire = async function (chemin, strict) {
    return chemin === FICHIER_DU_JOUR && absences-- > 0 ? null : lire.call(this, chemin, strict);
  };
  Store.retablir({ memoire: {}, connus: {} });
  egal(await lireAuDepart(JOUR), { appel: { alice: "absent" } });
  Store.lire = async () => {
    throw new DOMException("accès retiré", "NotAllowedError");
  };
  messages.length = 0;
  let erreur = null;
  await Dossier.recharger().catch(refusee => (erreur = refusee));
  Store.lire = lire;
  egal(
    [erreur?.message, Store.dir],
    ["impossible de lire reglages/format.json (l'accès est refusé)", null],
    "un accès retiré déconnecte"
  );
  egal(messages.length, 1);
  vrai(messages[0].startsWith("Dossier déconnecté : impossible de lire reglages/format.json"), messages[0]);
});

bloc("format : un dossier d'une version plus récente se lit, et rien n'y est écrit", async () => {
  relierUnDossier({ "reglages/format.json": { formatVersion: 99 }, [FICHIER_DU_JOUR]: { appel: { alice: "absent" } } });
  await Store.verifierFormat(true);
  egal(Store.lectureSeule, { numero: 99 });
  vrai(messages[0].startsWith("Ce dossier a été enregistré par une version plus récente"));
  const avant = await fichiersDuDossier();
  egal(await lireAuDepart(JOUR), { appel: { alice: "absent" } });
  await Store.charger(["tirage"]);
  Store.set(JOUR, { appel: {} });
  await Store.vider();
  egal(await fichiersDuDossier(), avant, "aucun fichier créé");
  egal(await lireFichier(FICHIER_DU_JOUR), { appel: { alice: "absent" } }, "ni changé");
  egal(messages.length, 1, "un seul avertissement");
});

bloc(
  "format : le dossier passe à une version plus récente en cours de route, le travail est copié à côté",
  async () => {
    relierUnDossier({ [FICHIER_DU_JOUR]: { appel: {} } });
    await Store.verifierFormat(true);
    await lireAuDepart(JOUR);
    egal(await lireFichier("reglages/format.json"), { formatVersion: 2 }, "le numéro est écrit après la migration");
    poserFichier("reglages/format.json", { formatVersion: 99 });
    Store.verifieLe = 0;
    Store.set(JOUR, { appel: { alice: "absent" } });
    egal(await Store.vider(), false);
    egal(await lireFichier(FICHIER_DU_JOUR), { appel: {} });
    egal(await lireFichier((await copies("conflit"))[0]), { appel: { alice: "absent" } });
    vrai(Store.lectureSeule, "la suite est en lecture seule");
  }
);

bloc("postes ouverts : le plus récent des autres, vu depuis moins de trois minutes ; ce poste est ignoré", async () => {
  relierUnDossier();
  const ilYA = minutes => new Date(Date.now() - minutes * 60000).toISOString(),
    moi = Dossier.posteId();
  egal(Dossier.posteId(), moi, "le même identifiant à chaque fois");
  const fiches = { [moi]: 0, ecole: 2, maison: 1, ancien: 10 };
  for (const [id, minutes] of Object.entries(fiches))
    poserFichier(`reglages/postes/${id}.json`, { id, poste: "Poste " + id, maj: ilYA(minutes) });
  poserFichier("reglages/postes/abime.json", "{");
  poserFichier("reglages/postes/sans-date.json", { id: "z" });
  egal((await Dossier.lirePostes()).poste, "Poste maison");
  egal(
    Dossier.autres.map(autre => autre.poste),
    ["Poste maison", "Poste ecole", "Poste ancien"]
  );
  await Dossier.verifierVerrou();
  vrai(messages.at(-1).startsWith("Glacis est peut-être ouvert sur « Poste maison »."));
  relierUnDossier({ "reglages/postes/ancien.json": { id: "ancien", poste: "Ancien", maj: ilYA(10) } });
  egal(await Dossier.lirePostes(), null, "dix minutes : fermé");
});

bloc(
  "postes fermés : ce qu'un autre a enregistré arrive après son fichier, et se reprend dix minutes durant",
  async () => {
    const fiche = "reglages/postes/ecole.json",
      LISTE = "reglages/eleves.json",
      poste = heure => ({ id: "ecole", poste: "École", maj: `2026-11-04T16:${heure}:00.000Z` }), // son horloge retarde de plusieurs jours
      vraieHeure = Date.now;
    let minutes = 0;
    Date.now = () => vraieHeure() + minutes * 60000;
    /** Laisse passer une minute à l'horloge d'ici ; rend les données reprises, ou rien si aucune relecture n'a eu lieu. */
    const uneMinute = async () => {
      minutes++;
      const relire = Store.relireModifiees;
      let fini = Promise.resolve();
      Store.relireModifiees = () => (fini = relire.call(Store));
      Dossier.ecrireVerrou();
      await new Promise(suite => setTimeout(suite, 20));
      Store.relireModifiees = relire;
      return fini;
    };
    try {
      relierUnDossier({ [fiche]: poste("30"), [LISTE]: { liste: ["Alice"] } });
      Store.get(JOUR); // le fichier du jour n'existe pas encore : la mémoire a la valeur par défaut
      await lireAuDepart("eleves");
      await uneMinute();
      minutes += 60;
      poserFichier(LISTE, { liste: ["Alice", "Bruno"] });
      egal(await uneMinute(), undefined, "rien ne dit qu'un autre a travaillé : pas de relecture");
      poserFichier(fiche, poste("31"));
      egal(await uneMinute(), ["eleves"], "l'autre poste a travaillé : la liste est reprise, même s'il est fermé");
      egal([Dossier.autrePoste(), Store.get("eleves").liste], [null, ["Alice", "Bruno"]], "et il n'est pas dit ouvert");
      minutes += 5;
      poserFichier(FICHIER_DU_JOUR, { appel: { alice: "absent" } });
      egal(await uneMinute(), [JOUR], "un fichier neuf, arrivé cinq minutes plus tard, aussi");
      egal(Store.get(JOUR), { appel: { alice: "absent" } });
    } finally {
      Date.now = vraieHeure;
    }
  }
);

bloc(
  "brancher : sous-dossiers créés, données lues, suites lancées même si l'une échoue ; recharger relit",
  async () => {
    const dossier = relierUnDossier({ "reglages/tirage.json": { passes: ["a"], nombre: 1 } });
    Store.retablir({ dir: null });
    const lancees = [];
    Dossier.declarerSuite("cahiers", async () => {
      lancees.push("cahiers");
      throw new Error("cahier illisible");
    });
    Dossier.declarerSuite("documents", async () => lancees.push("documents"));
    Dossier.declarerPrealable("restauration", async () => lancees.push("préalable"));
    egal(await Dossier.brancher(dossier), true);
    await new Promise(fin => setTimeout(fin, 5));
    egal(lancees, ["préalable", "cahiers", "documents"]);
    egal([Dossier.nom, Dossier.relie(), Dossier.enAttente()], ["Glacis", true, false]);
    egal(Store.get("tirage"), { passes: ["a"], nombre: 1 });
    vrai(await dossier.getDirectoryHandle("cahier-journal"), "sous-dossier créé");
    poserFichier("reglages/tirage.json", { passes: ["b"], nombre: 1 });
    await Dossier.recharger();
    egal(Store.get("tirage"), { passes: ["b"], nombre: 1 });
  }
);
