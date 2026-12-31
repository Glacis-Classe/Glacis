/* Un document Word pour les tests de logique, sans navigateur : l'arbre XML réduit à ce que Glacis emploie, et des tableaux
   de cahier journal écrits à la main (journee/lecture-cahier-journal.js, colonnes-du-cahier.js).
   - LecteurXml : le « DOMParser » du navigateur ; installerLecteurXml() le donne à la page, pour ouvrir un vrai .docx ;
   - tableauWord(lignes) : un tableau écrit à la main, une liste de cases par ligne. Une case est un texte (un paragraphe
     par ligne), ou { texte, colonnes, suite } : colonnes occupées sur la grille, suite d'une case fusionnée vers le bas ;
   - lignesDuCahier(xml) : les textes de celui que Glacis écrit (CahierJournalWord.table) ;
   - tableauXml(lignes) : le même tableau en XML, à glisser dans un document entier ;
   - changerCase, sansColonne : ce qu'un enseignant fait à ces lignes dans Word. */

const ENTITES = new Map([
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["amp", "&"],
]);
/** Le texte d'un morceau de XML, caractères protégés rendus. @param {string} texte */
const enClair = texte => texte.replace(/&(lt|gt|quot|apos|amp);/g, (_entite, nom) => ENTITES.get(nom));
const proteger = texte => texte.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** Un élément XML : ce que Glacis lit d'un nœud du navigateur, et rien de plus. */
class ElementXml {
  /** @param {string} nom « w:tc » @param {Record<string, string>} attributs */
  constructor(nom, attributs) {
    this.tagName = nom;
    this.localName = nom.split(":").at(-1);
    this.attributs = attributs;
    this.contenu = [];
  }
  get children() {
    return this.contenu.filter(enfant => enfant instanceof ElementXml);
  }
  get textContent() {
    return this.contenu.map(enfant => (enfant instanceof ElementXml ? enfant.textContent : enfant)).join("");
  }
  getAttribute(nom) {
    return this.attributs[nom] ?? null;
  }
  getAttributeNS(_espace, nom) {
    return this.attributs["w:" + nom] ?? null;
  }
  descendants() {
    return this.children.flatMap(enfant => [enfant, ...enfant.descendants()]);
  }
  querySelectorAll(selecteur) {
    if (selecteur !== "*") throw new Error(`tableau-word.mjs : sélecteur « ${selecteur} » non prévu`);
    return this.descendants();
  }
  getElementsByTagName(nom) {
    return this.descendants().filter(noeud => noeud.tagName === nom);
  }
  getElementsByTagNameNS(_espace, nom) {
    return this.descendants().filter(noeud => noeud.localName === nom);
  }
}
/** Lit un texte XML bien formé ; sinon rend, comme Chromium, un arbre qui contient « parsererror ». */
class LecteurXml {
  /** L'arbre de ce texte. @param {string} xml */
  parseFromString(xml) {
    const racine = new ElementXml("#document", {}),
      pile = [racine];
    for (const [, declaration, ferme, nom, attributs = "", seul, texte] of xml.matchAll(
      /(<[?!][^>]*>)|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g
    )) {
      if (declaration) continue;
      if (texte !== undefined) pile.at(-1).contenu.push(enClair(texte));
      else if (ferme) pile.pop();
      else {
        const liste = [...attributs.matchAll(/([\w:.-]+)="([^"]*)"/g)].map(([, cle, valeur]) => [cle, enClair(valeur)]),
          noeud = new ElementXml(nom, Object.fromEntries(liste));
        pile.at(-1)?.contenu.push(noeud);
        if (!seul) pile.push(noeud);
      }
    }
    if (pile.length !== 1) racine.contenu.push(new ElementXml("parsererror", {}));
    return racine;
  }
}
/** Donne à la page de quoi ouvrir un fichier Word. */
const installerLecteurXml = () => (globalThis.DOMParser = LecteurXml);

/** Une case : un paragraphe par ligne de texte. */
function caseXml(contenu) {
  const {
    texte = "",
    colonnes = 1,
    suite = false,
    debut = false,
  } = typeof contenu === "string" ? { texte: contenu } : contenu;
  const fusion = (suite ? "<w:vMerge/>" : "") + (debut ? '<w:vMerge w:val="restart"/>' : ""),
    paragraphes = texte.split("\n").map(ligne => `<w:p><w:r><w:t>${proteger(ligne)}</w:t></w:r></w:p>`);
  return `<w:tc><w:tcPr><w:gridSpan w:val="${colonnes}"/>${fusion}</w:tcPr>${paragraphes.join("")}</w:tc>`;
}
/** @param {Array<Array<string|object>>} lignes les cases de chaque ligne @param {number[]} [grille] la largeur des colonnes */
function tableauXml(lignes, grille) {
  const largeurs = grille ?? lignes[0].map(() => 1000);
  return (
    `<w:tbl><w:tblGrid>${largeurs.map(largeur => `<w:gridCol w:w="${largeur}"/>`).join("")}</w:tblGrid>` +
    lignes.map(cases => `<w:tr>${cases.map(caseXml).join("")}</w:tr>`).join("") +
    "</w:tbl>"
  );
}
const tableauWord = (lignes, grille) => new LecteurXml().parseFromString(tableauXml(lignes, grille)).children[0];

/** @param {string} xml ce qu'écrit CahierJournalWord.table @returns {string[][]} le texte de chaque case */
function lignesDuCahier(xml) {
  const textes = (noeud, nom, lire) => noeud.getElementsByTagName(nom).map(lire);
  return textes(new LecteurXml().parseFromString(xml), "w:tr", ligne =>
    textes(ligne, "w:tc", cellule => textes(cellule, "w:p", paragraphe => paragraphe.textContent).join("\n"))
  );
}

/** Change le texte d'une case : la ligne de ce titre, la colonne dont le titre commence ainsi. @param {string[][]} lignes */
function changerCase(lignes, titre, colonne, texte) {
  const rang = lignes[0].findIndex(entete => entete.startsWith(colonne)),
    rangDuTitre = lignes[0].indexOf("Activité");
  return lignes.map(ligne =>
    ligne[rangDuTitre].split("\n")[0] === titre
      ? ligne.map((texteLu, place) => (place === rang ? texte : texteLu))
      : ligne
  );
}
/** Retire une colonne du tableau, comme on le ferait dans Word. @param {string[][]} lignes @param {string} colonne */
function sansColonne(lignes, colonne) {
  const rang = lignes[0].findIndex(entete => entete.startsWith(colonne));
  return lignes.map(ligne => ligne.filter((_texte, place) => place !== rang));
}

export { installerLecteurXml, tableauWord, tableauXml, lignesDuCahier, changerCase, sansColonne };
