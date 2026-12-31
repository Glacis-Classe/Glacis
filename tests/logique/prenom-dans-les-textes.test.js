// couvre: eleves/prenom-dans-les-textes.js eleves/fichiers-du-dossier.js eleves/fichiers-du-navigateur.js coeur/cles-du-navigateur.js
/* Chercher un prénom dans tout le dossier de la classe : les phrases qui le citent, avec leur endroit, et les copies de
   fichiers qui le portent ; puis ce que ce navigateur garde en plus. Prénoms et textes fictifs. */
import { baseDuNavigateur } from "./base-en-memoire.mjs";
import { fichiersDuDossier, poserFichier, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Zip } from "../../src/coeur/zip.js";
import { chercherDansLesTextes } from "../../src/eleves/prenom-dans-les-textes.js";
import { Xlsx } from "../../src/resultats/resultats-excel.js";

/** Relie ce dossier et y cherche « Emma ». @param {Record<string, unknown>} fichiers @param {boolean} [prenomSeul] */
async function chercherEmma(fichiers, prenomSeul = true) {
  relierUnDossier(fichiers);
  baseDuNavigateur.contenu.clear();
  return chercherEmmaIci(prenomSeul);
}
/** Cherche « Emma » dans le dossier relié et dans ce que ce navigateur garde en ce moment. @param {boolean} [prenomSeul] */
async function chercherEmmaIci(prenomSeul = false) {
  Store.memoire.eleves = { liste: ["Adam", "Emma"], horsTirage: [] };
  return chercherDansLesTextes("Emma", { prenomSeul });
}
/** Les textes trouvés, en une ligne chacun : « endroit, jour, titre : avant[mot]après ». */
const enLignes = ({ textes }) =>
  textes.map(({ lieu, jour, titre, avant, mot, apres }) => `${lieu}, ${jour}, ${titre} : ${avant}[${mot}]${apres}`);

