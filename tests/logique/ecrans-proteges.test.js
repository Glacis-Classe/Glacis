// couvre: coeur/ecrans-proteges.js coeur/attente-du-code.js coeur/code-protection.js
/* « Verrouiller » ferme tous les écrans protégés : la règle, lue dans le programme. Un écran neuf qui demande le code sans
   s'inscrire, une fenêtre neuve dont on n'a pas dit si elle est protégée, un écran inscrit que le scénario
   (tests/verrou_ferme_tout.py) n'ouvre pas : chacun s'arrête ici, en quelques secondes. Puis ce que le verrou décide sans
   écran : les 30 minutes, l'attente après des codes faux, les fenêtres de dialogue demandées trop tard. */
import "./page-glacis.mjs";
import fs from "node:fs";
import path from "node:path";
import { transformSync } from "esbuild";
import { bloc, egal, vrai } from "./verifications.mjs";
import { AttenteCode } from "../../src/coeur/attente-du-code.js";
import { Code } from "../../src/coeur/code-protection.js";
import { Crochets } from "../../src/coeur/crochets.js";
import { DialogueProtege, garderLeTexte } from "../../src/coeur/dialogue-protege.js";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { EcransProteges } from "../../src/coeur/ecrans-proteges.js";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { Prefs } from "../../src/coeur/preferences.js";

const SOURCES = path.resolve(import.meta.dirname, "../../src");
const SCENARIO = path.resolve(import.meta.dirname, "../verrou_ferme_tout.py");
/** Les fenêtres que la classe ou un remplaçant ouvrent sans code. Une fenêtre neuve se range ici, ou dans l'inscription de
 *  son écran protégé (`fenetres`) : c'est le moment de se demander ce qu'un élève y lirait. */
const FENETRES_SANS_CODE = new Set([
  // les outils et les affichages de la classe
  ..."aspect balance chrono comparer conversion droite editionOutilPerso fractions horloge minuteur monnaie".split(" "),
  ..."multiplication numeration numR outils sons tabnombres thermometre tirage widgets".split(" "),
  // la vie de la classe, que tient aussi un remplaçant : l'appel, la cantine, les métiers, les rappels
  ..."appel cantine historiqueAppel mtHist mtPick mtSans rappels remplacementMetier".split(" "),
  // ce que l'enseignant prépare ou affiche ; ce qui y demande le code le demande au moment du geste
  ..."calendrier documents fiche plan".split(" "),
  // l'aide, et le remplaçant
  ..."priseEnMain remp visites".split(" "),
]);
/** Les dossiers dont tous les écrans sont ceux de la classe : leurs fenêtres de dialogue s'ouvrent sans code. */
const DOSSIERS_SANS_CODE = new Set(["atelier", "entete", "outils", "rituels", "tableaux"]);
/** Ailleurs, les modules qui ouvrent des fenêtres de dialogue sans code. Un module neuf se range ici, ou emploie
 *  DialogueProtege. */
const DIALOGUES_SANS_CODE = new Set(
  [
    // avant « Commencer », ou juste après ; aucun prénom n'y est écrit
    ..."coeur/sauvegardes-reprise demarrage/demarrage-dossier eleves/motifs-medicaux-retires".split(" "),
    ..."remplacant/edition-remplacant remplacant/mode-remplacant resultats/informations-lsu-retirees".split(" "),
    // la fenêtre du code, des messages, des sites, une version de Glacis à installer
    ..."coeur/code-protection coeur/dialogue-protege coeur/dialogues coeur/donnees-fermees coeur/en-ligne coeur/liens-barre coeur/liens-icones".split(
      " "
    ),
    "coeur/mises-a-jour",
    // la démonstration : que des élèves inventés
    "accompagnement/demonstration-ruban",
    // avant de choisir un dossier, parfois dès l'accueil : du travail attend celui d'avant, sans dire lequel
    "coeur/stockage-autre-classe",
    // la vie de la classe : l'appel (« Prévoir une absence » est protégée), la cantine, les métiers
    ..."eleves/appel eleves/cantine eleves/metiers eleves/metiers-edition eleves/metiers-historique".split(" "),
    // ranger des prénoms déjà affichés par l'écran d'où vient la fenêtre (fluence, minute des syllabes)
    "eleves/ordre-des-prenoms-reglage",
    // la journée et ce que l'enseignant prépare ; la note d'un remplaçant s'écrit sans code, celle de l'enseignant non
    ..."archives-cahier-journal cahier-journal-word ecrire-les-consignes editeur-plan-gestes gestes-du-deroule seances-liees"
      .split(" ")
      .map(nom => "journee/" + nom),
    ...(
      "apres-classe-preparation apres-classe-reports cartes edt-chrono edt-grille-matiere edt-horaires edt-impression " +
      "edt-periodes edt-semaine fiches-accueil fiches-editeur fiches-preparation modeles-ecriture palette-des-pictogrammes " +
      "plan-de-classe plan-de-classe-formulaire preparer ressources structure-ecole texte-rendu"
    )
      .split(" ")
      .map(nom => "preparer/" + nom),
  ].map(nom => nom + ".js")
);
/** Les ouvertures dont le nom de la fenêtre se calcule : un document, un outil de l'enseignant, un outil à manipuler, une
 *  fenêtre dont la fonction reçoit le nom. */
