// couvre: rituels/rituel-nombre.js rituels/rituel-date.js rituels/fleur-des-nombres.js outils/numeration-aides.js
// couvre: rituels/progression-banque.js rituels/calculs-cp-bo.js rituels/calculs-tables-decimaux.js rituels/problemes-enonces-comparaisons.js
/* Les phrases que les rituels montrent aux élèves : un nombre décimal se lit juste, un nom s'accorde avec son nombre, le
   rang du jour ne dépend pas de l'heure. Ces essais lisent les phrases, ils ne se contentent pas de les fabriquer. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import "../../src/rituels/rituels-registre.js";
import "../../src/rituels/progression.js";
import { FLR_PETALES } from "../../src/rituels/fleur-des-nombres.js";
import { nombreChoisi } from "../../src/rituels/fleur-tirage.js";
import { ENONCES, contexteEnonce } from "../../src/rituels/problemes-enonces.js";
import { PB_OBJETS } from "../../src/rituels/problemes-donnees.js";
import { RIT_ANNEE, RIT_CALCULS, RIT_PROBLEMES } from "../../src/rituels/progression-banque.js";
import { RitProblemes } from "../../src/rituels/progression-problemes.js";
import { DATE_CARTES } from "../../src/rituels/rituel-date.js";
import { NB_CARTES, RitNombre } from "../../src/rituels/rituel-nombre.js";

/** Le texte lu à l'écran : sans balises, les deux signes d'ordre écrits en clair, les espaces insécables en espaces. */
const texteLu = texte =>
  String(texte)
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/[\u00a0\u202f]/g, " ");
/** Ce qui suit « 1 » ou « 0 » au pluriel (« 1 dizaines »), dans un texte lu ; rien si tout est accordé. */
const malAccorde = texte => texteLu(texte).match(/(?<![\d,.] ?)\b0*[01] (?!mois\b|fois\b|puis\b)[a-zéèêà]+[sx]\b/)?.[0];
/** Les questions et réponses d'un nombre décimal, au cours moyen, en fin d'année : question → réponse. */
const reponsesDuDecimal = nombre =>
  Object.fromEntries(
    RitNombre.cartes(nombre, { niveau: "CM2", periode: 5, max: 1000 }).map(carte => [
      carte.question,
      texteLu(carte.reponse),
    ])
  );

