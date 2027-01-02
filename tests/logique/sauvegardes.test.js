// couvre: coeur/sauvegardes.js coeur/sauvegardes-fichiers.js coeur/sauvegardes-import.js coeur/sauvegardes-restauration.js
/* Sauvegardes du dossier de la classe, sur un vrai stockage relié à un dossier en mémoire : ce qui est copié, ce qui est
   refusé (copie altérée, incomplète, chemin interdit), la restauration qui ne laisse jamais le dossier à moitié
   restauré, et l'import d'une sauvegarde rangée ailleurs. Les écrans restent vérifiés dans le navigateur. */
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
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Empreinte } from "../../src/coeur/empreinte.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { aGarder, cheminValide, libelle, nomValide, racines } from "../../src/coeur/sauvegardes-fichiers.js";
import { importerSauvegarde } from "../../src/coeur/sauvegardes-import.js";
import { reprendreBasculeInterrompue } from "../../src/coeur/sauvegardes-reprise.js";
import { basculer, preparer } from "../../src/coeur/sauvegardes-restauration.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";
import { maintenant } from "../../src/coeur/temps.js";

const ELEVES = { liste: [{ id: "a", prenom: "Alice" }] },
  JOUR = { appel: { alice: "present" } };
const CLASSE = { "reglages/eleves.json": ELEVES, "suivi/2026-11-05.json": JOUR };

/** L'erreur d'une promesse refusée (texte vide : elle a réussi). */
const erreurDe = promesse =>
  promesse.then(
    () => "",
    erreur => erreur.message
  );
/** L'enseignant répond à la question posée avant de restaurer. */
const repondre = reponse => (Dialogue.confirmer = async () => reponse);
/** Il y a tant de jours, à l'heure de Glacis. */
const ilYA = jours => new Date(maintenant().getTime() - jours * 86400000).toISOString();
/** Un manifeste exact pour ces fichiers (chemin → texte). */
async function manifesteDe(fichiers, precisions = {}) {
  const annonces = [];
  for (const [chemin, texte] of Object.entries(fichiers))
    annonces.push({
      chemin,
      taille: new TextEncoder().encode(texte).length,
      sha256: await Empreinte.sha256(texte),
    });
  return { version: 1, date: "2026-10-01T08:00:00.000Z", restaurable: true, fichiers: annonces, ...precisions };
}
/** Pose dans le dossier relié une sauvegarde déjà faite. */
async function poserSauvegarde(nom, fichiers, precisions) {
  for (const [chemin, texte] of Object.entries(fichiers)) poserFichier(`sauvegardes/${nom}/${chemin}`, texte);
  poserFichier(`sauvegardes/${nom}/_sauvegarde.json`, await manifesteDe(fichiers, precisions));
}

bloc("chemins : seulement les fichiers de Glacis, jamais hors du dossier ; les documents, s'ils sont demandés", () => {
  for (const chemin of ["reglages/eleves.json", "suivi/2026-11-05.json", "rapports/P1.md", "documents/rituels/a.json"])
    vrai(cheminValide(chemin), chemin);
  for (const chemin of [
    "../reglages/eleves.json",
    "reglages/../../secret.json",
    "reglages//eleves.json",
    "reglages/./eleves.json",
    "/reglages/eleves.json",
    "eleves.json",
    "ailleurs/eleves.json",
    "reglages/programme.exe",
    "reglagesbis/eleves.json",
    "",
    undefined,
  ])
    vrai(!cheminValide(chemin, true), "refusé : " + chemin);
  vrai(!cheminValide("documents/fiche.pdf"), "un document sans la case cochée");
  vrai(cheminValide("documents/fiche.pdf", true), "un document avec la case cochée");
  egal([aGarder("photo.JPG", true), aGarder("photo.JPG", false), aGarder("a.JSON", false)], [true, false, true]);
  egal(new Set(racines()).size, racines().length, "aucune racine en double");
});

