// couvre: accompagnement/classe-de-demonstration.js accompagnement/dossier-en-memoire.js accompagnement/classes-quittees.js
/* La classe de démonstration : ses fichiers se tiennent (tout ce que les journées citent existe, les durées des fiches de
   préparation remplissent leur créneau, ce que lisent les élèves se déchiffre avec les lettres déjà étudiées), et le
   dossier est juste à chaque moment de la semaine, avec ce que le visiteur a noté. Le ruban et l'horloge sont vérifiés
   dans le navigateur (assistant_demonstration, version_en_ligne). */
import "./page-glacis.mjs";
import fs from "node:fs";
import zlib from "node:zlib";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ClasseDeDemonstration } from "../../src/accompagnement/classe-de-demonstration.js";
import { ClassesQuittees } from "../../src/accompagnement/classes-quittees.js";

const RACINE = new URL("../../classe-de-demonstration/", import.meta.url);
/** Les fichiers d'un dossier de la classe, par chemin : un texte, ou « PDF » (leur contenu ne compte pas ici). */
const fichiersDe = dossier =>
  Object.fromEntries(
    fs
      .readdirSync(new URL(dossier, RACINE), { recursive: true, withFileTypes: true })
      .filter(entree => entree.isFile())
      .map(entree => `${entree.parentPath}/${entree.name}`)
      .map(chemin => [
        chemin.slice(new URL(dossier, RACINE).pathname.length),
        chemin.endsWith(".pdf") ? "PDF" : fs.readFileSync(chemin, "utf8"),
      ])
  );
const BASE = fichiersDe("dossier/"),
  JOURS = fs.readdirSync(new URL("semaine/", RACINE)).sort(),
  SEMAINE = Object.fromEntries(JOURS.map(date => [date, fichiersDe(`semaine/${date}/`)])),
  lire = chemin => JSON.parse(BASE[chemin]),
  JOURNEES = lire("cahier-journal/journees.json").jours,
  FICHES = lire("preparer/fiches-de-preparation.json").fiches,
  ELEVES = lire("reglages/eleves.json").liste,
  PREFERENCES = lire("reglages/preferences.json"),
  TUTORIEL = JSON.parse(fs.readFileSync(new URL("tutoriel-vivant.json", RACINE), "utf8"));
const [LUNDI, MARDI, JEUDI, VENDREDI] = JOURS,
  [DEUX_NIVEAUX] = fs.readdirSync(new URL("cours-double/", RACINE)),
  COURS_DOUBLE = { [DEUX_NIVEAUX]: fichiersDe(`cours-double/${DEUX_NIVEAUX}/`) };

/** Une autre classe, pour l'essai : les mêmes fichiers, d'autres élèves. */
const AUTRE_CLASSE = { ...BASE, "reglages/eleves.json": '{"liste":["Zoé"]}' };

/* le paquet de la page, tel que build/construire.py le range : JSON, compressé, en base64 */
const paquet = zlib
    .gzipSync(
      JSON.stringify({
        dossier: BASE,
        semaine: SEMAINE,
        coursDouble: COURS_DOUBLE,
        autresClasses: { essai: { dossier: AUTRE_CLASSE, semaine: SEMAINE, coursDouble: {} } },
        tutorielVivant: TUTORIEL,
      })
    )
    .toString("base64"),
  introuvables = document.getElementById;
document.getElementById = identifiant =>
  identifiant === "paquet-classe-de-demonstration" ? { textContent: paquet, remove() {} } : introuvables(identifiant);

const lireDans = async (dossier, chemin) => JSON.parse((await dossier.lire(chemin)) || "null"),
  suiviDe = (dossier, date) => lireDans(dossier, `suivi/${date}.json`),
  duree = creneau => {
    const [debut, fin] = [creneau.debut, creneau.fin].map(heure => heure.split(":").map(Number));
    return fin[0] * 60 + fin[1] - debut[0] * 60 - debut[1];
  };