const NOMS_CALCULES = new Set(["documents/fenetre-document.js", "outils/outils-perso.js", "outils/manipuler.js"]);

/** Le programme, fichier par fichier, sans commentaires et sur une ligne (esbuild).
 *  @returns {{nom: string, texte: string}[]} */
const PROGRAMME = fs
  .readdirSync(SOURCES, { recursive: true, encoding: "utf8" })
  .filter(nom => nom.endsWith(".js"))
  .map(nom => {
    const code = fs.readFileSync(path.join(SOURCES, nom), "utf8");
    return {
      nom: nom.split(path.sep).join("/"),
      texte: transformSync(code, { charset: "utf8", minifyWhitespace: true }).code,
    };
  });
/** Tout ce qu'un motif trouve dans le programme, avec son fichier. @param {RegExp} motif */
const trouver = motif =>
  PROGRAMME.flatMap(({ nom, texte }) => [...texte.matchAll(motif)].map(trouve => ({ nom, trouve })));

/** Les écrans inscrits : la constante et le nom montré dans la fenêtre du code. */
const INSCRITS = trouver(/const ([A-Z][A-Z_]+)=declarerEcranProtege\("([^"]+)"/g).map(({ trouve }) => ({
  constante: trouve[1],
  nom: trouve[2],
}));