bloc("noms : ni vide, ni « .. », ni barre ; libellé en mots", () => {
  egal(["2026-11-05", "", ".", "..", "a/b", "a\\b", undefined].map(nomValide), [true, ...Array(6).fill(false)]);
  egal(libelle("2026-11-05_10-20-00-042_ab12c"), "2026-11-05 à 10:20:00.042");
  egal(libelle("2026-10-02_14h05"), "2026-10-02 à 14 h 05");
  egal(libelle("avant-restauration_2026-11-05_10-20-00-042_ab12c"), "Avant restauration · 2026-11-05 à 10:20:00.042");
});

bloc("faire : tout est copié et relu à l'identique ; fichiers cachés, poste et documents laissés", async () => {
  relierUnDossier({
    ...CLASSE,
    "reglages/.cache.json": "{}",
    "reglages/poste-actif.json": "{}",
    "documents/fiche.pdf": "%PDF",
    "rapports/P1.md": "# Période 1",
  });
  egal(await Sauvegarde.faire("essai", false, { documents: false }), true);
  const contenu = await Sauvegarde.contenu("essai");
  egal(
    contenu.map(fichier => fichier.chemin),
    ["rapports/P1.md", "reglages/eleves.json", "suivi/2026-11-05.json"]
  );
  egal(JSON.parse(contenu[1].contenu), ELEVES);
  egal(Prefs.lire().derniereSauvegarde.slice(0, 10), "2026-11-05", "la date est retenue");
  egal(await Sauvegarde.liste(), ["essai"]);
  egal(await Sauvegarde.faire("complete", false, { documents: true }), true);
  const document = (await Sauvegarde.contenu("complete")).find(fichier => fichier.chemin === "documents/fiche.pdf");
  egal(new TextDecoder().decode(document.contenu), "%PDF", "un document est copié en octets");
});

bloc(
  "faire : un fichier abîmé est copié à part ; un nom déjà pris ou un disque plein ne laissent aucune copie partielle",
  async () => {
    relierUnDossier({ ...CLASSE, "reglages/tirage.json": '{"pass', "reglages/cantine.json": "" });
    egal(await Sauvegarde.faire("essai"), true, "les autres données sont sauvées");
    egal(messages, ["Sauvegarde faite, sauf ce qui est abîmé ou vide, copié tel quel à côté : reglages/tirage.json."]);
    egal(await Store.lire("sauvegardes/essai/reglages/tirage.json"), '{"pass');
    egal(
      (await Sauvegarde.contenu("essai")).map(fichier => fichier.chemin),
      Object.keys(CLASSE),
      "la restauration ne remettra ni le fichier abîmé ni le fichier vide"
    );
    egal(await Sauvegarde.faire("securite", true), true, "une copie de sécurité garde le fichier tel quel");
    egal(await Sauvegarde.liste(), ["essai"], "elle n'est pas dans la liste");
    egal(await erreurDe(Sauvegarde.contenu("securite")), "Cette copie n'est pas une sauvegarde restaurable.");
    egal((await Sauvegarde.contenu("securite", { copieDeSecurite: true })).length, 3 + 1, "préférences comprises");

    relierUnDossier({ "Applis/jeu/donnees/partie.json": "{}" });
    egal(await Sauvegarde.faire("vide"), false, "rien de la classe dans ce dossier : ce n'est pas une sauvegarde");
    egal(messages, ["Sauvegarde impossible : Aucune donnée à sauvegarder."]);
    egal(await Sauvegarde.copies(), [], "et rien n'en reste");

    relierUnDossier(CLASSE);
    await Sauvegarde.faire("essai");
    egal(await Sauvegarde.faire("essai"), false, "le nom est déjà pris");
    egal(await Sauvegarde.liste(), ["essai"], "la première n'est pas touchée");
    refuserEcriture(/pleine\/suivi/);
    egal(await Sauvegarde.faire("pleine"), false);
    egal(await Sauvegarde.liste(), ["essai"]);
    egal(
      (await fichiersDuDossier()).filter(chemin => chemin.includes("pleine")),
      []
    );
  }
);

