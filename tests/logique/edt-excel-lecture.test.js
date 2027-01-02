// couvre: journee/edt-excel-export.js journee/edt-excel.js journee/edt-excel-lecture.js
/* Lecture d'un classeur d'emploi du temps (journee/edt-excel.js) : le modèle de Glacis (feuilles « Semaine type »,
   « Variantes », « Types d'activités »), puis le rapprochement avec l'emploi du temps déjà dans Glacis (ajouts,
   retraits, modifications). Les feuilles sont de simples tableaux de lignes, comme lireXlsx les rend. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import {
  classeDuType,
  couleurGardee,
  defautDeLaLigne,
  diffVide,
  emploiDuTempsImporte,
  ligneInactive,
  texteRaccourciPourLApercu,
  valeurDuChamp,
} from "../../src/journee/edt-excel-lecture.js";
import { EdtXlsx } from "../../src/journee/edt-excel.js";
import "../../src/journee/edt-excel-export.js";
import "../../src/journee/edt-excel-grille.js";

const NIVEAUX = ["CP", "CE1", "CE2", "CM1", "CM2"];
Store.memoire.eleves = { liste: [], niveaux: ["CP", "CE1"] }; // une classe à deux niveaux (eleves/eleves-et-appel.js)
const lecteur = EdtXlsx;
const SEMAINE_ENTETE = [
  "Jour",
  "Début",
  "Fin",
  "Activité",
  "Type",
  "Icône",
  "Détail",
  "Niveau",
  "Avec",
  "Activité CE1",
  "Détail CE1",
];
const analyser = feuilles => lecteur.analyser(feuilles);
const classeur = (semaine, extra = {}) => ({ "Semaine type": [SEMAINE_ENTETE, ...semaine], ...extra });
const messages = analyse => analyse.alertes.map(alerte => alerte.message);

bloc("classeur minimal : un jour, deux créneaux, matières devinées", () => {
  const analyse = analyser(
    classeur([
      ["Lundi", "8h30", "9h15", "Lecture", "", "", "", "", "", "", ""],
      ["Lundi", 0.4375, 0.46875, "Dictée", "Français", "", "", "", "", "", ""],
    ])
  );
  egal(analyse.format, "liste");
  egal(Object.keys(analyse.jours), ["lundi"]);
  egal(
    analyse.jours.lundi.map(creneau => [creneau.debut, creneau.fin, creneau.titre]),
    [
      ["08:30", "09:15", "Lecture"],
      ["10:30", "11:15", "Dictée"],
    ]
  );
  egal(analyse.jours.lundi[1].type, "francais", "type écrit dans le fichier");
  vrai(analyse.jours.lundi[0]._devine.type, "type deviné d'après le titre");
  vrai(!analyse.jours.lundi[1]._devine.type, "type du fichier : pas deviné");
  egal(analyse.alertes, []);
  egal(analyse.types.maths, { nom: "Maths", icone: "matiere-maths" }, "types de base présents");
});
bloc("lignes inutilisables : alerte et ligne écartée", () => {
  const analyse = analyser(
    classeur([
      ["Lundi", "8h30", "9h15", "Lecture", "", "", "", "", "", "", ""],
      ["Lundi", "9h15", "9h15", "Fin = début", "", "", "", "", "", "", ""],
      ["Lundi", "9h", "heure ?", "Heure illisible", "", "", "", "", "", "", ""],
      ["Lundi", "10h", "11h", "", "", "", "", "", "", "", ""],
      ["Dimanche?", "10h", "11h", "Jour inconnu", "", "", "", "", "", "", ""],
      ["Tous les jours", "10h", "11h", "Jour « tous »", "", "", "", "", "", "", ""],
    ])
  );
  egal(analyse.jours.lundi.length, 1);
  const textes = messages(analyse);
  vrai(
    textes.some(message => message.startsWith("la fin (09:15) n'est pas après le début (09:15)")),
    textes.join("|")
  );
  vrai(
    textes.some(message => message.startsWith("heure illisible (« heure ? »)")),
    textes.join("|")
  );
  vrai(textes.includes("nom de l'activité manquant"), textes.join("|"));
  egal(textes.filter(message => message.startsWith("jour illisible")).length, 2, "dimanche et « tous » écartés");
  egal(analyse.alertes[0].feuille, "Semaine type");
  egal(analyse.alertes[0].n, 3, "numéro de ligne de la feuille (ligne d'entête = 1)");
});
bloc("feuille sans activité lisible, ni semaine, ni grille : erreur claire", () => {
  let erreur = "";
  try {
    analyser(classeur([["Lundi", "x", "y", "", "", "", "", "", "", "", ""]]));
  } catch (e) {
    erreur = e.message;
  }
  vrai(erreur.includes("aucune activité lisible"), erreur);
  erreur = "";
  try {
    analyser({ Notes: [["a", "b"]] });
  } catch (e) {
    erreur = e.message;
  }
  vrai(erreur.includes("ni feuille « Semaine type » ni grille"), erreur);
});
bloc("créneaux qui se chevauchent : signalés par niveau, pas entre niveaux", () => {
  const analyse = analyser(
    classeur([
      ["Mardi", "8h30", "9h30", "Lecture", "", "", "", "", "", "", ""],
      ["Mardi", "9h", "10h", "Maths", "", "", "", "", "", "", ""],
      ["Mardi", "10h", "11h", "Atelier CE1", "", "", "", "CE1", "", "", ""],
      ["Mardi", "10h30", "11h30", "Lecture CE1", "", "", "", "CE1", "", "", ""],
      ["Jeudi", "8h30", "9h30", "Classe", "", "", "", "", "", "", ""],
      ["Jeudi", "9h", "10h", "Atelier CE1", "", "", "", "CE1", "", "", ""],
    ])
  );
  const textes = messages(analyse);
  egal(textes.length, 2, textes.join(" | "));
  vrai(textes[0].includes("mardi") && textes[0].includes("Lecture") && textes[0].includes("Maths"), textes[0]);
  vrai(textes[1].includes("mardi (CE1)"), textes[1]);
});
bloc("niveau, cours double (activité par niveau), avec l'enseignant", () => {
  const analyse = analyser(
    classeur([
      ["Lundi", "9h", "10h", "Lecture", "", "", "", "CE1", "tous", "Texte long", "page 12"],
      ["Lundi", "10h", "11h", "Maths", "", "", "", "toute la classe", "CP", "", ""],
      ["Lundi", "11h", "12h", "Sciences", "", "", "", "CM9", "", "", ""],
    ])
  );
  const [premier, deuxieme, troisieme] = analyse.jours.lundi;
  egal(premier.niveau, "CE1");
  egal(premier.avec, "tous");
  egal(premier.variantesParNiveau, { CE1: { titre: "Texte long", detail: "page 12" } });
  egal(deuxieme.niveau, undefined, "toute la classe : pas de niveau");
  egal(deuxieme.avec, "CP");
  egal(troisieme.niveau, undefined);
  vrai(
    messages(analyse).some(message => message.startsWith("niveau inconnu « CM9 »")),
    messages(analyse).join("|")
  );
});
bloc("types d'activités : couleur par nom ou en hexadécimal, icône connue, alertes", () => {
  const analyse = analyser(
    classeur([["Lundi", "9h", "10h", "Chorale", "Chant", "", "", "", "", "", ""]], {
      "Types d'activités": [
        ["Type", "Couleur", "Icône"],
        ["Chant", "Bleu ciel", "note"],
        ["Jardin", "#2A8F51", "feuille-qui-n-existe-pas"],
        ["Atelier", "fluo", ""],
        ["", "rouge", ""],
        ["Maths", "rouge", "nombres"],
      ],
    })
  );
  egal(analyse.types["x-chant"], { nom: "Chant", icone: "note", couleur: "#1e9bd7" });
  egal(analyse.types["x-jardin"].couleur, "#2A8F51");
  egal(analyse.types["x-jardin"].icone, "etoile", "icône inconnue : icône par défaut");
  egal(analyse.types["x-atelier"].couleur, undefined, "couleur inconnue : aucune");
  egal(analyse.types.maths.couleur, "#d23b3b", "un type de base reçoit une couleur");
  const textes = messages(analyse);
  vrai(textes.includes("couleur inconnue « fluo »"), textes.join("|"));
  vrai(textes.includes("icône inconnue « feuille-qui-n-existe-pas »"), textes.join("|"));
  egal(analyse.jours.lundi[0].type, "x-chant", "le créneau retrouve le type par son nom");
});
bloc("type écrit mais inconnu : deviné d'après le titre, avec alerte", () => {
  const analyse = analyser(classeur([["Lundi", "9h", "10h", "Dictée", "Zumba", "", "", "", "", "", ""]]));
  egal(analyse.jours.lundi[0].type, "francais");
  vrai(
    messages(analyse).some(message => message.startsWith("type inconnu « Zumba »")),
    messages(analyse).join("|")
  );
});
bloc("variantes : période, portée, jour « tous », ligne inactive, dates illisibles", () => {
  /* une feuille « Variantes » mêle des lignes bien écrites (Sortie, Piscine) et des lignes fausses : on lit ce qui est gardé et les alertes */
  const entete = ["Variante", "Du", "Au", "Jour", "Portée", "Active", "Début", "Fin", "Activité", "Type"];
  const analyse = analyser(
    classeur([["Lundi", "9h", "10h", "Lecture", "", "", "", "", "", "", ""]], {
      Variantes: [
        entete,
        ["Sortie", "10/12/2026", "", "tous", "journée entière", "", "9h", "12h", "Cinéma", ""],
        ["Sortie", "10/12/2026", "", "tous", "journée entière", "", "13h", "15h", "Retour", ""],
        ["Piscine", "2026-11-03", "2026-12-15", "mardi", "", "oui", "10h", "11h", "Natation", "eps"],
        ["Piscine", "2026-11-03", "2026-12-15", "mardi", "", "non", "11h", "12h", "Douche", ""],
        ["Cassée", "", "", "lundi", "", "", "9h", "10h", "Sans date", ""],
        ["À l'envers", "20/12/2026", "10/12/2026", "lundi", "", "", "9h", "10h", "Dates inversées", ""],
        ["Sans jour", "10/12/2026", "", "?", "", "", "9h", "10h", "Jour inconnu", ""],
      ],
    })
  );
  egal(analyse.variantes.length, 2);
  const sortie = analyse.variantes.find(variante => variante.nom === "Sortie");
  egal(
    [sortie.du, sortie.au, sortie.jour, sortie.portee],
    ["2026-12-10", "2026-12-10", "tous", "journee"],
    "« Au » vide = « Du »"
  );
  egal(
    sortie.creneaux.map(creneau => creneau.titre),
    ["Cinéma", "Retour"]
  );
  const piscine = analyse.variantes.find(variante => variante.nom === "Piscine");
  egal(piscine.portee, "creneaux");
  egal(piscine.creneaux.length, 1, "ligne inactive écartée sans alerte");
  const textes = messages(analyse);
  vrai(
    textes.some(message => message.startsWith("date « Du » illisible")),
    textes.join("|")
  );
  vrai(textes.includes("la date « Au » est avant la date « Du »"), textes.join("|"));
  vrai(
    textes.some(message => message.startsWith("jour illisible (« ? »)")),
    textes.join("|")
  );
});
bloc("lignes inactives : non, n, 0, false", () => {
  const ligne = actif => ({ get: k => (k === "active" ? actif : "") });
  egal(
    ["non", "N", "0", "False", " non "].map(valeur => ligneInactive(ligne(valeur))),
    [true, true, true, true, true]
  );
  egal(
    ["oui", "", "1", undefined].map(valeur => ligneInactive(ligne(valeur))),
    [false, false, false, false]
  );
  egal(ligneInactive(ligne(false)), true, "case Excel booléenne");
});
bloc("couleur gardée, défauts de ligne", () => {
  egal(couleurGardee("#fff", { couleur: "#000" }), { couleur: "#fff" });
  egal(couleurGardee(null, { couleur: "#000" }), { couleur: "#000" });
  egal(couleurGardee(null, undefined), {});
  egal(defautDeLaLigne({ get: () => "" }, "08:30", "09:00", "Lecture"), null);
});
bloc("texte raccourci de l'aperçu et valeur d'un champ", () => {
  egal(texteRaccourciPourLApercu("court"), "court");
  egal(texteRaccourciPourLApercu("a".repeat(48)), "a".repeat(48));
  egal(texteRaccourciPourLApercu("a".repeat(60)), "a".repeat(46) + "…");
  const types = { maths: { nom: "Maths" } };
  egal(valeurDuChamp({ type: "maths" }, "type", types), "Maths");
  egal(valeurDuChamp({ type: "zz" }, "type", types), "zz");
  egal(valeurDuChamp({}, "type", types), "—");
  egal(valeurDuChamp({}, "variantesParNiveau", types), "…");
  egal(valeurDuChamp({ detail: "" }, "detail", types), "vide");
  egal(valeurDuChamp({ detail: "ok" }, "detail", types), "« ok »");
  egal(classeDuType({ retire: true }), "re");
  egal(classeDuType({ nouveau: true }), "aj");
  egal(classeDuType({}), "mo");
});
bloc("grille : la ligne des jours est cherchée, la colonne des horaires aussi", () => {
  const entete = lecteur.grilleEntete([["Titre du fichier"], ["", "Lundi", "Mardi"]]);
  egal([entete.ligneEntete, entete.colonnes], [1, { 1: "lundi", 2: "mardi" }]);
  egal(lecteur.grilleEntete([["", "Lundi"]]), null, "un seul jour : pas une grille");
  egal(lecteur.grilleEntete([["", "Lundi", "Lundi"]]), null, "deux fois le même jour : un seul compte");
  egal(lecteur.grilleEntete([["", "Lundi matin", "jeudi"]]).colonnes, { 1: "lundi", 2: "jeudi" });
  egal(lecteur.grilleEntete([["", 1, 2]]), null);
  const lignes = [
    ["x", "", "Lundi", "Mardi"],
    ["", "8h30 - 9h", "a", "b"],
    ["", "9h - 10h", "c", "d"],
  ];
  const colonne = lecteur.grilleColonneHeures(lignes, 0, 2);
  egal([colonne.colonneHeures, colonne.max], [1, 2]);
  const sansHeures = lecteur.grilleColonneHeures(
    [
      ["", "Lundi", "Mardi"],
      ["x", "a", "b"],
    ],
    0,
    1
  );
  egal([sansHeures.colonneHeures, sansHeures.max], [-1, 0], "aucune colonne d'horaires");
});
bloc("rapprocher : un classeur identique ne change rien", () => {
  const analyse = analyser(
    classeur([
      ["Lundi", "8h30", "9h15", "Lecture", "Français", "livre", "", "", "", "", ""],
      ["Lundi", "9h15", "10h", "Maths", "Maths", "nombres", "", "", "", "", ""],
    ])
  );
  const { e } = lecteur.rapprocher(structuredClone(analyse), { jours: {} });
  const ancien = structuredClone(e);
  ancien.jours.lundi.forEach(creneau => (creneau.description = "à garder"));
  const rapprochement = lecteur.rapprocher(structuredClone(analyse), ancien);
  vrai(
    rapprochement.diff.vide,
    JSON.stringify(rapprochement.diff.jours.map(jour => [jour.j, jour.ajouts.length, jour.modifs.length]))
  );
  egal(rapprochement.diff.jours[0].memes, 2);
  egal(
    rapprochement.e.jours.lundi.map(creneau => creneau.description),
    ["à garder", "à garder"],
    "champs propres à Glacis gardés"
  );
});
bloc("rapprocher : créneau ajouté, retiré, modifié ; identifiants repris", () => {
  const avant = structuredClone(
    lecteur.rapprocher(
      analyser(
        classeur([
          ["Lundi", "8h30", "9h15", "Lecture", "Français", "livre", "", "", "", "", ""],
          ["Lundi", "9h15", "10h", "Maths", "Maths", "nombres", "", "", "", "", ""],
          ["Mardi", "8h30", "9h", "Dictée", "Français", "", "", "", "", "", ""],
        ])
      ),
      { jours: {} }
    ).e
  );
  const analyse = analyser(
    classeur([
      ["Lundi", "8h30", "9h30", "Lecture", "Français", "livre", "", "", "", "", ""], // plus long
      ["Lundi", "10h", "10h30", "Poésie", "Français", "", "", "", "", "", ""], // nouveau ; Maths retiré
      ["Jeudi", "8h30", "9h", "Anglais", "Anglais", "", "", "", "", "", ""], // nouveau jour ; mardi retiré du fichier
    ])
  );
  const { e, diff } = lecteur.rapprocher(analyse, avant);
  const lundi = diff.jours.find(jour => jour.j === "lundi"),
    mardi = diff.jours.find(jour => jour.j === "mardi"),
    jeudi = diff.jours.find(jour => jour.j === "jeudi");
  egal(
    lundi.modifs.map(modif => modif.champs),
    [["fin"]]
  );
  egal(
    lundi.ajouts.map(creneau => creneau.titre),
    ["Poésie"]
  );
  egal(
    lundi.retraits.map(creneau => creneau.titre),
    ["Maths"]
  );
  egal(
    mardi.retraits.map(creneau => creneau.titre),
    ["Dictée"]
  );
  egal(mardi.total, 0, "jour absent du fichier : aucun créneau lu");
  egal(jeudi.ajouts.length, 1);
  egal(e.jours.lundi[0].id, avant.jours.lundi[0].id, "même créneau : même identifiant");
  vrai(!diff.vide, "des différences");
  egal(
    e.jours.lundi.map(creneau => creneau.titre),
    ["Lecture", "Poésie"],
    "rangés par heure"
  );
  vrai(!e.jours.lundi.some(creneau => "_devine" in creneau), "_devine retiré");
});
bloc("rapprocher : une matière devinée est signalée, une matière de Glacis est gardée", () => {
  const avant = lecteur.rapprocher(
    analyser(classeur([["Lundi", "8h30", "9h", "Chorale", "Musique", "note", "", "", "", "", ""]])),
    { jours: {} }
  ).e;
  const { diff, e } = lecteur.rapprocher(
    analyser(classeur([["Lundi", "8h30", "9h", "Chorale", "", "", "", "", "", "", ""]])),
    avant
  );
  egal(e.jours.lundi[0].type, "musique", "le fichier ne dit rien : la matière de Glacis reste");
  egal(e.jours.lundi[0].icone, undefined, "l'icône de sa matière : elle se calcule");
  egal(diff.devines.length, 0, "créneau déjà connu : rien à confirmer");
  const neuf = lecteur.rapprocher(analyser(classeur([["Lundi", "8h30", "9h", "Dictée", "", "", "", "", "", "", ""]])), {
    jours: {},
  });
  egal(neuf.diff.devines.length, 1, "créneau nouveau, matière devinée : à confirmer");
});
bloc("colonne « Icône » : seul un pictogramme choisi à la main se lit, se garde et se dit changé", () => {
  const ligne = (titre, matiere, icone) => ["Lundi", "8h30", "9h", titre, matiere, icone, "", "", "", "", ""],
    lire = lignes => analyser(classeur(lignes)),
    lundi = (analyse, avant) => lecteur.rapprocher(analyse, avant);
  const icone = analyse => analyse.jours.lundi[0].icone;
  egal(icone(lire([ligne("Dictée", "Français", "ardoise")])), undefined, "celle que l'ancienne règle donnait");
  egal(icone(lire([ligne("Dictée", "Français", "livre")])), undefined, "celle de la matière");
  egal(icone(lire([ligne("Dictée", "Français", "coeur")])), "coeur", "une autre : choisie");
  egal(icone(lire([ligne("Dictée", "Français", "matiere-poesie")])), "matiere-poesie");
  /* Glacis garde une icône choisie que le fichier ne dit pas ; une ancienne icône devinée ne compte pas pour un changement */
  const avant = {
    jours: {
      lundi: [{ id: "c-dictee", titre: "Dictée", debut: "08:30", fin: "09:00", type: "francais", icone: "coeur" }],
    },
  };
  const garde = lundi(lire([ligne("Dictée", "Français", "")]), avant);
  egal([garde.e.jours.lundi[0].icone, garde.diff.vide], ["coeur", true]);
  const ancienne = structuredClone(avant);
  ancienne.jours.lundi[0].icone = "ardoise";
  egal(lundi(lire([ligne("Dictée", "Français", "")]), ancienne).diff.vide, true, "rien n'a changé");
  const choisie = lundi(lire([ligne("Dictée", "Français", "matiere-poesie")]), ancienne).diff;
  egal(choisie.jours[0].modifs[0].champs, ["icone"]);
});
bloc("rapprocher : une grille ne touche ni aux périodes ni aux types de Glacis", () => {
  const ancien = {
    jours: {},
    variantes: [{ nom: "Piscine", jour: "mardi", du: "2026-11-03", au: "2026-12-15", creneaux: [] }],
    types: { x: { nom: "X", icone: "etoile" } },
    remp: true,
  };
  const grille = {
    version: 2,
    source: "xlsx",
    format: "grille",
    jours: { lundi: [{ debut: "08:30", fin: "09:00", titre: "Rituels", type: "rituel", icone: "etoile", detail: "" }] },
    alertes: [],
  };
  const { e, diff } = lecteur.rapprocher(grille, ancien, { fichier: "grille.xlsx" });
  egal(e.variantes, ancien.variantes);
  egal(e.types, ancien.types);
  egal(e.remp, true, "réglage propre à Glacis gardé");
  egal(e.importe.fichier, "grille.xlsx");
  egal(e.importe.format, "grille");
  egal(diff.types, []);
});
bloc("rapprocher : périodes particulières ajoutées, changées, retirées ; types ajoutés", () => {
  /* une variante d'une activité, du jour `du` au jour `au` */
  const variante = (nom, jour, debut, fin, portee, titre) => ({
    nom,
    jour,
    du: debut,
    au: fin,
    portee,
    creneaux: [{ debut: "09:00", fin: "10:00", titre, type: "eps", icone: "ballon", detail: "" }],
  });
  const ancien = {
    jours: {},
    variantes: [
      variante("Piscine", "mardi", "2026-11-03", "2026-12-15", "creneaux", "Natation"),
      variante("Vieille", "lundi", "2026-09-01", "2026-09-01", "creneaux", "Rien"),
    ],
    types: {},
  };
  const analyse = {
    version: 2,
    source: "xlsx",
    jours: {},
    alertes: [],
    types: { "x-chant": { nom: "Chant", icone: "note" } },
    variantes: [
      variante("Piscine", "mardi", "2026-11-03", "2026-12-22", "creneaux", "Natation"), // dates changées
      variante("Sortie", "tous", "2026-12-10", "2026-12-10", "journee", "Cinéma"), // nouvelle
    ],
  };
  const { diff } = lecteur.rapprocher(analyse, ancien);
  egal(
    diff.variantes.ajouts.map(variante => variante.nom),
    ["Sortie"]
  );
  egal(
    diff.variantes.modifs.map(variante => variante.nom),
    ["Piscine"]
  );
  egal(
    diff.variantes.retraits.map(variante => variante.nom),
    ["Vieille"]
  );
  egal(
    diff.types.map(type => [type.k, type.nouveau === true]),
    [["x-chant", true]]
  );
  const sansType = lecteur.rapprocher(
    { ...analyse, types: {} },
    { ...ancien, types: { "x-vieux": { nom: "Vieux", icone: "etoile" } } }
  );
  egal(
    sansType.diff.types.map(type => [type.k, type.retire === true]),
    [["x-vieux", true]]
  );
});
bloc("types complets : ceux de base d'abord, couleur en minuscules", () => {
  const complets = lecteur.typesComplets({
    maths: { nom: "Calcul", icone: "nombres", couleur: "#ABCDEF" },
    "x-a": { nom: "A", icone: "etoile" },
  });
  egal(
    complets.maths,
    { nom: "Calcul", icone: "matiere-maths", couleur: "#abcdef" },
    "icône d'avant : celle d'aujourd'hui"
  );
  egal(complets["x-a"], { nom: "A", icone: "etoile" });
  egal(complets.pause.nom, "Pause");
  egal(Object.keys(lecteur.typesComplets(undefined)).length, 12);
});
bloc("différence vide : aucun jour, période ni type changé", () => {
  const vide = {
    jours: [{ ajouts: [], retraits: [], modifs: [] }],
    variantes: { ajouts: [], retraits: [], modifs: [] },
    types: [],
  };
  egal(diffVide(vide), true);
  egal(diffVide({ ...vide, types: [{}] }), false);
  egal(diffVide({ ...vide, jours: [{ ajouts: [], retraits: [1], modifs: [] }] }), false);
  egal(diffVide({ ...vide, variantes: { ajouts: [], retraits: [], modifs: [1] } }), false);
});
bloc("emploi du temps importé : réglages de Glacis gardés, dossier lié", () => {
  const analyse = { jours: { lundi: [] }, variantes: [{ nom: "V" }], types: { yoga: 1 }, alertes: [], format: "liste" };
  const ancien = {
    variantes: [{ nom: "Ancienne" }],
    types: { danse: 2 },
    remp: { x: 1 },
    alternance: "AB",
    exporte: 5,
    inconnu: "non gardé",
  };
  const liste = emploiDuTempsImporte(analyse, ancien, false, "edt.xlsx", { nom: "edt.xlsx" });
  egal(liste.variantes, [{ nom: "V" }]);
  egal([liste.remp, liste.alternance, liste.exporte], [{ x: 1 }, "AB", 5]);
  vrai(!("inconnu" in liste), "seuls les réglages connus sont gardés");
  egal(liste.fichier, { nom: "edt.xlsx" });
  const grille = emploiDuTempsImporte(analyse, ancien, true, "g.xlsx", null);
  egal(grille.variantes, ancien.variantes);
  egal(grille.types, ancien.types);
  egal(grille.fichier, undefined);
});

