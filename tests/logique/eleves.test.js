// couvre: coeur/construction.js coeur/page.js coeur/temps.js coeur/preferences.js calendrier/calendrier.js eleves/eleves-et-appel.js eleves/tirage.js eleves/appel.js eleves/metiers.js eleves/metiers-edition.js journee/rapport.js
/* Élèves (eleves/) : inscriptions, niveaux, tirage au sort équitable, métiers de la semaine. Prénoms fictifs. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { DEFAUTS, Store } from "../../src/coeur/stockage.js";
import { CAL_DEFAUT, Calendrier, lundiDe } from "../../src/calendrier/calendrier.js";
import {
  absents,
  coursDouble,
  demiCourante,
  duNiveau,
  elevesEntre,
  inscription,
  inscritLe,
  inscritsAuj,
  niveauDe,
  niveauxClasse,
  nomClasse,
} from "../../src/eleves/eleves-et-appel.js";
import { Tirage } from "../../src/eleves/tirage.js";
import { Metiers } from "../../src/eleves/metiers.js";
import "../../src/eleves/metiers-edition.js"; // ajoute à Metiers l'édition et le complément de la semaine

Store.memoire.cal = structuredClone(CAL_DEFAUT);
const CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle", "Hugo"];
/** Repart d'une classe de huit élèves, sans absent, tirage ni métier attribué ; `reglages` s'ajoute aux élèves. */
const classe = (reglages = {}) => {
  Store.memoire.eleves = { liste: [...CLASSE], ...reglages };
  Store.memoire[Store.cleJour()] = { date: "2026-11-05", absents: [] };
  Store.memoire.tirage = {};
  Store.memoire.metiers = structuredClone(DEFAUTS.metiers);
  Tirage.prepare = null;
};
const manquent = (...n) => (Store.memoire[Store.cleJour()].absents = n); // absents notés sur la journée (il est 10 h 20)