bloc("nombre décimal du jour : lu en lettres avec ses rangs, jusqu'aux millièmes", () => {
  const lectures = {
    82.1: "quatre-vingt-deux unités et un dixième ou quatre-vingt-deux virgule un",
    3.05: "trois unités et cinq centièmes ou trois virgule zéro cinq",
    69.1: "soixante-neuf unités et un dixième ou soixante-neuf virgule un",
    1.35: "une unité et trente-cinq centièmes ou un virgule trente-cinq",
    21.5: "vingt-et-une unités et cinq dixièmes ou vingt-et-un virgule cinq",
    0.999: "neuf-cent-quatre-vingt-dix-neuf millièmes ou zéro virgule neuf-cent-quatre-vingt-dix-neuf",
  };
  for (const [nombre, attendu] of Object.entries(lectures))
    egal(reponsesDuDecimal(+nombre)["Écris-le en lettres"], attendu, nombre);
});
bloc("nombre décimal du jour : parties, fraction, dixièmes, × 10 et ÷ 10 parlent du même nombre", () => {
  const attendus = {
    82.1: ["82 et 1 dixième", "821/10", "1", "821 et 8,21"],
    3.05: ["3 et 5 centièmes", "305/100", "0", "30,5 et 0,305"],
    0.999: ["0 et 999 millièmes", "999/1000", "9", "9,99 et 0,0999"],
    8.3: ["8 et 3 dixièmes", "83/10", "3", "83 et 0,83"],
  };
  for (const [nombre, [parties, fraction, dixiemes, dix]] of Object.entries(attendus)) {
    const reponses = reponsesDuDecimal(+nombre);
    egal(reponses["Partie entière, partie décimale"], parties, nombre);
    egal(reponses["En fraction décimale"], fraction, nombre);
    egal(reponses["Le chiffre des dixièmes"], dixiemes, nombre);
    egal(reponses["× 10 et ÷ 10"], dix, nombre);
  }
});
bloc("nombre décimal du jour : juste pour chaque nombre que les périodes peuvent tirer", () => {
  // une décimale (périodes 2 et 3), puis deux (périodes 4 et 5) : les nombres entiers ont d'autres questions
  for (const denominateur of [10, 100])
    for (let numerateur = 11; numerateur <= 999; numerateur++) {
      const nombre = numerateur / denominateur;
      if (Number.isInteger(nombre)) continue;
      const reponses = reponsesDuDecimal(nombre),
        [haut, bas] = reponses["En fraction décimale"].split("/").map(Number);
      egal(haut / bas, nombre, "la fraction vaut le nombre");
      egal(reponses["Le chiffre des dixièmes"], nombre.toFixed(2).split(".")[1][0], String(nombre));
      egal(malAccorde(reponses["Partie entière, partie décimale"]), undefined);
    }
});
bloc("calcul mental : chaque explication est accordée (« 1 dizaine », « 1 groupe de 10 »)", () => {
  const fautes = new Map();
  // « Choisir une stratégie » lit les réglages : sans réglage, elle tire parmi les objectifs du niveau
  Store.memoire.prefs = {};
  for (const [objectif, { generateur }] of Object.entries(RIT_CALCULS))
    for (const [niveau, annee] of Object.entries(RIT_ANNEE))
      for (const max of new Set(annee.n))
        for (let k = 0; k < 60; k++) {
          const carte = generateur({ niveau, periode: 5, max, pbMax: max, tables: [2, 5, 10] });
          const faute = malAccorde(`${carte.question} ; ${carte.explication}`);
          if (faute) fautes.set(objectif, faute);
        }
  egal([...fautes], []);
});
bloc("nombre du jour et fleur des nombres : chaque réponse est accordée", () => {
  const nombres = [0, 1, 7, 10, 11, 14, 21, 100, 101, 110, 199, 1001, 1100, 21001, 1001001, 1234567, 1000000000];
  const fautes = [];
  for (const nombre of nombres) {
    for (const [question, fabrique] of Object.entries(NB_CARTES)) {
      const faute = malAccorde(fabrique(nombre)?.[1] ?? "");
      if (faute) fautes.push([question, nombre, faute]);
    }
    // les pétales dessinés (doigts, dés, matériel) n'écrivent rien : seuls les pétales de texte se lisent
    for (const petale of ["unites", "lettres", "classes"]) {
      const faute = malAccorde(FLR_PETALES[petale].h(nombre, 0));
      if (faute) fautes.push([petale, nombre, faute]);
    }
  }
  egal(fautes, []);
  egal(texteLu(FLR_PETALES.lettresDec.h(1.5, 1)), "une unité et cinq dixièmes");
});
bloc("fleur des nombres : l'encadrement est vrai, même pour une dizaine entière", () => {
  /** Relit une ligne « 30 ≤ 30 < 40 » et la calcule : « ≤ » d'abord, « < » ensuite. @param {string} ligne */
  const verifierLigne = ligne => {
    const [bas, premier, nombre, second, haut] = texteLu(ligne)
      .replace(/(\d) (?=\d{3})/g, "$1")
      .replace(/,/g, ".")
      .split(" ");
    egal([premier, second], ["≤", "<"], texteLu(ligne));
    vrai(+bas <= +nombre && +nombre < +haut, texteLu(ligne));
  };
  for (const nombre of [30, 34, 100, 340, 1200, 1234, 45000]) verifierLigne(FLR_PETALES.encadre.h(nombre, 0));
  for (const nombre of [3.5, 3.52, 32.3, 5, 0.07, 8.2])
    FLR_PETALES.encadreDec.h(nombre, 2).split("<br>").forEach(verifierLigne);
  egal(nombreChoisi("0,9996"), { n: 1, decimales: 0 }, "arrondi au millième avant tout");
  egal(nombreChoisi("2,50"), { n: 2.5, decimales: 2 });
  egal(nombreChoisi("8,35189"), { n: 8.352, decimales: 3 });
});
bloc("problèmes : énoncé, réponse et vérification sont accordés, même avec de petits nombres", () => {
  const fautes = new Map();
  /** Relit chaque texte d'un problème, schémas compris. @param {string} type @param {any} valeur */
  const relire = (type, valeur) => {
    if (typeof valeur === "string") {
      const faute = malAccorde(valeur);
      if (faute) fautes.set(type, valeur);
    } else if (valeur && typeof valeur === "object") Object.values(valeur).forEach(contenu => relire(type, contenu));
  };
  for (const [type, fabrique] of Object.entries(ENONCES))
    for (const objet of PB_OBJETS)
      for (const max of [5, 20])
        for (let k = 0; k < 5; k++) relire(type, fabrique(contexteEnonce("Léa", "Tom", objet, max)));
  for (const type of Object.keys(RIT_PROBLEMES)) for (let k = 0; k < 30; k++) relire(type, RitProblemes.tirerUn(type));
  egal([...fautes], []);
});
bloc("problème « chercher l'écart » : la question se dit en français", () => {
  const texte = texteLu(ENONCES.compEcart(contexteEnonce("Léa", "Tom", PB_OBJETS[0], 20)).texte);
  vrai(/Combien (de |d')\S+( \S+)* a Tom de plus que Léa \?$/.test(texte), texte);
});
bloc("date du jour : le rang dans l'année ne dépend ni de l'heure ni de l'heure d'été", () => {
  const rang = (...date) => texteLu(DATE_CARTES.jourAn(new Date(...date))[1]);
  egal(rang(2026, 0, 1, 8), "le 1er jour");
  egal(rang(2026, 0, 1, 15), "le 1er jour", "l'après-midi du 1er janvier");
  egal(rang(2026, 11, 27, 8), "le 361e jour");
  egal(rang(2026, 11, 27, 16, 30), "le 361e jour", "l'après-midi aussi");
  egal(rang(2027, 5, 15, 0, 10), "le 166e jour", "à l'heure d'été");
  egal(rang(2028, 11, 31, 23, 59), "le 366e jour", "année bissextile");
});
bloc("date du jour : le premier du mois se dit « 1er » dans chaque réponse", () => {
  egal(DATE_CARTES.auj(new Date(2027, 1, 1))[1], "lundi 1er février 2027");
  egal(DATE_CARTES.semaine(new Date(2027, 0, 25))[1], "lundi 1er février");
  egal(DATE_CARTES.trente(new Date(2027, 0, 2))[1], "1er février 2027");
});
