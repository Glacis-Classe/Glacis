// couvre: coeur/sauvegardes-annexes.js coeur/sauvegardes.js coeur/sauvegardes-import.js
/* Les annexes d'une sauvegarde (les thèmes de la classe, ce que les applis ont gardé) : copiées et remises octet pour octet,
   et jamais un obstacle. Un fichier d'appli illisible, trop lourd ou abîmé n'empêche ni de sauver la classe ni de la
   restaurer ; il reste comme il est, et c'est dit. Les coupures et les refus à chaque étape : epreuves-restauration*. */
import { Store, allumerGlacis, messages, photo, surveiller, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Lanceur } from "../../src/coeur/lanceur.js";
import { quelquesChemins } from "../../src/coeur/pannes-du-dossier.js";
import { estAnnexe } from "../../src/coeur/sauvegardes-annexes.js";
import { importerSauvegarde } from "../../src/coeur/sauvegardes-import.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";

const SCORES = "Applis/jeu/donnees/scores.bin",
  JEU_ABIME = "Applis/jeu/donnees/partie.json",
  THEME = "themes/mer.json",
  ELEVES = "reglages/eleves.json",
  NOM = "2026-11-04_10-00-00-000_aaaaa";
const OCTETS = new Uint8Array([0, 255, 13, 10, 200, 0]); // rien qui se lise comme un texte
const CLASSE = {
  [ELEVES]: { liste: ["Alice"], horsTirage: [] },
  [THEME]: { format: "ma-classe-themes", nom: "La mer" },
  [JEU_ABIME]: "{ pas du JSON", // une appli range ce qu'elle veut
  "Applis/jeu/index.html": "<p>La page du jeu</p>",
  "Applis/jeu/donnees/.partie.json.ecriture": "reste d'une écriture coupée",
  "themes/lisez-moi.txt": "pas un thème",
};
/** L'enseignant dit oui à tout ; ses questions sont notées. */
const questions = [];
Dialogue.confirmer = async texte => (questions.push(texte), true);
const dit = morceau => vrai(messages.join(" | ").includes(morceau), `« ${morceau} » dans : ${messages.join(" | ")}`);
const panne = nom => new DOMException("panne d'essai", nom);

/** Une classe avec des thèmes et une appli, branchée à travers cette panne. */
async function classeAvecAnnexes(regle, enPlus = {}) {
  const vraiDossier = unDossier({ ...CLASSE, ...enPlus });
  vraiDossier.poser(SCORES, OCTETS);
  await allumerGlacis(surveiller(vraiDossier, regle).dossier);
  messages.length = questions.length = 0;
  return vraiDossier;
}
/** Les octets d'un fichier du dossier (null : absent). */
async function octetsDe(dossier, chemin) {
  const fichier = dossier.fichier(chemin);
  return fichier && [...new Uint8Array(await fichier.blob.arrayBuffer())];
}
const manifesteDe = (dossier, nom) => dossier.lire(`sauvegardes/${nom}/_sauvegarde.json`).then(JSON.parse);
const cheminsDe = liste => liste.map(({ chemin }) => chemin).sort();
/** Les élèves, les scores et le thème changent après la sauvegarde. */
function changerTout(dossier) {
  dossier.poser(ELEVES, JSON.stringify({ liste: ["Alice", "Bruno"], horsTirage: [] }));
  dossier.poser(SCORES, new Uint8Array([1, 2, 3]));
  dossier.poser(THEME, "{}");
}

