// couvre: coeur/sauvegardes-restauration.js coeur/sauvegardes.js coeur/stockage.js
/* Une restauration interrompue, reprise au démarrage suivant : coupée de nouveau, préparation ou copie de sécurité abîmée, carnet
   illisible, clé retirée. Elle finit, ou l'état d'avant revient, ou Glacis demande ; jamais une classe mélangée sans le dire. */
import { COUPURE, Store, allumerGlacis, couperPartout, messages, photo, surveiller } from "./dossier-a-pannes.mjs";
import {
  ANCIEN,
  classeSauvegardee,
  donneesDe,
  enTexte,
  etatEntier,
  preparations,
  questions,
  restaurer,
} from "./classe-sauvegardee.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Empreinte } from "../../src/coeur/empreinte.js";

const PREPARATION = "sauvegardes/_restauration/";

bloc("reprise d'une restauration : coupée elle aussi à chaque étape, elle finit par aller au bout", async () => {
  /** Une classe dont la restauration s'est arrêtée après le premier fichier remplacé. */
  const restaurationArretee = async () => {
    const vraiDossier = await classeSauvegardee();
    let remplaces = 0;
    const { dossier, surveillance } = surveiller(vraiDossier, ({ geste, chemin }) =>
      geste === "ouvrir" &&
      !chemin.startsWith("sauvegardes/") &&
      /eleves|tirage|P1|2026-10/.test(chemin) &&
      remplaces++ > 0
        ? COUPURE
        : undefined
    );
    await Promise.race([restaurer(dossier), surveillance.coupee]);
    vrai((await preparations(vraiDossier)).includes("sauvegardes/_restauration/_bascule.json"), "le carnet attend");
    return vraiDossier;
  };
  await couperPartout({
    dossierDeDepart: restaurationArretee,
    geste: allumerGlacis,
    /** Au second réveil, tout est restauré. */
    constater: async (dossier, coupure) => {
      egal(await etatEntier(dossier, coupure), "après", coupure);
      egal(await preparations(dossier), [], coupure);
    },
  });
});

/** Une restauration arrêtée après avoir remplacé un fichier (ou plusieurs), puis ce qu'on y abîme. */
async function restaurationAbimee(abimer, faits = 1) {
  const vraiDossier = await classeSauvegardee();
  let remplaces = 0;
  const { dossier, surveillance } = surveiller(vraiDossier, ({ geste, chemin }) =>
    geste === "ouvrir" && Object.hasOwn(ANCIEN, chemin) && remplaces++ >= faits ? COUPURE : undefined
  );
  await Promise.race([restaurer(dossier), surveillance.coupee]);
  const avant = Object.keys(await photo(vraiDossier)).find(chemin => /avant-restauration_[^/]*\/_sauv/.test(chemin));
  await abimer(vraiDossier, avant.split("/")[1]);
  questions.length = 0;
  return vraiDossier;
}

bloc("reprise : la préparation est abîmée, l'état d'avant revient, et le message le dit", async () => {
  const dossier = await restaurationAbimee(vraiDossier =>
    vraiDossier.poser("sauvegardes/_restauration/reglages/tirage.json", "{}")
  );
  egal(await allumerGlacis(dossier), undefined);
  egal(await etatEntier(dossier, "préparation abîmée"), "avant");
  vrai(
    messages.some(texte => texte.includes("données d'avant ont été remises en place")),
    messages.join(" | ")
  );
  egal(await preparations(dossier), []);
  egal(questions, [], "aucune question : tout est entier");
});

bloc(
  "reprise impossible des deux côtés : Glacis demande, et n'ouvre pas une classe mélangée sans le dire",
  async () => {
    const abimer = (vraiDossier, copie) => {
      vraiDossier.poser("sauvegardes/_restauration/reglages/tirage.json", "{}");
      vraiDossier.poser(`sauvegardes/${copie}/reglages/eleves.json`, "{}");
    };
    const dossier = await restaurationAbimee(abimer);
    const oui = Dialogue.confirmer;
    Dialogue.confirmer = async texte => (questions.push(texte), false);
    try {
      vrai(await allumerGlacis(dossier), "le dossier ne s'ouvre pas");
      egal([Store.dir, questions.length], [null, 1]);
      vrai(questions[0].includes("données de la sauvegarde et des données d'avant"), questions[0]);
      vrai((await preparations(dossier)).length > 0, "le carnet attend le prochain essai");
    } finally {
      Dialogue.confirmer = oui;
    }
    egal(await allumerGlacis(dossier), undefined, "« Ouvrir quand même »");
    egal(await preparations(dossier), []);
    egal(await allumerGlacis(dossier), undefined);
    egal(questions.length, 2, "la question n'est plus posée ensuite");
  }
);

bloc(
  "retour en arrière impossible pour un seul fichier : aucun autre n'est remis, rien n'est mélangé de plus",
  async () => {
    const dossier = await restaurationAbimee((vraiDossier, copie) => {
      vraiDossier.poser("sauvegardes/_restauration/suivi/2026-10-01.json", "{}");
      vraiDossier.poser(`sauvegardes/${copie}/reglages/tirage.json`, "{}");
    }, 3);
    const arretee = await donneesDe(dossier),
      oui = Dialogue.confirmer;
    egal(
      arretee["reglages/eleves.json"],
      enTexte(ANCIEN["reglages/eleves.json"]),
      "trois fichiers sont déjà remplacés"
    );
    Dialogue.confirmer = async () => false;
    try {
      vrai(await allumerGlacis(dossier), "le dossier ne s'ouvre pas");
    } finally {
      Dialogue.confirmer = oui;
    }
    egal(await donneesDe(dossier), arretee);
  }
);

