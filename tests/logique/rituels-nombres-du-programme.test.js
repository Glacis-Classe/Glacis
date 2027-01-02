// couvre: rituels/nombre-de-la-periode.js rituels/progression-banque.js rituels/progression.js rituels/progression-problemes.js rituels/rituel-nombre.js
/* Les nombres proposés par les rituels, période par période, face au programme (BO du 31 octobre 2024 pour le cycle 2, BO n° 16
   du 17 avril 2025 pour le cours moyen) ; la limite choisie par l'enseignant, l'alternance des entiers et des décimaux au
   cours moyen, la fraction d'une quantité. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { RitFleur } from "../../src/rituels/fleur-des-nombres.js";
import { RitMemo } from "../../src/rituels/garder-imprimer.js";
import { RIT_ANNEE } from "../../src/rituels/progression-banque.js";
import { RitProgression } from "../../src/rituels/progression.js";
import { RitProblemes } from "../../src/rituels/progression-problemes.js";
import { NB_CARTES, NB_CASES, RitNombre } from "../../src/rituels/rituel-nombre.js";

/** Le niveau et la période des rituels ; `configuration` et `rituels` complètent les réglages. */
const regler = (niveau, periode, configuration = {}, rituels = {}) => {
  RitMemo.memoire = {};
  Store.memoire.prefs = {
    rituels: { niveau, progression: { [niveau]: { periodeFixe: true, periode, ...configuration } }, ...rituels },
  };
};
/** Un nombre du jour neuf, à chaque appel. */
const nouveauNombre = () => {
  RitMemo.oublier("nombre");
  return RitNombre.preparer();
};
const plusieurs = (n, tirer) => Array.from({ length: n }, tirer);
/** Les noms des questions posées sur un nombre. */
const questionsPosees = nombre => RitNombre.cartes(nombre).map(carte => carte.k);

