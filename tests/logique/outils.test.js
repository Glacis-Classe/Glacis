// couvre: coeur/nombres-en-lettres.js outils/numeration-noms.js outils/numeration-aides.js
/* Outils : la logique sans écran. Nombres en lettres (orthographe rectifiée, décision D1), noms des
   rangs de la numération, format français des nombres (droite graduée), phrase de l'heure (horloge), cases significatives
   du tableau de conversion. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Prefs } from "../../src/coeur/preferences.js";
import { enLettres } from "../../src/coeur/nombres-en-lettres.js";
import { rangAuSingulier, rangAvecArticle } from "../../src/outils/numeration-noms.js";
import { Horloge } from "../../src/outils/horloge.js";
import { Conversion } from "../../src/outils/conversion.js";
import { aidesHtml } from "../../src/outils/numeration-aides.js";
import { nombreEcritEnFrancais } from "../../src/outils/droite-graduee-nombres.js";

bloc("nombres en lettres : de 0 à 99", () => {
  const att = {
    0: "zéro",
    1: "un",
    16: "seize",
    17: "dix-sept",
    21: "vingt-et-un",
    22: "vingt-deux",
    31: "trente-et-un",
    61: "soixante-et-un",
    70: "soixante-dix",
    71: "soixante-et-onze",
    77: "soixante-dix-sept",
    80: "quatre-vingts",
    81: "quatre-vingt-un",
    91: "quatre-vingt-onze",
    99: "quatre-vingt-dix-neuf",
  };
  for (const [n, mots] of Object.entries(att)) egal(enLettres(+n), mots, String(n));
});
bloc("nombres en lettres : centaines, mille, millions", () => {
  const att = {
    100: "cent",
    101: "cent-un",
    200: "deux-cents",
    201: "deux-cent-un",
    280: "deux-cent-quatre-vingts",
    635: "six-cent-trente-cinq",
    1000: "mille",
    1100: "mille-cent",
    2026: "deux-mille-vingt-six",
    80000: "quatre-vingt-mille",
    200000: "deux-cent-mille",
    1000000: "un million",
    1234567: "un million deux-cent-trente-quatre-mille-cinq-cent-soixante-sept",
    2000000: "deux millions",
    3200000: "trois millions deux-cent-mille",
  };
  for (const [n, mots] of Object.entries(att)) egal(enLettres(+n), mots, String(n));
});
bloc("nombres en lettres : négatifs et féminin", () => {
  egal(enLettres(-1500), "moins mille-cinq-cents");
  egal(enLettres(1, true), "une");
  egal(enLettres(21, true), "vingt-et-une");
  egal(enLettres(81, true), "quatre-vingt-une");
});
bloc("nombres en lettres : de 0 à 999, relié par des traits d'union, sans trait ni espace en trop", () => {
  for (let n = 0; n < 1000; n++) {
    const mots = enLettres(n);
    vrai(mots && mots === mots.trim() && !/ |--|^-|-$/.test(mots), `${n} : « ${mots} »`);
  }
});
bloc("noms des rangs de la numération : « une dizaine », « un millier »", () => {
  egal(rangAuSingulier("dizaines de milliers"), "dizaine de milliers");
  egal(rangAuSingulier("unités"), "unité");
  egal(rangAvecArticle("dizaines"), "une dizaine");
  egal(rangAvecArticle("unités"), "une unité");
  egal(rangAvecArticle("milliers"), "un millier");
});
bloc("format français des nombres de la droite graduée", () => {
  egal(nombreEcritEnFrancais(2.5), "2,5");
  egal(nombreEcritEnFrancais(-3), "−3");
  egal(nombreEcritEnFrancais(0.1 + 0.2), "0,3", "arrondi au millième");
  egal(nombreEcritEnFrancais(1234.5678), "1234,568");
});
bloc("phrase de l'heure : présentation CP et présentation CM", () => {
  Prefs.ecrire({ horloge: { pres: "cp" } });
  egal(Horloge.ecrit(9, 0).mots, "Il est neuf heures.");
  egal(Horloge.ecrit(9, 0).chiffres, "9 h");
  egal(Horloge.ecrit(15, 0).chiffres, "3 h");
  Prefs.ecrire({ horloge: { pres: "cm" } });
  const e = Horloge.ecrit(14, 5);
  egal(e.chiffres, "14 h 05");
  vrai(/deux heures cinq/.test(e.mots), e.mots);
  vrai(/2 h 05 de l'après-midi/.test(e.autre), e.autre);
  egal(Horloge.ecrit(0, 0).chiffres, "0 h 00");
});
bloc("tableau de conversion : un zéro compte s'il tient une place dans le nombre écrit", () => {
  const sig = (chiffres, virgule) => chiffres.map((_, rang) => Conversion.significatif({ chiffres, virgule }, rang));
  egal(sig(["0", "0", "3"], 2), [false, false, true], "zéros avant le premier chiffre non nul : à ignorer");
  egal(
    sig(["", "1", "0", "0", ""], 3),
    [true, true, true, true, true],
    "zéros de l'entier après un chiffre, et celui de l'unité"
  );
  egal(
    sig(["", "2", "0", "5", "0", "0"], 1),
    [true, true, true, true, false, false],
    "décimales : un zéro compte s'il est suivi d'un chiffre non nul"
  );
});
/** Le texte lu à l'écran : sans balises, espaces réduits. */
const texte = html =>
  String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const nombre = (entS, decS = "") => ({ ent: +entS, entS, decS });
bloc("aides de numération : 1 234 lu, en unités, décomposé", () => {
  const h = texte(aidesHtml(nombre("1234"), new Set(["lire", "unites", "decomp", "combien"]), "CE1"));
  for (const phrase of [
    "1 234 se lit : mille-deux-cent-trente-quatre",
    "1 234 = 1 millier, 2 centaines, 3 dizaines et 4 unités",
    "1 234 = 1 000 + 200 + 30 + 4",
    "(1 × 1 000) + (2 × 100) + (3 × 10) + (4 × 1)",
    "nombre de dizaines : 123",
    "nombre de centaines : 12",
    "nombre de milliers : 1",
  ])
    vrai(h.includes(phrase), `« ${phrase} » absent de : ${h}`);
});
bloc("aides de numération : en GS et CP, pas de décomposition en produits ; dès le CE1, oui", () => {
  for (const niveau of ["GS", "CP"]) {
    const h = texte(aidesHtml(nombre("34"), new Set(["decomp"]), niveau));
    egal(h, "34 = 30 + 4", niveau);
  }
  egal(texte(aidesHtml(nombre("34"), new Set(["decomp"]), "CE1")), "34 = 30 + 4 34 = (3 × 10) + (4 × 1)");
});
bloc("aides de numération : aucune aide demandée, rien", () =>
  egal(String(aidesHtml(nombre("5"), new Set(), "CP")), "")
);