bloc("chemins : un thème ou ce qu'une appli a gardé, jamais la page d'une appli, jamais hors du dossier", () => {
  for (const chemin of [
    THEME,
    SCORES,
    "Applis/jeu/donnees/a/b/c.webm",
    "Applis/Mon jeu/donnees/é.txt",
    "Applis/jeu/donnees/.etat/.a",
  ])
    vrai(estAnnexe(chemin), chemin);
  for (const chemin of [
    "Applis/jeu/index.html",
    "Applis/jeu/donnees",
    "Applis/jeu/donnees/",
    "Applis/jeu/donnees/../index.html",
    "Applis/jeu/donnees/..\\index.html",
    "Applis/jeu/donnees/a:b.txt",
    "Applis/jeu/donnees/./a.txt",
    "Applis/jeu/donnees/.DS_Store",
    "Applis/jeu/donnees/._scores.bin",
    "Applis/jeu/donnees/scores.bin.crswap",
    "themes/.mer.json",
    "Applis/../donnees/a.txt",
    "Applis/donnees/a.txt",
    "Applis/jeu/autre/donnees/a.txt",
    "applis/jeu/donnees/a.txt",
    "/themes/a.json",
    "themes/a.html",
    "themes/a/b.json",
    "themes/.json",
    "reglages/eleves.json",
    "",
    null,
    ["themes/a.json"],
  ])
    vrai(!estAnnexe(chemin), "refusé : " + chemin);
});

bloc("sauver puis restaurer : un fichier d'appli dont le nom commence par un point revient aussi", async () => {
  const cache = "Applis/jeu/donnees/.etat/.partie.json",
    dossier = await classeAvecAnnexes();
  dossier.poser(cache, "le niveau 7");
  dossier.poser("Applis/jeu/donnees/.DS_Store", "ce que le Mac laisse");
  vrai(await Sauvegarde.faire(NOM), "faite : " + messages);
  egal(cheminsDe((await manifesteDe(dossier, NOM)).annexes), [cache, JEU_ABIME, SCORES, THEME].sort());
  dossier.poser(cache, "le niveau 8");
  egal(await Sauvegarde.restaurer(NOM), true, "restaurée : " + messages);
  egal((await photo(dossier))[cache], "le niveau 7");
});

