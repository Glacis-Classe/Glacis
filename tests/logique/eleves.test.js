// couvre: coeur/construction.js coeur/page.js coeur/temps.js coeur/preferences.js calendrier/calendrier.js eleves/eleves-et-appel.js eleves/tirage.js eleves/appel.js eleves/metiers.js journee/rapport.js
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

Store.mem.cal = structuredClone(CAL_DEFAUT);
const CLASSE = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle", "Hugo"];
const classe = (x = {}) => {
  Store.mem.eleves = { liste: [...CLASSE], ...x };
  Store.mem[Store.cleJour()] = { date: "2026-11-05", absents: [] };
  Store.mem.tirage = {};
  Store.mem.metiers = structuredClone(DEFAUTS.metiers);
  Tirage.prepare = null;
};
const manquent = (...n) => (Store.mem[Store.cleJour()].absents = n); // absents notés sur la journée (il est 10 h 20)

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
  Store.mem[Store.cleJour()].appel = { matin: { absents: ["Chloé"] }, apm: { absents: ["David"] } };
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
  for (let t = 0; t < 30; t++) {
    classe({ horsTirage: ["Alice"] });
    manquent("Bruno");
    Store.mem.tirage.nombre = 3;
    for (let i = 0; i < 8; i++) for (const n of Tirage.choisir().choix) vrai(n !== "Alice" && n !== "Bruno", n);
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
  Store.mem.tirage.nombre = 6;
  egal(Tirage.choisir().choix.sort(), ["Gaëlle", "Hugo"]);
  manquent(...CLASSE);
  egal(Tirage.choisir().choix, []);
});
bloc("tirage en cours double : seulement le niveau choisi", () => {
  classe({ niveaux: ["CP", "CE1"], niveau: { Bruno: "CE1", David: "CE1" } });
  Store.mem.tirage = { nombre: 2, niveau: "CE1" };
  egal(Tirage.choisir().choix.sort(), ["Bruno", "David"]);
});

bloc("métiers : semaine du lundi", () => {
  egal(lundiDe(new Date(2026, 10, 5)).getDate(), 2);
  egal(Metiers.semaine(), "2026-11-02");
  egal(lundiDe(new Date(2026, 10, 8)).getDate(), 2, "dimanche");
});
bloc("métiers : les élèves sans métier n'en reçoivent jamais, personne n'en a deux", () => {
  for (let t = 0; t < 30; t++) {
    classe();
    Store.mem.metiers.exclus = ["Alice"];
    Metiers.attribuer();
    const s = Metiers.data().semaines["2026-11-02"],
      tous = Object.values(s).flat();
    vrai(!tous.includes("Alice"), "Alice");
    egal(new Set(tous).size, tous.length, "deux métiers");
    egal(tous.length, 7, "7 élèves pour 10 places");
  }
});
/* Les postes se remplissent un par un ; plusieurs tirages, on garde celui qui répète le moins (dette du 22 novembre
   2026, réglée le 29 novembre). Ici, 12 élèves pour 9 places. */
bloc("métiers : rotation, pas deux semaines de suite au même poste", () => {
  for (let t = 0; t < 40; t++) {
    classe();
    Store.mem.eleves.liste.push("Inès", "Jules", "Karim", "Léa");
    const m = Store.mem.metiers;
    m.postes = m.postes.filter(p => p.id !== "date");
    m.semaines["2026-10-12"] = {
      distrib: ["Alice", "Bruno"],
      ramass: ["Chloé", "David"],
      rang: ["Emma", "Farid"],
      effaceur: ["Gaëlle"],
      facteur: ["Hugo"],
    };
    Metiers.attribuer();
    const s = Metiers.data().semaines["2026-11-02"];
    for (const [p, ns] of Object.entries(m.semaines["2026-10-12"]))
      for (const n of ns) vrai(!s[p].includes(n), `${n} reste ${p}`);
  }
});
/* Classe serrée : 9 élèves pour 9 places, chacun change de poste chaque semaine (un seul tirage n'y arrivait pas
   toujours : le dernier poste revenait à son titulaire de la semaine d'avant). */
bloc("métiers : classe serrée, aucun élève ne garde son poste", () => {
  for (let t = 0; t < 40; t++) {
    classe();
    Store.mem.eleves.liste.push("Inès");
    const m = Store.mem.metiers;
    m.postes = m.postes.filter(p => p.id !== "date");
    m.semaines["2026-10-12"] = {
      distrib: ["Alice", "Bruno"],
      ramass: ["Chloé", "David"],
      rang: ["Emma", "Farid"],
      effaceur: ["Gaëlle"],
      facteur: ["Hugo"],
    };
    const places = m.postes.reduce((s, p) => s + p.nombre, 0);
    Metiers.attribuer();
    const s = Metiers.data().semaines["2026-11-02"];
    egal(Object.values(s).flat().length, Math.min(places, 9), "toutes les places prises");
    for (const [p, ns] of Object.entries(m.semaines["2026-10-12"]))
      for (const n of ns) vrai(!(s[p] || []).includes(n), `${n} reste ${p} (essai ${t})`);
  }
});
bloc("métiers : la semaine suit la liste des postes (poste retiré, poste agrandi)", () => {
  classe();
  Metiers.attribuer();
  const m = structuredClone(Metiers.data());
  m.postes = m.postes.filter(p => p.id !== "facteur");
  m.postes.find(p => p.id === "effaceur").nombre = 2;
  Store.set("metiers", m);
  Metiers.completer();
  const s = Metiers.data().semaines["2026-11-02"],
    tous = Object.values(s).flat();
  egal(s.facteur, undefined);
  egal(s.effaceur.length, 2);
  egal(new Set(tous).size, tous.length);
  egal(tous.length, 8, "les 8 élèves, sans doublon");
});
bloc("métiers : remplaçant d'un absent, ni absent, ni déjà occupé, ni sans métier", () => {
  classe();
  Store.mem.metiers.exclus = ["Hugo"];
  Store.mem.metiers.semaines["2026-11-02"] = { distrib: ["Alice", "Bruno"], ramass: ["Chloé"] };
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
