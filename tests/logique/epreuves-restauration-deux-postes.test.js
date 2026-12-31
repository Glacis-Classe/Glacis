// couvre: coeur/sauvegardes-reprise.js coeur/sauvegardes-restauration.js coeur/sauvegardes.js
/* Une restauration vue par un autre poste : le carnet d'une bascule est un fichier du dossier, il voyage avec la clé USB et la
   synchronisation. Un poste ne défait jamais ce qu'un autre a restauré, et ce qu'un autre a écrit pendant une restauration est
   remis en place, ou dit. */
import {
  COUPURE,
  Store,
  allumerGlacis,
  finDesSuites,
  messages,
  photo,
  surveiller,
  unDossier,
} from "./dossier-a-pannes.mjs";
import {
  ACTUEL,
  classeSauvegardee,
  enTexte,
  etatEntier,
  preparations,
  questions,
  restaurer,
} from "./classe-sauvegardee.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";

const CARNET = "sauvegardes/_restauration/_bascule.json",
  AILLEURS = enTexte({ passes: ["Chloé"], nombre: 1 }),
  repondreOui = Dialogue.confirmer;
/** L'enseignant répond ainsi aux questions posées pendant ce geste ; rend les questions. */
async function enRepondant(reponse, geste) {
  questions.length = 0;
  Dialogue.confirmer = async texte => (questions.push(texte), reponse);
  try {
    return { rendu: await geste(), posees: [...questions] };
  } finally {
    Dialogue.confirmer = repondreOui;
  }
}
/** Un dossier dont la restauration s'arrête net avant de remplacer le tirage : les élèves sont déjà restaurés. */
async function restaurationCoupee(regle = () => undefined) {
  const dossier = await classeSauvegardee();
  let carnetEcrit = false;
  const { dossier: surveille, surveillance } = surveiller(dossier, acces => {
    if (acces.chemin === CARNET && acces.geste === "fermer") carnetEcrit = true;
    const coupee = carnetEcrit && acces.change && acces.chemin.startsWith("suivi/");
    return coupee ? COUPURE : regle(acces, dossier);
  });
  restaurer(surveille).catch(() => {});
  await surveillance.coupee;
  await finDesSuites();
  return dossier;
}
const copiesACote = async dossier => Object.keys(await photo(dossier)).filter(chemin => chemin.includes(".conflit-"));

bloc("clé USB retirée en pleine restauration, puis branchée ailleurs : Glacis demande, et la termine", async () => {
  const cle = await restaurationCoupee();
  localStorage.clear(); // un autre ordinateur
  const avantLaQuestion = await photo(cle);
  const attendre = await enRepondant(false, () => allumerGlacis(cle).catch(erreur => erreur));
  egal([attendre.posees.length, Store.dir], [1, null], "elle attend : le dossier n'est pas ouvert");
  vrai(attendre.posees[0].includes("n'est pas finie dans ce dossier"), attendre.posees[0]);
  vrai(
    messages.some(texte =>
      /Dossier déconnecté : une restauration commencée sur « .+ » n'est pas encore finie/.test(texte)
    ),
    messages.join(" | ")
  );
  const apresLaQuestion = await photo(cle);
  for (const chemin of Object.keys(avantLaQuestion).filter(chemin => !/^reglages\/poste/.test(chemin)))
    egal(apresLaQuestion[chemin], avantLaQuestion[chemin], "rien n'a bougé : " + chemin);

  const finir = await enRepondant(true, () => allumerGlacis(cle));
  egal(finir.posees.length, 1);
  egal(await etatEntier(cle, "terminée ailleurs"), "après");
  egal(await preparations(cle), []);
});

bloc("restauration interrompue ici : elle se termine toute seule, sans question", async () => {
  const dossier = await restaurationCoupee();
  egal((await enRepondant(false, () => allumerGlacis(dossier))).posees, []);
  egal(await etatEntier(dossier, "terminée ici"), "après");
  egal(localStorage.getItem("glacis-bascule"), null, "et elle est oubliée");
});

bloc("carnet d'une version qui ne nommait pas son poste : la restauration est terminée comme avant", async () => {
  const dossier = await restaurationCoupee(),
    { poste, ...ancien } = JSON.parse((await photo(dossier))[CARNET]);
  vrai(poste, "le carnet nomme son poste");
  dossier.poser(CARNET, JSON.stringify(ancien));
  localStorage.clear();
  egal((await enRepondant(false, () => allumerGlacis(dossier))).posees, []);
  egal(await etatEntier(dossier, "ancien carnet"), "après");
});

