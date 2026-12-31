/* Le lecteur XML du navigateur (DOMParser), en tout petit, pour que les tests de logique lisent un vrai fichier .xlsx : juste
   ce que coeur/xlsx-lecture.js lui demande (getElementsByTagName, getAttribute, attributes, textContent, parentNode).
   Un XML qui ne se ferme pas correctement donne un document vide avec « parsererror », comme dans le navigateur. */

const ENTITES = new Map(Object.entries({ amp: "&", quot: '"', apos: "'" })).set("lt", "<").set("gt", ">");
/** Le texte d'origine d'un texte ou d'un attribut protégé. */
const deproteger = texte =>
  texte.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (tout, hexadecimal, decimal, nom) => {
    if (hexadecimal) return String.fromCodePoint(parseInt(hexadecimal, 16));
    return decimal ? String.fromCodePoint(+decimal) : (ENTITES.get(nom) ?? tout);
  });

/** Un élément : son nom, ses attributs, son parent, ce qu'il contient (éléments et textes). */
class ElementXml {
  /** @param {string} nom @param {ElementXml | null} parent */
  constructor(nom, parent) {
    Object.assign(this, { nodeName: nom, localName: nom.split(":").at(-1), parentNode: parent });
    this.attributes = [];
    this.contenu = [];
  }
  getAttribute(nom) {
    return this.attributes.find(attribut => attribut.name === nom)?.value ?? null;
  }
  get textContent() {
    return this.contenu.map(noeud => (typeof noeud === "string" ? noeud : noeud.textContent)).join("");
  }
  /** Tous les éléments de ce nom, à toute profondeur, dans l'ordre du texte. */
  getElementsByTagName(nom) {
    const enfants = this.contenu.filter(noeud => typeof noeud !== "string");
    return enfants.flatMap(noeud => {
      const dedans = noeud.getElementsByTagName(nom);
      return noeud.nodeName === nom ? [noeud, ...dedans] : dedans;
    });
  }
}

/** Le document lu, ou null si une balise se ferme mal. @param {string} xml */
function lire(xml) {
  const racine = new ElementXml("#document", null);
  let courant = racine;
  for (const [, texte, fermante, nom, attributs, vide] of xml.matchAll(
    /([^<]+)|<(?:\?[^>]*\?|(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?))>/g
  )) {
    if (texte) courant.contenu.push(deproteger(texte));
    else if (fermante) {
      if (courant.nodeName !== nom) return null;
      courant = courant.parentNode;
    } else if (nom) {
      const element = new ElementXml(nom, courant);
      for (const [, cle, entreDoubles, entreSimples] of attributs.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))
        element.attributes.push({
          name: cle,
          localName: cle.split(":").at(-1),
          value: deproteger(entreDoubles ?? entreSimples),
        });
      courant.contenu.push(element);
      if (!vide) courant = element;
    }
  }
  return courant === racine ? racine : null;
}

globalThis.DOMParser = class DOMParser {
  /** Le document lu ; un XML mal fermé donne un document qui contient « parsererror ». */
  parseFromString(xml) {
    const document = lire(xml);
    if (document) return document;
    const enErreur = new ElementXml("#document", null);
    enErreur.contenu.push(new ElementXml("parsererror", enErreur));
    return enErreur;
  }
};