bloc("sauver puis restaurer : les thèmes et les données des applis reviennent, octet pour octet", async () => {
  const dossier = await classeAvecAnnexes();
  vrai(await Sauvegarde.faire(NOM), "faite : " + messages);
  const { fichiers, annexes, restaurable } = await manifesteDe(dossier, NOM);
  egal(
    cheminsDe(annexes),
    [JEU_ABIME, SCORES, THEME].sort(),
    "ni la page du jeu, ni un reste d'écriture, ni un autre texte"
  );
  vrai(!cheminsDe(fichiers).some(estAnnexe), "à part : une version d'avant de Glacis refuserait toute la sauvegarde");
  vrai(restaurable, "un fichier d'appli qui n'est pas du JSON lisible n'est pas un fichier abîmé de la classe");
  egal(await octetsDe(dossier, `sauvegardes/${NOM}/${SCORES}`), [...OCTETS]);

  changerTout(dossier);
  dossier.poser("Applis/jeu/index.html", "<p>La nouvelle page</p>");
  dossier.poser("Applis/jeu/donnees/neuf.txt", "gardé depuis");
  messages.length = 0;
  egal(await Sauvegarde.restaurer(NOM), true, "restaurée : " + messages);
  egal(await octetsDe(dossier, SCORES), [...OCTETS]);
  egal(JSON.parse(await dossier.lire(THEME)), CLASSE[THEME]);
  egal(await dossier.lire("Applis/jeu/index.html"), "<p>La nouvelle page</p>", "la page du jeu n'est pas une donnée");
  egal(await dossier.lire("Applis/jeu/donnees/neuf.txt"), "gardé depuis", "ce que la sauvegarde ne connaît pas reste");
  egal(messages.at(-1), "Sauvegarde restaurée.");
  const avant = Object.keys(await photo(dossier)).filter(chemin => /avant-restauration_.*\/donnees\//.test(chemin));
  vrai(
    avant.some(chemin => chemin.endsWith(SCORES)),
    "ce qui est remplacé est gardé : " + avant
  );
});

bloc("sauver : un fichier d'appli qui ne se lit pas manque seul, et c'est dit", async () => {
  const dossier = await classeAvecAnnexes(({ geste, chemin }) =>
    geste === "lire" && chemin === SCORES ? panne("NotReadableError") : undefined
  );
  vrai(await Sauvegarde.faire(NOM), "la classe est sauvée : " + messages);
  egal(cheminsDe((await manifesteDe(dossier, NOM)).annexes), [JEU_ABIME, THEME].sort());
  dit(SCORES);
  vrai((await Sauvegarde.liste()).includes(NOM));
});

bloc("sauver : un dossier d'applis qui ne se laisse pas parcourir n'empêche rien, et c'est dit", async () => {
  const dossier = await classeAvecAnnexes(({ geste, chemin }) =>
    geste === "lister" && chemin === "Applis/" ? panne("NotAllowedError") : undefined
  );
  vrai(await Sauvegarde.faire(NOM), "la classe est sauvée : " + messages);
  egal(cheminsDe((await manifesteDe(dossier, NOM)).annexes), [THEME]);
  dit("Applis");
});

bloc("sauver : le dossier s'en va pendant la copie des annexes, elles ne passent pas pour absentes", async () => {
  let parti = false;
  await classeAvecAnnexes(({ geste, chemin }) => {
    parti ||= geste === "lire" && chemin === SCORES;
    return parti ? panne("NotFoundError") : undefined;
  });
  vrai(await Sauvegarde.faire(NOM), "celle de la classe est faite : " + messages);
  dit(SCORES);
});

bloc(
  "sauver : le disque se remplit pendant la copie des annexes, la sauvegarde de la classe est déjà bonne",
  async () => {
    let plein = false;
    const dossier = await classeAvecAnnexes(({ change, chemin }) => {
      plein ||= !!change && chemin.includes("/" + THEME);
      return plein && change ? panne("QuotaExceededError") : undefined;
    });
    vrai(await Sauvegarde.faire(NOM), "la classe est sauvée : " + messages);
    vrai((await Sauvegarde.liste()).includes(NOM));
    vrai((await Sauvegarde.contenu(NOM)).some(({ chemin }) => chemin === ELEVES));
    dit(THEME);
    egal((await manifesteDe(dossier, NOM)).annexes, undefined);
  }
);

bloc("sauver : la liste des annexes ne peut pas s'écrire, elles sont toutes dites dehors", async () => {
  let ecrits = 0;
  const dossier = await classeAvecAnnexes(({ geste, chemin }) =>
    geste === "fermer" && chemin.endsWith("/_sauvegarde.json") && ++ecrits > 1 ? panne("QuotaExceededError") : undefined
  );
  vrai(await Sauvegarde.faire(NOM), "la classe est sauvée : " + messages);
  egal((await manifesteDe(dossier, NOM)).annexes, undefined);
  for (const chemin of [JEU_ABIME, SCORES, THEME]) dit(chemin);
});

bloc("sauver : au-delà de 50 Mo, les fichiers d'applis qui dépassent restent dehors, et c'est dit", async () => {
  const LOURD = "Applis/jeu/donnees/film.webm";
  const dossier = await classeAvecAnnexes(undefined, { "Applis/zoo/donnees/note.txt": "petite" });
  dossier.poser(LOURD, new Uint8Array(50 * 1024 * 1024));
  vrai(await Sauvegarde.faire(NOM), "faite : " + messages);
  const annexes = cheminsDe((await manifesteDe(dossier, NOM)).annexes);
  vrai(!annexes.includes(LOURD) && annexes.includes("Applis/zoo/donnees/note.txt"), "les suivants y sont : " + annexes);
  dit(LOURD);
});

bloc(
  "restaurer : une annexe abîmée dans la sauvegarde reste comme elle est, la classe revient, et c'est dit",
  async () => {
    const dossier = await classeAvecAnnexes();
    await Sauvegarde.faire(NOM);
    dossier.poser(`sauvegardes/${NOM}/${SCORES}`, "à moitié synchronisé");
    dossier.retirer(`sauvegardes/${NOM}/${JEU_ABIME}`);
    changerTout(dossier);
    messages.length = 0;
    egal(await Sauvegarde.restaurer(NOM), true, "restaurée : " + messages);
    egal(JSON.parse(await dossier.lire(ELEVES)).liste, ["Alice"]);
    egal(JSON.parse(await dossier.lire(THEME)), CLASSE[THEME]);
    egal(await octetsDe(dossier, SCORES), [1, 2, 3]);
    dit(SCORES);
    dit(JEU_ABIME);
  }
);

bloc("restaurer : une annexe qui ne peut pas être copiée d'abord n'est pas remplacée, et c'est dit", async () => {
  let tenu = false;
  const dossier = await classeAvecAnnexes(({ geste, chemin }) =>
    tenu && geste === "lire" && chemin === SCORES ? panne("NotReadableError") : undefined
  );
  await Sauvegarde.faire(NOM);
  changerTout(dossier);
  tenu = true;
  messages.length = 0;
  egal(await Sauvegarde.restaurer(NOM), true, "restaurée : " + messages);
  egal(JSON.parse(await dossier.lire(ELEVES)).liste, ["Alice"]);
  egal(await octetsDe(dossier, SCORES), [1, 2, 3], "ce fichier n'aurait plus été nulle part");
  dit(SCORES);
});

bloc("restaurer ferme les applis ouvertes : elles récriraient ce qu'elles ont en mémoire", async () => {
  const ouvertes = new Set(["a:jeu", "e:documents/fiche.pdf"]);
  Lanceur.declarerSource("a:", {
    element: () => null, // comme une appli épinglée, la liste du dock ne la donne pas
    ouvertes: () => [...ouvertes],
    quitter: identifiant => ouvertes.delete("a:" + identifiant),
  });
  const dossier = await classeAvecAnnexes(({ geste, chemin }) => {
    if (geste === "ouvrir" && chemin === SCORES) vrai(!ouvertes.has("a:jeu"), "fermée avant d'être remplacée");
  });
  await Sauvegarde.faire(NOM);
  vrai(ouvertes.has("a:jeu"), "sauver ne ferme rien");
  changerTout(dossier);
  egal(await Sauvegarde.restaurer(NOM), true, "restaurée : " + messages);
  vrai(!ouvertes.has("a:jeu"));
  vrai(/applis ouvertes/.test(questions.at(-1)), "la question le dit : " + questions.at(-1));
});

/** Le dossier d'une sauvegarde rangée sur une clé, comme le navigateur le rend. */
async function surLaCle(dossier) {
  return Object.entries(await photo(dossier))
    .filter(([chemin]) => chemin.startsWith(`sauvegardes/${NOM}/`))
    .map(([chemin, texte]) =>
      Object.assign(new File([texte], chemin.split("/").pop()), {
        webkitRelativePath: chemin.replace("sauvegardes", "cle"),
      })
    );
}

bloc(
  "importer : les annexes viennent aussi ; une qui manque n'empêche rien ; une appli ne s'installe pas ainsi",
  async () => {
    const depart = await classeAvecAnnexes();
    await Sauvegarde.faire(NOM);
    const manifeste = await manifesteDe(depart, NOM),
      piege = { ...manifeste.annexes[0], chemin: "Applis/jeu/index.html" };
    manifeste.annexes.push(piege);
    depart.poser(`sauvegardes/${NOM}/_sauvegarde.json`, JSON.stringify(manifeste));
    depart.poser(`sauvegardes/${NOM}/Applis/jeu/index.html`, CLASSE[JEU_ABIME]);
    depart.retirer(`sauvegardes/${NOM}/${THEME}`);
    const choisis = await surLaCle(depart);

    const arrivee = unDossier({
      [ELEVES]: { liste: ["Zoé"], horsTirage: [] },
      "Applis/jeu/index.html": "la page d'ici",
    });
    await allumerGlacis(arrivee);
    messages.length = 0;
    vrai(await importerSauvegarde(choisis), "importée : " + messages);
    egal(JSON.parse(await arrivee.lire(ELEVES)).liste, ["Alice"]);
    egal(await arrivee.lire(JEU_ABIME), CLASSE[JEU_ABIME]);
    egal(await arrivee.lire("Applis/jeu/index.html"), "la page d'ici");
    egal(await arrivee.lire(THEME), null);
    dit(THEME);
    vrai(Store.dir, "le dossier reste branché");
  }
);

bloc("fichiers restés dehors : trois sont nommés, les autres comptés", async () => {
  const noms = ["a", "b", "c", "d", "e"];
  egal(
    [3, 4, 5].map(combien => quelquesChemins(noms.slice(0, combien))),
    ["a, b, c", "a, b, c et 1 autre", "a, b, c et 2 autres"]
  );
});
