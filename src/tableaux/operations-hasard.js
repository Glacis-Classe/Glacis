/* OPÉRATIONS › le hasard : deux nombres entiers ou décimaux tirés selon les réglages (« 🎲 »), le premier plus grand
   pour une soustraction, une retenue si possible.
   Couche : fonctions (tableaux/). Sorti de operations.js sans rien changer ; tire au hasard, rien de lu ni d'écrit.
   Données : aucune.
   Accroches : aucune. */
/** @typedef {import("./operations.js").ReglagesOperation} ReglagesOperation */
/** @typedef {import("./operations.js").TypeOperation} TypeOperation */

/** Un nombre entier tiré au hasard, de min à max compris. @param {number} min @param {number} max */
const tirerEntre = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
/** Un nombre au hasard qui a ce nombre de chiffres (de 1 à 9 pour un seul chiffre). @param {number} chiffres */
const nombreDeChiffres = chiffres => tirerEntre(chiffres === 1 ? 1 : 10 ** (chiffres - 1), 10 ** chiffres - 1);
/** Le second nombre d'une multiplication ou d'une division : de 2 à 9 pour un seul chiffre. @param {number} chiffres */
const facteurAuHasard = chiffres => (chiffres === 1 ? tirerEntre(2, 9) : nombreDeChiffres(chiffres));
/** Un nombre décimal au hasard : la partie entière, puis k décimales dont la dernière n'est pas 0.
 *  @param {number} chiffres @param {number} k */
function decimalAuHasard(chiffres, k) {
  const entier = chiffres === 1 ? tirerEntre(0, 9) : nombreDeChiffres(chiffres);
  if (!k) return String(entier);
  const decimales = Array.from({ length: k }, (_, i) => (i === k - 1 ? tirerEntre(1, 9) : tirerEntre(0, 9)));
  return `${entier},${decimales.join("")}`;
}
/** Deux nombres décimaux au hasard pour l'opération des réglages (le premier plus grand pour une soustraction).
 *  @param {ReglagesOperation} reglages @returns {[string, string]} */
function decimauxAuHasard(reglages) {
  const decimales = () => tirerEntre(Math.max(0, reglages.decimales - 1), reglages.decimales);
  let premier, second;
  if (reglages.operation === "add") {
    premier = decimalAuHasard(reglages.chiffresPremier, reglages.decimales);
    second = decimalAuHasard(reglages.chiffresSecond, decimales());
  } else if (reglages.operation === "cas" || reglages.operation === "comp") {
    for (let n = 0; n < 40; n++) {
      premier = decimalAuHasard(reglages.chiffresPremier, decimales());
      second = decimalAuHasard(Math.min(reglages.chiffresSecond, reglages.chiffresPremier), reglages.decimales);
      if (+premier.replace(",", ".") > +second.replace(",", ".")) break;
    }
    if (+(/** @type {string} */ (premier).replace(",", ".")) <= +(/** @type {string} */ (second).replace(",", ".")))
      [premier, second] = [second, premier];
  } else if (reglages.operation === "mul") {
    premier = decimalAuHasard(reglages.chiffresPremier, reglages.decimales);
    second = String(facteurAuHasard(reglages.chiffresSecond));
  } else {
    second = String(facteurAuHasard(reglages.chiffresSecond));
    premier = decimalAuHasard(reglages.chiffresPremier, reglages.decimales);
  }
  return /** @type {[string, string]} */ ([premier, second]);
}
/** Une soustraction entière au hasard : le premier nombre plus grand, avec une retenue si possible.
 *  @param {ReglagesOperation} reglages @returns {[number, number]} */
function soustractionAuHasard(reglages) {
  /** @type {number|undefined} */
  let premier;
  /** @type {number|undefined} */
  let second;
  for (let essai = 0; essai < 30; essai++) {
    premier = nombreDeChiffres(reglages.chiffresPremier);
    second = nombreDeChiffres(Math.min(reglages.chiffresSecond, reglages.chiffresPremier));
    if (second >= premier) continue;
    const avecRetenue = String(premier)
      .split("")
      .reverse()
      .some((chiffre, j) => +chiffre < Math.floor(/** @type {number} */ (second) / 10 ** j) % 10);
    if (avecRetenue || essai > 20) break;
  }
  /* la boucle a tourné au moins une fois : `premier` et `second` sont tirés (les conversions le disent à TypeScript) */
  if (/** @type {number} */ (second) >= /** @type {number} */ (premier))
    [premier, second] = [
      Math.max(/** @type {number} */ (premier), /** @type {number} */ (second)),
      Math.min(/** @type {number} */ (premier), /** @type {number} */ (second)),
    ];
  return /** @type {[number, number]} */ ([premier, second]);
}
/** Deux nombres entiers au hasard pour l'opération des réglages. @param {ReglagesOperation} reglages @returns {[number, number]} */
function entiersAuHasard(reglages) {
  if (reglages.operation === "add")
    return [nombreDeChiffres(reglages.chiffresPremier), nombreDeChiffres(reglages.chiffresSecond)];
  if (reglages.operation === "cas" || reglages.operation === "comp") return soustractionAuHasard(reglages);
  if (reglages.operation === "mul")
    return [nombreDeChiffres(reglages.chiffresPremier), facteurAuHasard(reglages.chiffresSecond)];
  const second = facteurAuHasard(reglages.chiffresSecond);
  return [Math.max(second, nombreDeChiffres(reglages.chiffresPremier)), second];
}

export { decimauxAuHasard, entiersAuHasard };