bloc("la semaine a quatre jours préparés, et tout ce que les activités citent est dans le dossier", () => {
  egal(JOURS, ["2026-11-09", "2026-11-10", "2026-11-12", "2026-11-13"], "le mercredi 11 novembre est férié");
  const seances = [...PREFERENCES.tableauPages, ...PREFERENCES.rituelSeances];
  for (const date of JOURS)
    for (const activite of JOURNEES[date].plan)
      for (const piece of activite.ressources || []) {
        const ici = `${date}, ${activite.titre} : ${piece.nom || piece.titre}`;
        if (piece.type === "fiche")
          vrai(
            FICHES.some(fiche => fiche.id === piece.id),
            `fiche absente (${ici})`
          );
        if (piece.type === "doc") vrai(BASE[piece.chemin], `document absent (${ici})`);
        if (piece.type !== "seance") continue;
        const [dossier, id] = [piece.outil === "rituels" ? "rituels" : "tableaux", piece.id];
        vrai(BASE[`documents/${dossier}/${piece.fichier}`], `séance absente du dossier (${ici})`);
        vrai(
          seances.some(seance => seance.id === id && seance.nom === piece.nom),
          `séance absente du menu (${ici})`
        );
      }
});

bloc("les étapes d'une fiche de préparation remplissent son créneau, et chaque fiche sert dans la semaine", () => {
  const employees = new Set();
  for (const date of JOURS)
    for (const activite of JOURNEES[date].plan)
      for (const piece of (activite.ressources || []).filter(ressource => ressource.type === "fiche")) {
        const fiche = FICHES.find(candidate => candidate.id === piece.id);
        employees.add(fiche.id);
        egal(
          fiche.phases.reduce((somme, phase) => somme + phase.duree, 0),
          duree(activite),
          `${date}, ${activite.titre}`
        );
      }
  egal(
    FICHES.filter(fiche => !employees.has(fiche.id)).map(fiche => fiche.titre),
    ["Se repérer sur le plan de la classe"],
    "fiches sans séance : une seule, gardée en réserve comme dans une vraie classe"
  );
});

bloc("24 élèves inventés, et eux seuls, dans les suivis, la cantine, les métiers et les résultats", () => {
  egal(ELEVES.length, 24);
  const nommes = new Set(Object.keys(lire("suivi/fluence.json").eleves || {}));
  for (const [chemin, texte] of [...Object.entries(BASE), ...Object.values(SEMAINE).flatMap(Object.entries)]) {
    if (!/^suivi\/\d/.test(chemin)) continue;
    const { absents, cantine, appel } = JSON.parse(texte);
    for (const nom of [...absents, ...(cantine?.liste || []), ...(appel?.matin.absents || [])]) nommes.add(nom);
  }
  for (const evaluation of Object.values(lire("resultats/resultats.json").evals))
    Object.keys(evaluation).forEach(nom => nommes.add(nom));
  egal(
    [...nommes].filter(nom => !ELEVES.includes(nom)),
    []
  );
});

