/* Contrôles croisés (tests/logique/recoupements.mjs) : d'abord sur le dépôt, puis sur de petits programmes fautifs, pour
   être sûr que le contrôle voit toujours les pannes pour lesquelles il a été écrit (un contrôle devenu aveugle resterait
   vert). */
import { bloc, egal, vrai } from "./verifications.mjs";
import {
  attributsAttendusJamaisEcrits,
  classesSansStyle,
  ecartsAdmis,
  relever,
  releverLeDepot,
} from "./recoupements.mjs";

const depot = releverLeDepot();

bloc("recoupements : tout attribut data- que le code attend est écrit quelque part", () => {
  const attendus = Object.values(depot).flatMap(attributsAttendusJamaisEcrits);
  vrai(!attendus.length, "un nom a changé d'un seul côté ? " + attendus.join(" ; "));
});

bloc("recoupements : aucune classe posée sans style ni sélecteur, hors les écarts connus", () => {
  const admis = new Set(ecartsAdmis());
  const trouves = new Set(Object.values(depot).flatMap(classesSansStyle));
  const nouveaux = [...trouves].filter(ecart => !admis.has(ecart));
  vrai(!nouveaux.length, "classe sans règle de style (renommée d'un seul côté ?) : " + nouveaux.join(" ; "));
  const perimes = [...admis].filter(ecart => !trouves.has(ecart));
  vrai(!perimes.length, "lignes à retirer de tests/logique/classes-sans-style.txt : " + perimes.join(" ; "));
});

/* le relevé d'un seul module, écrit en texte, avec la feuille de style donnée */
const releverUnModule = (programme, feuille = "") =>
  relever([
    { chemin: "essai.js", texte: programme },
    { chemin: "essai.css", texte: feuille },
  ]);

bloc("recoupements : un bouton dont l'attribut ne répond plus au clic est signalé", () => {
  const releve = releverUnModule(
    "zone.innerHTML = `<button data-annuler>Fermer</button>`;\n" +
      "zone.onclick = evenement => { const donnees = evenement.target.dataset; if (donnees.x !== undefined) fermer(); };"
  );
  egal(attributsAttendusJamaisEcrits(releve), ["data-x (lu dans essai.js:2)"]);
});

bloc("recoupements : un attribut lu par un paramètre, un sélecteur ou getAttribute est suivi", () => {
  const releve = releverUnModule(
    "const traiter = donnees => donnees.ficheOuverte;\ntraiter(bouton.dataset);\n" +
      "zone.querySelector('[data-rang=\"1\"]'); bouton.getAttribute('data-nom-long');"
  );
  egal(
    attributsAttendusJamaisEcrits(releve)
      .map(phrase => phrase.split(" ")[0])
      .sort(),
    ["data-fiche-ouverte", "data-nom-long", "data-rang"]
  );
});

bloc("recoupements : un attribut écrit par dataset, setAttribute ou un nom fabriqué répond à sa lecture", () => {
  const releve = releverUnModule(
    "bouton.dataset.ficheOuverte = 1; bouton.setAttribute('data-rang', 1);\n" +
      "const noms = ['ouvrir-page']; const attributs = noms.map(nom => `data-${nom}`);\n" +
      "zone.querySelector('[data-fiche-ouverte][data-rang][data-ouvrir-page]');"
  );
  egal(attributsAttendusJamaisEcrits(releve), []);
});

bloc("recoupements : une classe renommée d'un seul côté est signalée, même rangée dans une variable", () => {
  const releve = releverUnModule(
    "const teinte = 'numeroClasse' + (rang % 2);\n" +
      "zone.innerHTML = `<th class=\"${teinte}\"></th><td class=\"case ${choisie ? 'hl' : ''}\"></td>`;\n" +
      "cadre.classList.toggle('coul', vrai);",
    ".numerationSurligne, .case { color: red; }"
  );
  egal(classesSansStyle(releve).sort(), ["essai.js coul", "essai.js hl", "essai.js numeroClasse*"]);
});

bloc(
  "recoupements : une classe stylée, cherchée ou mise en forme par une feuille écrite dans le programme passe",
  () => {
    const releve = releverUnModule(
      'const feuille = `.fiche{margin:0}`;\nzone.innerHTML = `<div class="fiche repere rang-${numero}"></div>`;\n' +
        "zone.querySelector('#liste .repere');",
      ".rang-1 { color: red; }"
    );
    egal(classesSansStyle(releve), []);
  }
);
