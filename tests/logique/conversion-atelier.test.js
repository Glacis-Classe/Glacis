// couvre: coeur/noms-des-formats.js
/* Conversion des noms de l'Atelier (coeur/conversion-noms.js, formes de l'Atelier de coeur/noms-des-formats.js) : une
   fiche écrite avec les anciens noms courts, dans atelier/fiches.json ou dans le brouillon du navigateur, est relue avec
   les noms entiers ; la conversion est idempotente (une fiche convertie ne change plus) et ne perd rien. Les données
   anciennes s'écrivent ici en texte JSON, comme dans leur fichier : leurs noms courts ne sont pas ceux du code. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { NOMS_DES_FORMATS } from "../../src/coeur/noms-des-formats.js";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";

const ancienne = texte => JSON.parse(texte);

/* une fiche enregistrée par l'Atelier avant le renommage (relevée sur une fiche de la banque, raccourcie) */
const FICHE_ANCIENNE = `{"id": "fm1", "nom": "Les nombres", "format": "a5", "grille": true, "niv": "CP", "dom": "ma",
  "sous": "nombres", "note": "Corrigé : 12", "pages": [{"els": [
    {"id": "e1", "type": "texte", "x": 10, "y": 8, "w": 128, "h": 8, "t": "Prénom", "pt": 11}
  ]}], "modif": "2026-11-20T10:00:00.000Z"}`;

bloc("fiche de l'Atelier : niveau, domaine et date de modification relus avec les noms entiers", () => {
  const { valeur, change } = ConversionNoms.convertir("dossier:atelier", { fiches: [ancienne(FICHE_ANCIENNE)] });
  vrai(change, "quelque chose a changé");
  const fiche = valeur.fiches[0];
  egal([fiche.niveau, fiche.domaine, fiche.modifiee], ["CP", "ma", "2026-11-20T10:00:00.000Z"]);
  vrai(!("niv" in fiche) && !("dom" in fiche) && !("modif" in fiche), "plus d'anciens noms");
  egal(
    Object.keys(fiche),
    ["id", "nom", "format", "grille", "niveau", "domaine", "sous", "note", "pages", "modifiee"],
    "l'ordre des propriétés est gardé, rien n'est perdu"
  );
  egal(Object.keys(fiche.pages[0]), ["elements"], "page : « els » devenu « elements »");
  egal(
    fiche.pages[0].elements[0],
    { id: "e1", type: "texte", x: 10, y: 8, w: 128, h: 8, texte: "Prénom", taille: 11 },
    "élément : texte et taille"
  );
});
bloc("brouillon de l'Atelier : la fiche en cours (doc) est convertie de la même façon", () => {
  const brouillon = { doc: ancienne(FICHE_ANCIENNE), cur: 0, enr: "" };
  const { valeur } = ConversionNoms.convertir("navigateur:atelier-brouillon", brouillon);
  egal([valeur.doc.niveau, valeur.doc.domaine], ["CP", "ma"]);
  egal(
    [valeur.pageCourante, valeur.signatureEnregistree],
    [0, ""],
    "page affichée, empreinte du dernier enregistrement"
  );
  vrai(!("niv" in valeur.doc), "plus d'ancien nom dans la fiche en cours");
  egal(brouillon.doc.niv, "CP", "la donnée lue n'est pas modifiée (copie)");
});
bloc("Atelier : idempotente, une fiche déjà convertie ne change plus", () => {
  const une = ConversionNoms.convertir("dossier:atelier", { fiches: [ancienne(FICHE_ANCIENNE)] }).valeur;
  const deux = ConversionNoms.convertir("dossier:atelier", une);
  egal(deux.change, false, "rien à convertir");
  egal(deux.valeur, une);
});

/* ---------- Formes proposées de l'Atelier (sans date « applique ») : essayées ici sur une vraie fiche ----------
   Les éléments ci-dessous sont ceux d'une fiche de la banque, un de chaque type, tels que l'Atelier les écrivait avant
   le renommage (relevé du 4 décembre 2026), plus un texte mis en forme et une image. Les formes de l'Atelier de la
   vraie table sont appliquées comme si leur date était posée : rien ne se perd, aucun ancien nom ne reste, deux formes
   ne se gênent pas (le « c » d'une opération et celui du matériel). */
