// couvre: eleves/panneau-eleves.js eleves/metiers.js eleves/metiers-historique.js
/* Élèves, groupes et métiers (eleves/) : groupes de travail faits au hasard avec une graine fixe (tailles, couples à
   séparer, niveaux, élèves placés à la main), échange et déplacement de prénoms, métiers (sans métier, élève parti ou
   renommé) et historique des métiers. Prénoms fictifs. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { DEFAUTS, Store } from "../../src/coeur/stockage.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { niveauDe, niveauxClasse } from "../../src/eleves/eleves-et-appel.js";
import {
  conflitsDesGroupes,
  Groupes,
  groupesParNiveau,
  groupesSansConflit,
  nombreDeGroupes,
  prenomDeplace,
  prenomsEchanges,
} from "../../src/eleves/panneau-eleves.js";
import { repartirAuHasard } from "../../src/eleves/melange.js";
import { Metiers } from "../../src/eleves/metiers.js";
import { listeRenommee } from "../../src/eleves/classe.js";
import { metiersParEleve, semainesJusquaCourante } from "../../src/eleves/metiers-historique.js";

/* les messages montrés à l'enseignant (coeur/messages.js : toast les annonce par l'accroche « message ») */
const messages = [];
Crochets.sur("message", texte => messages.push(texte));
Store.memoire.cal = structuredClone(CAL_DEFAUT);
const CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle", "Hugo"];
/* la classe de huit élèves, un fichier du jour sans absent, des métiers neufs et aucun message */
const classe = (extra = {}) => {
  Store.memoire.eleves = { liste: [...CLASSE], ...extra };
  Store.memoire[Store.cleJour()] = { date: "2026-11-05", absents: [] };
  Store.memoire.prefs = {};
  Store.memoire.metiers = structuredClone(DEFAUTS.metiers);
  messages.length = 0;
};
/* un générateur de nombres au hasard à graine fixe (mulberry32) : même graine, même tirage */
const graine = depart => {
  let etat = depart;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let brouille = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    brouille = (brouille + Math.imul(brouille ^ (brouille >>> 7), 61 | brouille)) ^ brouille;
    return ((brouille ^ (brouille >>> 14)) >>> 0) / 4294967296;
  };
};
/* lance l'action avec Math.random remplacé par la suite à graine fixe, puis le remet */
const avecGraine = (depart, action) => {
  const origine = Math.random;
  Math.random = graine(depart);
  try {
    return action();
  } finally {
    Math.random = origine;
  }
};
const aplati = groupes => groupes.flat().sort();