bloc("exporter puis relire : le même emploi du temps, niveaux et périodes compris", () => {
  Store.memoire.edt = {};
  const creneau = (titre, debut, fin, type, reste = {}) => ({ titre, debut, fin, type, ...reste });
  const emploiDuTemps = {
    jours: {
      lundi: [
        creneau("Dictée", "10:30", "11:30", "francais", { avec: "tous" }),
        creneau("Lecture", "08:30", "09:30", "francais", {
          detail: "Le son ou",
          variantesParNiveau: { CE1: { titre: "Grammaire", detail: "Le verbe" } },
        }),
        creneau("Mesures", "09:30", "10:15", "maths", { niveau: "CE1" }),
      ],
    },
    variantes: [
      {
        nom: "Piscine",
        du: "2026-11-30",
        au: "2026-12-18",
        jour: "tous",
        portee: "creneaux",
        creneaux: [creneau("Natation", "14:00", "15:00", "eps")],
      },
    ],
  };
  const { semaine, variantes, types } = EdtXlsx.lignesClasseur(emploiDuTemps, ["CP", "CE1"]);
  egal(
    semaine.map(ligne => [ligne.jour, ligne.debut, ligne.activite, ligne.avec, ligne["activite ce1"]]),
    [
      ["lundi", "08:30", "Lecture", "", "Grammaire"],
      ["lundi", "09:30", "Mesures", "", undefined],
      ["lundi", "10:30", "Dictée", "les deux", undefined],
    ],
    "dans l'ordre des heures"
  );
  egal([variantes[0].jour, variantes[0].portee], ["tous les jours", "créneaux concernés"]);
  egal([EdtXlsx.serie("1900-03-01"), EdtXlsx.serie("2026-11-05")], [61, 46331], "les dates d'Excel");
  egal(types.length, Object.keys(lecteur.typesComplets({})).length, "tous les types d'activités");

  /* les mêmes lignes, posées dans des feuilles, passent par le lecteur du fichier Excel */
  const feuille = (cles, entetes, lignes) => [entetes, ...lignes.map(ligne => cles.map(cle => ligne[cle] ?? ""))];
  const COMMUNES = [
    "debut",
    "fin",
    "activite",
    "type",
    "icone",
    "detail",
    "niveau",
    "avec",
    "activite ce1",
    "detail ce1",
  ];
  const relu = analyser({
    "Semaine type": feuille(["jour", ...COMMUNES], SEMAINE_ENTETE, semaine),
    Variantes: feuille(
      ["active", "variante", "du", "au", "jour", "portee", ...COMMUNES],
      ["Active", "Variante", "Du", "Au", "Jour", "Portée", ...SEMAINE_ENTETE.slice(1)],
      variantes
    ),
  });
  egal(messages(relu), [], "aucune alerte");
  const [lecture, mesures, dictee] = relu.jours.lundi;
  egal(
    [lecture.titre, lecture.detail, lecture.variantesParNiveau],
    ["Lecture", "Le son ou", { CE1: { titre: "Grammaire", detail: "Le verbe" } }]
  );
  egal([mesures.niveau, mesures.type, dictee.avec], ["CE1", "maths", "tous"]);
  const [piscine] = relu.variantes;
  egal([piscine.nom, piscine.du, piscine.au, piscine.jour], ["Piscine", "2026-11-30", "2026-12-18", "tous"]);
  egal([piscine.creneaux[0].titre, piscine.creneaux[0].type], ["Natation", "eps"]);
});
