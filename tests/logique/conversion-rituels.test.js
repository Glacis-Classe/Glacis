// couvre: coeur/noms-des-formats.js
/* Conversion des noms des rituels, avec la vraie table (coeur/noms-des-formats.js) : une donnée écrite avec les anciens
   noms courts est relue avec les noms entiers, sans rien perdre, et une seconde lecture ne change plus rien. Les données
   anciennes s'écrivent en texte JSON, comme dans leur fichier. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";

const convertirRituels = (source, texte) => ConversionNoms.convertir(source, JSON.parse(texte));

bloc(
  "rituels : réglages des problèmes (rituels.pb), profils de niveau (profils.*.pb), affichage de séance (ui.pb)",
  () => {
    const prefs = convertirRituels(
      "dossier:prefs",
      '{"rituels": {"onglet": "pb", "pb": {"max": 20, "illustrer": true}}, "profils": {"actif": "CP", "CP": {"flash": {"min": 0}, "pb": {"max": 20, "cats": ["pt"]}}}}'
    );
    vrai(prefs.change);
    egal(prefs.valeur.rituels.problemes, { max: 20, illustrer: true });
    egal(prefs.valeur.rituels.onglet, "pb", "« pb » reste le code du rituel");
    egal(prefs.valeur.profils.CP.problemes, { max: 20, cats: ["pt"] });
    egal(Object.hasOwn(prefs.valeur.rituels, "pb"), false);
    const seance = convertirRituels(
      "fichier:seance-rituels",
      '{"ui": {"onglet": "pb", "pb": {"phase": 2, "aides": {"schema": true}}}, "series": {"pb": {"txt": "t"}}}'
    );
    const affichage = seance.valeur.affichage || seance.valeur.ui;
    egal(affichage.problemes, { phase: 2, aides: { schema: true } });
    vrai(Object.hasOwn(seance.valeur.series, "pb"), "series.pb reste la série du rituel (clé = code du rituel)");
    const encore = ConversionNoms.convertir("dossier:prefs", prefs.valeur);
    egal(encore.change, false, "idempotente");
  }
);

bloc("rituels : cartes de calcul (question, réponse, explication), exemple de la série, séries de fluence", () => {
  const prefs = convertirRituels(
    "dossier:prefs",
    '{"rituels": {"verrous": {"CP|P1": {"data": {"nom": "Doubles", "cartes": [{"q": "2 + 2", "r": 4, "e": "le double", "trou": false, "objectif": "doubles"}], "ex": {"q": "3 + 3", "r": 6, "e": "le double"}}, "niveau": "CP"}, "fluence": {"data": [{"q": "5 + … = 10", "r": 5}]}}}}'
  );
  const verrous = prefs.valeur.rituels.verrous;
  egal(verrous["CP|P1"].data.cartes[0], {
    question: "2 + 2",
    reponse: 4,
    explication: "le double",
    trou: false,
    objectif: "doubles",
  });
  egal(verrous["CP|P1"].data.exemple, { question: "3 + 3", reponse: 6, explication: "le double" });
  egal(Object.hasOwn(verrous["CP|P1"].data, "ex"), false);
  egal(verrous.fluence.data, [{ question: "5 + … = 10", reponse: 5 }]);
  const seance = convertirRituels(
    "fichier:seance-rituels",
    '{"series": {"calcul": {"cartes": [{"q": "3 + 4", "r": 7}], "ex": {"q": "2 + 2", "r": 4}}, "fluence": [{"q": "5 + … = 10", "r": 5}]}}'
  ).valeur;
  egal(seance.series.calcul, {
    cartes: [{ question: "3 + 4", reponse: 7 }],
    exemple: { question: "2 + 2", reponse: 4 },
  });
  egal(seance.series.fluence, [{ question: "5 + … = 10", reponse: 5 }]);
  egal(ConversionNoms.convertir("dossier:prefs", prefs.valeur).change, false, "idempotente");
});

bloc(
  "rituels : nombre tiré (decimales) et liste de mots de lecture (mots), dans une séance et dans les séries gardées",
  () => {
    const seance = convertirRituels(
      "fichier:seance-rituels",
      '{"series": {"nombre": {"n": 12.5, "nd": 1}, "fleur": {"n": 4, "nd": 0}, "lecture": {"l": ["chat", "rat"]}}}'
    ).valeur;
    egal(seance.series.nombre, { n: 12.5, decimales: 1 });
    egal(seance.series.fleur, { n: 4, decimales: 0 });
    egal(seance.series.lecture, { mots: ["chat", "rat"] });
    const prefs = convertirRituels(
      "dossier:prefs",
      '{"rituels": {"verrous": {"nombre": {"data": {"n": 7, "nd": 0}}, "lecture": {"data": {"l": ["lune"]}}}}}'
    ).valeur;
    egal(prefs.rituels.verrous.nombre.data, { n: 7, decimales: 0 });
    egal(prefs.rituels.verrous.lecture.data, { mots: ["lune"] });
  }
);

bloc("rituels : carte Flash d'une séance (representation, cartesMontrees, rangCarte)", () => {
  const seance = convertirRituels(
    "fichier:seance-rituels",
    '{"flash": {"n": 7, "rep": "de", "phase": "montre", "nb": 2, "serie": [{"n": 5, "rep": "doigts"}, {"n": 7, "rep": "de"}], "k": 1}}'
  ).valeur;
  egal(seance.flash, {
    n: 7,
    representation: "de",
    phase: "montre",
    cartesMontrees: 2,
    serie: [
      { n: 5, representation: "doigts" },
      { n: 7, representation: "de" },
    ],
    rangCarte: 1,
  });
});

bloc("rituels : racine d'une séance (configuration, affichage, verrous), puis ses formes intérieures", () => {
  const seance = convertirRituels(
    "fichier:seance-rituels",
    '{"format": "ma-classe-rituels", "cfg": {"periode": 2}, "locks": {"calcul": {"data": {"cartes": [{"q": "1 + 1", "r": 2}], "ex": {"q": "2 + 2", "r": 4}}}, "pb": null}, "ui": {"onglet": "pb", "pb": {"phase": 1}}}'
  ).valeur;
  egal(seance.configuration, { periode: 2 });
  egal(seance.verrous.calcul.data.cartes, [{ question: "1 + 1", reponse: 2 }]);
  egal(seance.verrous.calcul.data.exemple, { question: "2 + 2", reponse: 4 });
  egal(seance.affichage, { onglet: "pb", problemes: { phase: 1 } });
  egal(
    ["cfg", "locks", "ui"].filter(nom => Object.hasOwn(seance, nom)),
    []
  );
});

bloc(
  "rituels : problème tiré, schémas et quantités (texte, reponse, schemas, valeur, inconnue, etiquette, comparees)",
  () => {
    const ancien =
      '{"txt": "Léa a 3 billes.", "rep": "5 billes.", "calc": ["3 + 2 = ?"], "res": 5, "sch": [{"k": "pt", "tout": {"v": 5, "q": true}, "parties": [{"v": 3, "l": "au début"}, {"v": 2}]}, {"k": "comp", "l": [{"v": 4, "n": "Léa"}, {"v": 6, "n": "Noé"}], "ecart": {"v": 2, "q": true}}, {"k": "mult", "n": 2, "part": {"v": 3}, "tout": {"v": 6}, "nq": true}], "qte": [[3, "🔵"]], "reg": "Vérifie.", "e": "🔵", "t": "tout", "cat": "pt"}';
    const attendu = {
      texte: "Léa a 3 billes.",
      reponse: "5 billes.",
      calculs: ["3 + 2 = ?"],
      resultat: 5,
      schemas: [
        {
          k: "pt",
          tout: { valeur: 5, inconnue: true },
          parties: [{ valeur: 3, etiquette: "au début" }, { valeur: 2 }],
        },
        {
          k: "comp",
          comparees: [
            { valeur: 4, n: "Léa" },
            { valeur: 6, n: "Noé" },
          ],
          ecart: { valeur: 2, inconnue: true },
        },
        { k: "mult", n: 2, part: { valeur: 3 }, tout: { valeur: 6 }, nombreInconnu: true },
      ],
      quantites: [[3, "🔵"]],
      verification: "Vérifie.",
      pictogramme: "🔵",
      typeProbleme: "tout",
      categorie: "pt",
    };
    egal(convertirRituels("fichier:seance-rituels", `{"series": {"pb": ${ancien}}}`).valeur.series.pb, attendu);
    egal(
      convertirRituels("dossier:prefs", `{"rituels": {"verrous": {"pb": {"data": ${ancien}}}}}`).valeur.rituels.verrous
        .pb.data,
      attendu
    );
  }
);