const ELEMENTS_ANCIENS = `[
  {"id": "e17", "type": "texte", "x": 10, "y": 9, "w": 128, "h": 8, "t": "Prénom : ......", "pt": 11, "lh": 1.25, "gras": false, "ital": false, "soul": false, "coul": "#596575", "num": 0},
  {"id": "e19", "type": "consigne", "x": 18, "y": 29, "w": 120, "h": 8, "t": "Écris les nombres qui manquent.", "pt": 13, "lh": 1.25, "gras": true, "ital": false, "soul": false, "coul": "#111111", "num": 1},
  {"id": "e20", "type": "icone", "x": 10, "y": 28.9, "w": 6, "h": 6, "i": "ecris", "coul": "#111111", "attache": "e19"},
  {"id": "e21", "type": "droite", "x": 10, "y": 37, "w": 128, "h": 16, "de": 0, "a": 20, "pas": 1, "etiq": 1, "vides": "4 9 13 17"},
  {"id": "e24", "type": "tabnombres", "x": 10, "y": 69, "w": 80, "h": 24, "de": 0, "lignes": 3, "vides": "6 11 15 18 23 27"},
  {"id": "e25", "type": "numeration", "x": 98, "y": 69, "w": 40, "h": 24, "cols": "du", "lignes": 2, "couleurs": true},
  {"id": "e28", "type": "balance", "x": 10, "y": 109, "w": 60, "h": 36, "g": "10 + 7", "d": "...", "etat": "equilibre"},
  {"id": "e32", "type": "seyes", "x": 10, "y": 161, "w": 128, "h": 32, "pas": 2, "style": "pointille", "vert": true, "lignes": [{"t": "17  17  17  17", "s": ""}, {"t": "", "s": ""}, {"t": "20  20  20  20", "s": ""}, {"t": "", "s": ""}]},
  {"id": "e219", "type": "quadrillage", "x": 9, "y": 188.5, "w": 190, "h": 40, "pas": 10, "style": "lignes", "axe": "aucun"},
  {"id": "e335", "type": "figure", "x": 10, "y": 161, "w": 128, "h": 28, "forme": "carre", "cotes": false},
  {"id": "e719", "type": "operation", "x": 10, "y": 37, "w": 40, "h": 28.4, "op": "+", "a": "158", "b": "26", "c": 8, "ret": true, "grille": true, "res": true, "nc": 5},
  {"id": "e1153", "type": "fraction", "x": 38, "y": 37, "w": 20, "h": 10, "modele": "bande", "n": 2, "k": 0, "a": 2, "vides": ""},
  {"id": "e1432", "type": "tableau", "x": 10, "y": 37, "w": 128, "h": 20, "lignes": 2, "cols": 5, "entete": false, "titres1": true, "col1": 2, "pt": 13, "aligne": "centre", "cases": [["Cahiers", "1", "2", "5", "10"], ["Prix (€)", "3", "", "", ""]]},
  {"id": "e1459", "type": "reponse", "x": 9, "y": 244.5, "w": 192, "h": 20, "forme": "lignes", "label": "", "n": 2, "esp": 10, "style": "pointille", "nbc": 3},
  {"id": "e1574", "type": "barres", "x": 14, "y": 73, "w": 120, "h": 17, "modele": "parties", "parts": "7 ; 5", "total": "?", "haut": "", "bas": "", "ecart": "?", "nbp": 4, "part": "?"},
  {"id": "e1919", "type": "materiel", "x": 10, "y": 37, "w": 45, "h": 18, "modele": "cadres", "c": 0, "d": 0, "u": 0, "n": 4, "s": 9},
  {"id": "e2012", "type": "monnaie", "x": 10, "y": 37, "w": 88, "h": 25.8, "valeurs": "2 € ; 2 € ; 1 €", "billets": 0.3},
  {"id": "e2065", "type": "horloge", "x": 10, "y": 37, "w": 36, "h": 47, "heure": "3:00", "aiguilles": true, "chiffres": true, "minutes": false, "numerique": "vide"},
  {"id": "e2533", "type": "graphique", "x": 10, "y": 45, "w": 128, "h": 58, "donnees": "pomme : 6 ; banane : 4 ; cerises : 8 ; poire : 3", "modele": "barres", "vides": "", "max": 0, "pas": 0, "titre": "Nos fruits préférés", "pt": 11},
  {"id": "e3946", "type": "dessin", "x": 20, "y": 45, "w": 22, "h": 22, "nom": "chat", "nb": false, "mot": "", "cadre": false, "pt": 14},
  {"id": "e3947", "type": "sons", "x": 15.2, "y": 69, "w": 31.5, "h": 9, "n": 3, "k": 0, "forme": "cases"},
  {"id": "e4010", "type": "relier", "x": 10, "y": 129, "w": 128, "h": 56, "g": "savon ; lion ; pont ; mouton", "d": "pont ; mouton ; savon ; lion", "gi": true, "di": false, "pt": 18, "pas": 14},
  {"id": "e4079", "type": "etiquettes", "x": 33, "y": 227.5, "w": 168, "h": 11.9, "mots": "mouche ; vu ; La ; une ; poule ; a ; .", "style": "decouper", "pt": 16},
  {"id": "e4595", "type": "frise", "x": 10, "y": 45, "w": 128, "h": 20.1, "modele": "segments", "cases": "glace (solide) ; eau (liquide) ; vapeur d'eau (gaz)", "vides": "", "bornes": "0 °C ; 100 °C", "de": 2000, "a": 2026, "pas": 1, "etiq": 5, "evenements": "", "pt": 12},
  {"id": "e5000", "type": "texte", "x": 10, "y": 60, "w": 80, "h": 8, "t": "Le chat", "pt": 14, "lh": 2, "al": "centre", "gras": false, "ital": false, "soul": false, "coul": "#111111", "num": 0, "police": "cursive", "m": [{"t": "Le ", "g": true}, {"t": "chat", "i": true, "s": true, "c": "#d23b3b", "f": "#fff3a3", "pt": 16, "p": "capitales"}]},
  {"id": "e5001", "type": "image", "x": 10, "y": 80, "w": 60, "h": 40, "src": "", "ratio": 1.5, "prop": true, "nb": true}
]`;
const FORMES_ATELIER = [
  "brouillonAtelier",
  "ficheAtelier",
  "pageAtelier",
  "elementAtelier",
  "ligneSeyes",
  "morceauTexte",
  "operationAtelier",
  "materielAtelier",
  "balanceAtelier",
  "relierAtelier",
  "droiteAtelier",
  "friseAtelier",
  "fractionAtelier",
  "sonsAtelier",
  "numeroAtelier",
  "tableauAtelier",
  "numerationAtelier",
  "resultatOperationAtelier",
];
const TABLE_ATELIER = Object.fromEntries(
  FORMES_ATELIER.map(nom => [
    nom,
    { ...NOMS_DES_FORMATS[nom], applique: NOMS_DES_FORMATS[nom].applique || "2026-12-04" },
  ])
);
/** Une fiche ancienne (anciens noms partout) qui porte les éléments relevés. */
const ficheAvecElements = () =>
  ancienne(`{"id": "fm2", "nom": "Essai", "format": "a5", "niv": "CP", "pages": [{"els": ${ELEMENTS_ANCIENS}}]}`);