bloc("faire : ce qui attend est écrit d'abord ; si cela échoue, aucune sauvegarde incomplète", async () => {
  relierUnDossier(CLASSE);
  Store.set("tirage", { passes: ["a"], nombre: 1 });
  egal(await Sauvegarde.faire("essai"), true);
  vrai((await Sauvegarde.contenu("essai")).some(fichier => fichier.contenu.includes('"passes"')));
  refuserEcriture(/tirage/);
  Store.set("tirage", { passes: ["a", "b"], nombre: 1 });
  egal(await Sauvegarde.faire("suivante"), false);
  vrai(messages.at(-1).startsWith("Sauvegarde impossible : Des modifications restent à enregistrer."));
  Store.retablir({ dir: null });
  egal(await Sauvegarde.faire("sans-dossier"), false);
});

bloc("faire : une modification venue pendant l'écriture est écrite aussi, sans fausse alerte", async () => {
  relierUnDossier(CLASSE);
  const ecrireDansLeDossier = Store.ecrire;
  let venues = 0;
  /** Une modification arrive pendant l'écriture : les thèmes notent leur passage. */
  Store.ecrire = async function (chemin, texte) {
    const rendu = await ecrireDansLeDossier.call(this, chemin, texte);
    if (/tirage/.test(chemin) && !chemin.startsWith("sauvegardes/") && venues++ < 2)
      Prefs.ecrire({ themes: { passage: venues } });
    return rendu;
  };
  Store.set("tirage", { passes: ["a"], nombre: 1 });
  egal(await Sauvegarde.faire("premiere"), true);
  egal(messages, [], "aucune alerte");
  vrai(
    (await Sauvegarde.contenu("premiere")).some(fichier => fichier.contenu.includes('"passage"')),
    "la modification venue pendant l'écriture est dans la sauvegarde"
  );
  // un vrai échec est toujours dit, même s'il touche la modification venue en second
  relierUnDossier(CLASSE);
  refuserEcriture(/preferences/);
  const ecrireOuRefuser = Store.ecrire;
  /** La même arrivée, mais les préférences ne s'écrivent pas. */
  Store.ecrire = async function (chemin, texte) {
    if (/tirage/.test(chemin)) Prefs.ecrire({ themes: { passage: 9 } });
    return ecrireOuRefuser.call(this, chemin, texte);
  };
  Store.set("tirage", { passes: ["a", "b"], nombre: 1 });
  egal(await Sauvegarde.faire("refusee"), false);
  vrai(messages.at(-1).startsWith("Sauvegarde impossible : Des modifications restent à enregistrer."));
  egal(await Sauvegarde.liste(), []);
});

bloc("contenu : une copie altérée, incomplète, vide ou au chemin interdit est refusée", async () => {
  relierUnDossier();
  const fichiers = { "reglages/eleves.json": '{"liste":[]}' };
  await poserSauvegarde("bonne", fichiers);
  egal((await Sauvegarde.contenu("bonne")).length, 1);
  await poserSauvegarde("alteree", fichiers);
  poserFichier("sauvegardes/alteree/reglages/eleves.json", '{"liste":{}}'); // même longueur, autre contenu
  egal(await erreurDe(Sauvegarde.contenu("alteree")), "Copie altérée : reglages/eleves.json");
  await poserSauvegarde("interdite", { "ailleurs/eleves.json": "{}" });
  egal(await erreurDe(Sauvegarde.contenu("interdite")), "Chemin de sauvegarde invalide.");
  await poserSauvegarde("document", { "documents/fiche.pdf": "%PDF" });
  egal(await erreurDe(Sauvegarde.contenu("document")), "Chemin de sauvegarde invalide.", "document non annoncé");
  const double = await manifesteDe(fichiers);
  double.fichiers.push(double.fichiers[0]);
  await poserSauvegarde("double", fichiers, { fichiers: double.fichiers });
  egal(await erreurDe(Sauvegarde.contenu("double")), "Chemin de sauvegarde invalide.", "le même fichier deux fois");
  await poserSauvegarde("illisible", { "reglages/eleves.json": '{"li' });
  egal(await erreurDe(Sauvegarde.contenu("illisible")), "Fichier illisible dans la sauvegarde : reglages/eleves.json");
  poserFichier("sauvegardes/interrompue/_en-cours.json", "{}");
  poserFichier("sauvegardes/interrompue/reglages/eleves.json", ELEVES);
  egal(await erreurDe(Sauvegarde.contenu("interrompue")), "Sauvegarde incomplète.");
  await poserSauvegarde("vide", {});
  egal(await erreurDe(Sauvegarde.contenu("vide")), "Cette copie n'est pas une sauvegarde restaurable.");
  egal(await erreurDe(Sauvegarde.contenu("../reglages")), "Nom de sauvegarde invalide.");
});