bloc("restauration finie ailleurs, son carnet pas encore retiré ici : rien à demander, rien à refaire", async () => {
  const dossierA = await classeSauvegardee();
  let carnet = null;
  const { dossier } = surveiller(dossierA, async ({ geste, chemin }) => {
    if (geste === "retirer" && chemin === CARNET) carnet = (await photo(dossierA))[CARNET] ?? carnet;
  });
  egal(await restaurer(dossier), true);
  dossierA.poser(CARNET, carnet);
  localStorage.clear();
  egal((await enRepondant(false, () => allumerGlacis(dossierA))).posees, []);
  egal(await etatEntier(dossierA, "carnet en retard"), "après");
  egal(await preparations(dossierA), []);
  vrai(!messages.some(texte => texte.includes("restauration")), messages.join(" | "));
});

bloc(
  "carnet arrivé sans sa préparation : l'autre poste n'annule rien, même si l'enseignant veut finir ici",
  async () => {
    const dossierA = await classeSauvegardee();
    let carnetEcrit = false,
      recu = null;
    const { dossier } = surveiller(dossierA, async ({ geste, chemin }) => {
      if (chemin === CARNET && geste === "fermer") carnetEcrit = true;
      // juste avant le troisième fichier : les deux premiers sont restaurés, le carnet est là
      if (carnetEcrit && !recu && geste === "ouvrir" && chemin === "reglages/tirage.json") recu = await photo(dossierA);
    });
    egal(await restaurer(dossier), true, "A restaure sans panne");
    const finSurA = await photo(dossierA),
      arrive = Object.fromEntries(
        Object.entries(recu).filter(([chemin]) => chemin === CARNET || !chemin.startsWith("sauvegardes/_restauration/"))
      );
    const dossierB = unDossier(arrive);
    localStorage.clear();
    const { posees } = await enRepondant(true, () => allumerGlacis(dossierB));
    egal(posees.length, 2, "finir ici ? impossible ; ouvrir quand même ?");
    const surB = await photo(dossierB),
      reuni = { ...finSurA };
    // la synchronisation finit : ce que B a changé garde la version de B, le reste celle de A
    for (const chemin of new Set([...Object.keys(arrive), ...Object.keys(surB)])) {
      if (surB[chemin] === arrive[chemin] || /poste-actif|\/postes\//.test(chemin)) continue;
      if (chemin in surB) reuni[chemin] = surB[chemin];
      else delete reuni[chemin];
    }
    egal(await etatEntier(unDossier(reuni), "synchronisation finie, " + messages.join(" | ")), "après");
  }
);

bloc(
  "terminée ailleurs avant l'arrivée de la copie de sécurité : ce que ce poste avait est gardé à côté, et dit",
  async () => {
    const surA = await photo(await restaurationCoupee()),
      arrive = Object.entries(surA).filter(([chemin]) => !chemin.startsWith("sauvegardes/avant-restauration_")),
      dossierB = unDossier({ ...Object.fromEntries(arrive), "suivi/2026-10-01.json": AILLEURS });
    localStorage.clear();
    egal((await enRepondant(true, () => allumerGlacis(dossierB))).posees.length, 1);
    egal(await etatEntier(dossierB, "terminée sans la copie de sécurité"), "après");
    const fichiers = await photo(dossierB),
      copies = await copiesACote(dossierB),
      remplaces = {
        "Applis/jeu/donnees/scores/manche-1.txt": ACTUEL["Applis/jeu/donnees/scores/manche-1.txt"],
        "suivi/2026-10-01.json": AILLEURS,
        "themes/mer.json": enTexte(ACTUEL["themes/mer.json"]),
      };
    egal(Object.fromEntries(copies.map(copie => [copie.split(".conflit-")[0], fichiers[copie]])), remplaces);
    vrai(
      messages.some(texte => texte.startsWith("La copie faite avant la restauration n'a pas tout")),
      messages.join(" | ")
    );
    for (const copie of copies)
      vrai(
        messages.some(texte => texte.includes(copie)),
        messages.join(" | ")
      );
  }
);

/** Un autre poste enregistre le tirage juste après la copie de sécurité. */
function autrePosteEnregistre() {
  let pose = false;
  return ({ chemin }, dossier) => {
    if (pose || chemin !== CARNET) return;
    pose = true;
    dossier.poser("reglages/tirage.json", AILLEURS);
  };
}

bloc("restauration annulée : ce qu'un autre poste a écrit entre-temps revient à sa place", async () => {
  const vraiDossier = await classeSauvegardee(),
    enregistrer = autrePosteEnregistre();
  const { dossier } = surveiller(vraiDossier, acces => {
    enregistrer(acces, vraiDossier);
    if (acces.change && acces.chemin === "suivi/2026-10-01.json")
      return new DOMException("fichier tenu", "NoModificationAllowedError");
  });
  egal(await restaurer(dossier), false);
  vrai(
    messages.some(texte => texte.includes("données d'avant ont été remises en place")),
    messages.join(" | ")
  );
  egal((await photo(vraiDossier))["reglages/tirage.json"], AILLEURS);
  egal(await copiesACote(vraiDossier), [], "la copie à côté ne sert plus");
});

bloc("restauration annulée : ce qu'un autre poste a écrit deux fois est gardé deux fois, et c'est dit", async () => {
  const ENCORE = enTexte({ passes: ["Dina"], nombre: 1 }),
    vraiDossier = await classeSauvegardee(),
    enregistrer = autrePosteEnregistre();
  const { dossier } = surveiller(vraiDossier, acces => {
    enregistrer(acces, vraiDossier);
    if (!acces.change || acces.chemin !== "suivi/2026-10-01.json") return;
    vraiDossier.poser("reglages/tirage.json", ENCORE); // le tirage restauré vient d'être remplacé là-bas
    return new DOMException("fichier tenu", "NoModificationAllowedError");
  });
  egal(await restaurer(dossier), false);
  const fichiers = await photo(vraiDossier),
    [copie, ...autres] = await copiesACote(vraiDossier);
  egal([fichiers["reglages/tirage.json"], fichiers[copie], autres], [ENCORE, AILLEURS, []]);
  vrai(
    messages.some(texte => texte.includes(copie)),
    messages.join(" | ")
  );
});

bloc("reprise annulée : des deux versions gardées à côté, la dernière revient dans son fichier", async () => {
  const ENCORE = enTexte({ passes: ["Dina"], nombre: 1 }),
    vraiDossier = await restaurationCoupee(autrePosteEnregistre());
  egal((await copiesACote(vraiDossier)).length, 1, "la première");
  vraiDossier.poser("reglages/tirage.json", ENCORE);
  const { dossier } = surveiller(vraiDossier, ({ change, chemin }) =>
    change && chemin === "suivi/2026-10-01.json"
      ? new DOMException("fichier tenu", "NoModificationAllowedError")
      : undefined
  );
  await allumerGlacis(dossier);
  const fichiers = await photo(vraiDossier),
    [copie, ...autres] = await copiesACote(vraiDossier);
  egal([fichiers["reglages/tirage.json"], fichiers[copie], autres], [ENCORE, AILLEURS, []]);
});

bloc(
  "restauration coupée après avoir gardé la version d'un autre poste : gardée une fois, et dite à la reprise",
  async () => {
    const dossier = await restaurationCoupee(autrePosteEnregistre());
    dossier.poser("reglages/tirage.json", AILLEURS); // coupée juste avant de le remplacer
    await allumerGlacis(dossier);
    egal(await etatEntier(dossier, "reprise"), "après");
    const [copie, ...autres] = await copiesACote(dossier);
    egal([(await photo(dossier))[copie], autres], [AILLEURS, []]);
    vrai(
      messages.some(texte => texte.includes(copie)),
      messages.join(" | ")
    );
  }
);

bloc("deux fenêtres du même navigateur : une seule restaure ou reprend à la fois", async () => {
  const dossier = await classeSauvegardee(),
    moments = [];
  let tenu = false;
  const { dossier: surveille } = surveiller(dossier, ({ chemin }) => {
    if (chemin === CARNET) moments.push(tenu);
  });
  let file = Promise.resolve();
  /** Le verrou du navigateur : une demande attend la fin de la précédente, même si elle vient d'elle (elle attendrait alors
   *  pour toujours). */
  const request = (_nom, travail) => {
    const tour = file.then(async () => {
      tenu = true;
      try {
        return await travail();
      } finally {
        tenu = false;
      }
    });
    file = tour.catch(() => {});
    return tour;
  };
  Object.defineProperty(navigator, "locks", { configurable: true, value: { request } });
  try {
    egal(await restaurer(surveille), true);
    // avant la bascule, une préparation abandonnée s'efface, carnet compris : cela ne reprend rien
    egal(
      [moments.at(-1), moments.filter(Boolean).length >= 4],
      [true, true],
      "le carnet ne se lit et ne s'écrit que sous le verrou"
    );
  } finally {
    delete navigator.locks;
  }
});