/** Les éléments convertis d'une fiche, rangés par identifiant. */
const convertis = source => {
  const valeur =
    source === "dossier:atelier"
      ? ConversionNoms.convertir(source, { fiches: [ficheAvecElements()] }, TABLE_ATELIER).valeur.fiches[0]
      : ConversionNoms.convertir(source, { doc: ficheAvecElements(), cur: 0, enr: "" }, TABLE_ATELIER).valeur.doc;
  return Object.fromEntries(valeur.pages[0].elements.map(element => [element.id, element]));
};

bloc("formes proposées de l'Atelier : chaque forme de la liste est bien dans la table", () => {
  for (const nom of FORMES_ATELIER) vrai(!!NOMS_DES_FORMATS[nom], nom + " : forme absente de la table");
});
bloc("formes proposées de l'Atelier : une vraie fiche convertie ne perd rien, aucun ancien nom ne reste", () => {
  const anciens = JSON.parse(ELEMENTS_ANCIENS);
  for (const source of ["dossier:atelier", "navigateur:atelier-brouillon"]) {
    const nouveaux = convertis(source);
    for (const element of anciens) {
      const nouveau = nouveaux[element.id];
      egal(
        Object.keys(nouveau).length,
        Object.keys(element).length,
        `${source} ${element.type} : même nombre de réglages`
      );
      for (const [nom, forme] of Object.entries(TABLE_ATELIER))
        if (
          forme.sources[source]?.some(chemin => chemin.endsWith("elements[]")) &&
          (!forme.quand || forme.quand.type === element.type)
        )
          for (const ancien of Object.values(forme.autrefois))
            vrai(!(ancien in nouveau), `${source} ${element.type} : « ${ancien} » (forme ${nom}) reste`);
    }
  }
});
bloc("formes proposées de l'Atelier : les noms entiers attendus, type par type", () => {
  const e = convertis("dossier:atelier");
  // textes et icônes
  egal(e.e19, {
    id: "e19",
    type: "consigne",
    x: 18,
    y: 29,
    w: 120,
    h: 8,
    texte: "Écris les nombres qui manquent.",
    taille: 13,
    interligne: 1.25,
    gras: true,
    italique: false,
    souligne: false,
    couleur: "#111111",
    numero: 1,
  });
  egal([e.e20.i, e.e20.couleur, e.e20.attache], ["ecris", "#111111", "e19"], "icône : « i » garde son nom");
  // objets de mathématiques
  egal([e.e21.de, e.e21.jusqua, e.e21.pas], [0, 20, 1], "droite graduée");
  egal([e.e28.gauche, e.e28.droite, e.e28.etat], ["10 + 7", "...", "equilibre"], "balance");
  egal(e.e32.lignes[0], { texte: "17  17  17  17", style: "" }, "ligne d'un lignage Seyès");
  egal(
    [
      e.e719.operation,
      e.e719.premier,
      e.e719.second,
      e.e719.tailleCase,
      e.e719.colonnes,
      e.e719.ret,
      e.e719.avecResultat,
    ],
    ["+", "158", "26", 8, 5, true, true],
    "opération posée"
  );
  egal([e.e1153.n, e.e1153.partsColoriees, e.e1153.unites], [2, 0, 2], "fraction");
  egal([e.e1432.taille, e.e1432.aligne], [13, "centre"], "tableau : « aligne » (alignement des cases) garde son nom");
  egal([e.e1432.colonnes, e.e1432.largeurPremiereColonne], [5, 2], "tableau : colonnes et largeur de la 1re colonne");
  egal(e.e25.rangs, "du", "tableau de numération : les rangs affichés");
  egal([e.e1919.centaines, e.e1919.dizaines, e.e1919.unites, e.e1919.n, e.e1919.cote], [0, 0, 0, 4, 9], "matériel");
  // dessins, sons, relier, frise, image, texte mis en forme
  egal([e.e3946.enNoirEtBlanc, e.e3946.taille], [false, 14], "dessin");
  egal([e.e3947.n, e.e3947.caseColoriee], [3, 0], "cases sons");
  egal(
    [e.e4010.gauche, e.e4010.dessinsAGauche, e.e4010.dessinsADroite, e.e4010.taille],
    ["savon ; lion ; pont ; mouton", true, false, 18],
    "relier"
  );
  egal([e.e4595.de, e.e4595.jusqua, e.e4595.taille], [2000, 2026, 12], "frise");
  egal([e.e5001.enNoirEtBlanc, e.e5001.prop], [true, true], "image");
  egal(e.e5000.morceaux, [
    { texte: "Le ", gras: true },
    {
      texte: "chat",
      italique: true,
      souligne: true,
      couleur: "#d23b3b",
      surlignage: "#fff3a3",
      taille: 16,
      police: "capitales",
    },
  ]);
  egal([e.e5000.alignement, e.e5000.police, e.e5000.interligne], ["centre", "cursive", 2], "texte mis en forme");
});
bloc("formes proposées de l'Atelier : idempotentes sur la vraie fiche", () => {
  const une = ConversionNoms.convertir("dossier:atelier", { fiches: [ficheAvecElements()] }, TABLE_ATELIER).valeur;
  const deux = ConversionNoms.convertir("dossier:atelier", une, TABLE_ATELIER);
  egal(deux.change, false);
  egal(deux.valeur, une);
});
bloc(
  "formes proposées de l'Atelier : le brouillon garde la page affichée et l'empreinte du dernier enregistrement",
  () => {
    const { valeur } = ConversionNoms.convertir(
      "navigateur:atelier-brouillon",
      ancienne('{"doc": {"pages": []}, "cur": 2, "enr": "{}"}'),
      TABLE_ATELIER
    );
    egal([valeur.pageCourante, valeur.signatureEnregistree], [2, "{}"]);
  }
);
