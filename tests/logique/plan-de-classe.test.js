// couvre: preparer/plan-de-classe.js preparer/plan-de-classe-formulaire.js preparer/plan-de-classe-placement.js preparer/plan-de-classe-sorties.js preparer/plan-de-classe-gestes.js
/* Préparer › Plan de classe : la logique sans écran. Données du plan (nouveau, modifier, plan importé d'un fichier),
   modèles de disposition, géométrie des places et des voisins, règles de placement et leur coût, placement
   automatique (tirage rendu fixe), phrases des règles, dessin du plan en SVG, étiquettes et impression, annonces.
   Prénoms fictifs. Les gestes à la souris et le formulaire à l'écran restent vérifiés dans le navigateur
   (plan_de_classe). */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { Crochets } from "../../src/coeur/crochets.js";
import { A4 } from "../../src/documents/fiche-a4.js";
import { PL_MEUBLES, PL_REGLES, PL_ZONES } from "../../src/preparer/plan-de-classe-donnees.js";
import { Plan } from "../../src/preparer/plan-de-classe.js";
import "../../src/preparer/plan-de-classe-formulaire.js";
import "../../src/preparer/plan-de-classe-gestes.js";
import "../../src/preparer/plan-de-classe-placement.js";
import "../../src/preparer/plan-de-classe-sorties.js";

/* Un message d'avertissement retire son élément après 4,5 à 12 secondes (coeur/messages.js) : ces minuteries ne doivent pas
   retenir le processus de test, qui a 10 secondes pour finir. */
const minuterieAvant = globalThis.setTimeout;
globalThis.setTimeout = (rappel, delai, ...arguments_) => minuterieAvant(rappel, delai, ...arguments_).unref();

const CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle", "Hugo"];

/** Repart d'une classe de ces prénoms et d'un fichier de plans vide, et note les messages annoncés par toast.
 *  @param {string[]} [prenoms] @returns {string[]} la liste où s'ajoutent les messages */
function nouvelleClasse(prenoms = CLASSE) {
  Store.memoire.eleves = { liste: [...prenoms] };
  Store.memoire.plans = { plans: [], courant: null, voisins: {} };
  Plan.mode = "eleves";
  Plan.meubleChoisi = null;
  Plan.zone = null;
  messages.length = 0;
  return messages;
}
const messages = [];
Crochets.sur("message", (texte, type) => messages.push({ texte: String(texte), type }));

/** Un plan écrit à la main : une table double, deux tables simples, le tableau en haut et une fenêtre à gauche. */
function petitPlan(extra = {}) {
  return {
    id: "p1",
    nom: "Test",
    salle: { largeur: 600, profondeur: 500 },
    meubles: [
      { id: "tab", type: "tableau", x: 300, y: 10, rotation: 0, places: [] },
      { id: "fen", type: "fenetre", x: 5, y: 250, rotation: 90, places: [] },
      { id: "dbl", type: "double", x: 200, y: 150, rotation: 0, places: [null, null] },
      { id: "sa", type: "simple", x: 450, y: 150, rotation: 0, places: [null] },
      { id: "sb", type: "simple", x: 200, y: 400, rotation: 0, places: [null] },
    ],
    regles: [],
    gauchers: [],
    police: "script",
    ...extra,
  };
}

/** Un tirage au hasard qui se répète : une suite fixe pour Math.random et A4.hasard, le temps d'une vérification.
 *  @param {() => void} action */
function avecTirageFixe(action) {
  const aleatoireAvant = Math.random,
    hasardAvant = A4.hasard;
  let graine = 12345;
  Math.random = () => {
    graine = (graine * 1664525 + 1013904223) % 4294967296;
    return graine / 4294967296;
  };
  A4.hasard = nombre => Math.floor(Math.random() * nombre);
  try {
    action();
  } finally {
    Math.random = aleatoireAvant;
    A4.hasard = hasardAvant;
  }
}

/** Ce qu'un prénom a pour voisin sur le plan : les prénoms placés à la même table. */
const prenomsPlaces = plan =>
  Plan.places(plan)
    .map(place => place.nom)
    .filter(Boolean);

