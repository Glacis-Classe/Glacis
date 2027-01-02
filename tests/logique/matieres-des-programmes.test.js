// couvre: journee/matieres-des-programmes.js journee/edt-modele.js preparer/edt-horaires.js
// couvre: resultats/programme-cp-autres.js resultats/programmes-niveaux.js
/* « Questionner le monde » n'est plus au programme du CP : deux matières le remplacent dans les listes et les intitulés devinés.
   Une classe qui l'emploie déjà (emploi du temps, jour préparé, compétences) marche comme avant, sans conversion. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { Store } from "../../src/coeur/stockage.js";
import { avecSesMatieres, declarerLesCouleurs, matieresAProposer } from "../../src/journee/matieres-des-programmes.js";
import { devinerType, EdtDonnees, typeDeBase, typesActivites } from "../../src/journee/edt-modele.js";
import { EdtHoraires } from "../../src/preparer/edt-horaires.js";
import { PROG_PAR_ID } from "../../src/resultats/programme-cp.js";
import { disciplinesAProposer, PROG_TOUT, rentreeDesAttendus } from "../../src/resultats/programmes-niveaux.js";
import { colonneAppreciation } from "../../src/resultats/resultats-xlsx.js";

const SCIENCES = "x-sciences-et-technologie",
  HISTOIRE = "x-histoire-et-geographie";
const activite = (titre, type) => ({ debut: "14:00", fin: "15:00", titre, type });
/** Une classe : ses niveaux, son emploi du temps du lundi, ses jours préparés, le début de l'année scolaire. */
function classe(niveaux, lundi = [], jours = {}, debut = CAL_DEFAUT.debut) {
  Store.memoire.eleves = { liste: [], niveaux };
  Store.memoire.edt = { jours: { lundi } };
  Store.memoire.cj = { jours };
  Store.memoire.cal = { ...structuredClone(CAL_DEFAUT), debut };
}
const proposees = choisie => matieresAProposer(typesActivites(), choisie).map(([cle]) => cle);

