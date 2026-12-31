/* LibreOffice, les encres : l'écriture d'un passage peut-elle recevoir les couleurs des syllabes ?
   Couche : fonctions (lecture/). Emploie coeur/fichiers-odt.js et encre-sombre.js.
   Données : aucune.
   Accroches : aucune ; employé par odt-colorier.js.
   Pourquoi ainsi : comme dans Word, la couleur d'un mot vient de loin : son passage, celui qui l'entoure, son paragraphe,
     la forme qui le porte. « Couleur automatique » veut dire noir, ou blanc sur un fond foncé : sur un fond foncé, rien
     n'est recolorié. */
import { attributOdt, ODT_NS, proprieteOdt } from "../coeur/fichiers-odt.js";
import { estFondSombre, estPoliceDePictogrammes, estSombreEcrite } from "./encre-sombre.js";

/** L'écriture en cours, qui passe d'un passage à ceux qu'il contient. encre : « #rrggbb », « auto » ou null (rien n'est
 *  dit) ; fond : la couleur derrière elle (« rrggbb », null : aucune) ; fondDuPassage : elle est écrite sur le
 *  passage lui-même, ou sur un passage qui le contient.
 *  @typedef {{encre: ?string, fond: ?string, fondDuPassage: boolean, souligne: boolean, police: ?string}} EcritureOdt */
/** Un fond : le groupe de propriétés où il s'écrit, et la famille de style. @typedef {[string, string]} FondOdt */

/** Ce qui peut poser un fond derrière un paragraphe, selon le nom de l'élément. @type {Map<string, FondOdt>} */
const FONDS_ODT = new Map([
  ["table-cell", ["table-cell", "table-cell-properties"]],
  ["table-row", ["table-row", "table-row-properties"]],
  ["table", ["table", "table-properties"]],
  ["section", ["section", "section-properties"]],
]);

/** Un fond écrit en couleur, « rrggbb » ; null s'il est transparent. @param {?string} couleur */
const fondEcrit = couleur => /^#([0-9a-f]{6})$/i.exec(couleur ?? "")?.[1].toLowerCase() ?? null;

/** L'encre d'une suite de styles. @param {Element[]} chaine @returns {?string} */
function encreDesStyles(chaine) {
  for (const style of chaine) {
    if (proprieteOdt([style], "text-properties", "style", "use-window-font-color") === "true") return "auto";
    const couleur = proprieteOdt([style], "text-properties", "forme", "color");
    if (couleur) return couleur;
  }
  return null;
}

/** L'écriture une fois ce style appliqué par-dessus celle qui l'entoure.
 *  @param {EcritureOdt} autour @param {Element[]} chaine @returns {EcritureOdt} */
function ecritureAvecStyle(autour, chaine) {
  const texte = /** @type {(espace: import("../coeur/fichiers-odt.js").EspaceOdt, nom: string) => ?string} */ (
      (espace, nom) => proprieteOdt(chaine, "text-properties", espace, nom)
    ),
    trait = texte("style", "text-underline-style"),
    fond = fondEcrit(texte("forme", "background-color"));
  return {
    encre: encreDesStyles(chaine) ?? autour.encre,
    fond: fond ?? autour.fond,
    fondDuPassage: fond !== null || autour.fondDuPassage,
    souligne: trait === null ? autour.souligne : trait !== "none",
    police: texte("style", "font-name") ?? texte("forme", "font-family") ?? autour.police,
  };
}

/** Le fond d'une forme ou d'un cadre. @param {Element[]} chaine ses styles @returns {?string} */
function fondDeLaForme(chaine) {
  const lire = /** @type {(espace: import("../coeur/fichiers-odt.js").EspaceOdt, nom: string) => ?string} */ (
      (espace, nom) => proprieteOdt(chaine, "graphic-properties", espace, nom)
    ),
    remplissage = lire("dessin", "fill");
  if (remplissage === "none") return null;
  return fondEcrit(remplissage === null ? lire("forme", "background-color") : lire("dessin", "fill-color"));
}

/** L'écriture au début d'un paragraphe. On remonte de parent en parent jusqu'au premier fond ; une forme donne aussi sa
 *  couleur au texte et arrête la montée. @param {Element} paragraphe @param {import("../coeur/fichiers-odt.js").ChaineOdt} chaineDe
 *  @returns {EcritureOdt} */
function ecritureDuParagraphe(paragraphe, chaineDe) {
  const chaine = chaineDe("paragraph", attributOdt(paragraphe, "texte", "style-name")),
    depart = chaineDe("paragraph", null);
  let fond = fondEcrit(proprieteOdt(chaine, "paragraph-properties", "forme", "background-color"));
  /** @type {Element[]} */
  let forme = [];
  for (let parent = paragraphe.parentElement; parent && !forme.length; parent = parent.parentElement) {
    const [famille, groupe] = FONDS_ODT.get(parent.localName) ?? [];
    if (famille && groupe) {
      const styles = chaineDe(
        famille,
        attributOdt(parent, "tableau", "style-name") ?? attributOdt(parent, "texte", "style-name")
      );
      fond ??= fondEcrit(proprieteOdt(styles, groupe, "forme", "background-color"));
    } else if (parent.namespaceURI === ODT_NS.dessin && attributOdt(parent, "dessin", "style-name")) {
      forme = chaineDe("graphic", attributOdt(parent, "dessin", "style-name"));
      fond ??= fondDeLaForme(forme);
    }
  }
  const propres = chaine.filter(style => !depart.includes(style));
  const ecriture = [depart, forme, propres].reduce(ecritureAvecStyle, {
    encre: null,
    fond,
    fondDuPassage: false,
    souligne: false,
    police: null,
  });
  return { ...ecriture, fondDuPassage: false };
}

/** Vrai si les lettres de cette écriture peuvent recevoir les couleurs. @param {EcritureOdt} ecriture */
const recoloriableOdt = ({ encre, fond }) =>
  !(fond && estFondSombre(fond)) && (!encre || encre === "auto" || estSombreEcrite(encre));

/** Vrai si ses « lettres » sont des dessins. @param {EcritureOdt} ecriture */
const pictogrammesOdt = ({ police }) => estPoliceDePictogrammes(police);

export { ecritureAvecStyle, ecritureDuParagraphe, recoloriableOdt, pictogrammesOdt };