bloc("plus grands nombres : ce que le programme demande « au plus tard », et jamais plus que l'année", () => {
  const nombres = Object.fromEntries(Object.entries(RIT_ANNEE).map(([niveau, annee]) => [niveau, annee.n]));
  egal(nombres.GS, [5, 6, 8, 10, 10], "la grande section ne change pas");
  egal(nombres.CP.slice(1), [59, 100, 100, 100], "CP : 59 en période 2, 100 en période 3");
  vrai(
    nombres.CE1[0] > 100 && nombres.CE1[1] === 1000 && nombres.CE1[4] === 1000,
    "CE1 : la centaine en période 1, mille en période 2"
  );
  vrai(
    nombres.CE2[0] > 1000 && nombres.CE2[1] === 10000 && nombres.CE2[4] === 10000,
    "CE2 : au-delà de mille, puis 10 000 en période 2"
  );
  egal(nombres.CM1.slice(0, 2), [9999, 9999], "CM1 : quatre chiffres au plus en périodes 1 et 2");
  egal(nombres.CM1[4], 999999);
  egal(nombres.CM2.slice(0, 2), [999999, 999999], "CM2 : six chiffres au plus en périodes 1 et 2");
  egal(nombres.CM2[4], 999999999);
});
bloc("nombre du jour : de 1 au plus grand nombre de la période, et le plus grand peut sortir", () => {
  for (const [niveau, periode, plusGrand] of [
    ["CP", 2, 59],
    ["CP", 3, 100],
  ]) {
    regler(niveau, periode);
    const nombres = plusieurs(3000, () => nouveauNombre().n);
    egal([Math.min(...nombres), Math.max(...nombres)], [1, plusGrand], `${niveau} P${periode}`);
  }
});
bloc("la limite choisie par l'enseignant vaut aussi pour le nombre du jour et la fleur", () => {
  regler("CP", 3, { limite: 30 });
  egal(Math.max(...plusieurs(600, () => nouveauNombre().n)), 30, "nombre du jour");
  egal(Math.max(...plusieurs(600, () => RitFleur.tirer().n)), 30, "fleur");
  regler("CM1", 3, { limite: 50 });
  vrai(
    plusieurs(400, () => nouveauNombre().n).every(nombre => nombre > 0 && nombre <= 50),
    "CM1 : entiers et décimaux"
  );
});
bloc("changer la limite fait tirer un autre nombre ; une série gardée, un nombre choisi restent", () => {
  regler("CP", 3);
  const avant = nouveauNombre();
  egal(RitNombre.preparer(), avant, "même nombre tant que rien ne change");
  RitMemo.verrouiller("nombre", true);
  RitProgression.modifier(configuration => (configuration.limite = 5));
  egal(RitNombre.preparer(), avant, "la série gardée ne dépend pas de la limite");
  RitMemo.verrouiller("nombre", false);
  vrai(RitNombre.preparer().n <= 5, "la limite s'applique dès que la série est libérée");
  regler("CP", 3, { limite: 30 }, { sourceDuNombre: "choisi", nombreChoisi: "87" });
  egal(RitNombre.preparer().n, 87, "le nombre choisi passe avant la limite");
});
bloc("cours moyen : grands entiers et décimaux alternent dès la période 2", () => {
  for (const niveau of ["CM1", "CM2"])
    for (const periode of [2, 3, 4, 5]) {
      regler(niveau, periode);
      const tirages = plusieurs(200, nouveauNombre),
        decimaux = tirages.map(tirage => !Number.isInteger(tirage.n));
      vrai(
        decimaux.every((decimal, rang) => rang === 0 || decimal !== decimaux[rang - 1]),
        `${niveau} P${periode} : un sur deux`
      );
      for (const { n, decimales } of tirages) {
        egal((String(n).split(".")[1] || "").length, decimales, `décimales de ${n}`);
        if (Number.isInteger(n)) vrai(n >= 1000 && n <= RIT_ANNEE[niveau].n[periode - 1], `${niveau} P${periode} ${n}`);
      }
    }
  regler("CM1", 1);
  vrai(
    plusieurs(50, nouveauNombre).every(tirage => Number.isInteger(tirage.n)),
    "période 1 : des entiers"
  );
});
bloc("cours moyen : les questions sur les classes, l'arrondi au millier et les multiples sortent", () => {
  const sorties = (niveau, periode) => {
    regler(niveau, periode);
    return new Set(plusieurs(20, nouveauNombre).flatMap(tirage => questionsPosees(tirage.n)));
  };
  vrai(sorties("CM1", 2).has("classes"), "CM1 P2 : lire par classes");
  vrai(sorties("CM1", 4).has("mult"), "CM1 P4 : multiples");
  for (const question of ["classes", "arrM", "mult"]) vrai(sorties("CM2", 4).has(question), `CM2 P4 : ${question}`);
});
bloc("nombre du jour : la somme des centaines, dizaines et unités fait le nombre, même au-delà de mille", () => {
  for (const nombre of [7, 100, 345, 1000, 1234, 9999]) {
    const [centaines, dizaines, unites] = NB_CARTES.cdu(nombre)[1].match(/\d+/g).map(Number);
    egal(centaines * 100 + dizaines * 10 + unites, nombre);
  }
  regler("CE2", 1);
  const encadre = RitNombre.encadres(RitProgression.contexte(), false, 1234).find(
    ({ cases }) => cases === NB_CASES.cdu
  );
  egal(encadre.reponses, [12, 3, 4], "le corrigé du plan dit la même chose");
});
bloc("nombre du jour : pas de dessin en barres de dix quand il en faudrait plus de dix", () => {
  regler("CP", 3);
  vrai(questionsPosees(100).includes("dessin"), "100 : dix barres");
  vrai(!questionsPosees(110).includes("dessin"), "110 : onze barres");
});
bloc("fleur : en période 2 au CP, un nombre au-delà de 20 se montre avec les dizaines", () => {
  regler("CP", 2);
  vrai(RitFleur.petales({ n: 14, decimales: 0 }).includes("collection"), "14 : une collection");
  const petales = RitFleur.petales({ n: 47, decimales: 0 });
  vrai(petales.includes("materiel") && petales.length >= 5, petales.join());
});
bloc("fraction d'une quantité : ni au CE1 ni au CE2, une part au CM1, plusieurs au CM2", () => {
  for (const niveau of ["CP", "CE1", "CE2"])
    vrai(!RIT_ANNEE[niveau].problemes.flat().includes("fraction"), `pas au ${niveau}`);
  const fractions = niveau => {
    regler(niveau, 2);
    return new Set(plusieurs(200, () => RitProblemes.tirer("fraction").texte.match(/\d+\/\d+/)[0]));
  };
  egal([...fractions("CM1")].sort(), ["1/2", "1/3", "1/4", "1/5"]);
  egal([...fractions("CM2")].sort(), ["2/3", "2/5", "3/4", "3/5", "4/5"]);
  regler("CE1", 5, { choix: { problemes: "fraction" } });
  egal(RitProgression.objectif("problemes"), "deuxAR", "un ancien choix retombe sur un objectif de la période");
});