bloc("un écran qui demande le code est inscrit : le verrou saura le fermer", () => {
  const demandes = trouver(/\bCode\.exiger\(([^,)]*)/g),
    constantes = INSCRITS.map(({ constante }) => constante);
  vrai(demandes.length > 20 && INSCRITS.length > 14, `demandes ${demandes.length}, inscrits ${INSCRITS.length}`);
  egal(
    demandes.filter(({ trouve }) => !constantes.includes(trouve[1])).map(({ nom, trouve }) => `${nom} : ${trouve[0]}`),
    [],
    "Code.exiger reçoit une constante de declarerEcranProtege (coeur/ecrans-proteges.js)"
  );
  egal(new Set(INSCRITS.map(({ nom }) => nom)).size, INSCRITS.length, "un nom par écran");
  egal(
    trouver(/declarerEcranProtege\(/g).length,
    INSCRITS.length + 1,
    "chaque inscription est une constante, au nom écrit"
  );
});

bloc("rien ne contourne Code.exiger", () => {
  egal(
    trouver(/\bCode\.demander\(|\bexiger\b(?!\()/g).map(({ nom }) => nom),
    ["remplacant/mode-remplacant.js"],
    "seule la sortie du mode remplaçant demande le code sans ouvrir un écran"
  );
});

bloc("chaque fenêtre dit si elle est protégée", () => {
  const ouvertures = trouver(/\bPanneaux\.(?:ouvrir|basculer)\(([^,]*)/g),
    ecrites = ouvertures.filter(({ trouve }) => /^"[^"]*"$/.test(trouve[1])),
    protegees = trouver(/fenetres:(\["[^\]]*"\])/g).flatMap(({ trouve }) => JSON.parse(trouve[1]));
  vrai(ecrites.length > 35 && protegees.length >= 7, `fenêtres ${ecrites.length}, protégées ${protegees}`);
  const noms = ecrites.map(({ trouve }) => JSON.parse(trouve[1]));
  egal(
    noms.filter(nom => !FENETRES_SANS_CODE.has(nom) && !protegees.includes(nom)),
    [],
    "une fenêtre neuve : la ranger dans FENETRES_SANS_CODE, ou dans l'inscription d'un écran protégé"
  );
  egal(
    [...FENETRES_SANS_CODE, ...protegees].filter(nom => !noms.includes(nom)),
    [],
    "fenêtres rangées qui n'existent plus"
  );
  egal(
    protegees.filter(nom => FENETRES_SANS_CODE.has(nom)),
    [],
    "protégée ou non, pas les deux"
  );
  egal(
    ouvertures
      .filter(ouverture => !ecrites.includes(ouverture) && !NOMS_CALCULES.has(ouverture.nom))
      .map(({ nom }) => nom),
    [],
    "le nom d'une fenêtre s'écrit en toutes lettres"
  );
});

bloc("le scénario ouvre et verrouille chaque écran inscrit", () => {
  const scenario = fs.readFileSync(SCENARIO, "utf8");
  egal(
    INSCRITS.map(({ nom }) => nom).filter(nom => !scenario.includes(`    "${nom}": Ecran(`)),
    [],
    "écrans à ajouter dans ECRANS (tests/verrou_ferme_tout.py)"
  );
});

/** Glacis avec le code donné il y a tant de minutes ; rend l'heure du poste. @param {number} minutes */
function codeDonneIlYA(minutes) {
  Prefs.ecrire({ codeHash: "empreinte-fictive" });
  Code.ouvrir();
  Code.derniere = Date.now() - minutes * 60000;
}
bloc("le code donné n'est pas redemandé, sauf par la réinitialisation, qui le redemande à chaque fois", async () => {
  const vraie = Dialogue.code,
    ecran = { nom: "Écran", fenetres: [], refermer: null, saisies: "" };
  let demandes = 0;
  Dialogue.code = async () => {
    demandes++;
    return null; // fenêtre du code fermée
  };
  codeDonneIlYA(1);
  egal([await Code.exiger(ecran), demandes], [true, 0]);
  egal([await Code.exiger(ecran, { redemander: true }), demandes], [false, 1]);
  egal(
    trouver(/redemander: ?(?:true|!0)/g).map(({ nom }) => nom),
    ["demarrage/reinitialisation.js"]
  );
  Dialogue.code = vraie;
  Code.verrouiller(false);
  Prefs.ecrire({ codeHash: undefined });
});
bloc("30 minutes sans un geste : le code ne vaut plus, et l'horloge remise en arrière n'y change rien", async () => {
  codeDonneIlYA(29);
  vrai(Code.actif() && Code.permet(), "à 29 minutes, le code vaut encore");
  codeDonneIlYA(31);
  vrai(!Code.actif() && !Code.permet(), "à 31 minutes, il ne vaut plus");
  await Code._fermeture;
  codeDonneIlYA(-31);
  vrai(!Code.actif(), "l'ordinateur a reculé d'une demi-heure : le code est redemandé");
  await Code._fermeture;
  Prefs.ecrire({ codeHash: undefined });
  vrai(Code.permet() && !Code.actif(), "sans code choisi, rien n'est protégé");
  ModeRemplacant.noter(true);
  vrai(!Code.permet(), "un remplaçant n'ouvre rien de protégé, code ou non");
  ModeRemplacant.noter(false);
});

bloc("codes faux : l'attente vient au troisième de suite, même après un rechargement ; le bon code efface tout", () => {
  AttenteCode.effacer();
  egal([AttenteCode.compterUnCodeFaux(), AttenteCode.restante()], [0, 0], "une erreur : aucune attente");
  egal(AttenteCode.compterUnCodeFaux(), 0, "deux non plus");
  egal(JSON.parse(localStorage.getItem(AttenteCode.cle)).faux, 2, "le compte est gardé sur ce poste");
  egal([AttenteCode.compterUnCodeFaux(), AttenteCode.restante()], [30, 30], "au troisième, 30 secondes");
  egal(
    [1, 2, 3].map(() => AttenteCode.compterUnCodeFaux()),
    [0, 0, 60],
    "puis une minute"
  );
  AttenteCode.effacer();
  egal([AttenteCode.restante(), localStorage.getItem(AttenteCode.cle)], [0, null]);
  AttenteCode.compterUnCodeFaux();
  AttenteCode.effacer();
  egal(
    [1, 2].map(() => AttenteCode.compterUnCodeFaux()),
    [0, 0],
    "le bon code remet le compte à zéro"
  );
  AttenteCode.effacer();
});

bloc("codes faux : un navigateur qui refuse d'écrire compte quand même, le temps de la page", () => {
  const garder = localStorage.setItem;
  Object.defineProperty(localStorage, "setItem", {
    configurable: true,
    enumerable: false,
    value: () => {
      throw new Error("refusé");
    },
  });
  egal(
    [1, 2, 3].map(() => AttenteCode.compterUnCodeFaux()),
    [0, 0, 30]
  );
  delete localStorage.setItem;
  egal(localStorage.setItem, garder);
  AttenteCode.effacer();
  egal(AttenteCode.restante(), 0);
});

bloc("codes faux : une horloge remise à l'heure en arrière n'allonge pas l'attente au-delà de 15 minutes", () => {
  AttenteCode.ecrire({ faux: 0, series: 2, jusqua: Date.now() + 5 * 3600 * 1000 });
  egal(AttenteCode.restante(), 15 * 60);
  vrai(AttenteCode.lire().jusqua <= Date.now() + 15 * 60 * 1000, "elle repart de maintenant");
  egal(AttenteCode.lire().series, 2, "le compte, lui, reste");
  AttenteCode.effacer();
});

bloc(
  "la question d'un écran protégé ne s'ouvre pas si Glacis s'est verrouillé entre-temps, et Glacis le dit",
  async () => {
    const posees = [],
      vraie = Dialogue.ouvrir;
    Dialogue.ouvrir = async contenu => {
      posees.push(contenu);
      return "oui";
    };
    codeDonneIlYA(1);
    egal(await DialogueProtege.ouvrir("code donné", () => {}), "oui");
    Code.verrouiller(false);
    const dits = [],
      ecouter = message => dits.push(String(message));
    Crochets.sur("message", ecouter);
    egal(
      [
        await DialogueProtege.ouvrir("lecture finie trop tard", () => {}),
        await DialogueProtege.confirmer("Effacer ?"),
        await DialogueProtege.saisir({ titre: "Note" }),
      ],
      [null, false, null],
      "la même réponse qu'une fenêtre fermée sans répondre"
    );
    egal(dits.length, 3);
    vrai(!/lecture|Effacer|Note/.test(dits.join()), "le message ne dit pas de quoi il s'agissait");
    Code.ouvrir();
    egal(posees, ["code donné"], "la question ne revient pas plus tard, hors de propos");
    Dialogue.ouvrir = vraie;
    Prefs.ecrire({ codeHash: undefined });
  }
);

bloc("un texte validé avant une question que le verrou a arrêtée est gardé ; pas celui d'une question refusée", () => {
  const gardes = [];
  Crochets.sur("verrou:texte", ({ champ, texte }) => gardes.push([champ, texte]));
  garderLeTexte("Liste", "sans code choisi");
  codeDonneIlYA(1);
  garderLeTexte("Liste", "code donné : l'enseignant a lui-même renoncé");
  Code.verrouiller(false);
  garderLeTexte("Liste", "");
  garderLeTexte("Liste", "Adam\nLina");
  egal(gardes, [["Liste", "Adam\nLina"]]);
  Prefs.ecrire({ codeHash: undefined });
});

bloc("chaque module qui ouvre une fenêtre de dialogue dit si elle est protégée", () => {
  // Dialogue employé autrement que pour savoir si une fenêtre est ouverte (Dialogue.fermer), l'import mis à part
  const modules = trouver(/(?<!\w)Dialogue\b(?!\.fermer|\s*[,}])/g).map(({ nom }) => nom),
    ouverts = [...new Set(modules)].filter(nom => !DOSSIERS_SANS_CODE.has(nom.split("/")[0]));
  egal(
    ouverts.filter(nom => !DIALOGUES_SANS_CODE.has(nom)),
    [],
    "une fenêtre neuve : DialogueProtege si elle vient d'un écran protégé, sinon ranger son module dans DIALOGUES_SANS_CODE"
  );
  egal(
    [...DIALOGUES_SANS_CODE].filter(nom => !ouverts.includes(nom)),
    [],
    "modules rangés qui n'ouvrent plus de fenêtre"
  );
  const protegees = trouver(/\bDialogueProtege\.(?:ouvrir|confirmer|saisir)\(/g).length;
  vrai(protegees > 30, `fenêtres protégées : ${protegees}`);
});

bloc("le champ où l'on écrit s'enregistre aussi dans une fenêtre déjà verrouillée, mais sans le code", () => {
  const { activeElement } = document,
    quittes = [],
    champ = { matches: () => true, closest: () => null, blur: () => quittes.push(Code.permet()) };
  document.activeElement = champ;
  codeDonneIlYA(1);
  Code.fermerLesEcrans();
  egal(quittes, [true], "écrit code donné : le code vaut encore pour ce champ");
  Code.fermerLesEcrans();
  egal(quittes, [true, false], "verrouillée : un écran ouvert à tous l'enregistre, un écran protégé le refuse");
  document.activeElement = activeElement;
  Prefs.ecrire({ codeHash: undefined });
});

bloc("un écran qui échoue n'empêche pas de fermer les suivants", () => {
  const fermes = [],
    vraieListe = EcransProteges.liste;
  EcransProteges.liste = [
    { nom: "Premier", fenetres: [], saisies: "", refermer: () => fermes.push("premier") },
    {
      nom: "En panne",
      fenetres: [],
      saisies: "",
      refermer: () => {
        throw new Error("panne voulue par le test");
      },
    },
    { nom: "Dernier", fenetres: [], saisies: "", refermer: () => fermes.push("dernier") },
  ];
  EcransProteges.refermerTout();
  EcransProteges.liste = vraieListe;
  egal(fermes, ["premier", "dernier"]);
});