bloc("contenu : une sauvegarde ancienne, sans manifeste, reste lisible", async () => {
  relierUnDossier({ "sauvegardes/2026-09-04_14h05/reglages/eleves.json": ELEVES });
  egal(await Sauvegarde.liste(), ["2026-09-04_14h05"]);
  egal(
    (await Sauvegarde.contenu("2026-09-04_14h05")).map(fichier => fichier.chemin),
    ["reglages/eleves.json"]
  );
});

bloc(
  "contenu : sans manifeste, les textes rangés dans « documents » se relisent ; rien d'autre n'y entre",
  async () => {
    const ancienne = "2026-09-04_14h05",
      textes = { "reglages/eleves.json": ELEVES, "documents/notes.md": "# Notes", "documents/fiches/a.json": "{}" };
    /** Relie un dossier dont la seule sauvegarde, sans manifeste, contient ces fichiers. */
    const relierLAncienne = fichiers =>
      relierUnDossier(
        Object.fromEntries(
          Object.entries(fichiers).map(([chemin, texte]) => [`sauvegardes/${ancienne}/${chemin}`, texte])
        )
      );
    relierLAncienne(textes);
    egal((await Sauvegarde.contenu(ancienne)).map(fichier => fichier.chemin).sort(), Object.keys(textes).sort());
    for (const chemin of [
      "documents/fiche.pdf",
      "documents/page.html",
      "documents/programme.exe",
      "documents.json",
      "documentsbis/a.json",
      "ailleurs/a.json",
      "reglages/image.png",
    ]) {
      relierLAncienne({ ...textes, [chemin]: "x" });
      egal(await erreurDe(Sauvegarde.contenu(ancienne)), "Chemin de sauvegarde invalide.", chemin);
    }
    relierLAncienne({ ...textes, "documents/fiches/a.json": '{"li' });
    egal(
      await erreurDe(Sauvegarde.contenu(ancienne)),
      "Fichier illisible dans la sauvegarde : documents/fiches/a.json"
    );
  }
);

bloc(
  "liste et ménage : de la plus récente à la plus ancienne, huit gardées, les copies « avant » laissées",
  async () => {
    relierUnDossier();
    const jours = [3, 9, 1, 7, 5, 10, 2, 8, 6, 4].map(jour => String(jour).padStart(2, "0")),
      nomDe = jour => `2026-10-${jour}_10h00`,
      copieAvant = "avant-restauration_2026-09-20_10-00-00-000_aaaaa";
    for (const jour of jours)
      await poserSauvegarde(nomDe(jour), { "suivi/j.json": "{}" }, { date: `2026-10-${jour}T08:00:00.000Z` });
    await poserSauvegarde(copieAvant, { "suivi/j.json": "{}" }, { date: "2026-09-20T08:00:00.000Z" });
    poserFichier("sauvegardes/2026-10-11_10h00/_en-cours.json", "{}");
    const attendues = [...jours].sort().reverse();
    egal(await Sauvegarde.liste(), [...attendues.map(nomDe), copieAvant]);
    await Sauvegarde.nettoyer();
    egal(await Sauvegarde.liste(), [...attendues.slice(0, 8).map(nomDe), copieAvant]);
  }
);