bloc("reprise impossible parce que la clé est partie : aucune question, elle reprendra à son retour", async () => {
  const vraiDossier = await restaurationAbimee(() => {});
  let partie = false;
  const { dossier } = surveiller(vraiDossier, ({ change, chemin }) => {
    partie ||= !!change && chemin.startsWith("suivi/");
    return partie ? new DOMException("clé retirée", "NotFoundError") : undefined;
  });
  vrai(await allumerGlacis(dossier), "le dossier ne s'ouvre pas");
  egal(questions, []);
  egal(
    messages.filter(texte => !texte.startsWith("Dossier déconnecté")),
    [],
    "et rien de faux n'est dit"
  );
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(await etatEntier(vraiDossier, "clé remise"), "après");
});

for (const [nom, contenu] of [
  ["vide", ""],
  ["à moitié écrit", '{"sauvegarde":"2026'],
])
  bloc(`reprise : un carnet ${nom} ne bloque pas Glacis et n'écrit rien`, async () => {
    const dossier = await classeSauvegardee();
    dossier.poser("sauvegardes/_restauration/_bascule.json", contenu);
    dossier.poser("sauvegardes/_restauration/reglages/eleves.json", enTexte(ANCIEN["reglages/eleves.json"]));
    egal(await allumerGlacis(dossier), undefined);
    egal(await etatEntier(dossier, "carnet " + nom), "avant");
    egal(await preparations(dossier), []);
    vrai(
      messages.some(texte => texte.includes("restauration a été interrompue")),
      messages.join(" | ")
    );
    await allumerGlacis(dossier);
    egal(messages, [], "dit une seule fois");
  });

for (const [nom, forger] of [
  ["remplacerait la page d'une appli", { annexes: ["Applis/jeu/index.html"] }],
  ["remplacerait un fichier hors de la classe", { fichiers: ["reglages/../autre.json"] }],
  ["retirerait la liste des élèves", { gardees: [{ chemin: "reglages/tirage.json", copie: "reglages/eleves.json" }] }],
])
  bloc(`reprise : un carnet qui ${nom} est refusé tout entier`, async () => {
    const dossier = await classeSauvegardee(),
      texte = enTexte(ANCIEN["reglages/tirage.json"]),
      sha256 = await Empreinte.sha256(new TextEncoder().encode(texte)),
      /** Le chemin et l'empreinte de chaque fichier annoncé. */
      annoncer = (chemins = []) => chemins.map(chemin => ({ chemin, sha256 })),
      { fichiers = ["reglages/tirage.json"], annexes, gardees = [] } = forger;
    for (const chemin of [...fichiers, ...(annexes ?? [])]) dossier.poser(PREPARATION + chemin, texte);
    dossier.poser(
      PREPARATION + "_bascule.json",
      enTexte({
        sauvegarde: "2026-11-04_10-00-00-000_aaaaa",
        avant: "avant-restauration_2026-11-04_10-00-00-000_aaaaa",
        fichiers: annoncer(fichiers),
        annexes: annoncer(annexes),
        gardees: gardees.map(gardee => ({ ...gardee, sha256 })),
      })
    );
    egal(await allumerGlacis(dossier), undefined);
    egal(await etatEntier(dossier, "carnet refusé"), "avant");
    egal((await photo(dossier))["Applis/jeu/index.html"], undefined);
    egal(await preparations(dossier), []);
  });

bloc("reprise : un carnet illisible un instant (synchronisation) est relu, un refus de lire débranche", async () => {
  const dossier = await restaurationAbimee(() => {});
  const { dossier: refuse } = surveiller(dossier, ({ geste, chemin }) =>
    geste === "lire" && chemin.endsWith("_bascule.json") ? new DOMException("panne d'essai", "NotReadableError") : null
  );
  vrai(await allumerGlacis(refuse), "le dossier ne s'ouvre pas à moitié restauré");
  egal(Store.dir, null);
  const carnet = (await photo(dossier))["sauvegardes/_restauration/_bascule.json"];
  dossier.poser("sauvegardes/_restauration/_bascule.json", carnet.slice(0, 20));
  // la fin du carnet arrive après la première lecture ; sans attendre entre deux lectures, Glacis le croirait perdu
  const reprises = Store.REPRISES;
  Store.REPRISES = [20, 20];
  let arrivee;
  const { dossier: enRoute } = surveiller(dossier, ({ geste, chemin }) => {
    if (geste === "lire" && chemin.endsWith("_bascule.json"))
      arrivee ??= setTimeout(() => dossier.poser("sauvegardes/_restauration/_bascule.json", carnet), 5);
  });
  try {
    egal(await allumerGlacis(enRoute), undefined);
  } finally {
    Store.REPRISES = reprises;
  }
  egal(await etatEntier(dossier, "carnet arrivé en deux fois"), "après");
});
