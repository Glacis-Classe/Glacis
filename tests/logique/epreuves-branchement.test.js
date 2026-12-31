// couvre: coeur/stockage.js coeur/stockage-fichiers.js coeur/stockage-format.js coeur/stockage-ecritures.js
/* Branchement du dossier de la classe quand tout va mal : accès retiré ou clé débranchée à n'importe quel moment, disque
   plein, fichier vide, abîmé ou qui manque, numéro de format illisible. Glacis lit la classe telle qu'elle est, ou se
   débranche et le dit ; il ne montre jamais une classe vide à sa place, et n'efface pas ce que le navigateur gardait. */
import {
  Dossier,
  Store,
  allumerGlacis,
  eteindreGlacis,
  messages,
  photo,
  surveiller,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { FormatDossier } from "../../src/coeur/format-dossier.js";
import { HorsLigne } from "../../src/coeur/stockage-navigateur.js";

const ELEVES = { liste: ["Alice", "Bruno"] },
  CLASSE = { "reglages/eleves.json": ELEVES, "reglages/tirage.json": { passes: ["Alice"], nombre: 1 } };
const refus = nom => new DOMException("panne d'essai", nom);
/** Un dossier de la classe déjà branché une fois sur ce poste : tous ses fichiers existent. */
async function classeDejaVue() {
  localStorage.clear();
  const dossier = unDossier(CLASSE);
  egal(await allumerGlacis(dossier), undefined);
  await Store.file;
  return dossier;
}
/** Les données de la classe d'une photo du dossier, sans ce que chaque poste y écrit de lui-même. */
const donneesDe = fichiers =>
  Object.fromEntries(
    Object.entries(fichiers).filter(([chemin]) => !/poste-actif|\/postes\/|^sauvegardes\//.test(chemin))
  );

for (const [nom, panne] of [
  ["l'accès est retiré", "NotAllowedError"],
  ["la clé est débranchée", "NotFoundError"],
  ["le disque ne répond plus", "NotReadableError"],
])
  bloc(`branchement : ${nom}, à n'importe quel moment : la vraie classe, ou débranché et dit`, async () => {
    for (let rang = 1; ; rang++) {
      const vrai_ = await classeDejaVue(),
        avant = donneesDe(await photo(vrai_));
      const { dossier, surveillance } = surveiller(vrai_, acces => (acces.rang >= rang ? refus(panne) : undefined));
      const erreur = await allumerGlacis(dossier);
      const moment = `${panne} dès l'accès n° ${rang} (${surveillance.acces.at(-1).geste} ${surveillance.acces.at(-1).chemin})`;
      if (erreur) {
        egal([Store.dir, Dossier.donneesLues, Dossier.enAttente()], [null, false, true], "débranché, " + moment);
        egal(messages.filter(texte => texte.startsWith("Dossier déconnecté")).length, 1, "dit une fois, " + moment);
      } else egal(Store.get("eleves"), ELEVES, "la classe est là, " + moment);
      egal(donneesDe(await photo(vrai_)), avant, "rien n'a changé dans le dossier, " + moment);
      if (!erreur) return;
    }
  });

bloc(
  "premier branchement coupé en route : ce qui se change ensuite sur la classe déjà lue n'est pas perdu",
  async () => {
    const CANTINE = { habitudes: { Alice: [1, 1, 1, 1] } };
    let apresUneLecture = 0;
    for (let rang = 1; ; rang++) {
      localStorage.clear(); // un ordinateur qui n'a jamais eu de dossier
      const vrai_ = unDossier({ ...CLASSE, "reglages/cantine.json": CANTINE }),
        { dossier, surveillance } = surveiller(vrai_, acces =>
          acces.rang >= rang ? refus("NotFoundError") : undefined
        );
      const erreur = await allumerGlacis(dossier),
        moment = `clé retirée dès l'accès n° ${rang} (${surveillance.acces.at(-1).chemin})`;
      if (!erreur) break;
      if (!Object.keys(Store.connus).length) {
        egal(
          Dossier.relie(),
          false,
          "rien n'a été lu : ce dossier ne sera pas attendu au prochain démarrage, " + moment
        );
        continue;
      }
      apresUneLecture++;
      egal(Dossier.enAttente(), true, "rien ne se fait tout seul sur une classe à moitié lue, " + moment);
      Store.set("cantine", { habitudes: { ...Store.get("cantine").habitudes, Bruno: [1, 0, 1, 0] } });
      await Dossier.brancher(vrai_);
      await Store.vider();
      const fichiers = await photo(vrai_),
        cantine = JSON.parse(fichiers["reglages/cantine.json"]),
        partout = Object.entries(fichiers).filter(([chemin]) => chemin.startsWith("reglages/cantine.json"));
      egal(cantine.habitudes.Bruno, [1, 0, 1, 0], "le changement est dans le dossier, " + moment);
      vrai(
        partout.some(([, texte]) => JSON.parse(texte).habitudes.Alice),
        "ce que le dossier disait d'Alice aussi, " + moment
      );
      egal(Store.get("eleves"), ELEVES, moment);
    }
    vrai(apresUneLecture > 5, "coupé à chaque lecture : " + apresUneLecture);
  }
);

bloc(
  "branchement : disque plein, la classe se lit ; ce qui ne peut pas s'écrire reste dans le navigateur",
  async () => {
    localStorage.clear();
    eteindreGlacis();
    localStorage.setItem("glacis:tirage", JSON.stringify({ passes: ["Bruno"], nombre: 2 })); // fait avant d'avoir un dossier
    const vrai_ = unDossier({ "reglages/eleves.json": ELEVES }),
      { dossier } = surveiller(vrai_, ({ change }) => (change ? refus("QuotaExceededError") : undefined));
    egal(await allumerGlacis(dossier), undefined, "le dossier reste branché");
    egal(Store.get("eleves"), ELEVES);
    egal(Store.get("tirage").passes, ["Bruno"]);
    egal(messages.length, 1, "un seul message, pas un par fichier : " + messages.join(" | "));
    vrai(HorsLigne.liste().includes("tirage"), "à verser plus tard");
    egal(await allumerGlacis(vrai_), undefined); // la place est revenue
    egal(JSON.parse((await photo(vrai_))["reglages/tirage.json"]).passes, ["Bruno"], "versé dans le dossier");
  }
);

for (const contenu of ["", "\0\0\0\0", " \n"])
  bloc(`fichier vide (${JSON.stringify(contenu)}) : jamais vu, il compte pour absent, sans fausse alerte`, async () => {
    localStorage.clear();
    const dossier = unDossier({ ...CLASSE, "reglages/tirage.json": contenu });
    egal(await allumerGlacis(dossier), undefined);
    egal(messages, []);
    const fichiers = await photo(dossier);
    egal(JSON.parse(fichiers["reglages/tirage.json"]), Store.get("tirage"));
    egal(
      Object.keys(fichiers).filter(chemin => chemin.includes("illisible")),
      []
    );
  });

for (const [nom, abimer] of [
  ["vide", dossier => dossier.poser("reglages/eleves.json", "")],
  ["disparu", dossier => dossier.retirer("reglages/eleves.json")],
])
  bloc(
    `fichier ${nom} alors que ce poste le connaissait : dit une fois, et pas remplacé par une classe vide`,
    async () => {
      const dossier = await classeDejaVue();
      abimer(dossier);
      egal(await allumerGlacis(dossier), undefined);
      egal(messages.length, 1);
      vrai(messages[0].includes("reglages/eleves.json"), messages[0]);
      vrai(messages[0].includes("sauvegarde"), "dit où le retrouver");
      vrai(!(await photo(dossier))["reglages/eleves.json"], "aucune classe vide écrite à sa place");
      // la synchronisation finit d'apporter le vrai fichier : il n'est pas remplacé par ce qui est fait ici
      dossier.poser("reglages/eleves.json", JSON.stringify(ELEVES));
      Store.set("eleves", { ...Store.get("eleves"), niveaux: ["CP"] });
      await Store.vider();
      egal(JSON.parse((await photo(dossier))["reglages/eleves.json"]).liste, ELEVES.liste, "la vraie liste reste");
    }
  );

/** Ouvre Glacis une heure plus tard, tant de jours après aujourd'hui (l'horloge peut être fausse) ; rend les messages. */
async function ouvrirLeJour(dossier, jours) {
  const vraieHeure = Date.now;
  Date.now = () => vraieHeure() + jours * 86400000;
  try {
    egal(await allumerGlacis(dossier), undefined);
    return messages.join(" | ");
  } finally {
    Date.now = vraieHeure;
  }
}
const ELEVES_JSON = "reglages/eleves.json";
/** Ce qui est écrit dans la liste des élèves ; rien : absente, ou vidée par une coupure. */
const listeEcrite = async dossier => (await photo(dossier))[ELEVES_JSON]?.replaceAll("\0", "");

for (const [nom, abimer] of [
  ["vide", dossier => dossier.poser(ELEVES_JSON, "\0\0\0")],
  ["disparu", dossier => dossier.retirer(ELEVES_JSON)],
])
  bloc(
    `fichier ${nom} : redit à chaque ouverture ; recréé après quatre jours d'ouverture, et c'est dit aussi`,
    async () => {
      const dossier = await classeDejaVue();
      abimer(dossier);
      // un ordinateur qui se croit en 2020, un autre jour en avance d'un an ; les vacances ne comptent pas
      for (const jours of [0, 0, -2190, 365, 20, 20]) {
        const dit = await ouvrirLeJour(dossier, jours);
        vrai(/plus dans le dossier.*reglages\/eleves\.json/.test(dit), `jour ${jours} : ${dit}`);
        vrai(!(await listeEcrite(dossier)), "rien n'est écrit à sa place");
      }
      const dit = await ouvrirLeJour(dossier, 21);
      vrai(/^Attendu depuis quatre jours d'ouverture.*: reglages\/eleves\.json\. Glacis repart de zéro/.test(dit), dit);
      vrai(await listeEcrite(dossier), "recréé");
      egal(await ouvrirLeJour(dossier, 22), "", "et c'est fini");
    }
  );

bloc("fichier disparu puis revenu : s'il disparaît de nouveau, l'attente repart de zéro", async () => {
  const dossier = await classeDejaVue(),
    texte = (await photo(dossier))[ELEVES_JSON];
  dossier.retirer(ELEVES_JSON);
  for (const jours of [0, 1, 2]) vrai(await ouvrirLeJour(dossier, jours), "attendu");
  dossier.poser(ELEVES_JSON, texte);
  egal(await ouvrirLeJour(dossier, 3), "", "revenu");
  dossier.retirer(ELEVES_JSON);
  for (const jours of [4, 5, 6, 7]) await ouvrirLeJour(dossier, jours);
  egal(await listeEcrite(dossier), undefined, "encore attendu");
});

bloc(
  "fichier du jour disparu : attendu ce jour-là seulement, Glacis n'ouvre plus ce fichier le lendemain",
  async () => {
    const dossier = await classeDejaVue(),
      duJour = Object.keys(await photo(dossier)).find(chemin => chemin.startsWith("suivi/"));
    dossier.retirer(duJour);
    vrai((await ouvrirLeJour(dossier, 0)).includes(duJour));
    egal(await ouvrirLeJour(dossier, 1), "");
    egal(localStorage.getItem("glacis-fichiers-attendus"), null, "rien n'est attendu pour toujours");
  }
);

bloc("deux dossiers : ce que ce poste sait de l'un ne se perd pas en ouvrant l'autre", async () => {
  const dossier = await classeDejaVue();
  dossier.retirer(ELEVES_JSON);
  vrai(await ouvrirLeJour(dossier, 0), "attendu");
  const attendus = localStorage.getItem("glacis-fichiers-attendus"),
    autre = unDossier(CLASSE, "Autre classe");
  egal(await allumerGlacis(autre), undefined);
  egal(localStorage.getItem("glacis-fichiers-attendus"), attendus);
  autre.retirer("reglages/tirage.json");
  vrai(await ouvrirLeJour(autre, 0), "attendu là aussi");
  const lesDeux = JSON.parse(localStorage.getItem("glacis-fichiers-attendus") ?? "{}");
  egal(Object.keys(lesDeux).length, 2);
  egal({ ...lesDeux, ...JSON.parse(attendus ?? "{}") }, lesDeux, "les jours comptés pour le premier restent");
  vrai((await ouvrirLeJour(dossier, 1)).includes(ELEVES_JSON), "toujours connu, et pas recréé vide");
  egal(await listeEcrite(dossier), undefined);
});

bloc("un dossier vide du même nom : attendu comme un fichier ; il se remplit avec le travail", async () => {
  await classeDejaVue();
  const neuf = unDossier();
  const dit = await ouvrirLeJour(neuf, 0);
  egal(messages.length, 1);
  vrai(dit.includes("Si la synchronisation n'a pas fini, attendez, puis rechargez"), dit);
  vrai(dit.includes("dossier neuf"), dit);
  vrai(!(await listeEcrite(neuf)), "la vraie liste peut encore arriver");
  messages.length = 0;
  await Dossier.recharger(); // trop tôt : rien n'est encore arrivé
  vrai(messages[0].includes("ne sont plus dans le dossier"), "redit : " + messages);
  egal(await listeEcrite(neuf), undefined, "et rien n'est écrit");
  neuf.poser("reglages/tirage.json", JSON.stringify(CLASSE["reglages/tirage.json"])); // il arrive par morceaux
  vrai((await ouvrirLeJour(neuf, 0)).includes(ELEVES_JSON), "ce qui manque encore est redit");
  egal(await listeEcrite(neuf), undefined);
  Store.set("eleves", { liste: ["Chloé"], horsTirage: [] });
  await Store.vider();
  egal(JSON.parse(await listeEcrite(neuf)).liste, ["Chloé"]);
  for (const jours of [1, 2, 3]) vrai(!(await ouvrirLeJour(neuf, jours)).includes(ELEVES_JSON), "elle y est");
  vrai((await ouvrirLeJour(neuf, 4)).includes("Glacis repart de zéro"));
  egal(await ouvrirLeJour(neuf, 5), "", "le dossier est le sien");
});

bloc("fichier abîmé : copié à côté ; si la copie échoue, il n'est jamais remplacé", async () => {
  localStorage.clear();
  const morceau = '{"liste": ["Alice", "Bru',
    vrai_ = unDossier({ ...CLASSE, "reglages/eleves.json": morceau });
  let refuser = true;
  const { dossier } = surveiller(vrai_, ({ chemin, change }) =>
    refuser && change && chemin.includes("illisible") ? refus("QuotaExceededError") : null
  );
  egal(await allumerGlacis(dossier), undefined);
  vrai(messages[0].includes("n'a pas pu en garder une copie"), messages[0]);
  Store.set("eleves", { liste: ["Chloé"], horsTirage: [] });
  await Store.vider();
  egal((await photo(vrai_))["reglages/eleves.json"], morceau, "ce qui reste lisible à l'œil est gardé");
  vrai(HorsLigne.liste().includes("eleves"), "le travail d'ici attend dans le navigateur");
  refuser = false;
  for (const cle of Store.aReprendre) Store.attente.add(cle);
  await Store.vider();
  const fichiers = await photo(vrai_);
  egal(JSON.parse(fichiers["reglages/eleves.json"]).liste, ["Chloé"]);
  egal(Object.entries(fichiers).filter(([chemin]) => chemin.includes("illisible"))[0][1], morceau);
});

bloc("un fichier absent à la lecture, arrivé juste avant d'être créé, n'est pas remplacé", async () => {
  localStorage.clear();
  const vrai_ = unDossier({ "reglages/tirage.json": CLASSE["reglages/tirage.json"] });
  const { dossier } = surveiller(vrai_, ({ geste, chemin }) => {
    // la synchronisation apporte la liste des élèves après la première lecture, avant la création des fichiers absents
    if (geste === "lister" && chemin === "") vrai_.poser("reglages/eleves.json", JSON.stringify(ELEVES));
  });
  egal(await allumerGlacis(dossier), undefined);
  egal(Store.get("eleves"), ELEVES);
  egal(JSON.parse((await photo(vrai_))["reglages/eleves.json"]), ELEVES);
});

bloc("numéro de format qui ne se lit pas : le dossier n'est pas pris pour un ancien", async () => {
  const plusRecent = JSON.stringify({ formatVersion: FormatDossier.ACTUEL + 1 });
  localStorage.clear();
  const vrai_ = unDossier({ ...CLASSE, "reglages/format.json": plusRecent });
  let essais = 0;
  const { dossier } = surveiller(vrai_, ({ geste, chemin }) =>
    chemin === "reglages/format.json" && geste === "ouvrir un fichier" && ++essais <= 2
      ? refus("NotReadableError")
      : null
  );
  egal(await allumerGlacis(dossier), undefined);
  vrai(Store.lectureSeule, "relu après un refus passager : dossier plus récent, lecture seule");
  egal((await photo(vrai_))["reglages/format.json"], plusRecent);
  // un refus qui dure : on n'ouvre pas un dossier dont on ne sait rien
  const durable = surveiller(vrai_, ({ chemin }) =>
    chemin === "reglages/format.json" ? refus("NotReadableError") : null
  );
  vrai(await allumerGlacis(durable.dossier), "le branchement échoue");
  egal(Store.dir, null);
  egal((await photo(vrai_))["reglages/format.json"], plusRecent);
});

bloc("pendant la séance : un numéro de format qui ne se lit pas est relu avant l'écriture suivante", async () => {
  const vrai_ = await classeDejaVue();
  let refuser = false;
  const { dossier } = surveiller(vrai_, ({ chemin }) =>
    refuser && chemin === "reglages/format.json" ? refus("NotReadableError") : null
  );
  await allumerGlacis(dossier);
  Store.verifieLe = 0;
  refuser = true;
  Store.set("tirage", { passes: ["Bruno"], nombre: 1 });
  await Store.vider();
  refuser = false;
  vrai_.poser("reglages/format.json", JSON.stringify({ formatVersion: FormatDossier.ACTUEL + 1 }));
  Store.set("tirage", { passes: ["Alice", "Bruno"], nombre: 1 });
  await Store.vider();
  vrai(Store.lectureSeule, "le dossier passé à un format plus récent est vu dès l'écriture suivante");
});

const PLUS_RECENT = JSON.stringify({ formatVersion: FormatDossier.ACTUEL + 1 }),
  FORMAT = "reglages/format.json";

bloc("numéro de format à moitié écrit par la synchronisation : relu, le dossier plus récent est reconnu", async () => {
  localStorage.clear();
  const vrai_ = unDossier({ ...CLASSE, [FORMAT]: PLUS_RECENT.slice(0, 9) });
  let lectures = 0;
  const { dossier } = surveiller(vrai_, ({ geste, chemin }) => {
    if (geste === "lire" && chemin === FORMAT && ++lectures === 2) vrai_.poser(FORMAT, PLUS_RECENT);
  });
  egal(await allumerGlacis(dossier), undefined);
  vrai(Store.lectureSeule, "lecture seule");
  egal((await photo(vrai_))[FORMAT], PLUS_RECENT);
});

bloc(
  "dossier plus récent : aucun module n'y écrit, et le travail fait sans lui attend dans le navigateur",
  async () => {
    const vrai_ = await classeDejaVue();
    eteindreGlacis();
    Store.set("tirage", { passes: ["Bruno"], nombre: 1 });
    egal(HorsLigne.liste(), ["tirage"]);
    vrai_.poser(FORMAT, PLUS_RECENT);
    const avant = await photo(vrai_);
    egal(await allumerGlacis(vrai_), undefined);
    vrai(Store.lectureSeule, "lecture seule");
    for (const chemin of ["reglages/tirage.json", "rapports/P1.md", "neuf/essai.txt"])
      vrai(
        await Store.ecrire(chemin, "écrit").then(
          () => "",
          erreur => erreur.message
        ),
        "refusé : " + chemin
      );
    egal(await photo(vrai_), avant, "rien n'a changé dans le dossier");
    egal(HorsLigne.liste(), ["tirage"]);
    egal(
      JSON.parse(localStorage.getItem("glacis:tirage")).passes,
      ["Bruno"],
      "gardé pour la prochaine version de Glacis"
    );
    egal(await allumerGlacis(vrai_), undefined);
    vrai(
      messages.some(texte => texte.includes("version plus récente de Glacis")),
      "dit à chaque branchement"
    );
  }
);

bloc(
  "dossier passé à une version plus récente, et copie à côté refusée : le travail reste dans le navigateur",
  async () => {
    const vrai_ = await classeDejaVue();
    let refuser = false;
    const { dossier } = surveiller(vrai_, ({ change }) =>
      refuser && change ? refus("QuotaExceededError") : undefined
    );
    await allumerGlacis(dossier);
    vrai_.poser(FORMAT, PLUS_RECENT);
    Store.verifieLe = 0;
    refuser = true;
    Store.set("tirage", { passes: ["Bruno"], nombre: 1 });
    egal(await Store.vider(), false);
    vrai(Store.lectureSeule, "lecture seule");
    egal(HorsLigne.liste(), ["tirage"]);
    egal(JSON.parse(localStorage.getItem("glacis:tirage")).passes, ["Bruno"]);
  }
);

bloc("migration d'un ancien dossier refusée par le disque : son numéro ne dit pas qu'elle est faite", async () => {
  localStorage.clear();
  const ancien = { ...CLASSE, "reglages/eleves.json": { liste: ["Alice"], horsTirage: [] } };
  const vrai_ = unDossier(ancien);
  const { dossier } = surveiller(vrai_, ({ change, chemin }) =>
    change && chemin.startsWith("sauvegardes/avant") ? refus("QuotaExceededError") : undefined
  );
  const migration = FormatDossier.MIGRATIONS[0],
    { migrer } = migration;
  /** Une migration dont la copie d'avant est refusée. */
  migration.migrer = (textes, acces) =>
    acces.ecrire("sauvegardes/avant-essai/a.json", "{}").then(
      () => ({}),
      erreur => ({ erreur })
    );
  egal(await allumerGlacis(dossier), undefined);
  migration.migrer = migrer;
  egal((await photo(vrai_))[FORMAT], undefined, "elle sera refaite au prochain branchement");
});

bloc("fichier dont la lecture est refusée : le message dit lequel, et l'erreur garde son nom", async () => {
  const vrai_ = await classeDejaVue();
  const { dossier } = surveiller(vrai_, ({ geste, chemin }) =>
    geste === "lire" && chemin === "reglages/eleves.json" ? refus("NotReadableError") : undefined
  );
  egal((await allumerGlacis(dossier)).name, "NotReadableError", "débranché");
  vrai(messages.at(-1).includes("reglages/eleves.json"), messages.at(-1));
});

bloc("fichier vide pendant toutes les relectures, puis apporté par la synchronisation : il est lu", async () => {
  const vrai_ = await classeDejaVue();
  vrai_.poser("reglages/eleves.json", "");
  let lectures = 0;
  const { dossier } = surveiller(vrai_, ({ geste, chemin }) => {
    if (geste !== "lire" || chemin !== "reglages/eleves.json") return;
    if (++lectures === Store.REPRISES.length + 2) vrai_.poser(chemin, JSON.stringify(ELEVES));
  });
  egal(await allumerGlacis(dossier), undefined);
  egal(Store.get("eleves"), ELEVES);
});

bloc("beaucoup de fichiers disparus : le message en nomme trois et compte les autres", async () => {
  for (const [disparus, attendu] of [
    [4, " et 1 autre."],
    [5, " et 2 autres."],
  ]) {
    localStorage.clear();
    const vrai_ = unDossier({});
    await allumerGlacis(vrai_);
    await Store.vider();
    const fichiers = Object.keys(await photo(vrai_)).filter(chemin => /^[a-z]+\/[a-z-]+\.json$/.test(chemin)),
      retires = fichiers.filter(chemin => !/format|poste-actif/.test(chemin)).slice(0, disparus);
    egal(retires.length, disparus, "assez de fichiers : " + fichiers);
    for (const chemin of retires) vrai_.retirer(chemin);
    await allumerGlacis(vrai_);
    vrai(
      messages.some(texte => texte.includes(attendu)),
      messages.join(" | ")
    );
  }
});