/* ---------- ce que lisent les élèves ---------- */
/** Les lettres et groupes étudiés avant cette semaine, puis « v » (lundi) et « ch » (jeudi). */
const ETUDIES = ["ch", "ou", "eu", "a", "e", "é", "i", "y", "o", "u", "l", "r", "f", "j", "v"];
/** Les mots d'un texte qu'on ne peut pas déchiffrer. Une lettre entre accolades ne s'entend pas : elle est grisée. */
function motsIndechiffrables(texte, { avecCh }) {
  const permis = avecCh ? ETUDIES : ETUDIES.filter(graphie => graphie !== "ch"),
    motEntier = new RegExp(`^(${permis.join("|")})+$`),
    pieges = /ai|au|oi|ei|oy|ay|eau|ll|rr|ff|e[lrfjv](?![aeiouyélr])/; // sons pas encore étudiés, « e » de « sel »
  return texte
    .toLowerCase()
    .replace(/\{[^}]*\}/g, "")
    .split(/[^\p{L}]+/u)
    .filter(mot => mot && (!motEntier.test(mot) || pieges.test(mot)));
}
/** Les lignes à lire, à écrire ou à découper d'une page (classes « lu » et « texteLu », modèles d'écriture). */
function textesDeLeleve(page) {
  const lus = [...page.matchAll(/<(\w+) class="[^"]*\b(?:lu|texteLu)\b[^"]*"[^>]*>(.*?)<\/\1>/gs)].map(
      trouve => trouve[2]
    ),
    ecrits = [...page.matchAll(/data-(?:modele|cursive)="([^"]*)"/g)].map(trouve => trouve[1]);
  return [...lus, ...ecrits.map(texte => texte.replaceAll("chat", "cha{t}"))].map(texte =>
    texte.replace(/<[^>]+>/g, " ")
  );
}
bloc("tout ce que lisent les élèves se déchiffre avec les lettres étudiées ce jour-là", () => {
  const sources = new URL("sources/documents/", RACINE);
  let lignes = 0;
  for (const dossier of ["Lecture", "Écriture", "Devoirs"])
    for (const nom of fs.readdirSync(new URL(`${encodeURIComponent(dossier)}/`, sources))) {
      const page = fs.readFileSync(
        new URL(`${encodeURIComponent(dossier)}/${encodeURIComponent(nom)}`, sources),
        "utf8"
      );
      for (const texte of textesDeLeleve(page)) {
        lignes++;
        egal(motsIndechiffrables(texte, { avecCh: !/^(Lire v|Le vélo)\./.test(nom) }), [], nom);
      }
    }
  vrai(lignes > 40, `${lignes} lignes lues dans les pages`);
  for (const { nom, fichier, type } of PREFERENCES.tableauPages) {
    if (type !== "lecture" && type !== "lignes") continue;
    const { prefs } = lire(`documents/tableaux/${fichier}`),
      texte = type === "lecture" ? prefs.lecture.texte : Object.values(prefs.lignes.modele.lignes).join(" "),
      avecCh = /ch/.test(nom);
    egal(motsIndechiffrables(texte.replaceAll("chat", "cha{t}"), { avecCh }), [], nom);
  }
  egal(motsIndechiffrables("Le sel, la balle, un chat", { avecCh: true }), ["sel", "balle", "un", "chat"], "témoin");
});

/* ---------- le dossier, moment par moment ---------- */
bloc("le lundi matin : ce qui est fini est validé, l'appel et la cantine attendent le visiteur", async () => {
  const dossier = await ClasseDeDemonstration.dossier(new Date("2026-11-09T10:40")),
    suivi = await suiviDe(dossier, LUNDI);
  egal(suivi.appel ?? null, null, "appel à valider");
  egal(suivi.cantine ?? null, null, "cantine à valider");
  egal(suivi.absents, ["Hugo"], "l'absent du jour est déjà noté");
  egal(suivi.deroule.enCours.titre, "Maths : grouper par dix");
  const finies = JOURNEES[LUNDI].plan.filter(activite => activite.fin <= "10:40" && activite.type !== "pause");
  egal(
    suivi.deroule.journal.map(entree => entree.id),
    finies.map(activite => activite.id)
  );
  egal(await suiviDe(dossier, MARDI), null, "demain n'est pas écrit");
  egal(
    Object.keys((await lireDans(dossier, "reglages/metiers.json")).semaines).includes(LUNDI),
    false,
    "métiers à donner"
  );
});

bloc("pendant une pause, aucune activité n'est en cours ; la liste du tutoriel vient avec la classe", async () => {
  const suivi = await suiviDe(await ClasseDeDemonstration.dossier(new Date("2026-11-12T12:15")), JEUDI);
  egal(suivi.deroule.enCours ?? null, null, "à midi, l'Accueil dit la pause");
  egal((await ClasseDeDemonstration.tutorielVivant()).gestes.length, TUTORIEL.gestes.length);
});

bloc("en fin de journée, il reste le bilan : les dernières activités ne sont pas validées", async () => {
  const dossier = await ClasseDeDemonstration.dossier(new Date("2026-11-10T16:45")),
    mardi = await suiviDe(dossier, MARDI),
    prevues = JOURNEES[MARDI].plan.filter(activite => activite.type !== "pause");
  vrai(mardi.appel.matin.valide && mardi.appel.apm.valide, "les deux appels sont validés");
  vrai(mardi.deroule.journal.length < prevues.length, "le bilan a de quoi faire");
  egal(
    (await suiviDe(dossier, LUNDI)).deroule.journal.length,
    JOURNEES[LUNDI].plan.filter(activite => activite.type !== "pause").length,
    "la veille est complète"
  );
});

