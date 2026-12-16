/* Nombres en lettres, en orthographe rectifiée : « soixante-et-onze », « quatre-vingts », « deux-cent-mille ».
   Couche : socle (coeur/), sans dépendance : les outils (horloge, thermomètre, fractions, numération) et les rituels
   (nombre du jour, fleur des nombres) écrivent tous un nombre en lettres par ce module.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : les deux fonctions s'appellent l'une l'autre (enLettres(n) renvoie vers nombreEnLettres au-delà de
   999, qui découpe en milliards, millions et milliers), donc elles vivent ensemble dans un seul module. */
/** Les nombres de zéro à seize, qui ont chacun leur mot (au-delà, on compose : « dix-sept », « vingt-et-un »). */
const PETITS_NOMBRES = [
  "zéro",
  "un",
  "deux",
  "trois",
  "quatre",
  "cinq",
  "six",
  "sept",
  "huit",
  "neuf",
  "dix",
  "onze",
  "douze",
  "treize",
  "quatorze",
  "quinze",
  "seize",
];
/**
 * Un nombre entier en toutes lettres, tous les mots d'un même nombre reliés par des traits d'union (« six-cent-trente-cinq »).
 * @param {number} n le nombre (négatif : « moins … » ; 1000 et plus : voir nombreEnLettres)
 * @param {boolean} [feminin] au féminin (« vingt-et-une heures »)
 * @returns {string}
 */
function enLettres(n, feminin = false) {
  const auFeminin = (/** @type {string} */ mot) => (feminin ? mot.replace(/(^|[ -])un$/, "$1une") : mot);
  if (n < 0) return "moins " + enLettres(-n, feminin);
  if (!Number.isFinite(n)) return String(n);
  if (n >= 1000) return nombreEnLettres(Math.floor(n));
  if (n < 17) return auFeminin(PETITS_NOMBRES[n]);
  if (n < 20) return "dix-" + PETITS_NOMBRES[n - 10];
  if (n < 70) return deVingtASoixanteNeuf(n, auFeminin);
  if (n < 80) return n === 71 ? "soixante-et-onze" : "soixante-" + enLettres(n - 60);
  if (n < 100) return n === 80 ? "quatre-vingts" : "quatre-vingt-" + enLettres(n - 80, feminin);
  const centaines = Math.floor(n / 100),
    reste = n % 100;
  // « cent », « deux-cents » (avec s s'il n'y a rien après), « deux-cent-trois »
  const pluriel = reste ? "" : "s";
  const cent = centaines === 1 ? "cent" : PETITS_NOMBRES[centaines] + "-cent" + pluriel;
  return cent + (reste ? "-" + enLettres(reste, feminin) : "");
}
/** De 20 à 69 : la dizaine, puis « -et-un » ou « -deux »… (« un » s'accorde au féminin).
 *  @param {number} n @param {(mot: string) => string} auFeminin */
function deVingtASoixanteNeuf(n, auFeminin) {
  const dizaine = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"][Math.floor(n / 10)],
    unite = n % 10;
  if (unite === 0) return dizaine;
  return unite === 1 ? auFeminin(dizaine + "-et-un") : dizaine + "-" + PETITS_NOMBRES[unite];
}
/**
 * Un nombre entier en toutes lettres, jusqu'aux milliards (orthographe rectifiée : « mille-deux-cent-trente-quatre » ;
 * « million » et « milliard » sont des noms, ils restent séparés par une espace).
 * @param {number} n le nombre (entier, positif)
 * @returns {string}
 */
function nombreEnLettres(n) {
  if (n < 1000) return enLettres(n);
  const milliards = Math.floor(n / 1e9),
    millions = Math.floor(n / 1e6) % 1000,
    milliers = Math.floor(n / 1000) % 1000,
    reste = n % 1000,
    morceaux = [];
  if (milliards)
    morceaux.push((milliards === 1 ? "un" : enLettres(milliards)) + " milliard" + (milliards > 1 ? "s" : ""));
  if (millions) morceaux.push((millions === 1 ? "un" : enLettres(millions)) + " million" + (millions > 1 ? "s" : ""));
  const bas = [];
  if (milliers) bas.push(milliers === 1 ? "mille" : enLettres(milliers).replace(/(cent|vingt)s$/, "$1") + "-mille");
  if (reste) bas.push(enLettres(reste));
  if (bas.length) morceaux.push(bas.join("-"));
  return morceaux.join(" ");
}

export { enLettres, nombreEnLettres };