bloc("nombre de groupes : effectif divisé par la taille, arrondi, un au moins", () => {
  egal(
    [0, 1, 2, 7, 8, 10, 11].map(effectif => nombreDeGroupes(effectif, 3)),
    [1, 1, 1, 2, 3, 3, 4]
  );
  egal(nombreDeGroupes(9, 4), 2);
  egal(nombreDeGroupes(10, 4), 3);
});
bloc("répartition au hasard (graine fixe) : tout le monde placé une fois, groupes égaux à un près", () => {
  const liste = [...CLASSE];
  const une = avecGraine(3, () => repartirAuHasard(liste, 3));
  egal(
    une,
    avecGraine(3, () => repartirAuHasard(liste, 3)),
    "même graine, mêmes groupes"
  );
  for (let depart = 1; depart <= 100; depart++)
    for (const nombre of [1, 2, 3, 5, 8]) {
      const groupes = avecGraine(depart, () => repartirAuHasard(liste, nombre));
      egal(aplati(groupes), [...liste].sort(), `graine ${depart}, ${nombre} groupes : chacun une fois`);
      const tailles = groupes.map(groupe => groupe.length);
      vrai(Math.max(...tailles) - Math.min(...tailles) <= 1, `graine ${depart}, ${nombre} groupes : ${tailles}`);
    }
  egal(liste, CLASSE, "la liste d'origine n'est pas mélangée");
  egal(repartirAuHasard([], 1), [[]]);
  vrai(
    new Set([1, 2, 3, 4, 5, 6].map(depart => JSON.stringify(avecGraine(depart, () => repartirAuHasard(liste, 3)))))
      .size > 1,
    "des graines différentes, des groupes différents"
  );
});
bloc("couples à séparer : comptés par groupe", () => {
  const groupes = [["A", "B", "C"], ["D", "E"], ["F"]];
  egal(conflitsDesGroupes(groupes, []), 0);
  egal(
    conflitsDesGroupes(groupes, [
      ["A", "D"],
      ["B", "F"],
    ]),
    0
  );
  egal(
    conflitsDesGroupes(groupes, [
      ["A", "B"],
      ["D", "E"],
      ["A", "C"],
      ["C", "D"],
    ]),
    3
  );
  egal(conflitsDesGroupes([], [["A", "B"]]), 0);
});
bloc("groupes sans conflit : les couples à séparer le sont, sinon le moins mauvais choix est gardé", () => {
  const jamais = [
    ["Alice", "Bruno"],
    ["Chloé", "David"],
    ["Emma", "Farid"],
  ];
  for (let depart = 1; depart <= 50; depart++) {
    const { groupes, conflits } = avecGraine(depart, () => groupesSansConflit(CLASSE, 3, jamais));
    egal(conflits, 0, `graine ${depart}`);
    egal(conflitsDesGroupes(groupes, jamais), 0);
    egal(aplati(groupes), [...CLASSE].sort());
    egal(groupes.length, 3, "8 élèves, groupes de 3 : trois groupes");
  }
  const impossible = avecGraine(1, () => groupesSansConflit(["A", "B"], 5, [["A", "B"]]));
  egal(impossible.groupes, [["A", "B"]], "un seul groupe possible : les deux ensemble");
  egal(impossible.conflits, 1);
  egal(
    avecGraine(1, () => groupesSansConflit([], 3, [])),
    { groupes: [[]], conflits: 0 },
    "personne à répartir"
  );
});
bloc("groupes par niveau : chaque groupe d'un seul niveau, un niveau sans élève ignoré", () => {
  classe({
    niveaux: ["CP", "CE1", "CE2"],
    niveau: { Alice: "CE1", Bruno: "CE1", Chloé: "CE1", David: "CE1", Emma: "CE1" },
  });
  const presents = [...CLASSE];
  for (let depart = 1; depart <= 30; depart++) {
    const groupes = avecGraine(depart, () => groupesParNiveau(presents, 2, niveauxClasse(), niveauDe));
    egal(aplati(groupes), [...presents].sort());
    for (const groupe of groupes) egal(new Set(groupe.map(niveauDe)).size, 1, `graine ${depart} : ${groupe}`);
    egal(groupes.length, 3 + 2, "5 CE1 en groupes de 2 : 3 groupes ; 3 CP : 2 groupes ; aucun CE2");
  }
  egal(groupesParNiveau([], 3, ["CP"], niveauDe), []);
});
bloc("prénoms échangés ou déplacés dans les groupes, « à placer » compris", () => {
  /* deux groupes et une liste « à placer » de départ, neufs à chaque appel pour ne rien partager entre les essais */
  const depart = () => ({
    groupes: [
      ["A", "B"],
      ["C", "D"],
    ],
    aPlacer: ["E"],
  });
  const echange = depart();
  prenomsEchanges(echange, { n: "A", indexGroupe: 0 }, "D", 1);
  egal(echange, {
    groupes: [
      ["D", "B"],
      ["C", "A"],
    ],
    aPlacer: ["E"],
  });
  const avecAPlacer = depart();
  prenomsEchanges(avecAPlacer, { n: "E", indexGroupe: -1 }, "C", 1);
  egal(avecAPlacer, {
    groupes: [
      ["A", "B"],
      ["E", "D"],
    ],
    aPlacer: ["C"],
  });
  const memeGroupe = depart();
  prenomsEchanges(memeGroupe, { n: "A", indexGroupe: 0 }, "B", 0);
  egal(memeGroupe.groupes[0], ["A", "B"], "dans le même groupe : ils restent en place, sans doublon");
  const deplace = depart();
  prenomDeplace(deplace, { n: "A", indexGroupe: 0 }, 1);
  egal(deplace, { groupes: [["B"], ["C", "D", "A"]], aPlacer: ["E"] });
  prenomDeplace(deplace, { n: "E", indexGroupe: -1 }, 0);
  egal(deplace, {
    groupes: [
      ["B", "E"],
      ["C", "D", "A"],
    ],
    aPlacer: [],
  });
});
bloc("faire les groupes du jour : absents écartés, élèves exclus « à placer », couples séparés", () => {
  for (let depart = 1; depart <= 40; depart++)
    avecGraine(depart, () => {
      classe({ horsTirage: ["Hugo"] });
      Store.memoire[Store.cleJour()].absents = ["Bruno", "Emma"];
      Prefs.ecrire({ groupes: { taille: 2, exclus: ["Hugo"], jamais: [["Alice", "Chloé"]] } });
      Groupes.faire();
      const etat = Groupes.etat();
      egal(
        aplati(etat.groupes),
        ["Alice", "Chloé", "David", "Farid", "Gaëlle"],
        `graine ${depart} : ni absents ni exclus`
      );
      egal(etat.aPlacer, ["Hugo"]);
      egal(conflitsDesGroupes(etat.groupes, [["Alice", "Chloé"]]), 0);
      egal(messages, []);
    });
});
bloc("groupes : une règle impossible à tenir prévient l'enseignant", test => {
  test.mock.timers.enable({ apis: ["setTimeout"] }); // l'avertissement reste 4,5 s à l'écran : sa minuterie est simulée
  classe();
  Prefs.ecrire({ groupes: { taille: 8, exclus: [], jamais: [["Alice", "Bruno"]] } });
  avecGraine(1, () => Groupes.faire());
  egal(Groupes.etat().groupes.length, 1);
  vrai(
    messages.some(texte => texte.includes("Impossible de respecter")),
    messages.join("|")
  );
});
bloc("groupes : réglages complétés (exclus = hors tirage), renommage et clics", () => {
  classe({ horsTirage: ["Hugo"] });
  egal(Groupes.prefs(), { taille: 3, exclus: ["Hugo"], jamais: [] });
  Groupes.regler(reglages => (reglages.taille = 4));
  egal(Groupes.prefs().taille, 4);
  Prefs.ecrire({
    groupes: {
      taille: 2,
      exclus: ["Alice"],
      jamais: [
        ["Alice", "Bruno"],
        ["Chloé", "David"],
      ],
    },
  });
  Groupes.ecrire({ groupes: [["Alice", "Bruno"], ["Chloé"]], aPlacer: ["David"] });
  Groupes.renommerEleve(liste => listeRenommee(liste, "Alice", "Alicia"));
  egal(Prefs.lire().groupes.exclus, ["Alicia"]);
  egal(Prefs.lire().groupes.jamais, [
    ["Alicia", "Bruno"],
    ["Chloé", "David"],
  ]);
  egal(Groupes.etat().groupes, [["Alicia", "Bruno"], ["Chloé"]]);
  Groupes.rendre = () => {}; // pas d'écran ici
  Groupes.clic("Bruno", 0);
  egal(Groupes.eleveChoisi, { n: "Bruno", indexGroupe: 0 });
  Groupes.clic("Bruno", 0);
  egal(Groupes.eleveChoisi, null, "un second clic sur le même prénom le libère");
  Groupes.clic("Bruno", 0);
  Groupes.clic("Chloé", 1);
  egal(Groupes.etat().groupes, [["Alicia", "Chloé"], ["Bruno"]]);
  Groupes.clic("David", -1);
  Groupes.deplacer(0);
  egal(Groupes.etat(), { groupes: [["Alicia", "Chloé", "David"], ["Bruno"]], aPlacer: [] });
  Groupes.deplacer(1);
  egal(Groupes.etat().groupes[1], ["Bruno"], "rien de choisi : rien ne bouge");
});
bloc("métiers : élèves sans métier, élève parti, élève renommé", () => {
  classe();
  Metiers.exclure("Alice", true);
  Metiers.exclure("Alice", true);
  Metiers.exclure("Bruno", true);
  egal(Metiers.data().exclus.filter(nom => nom === "Alice").length, 1, "une seule fois");
  Metiers.exclure("Bruno", false);
  vrai(Metiers.data().exclus.includes("Alice") && !Metiers.data().exclus.includes("Bruno"));
  const lundi = Metiers.semaine();
  Metiers.enregistrer({
    ...Metiers.data(),
    semaines: { [lundi]: { distrib: ["Alice", "Chloé"], ramass: ["David"] }, "2026-10-26": { distrib: ["Alice"] } },
  });
  Metiers.retirerEleve("Alice");
  egal(Metiers.data().semaines[lundi], { distrib: ["Chloé"], ramass: ["David"] }, "retiré des métiers de la semaine");
  egal(Metiers.data().semaines["2026-10-26"], { distrib: ["Alice"] }, "l'historique des semaines passées est gardé");
  egal(Metiers.data().exclus.includes("Alice"), false);
  Store.memoire[Store.cleJour()].remplacements = { Chloé: "David", David: "Chloé" };
  Metiers.renommerEleve(liste => listeRenommee(liste, "Chloé", "Chloé B"), "Chloé", "Chloé B");
  egal(Metiers.data().semaines[lundi], { distrib: ["Chloé B"], ramass: ["David"] });
  egal(Store.memoire[Store.cleJour()].remplacements, { "Chloé B": "David", David: "Chloé B" });
});
bloc("historique des métiers : semaines passées et en cours seulement, de la plus récente à la plus ancienne", () => {
  const donnees = { semaines: { "2026-11-09": {}, "2026-10-26": {}, "2026-11-02": {}, "2026-09-07": {} } };
  egal(semainesJusquaCourante(donnees, "2026-11-02"), ["2026-11-02", "2026-10-26", "2026-09-07"]);
  egal(semainesJusquaCourante({}, "2026-11-02"), []);
  egal(semainesJusquaCourante(donnees, "2026-01-01"), []);
});
bloc("historique par élève : métiers tenus, semaine après semaine, anciens élèves compris", () => {
  const donnees = {
    semaines: {
      "2026-11-02": { distrib: ["Alice", "Bruno"], ramass: ["Zoé"] },
      "2026-10-26": { distrib: ["Bruno"], ramass: ["Alice"] },
    },
  };
  const par = metiersParEleve(donnees, ["2026-11-02", "2026-10-26"]);
  egal(par.Alice, [
    { w: "2026-11-02", poste: "distrib" },
    { w: "2026-10-26", poste: "ramass" },
  ]);
  egal(par.Bruno.length, 2);
  egal(par.Zoé, [{ w: "2026-11-02", poste: "ramass" }], "un élève parti figure toujours dans l'historique");
  egal(par.Chloé, undefined);
  egal(metiersParEleve(donnees, []), {});
  egal(Metiers.courte("2026-11-02").replace(/\s/g, " "), "2 nov.");
});
