// couvre: coeur/ranger-sans-remplacer.js
/* Ranger un fichier sans en remplacer un autre (coeur/ranger-sans-remplacer.js), dans un dossier en mémoire : le nom donné,
   le fichier identique, les noms que Windows et Mac confondent, les noms réservés, le fichier illisible, l'écriture ratée. */
import { mock } from "node:test";
import { bloc, egal, vrai } from "./verifications.mjs";
import "./page-glacis.mjs";
import { DossierMemoire } from "../../src/accompagnement/dossier-en-memoire.js";
import { phraseDesNomsChanges, rangerSansRemplacer } from "../../src/coeur/ranger-sans-remplacer.js";

/** Un fichier choisi par l'enseignant. */
const fichier = (nom, contenu) => new File([contenu], nom);
/** Un dossier qui contient ces fichiers. @param {Record<string, string>} contenus */
function dossierAvec(contenus = {}) {
  const dossier = new DossierMemoire("documents");
  for (const [nom, contenu] of Object.entries(contenus)) dossier.poser(nom, contenu);
  return dossier;
}
/** Tout ce que contient le dossier : { nom: texte }. */
async function contenuDe(dossier) {
  const contenus = {};
  for await (const [nom, entree] of dossier.entries())
    contenus[nom] = entree.kind === "file" ? await (await entree.getFile()).text() : "(dossier)";
  return contenus;
}
/** Range ces fichiers l'un après l'autre et rend le nom reçu par chacun. */
async function noms(dossier, ...fichiers) {
  const recus = [];
  for (const choisi of fichiers) recus.push((await rangerSansRemplacer(dossier, choisi)).nom);
  return recus;
}

bloc("même nom, autre contenu : le nouveau change de nom, l'ancien ne bouge pas", async () => {
  const dossier = dossierAvec();
  egal(await noms(dossier, fichier("scan.pdf", "un"), fichier("scan.pdf", "deux"), fichier("scan.pdf", "trois")), [
    "scan.pdf",
    "scan (2).pdf",
    "scan (3).pdf",
  ]);
  egal(await contenuDe(dossier), { "scan.pdf": "un", "scan (2).pdf": "deux", "scan (3).pdf": "trois" });
});

bloc("même contenu : rien n'est recopié, et sa date reste la sienne", async () => {
  const dossier = dossierAvec({ "scan.pdf": "un", "scan (2).pdf": "deux" });
  dossier.fichier("scan (2).pdf").modif = 1234;
  egal(await rangerSansRemplacer(dossier, fichier("scan.pdf", "deux")), {
    demande: "scan.pdf",
    nom: "scan (2).pdf",
    modif: 1234,
    dejaLa: true,
    attendu: false,
  });
  egal(Object.keys(await contenuDe(dossier)).length, 2);
  egal(await noms(dossier, fichier("scan.pdf", "dex_")), ["scan (3).pdf"], "même taille, autre contenu");
});

bloc("un nom que Windows et Mac confondraient avec un autre est pris", async () => {
  const dossier = dossierAvec({ ["Évaluation.PDF".normalize("NFD")]: "un" });
  egal(await noms(dossier, fichier("évaluation.pdf".normalize("NFC"), "deux")), ["évaluation (2).pdf"]);
  egal(await noms(dossier, fichier("évaluation.pdf", "un")), ["Évaluation.PDF".normalize("NFD")], "le même fichier");
});

bloc("extensions : aucune, plusieurs points, séances de Glacis", async () => {
  const dossier = dossierAvec({ notes: "1", "v1.2 fiche.docx": "1", "Lundi.tableau.json": "1", brouillon: "1" });
  egal(
    await noms(dossier, fichier("notes", "2"), fichier("v1.2 fiche.docx", "2"), fichier("Lundi.tableau.json", "2")),
    ["notes (2)", "v1.2 fiche (2).docx", "Lundi (2).tableau.json"]
  );
});

bloc("un nom réservé, ou celui d'un dossier, n'est jamais donné", async () => {
  const dossier = dossierAvec();
  dossier.sousDossier("scan (2).pdf", true);
  egal((await rangerSansRemplacer(dossier, fichier("scan.pdf", "un"), ["SCAN.pdf"])).nom, "scan (3).pdf");
  egal(Object.keys(await contenuDe(dossier)), ["scan (2).pdf", "scan (3).pdf"]);
});

