/* Environnement des tests de logique : ce que le navigateur donne à Glacis et que Node n'a pas, pour une page VIDE.
   Un test l'importe en premier (« import "./page-vide.mjs"; »), avant les modules de src/ : ESM exécute les import
   dans l'ordre où ils sont écrits, donc ces noms existent quand les modules se chargent.

   Ce qui est fourni, et seulement cela (un nom absent reste une erreur, rien n'avale les fautes) :
   - localStorage et sessionStorage : une mémoire, comme celle du navigateur (vide au départ) ;
   - location : l'adresse « ?t=2026-11-05T10:20 », qui fige l'heure de Glacis au jeudi 5 novembre 2026, 10 h 20, comme
     dans les scénarios (coeur/temps.js la lit) ;
   - navigator : en ligne, en français ;
   - document : une page sans aucun élément (querySelector rend null, querySelectorAll une liste vide) ; seuls existent
     la racine (documentElement), le corps (body) et createElement, qui rendent de petits éléments inertes ;
   - Element et HTMLElement : des classes vides, pour les modules qui complètent leur prototype en se chargeant
     (coeur/mode-leger.js, coeur/etiquettes.js) ;
   - matchMedia (aucune préférence d'affichage), requestAnimationFrame (une image toutes les 16 ms),
     addEventListener et removeEventListener de la fenêtre (aucun évènement n'arrive, sauf ceux que l'essai fait arriver avec
     evenementDeLaFenetre : « pagehide », la fermeture).
   Les modules qui cherchent un élément précis de la page en se chargeant ont besoin de tests/logique/page-glacis.mjs. */

/** Une mémoire qui se comporte comme localStorage : clés et valeurs en texte, et Object.keys rend les clés gardées. */
class StockageLocal {
  getItem(cle) {
    return Object.hasOwn(this, cle) ? this[cle] : null;
  }
  setItem(cle, valeur) {
    this[cle] = String(valeur);
  }
  removeItem(cle) {
    delete this[cle];
  }
  clear() {
    for (const cle of Object.keys(this)) delete this[cle];
  }
  key(rang) {
    return Object.keys(this)[rang] ?? null;
  }
  get length() {
    return Object.keys(this).length;
  }
}

/** Une liste de classes CSS vraie (add, remove, toggle, contains), pour lire ensuite ce que le code a posé. */
function fabriquerClasses() {
  const classes = new Set();
  return {
    add: (...noms) => noms.forEach(nom => classes.add(nom)),
    remove: (...noms) => noms.forEach(nom => classes.delete(nom)),
    toggle: (nom, force = !classes.has(nom)) => (force ? classes.add(nom) : classes.delete(nom), force),
    contains: nom => classes.has(nom),
  };
}

/** Un élément inerte : il garde ses classes, son style et ses attributs, ne contient rien et ne réagit à rien.
 *  @param {string} balise */
function fabriquerElement(balise) {
  const attributs = new Map();
  return {
    tagName: balise.toUpperCase(),
    style: { setProperty() {}, removeProperty() {} },
    dataset: {},
    classList: fabriquerClasses(),
    children: [],
    setAttribute: (nom, valeur) => attributs.set(nom, String(valeur)),
    getAttribute: nom => attributs.get(nom) ?? null,
    hasAttribute: nom => attributs.has(nom),
    removeAttribute: nom => attributs.delete(nom),
    append() {},
    appendChild: enfant => enfant,
    remove() {},
    focus() {},
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
}

const memoireLocale = new StockageLocal();
const racine = fabriquerElement("html");
const corps = fabriquerElement("body");

globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.localStorage = memoireLocale;
globalThis.sessionStorage = memoireLocale;
globalThis.location = { search: "?t=2026-11-05T10:20", href: "file:///Glacis.html", protocol: "file:" };
Object.defineProperty(globalThis, "navigator", {
  value: { userAgent: "Node", onLine: true, language: "fr-FR" },
  configurable: true,
});
globalThis.Element = class Element {
  animate() {}
  setAttribute() {}
};
globalThis.HTMLElement = class HTMLElement extends globalThis.Element {};
globalThis.document = {
  documentElement: racine,
  body: corps,
  fonts: { ready: Promise.resolve() },
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: () => null,
  createElement: fabriquerElement,
  addEventListener() {},
  removeEventListener() {},
};
/** Ce que les modules écoutent sur la fenêtre. @type {{type: string, fonction: (evenement: object) => void}[]} */
const ecoutes = [];
/** Fait arriver un évènement à la fenêtre. @param {string} type @param {() => void} [preventDefault] */
function evenementDeLaFenetre(type, preventDefault = () => {}) {
  for (const ecoute of ecoutes) if (ecoute.type === type) ecoute.fonction({ type, preventDefault });
}
globalThis.addEventListener = (type, fonction) => ecoutes.push({ type, fonction });
globalThis.removeEventListener = () => {};
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.requestAnimationFrame = rappel => setTimeout(rappel, 16);
globalThis.cancelAnimationFrame = minuterie => clearTimeout(minuterie);

/* une longue attente (message à l'écran, adresse d'un téléchargement à rendre) ne retient pas la fin d'un fichier de tests */
const poserMinuterie = globalThis.setTimeout;
/** Pose la minuterie ; longue, elle ne retient pas le processus. */
globalThis.setTimeout = (rappel, delai, ...valeurs) => {
  const minuterie = poserMinuterie(rappel, delai, ...valeurs);
  if (delai >= 1000) minuterie.unref();
  return minuterie;
};

export { evenementDeLaFenetre, fabriquerElement };