bloc("CP de 2026 : les deux matières, dans les listes et dans ce qui se devine", () => {
  classe(["CP"]);
  vrai(!proposees().includes("qlm") && proposees().includes(SCIENCES) && proposees().includes(HISTOIRE));
  egal(["Sciences", "Le vivant", "Objets techniques", "Technologie"].map(devinerType), [
    SCIENCES,
    SCIENCES,
    SCIENCES,
    SCIENCES,
  ]);
  egal(["Histoire", "Géographie", "Le temps", "Espace et temps", "Les maisons du monde"].map(devinerType), [
    HISTOIRE,
    HISTOIRE,
    HISTOIRE,
    HISTOIRE,
    HISTOIRE,
  ]);
  egal(devinerType("Questionner le monde"), "qlm", "écrit en toutes lettres, il reste lui-même");
  egal(devinerType("Dictée"), "francais");
  egal([SCIENCES, HISTOIRE].map(typeDeBase), ["qlm", "qlm"]);
});
bloc("une classe qui emploie déjà « Questionner le monde » marche comme avant", () => {
  classe(["CP"], [activite("Espace et temps", "qlm")]);
  egal(["Sciences", "Histoire"].map(devinerType), ["qlm", "qlm"]);
  vrai(proposees().includes("qlm") && proposees().includes(SCIENCES), "les deux choix restent ouverts");
  egal(typesActivites().qlm.nom, "Questionner le monde");
  classe(["CP"], [], { "2026-11-03": { plan: [activite("Le vivant", "qlm")] } });
  egal(devinerType("Sciences"), "qlm", "un seul jour préparé suffit");
  classe(["CP"], [{ ...activite("Rituel", "rituel"), compte: "qlm" }]);
  egal(devinerType("Sciences"), "qlm", "un rituel rattaché aussi");
});
bloc("les autres niveaux : les deux matières à leur date", () => {
  classe(["CE1"]);
  egal([proposees().includes("qlm"), proposees().includes(SCIENCES)], [true, false], "CE1 en 2026-2027");
  egal(devinerType("Sciences"), "qlm");
  egal(proposees(SCIENCES).includes(SCIENCES), true, "la matière déjà choisie reste dans la liste");
  classe(["CE1"], [], {}, "2027-09-01");
  egal([proposees().includes("qlm"), devinerType("Sciences")], [false, SCIENCES], "CE1 à la rentrée 2027");
  classe(["CP", "CE1"]);
  egal([proposees().includes("qlm"), proposees().includes(SCIENCES)], [true, true], "cours double");
  classe(["GS"]);
  egal([proposees().includes("qlm"), proposees().includes(SCIENCES)], [true, false], "maternelle");
  classe(["CM2"]);
  egal([proposees().includes("qlm"), devinerType("Le temps")], [false, HISTOIRE], "cours moyen");
});
bloc("une version d'avant lit le nom et la couleur des deux matières dans l'emploi du temps", () => {
  declarerLesCouleurs({ violet: "violet", marron: "marron" });
  const edt = { jours: { lundi: [activite("Sciences", SCIENCES)] }, types: { "x-piscine": { nom: "Piscine" } } },
    complet = avecSesMatieres(edt);
  egal(Object.keys(complet.types), ["x-piscine", SCIENCES]);
  egal([complet.types[SCIENCES].nom, complet.types[SCIENCES].couleur], ["Sciences et technologie", "violet"]);
  egal(avecSesMatieres(complet), complet);
  const ancien = { jours: { lundi: [activite("Espace et temps", "qlm")] } };
  vrai(avecSesMatieres(ancien) === ancien, "rien à ajouter : rien ne change dans le fichier");
  vrai(typeof EdtDonnees.ecrireEdt === "function");
});
bloc("horaires officiels : chaque matière dans son domaine, quel que soit le titre", () => {
  classe(["CP"]);
  egal(EdtHoraires.parts(SCIENCES, activite("Le temps qu'il fait", SCIENCES), "c2_2026"), { sci: 1 });
  egal(EdtHoraires.parts(HISTOIRE, activite("Les animaux d'autrefois", HISTOIRE), "c2_2026"), { hge: 1 });
  egal(EdtHoraires.parts(SCIENCES, activite("Le vivant", SCIENCES), "c2_2015"), { qlm: 1 }, "grille d'avant");
  egal(
    [SCIENCES, "qlm"].map(type => EdtHoraires.seRepartit(activite("X", type))),
    [false, true]
  );
});
bloc("Résultats : les attendus du CP dans les deux disciplines, ceux d'avant gardés", () => {
  const disciplines = new Set(PROG_TOUT.filter(({ n: niveau }) => niveau === "CP").map(({ discipline }) => discipline));
  vrai(disciplines.has("sciences") && disciplines.has("hg") && !disciplines.has("qlm"));
  const cles = (niveaux, competences = []) => disciplinesAProposer(niveaux, competences).map(({ k: cle }) => cle);
  egal(cles(["CP"]).includes("qlm"), false);
  egal(cles(["CP"], [{ disc: "qlm" }]).includes("qlm"), true, "des compétences y sont déjà");
  egal(cles(["CE1"]).includes("qlm"), true);
  egal(
    PROG_TOUT.some(({ id }) => id === "sc-v4"),
    false,
    "un objectif du CE1 ne se propose plus au CP"
  );
  egal(
    PROG_PAR_ID["sc-v4"].titre,
    "Identifier le régime alimentaire d'animaux.",
    "une compétence reliée garde son lien"
  );
});
bloc("classeur Excel : les noms d'avant se lisent, les nouveaux aussi", () => {
  egal(
    ["Sciences", "Sciences et technologie", "Histoire-géographie", "Histoire et géographie"].map(colonneAppreciation),
    ["sciences", "sciences", "hg", "hg"]
  );
});
bloc("la banque dit quand un programme ne s'applique pas encore", () => {
  const liste = (niveaux, discipline) =>
    PROG_TOUT.filter(attendu => niveaux.includes(attendu.n) && attendu.discipline === discipline);
  egal(rentreeDesAttendus(liste(["CE1"], "eps"), 2026), "CE1 : programme de 2026, appliqué à la rentrée 2027.");
  egal(
    rentreeDesAttendus(liste(["CE1", "CE2", "CM1", "CM2"], "anglais"), 2026),
    "CE1, CE2 et CM2 : programme de 2026, appliqué à la rentrée 2027."
  );
  egal(rentreeDesAttendus(liste(["CP", "CM1"], "sciences"), 2026), "", "CP et CM1 : déjà appliqué");
  egal(rentreeDesAttendus(liste(["CE1", "CM2"], "maths"), 2026), "", "maths : déjà appliqué");
  egal(rentreeDesAttendus(liste(["CE1"], "eps"), 2027), "", "après la rentrée 2027, plus rien à dire");
});
bloc("maths : les attendus ajoutés gardent les identifiants d'avant", () => {
  egal(PROG_PAR_ID["cm1-ma44"].titre, "Recueillir des données et les présenter dans un tableau ou un diagramme.");
  egal(
    ["ce1-ma52", "cm1-ma47", "cm1-ma51", "cm1-ma53", "cm2-ma35", "cm2-ma40", "cm2-ma43"].map(id => PROG_PAR_ID[id].dom),
    [
      "Nombres entiers (jusqu'à 1 000)",
      "Probabilités",
      "Proportionnalité",
      "Espace et géométrie",
      "Probabilités",
      "Proportionnalité",
      "Calcul mental",
    ]
  );
});