bloc("une phrase est montrée avec son endroit, son jour, son titre et les mots autour", async () => {
  const trouve = await chercherEmma({
    "suivi/2026-11-10.json": { date: "2026-11-10", rituel: { mot: "Bon anniversaire Emma !" } },
    "cahier-journal/journees.json": {
      "2026-11-09": { seances: [{ titre: "La soustraction", bilan: "Revoir avec Adam et EMMA demain." }] },
    },
    "reglages/rappels.json": [{ texte: "Rendre le livre d'emma" }],
  });
  egal(enLignes(trouve).sort(), [
    "Cahier journal, 2026-11-09, La soustraction : Revoir avec Adam et [EMMA] demain.",
    "Journée, 2026-11-10,  : Bon anniversaire [Emma] !",
    "Rappels, ,  : Rendre le livre d'[emma]",
  ]);
  egal([trouve.aPart, trouve.nonLus], [[], []]);
});
bloc("le nom d'une donnée est lu aussi : un groupe qui porte le prénom", async () => {
  const trouve = await chercherEmma({ "atelier/groupes.json": { "Soutien d'Emma": [7] } });
  egal(enLignes(trouve), ["Atelier, ,  : Soutien d'[Emma]"]);
});
bloc("un mot entier seulement, accents et majuscules à part", async () => {
  const trouve = await chercherEmma({
    "reglages/rappels.json": ["Emmanuel arrive", "Emmà est là", "dilemma", "L'Emma's", "Gemma", "Emma"],
  });
  egal(
    trouve.textes.map(({ mot }) => mot),
    ["Emmà", "Emma", "Emma"]
  );
});
bloc("un prénom composé, ou d'un autre alphabet", async () => {
  relierUnDossier({ "reglages/rappels.json": ["Anne Lise est là", "anne-lise aussi", "Anne et Lise", "Мила lit"] });
  const lignes = async prenom =>
    (await chercherDansLesTextes(prenom, { prenomSeul: true })).textes.map(({ mot }) => mot);
  egal(await lignes("Anne-Lise"), ["Anne Lise", "anne-lise"]);
  egal(await lignes("Мила"), ["Мила"]);
});
bloc("la mise en forme d'un énoncé ne se montre pas, et ne coupe pas le prénom", async () => {
  const [{ avant, mot, apres }] = (
    await chercherEmma({ "reglages/rappels.json": ["Em<b>ma</b> a <b>7</b> billes < 9"] })
  ).textes;
  egal([avant, mot, apres], ["", "Emma", " a 7 billes < 9"]);
  egal(
    (await chercherEmma({ "reglages/rappels.json": ["si 3 <a et Emma> 2"] })).textes.length,
    1,
    "une phrase, pas une balise"
  );
});
bloc("un long texte est coupé de chaque côté", async () => {
  const [{ avant, apres }] = (
    await chercherEmma({ "reglages/rappels.json": ["x".repeat(80) + " Emma " + "y".repeat(80)] })
  ).textes;
  vrai(avant.startsWith("…x") && avant.length < 50, avant);
  vrai(apres.endsWith("y…") && apres.length < 50, apres);
});
bloc("tant que Glacis a des données à ce prénom, un champ qui ne contient que lui n'est pas une phrase", async () => {
  const jour = { "suivi/2026-11-10.json": { absents: ["Emma"], rituel: { mot: "Emma lit." } } };
  egal((await chercherEmma(jour, false)).textes.length, 1, "l'appel n'est pas montré comme une phrase");
  const plan = { "preparer/plans-de-classe.json": { voisins: { "Adam|Emma": 2 } } };
  egal((await chercherEmma(plan, false)).textes, [], "ni une paire de voisins du plan de classe");
  egal(
    (await chercherEmma(jour, true)).textes.length,
    2,
    "une fois effacée, il ne devrait plus y en avoir : on le montre"
  );
});
bloc(
  "une phrase qui contient une barre « | » se montre : seuls deux élèves côte à côte n'en sont pas une",
  async () => {
    const rituel = { mot: "Emma | à revoir en lecture", phrase: "Dictée|Emma", nombre: " <b>emma</b> " };
    egal((await chercherEmma({ "suivi/2026-11-10.json": { rituel } }, false)).textes.map(({ apres }) => apres).sort(), [
      "",
      " | à revoir en lecture",
    ]);
    const voisins = { voisins: { "Adam|Emma": 2, "Emma|adam": 1, "Emma|Emma": 1 } };
    egal((await chercherEmma({ "preparer/plans-de-classe.json": voisins }, false)).textes, []);
  }
);
bloc(
  "un rapport ou un document se lit d'un bout à l'autre : tableau, titre d'une seule ligne, prénom coupé",
  async () => {
    const rapport = "# Semaine 46\n\n| 8 h 30 | Dictée | Emma à revoir |\n| --- | --- | --- |\n\n## Emma\nLit seule.\n";
    const { textes } = await chercherEmma({ "rapports/rapport-du-2026-11-10.md": rapport }, false);
    egal(
      textes.map(({ jour, apres }) => [jour, apres.split("\n")[0] || apres.split("\n")[1]]),
      [
        ["2026-11-10", " à revoir |"],
        ["2026-11-10", "Lit seule."],
      ]
    );
    relierUnDossier({ "documents/bilan.txt": "Revoir la division avec Anne\r\nLise demain." });
    egal((await chercherDansLesTextes("Anne Lise", { prenomSeul: false })).textes.length, 1);
    const comparaisons = await chercherEmma({ "documents/maths.txt": "Si a<b\nEmma recommence\nsi c>d" }, false);
    egal(comparaisons.textes.length, 1, "deux comparaisons sur deux lignes ne sont pas une mise en forme");
  }
);
bloc("un gros fichier où le prénom revient à chaque ligne se lit en un instant", async () => {
  const LIGNES = 6000,
    depart = performance.now(),
    { textes } = await chercherEmma({ "documents/observations.csv": "Emma;lit seule;12/10\n".repeat(LIGNES) }, false);
  egal(textes.length, LIGNES);
  vrai(performance.now() - depart < 5000, "la page ne se fige pas");
});
bloc(
  "« Emma B. » et « Emma (jusqu'au 03/07/2026) » : leurs places d'élève ne sont pas des phrases non plus",
  async () => {
    for (const prenom of ["Emma B.", "Emma (jusqu'au 03/07/2026)"]) {
      relierUnDossier({
        "suivi/2026-11-10.json": {
          absents: [prenom],
          appel: { motifs: { [prenom]: {} } },
          rituel: { mot: `${prenom} lit.` },
        },
      });
      const { textes } = await chercherDansLesTextes(prenom, { prenomSeul: false });
      egal(
        textes.map(({ apres }) => apres.endsWith(" lit.")),
        [true],
        prenom
      );
    }
  }
);
bloc("documents Word et Excel : lus, même quand le prénom y est écrit en deux morceaux", async () => {
  const classeur = Xlsx.creer([
    {
      nom: "Notes",
      lignes: [
        ["Élève", "Remarque"],
        ["Adam", "Assis près d'Emma"],
      ],
    },
  ]);
  relierUnDossier({});
  Store.dir.poser("documents/tableaux/notes.xlsx", await classeur.arrayBuffer());
  egal(enLignes(await chercherDansLesTextes("Emma", { prenomSeul: true })).length, 1);
});
bloc("Word et OpenDocument : un retour à la ligne ou une tabulation sépare deux mots, une correction non", async () => {
  relierUnDossier({});
  const poser = async (chemin, nom, xml) => Store.dir.poser(chemin, await Zip.creer({ [nom]: xml }).arrayBuffer());
  await poser(
    "cahier-journal/semaine-45.docx",
    "word/document.xml",
    "<w:p><w:t>Groupe</w:t><w:br/><w:t>Emma</w:t><w:br/><w:t>Adam</w:t></w:p>" +
      '<w:p><w:t>Lecture</w:t><w:tab/><w:t>Em</w:t></w:r><w:r><w:t xml:space="preserve">ma</w:t><w:cr/><w:t>fluence</w:t></w:p>'
  );
  await poser(
    "documents/tableaux/notes.odt",
    "content.xml",
    "<text:h>Bilan</text:h><text:p>Emma<text:line-break/>Adam<text:tab/>Emma<text:s/>lit</text:p>"
  );
  const { textes } = await chercherDansLesTextes("Emma", { prenomSeul: true });
  egal(
    textes.map(({ titre }) => titre),
    ["semaine-45.docx", "semaine-45.docx", "notes.odt", "notes.odt"]
  );
});
bloc("un prénom avec une apostrophe, que les documents écrivent par un code", async () => {
  relierUnDossier({});
  const poser = async (chemin, nom, xml) => Store.dir.poser(chemin, await Zip.creer({ [nom]: xml }).arrayBuffer());
  await poser("documents/tableaux/notes.odt", "content.xml", "<text:p>N&apos;Golo lit &amp; écrit</text:p>");
  await poser(
    "cahier-journal/semaine-45.docx",
    "word/document.xml",
    "<w:p><w:t>Avec N&#x2019;Golo &#38; Adam</w:t></w:p>"
  );
  const { textes } = await chercherDansLesTextes("N'Golo", { prenomSeul: true });
  egal(textes.map(({ mot, apres }) => mot + apres.trimEnd()).sort(), ["N'Golo lit & écrit", "N’Golo & Adam"]);
});
bloc("copies et fichiers abîmés : montrés à part, jamais lus comme des données", async () => {
  const trouve = await chercherEmma({
    "suivi/2026-11-10.json": '{"rituel":{"mot":"Emma a lu',
    "suivi/2026-11-12.json": '{"rituel":{"mot":"', // coupé avant le prénom : il y est peut-être
    "suivi/2026-11-13.json": "", // créé, jamais rempli
    "suivi/2026-11-09.json.conflit-2026-11-09-1012": { rituel: { mot: "Emma a lu." } },
    "suivi/2026-11-06.json.illisible-2026-11-06-0830": '{"absents":["Emma"',
    "suivi/2026-11-05.json.illisible-2026-11-05-0830": '{"absents":["Adam"',
    "suivi/2026-11-04.json.conflit-2026-11-04-1012": { rituel: { mot: "À revoir :\nEmma\tet Adam" } },
  });
  egal(trouve.textes, []);
  egal(
    trouve.aPart.sort((premier, second) => premier.chemin.localeCompare(second.chemin)),
    [
      { chemin: "suivi/2026-11-04.json.conflit-2026-11-04-1012", sorte: "copie" },
      { chemin: "suivi/2026-11-06.json.illisible-2026-11-06-0830", sorte: "abime" },
      { chemin: "suivi/2026-11-09.json.conflit-2026-11-09-1012", sorte: "copie" },
      { chemin: "suivi/2026-11-10.json", sorte: "donnees" },
      { chemin: "suivi/2026-11-12.json", sorte: "donnees" },
    ]
  );
});
bloc("un fichier que la synchronisation est en train de remplacer est relu un peu plus tard", async () => {
  relierUnDossier({ "suivi/2026-11-10.json": '{"rituel":{"mot":"Em' });
  const [attente] = Store.REPRISES;
  Store.REPRISES[0] = 30;
  const recherche = chercherDansLesTextes("Emma", { prenomSeul: true });
  setTimeout(() => poserFichier("suivi/2026-11-10.json", { rituel: { mot: "Emma a lu." } }), 10);
  const trouve = await recherche;
  Store.REPRISES[0] = attente;
  egal([enLignes(trouve), trouve.aPart], [["Journée, 2026-11-10,  : [Emma] a lu."], []]);
});
bloc("ni les sauvegardes, ni le programme des applis ; ce qui ne se lit pas est rendu", async () => {
  const trouve = await chercherEmma({
    "sauvegardes/2026-11-06_10-00-00/reglages/rappels.json": ["Emma"],
    "Applis/Bulles/index.html": "Emma",
    "Applis/Bulles/donnees/scores.json": { note: "Emma progresse" },
    "documents/tableaux/photo.png": "Emma",
    "documents/tableaux/abime.docx": "Emma",
  });
  egal(enLignes(trouve), ["Appli de la classe, ,  : [Emma] progresse"]);
  egal(trouve.nonLus.sort(), ["documents/tableaux/abime.docx", "documents/tableaux/photo.png"]);
  egal((await fichiersDuDossier()).length, 5, "rien n'est écrit");
});
bloc("sans dossier relié : ce que le navigateur garde est cherché aussi, jours passés compris", async () => {
  relierUnDossier();
  Store.retablir({ dir: null });
  Object.assign(Store.memoire, { eleves: { liste: ["Adam"] }, "jour:2026-11-10": { rituel: { mot: "Emma a lu." } } });
  Store.memoire.edt = { jours: { lundi: [{ titre: "Lecture avec Emma" }] } };
  egal(enLignes(await chercherDansLesTextes("Emma", { prenomSeul: true })).sort(), [
    "Emploi du temps, , Lecture avec Emma : Lecture avec [Emma]",
    "Journée, 2026-11-10,  : [Emma] a lu.",
  ]);
});
bloc("la fiche en cours de l'Atelier, que seul ce navigateur garde", async () => {
  const enregistree = { id: "f1", nom: "Les sons", pages: [{ elements: [{ texte: "Emma lit un son." }] }] },
    enCours = { ...enregistree, pages: [{ elements: [{ texte: "Emma lit une phrase." }] }] };
  relierUnDossier({ "atelier/fiches.json": { fiches: [enregistree] } });
  baseDuNavigateur.contenu.set("atelier:brouillon", {
    doc: enCours,
    signatureEnregistree: JSON.stringify(enregistree),
  });
  egal(enLignes(await chercherEmmaIci()), [
    "Atelier, , Les sons : [Emma] lit un son.",
    "Atelier, fiche en cours (sur cet ordinateur), , Les sons : [Emma] lit une phrase.",
    "Atelier, fiche en cours (sur cet ordinateur), , Les sons : [Emma] lit un son.",
  ]);
  baseDuNavigateur.contenu.set("atelier:brouillon", undefined); // vidée
  egal((await chercherEmmaIci()).textes.length, 1);
});
bloc("ce qui attend le dossier, une appli ouverte sans dossier, le journal des erreurs ; rien deux fois", async () => {
  relierUnDossier({ "reglages/rappels.json": ["Prévenir Emma"] });
  baseDuNavigateur.contenu.clear();
  localStorage.setItem("glacis:rappels", JSON.stringify(["Prévenir Emma", "Appeler Emma"]));
  localStorage.setItem("glacis-departs", JSON.stringify({ rappels: '["Prévenir Emma"]', atelier: null }));
  localStorage.setItem("glacis-appli:Bulles:notes.txt", "Emma progresse");
  localStorage.setItem("glacis-erreurs", JSON.stringify([{ message: "refusé", endroit: "documents/Bilan Emma.docx" }]));
  localStorage.setItem("glacis-poste", "Emma"); // le nom de l'ordinateur
  localStorage.setItem("glacis-inconnue", "Emma lit"); // une clé que personne n'a rangée
  baseDuNavigateur.contenu.set("outil-frise", new File(["Emma"], "frise.png"));
  const trouve = await chercherEmmaIci();
  egal(enLignes(trouve).sort(), [
    "Appli de la classe (sur cet ordinateur), , notes.txt : [Emma] progresse",
    "Journal des erreurs (sur cet ordinateur), ,  : documents/Bilan [Emma].docx",
    "Rappels (sur cet ordinateur), ,  : Appeler [Emma]",
    "Rappels, ,  : Prévenir [Emma]",
    "glacis-inconnue.txt (sur cet ordinateur), , glacis-inconnue.txt : [Emma] lit",
  ]);
  egal([trouve.aPart, trouve.nonLus], [[], ["reglages/outils/frise.png"]]);
});
bloc("la base du navigateur ne se lit pas : la recherche le dit", async () => {
  relierUnDossier({});
  baseDuNavigateur.panne = "illisible";
  const trouve = await chercherEmmaIci();
  baseDuNavigateur.panne = null;
  egal(trouve.nonLus, ["atelier/fiche-en-cours.json"]);
});
