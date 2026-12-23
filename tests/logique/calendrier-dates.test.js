// couvre: calendrier/calendrier.js
/* Calendrier, compléments (calendrier/calendrier.js) : calculs de dates (fins de mois, année bissextile, lundi de la
   semaine), étiquettes et événements à venir, vacances,
   changement d'année. Aucune donnée de classe. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { texteDeLaDate } from "../../src/coeur/temps.js";
import { Store } from "../../src/coeur/stockage.js";
import {
  ajouterJours,
  anneeScolaire,
  CAL_DEFAUT,
  Calendrier,
  CALENDRIERS,
  dateDuTexte,
  lundiDe,
  memeJour,
} from "../../src/calendrier/calendrier.js";

const dateDe = texte => dateDuTexte(texte);
const jour = date => texteDeLaDate(date);
const remettre = () => (Store.memoire.cal = structuredClone(CAL_DEFAUT));
remettre();

bloc("date décalée : fins de mois et d'année, année bissextile, retour en arrière, sans modifier l'original", () => {
  const depart = dateDe("2026-12-31");
  egal(jour(ajouterJours(depart, 1)), "2027-01-01");
  egal(jour(depart), "2026-12-31", "la date d'origine n'est pas modifiée");
  egal(jour(ajouterJours(dateDe("2028-02-28"), 1)), "2028-02-29", "2028 est bissextile");
  egal(jour(ajouterJours(dateDe("2027-02-28"), 1)), "2027-03-01");
  egal(jour(ajouterJours(dateDe("2026-11-01"), -1)), "2026-10-31");
  egal(jour(ajouterJours(dateDe("2026-01-01"), -1)), "2025-12-31");
  egal(jour(ajouterJours(dateDe("2026-11-05"), 0)), "2026-11-05");
  egal(jour(ajouterJours(dateDe("2026-03-28"), 1)), "2026-03-29", "passage à l'heure d'été : pas de jour sauté");
  egal(jour(ajouterJours(dateDe("2026-03-29"), 1)), "2026-03-30");
  egal(jour(ajouterJours(dateDe("2026-10-25"), 1)), "2026-10-26", "passage à l'heure d'hiver : pas de jour répété");
  egal(jour(ajouterJours(dateDe("2026-01-01"), 365)), "2027-01-01");
});
bloc("même jour : l'heure ne compte pas", () => {
  egal(memeJour(new Date(2026, 10, 5, 0, 0), new Date(2026, 10, 5, 23, 59)), true);
  egal(memeJour(new Date(2026, 10, 5, 23, 59), new Date(2026, 10, 6, 0, 0)), false);
  egal(memeJour(new Date(2026, 10, 5), new Date(2025, 10, 5)), false, "même jour, autre année");
});
bloc("lundi de la semaine : du lundi au dimanche, à minuit", () => {
  egal(
    ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-08"].map(date => jour(lundiDe(dateDe(date)))),
    ["2026-11-02", "2026-11-02", "2026-11-02", "2026-11-02"]
  );
  egal(jour(lundiDe(dateDe("2026-11-09"))), "2026-11-09", "le lundi suivant commence une autre semaine");
  egal(jour(lundiDe(dateDe("2027-01-01"))), "2026-12-28", "à cheval sur deux années");
  const midi = lundiDe(new Date(2026, 10, 5, 15, 40));
  egal([midi.getHours(), midi.getMinutes()], [0, 0]);
});
bloc("date lue d'un texte AAAA-MM-JJ", () => {
  egal(jour(dateDe("2026-02-01")), "2026-02-01");
  const date = dateDe("2026-11-05");
  egal([date.getFullYear(), date.getMonth(), date.getDate()], [2026, 10, 5]);
});
bloc("étiquettes d'un jour et type inconnu", () => {
  remettre();
  egal(Calendrier.tags(dateDe("2026-11-05")), []);
  Calendrier.modifier(dateDe("2026-11-05"), j => (j.tags = [{ type: "piscine" }]));
  egal(Calendrier.tags(dateDe("2026-11-05")), [{ type: "piscine" }]);
  egal(Calendrier.type("piscine").nom, "Piscine");
  egal(Calendrier.type("inventé"), { id: "inventé", nom: "inventé", icone: "etoile", couleur: "#8a6d3b" });
});
bloc("modifier : ce qui est vide ou identique au calendrier officiel n'est pas gardé", () => {
  remettre();
  const date = dateDe("2026-11-05"); // jeudi de classe
  Calendrier.modifier(date, j => {
    j.tags = [];
    j.note = "";
    j.coche = false;
    j.ecole = true; // comme le calendrier officiel
  });
  egal(Calendrier.data().jours["2026-11-05"], undefined, "rien à retenir : aucune entrée");
  Calendrier.modifier(date, j => {
    j.note = "Rapporter les albums";
    j.coche = true;
  });
  egal(Calendrier.jour(date), { note: "Rapporter les albums", coche: true });
  Calendrier.modifier(date, j => {
    delete j.note;
    j.coche = false;
  });
  egal(Calendrier.data().jours["2026-11-05"], undefined, "retiré en dernier : l'entrée disparaît");
});
bloc("prochains événements : triés, passés et jours sans étiquette écartés, nombre limité", () => {
  remettre();
  const etiquette = (date, texte) => Calendrier.modifier(dateDe(date), j => (j.tags = [{ type: "sortie", texte }]));
  etiquette("2026-12-10", "C");
  etiquette("2026-11-10", "A");
  etiquette("2026-11-01", "avant");
  etiquette("2026-11-20", "B");
  Calendrier.modifier(dateDe("2026-11-15"), j => (j.note = "sans étiquette"));
  const suite = Calendrier.prochainsEvenements(dateDe("2026-11-05"));
  egal(
    suite.map(evenement => evenement.tags[0].texte),
    ["A", "B", "C"]
  );
  egal(jour(suite[0].date), "2026-11-10");
  egal(Calendrier.prochainsEvenements(dateDe("2026-11-05"), 2).length, 2);
  egal(
    Calendrier.prochainsEvenements(dateDe("2026-11-10")).map(evenement => evenement.tags[0].texte),
    ["A", "B", "C"],
    "le jour même compte"
  );
  egal(Calendrier.prochainsEvenements(dateDe("2027-06-01")), [], "plus rien à venir");
  remettre();
  egal(Calendrier.prochainsEvenements(dateDe("2026-11-05")), [], "calendrier sans étiquette");
});
bloc("ce que dit le calendrier officiel : férié, vacances, hors année, jour de semaine", () => {
  remettre();
  egal(Calendrier.defaut(dateDe("2026-11-11")), { ecole: false, libelle: "Armistice", ferie: "Armistice" });
  egal(Calendrier.defaut(dateDe("2026-11-02")).libelle, null, "lundi de classe");
  egal(Calendrier.defaut(dateDe("2026-11-02")).ecole, true);
  egal(Calendrier.defaut(dateDe("2026-11-04")).ecole, false, "mercredi");
  egal(Calendrier.defaut(dateDe("2026-10-20")), { ecole: false, libelle: "Vacances de la Toussaint", vac: true });
  egal(Calendrier.defaut(dateDe("2026-11-01")).ferie, "Toussaint", "férié pendant les vacances : le férié est nommé");
  egal(Calendrier.defaut(dateDe("2026-08-31")).ecole, false, "avant la rentrée");
  egal(
    Calendrier.defaut(dateDe("2027-07-05")).libelle,
    "Vacances d'été",
    "après la sortie : les vacances sont nommées"
  );
  egal(
    Calendrier.defaut(dateDe("2026-08-15")),
    { ecole: false, libelle: null, ferie: null },
    "avant la rentrée, sans vacances ni férié"
  );
  egal(Calendrier.vacance(dateDe("2026-12-19")).nom, "Vacances de Noël");
  egal(Calendrier.vacance(dateDe("2027-01-03")).nom, "Vacances de Noël", "dernier jour sans classe compris");
  egal(Calendrier.vacance(dateDe("2027-01-04")), null);
});
bloc("jours d'école avant les vacances : pendant les vacances, ponts ignorés, plus de vacances", () => {
  remettre();
  egal(
    Calendrier.avantVacances(dateDe("2026-12-20")),
    { n: 0, vac: Calendrier.data().vacances[1] },
    "déjà en vacances"
  );
  egal(
    Calendrier.avantVacances(dateDe("2027-05-03")).vac.nom,
    "Vacances d'été",
    "le pont de l'Ascension n'est pas une vacance"
  );
  egal(Calendrier.avantVacances(dateDe("2026-11-02")).vac.nom, "Vacances de Noël", "la Toussaint est passée");
  egal(Calendrier.avantVacances(dateDe("2026-12-18")).n, 1, "dernier jour avant les vacances");
  egal(Calendrier.avantVacances(dateDe("2026-12-17")).n, 2, "le mercredi n'est pas compté, le jeudi et le vendredi si");
  Calendrier.modifier(dateDe("2026-12-17"), j => (j.ecole = false));
  egal(Calendrier.avantVacances(dateDe("2026-12-17")).n, 1, "un jour retiré du calendrier n'est pas compté");
  remettre();
  Store.memoire.cal.vacances = [];
  egal(Calendrier.avantVacances(dateDe("2026-11-02")), null, "plus aucune vacance connue");
  remettre();
});
bloc("rang du jour d'école : un jour ajouté compte, un jour retiré non", () => {
  remettre();
  const avant = Calendrier.rang(dateDe("2026-11-05"));
  Calendrier.modifier(dateDe("2026-11-04"), j => (j.ecole = true)); // un mercredi travaillé
  egal(Calendrier.rang(dateDe("2026-11-05")), avant + 1);
  egal(Calendrier.rang(dateDe("2026-11-04")), avant);
  Calendrier.modifier(dateDe("2026-11-03"), j => (j.ecole = false));
  egal(Calendrier.rang(dateDe("2026-11-03")), 0);
  egal(Calendrier.rang(dateDe("2026-11-05")), avant, "un jour retiré, un jour ajouté");
  remettre();
});
bloc("calendrier d'une autre année : remplacé par celui de l'année, types gardés", () => {
  remettre();
  Store.memoire.cal = {
    annee: "2019-2020",
    types: [{ id: "mien", nom: "Mon type", icone: "etoile", couleur: "#000" }],
    jours: { "2019-10-10": { coche: true } },
  };
  const donnees = Calendrier.data();
  egal(donnees.annee, CAL_DEFAUT.annee);
  egal(
    donnees.types.map(genre => genre.id),
    ["mien"],
    "les types choisis restent"
  );
  egal(donnees.jours, {}, "les jours marqués d'une autre année ne passent pas à la suivante");
  Store.memoire.cal = { annee: "2019-2020", jours: {} };
  egal(Calendrier.data().types.length, 12, "sans types : ceux par défaut");
  Store.memoire.cal = { ...structuredClone(CAL_DEFAUT), types: [] };
  delete Store.memoire.cal.jours;
  egal(Calendrier.data().jours, {}, "jours manquants : créés");
  egal(Calendrier.data().types.length, 12, "liste de types vide : ceux par défaut");
  remettre();
});
bloc("année scolaire : bornes du 1er août", () => {
  egal(
    ["2026-07-31", "2026-08-01", "2027-01-01", "2027-07-31", "2027-08-01"].map(date => anneeScolaire(dateDe(date))),
    ["2025-2026", "2026-2027", "2026-2027", "2026-2027", "2027-2028"]
  );
});
bloc("calendriers officiels intégrés : cohérents d'une année à l'autre", () => {
  for (const [annee, calendrier] of Object.entries(CALENDRIERS)) {
    egal(calendrier.annee, annee);
    vrai(calendrier.debut < calendrier.fin, `${annee} : rentrée avant la sortie`);
    egal(calendrier.joursClasse, [1, 2, 4, 5], `${annee} : semaine de 4 jours`);
    for (const vacance of calendrier.vacances)
      vrai(vacance.debut <= vacance.fin, `${annee} : ${vacance.nom} finit après son début`);
    const triees = [...calendrier.vacances].sort((premier, second) => premier.debut.localeCompare(second.debut));
    egal(
      calendrier.vacances.map(vacance => vacance.nom),
      triees.map(vacance => vacance.nom),
      `${annee} : vacances dans l'ordre`
    );
    for (let rang = 1; rang < triees.length; rang++)
      vrai(triees[rang - 1].fin < triees[rang].debut, `${annee} : ${triees[rang].nom} ne chevauche pas la précédente`);
    for (const date of Object.keys(calendrier.feries))
      vrai(/^\d{4}-\d{2}-\d{2}$/.test(date), `${annee} : date férié ${date}`);
  }
});
