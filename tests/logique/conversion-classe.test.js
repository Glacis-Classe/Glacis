// couvre: coeur/noms-des-formats.js coeur/conversion-noms.js
/* Conversion des noms, groupe « classe » (lisibilité, vague 2, 4 décembre 2026) : les données de la classe (plans de
   classe, …) écrites avec les anciens noms courts sont relues avec les noms entiers de la vraie table ; idempotent.
   Une donnée ancienne s'écrit ici comme dans son fichier, en texte JSON : ses noms courts ne sont pas ceux du code. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";

const ancienne = texte => JSON.parse(texte);

bloc("plans de classe : salle et meubles anciens relus avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:plans",
    ancienne('{"plans": [{"nom": "A", "salle": {"l": 900, "p": 700}, "meubles": [{"id": "m1", "x": 5, "r": 90}]}]}')
  );
  vrai(change, "quelque chose a changé");
  const plan = valeur.plans[0];
  egal(plan.salle, { largeur: 900, profondeur: 700 });
  egal(plan.meubles[0].rotation, 90);
  vrai(!("r" in plan.meubles[0]), "l'ancien nom a disparu");
  const encore = ConversionNoms.convertir("dossier:plans", valeur);
  vrai(!encore.change, "idempotente : une donnée convertie ne change plus");
});

bloc("appréciations : générale, disciplines et positionnements anciens relus avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:resultats",
    ancienne('{"appr": {"2": {"Alice": {"g": "Bien.", "disc": {"francais": "Lit."}, "pos": {"francais": "D"}}}}}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.appr["2"].Alice, {
    generale: "Bien.",
    disciplines: { francais: "Lit." },
    positionnements: { francais: "D" },
  });
  vrai(!ConversionNoms.convertir("dossier:resultats", valeur).change, "idempotente");
});

bloc("évaluations : code et date anciens relus avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:resultats",
    ancienne('{"evals": {"c1": {"Alice": {"v": "A", "d": "2026-12-01"}}}}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.evals.c1.Alice, { code: "A", date: "2026-12-01" });
  vrai(!ConversionNoms.convertir("dossier:resultats", valeur).change, "idempotente");
});

bloc("modèles d'écriture enregistrés : « m » relu « modele »", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne('{"modelesEcritureSauves": [{"nom": "Mon modèle", "m": {"n": 2, "lignes": []}}]}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.modelesEcritureSauves[0], { nom: "Mon modèle", modele: { n: 2, lignes: [] } });
  vrai(!ConversionNoms.convertir("dossier:prefs", valeur).change, "idempotente");
});

bloc("métiers : nombre d'élèves ancien relu « nombre »", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:metiers",
    ancienne('{"postes": [{"id": "date", "nom": "Date", "nb": 1, "icone": "calendrier"}]}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.postes[0].nombre, 1);
  vrai(!ConversionNoms.convertir("dossier:metiers", valeur).change, "idempotente");
});

bloc("modèle d'écriture : lignes anciennes (texte, couleur) relues avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne('{"modeleEcriture": {"n": 1, "lignes": [{"t": "Le chat.", "c": "gris"}]}}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.modeleEcriture.lignes[0], { texte: "Le chat.", couleur: "gris" });
  vrai(!ConversionNoms.convertir("dossier:prefs", valeur).change, "idempotente");
});

bloc(
  "créneaux : la semaine B ancienne (« b ») relue « enSemaineB », dans l'emploi du temps et le cahier journal",
  () => {
    const edt = texte => ConversionNoms.convertir("dossier:edt", ancienne(texte));
    const { valeur, change } = edt(
      '{"jours": {"lundi": [{"debut": "08:30", "titre": "Maths", "b": {"titre": "Anglais", "type": "langue"}}]}, "variantes": [{"creneaux": [{"titre": "X", "b": {"titre": "Y"}}]}]}'
    );
    vrai(change, "quelque chose a changé");
    egal(valeur.jours.lundi[0].enSemaineB, { titre: "Anglais", type: "langue" });
    egal(valeur.variantes[0].creneaux[0].enSemaineB, { titre: "Y" });
    const journal = ConversionNoms.convertir(
      "dossier:cj",
      ancienne('{"jours": {"2026-12-01": {"plan": [{"titre": "Maths", "b": {"titre": "Anglais"}}]}}}')
    );
    egal(journal.valeur.jours["2026-12-01"].plan[0].enSemaineB, { titre: "Anglais" });
    vrai(!ConversionNoms.convertir("dossier:edt", valeur).change, "idempotente");
  }
);

bloc("notes en liste : le texte d'une ligne (« t ») relu « texte »", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:rappels",
    ancienne('{"liste": [{"id": "n1", "type": "note", "items": [{"t": "Colle", "ok": true}]}]}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.liste[0].items[0], { texte: "Colle", ok: true });
  vrai(!ConversionNoms.convertir("dossier:rappels", valeur).change, "idempotente");
});

bloc("créneaux : la lettre de semaine ancienne (« ab ») relue « lettreSemaine »", () => {
  const { valeur } = ConversionNoms.convertir(
    "dossier:cj",
    ancienne('{"jours": {"2026-12-01": {"plan": [{"titre": "Anglais", "ab": "B"}]}}}')
  );
  egal(valeur.jours["2026-12-01"].plan[0].lettreSemaine, "B");
});

bloc("modèle d'écriture : nombre de modèles par page (« nb ») relu « nombreParPage », en direct et enregistré", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne('{"modeleEcriture": {"nb": 2}, "modelesEcritureSauves": [{"nom": "M", "m": {"nb": 4}}]}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.modeleEcriture.nombreParPage, 2);
  egal(valeur.modelesEcritureSauves[0].modele.nombreParPage, 4);
});

bloc("règles de placement : élève, autre élève, meuble et rang anciens relus avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:plans",
    ancienne('{"plans": [{"nom": "A", "regles": [{"type": "fixe", "a": "Alice", "b": "Bruno", "m": "m1", "i": 2}]}]}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.plans[0].regles[0], { type: "fixe", eleve: "Alice", autreEleve: "Bruno", meuble: "m1", rang: 2 });
});

bloc(
  "horloges : réglages (nombre, couleurs des aiguilles) et horloges tirées (minutes, sens) relus avec les noms entiers",
  () => {
    const { valeur, change } = ConversionNoms.convertir(
      "dossier:prefs",
      ancienne(
        '{"prep": {"horloges": {"nb": 6, "cH": "#111111", "cM": "#222222", "heures": [{"h": 3, "m": 15, "s": "lire"}]}}}'
      )
    );
    vrai(change, "quelque chose a changé");
    egal(valeur.prep.horloges.nombreHorloges, 6);
    egal([valeur.prep.horloges.couleurHeures, valeur.prep.horloges.couleurMinutes], ["#111111", "#222222"]);
    egal(valeur.prep.horloges.heures[0], { h: 3, minutes: 15, sens: "lire" });
    vrai(!ConversionNoms.convertir("dossier:prefs", valeur).change, "idempotente");
  }
);

bloc(
  "cartes et structure de l'école : repères, effectifs, enseignants et répartitions anciens relus avec les noms entiers",
  () => {
    const carte = ConversionNoms.convertir(
      "dossier:prefs",
      ancienne('{"prep": {"cartes": {"reperes": [{"n": "Metz", "lo": 6.175, "la": 49.119}]}}}')
    );
    egal(carte.valeur.prep.cartes.reperes[0], { n: "Metz", longitude: 6.175, latitude: 49.119 });
    const ecole = ConversionNoms.convertir(
      "dossier:structure",
      ancienne(
        '{"scenarios": [{"niveaux": [{"n": "CP", "eff": 24}], "classes": [{"id": "c1", "nom": "A", "ens": "X", "rep": {"CP": 24}}]}]}'
      )
    );
    egal(ecole.valeur.scenarios[0].niveaux[0], { n: "CP", effectif: 24 });
    egal(ecole.valeur.scenarios[0].classes[0], { id: "c1", nom: "A", enseignant: "X", repartition: { CP: 24 } });
    vrai(!ConversionNoms.convertir("dossier:structure", ecole.valeur).change, "idempotente");
  }
);

bloc("conjugaison : réglages et questions tirées anciens relus avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne(
      '{"prep": {"conjug": {"pers": [0, 1], "exos": {"completer": 2}, "tirage": {' +
        '"completer": [{"v": "aimer", "t": "present", "s": {"p": 0, "g": "m", "t": "je"}}], ' +
        '"transformer": [{"v": "finir", "ta": "present", "tb": "futur", "s": {"p": 1, "g": "f", "t": "tu"}, ' +
        '"s2": {"p": 2, "g": "m", "t": "il"}}]}}}}'
    )
  );
  vrai(change, "quelque chose a changé");
  const conjug = valeur.prep.conjug;
  egal([conjug.personnes, conjug.exercices], [[0, 1], { completer: 2 }]);
  egal(conjug.tirage.completer[0], {
    verbe: "aimer",
    temps: "present",
    sujet: { personne: 0, genre: "m", texte: "je" },
  });
  egal(conjug.tirage.transformer[0], {
    verbe: "finir",
    tempsDepart: "present",
    tempsArrivee: "futur",
    sujet: { personne: 1, genre: "f", texte: "tu" },
    secondSujet: { personne: 2, genre: "m", texte: "il" },
  });
  vrai(!ConversionNoms.convertir("dossier:prefs", valeur).change, "idempotente");
});

bloc("compteurs : légendes, nombre et paliers anciens relus avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne(
      '{"prep": {"compteurs": {"l1": "Lecture", "l2": "flash", "nb": 4, ' +
        '"paliers": [{"l": 50, "c": "#f39c12", "nom": "Bien"}, {"l": 100, "c": "#2a8f51", "nom": ""}]}}}'
    )
  );
  vrai(change, "quelque chose a changé");
  const compteurs = valeur.prep.compteurs;
  egal([compteurs.premiereLegende, compteurs.secondeLegende, compteurs.nombreCompteurs], ["Lecture", "flash", 4]);
  egal(compteurs.paliers[0], { limite: 50, couleur: "#f39c12", nom: "Bien" });
  egal(compteurs.paliers[1].limite, 100);
  vrai(!ConversionNoms.convertir("dossier:prefs", valeur).change, "idempotente");
});

bloc("graphisme : couleur ancienne des frises relue avec le nom entier", () => {
  const { valeur, change } = ConversionNoms.convertir(
    "dossier:prefs",
    ancienne('{"prep": {"graphisme": {"frises": [{"motif": "ponts", "h": 2, "c": "#2f6fd6"}]}}}')
  );
  vrai(change, "quelque chose a changé");
  egal(valeur.prep.graphisme.frises[0], { motif: "ponts", h: 2, couleur: "#2f6fd6" });
  vrai(!ConversionNoms.convertir("dossier:prefs", valeur).change, "idempotente");
});