bloc("niveaux : classe d'un seul niveau, puis cours double", () => {
  classe();
  egal(niveauxClasse(), ["CP"]);
  egal(coursDouble(), false);
  egal(nomClasse(), "CP");
  classe({ niveaux: ["CP", "CE1"], niveau: { Bruno: "CE1", Chloé: "GS" } });
  egal(coursDouble(), true);
  egal(nomClasse(), "CP-CE1");
  egal(niveauDe("Bruno"), "CE1");
  egal(niveauDe("Chloé"), "CP", "niveau hors de la classe : le premier");
  egal(duNiveau(["Alice", "Bruno"], "CE1"), ["Bruno"]);
});
bloc("inscriptions datées : arrivée et départ en cours d'année", () => {
  classe({ dates: { Hugo: { entree: "2026-11-09" }, Emma: { sortie: "2026-11-04" } }, anciens: ["Zoé"] });
  egal(inscription("Alice").entree, Calendrier.data().debut, "par défaut : la rentrée");
  egal(inscritLe("Hugo", "2026-11-05"), false);
  egal(inscritLe("Hugo", "2026-11-09"), true);
  egal(inscritsAuj().includes("Emma"), false, "partie la veille");
  egal(elevesEntre("2026-09-01", "2026-10-01").includes("Zoé"), true, "ancienne élève");
});
bloc("absents du matin, puis de l'après-midi", () => {
  classe();
  manquent("Bruno", "Inconnu");
  egal(absents(), ["Bruno"], "un prénom inconnu est ignoré");
  Store.memoire[Store.cleJour()].appel = { matin: { absents: ["Chloé"] }, apm: { absents: ["David"] } };
  egal(absents(), ["Chloé"], "10 h 20 : le matin");
});
bloc("tirage : chacun passe une fois avant que quelqu'un repasse", () => {
  classe();
  const vus = [];
  for (let i = 0; i < CLASSE.length; i++) vus.push(...Tirage.choisir().choix);
  egal([...vus].sort(), [...CLASSE].sort(), "un tour complet");
  const suivant = Tirage.choisir().choix;
  egal(suivant.length, 1);
  egal(Tirage.etat().passes, suivant, "nouveau tour");
});
bloc("tirage : absents et élèves hors tirage ne sortent jamais au hasard", () => {
  for (let essai = 0; essai < 30; essai++) {
    classe({ horsTirage: ["Alice"] });
    manquent("Bruno");
    Store.memoire.tirage.nombre = 3;
    for (let i = 0; i < 8; i++) for (const nom of Tirage.choisir().choix) vrai(nom !== "Alice" && nom !== "Bruno", nom);
  }
});
bloc("tirage : un élève préparé sort, même hors tirage ; un absent ne se prépare pas", () => {
  classe({ horsTirage: ["Alice"] });
  Tirage.prepare = "Alice";
  egal(Tirage.choisir().choix, ["Alice"]);
  egal(Tirage.prepare, null, "préparé une seule fois");
  manquent("Bruno");
  Tirage.rendreTags = () => {};
  Tirage.preparer("Bruno");
  egal(Tirage.prepare, null);
});
bloc("tirage : plus d'élèves demandés que de présents", () => {
  classe({ horsTirage: ["Alice", "Bruno"] });
  manquent("Chloé", "David", "Emma", "Farid");
  Store.memoire.tirage.nombre = 6;
  egal(Tirage.choisir().choix.sort(), ["Gaëlle", "Hugo"]);
  manquent(...CLASSE);
  egal(Tirage.choisir().choix, []);
});
bloc("tirage en cours double : seulement le niveau choisi", () => {
  classe({ niveaux: ["CP", "CE1"], niveau: { Bruno: "CE1", David: "CE1" } });
  Store.memoire.tirage = { nombre: 2, niveau: "CE1" };
  egal(Tirage.choisir().choix.sort(), ["Bruno", "David"]);
});
bloc("tirage en cours double : le nouveau tour d'un niveau ne vide pas celui de l'autre", () => {
  const double = { niveaux: ["CP", "CE1"], niveau: { Bruno: "CE1", David: "CE1" } };
  classe(double);
  manquent("Emma");
  Store.memoire.tirage = { nombre: 1, niveau: "CE1", passes: ["Alice", "Emma", "Bruno", "David"] };
  const [repasse] = Tirage.choisir().choix;
  egal(Tirage.etat().passes, ["Alice", "Emma", repasse], "les CP déjà passés le restent, absente comprise");
  Tirage.choisir();
  egal(Tirage.etat().passes.slice(2).sort(), ["Bruno", "David"], "les CE1 finissent leur tour");
  Store.memoire.tirage = {
    nombre: 1,
    niveau: "CP",
    passes: ["Alice", "Bruno", "Chloé", "Emma", "Farid", "Gaëlle", "Hugo"],
  };
  const [premierCp] = Tirage.choisir().choix;
  egal(Tirage.etat().passes, ["Bruno", premierCp], "nouveau tour des CP : l'absente repassera aussi, comme avant");
  Store.memoire.tirage = { nombre: 1, niveau: "tous", passes: CLASSE.filter(eleve => eleve !== "Emma") };
  egal(Tirage.etat().passes.length, 7);
  egal(Tirage.choisir().choix, Tirage.etat().passes, "parmi tous : le tour de toute la classe recommence");
  classe(double);
  Store.memoire.tirage = { nombre: 8, niveau: "CM2" };
  egal(Tirage.choisir().choix.length, 8, "un niveau qui n'est plus dans la classe : on tire parmi tous");
});

bloc("métiers : semaine du lundi", () => {
  egal(lundiDe(new Date(2026, 10, 5)).getDate(), 2);
  egal(Metiers.semaine(), "2026-11-02");
  egal(lundiDe(new Date(2026, 10, 8)).getDate(), 2, "dimanche");
});
bloc("métiers : les élèves sans métier n'en reçoivent jamais, personne n'en a deux", () => {
  for (let essai = 0; essai < 30; essai++) {
    classe();
    Store.memoire.metiers.exclus = ["Alice"];
    Metiers.attribuer();
    const semaine = Metiers.data().semaines["2026-11-02"],
      tous = Object.values(semaine).flat();
    vrai(!tous.includes("Alice"), "Alice");
    egal(new Set(tous).size, tous.length, "deux métiers");
    egal(tous.length, 7, "7 élèves pour 10 places");
  }
});
/* Les postes se remplissent un par un ; plusieurs tirages, on garde celui qui répète le moins (dette du 22 novembre
   2026, réglée le 29 novembre). Ici, 12 élèves pour 9 places. */
