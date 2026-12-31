// couvre: coeur/stockage-fichiers.js coeur/stockage-ecritures.js coeur/stockage-postes.js
/* Le dossier se dérobe pendant la séance : clé USB retirée, Nuage arrêté, fichier d'un jour passé tenu par un autre logiciel
   ou abîmé. Une journée qui ne se lit pas ne passe jamais, sans un mot, pour une journée vide ; et au retour du dossier, tout
   ce qui y était et tout ce qui a été fait entre-temps s'y trouve. */
import {
  Store,
  allumerGlacis,
  eteindreGlacis,
  finDesSuites,
  messages,
  photo,
  surveiller,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";

const HIER = "jour:2026-11-03",
  FICHIER_DHIER = "suivi/2026-11-03.json",
  APPEL_DHIER = { date: "2026-11-03", absents: ["Alice"] };

/** Une classe ouverte, dont le dossier peut tomber en panne ensuite. */
async function classeOuverte(fichierDHier = APPEL_DHIER) {
  const vraiDossier = unDossier({ "reglages/eleves.json": { liste: ["Alice"] }, [FICHIER_DHIER]: fichierDHier }),
    panne = { regle: () => undefined };
  await allumerGlacis(vraiDossier);
  await allumerGlacis(surveiller(vraiDossier, acces => panne.regle(acces)).dossier);
  messages.length = 0;
  return { vraiDossier, panne };
}
const absent = () => new DOMException("introuvable", "NotFoundError");

bloc("clé retirée : une journée passée ne paraît pas vide sans que Glacis le dise", async () => {
  const { panne } = await classeOuverte();
  panne.regle = absent; // le navigateur répond « introuvable » pour tout, comme pour un fichier qui n'existe pas
  egal(await Store.lireCle(HIER), null, "elle ne se lit pas");
  await Store.lireCle(HIER);
  egal(messages.length, 1, "dit une seule fois : " + messages);
  vrai(messages[0].includes(FICHIER_DHIER), "le message nomme le fichier : " + messages[0]);
  panne.regle = () => undefined;
  egal(await Store.lireCle(HIER), APPEL_DHIER, "la clé remise, la journée revient");
});

bloc("fichier d'un jour tenu par un autre logiciel, ou abîmé : dit aussi", async () => {
  const { panne } = await classeOuverte();
  panne.regle = ({ chemin }) => chemin === FICHIER_DHIER && new DOMException("tenu", "NotReadableError");
  egal(await Store.lireCle(HIER), null, "il ne se lit pas");
  egal(messages.length, 1, "tenu : " + messages);

  await classeOuverte('{"date":"2026-11-03","abs');
  egal(await Store.lireCle(HIER), null, "un fichier à moitié écrit ne se lit pas");
  egal(messages.length, 1, "abîmé : " + messages);
});

bloc("une journée qui n'a jamais existé ne fait rien dire", async () => {
  await classeOuverte();
  egal(await Store.lireCle("jour:2026-11-02"), null, "rien ce jour-là");
  egal(messages, [], "aucun message");
});

/** Au retour du dossier : la même séance réessaie toute seule, ou Glacis est rouvert. */
const RETOURS = {
  /** Avance la prochaine reprise (une demi-minute sinon). */
  async "même séance"() {
    clearTimeout(Store.reprise);
    Object.assign(Store, { delaiReprise: 1, reprise: null });
    Store.reprendrePlusTard();
    await finDesSuites();
    await Store.vider();
  },
  "Glacis rouvert": vraiDossier => allumerGlacis(vraiDossier),
};

bloc("clé retirée, travail continué, clé remise : ce qui y était et ce qui a été fait sont là", async () => {
  for (const [retour, reprendre] of Object.entries(RETOURS)) {
    const { vraiDossier, panne } = await classeOuverte();
    await finDesSuites();
    const avant = await photo(vraiDossier);
    panne.regle = absent;
    await Store.lireCle(HIER); // paraît vide
    Store.set("eleves", { liste: ["Alice", "Bruno"], horsTirage: [] });
    Store.set(HIER, { date: "2026-11-03", absents: [], cantine: { Alice: "froid" } });
    await Store.vider();
    egal(await photo(vraiDossier), avant, "rien ne s'écrit pendant la panne");
    panne.regle = () => undefined;
    await reprendre(vraiDossier);
    const apres = await photo(vraiDossier),
      deHier = Object.keys(apres).filter(chemin => chemin.startsWith(FICHIER_DHIER));
    egal(JSON.parse(apres["reglages/eleves.json"]).liste, ["Alice", "Bruno"], "les élèves, " + retour);
    const versions = deHier.map(chemin => JSON.parse(apres[chemin]));
    vrai(
      versions.some(({ absents }) => absents.includes("Alice")),
      `l'absence d'Alice est toujours quelque part, ${retour} : ${JSON.stringify(versions)}`
    );
    vrai(
      versions.some(({ cantine }) => cantine?.Alice === "froid"),
      `son repas aussi, ${retour} : ${JSON.stringify(versions)}`
    );
  }
});

bloc("aucun dossier : une journée que seul le navigateur garde se lit", async () => {
  eteindreGlacis();
  localStorage.setItem("glacis:" + HIER, JSON.stringify(APPEL_DHIER));
  egal(await Store.lireCle(HIER), APPEL_DHIER);
});

bloc("ce qui change s'écrit tout seul dans le dossier, sans que rien ne le demande", async () => {
  const { vraiDossier } = await classeOuverte();
  Store.set("eleves", { liste: ["Alice", "Bruno"] });
  await new Promise(fin => setTimeout(fin, 900)); // les écritures sont groupées pendant 0,7 s
  egal(JSON.parse((await photo(vraiDossier))["reglages/eleves.json"]), { liste: ["Alice", "Bruno"] });
});
