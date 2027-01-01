// couvre: accompagnement/classe-de-demonstration.js
/* La classe de CM1-CM2 de la démonstration : ses fichiers se tiennent. Tout ce que les journées citent existe, les étapes des
   fiches de préparation remplissent leur créneau, les deux niveaux partagent les mêmes heures, et personne n'y est inconnu.
   Ses gestes sont vérifiés dans tutoriel-vivant.test.js, puis joués dans le navigateur (tests/tutoriel_vivant.py). */
import "./page-glacis.mjs";
import fs from "node:fs";
import { bloc, egal, vrai } from "./verifications.mjs";

const RACINE = new URL("../../classe-de-demonstration/", import.meta.url),
  CLASSE = new URL("cm1-cm2/", RACINE),
  lire = (chemin, racine = CLASSE) => JSON.parse(fs.readFileSync(new URL(chemin, racine), "utf8")),
  existe = chemin => fs.existsSync(new URL(`dossier/${chemin.split("/").map(encodeURIComponent).join("/")}`, CLASSE)),
  JOURS = fs.readdirSync(new URL("semaine/", CLASSE)).sort(),
  JOURNEES = lire("dossier/cahier-journal/journees.json").jours,
  FICHES = lire("dossier/preparer/fiches-de-preparation.json").fiches,
  CLASSE_ELEVES = lire("dossier/reglages/eleves.json"),
  PREFERENCES = lire("dossier/reglages/preferences.json"),
  minutes = heure => heure.split(":").reduce((somme, nombre) => somme * 60 + Number(nombre), 0),
  /** Toutes les activités de la semaine, avec leur jour. */
  ACTIVITES = JOURS.flatMap(date => JOURNEES[date].plan.map(activite => ({ date, ...activite })));

bloc("CM1-CM2 : la même semaine que le CP, 24 autres élèves, douze par niveau", () => {
  egal(JOURS, fs.readdirSync(new URL("semaine/", RACINE)).sort());
  const { liste, niveaux, niveau } = CLASSE_ELEVES,
    duCp = lire("dossier/reglages/eleves.json", RACINE).liste;
  egal(niveaux, ["CM1", "CM2"]);
  egal(liste.length, 24);
  egal(
    liste.filter(nom => duCp.includes(nom)),
    [],
    "un prénom du CP"
  );
  egal(liste.filter(nom => niveau[nom] === "CM2").length, 12);
});

bloc("CM1-CM2 : tout ce que les activités citent est dans le dossier", () => {
  const seances = [...PREFERENCES.tableauPages, ...PREFERENCES.rituelSeances];
  let pieces = 0;
  for (const { date, titre, ressources = [] } of ACTIVITES)
    for (const piece of ressources) {
      const ici = `${date}, ${titre} : ${piece.nom || piece.titre}`;
      pieces++;
      if (piece.type === "fiche")
        vrai(
          FICHES.some(fiche => fiche.id === piece.id),
          `fiche absente (${ici})`
        );
      else if (piece.type === "doc") vrai(existe(piece.chemin), `document absent (${ici})`);
      else {
        vrai(
          existe(`documents/${piece.outil === "rituels" ? "rituels" : "tableaux"}/${piece.fichier}`),
          `séance absente (${ici})`
        );
        vrai(
          seances.some(seance => seance.id === piece.id && seance.nom === piece.nom),
          `séance absente du menu (${ici})`
        );
      }
    }
  vrai(pieces > 30, `${pieces} pièces jointes lues`);
});

bloc("CM1-CM2 : les fiches remplissent leur créneau, et chacune sert dans la semaine", () => {
  const employees = new Set();
  for (const { date, titre, debut, fin, ressources = [] } of ACTIVITES)
    for (const { id } of ressources.filter(({ type }) => type === "fiche")) {
      employees.add(id);
      const { phases } = FICHES.find(fiche => fiche.id === id);
      egal(
        phases.reduce((somme, { duree }) => somme + duree, 0),
        minutes(fin) - minutes(debut),
        `${date}, ${titre}`
      );
    }
  egal(
    FICHES.filter(({ id }) => !employees.has(id)).map(({ titre }) => titre),
    []
  );
});

bloc("CM1-CM2 : à toute heure, les deux niveaux ont une activité, et l'enseignant mène l'une des deux", () => {
  for (const date of JOURS) {
    const duJour = ACTIVITES.filter(activite => activite.date === date),
      heures = niveau =>
        duJour.filter(activite => activite.niveau === niveau).map(({ debut, fin, avec }) => `${debut}-${fin} ${avec}`);
    egal(heures("CM1"), heures("CM2"), date);
    egal(new Set(duJour.map(({ id }) => id)).size, duJour.length, `${date} : deux activités ont le même identifiant`);
  }
});

bloc("CM1-CM2 : personne d'inconnu dans les suivis, la cantine et les résultats", () => {
  const nommes = new Set(Object.keys(lire("dossier/suivi/fluence.json").eleves || {}));
  for (const date of JOURS) {
    const { absents = [], cantine, appel, deroule } = lire(`semaine/${date}/suivi/${date}.json`),
      connues = new Set(JOURNEES[date].plan.map(({ id }) => id));
    for (const nom of [...absents, ...(cantine?.liste || []), ...(appel?.matin.absents || [])]) nommes.add(nom);
    for (const { id, titre } of deroule.journal) vrai(connues.has(id), `${date}, activité inconnue : ${titre}`);
  }
  for (const evaluation of Object.values(lire("dossier/resultats/resultats.json").evals))
    for (const nom of Object.keys(evaluation)) nommes.add(nom);
  egal(
    [...nommes].filter(nom => !CLASSE_ELEVES.liste.includes(nom)),
    []
  );
});