bloc("automatique : une par semaine ; l'âge se compte depuis la dernière réussie", async () => {
  relierUnDossier(CLASSE);
  egal(Sauvegarde.age(), null, "aucune encore");
  await Sauvegarde.auto();
  egal((await Sauvegarde.liste()).length, 1, "la première se fait seule");
  await Sauvegarde.auto();
  egal((await Sauvegarde.liste()).length, 1, "pas deux le même jour");
  Prefs.ecrire({ derniereSauvegarde: ilYA(6) });
  egal(Math.round(Sauvegarde.age()), 6);
  await Sauvegarde.auto();
  egal((await Sauvegarde.liste()).length, 1, "six jours, un jeudi : rien");
  Prefs.ecrire({ derniereSauvegarde: ilYA(7) });
  await Sauvegarde.auto();
  egal((await Sauvegarde.liste()).length, 2, "sept jours : une autre");
});

bloc(
  "restaurer : les données d'avant reviennent, l'état actuel est copié, rien ne reste de la préparation",
  async () => {
    relierUnDossier(CLASSE);
    await Sauvegarde.faire("essai");
    poserFichier("reglages/eleves.json", { liste: [] });
    repondre(false);
    egal(await Sauvegarde.restaurer("essai"), undefined, "l'enseignant renonce");
    egal(await lireFichier("reglages/eleves.json"), { liste: [] });
    repondre(true);
    egal(await Sauvegarde.restaurer("essai"), true);
    egal(await lireFichier("reglages/eleves.json"), ELEVES);
    egal(Store.get("eleves"), ELEVES, "la mémoire est relue");
    const copie = (await Sauvegarde.liste()).find(nom => nom.startsWith("avant-restauration_"));
    const avant = (await Sauvegarde.contenu(copie)).find(fichier => fichier.chemin === "reglages/eleves.json");
    egal(JSON.parse(avant.contenu), { liste: [] }, "l'état remplacé est gardé");
    egal(
      (await fichiersDuDossier()).filter(chemin => chemin.includes("_restauration/")),
      []
    );
  }
);

bloc("restaurer : une copie altérée ne change rien ; un échec en route remet chaque fichier d'avant", async () => {
  relierUnDossier(CLASSE);
  await Sauvegarde.faire("essai");
  await Sauvegarde.faire("abimee");
  poserFichier("sauvegardes/abimee/reglages/eleves.json", "{}");
  poserFichier("reglages/eleves.json", { liste: [] });
  await Store.ecrire("suivi/2026-11-05.json", '{"appel":{}}');
  repondre(true);
  egal(await Sauvegarde.restaurer("abimee"), false);
  egal(messages.at(-1), "Restauration impossible : Copie altérée : reglages/eleves.json");
  egal(await lireFichier("reglages/eleves.json"), { liste: [] });

  /* la bascule remplace eleves.json, puis bute sur le fichier du jour */
  const ecrire = Store.ecrire;
  Store.ecrire = async function (chemin, texte) {
    if (chemin === "suivi/2026-11-05.json") throw new Error("disque plein");
    return ecrire.call(this, chemin, texte);
  };
  egal(await Sauvegarde.restaurer("essai"), false);
  egal(await lireFichier("reglages/eleves.json"), { liste: [] }, "déjà remplacé : revenu à sa version d'avant");
  egal(await lireFichier("suivi/2026-11-05.json"), { appel: {} });
  vrai(messages.at(-1).endsWith("Les données d'avant ont été remises en place."));
  egal(
    (await fichiersDuDossier()).filter(chemin => chemin.includes("_restauration/")),
    []
  );
});