bloc("métiers : rotation, pas deux semaines de suite au même poste", () => {
  for (let essai = 0; essai < 40; essai++) {
    classe();
    Store.memoire.eleves.liste.push("Inès", "Jules", "Karim", "Léa");
    const metiers = Store.memoire.metiers;
    metiers.postes = metiers.postes.filter(poste => poste.id !== "date");
    metiers.semaines["2026-10-12"] = {
      distrib: ["Alice", "Bruno"],
      ramass: ["Chloé", "David"],
      rang: ["Emma", "Farid"],
      effaceur: ["Gaëlle"],
      facteur: ["Hugo"],
    };
    Metiers.attribuer();
    const semaine = Metiers.data().semaines["2026-11-02"];
    for (const [poste, noms] of Object.entries(metiers.semaines["2026-10-12"]))
      for (const nom of noms) vrai(!semaine[poste].includes(nom), `${nom} reste ${poste}`);
  }
});
/* Classe serrée : 9 élèves pour 9 places, chacun change de poste chaque semaine (un seul tirage n'y arrivait pas
   toujours : le dernier poste revenait à son titulaire de la semaine d'avant). */
bloc("métiers : classe serrée, aucun élève ne garde son poste", () => {
  for (let essai = 0; essai < 40; essai++) {
    classe();
    Store.memoire.eleves.liste.push("Inès");
    const metiers = Store.memoire.metiers;
    metiers.postes = metiers.postes.filter(poste => poste.id !== "date");
    metiers.semaines["2026-10-12"] = {
      distrib: ["Alice", "Bruno"],
      ramass: ["Chloé", "David"],
      rang: ["Emma", "Farid"],
      effaceur: ["Gaëlle"],
      facteur: ["Hugo"],
    };
    const places = metiers.postes.reduce((total, poste) => total + poste.nombre, 0);
    Metiers.attribuer();
    const semaine = Metiers.data().semaines["2026-11-02"];
    egal(Object.values(semaine).flat().length, Math.min(places, 9), "toutes les places prises");
    for (const [poste, noms] of Object.entries(metiers.semaines["2026-10-12"]))
      for (const nom of noms) vrai(!(semaine[poste] || []).includes(nom), `${nom} reste ${poste} (essai ${essai})`);
  }
});
bloc("métiers : la semaine suit la liste des postes (poste retiré, poste agrandi)", () => {
  classe();
  Metiers.attribuer();
  const metiers = structuredClone(Metiers.data());
  metiers.postes = metiers.postes.filter(poste => poste.id !== "facteur");
  metiers.postes.find(poste => poste.id === "effaceur").nombre = 2;
  Store.set("metiers", metiers);
  Metiers.completer();
  const semaine = Metiers.data().semaines["2026-11-02"],
    tous = Object.values(semaine).flat();
  egal(semaine.facteur, undefined);
  egal(semaine.effaceur.length, 2);
  egal(new Set(tous).size, tous.length);
  egal(tous.length, 8, "les 8 élèves, sans doublon");
});
bloc("métiers : remplaçant d'un absent, ni absent, ni déjà occupé, ni sans métier", () => {
  classe();
  Store.memoire.metiers.exclus = ["Hugo"];
  Store.memoire.metiers.semaines["2026-11-02"] = { distrib: ["Alice", "Bruno"], ramass: ["Chloé"] };
  manquent("David", "Emma");
  for (let i = 0; i < 20; i++)
    vrai(
      ["Farid", "Gaëlle"].includes(Metiers.remplacant(["Gaëlle"]) ?? "Farid") &&
        Metiers.remplacant(["Gaëlle"]) === "Farid",
      "Farid seul possible"
    );
  egal(Metiers.remplacant(["Farid", "Gaëlle"]), null);
});
bloc("demi-journée en cours : le matin à 10 h 20 (limite à 12 h 45, définie dans eleves-et-appel.js)", () => {
  classe();
  egal(demiCourante(), "matin");
  manquent("Bruno");
  egal(absents(), ["Bruno"], "les absents sont ceux de la demi-journée en cours");
});