bloc("ce que le visiteur a noté reste quand il avance, et s'efface quand il revient à ce jour-là", async () => {
  const dossier = await ClasseDeDemonstration.dossier(new Date("2026-11-09T10:40")),
    suivi = await suiviDe(dossier, LUNDI),
    note = { ...suivi.deroule.journal[2], statut: "partiel", note: "à reprendre avec Bruno" };
  suivi.deroule.journal[2] = note;
  suivi.appel = {
    matin: { absents: ["Hugo", "Emma"], valide: "2026-11-09T10:41:00" },
    apm: null,
    retards: { matin: [], apm: [] },
    motifs: {},
  };
  dossier.poser(`suivi/${LUNDI}.json`, JSON.stringify(suivi));
  dossier.poser(`suivi/${JEUDI}.json`, JSON.stringify({ date: JEUDI, absents: ["Farid"] })); // prévenu d'avance
  await ClasseDeDemonstration.allerA(dossier, new Date("2026-11-12T10:40"));
  const lundi = await suiviDe(dossier, LUNDI),
    jeudi = await suiviDe(dossier, JEUDI);
  egal(
    lundi.deroule.journal.find(entree => entree.id === note.id),
    note
  );
  egal(lundi.appel.matin.absents, ["Hugo", "Emma"]);
  vrai(lundi.appel.apm.valide, "l'après-midi a eu lieu");
  vrai(jeudi.appel.matin.absents.includes("Farid"), "l'absence prévue est dans l'appel de jeudi");
  await ClasseDeDemonstration.allerA(dossier, new Date("2026-11-09T10:40"), { garder: false });
  egal(
    (await suiviDe(dossier, LUNDI)).deroule.journal[2].note ?? "",
    JSON.parse(SEMAINE[LUNDI][`suivi/${LUNDI}.json`]).deroule.journal[2].note ?? ""
  );
  egal(await suiviDe(dossier, JEUDI), null, "jeudi est de nouveau à venir");
});

bloc(
  "ce que le visiteur note pour un seul niveau complète la journée, sans remplacer l'entrée de toute la classe",
  async () => {
    const dossier = await ClasseDeDemonstration.dossier(new Date("2026-11-09T10:40")),
      suivi = await suiviDe(dossier, LUNDI),
      { id } = suivi.deroule.journal[0];
    suivi.deroule.journal.push({ id, niveau: "CM2", statut: "revoir" });
    dossier.poser(`suivi/${LUNDI}.json`, JSON.stringify(suivi));
    await ClasseDeDemonstration.allerA(dossier, new Date("2026-11-10T08:35"));
    egal(
      (await suiviDe(dossier, LUNDI)).deroule.journal
        .filter(entree => entree.id === id)
        .map(({ niveau = "", statut }) => [niveau, statut]),
      [
        ["", "fait"],
        ["CM2", "revoir"],
      ]
    );
  }
);

bloc("les métiers de la semaine et « ch » arrivent en leur temps, sauf si le visiteur a fait autrement", async () => {
  const dossier = await ClasseDeDemonstration.dossier(new Date("2026-11-12T10:40")),
    etudies = async () => (await lireDans(dossier, "reglages/graphemes-etudies.json")).coches;
  vrai((await lireDans(dossier, "reglages/metiers.json")).semaines[LUNDI], "métiers donnés le lundi");
  vrai(!(await etudies()).includes("ch"), "« ch » se découvre ce matin-là");
  await ClasseDeDemonstration.allerA(dossier, new Date("2026-11-13T10:40"));
  vrai((await etudies()).includes("ch"));
  dossier.poser("reglages/graphemes-etudies.json", JSON.stringify({ coches: ["a", "p"] }));
  await ClasseDeDemonstration.allerA(dossier, new Date("2026-11-13T16:45"));
  egal(await etudies(), ["a", "p"]);
  egal(VENDREDI, (await ClasseDeDemonstration.jours()).at(-1));
});