bloc(
  "reprise : une bascule interrompue est terminée au branchement ; sans carnet, la préparation est oubliée",
  async () => {
    relierUnDossier(CLASSE);
    await Sauvegarde.faire("essai");
    const fichiers = await Sauvegarde.contenu("essai");
    poserFichier("reglages/eleves.json", { liste: [] });
    await Sauvegarde.faire("avant-x", true);
    await preparer(fichiers);
    refuserEcriture(/^reglages\/eleves/);
    const carnet = { sauvegarde: "essai", avant: "avant-x", documents: false, fichiers };
    egal(await erreurDe(basculer(carnet)), "disque plein");
    egal(await lireFichier("reglages/eleves.json"), { liste: [] }, "rien n'a changé");
    egal(await Store.lire("sauvegardes/_restauration/_bascule.json"), null, "le carnet est refermé");
    poserFichier("sauvegardes/_restauration/_bascule.json", carnet); // Glacis coupé avant le premier fichier remplacé
    const dossier = Store.dir;
    relierUnDossier();
    Store.retablir({ dir: dossier });
    await reprendreBasculeInterrompue();
    egal(await lireFichier("reglages/eleves.json"), ELEVES, "terminée");
    egal(
      (await fichiersDuDossier()).filter(chemin => chemin.includes("_restauration/")),
      []
    );
    vrai(messages[0].startsWith("Une restauration interrompue"));

    await preparer(fichiers);
    poserFichier("reglages/eleves.json", { liste: [] });
    await reprendreBasculeInterrompue();
    egal(await lireFichier("reglages/eleves.json"), { liste: [] }, "sans carnet, rien n'est remplacé");
    egal(
      (await fichiersDuDossier()).filter(chemin => chemin.includes("_restauration/")),
      []
    );
  }
);

bloc("restaurer : des documents qui ne sont que du texte sont copiés avant, et la bascule se reprend", async () => {
  relierUnDossier({ ...CLASSE, "documents/notes.md": "# En septembre" });
  vrai(await Sauvegarde.faire("essai", false, { documents: true }), messages.join(" | "));
  poserFichier("documents/notes.md", "# Aujourd'hui");
  const ecrireSur = Store.ecrireSur;
  let carnet = "";
  Store.ecrireSur = function (chemin, texte) {
    if (chemin.endsWith("_bascule.json")) carnet = texte;
    return ecrireSur.call(this, chemin, texte);
  };
  repondre(true);
  egal(await Sauvegarde.restaurer("essai"), true, messages.join(" | "));
  egal(await Store.lire("documents/notes.md"), "# En septembre");
  const { avant } = JSON.parse(carnet);
  egal(await Store.lire(`sauvegardes/${avant}/documents/notes.md`), "# Aujourd'hui", "la copie de sécurité l'a");
  egal(
    (await fichiersDuDossier()).filter(chemin => chemin.includes(".conflit-")),
    [],
    "aucun autre poste n'a rien écrit"
  );

  await preparer(await Sauvegarde.contenu("essai"));
  poserFichier("documents/notes.md", "# Aujourd'hui");
  poserFichier("sauvegardes/_restauration/_bascule.json", carnet); // Glacis coupé avant le premier fichier remplacé
  await reprendreBasculeInterrompue();
  egal(await Store.lire("documents/notes.md"), "# En septembre", "terminée : " + messages.at(-1));
});

bloc("reprise : un carnet au chemin interdit n'écrit rien, et ne revient pas à chaque ouverture", async () => {
  relierUnDossier(CLASSE);
  const carnet = { sauvegarde: "x", avant: "y", documents: false, fichiers: [{ chemin: "../a.json", sha256: "" }] };
  poserFichier("sauvegardes/_restauration/_bascule.json", carnet);
  await reprendreBasculeInterrompue();
  egal(await fichiersDuDossier(), Object.keys(CLASSE));
  vrai(messages.at(-1).includes("ne sait plus où elle en était"), messages.at(-1));
});

/** Les fichiers d'un dossier choisi par l'enseignant, avec leur chemin comme le navigateur le donne. */
const dossierChoisi = fichiers =>
  Object.entries(fichiers).map(([chemin, texte]) => {
    const fichier = new File([typeof texte === "string" ? texte : JSON.stringify(texte)], chemin.split("/").pop());
    return Object.assign(fichier, { webkitRelativePath: chemin });
  });

