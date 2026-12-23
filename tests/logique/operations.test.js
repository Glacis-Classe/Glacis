// couvre: tableaux/operations-illustration.js tableaux/operations-posees.js
/* Illustration des opérations (tableaux/operations-illustration.js) avec le modèle que construisent les opérations
   posées (tableaux/operations-posees.js) : cubes, barres, plaques et gros cubes qui suivent chaque étape de l'addition
   et des deux soustractions (nombres entiers jusqu'à 9 999). Le dessin se vérifie sur la valeur du modèle et en
   comptant les pièces dessinées ; son aspect reste vérifié dans le navigateur (operations_tableaux). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Poser } from "../../src/tableaux/operations-posees.js";
import { Illus } from "../../src/tableaux/operations-illustration.js";

const valeur = (colonnes, chiffreDe) => colonnes.reduce((total, colonne, j) => total + chiffreDe(colonne) * 10 ** j, 0);
/* chaque pièce dessinée est un groupe <g> ou <g opacity…> (Illus : bloc) */
const pieces = dessin => (dessin.match(/<g[ >]/g) || []).length;
/** Pièces d'une colonne d'addition : les deux nombres, puis le résultat (dizaine échangée comprise) ou la retenue. */
const piecesDeLAddition = colonne => {
  const nombres = colonne.premier + colonne.second;
  if (colonne.resultat != null) return nombres + colonne.resultat + (colonne.ech ? 10 : 0);
  return nombres + (colonne.ret ? 1 : 0);
};
/** Pièces à dessiner dans une colonne, selon le type d'opération du modèle. */
const PIECES_DE_LA_COLONNE = {
  add: piecesDeLAddition,
  cas: ({ n, casse }) => n + casse,
  comp: ({ haut, bas }) => haut + bas,
};
const attendu = modele =>
  modele.colonnes.reduce((total, colonne) => total + PIECES_DE_LA_COLONNE[modele.type](colonne), 0);
/** Un dessin complet : aucune valeur manquante, un cadre, autant de groupes ouverts que fermés. */
const sain = (dessin, message) => {
  vrai(!/NaN|undefined|null|Infinity/.test(dessin), message + " : valeur manquante dans le dessin");
  const cadre = dessin.match(/^<svg viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  vrai(cadre && +cadre[1] > 0 && +cadre[2] > 0, message + " : cadre du dessin");
  egal((dessin.match(/<g[ >]/g) || []).length, (dessin.match(/<\/g>/g) || []).length, message + " : groupes fermés");
};
let germe = 7;
const hasard = n => (germe = (germe * 1103515245 + 12345) % 2147483648) % n;
/** Couples de nombres à essayer : des cas choisis, puis 250 tirés au hasard ; `sous` : le premier est le plus grand. */
const paires = sous => {
  const couples = [
    [478, 356],
    [999, 1],
    [1000, 1],
    [503, 278],
    [5, 4],
    [9000, 8999],
    [4321, 1234],
  ];
  for (let i = 0; i < 250; i++) {
    let premier = 1 + hasard(9999),
      second = 1 + hasard(9999);
    if (sous && second > premier) [premier, second] = [second, premier];
    if (!sous && premier + second > 9999) continue;
    couples.push([premier, second]);
  }
  return sous
    ? couples.filter(([premier, second]) => premier >= second)
    : couples.filter(([premier, second]) => premier + second <= 9999);
};
/** Pose chaque couple avec la méthode donnée, contrôle le dessin de chaque étape, puis donne à `final` le départ et la fin. */
function parcourir(methode, type, final) {
  let n = 0;
  for (const [premier, second] of paires(type !== "add")) {
    const pose = Poser[methode](String(premier), String(second)),
      message = `${premier} ${type} ${second}`,
      illustration = pose.ill;
    vrai(illustration.init, message + " : illustration construite");
    egal(illustration.init.type, type, message);
    egal(illustration.etats.length, pose.etapes.length, message + " : un dessin par étape");
    for (const [k, etat] of [illustration.init, ...illustration.etats].entries()) {
      const dessin = Illus.svg(etat);
      sain(dessin, `${message}, étape ${k}`);
      egal(pieces(dessin), attendu(etat), `${message}, étape ${k} : pièces dessinées`);
    }
    final(illustration.init, illustration.etats.at(-1), premier, second, message);
    n++;
  }
  vrai(n > 100, "assez d'opérations essayées : " + n);
}
bloc("addition : le résultat dessiné vaut la somme", () =>
  parcourir("addition", "add", (depart, fin, premier, second, message) => {
    egal(
      valeur(depart.colonnes, colonne => colonne.premier),
      premier,
      message + " : 1er nombre"
    );
    egal(
      valeur(depart.colonnes, colonne => colonne.second),
      second,
      message + " : 2e nombre"
    );
    egal(
      valeur(fin.colonnes, colonne => colonne.resultat ?? 0),
      premier + second,
      message + " : résultat"
    );
  })
);
bloc("soustraction par dégroupement : rien ne se perd en cassant, il reste la différence", () =>
  parcourir("cassage", "cas", (depart, fin, premier, second, message) => {
    egal(
      valeur(depart.colonnes, colonne => colonne.n),
      premier,
      message + " : nombre de départ"
    );
    egal(
      valeur(depart.colonnes, colonne => colonne.bas),
      second,
      message + " : nombre à enlever"
    );
    egal(
      valeur(fin.colonnes, colonne => colonne.n),
      premier,
      message + " : après les dégroupements, le nombre est le même"
    );
    fin.colonnes.forEach((colonne, j) => {
      vrai(
        colonne.fait && colonne.enleve === colonne.bas && colonne.n >= colonne.enleve,
        `${message}, rang ${j} : on enlève ce qui est demandé`
      );
    });
    egal(
      valeur(fin.colonnes, colonne => colonne.n - colonne.enleve),
      premier - second,
      message + " : différence"
    );
  })
);
bloc("soustraction par compensation : on ajoute autant en haut qu'en bas", () =>
  parcourir("compensation", "comp", (depart, fin, premier, second, message) => {
    egal(
      valeur(depart.colonnes, colonne => colonne.haut),
      premier,
      message + " : nombre du haut"
    );
    egal(
      valeur(depart.colonnes, colonne => colonne.bas),
      second,
      message + " : nombre du bas"
    );
    fin.colonnes.forEach((colonne, j) => {
      if (colonne.plusH)
        egal(fin.colonnes[j + 1]?.plusB, 1, `${message}, rang ${j} : 10 en haut, 1 en bas au rang suivant`);
      vrai(colonne.haut >= colonne.bas, `${message}, rang ${j}`);
    });
    egal(
      valeur(fin.colonnes, colonne => colonne.haut - colonne.bas),
      premier - second,
      message + " : différence"
    );
  })
);
bloc("au-delà de 9 999 ou avec des décimaux : pas d'illustration", () => {
  egal(Poser.addition("9999", "1").ill.init, null);
  egal(Poser.addition("12,5", "3").ill.init, null);
  egal(Poser.cassage("12345", "2").ill.init, null);
});