bloc(
  "la classe à deux niveaux : mêmes élèves, chaque créneau partagé a ses deux activités, et la classe du visiteur revient intacte",
  async () => {
    const dossier = await ClasseDeDemonstration.dossier(new Date(`${VENDREDI}T16:45`)),
      sien = "documents/tableaux/Ma séance.json",
      lundiSuivant = new Date(`${DEUX_NIVEAUX}T09:35`);
    dossier.poser(sien, "{}");
    await ClasseDeDemonstration.allerA(dossier, lundiSuivant);
    const eleves = await lireDans(dossier, "reglages/eleves.json"),
      { plan } = (await lireDans(dossier, "cahier-journal/journees.json")).jours[DEUX_NIVEAUX];
    egal(eleves.niveaux, ["CP", "CE1"]);
    egal(eleves.liste, ELEVES, "les prénoms ne changent pas");
    egal(
      Object.keys(eleves.niveau).filter(nom => !ELEVES.includes(nom)),
      []
    );
    egal(Object.keys(eleves.niveau).length, ELEVES.length / 2, "la moitié de la classe en CE1");
    egal(
      plan.filter(({ niveau }) => niveau === "CP").map(({ debut, fin }) => [debut, fin]),
      plan.filter(({ niveau }) => niveau === "CE1").map(({ debut, fin }) => [debut, fin])
    );
    const connues = new Set(plan.map(({ id }) => id));
    egal(connues.size, plan.length, "deux activités ont le même identifiant");
    for (const { id } of (await suiviDe(dossier, DEUX_NIVEAUX)).deroule.journal)
      vrai(connues.has(id), `inconnue : ${id}`);
    vrai(await dossier.lire(sien), "ce que le visiteur a créé le suit");
    dossier.poser(sien, '{"change":true}');
    await ClasseDeDemonstration.allerA(dossier, new Date(`${JEUDI}T12:15`), { garder: false });
    egal((await lireDans(dossier, "reglages/eleves.json")).niveaux, ["CP"]);
    egal(await dossier.lire(sien), "{}", "ce qui est fait à deux niveaux y reste");
  }
);

bloc("un navigateur qui ne peut rien garder le dit", () => {
  const { setItem } = sessionStorage,
    depart = { instant: "2026-11-09T09:40:00Z", changes: {}, faits: [] };
  vrai(ClassesQuittees.garder("cp", depart));
  sessionStorage.setItem = () => {
    throw new Error("plein");
  };
  egal(ClassesQuittees.garder("cp", depart), false);
  sessionStorage.setItem = setItem;
  ClassesQuittees.oublier();
});

bloc("une autre classe a ses élèves, et la classe quittée se retrouve avec tout ce qui y a changé", async () => {
  const lundi = new Date(`${LUNDI}T10:40`),
    dossier = await ClasseDeDemonstration.dossier(lundi),
    image = Uint8Array.from([255, 0, 128]),
    cantine = "reglages/cantine.json";
  egal(await ClasseDeDemonstration.autresClasses(), ["essai"]);
  dossier.poser("documents/tableaux/Ma séance.json", '{"nom":"Ma séance"}');
  dossier.poser("documents/dessin.png", image);
  dossier.retirer(cantine);
  const suivi = await dossier.lire(`suivi/${LUNDI}.json`),
    changes = await ClasseDeDemonstration.changements(dossier);
  vrai(!("reglages/eleves.json" in changes), "un fichier intact n'est pas gardé");
  ClassesQuittees.garder("cp", { instant: lundi.toISOString(), changes, faits: ["appel"] });

  const autre = await ClasseDeDemonstration.dossier(lundi, { classe: "essai" });
  egal((await lireDans(autre, "reglages/eleves.json")).liste, ["Zoé"]);
  egal(await autre.lire("documents/tableaux/Ma séance.json"), null, "rien ne passe d'une classe à l'autre");

  const reprise = ClassesQuittees.reprendre("cp"),
    retrouve = await ClasseDeDemonstration.dossier(new Date(reprise.instant), { changes: reprise.changes });
  egal(ClassesQuittees.reprendre("cp"), undefined, "une reprise ne sert qu'une fois");
  egal(await retrouve.lire("documents/tableaux/Ma séance.json"), '{"nom":"Ma séance"}');
  egal([...new Uint8Array(await retrouve.fichier("documents/dessin.png").blob.arrayBuffer())], [...image]);
  egal(await retrouve.lire(cantine), null, "ce qui est retiré le reste");
  egal(await retrouve.lire(`suivi/${LUNDI}.json`), suivi);
});
