/* Rituels en cartes, socle commun (GS → CM2) : le niveau et le palier de la classe, les couleurs des lignes et des
   questions, les nombres à la française et les représentations du Flash Maths ; la série de cartes (serie-de-cartes.js),
   les cartes et le chronomètre (cartes-des-rituels.js) et les contenus par niveau du Flash Maths et du Mot et phrase du
   jour (rituel-flash.js, rituel-mot.js) ont leur fichier. Trois paliers de différenciation : étayé, attendu, expert.
   Repères : B.O. du 31 octobre 2024 (cycle 2), B.O. n° 16 du 17 avril 2025 (cycle 3).
   Couche : fonctions (rituels/).
   Données : lit les réglages des rituels (section « rituels » des préférences : niveau, palier, séries, par ritPrefs) et y écrit
     la série en cours et les temps choisis (par ritRegler) ; rien ailleurs.
   Accroches : aucune.
   Pourquoi ainsi : réduit à ce que tous les rituels partagent ; chaque rituel a son fichier (rituel-date.js,
     rituel-nombre.js, rituel-fluence.js, rituel-calcul.js, rituel-lecture.js) et le registre des onglets est dans
     rituels-registre.js.
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */

import { nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { coursDouble, NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Profils } from "./profils-niveaux.js";
import { COULEURS_DES_FICHES } from "./rituels-couleurs.js";
import { declarerRepresentations, ritPrefs } from "./rituels.js";

/** Les trois paliers de différenciation (identifiant, nom, consigne) : étayé, attendu, expert. */
const PALIERS = [
  ["etaye", "Avec aide", "Même objectif, avec des appuis"],
  ["attendu", "En autonomie", "Chercher sans aide affichée"],
  ["expert", "Approfondir", "Justifier et comparer dans le même niveau"],
];
/** Le niveau des rituels (GS → CM2) : celui du profil actif en cours double, sinon celui des réglages, sinon le premier niveau de la classe.
 * @returns {string}
 */
const ritNiveau = () => {
  if (coursDouble()) return Profils.actif();
  const niveauChoisi = ritPrefs().niveau;
  return NIVEAUX.includes(/** @type {string} */ (niveauChoisi))
    ? /** @type {string} */ (niveauChoisi)
    : niveauxClasse()[0] || "CP";
};
/** Le palier de différenciation choisi (« etaye », « attendu » ou « expert »).
 * @returns {string}
 */
const ritPalier = () => ritPrefs().palier || "attendu";
/** Le rang du niveau des rituels dans la liste GS → CM2. */
const rIdx = () => Math.max(0, NIVEAUX.indexOf(ritNiveau()));
/** Un nombre écrit à la française (séparateur de milliers au-delà de 9 999, virgule décimale, trois décimales au plus) ; autre chose qu'un nombre : rendu tel quel.
 * @param {number|string} x
 * @returns {string}
 */
const nombreALaFrancaise = x => {
  if (typeof x !== "number") return x;
  if (!Number.isInteger(x)) return x.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
  return Math.abs(x) >= 10000 ? x.toLocaleString("fr-FR") : String(x);
};
/* Les aides et l'approfondissement ne changent pas de classe. */
/** La liste d'un niveau selon le palier : « avec aide », seulement les premiers éléments (au moins un) ; sinon la liste entière.
 * @template T
 * @param {Record<string, T[]>} parNiveau listes par niveau (GS → CM2)
 * @param {number} [nEtaye=3] nombre d'éléments gardés avec aide
 * @returns {T[]}
 */
function selonPalier(parNiveau, nEtaye = 3) {
  const i = rIdx(),
    liste = parNiveau[NIVEAUX[i]] || [],
    palier = ritPalier();
  if (palier === "etaye") return liste.slice(0, Math.max(nEtaye, 1));
  return liste;
}

/** Une égalité à trou pour premier operateur second = resultat, le trou étant à la position pos ; si le trou n'est pas le résultat, elle est parfois
 * écrite à l'envers (« resultat = premier operateur second »).
 * @param {number} premier
 * @param {string} operateur
 * @param {number} second
 * @param {number} resultat
 * @param {number} position 0, 1 ou 2 : le terme caché
 * @returns {{question: string, reponse: string}} la question et sa réponse */
const egTrou = (premier, operateur, second, resultat, position) => {
  const trou = "<i class='rituelEquationTrou'>…</i>",
    termes = [premier, second, resultat];
  const affiche = (/** @type {number} */ i) => (i === position ? trou : nombreALaFrancaise(termes[i])),
    afficheReponse = (/** @type {number} */ i) =>
      i === position ? `<b>${nombreALaFrancaise(termes[i])}</b>` : nombreALaFrancaise(termes[i]);
  return Math.random() < 0.2 && position !== 2
    ? {
        question: `${affiche(2)} = ${affiche(0)} ${operateur} ${affiche(1)}`,
        reponse: `${afficheReponse(2)} = ${afficheReponse(0)} ${operateur} ${afficheReponse(1)}`,
      }
    : {
        question: `${affiche(0)} ${operateur} ${affiche(1)} = ${affiche(2)}`,
        reponse: `${afficheReponse(0)} ${operateur} ${afficheReponse(1)} = ${afficheReponse(2)}`,
      };
};
/** Les six couleurs claires des lignes et des questions des cartes. */
const RIT_LIGNES = Object.freeze(["#dcebff", "#fff0c4", "#dbf3e0", "#ffe0e9", "#ebe2fb", "#d6f1ef"]);
/* la grille du tableau et du plan : 2 colonnes jusqu'à 4 cartes, 3 jusqu'à 6 et pour 9, 4 jusqu'à 16, 5 jusqu'à 20, puis 6 */
/** Le nombre de colonnes de la grille de n cartes (2 jusqu'à 4, 3 jusqu'à 6 et pour 9, 4 jusqu'à 16, 5 jusqu'à 20, sinon 6).
 * @param {number} n
 * @returns {number}
 */
const ritColonnes = n => {
  if (n <= 4) return Math.min(2, Math.max(1, n));
  if (n <= 6 || n === 9) return 3;
  if (n <= 16) return 4;
  return n <= 20 ? 5 : 6;
};
/* la couleur de la ligne de la carte i, dans une grille de « cols » colonnes ; ou la couleur propre de la question n° k */
/** La couleur de la ligne de la carte i dans une grille de cols colonnes.
 * @param {number} i
 * @param {number} colonnes
 * @returns {string}
 */
const ritCouleurLigne = (i, colonnes) => RIT_LIGNES[Math.floor(i / Math.max(1, colonnes)) % RIT_LIGNES.length];
/** La couleur propre de la question n° k (en partant de 1).
 * @param {number} k
 * @returns {string}
 */
const ritCouleurQuestion = k => RIT_LIGNES[(k - 1) % RIT_LIGNES.length];
/** Les trois couleurs de la réglure Seyès (ciel, herbe, terre). */
const RIT_SEYES = Object.freeze({ ciel: "#dcebff", herbe: "#dbf3e0", terre: "#f3e4d2" });
/** La couleur du repère qui montre le nombre sur la droite graduée de la Lecture flash. */
const COULEURS_DE_LA_DROITE = Object.freeze({ repere: "#d23b3b" });

/* ---------- Flash Maths : nouvelles représentations (les réglages conseillés par niveau sont dans rituel-flash.js) ---------- */
declarerRepresentations({
  lettres: {
    nom: "En lettres",
    max: 999999999,
    html: n => `<div class="rituelNombreEnLettres">${nombreEnLettres(n)}</div>`,
  },
  droite: {
    nom: "Droite graduée",
    max: 9999,
    ok: n => n < 100 || (n < 1000 && n % 10 === 0) || n % 100 === 0,
    html: n => droiteFlash(n),
  },
});
/** Les représentations conseillées pour des nombres jusqu'à max : dé, doigts et collection jusqu'à 10 ; boîte, doigts
 *  et chiffre jusqu'à 20 ; au-delà, lettres, droite graduée et chiffre. @param {number} max */
function representationsConseillees(max) {
  if (max <= 10) return ["de", "doigts", "collection"];
  if (max <= 20) return ["boite", "doigts", "chiffre"];
  return ["lettres", "droite", "chiffre"];
}
/** Le pas de la droite graduée pour un nombre d'au moins 100 : 10 en dessous de 1000, 100 au-delà. @param {number} n */
const pasDeLaDroite = n => (n < 1000 ? 10 : 100);
/** Dessine une droite graduée autour du nombre pour le rituel de lecture flash. @param {number} n */
function droiteFlash(n) {
  const pas = n < 100 ? 1 : pasDeLaDroite(n),
    debut = Math.floor(n / (pas * 10)) * pas * 10,
    fin = debut + pas * 10,
    position = (/** @type {number} */ valeur) => 40 + ((valeur - debut) / (fin - debut)) * 520;
  let dessin = `<line x1="30" x2="570" y1="90" y2="90" stroke="${COULEURS_DES_FICHES.encre}" stroke-width="3"/>`;
  for (let k = 0; k <= 10; k++) {
    const x = position(debut + k * pas);
    dessin += `<line x1="${x}" x2="${x}" y1="${k % 5 ? 80 : 72}" y2="${k % 5 ? 100 : 108}" stroke="${COULEURS_DES_FICHES.encre}" stroke-width="${k % 5 ? 2 : 3}"/>`;
  }
  dessin += `<text x="${position(debut)}" y="140" text-anchor="middle" font-size="30" font-weight="700">${debut}</text><text x="${position(fin)}" y="140" text-anchor="middle" font-size="30" font-weight="700">${fin}</text>`;
  dessin += `<path d="M${position(n)} 70l-12-26h24z" fill="${COULEURS_DE_LA_DROITE.repere}"/>`;
  return `<svg viewBox="0 0 600 160" class="rituelDroiteGraduee">${dessin}</svg>`;
}
/* une représentation n'est proposée que si elle sait montrer ce nombre */

export {
  PALIERS,
  ritNiveau,
  ritPalier,
  nombreALaFrancaise,
  selonPalier,
  egTrou,
  RIT_LIGNES,
  ritColonnes,
  ritCouleurLigne,
  ritCouleurQuestion,
  RIT_SEYES,
  representationsConseillees,
};