bloc("un fichier illisible n'est jamais remplacé", async () => {
  const dossier = dossierAvec({ "scan.pdf": "un" });
  dossier.fichier("scan.pdf").getFile = async () => {
    throw new DOMException("tenu par un autre logiciel", "NotReadableError");
  };
  egal(await noms(dossier, fichier("scan.pdf", "un")), ["scan (2).pdf"]);
});

bloc("écriture ratée : l'erreur remonte, aucun fichier vide ne reste, les autres sont intacts", async () => {
  const dossier = dossierAvec({ "scan.pdf": "un" }),
    ouvrir = dossier.getFileHandle.bind(dossier);
  /** Le fichier se crée, puis le disque est plein. */
  dossier.getFileHandle = async (nom, options) => {
    const poignee = await ouvrir(nom, options);
    if (options?.create)
      poignee.createWritable = async () => {
        throw new DOMException("disque plein", "QuotaExceededError");
      };
    return poignee;
  };
  let erreur = null;
  await rangerSansRemplacer(dossier, fichier("scan.pdf", "deux")).catch(ratee => (erreur = ratee));
  egal(erreur?.name, "QuotaExceededError");
  egal(await contenuDe(dossier), { "scan.pdf": "un" });
});

bloc("ce qui est dit : seulement les fichiers qui ont changé de nom", () => {
  egal(
    phraseDesNomsChanges([
      { demande: "a.pdf", nom: "a.pdf" },
      { demande: "b.pdf", nom: "B.pdf" },
    ]),
    ""
  );
  const phrase = phraseDesNomsChanges([
    { demande: "a.pdf", nom: "a.pdf" },
    { demande: "b.pdf", nom: "b (2).pdf" },
  ]);
  egal(phrase, "Un autre document s'appelle déjà « b.pdf » : celui-ci est rangé sous « b (2).pdf ».");
  vrai(!phrase.includes("a.pdf"));
});

bloc(
  "deux fichiers du même nom rangés au même instant : chacun le sien ; un échec n'arrête pas les suivants",
  async () => {
    const dossier = dossierAvec(),
      refuse = {
        ...dossier,
        entries: () => {
          throw new Error("dossier retiré");
        },
      };
    const [premier, rate, second] = await Promise.allSettled([
      rangerSansRemplacer(dossier, fichier("scan.pdf", "un")),
      rangerSansRemplacer(refuse, fichier("scan.pdf", "raté")),
      rangerSansRemplacer(dossier, fichier("scan.pdf", "deux")),
    ]);
    egal([premier.value.nom, rate.status, second.value.nom], ["scan.pdf", "rejected", "scan (2).pdf"]);
    egal(await contenuDe(dossier), { "scan.pdf": "un", "scan (2).pdf": "deux" });
  }
);

bloc(
  "un nom attendu par une activité, sans fichier : le message ne parle pas d'un document qui n'existe pas",
  async () => {
    const range = await rangerSansRemplacer(dossierAvec(), fichier("scan.pdf", "un"), ["scan.pdf"]);
    egal([range.nom, range.attendu], ["scan (2).pdf", true]);
    egal(
      phraseDesNomsChanges([range]),
      "Une activité attend déjà « scan.pdf », absent du dossier : celui-ci est rangé sous « scan (2).pdf »."
    );
  }
);

bloc("un fichier qui ne répond jamais compte pour différent, et n'arrête pas les rangements suivants", async () => {
  const dossier = dossierAvec({ "scan.pdf": "un" }),
    muet = dossier.fichier("scan.pdf");
  muet.getFile = () => new Promise(() => {});
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const rangements = [
      rangerSansRemplacer(dossier, fichier("scan.pdf", "deux")),
      rangerSansRemplacer(dossier, fichier("autre.pdf", "trois")),
    ];
    const avancer = setInterval(() => mock.timers.tick(1000), 5);
    const noms = (await Promise.all(rangements)).map(({ nom }) => nom);
    clearInterval(avancer);
    egal(noms, ["scan (2).pdf", "autre.pdf"]);
  } finally {
    mock.timers.reset();
  }
});