bloc("importer : copiée sous son nom, pas deux fois ; un même nom au contenu différent prend le suivant", async () => {
  relierUnDossier(CLASSE);
  repondre(false);
  const fichiers = { "reglages/eleves.json": '{"liste":[]}' },
    choix = {
      "cle/s1/_sauvegarde.json": await manifesteDe(fichiers),
      "cle/s1/reglages/eleves.json": fichiers["reglages/eleves.json"],
    };
  egal(await importerSauvegarde(dossierChoisi(choix)), true);
  egal(await Sauvegarde.liste(), ["s1"]);
  egal(await importerSauvegarde(dossierChoisi(choix)), true);
  egal(await Sauvegarde.liste(), ["s1"], "déjà là : pas recopiée");
  poserFichier("sauvegardes/s1/reglages/eleves.json", "{}");
  egal(await importerSauvegarde(dossierChoisi(choix)), true);
  egal(await erreurDe(Sauvegarde.contenu("s1 (2)")), "", "celle du dossier est abîmée : la bonne est copiée à côté");
  choix["cle/s1/_sauvegarde.json"] = await manifesteDe(fichiers, { date: "2026-10-02T08:00:00.000Z" });
  egal(await importerSauvegarde(dossierChoisi(choix)), true);
  egal(await Sauvegarde.liste(), ["s1 (3)", "s1 (2)", "s1"]);
  egal(await lireFichier("reglages/eleves.json"), ELEVES, "rien n'est restauré sans accord");
});

bloc("importer : les documents y sont si la sauvegarde les annonce, sinon elle est refusée", async () => {
  const fichiers = { "reglages/eleves.json": '{"liste":[]}', "documents/sortie.pdf": "%PDF" },
    choix = async precisions => ({
      "s1/_sauvegarde.json": await manifesteDe(fichiers, precisions),
      ...Object.fromEntries(Object.entries(fichiers).map(([chemin, texte]) => ["s1/" + chemin, texte])),
    });
  repondre(false);
  relierUnDossier(CLASSE);
  egal(await importerSauvegarde(dossierChoisi(await choix({ documents: true }))), true, messages.join(" | "));
  egal((await Sauvegarde.contenu("s1")).length, 2);
  relierUnDossier(CLASSE);
  egal(await importerSauvegarde(dossierChoisi(await choix({ documents: false }))), false);
  egal(await fichiersDuDossier(), Object.keys(CLASSE), "le dossier est intact");
});

bloc("importer : refus expliqué, et rien ne reste dans le dossier", async () => {
  const fichiers = { "reglages/eleves.json": '{"liste":[]}' },
    manifeste = await manifesteDe(fichiers);
  /* le message du refus pour cette sauvegarde choisie */
  const refusDe = async choix => {
    relierUnDossier(CLASSE);
    egal(await importerSauvegarde(dossierChoisi(choix)), false);
    egal(await fichiersDuDossier(), Object.keys(CLASSE), "le dossier est intact");
    return messages[0].replace("Sauvegarde non importée : ", "");
  };
  vrai((await refusDe({ "cle/photo.json": {} })).startsWith("ce dossier ne contient pas de sauvegarde"));
  vrai(
    (await refusDe({ "cle/a/_sauvegarde.json": manifeste, "cle/b/_sauvegarde.json": manifeste })).startsWith(
      "ce dossier contient 2 sauvegardes"
    )
  );
  for (const racine of ["", "cle/_restauration/"])
    egal(
      await refusDe({ [racine + "_sauvegarde.json"]: manifeste, [racine + "reglages/eleves.json"]: '{"liste":[]}' }),
      "le nom de ce dossier n'est pas celui d'une sauvegarde."
    );
  egal(await refusDe({ "s1/_sauvegarde.json": manifeste }), "il manque le fichier « reglages/eleves.json ».");
  egal(await refusDe({ "s1/_sauvegarde.json": { fichiers: [] } }), "cette sauvegarde est vide.");
  egal(
    await refusDe({ "s1/_sauvegarde.json": { fichiers: [{ chemin: "../eleves.json" }] } }),
    "elle contient un chemin qui n'est pas permis."
  );
  egal(
    await refusDe({ "s1/_sauvegarde.json": manifeste, "s1/reglages/eleves.json": '{"liste":{}}' }),
    "Copie altérée : reglages/eleves.json"
  );
});