bloc("plans : premier plan, nouveau plan, plan courant, modification sans dessin", () => {
  nouvelleClasse();
  egal(Plan.courant(), null, "aucun plan au départ");
  const plan = Plan.nouveau("Rentrée");
  egal([plan.nom, plan.salle, plan.police], ["Rentrée", { largeur: 900, profondeur: 700 }, "script"]);
  egal(Plan.courant().id, plan.id, "le nouveau plan devient le plan courant");
  egal(Plan.nouveau("").nom, "Plan 2", "sans nom : « Plan » et son numéro");
  vrai(Plan.id().length > 0 && Plan.id() !== Plan.id(), "les identifiants se renouvellent");
  Plan.modifier(brouillon => {
    brouillon.nom = "Autre nom";
  });
  egal(Plan.courant().nom, "Autre nom", "la modification est rangée dans le plan courant");
  vrai(Plan.courant().maj, "la date de modification est posée");
  const avant = Plan.courant().maj;
  Plan.modifier(brouillon => {
    brouillon.nom = "Troisième";
  }, false);
  egal(Plan.courant().nom, "Troisième");
  vrai(Plan.courant().maj >= avant);
  nouvelleClasse();
  Plan.modifier(() => {
    throw new Error("sans plan, l'action ne doit pas être appelée");
  });
});
bloc("plans : un prénom glissé se pose s'il est encore là d'où il part, ou encore dans la classe", () => {
  nouvelleClasse();
  Store.memoire.plans = { plans: [petitPlan()], courant: "p1", voisins: {} };
  Plan.modifier(({ meubles }) => (meubles.find(({ id }) => id === "sa").places[0] = "Zoé"), false);
  const simple = { meuble: "sa", i: 0 };
  vrai(Plan.peutPrendrePlace("Alice", null), "de la liste : une élève de la classe");
  vrai(!Plan.peutPrendrePlace("Zoé", null), "de la liste : elle n'est plus dans Glacis");
  vrai(Plan.peutPrendrePlace("Zoé", simple), "un plan reçu a ses prénoms : ils changent de place");
  vrai(!Plan.peutPrendrePlace("Alice", simple), "Alice n'est plus à cette place");
  vrai(!Plan.peutPrendrePlace("Alice", { meuble: "retiré", i: 0 }));
});
bloc("plans : une partie ajoute des membres, jamais ne remplace", () => {
  let erreur = "";
  try {
    Plan.declarerPartie({ places: () => [] });
  } catch (e) {
    erreur = e.message;
  }
  vrai(erreur.includes("Plan.places existe déjà"), erreur);
});
bloc("modèles de disposition : tous les élèves ont une place, le décor est posé, tout tient dans la salle", () => {
  const salle = { largeur: 900, profondeur: 700 };
  for (const modele of ["doubles", "simples", "ilots", "u", "evaluation", "ateliers"]) {
    const plan = { meubles: Plan.modele(modele, salle, 22) };
    const types = plan.meubles.map(meuble => meuble.type);
    for (const decor of ["tableau", "bureau", "porte", "fenetre"]) vrai(types.includes(decor), `${modele} : ${decor}`);
    vrai(Plan.places(plan).length >= 22, `${modele} : au moins 22 places (${Plan.places(plan).length})`);
    egal(new Set(plan.meubles.map(meuble => meuble.id)).size, plan.meubles.length, `${modele} : identifiants uniques`);
    for (const meuble of plan.meubles) {
      egal(meuble.places.length, PL_MEUBLES[meuble.type].places.length, `${modele} : ${meuble.type} sans prénom`);
      vrai(meuble.places.every(place => place === null));
      vrai(meuble.x >= 0 && meuble.x <= salle.largeur && meuble.y >= 0 && meuble.y <= salle.profondeur, modele);
    }
  }
  // « évaluation » : de 22 à 24 élèves, chaque table tient dans la salle, avec toute sa taille
  for (const effectif of [22, 23, 24]) {
    for (const meuble of Plan.modele("evaluation", salle, effectif).filter(table => table.type === "simple")) {
      vrai(
        meuble.x - 35 >= 0 && meuble.x + 35 <= salle.largeur,
        `${effectif} élèves : table dans la largeur (${meuble.x})`
      );
      vrai(
        meuble.y - 25 >= 0 && meuble.y + 25 <= salle.profondeur,
        `${effectif} élèves : table dans la profondeur (${meuble.y})`
      );
    }
  }
  const doubles = Plan.modele("doubles", salle, 21).filter(meuble => meuble.type === "double");
  egal(doubles.length, 11, "21 élèves : 11 tables doubles");
  const ateliers = Plan.modele("ateliers", salle, 22)
    .map(meuble => meuble.label)
    .filter(Boolean);
  egal(ateliers, ["Coin regroupement", "Bibliothèque"], "les ateliers ont leur coin et leur rangement nommés");
  egal(Plan.modele("inconnu", salle, 22).length, 4, "un modèle inconnu ne pose que le décor");
});
bloc("modèles de disposition : moins de colonnes que de tables, les tables passent à la rangée suivante", () => {
  const meubles = Plan.modele("simples", { largeur: 300, profondeur: 900 }, 6).filter(
    meuble => meuble.type === "simple"
  );
  egal(meubles.length, 6);
  vrai(new Set(meubles.map(meuble => meuble.y)).size > 1, "plusieurs rangées");
});
bloc("places : position tournée avec la table, voisins, places libres, élèves sans place", () => {
  nouvelleClasse();
  const plan = petitPlan();
  plan.meubles[2].rotation = 90;
  plan.meubles[2].places = ["Alice", null];
  const places = Plan.places(plan);
  egal(places.length, 4, "deux places de la table double, une par table simple");
  egal([Math.round(places[0].x), Math.round(places[0].y), places[0].nom], [200, 118, "Alice"]);
  egal([Math.round(places[1].x), Math.round(places[1].y), places[1].nom], [200, 182, null]);
  vrai(Plan.voisins(places[0], places[1]), "deux places d'une même table");
  vrai(!Plan.voisins(places[0], places[2]), "tables éloignées");
  vrai(Plan.voisins({ meuble: "a", x: 0, y: 0 }, { meuble: "b", x: 50, y: 50 }), "moins de 80 cm l'un de l'autre");
  vrai(!Plan.voisins({ meuble: "a", x: 0, y: 0 }, { meuble: "b", x: 80, y: 0 }), "80 cm : plus voisins");
  egal(Plan.placesLibres(plan), 3);
  egal(
    Plan.nonPlaces(plan),
    CLASSE.filter(prenom => prenom !== "Alice")
  );
  egal(Plan.compteDesPlacesHtml(plan), "1 élève placé · 3 places libres", "le compte, au singulier comme au pluriel");
  egal(Plan.compteDesPlacesHtml(null), "");
});
bloc("plan importé : tout est recopié champ par champ, borné, nettoyé", () => {
  // un plan brut plein de pièges : tout doit en sortir borné, nettoyé et complet
  const brut = {
    nom: "x".repeat(100),
    salle: { largeur: "50", profondeur: 99999 },
    meubles: [
      { id: "a", type: "double", x: -9999, y: "300", rotation: 4000, places: ["Alice", "y".repeat(100), "trop"] },
      { id: "s", type: "simple", x: 1, y: 1, places: [12] },
      { id: "b", type: "inconnu", x: 0, y: 0 },
      { id: "c", type: "tableau", x: 5, y: 5, label: "Tableau vert", places: ["intrus"] },
      "pas un meuble",
    ],
    regles: [
      { type: "separer", eleve: "Alice", autreEleve: "Bruno", force: "obligatoire" },
      { type: "separer", eleve: "Alice" },
      { type: "zone", eleve: "Chloé", zone: "devant" },
      { type: "zone", eleve: "Chloé", zone: "plafond" },
      { type: "fixe", eleve: "Alice", meuble: "a", rang: 1 },
      { type: "fixe", eleve: "Bruno", meuble: "absent", rang: 1 },
      { type: "seul", eleve: "Farid", force: "autre" },
      { type: "magie", eleve: "Farid" },
      { type: "seul", eleve: "" },
    ],
    gauchers: ["Hugo", "", 7, "z".repeat(100)],
    police: "gothique",
  };
  const plan = Plan.planImporte(brut);
  egal(plan.nom.length, 60, "nom borné à 60 lettres");
  egal(plan.salle, { largeur: 200, profondeur: 5000 }, "salle bornée entre 200 et 5000");
  egal(plan.meubles.length, 3, "type inconnu et élément qui n'est pas un meuble écartés");
  const [double, simple, tableau] = plan.meubles;
  vrai(double.id !== "a" && tableau.id !== "c", "identifiants refaits");
  egal([double.x, double.y, double.rotation], [-500, 300, 720], "position et rotation bornées");
  egal(double.places, ["Alice", "y".repeat(60)], "autant de places que la table, noms bornés, trop de noms écartés");
  egal(simple.places, [null], "un nombre n'est pas un prénom");
  egal([tableau.places, tableau.label], [[], "Tableau vert"]);
  egal(
    plan.regles.map(regle => [regle.type, regle.force]),
    [
      ["separer", "obligatoire"],
      ["zone", "souhaitee"],
      ["fixe", "souhaitee"],
      ["seul", "souhaitee"],
    ],
    "règles incomplètes, inconnues ou sans prénom écartées"
  );
  egal(plan.regles[2].meuble, double.id, "la règle « fixe » suit le nouvel identifiant du meuble");
  egal(plan.regles[2].rang, 1);
  egal(plan.gauchers, ["Hugo", "z".repeat(60)]);
  egal(plan.police, "script");
  egal(Plan.planImporte({ meubles: [], police: "cursive" }).nom, "Plan importé");
  egal(Plan.planImporte({ meubles: [], police: "cursive" }).police, "cursive");
  for (const mauvais of [null, "texte", [], {}, { meubles: "non" }]) {
    let erreur = "";
    try {
      Plan.planImporte(mauvais);
    } catch (e) {
      erreur = e.message;
    }
    egal(erreur, "ce n'est pas un plan de classe", JSON.stringify(mauvais));
  }
});
bloc("fichier de plan : texte lu, plan sans élèves refusé", () => {
  const fichier = JSON.stringify({ maClassePlan: 1, plan: petitPlan() });
  const plan = Plan.planDuFichier(fichier);
  egal([plan.nom, plan.meubles.length], ["Test", 5]);
  for (const mauvais of ["pas du JSON", "{}", JSON.stringify({ maClassePlan: 1 })]) {
    let erreur = false;
    try {
      Plan.planDuFichier(mauvais);
    } catch {
      erreur = true;
    }
    vrai(erreur, mauvais);
  }
});
bloc("rangs des zones : devant près du tableau, fond à l'opposé, zones sans meuble ignorées", () => {
  const plan = petitPlan(),
    places = Plan.places(plan);
  const rangs = Plan.zoneRang(plan, places);
  egal(rangs.devant.get(places[1]), 0, "la place la plus proche du tableau est devant");
  egal(rangs.devant.get(places[3]), 1, "la plus éloignée est au fond du classement");
  egal(rangs.fond.get(places[1]), 1);
  egal(rangs.fond.get(places[3]), 0);
  vrai(rangs.fenetre instanceof Map, "une fenêtre : zone classée");
  egal([rangs.porte, rangs.bureau], [null, null], "ni porte ni bureau dans la salle : zones absentes");
  const sansTableau = Plan.zoneRang({ meubles: [] }, [
    { x: 0, y: 0 },
    { x: 0, y: 10 },
  ]);
  egal([...sansTableau.devant.values()], [0, 1], "sans tableau : le haut du plan est le devant");
});
bloc("règles : respectée, non respectée, ou rien à juger", () => {
  const plan = petitPlan(),
    places = Plan.places(plan),
    rangs = Plan.zoneRang(plan, places);
  /** Juge une règle pour un placement : la liste donne l'élève de chaque place, dans l'ordre des places. */
  const juger = (regle, affectations) => {
    const emplacements = new Map();
    affectations.forEach((eleve, rang) => eleve && emplacements.set(eleve, places[rang]));
    return Plan.regleRespectee(regle, emplacements, places, affectations, rangs);
  };
  // places : 0 et 1 à la table double, 2 et 3 aux tables simples (éloignées)
  const sansVoisin = ["Alice", null, "Bruno", null];
  egal(juger({ type: "separer", eleve: "Alice", autreEleve: "Bruno" }, sansVoisin), true);
  egal(juger({ type: "separer", eleve: "Alice", autreEleve: "Bruno" }, ["Alice", "Bruno", null, null]), false);
  egal(juger({ type: "separer", eleve: "Alice", autreEleve: "Zoé" }, sansVoisin), undefined, "second élève absent");
  egal(juger({ type: "ensemble", eleve: "Alice", autreEleve: "Bruno" }, ["Alice", "Bruno", null, null]), true);
  egal(juger({ type: "ensemble", eleve: "Alice", autreEleve: "Bruno" }, sansVoisin), false);
  egal(juger({ type: "ensemble", eleve: "Alice", autreEleve: "Zoé" }, sansVoisin), undefined);
  egal(juger({ type: "seul", eleve: "Alice" }, sansVoisin), true);
  egal(juger({ type: "seul", eleve: "Alice" }, ["Alice", "Bruno", null, null]), false);
  egal(juger({ type: "zone", eleve: "Alice", zone: "devant" }, [null, "Alice", null, "Bruno"]), true);
  egal(juger({ type: "zone", eleve: "Bruno", zone: "devant" }, [null, "Alice", null, "Bruno"]), false);
  egal(juger({ type: "zone", eleve: "Alice", zone: "porte" }, sansVoisin), undefined, "pas de porte dans la salle");
  egal(juger({ type: "fixe", eleve: "Alice", meuble: "dbl", rang: 0 }, sansVoisin), true);
  egal(juger({ type: "fixe", eleve: "Alice", meuble: "dbl", rang: 1 }, sansVoisin), false);
  egal(juger({ type: "inconnu", eleve: "Alice" }, sansVoisin), undefined);
  egal(juger({ type: "seul", eleve: "Hugo" }, sansVoisin), undefined, "élève absent du plan");
});
bloc("coût d'un placement : règles obligatoires, souhaits, voisins déjà vus, gauchers", () => {
  const plan = petitPlan({
      regles: [
        { type: "separer", eleve: "Alice", autreEleve: "Bruno", force: "obligatoire" },
        { type: "seul", eleve: "Chloé", force: "souhaitee" },
      ],
    }),
    places = Plan.places(plan),
    rangs = Plan.zoneRang(plan, places);
  const affectations = ["Alice", "Bruno", "Chloé", null];
  const mauvais = Plan.cout(plan, places, affectations, rangs, {});
  egal(mauvais.total, 1000, "Alice et Bruno voisins : 1000 ; Chloé est seule à sa table : rien");
  egal(
    mauvais.viol.map(regle => regle.type),
    ["separer"]
  );
  const bon = Plan.cout(plan, places, ["Alice", null, "Bruno", "Chloé"], rangs, {});
  egal([bon.total, bon.viol], [0, []]);
  const souhait = Plan.cout(plan, places, ["Chloé", "Alice", null, null], rangs, {});
  egal(souhait.total, 25, "souhait non respecté : 25");
  egal(
    Plan.coutDesVoisins(plan, places, ["Alice", "Bruno", null, null], { "Alice|Bruno": 2 }),
    12,
    "voisins déjà vus 2 fois : 6 par fois"
  );
  const gaucher = petitPlan({ gauchers: ["Bruno"] });
  egal(Plan.coutDesVoisins(gaucher, places, ["Alice", "Bruno", null, null], {}), 8, "gaucher à droite d'un droitier");
  egal(Plan.coutDesVoisins(gaucher, places, ["Bruno", "Alice", null, null], {}), 0, "gaucher à gauche : rien");
  egal(Plan.coutDesVoisins(gaucher, places, ["Bruno", null, "Alice", null], {}), 0, "pas de voisin");
});
bloc("mémoire des voisins et places fixes", () => {
  nouvelleClasse();
  const plan = Plan.nouveau("Mémoire");
  Plan.modifier(brouillon => {
    brouillon.meubles = petitPlan().meubles;
    brouillon.meubles[2].places = ["Alice", "Bruno"];
    brouillon.regles = [
      { type: "fixe", eleve: "Alice", meuble: "dbl", rang: 0 },
      { type: "fixe", eleve: "Chloé", meuble: "disparu", rang: 0 },
      { type: "seul", eleve: "David" },
    ];
  });
  const courant = Plan.courant(),
    places = Plan.places(courant);
  const donnees = Plan.memoireDesVoisins(places);
  egal(donnees.voisins, { "Alice|Bruno": 1 }, "le plan actuel compte comme « déjà vu »");
  egal(Store.get("plans").voisins, {}, "la copie seule est modifiée");
  egal(
    [...Plan.placesFixes(courant, places)],
    [
      ["Alice", 0],
      ["Chloé", -1],
    ],
    "-1 : la place n'existe plus"
  );
  vrai(plan.id);
});
bloc("placement automatique : chacun une place, règles tenues, place fixe gardée", () => {
  const regles = [
    { type: "separer", eleve: "Alice", autreEleve: "Bruno", force: "obligatoire" },
    { type: "fixe", eleve: "David", meuble: "sa", rang: 0 },
    { type: "zone", eleve: "Emma", zone: "devant", force: "obligatoire" },
  ];
  nouvelleClasse(["Alice", "Bruno", "David", "Emma"]);
  Store.memoire.plans = { plans: [petitPlan({ regles })], courant: "p1", voisins: {} };
  avecTirageFixe(() => Plan.auto());
  const sieges = Plan.places(Plan.courant()),
    siegeDe = prenom => sieges.find(place => place.nom === prenom);
  egal(prenomsPlaces(Plan.courant()).sort(), ["Alice", "Bruno", "David", "Emma"], "chacun une place, une seule");
  egal(siegeDe("David").meuble.id, "sa", "David garde sa place");
  vrai(!Plan.voisins(siegeDe("Alice"), siegeDe("Bruno")), "Alice et Bruno séparés (règle obligatoire)");
  vrai(sieges.indexOf(siegeDe("Emma")) <= 1, "Emma près du tableau, à la table double (règle de zone)");
  egal(
    messages.map(message => message.texte),
    ["Plan fait. Relancez pour une autre proposition."],
    "tout est respecté : aucun souhait manqué"
  );
});
bloc("placement automatique : moins de places que d'élèves, le manque est annoncé", () => {
  nouvelleClasse(["Alice", "Bruno", "Chloé", "David", "Emma"]);
  Store.memoire.plans = { plans: [petitPlan()], courant: "p1", voisins: {} };
  avecTirageFixe(() => Plan.auto());
  egal(prenomsPlaces(Plan.courant()).length, 4, "quatre places, quatre élèves placés");
  vrai(
    messages.some(message => message.texte === "Il manque 1 place : ajoutez des tables." && message.type === "warn")
  );
  nouvelleClasse(["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle"]);
  Store.memoire.plans = { plans: [petitPlan()], courant: "p1", voisins: {} };
  avecTirageFixe(() => Plan.auto());
  vrai(
    messages.some(message => message.texte === "Il manque 3 places : ajoutez des tables."),
    "pluriel"
  );
});
bloc("placement automatique : un tirage donne le même résultat à tirage égal, les voisins déjà vus sont évités", () => {
  /** Un placement automatique de quatre élèves sur le petit plan, au tirage fixe ; rend l'élève de chaque place. */
  const faire = () => {
    nouvelleClasse(["Alice", "Bruno", "Chloé", "David"]);
    Store.memoire.plans = { plans: [petitPlan({ regles: [] })], courant: "p1", voisins: { "Alice|Bruno": 5 } };
    avecTirageFixe(() => Plan.auto());
    return Plan.places(Plan.courant()).map(place => place.nom);
  };
  const premier = faire();
  egal(faire(), premier, "même tirage, même plan");
  const table = premier.slice(0, 2);
  vrai(!(table.includes("Alice") && table.includes("Bruno")), "Alice et Bruno déjà voisins 5 fois : séparés");
});
bloc("placement automatique : règles impossibles annoncées, sans plan ou sans élève rien ne casse", () => {
  nouvelleClasse(["Alice", "Bruno"]);
  Store.memoire.plans = {
    plans: [
      petitPlan({
        meubles: [{ id: "dbl", type: "double", x: 200, y: 150, rotation: 0, places: [null, null] }],
        regles: [{ type: "separer", eleve: "Alice", autreEleve: "Bruno", force: "obligatoire" }],
      }),
    ],
    courant: "p1",
    voisins: {},
  };
  avecTirageFixe(() => Plan.auto());
  const impossible = messages.find(message => message.type === "warn");
  vrai(impossible?.texte.startsWith("Règles impossibles à respecter toutes ensemble : "), impossible?.texte);
  vrai(impossible.texte.includes("Séparer <b>Alice</b> et <b>Bruno</b>"), "la règle est dite, prénoms en gras");
  nouvelleClasse();
  Plan.auto();
  egal(messages, [], "aucun plan : rien n'est fait ni dit");
  nouvelleClasse([]);
  Store.memoire.plans = { plans: [petitPlan()], courant: "p1", voisins: {} };
  avecTirageFixe(() => Plan.auto());
  vrai(
    messages.some(message => message.texte.startsWith("Plan fait")),
    "sans élève : plan fait, vide"
  );
  egal(prenomsPlaces(Plan.courant()), []);
});
bloc("annonce du placement : souhaits au singulier et au pluriel", () => {
  nouvelleClasse();
  Plan.annoncerPlacement({ viol: [] });
  Plan.annoncerPlacement({ viol: [{ force: "souhaitee", type: "seul", eleve: "Alice" }] });
  Plan.annoncerPlacement({
    viol: [
      { force: "souhaitee", type: "seul", eleve: "Alice" },
      { force: "souhaitee", type: "seul", eleve: "Bruno" },
    ],
  });
  Plan.annoncerPlacement({ viol: [{ force: "obligatoire", type: "seul", eleve: "Chloé" }] });
  egal(
    messages.map(message => message.texte),
    [
      "Plan fait. Relancez pour une autre proposition.",
      "Plan fait (1 souhait non respecté). Relancez pour une autre proposition.",
      "Plan fait (2 souhaits non respectés). Relancez pour une autre proposition.",
      "Règles impossibles à respecter toutes ensemble : <b>Chloé</b> seul à sa table.",
    ]
  );
});
bloc("phrases des règles : chaque sorte de règle, prénoms échappés", () => {
  const phrase = regle => String(Plan.texteRegle(regle));
  egal(phrase({ type: "separer", eleve: "Alice", autreEleve: "Bruno" }), "Séparer <b>Alice</b> et <b>Bruno</b>");
  egal(phrase({ type: "ensemble", eleve: "Alice", autreEleve: "Bruno" }), "<b>Alice</b> avec <b>Bruno</b>");
  egal(phrase({ type: "seul", eleve: "Alice" }), "<b>Alice</b> seul à sa table");
  egal(phrase({ type: "zone", eleve: "Alice", zone: "fenetre" }), "<b>Alice</b> : côté fenêtre");
  egal(phrase({ type: "fixe", eleve: "Alice" }), "<b>Alice</b> garde sa place");
  egal(phrase({ type: "seul", eleve: "<i>Zoé</i>" }), "<b>&lt;i&gt;Zoé&lt;/i&gt;</b> seul à sa table");
  egal(Object.keys(PL_REGLES), ["separer", "ensemble", "seul", "zone", "fixe"]);
  vrai(Object.keys(PL_ZONES).every(zone => typeof PL_ZONES[zone] === "string"));
});
bloc("dessin du plan : écran et impression, noms échappés, tapis dessinés d'abord", () => {
  // un plan avec gaucher, prénom piégé et tapis, dessiné pour l'écran puis pour l'impression
  const plan = petitPlan({ gauchers: ["Bruno"], police: "cursive" });
  plan.meubles[2].places = ["Alice", "Bruno"];
  plan.meubles[3].places = ["<script>x</script>"];
  plan.meubles.push({ id: "tap", type: "coin", x: 100, y: 100, rotation: 0, places: [], label: "Coin lecture" });
  Plan.meubleChoisi = "dbl";
  const ecran = Plan.svgHtml(plan, { ecran: true }),
    papier = Plan.svgHtml(plan);
  vrai(ecran.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 640 540"'), ecran.slice(0, 120));
  vrai(ecran.includes('font-family="Marelle"') && ecran.includes('class="planDessin"'));
  vrai(ecran.includes("elementChoisi"), "le meuble choisi est marqué à l'écran");
  vrai(!papier.includes("elementChoisi"), "pas à l'impression");
  egal(
    (ecran.match(/<line /g) || []).length,
    5 + 4,
    "quadrillage tous les 100 cm à l'écran : 5 verticales, 4 horizontales"
  );
  egal((papier.match(/<line /g) || []).length, 0, "pas de quadrillage à l'impression");
  vrai(ecran.includes(">G</text>"), "marque du gaucher à l'écran");
  vrai(!papier.includes(">G</text>"), "pas à l'impression");
  egal((ecran.match(/class="planPlace"/g) || []).length, 4, "toutes les places à l'écran, vides comprises");
  egal((papier.match(/class="planPlace"/g) || []).length, 3, "seulement les places occupées à l'impression");
  vrai(!ecran.includes("<script>") && ecran.includes("&lt;script&gt;"), "nom échappé");
  vrai(ecran.indexOf('data-meuble="tap"') < ecran.indexOf('data-meuble="tab"'), "le tapis passe sous les meubles");
  vrai(
    ecran.includes("Coin lecture") && ecran.includes("Tableau") && ecran.includes("Fenêtre"),
    "noms des meubles sans place"
  );
  vrai(ecran.includes('stroke-dasharray="10 7"'), "tapis en pointillés");
  Plan.meubleChoisi = null;
  const ronde = {
    ...petitPlan(),
    meubles: [{ id: "r", type: "ronde", x: 100, y: 100, rotation: 0, places: ["Zoé", null, null, null] }],
  };
  vrai(Plan.svgHtml(ronde).includes("<circle"), "table ronde dessinée en cercle");
  vrai(Plan.svgHtml({ ...petitPlan(), police: "script" }).includes('font-family="Glacis Lecture"'));
  const longNom = {
    ...petitPlan(),
    meubles: [{ id: "s", type: "simple", x: 1, y: 1, rotation: 0, places: ["Anne-Marie-Charlotte"] }],
  };
  vrai(Plan.svgHtml(longNom).includes('font-size="5.4"'), "nom long : police réduite");
});
bloc("formulaire : morceaux de page du plan, de la salle, des élèves, des règles", () => {
  // un plan avec règles, gaucher et deuxième plan : chaque morceau du formulaire est relu comme texte
  nouvelleClasse();
  const plan = petitPlan({
    regles: [
      { type: "separer", eleve: "Alice", autreEleve: "Bruno", force: "obligatoire" },
      { type: "seul", eleve: "Chloé", force: "souhaitee" },
    ],
    gauchers: ["Bruno"],
    police: "cursive",
  });
  plan.meubles[2].places = ["Alice", "Bruno"];
  const donnees = { plans: [plan, { ...petitPlan(), id: "p2", nom: "Autre <plan>" }], courant: "p1" };
  const choix = String(Plan.htmlChoixDuPlan(donnees, plan));
  vrai(choix.includes('<option value="p1" selected>Test</option>'), "le plan courant est choisi");
  vrai(choix.includes("Autre &lt;plan&gt;"), "nom du plan échappé");
  for (const identifiant of ["planNouveau", "planDupliquer", "planRenommer", "planSupprimer"])
    vrai(choix.includes(`id="${identifiant}"`), identifiant);
  vrai(choix.includes("Enregistré automatiquement."));
  const salle = String(Plan.htmlSalle(plan));
  vrai(
    salle.includes('id="planLargeur" value="6"') && salle.includes('id="planProfondeur" value="5"'),
    "salle en mètres"
  );
  egal((salle.match(/data-add=/g) || []).length, Object.keys(PL_MEUBLES).length, "un bouton par sorte de meuble");
  vrai(salle.includes("Rangées de tables doubles") && salle.includes("Ateliers"));
  const eleves = String(Plan.htmlEleves(plan, ["Chloé", "Bruno"], CLASSE));
  vrai(eleves.includes('data-eleve-plan="Chloé"'), "élève sans place proposé");
  vrai(eleves.includes('class="planPastilleEleve g" data-eleve-plan="Bruno"'), "gaucher marqué");
  vrai(eleves.includes('id="planPlacementAutomatique"') && eleves.includes('id="planViderLesPlaces"'));
  vrai(String(Plan.htmlEleves(plan, [], CLASSE)).includes("Tout le monde est placé."));
  vrai(String(Plan.htmlEleves(plan, [], [])).includes("Aucun élève : ajoutez-les dans Réglages"));
  const regles = String(Plan.htmlRegles(plan, CLASSE));
  vrai(
    regles.includes('class="reglePlanDeClasse regleObligatoire"') &&
      regles.includes("obligatoire") &&
      regles.includes("souhaitée")
  );
  vrai(regles.includes('data-supprimer-regle="1"'), "chaque règle a son bouton");
  vrai(regles.includes('<option value="separer">Séparer</option>') && regles.includes("Près de la porte"));
  vrai(String(Plan.htmlRegles({ ...plan, regles: [] }, CLASSE)).includes("Aucune règle."));
  const gauchers = String(Plan.htmlGauchersEtEcriture(plan, CLASSE));
  vrai(
    gauchers.includes('data-gaucher="Bruno" checked') || gauchers.includes('data-gaucher="Bruno"'),
    "gauchers listés"
  );
  vrai(gauchers.includes('class="pastilleChoix on"'), "gaucher coché");
  vrai(gauchers.includes('data-cle-reglage="police" data-valeur-reglage="cursive"'), "écriture proposée");
  const tout = String(Plan.htmlFormulaire(donnees, plan, [], CLASSE));
  for (const titre of ["La salle", "Les élèves", "Les règles", "Gauchers"]) vrai(tout.includes(titre), titre);
});
bloc("sorties : impression du plan, étiquettes de prénoms (8 par page, police du plan)", () => {
  // l'impression est simulée : on relit le titre, les pages et les options que le plan lui donne
  nouvelleClasse();
  const imprimes = [];
  const imprimerAvant = A4.imprimer;
  A4.imprimer = (titre, pages, options) => imprimes.push({ titre, pages, options });
  try {
    Plan.imprimer();
    egal(imprimes, [], "sans plan : rien n'est imprimé");
    Store.memoire.eleves = { liste: [] };
    Plan.etiquettes();
    egal(imprimes, [], "sans élève : rien n'est imprimé");
    vrai(messages.some(message => message.texte === "Aucun élève dans la classe." && message.type === "warn"));
    Store.memoire.eleves = { liste: [...CLASSE] };
    Store.memoire.plans = { plans: [petitPlan({ nom: "Plan <1>" })], courant: "p1", voisins: {} };
    Plan.imprimer();
    egal(imprimes.length, 1);
    egal(imprimes[0].titre, "Plan de classe - Plan <1>");
    egal(imprimes[0].options.orient, "paysage");
    vrai(
      imprimes[0].pages[0].includes("Plan &lt;1&gt;") && imprimes[0].pages[0].includes("<svg"),
      "nom échappé, plan dessiné"
    );
    vrai(
      imprimes[0].pages[0].includes("5 novembre 2026"),
      "la date du jour (l'heure de Glacis est figée dans les tests)"
    );
    Plan.etiquettes();
    egal(imprimes[1].titre, "Étiquettes prénoms");
    egal(imprimes[1].pages.length, 1, "huit élèves : une page");
    egal((imprimes[1].pages[0].match(/class="planEtiquette"/g) || []).length, 8);
    vrai(imprimes[1].options.css.includes("Glacis Lecture") && imprimes[1].options.css.includes("30pt"));
    Store.memoire.eleves = { liste: [...CLASSE, "Inès", "<b>Jade</b>"] };
    Store.memoire.plans.plans[0].police = "cursive";
    Plan.etiquettes();
    egal(imprimes[2].pages.length, 2, "dix élèves : deux pages");
    egal((imprimes[2].pages[1].match(/class="planEtiquette"/g) || []).length, 2);
    vrai(imprimes[2].pages[1].includes("&lt;b&gt;Jade&lt;/b&gt;"), "prénoms échappés");
    vrai(imprimes[2].options.css.includes("Marelle") && imprimes[2].options.css.includes("34pt"), "cursive");
  } finally {
    A4.imprimer = imprimerAvant;
  }
});
bloc("sorties : image PNG du plan (taille, polices recopiées, téléchargement, échec)", () => {
  // le navigateur est simulé (feuilles de style, image, canvas, lien) : on relit ce que le plan lui demande
  nouvelleClasse();
  Store.memoire.plans = { plans: [petitPlan({ nom: "Mon plan" })], courant: "p1", voisins: {} };
  const avant = {
    Image: globalThis.Image,
    CSSRule: globalThis.CSSRule,
    feuilles: document.styleSheets,
    creer: document.createElement,
    ajouter: document.body.append,
  };
  const releves = { images: [], liens: [], dessins: [], canvas: [] };
  globalThis.CSSRule = { FONT_FACE_RULE: 5 };
  document.styleSheets = [
    {
      cssRules: [
        { type: 5, cssText: "@font-face{font-family:Marelle}" },
        { type: 5, cssText: "@font-face{font-family:Autre}" },
        { type: 1, cssText: ".a{color:red}" },
      ],
    },
    {
      get cssRules() {
        throw new Error("feuille d'une autre origine");
      },
    },
  ];
  globalThis.Image = class {
    constructor() {
      releves.images.push(this);
    }
    set src(adresse) {
      this.adresse = adresse;
    }
  };
  /** Un élément de la page de tests, avec un dessin et un téléchargement simulés pour le canvas et le lien. */
  const creerElement = balise => {
    const element = avant.creer(balise);
    if (balise === "canvas")
      Object.assign(element, {
        getContext: () => ({
          fillRect: (...arguments_) => releves.dessins.push(["fillRect", ...arguments_]),
          drawImage: () => releves.dessins.push(["drawImage"]),
        }),
        toBlob: rappel => rappel(new Blob(["png"], { type: "image/png" })),
      });
    if (balise === "a") element.click = () => releves.liens.push(element.getAttribute("download"));
    return element;
  };
  document.createElement = creerElement;
  document.body.append = () => {};
  try {
    Plan.png();
    const [image] = releves.images;
    vrai(image.adresse.startsWith("blob:"), "le dessin est chargé comme une image");
    image.onload();
    egal(releves.dessins[0], ["fillRect", 0, 0, 1408, 1188], "fond blanc : (600 + 40) × 2,2 par (500 + 40) × 2,2");
    egal(releves.dessins[1], ["drawImage"]);
    egal(releves.liens, ["Plan de classe - Mon plan.png"], "le PNG est téléchargé sous le nom du plan");
    image.onerror();
    vrai(messages.some(message => message.texte === "Image impossible à créer." && message.type === "warn"));
    const sansPlan = releves.images.length;
    Store.memoire.plans = { plans: [], courant: null, voisins: {} };
    Plan.png();
    egal(releves.images.length, sansPlan, "sans plan : rien n'est fait");
  } finally {
    globalThis.Image = avant.Image;
    globalThis.CSSRule = avant.CSSRule;
    document.styleSheets = avant.feuilles;
    document.createElement = avant.creer;
    document.body.append = avant.ajouter;
  }
});
