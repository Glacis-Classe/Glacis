/* =====================================================================
   LECTURE DES FICHIERS OFFICE, SANS BIBLIOTHÈQUE
   · lireZip(buf) : un fichier zip (.docx, .xlsx) → {noms(), octets(nom), texte(nom)}
     (cahier journal Word, configuration de la classe, classeurs) ;
   · cheminsXlsx(zip) : les feuilles d'un classeur et leur chemin dans le zip ;
   · lireXlsx(buf) : un classeur Excel → {nom de feuille: lignes[colonnes]} (valeurs, textes partagés) ;
     chaque feuille porte aussi ses cases fusionnées (lignes.fusions) (emploi du temps, import des résultats).
   =====================================================================
   Couche : socle (coeur/). N'emploie rien ; employé par l'emploi du temps et les résultats (classeurs Excel).
   Données : aucune : un classeur en entrée, ses feuilles en sortie.
   Accroches : aucune. */
/** Une archive ZIP ouverte : noms() la liste de ses fichiers ; octets(nom) et texte(nom) le contenu d'un fichier (null
 *  s'il manque).
 *  @typedef {{noms: () => string[], octets: (nom: string) => Promise<?Uint8Array>,
 *    texte: (nom: string) => Promise<?string>}} ArchiveZip */
/** Les fichiers d'une archive ZIP (classeur Excel, document Word). @param {ArrayBuffer} buf @returns {Promise<ArchiveZip>} */
async function lireZip(buf) {
  const vueOctets = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--)
    if (vueOctets.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw new Error("ce fichier n'est pas un document Word (.docx)");
  const n = vueOctets.getUint16(eocd + 10, true);
  let position = vueOctets.getUint32(eocd + 16, true);
  const fichiers = {};
  for (let k = 0; k < n; k++) {
    const meth = vueOctets.getUint16(position + 10, true),
      csize = vueOctets.getUint32(position + 20, true),
      longueurNom = vueOctets.getUint16(position + 28, true),
      longueurExtra = vueOctets.getUint16(position + 30, true),
      longueurNote = vueOctets.getUint16(position + 32, true),
      debutLocal = vueOctets.getUint32(position + 42, true);
    fichiers[new TextDecoder().decode(new Uint8Array(buf, position + 46, longueurNom))] = {
      meth,
      csize,
      lo: debutLocal,
    };
    position += 46 + longueurNom + longueurExtra + longueurNote;
  }
  /** Lit les octets d'un fichier de l'archive (décompressé au besoin). */
  const octets = async nom => {
    const fichier = fichiers[nom];
    if (!fichier) return null;
    const lnl = vueOctets.getUint16(fichier.lo + 26, true),
      lxl = vueOctets.getUint16(fichier.lo + 28, true);
    const data = new Uint8Array(buf, fichier.lo + 30 + lnl + lxl, fichier.csize);
    if (fichier.meth === 0) return data;
    return new Uint8Array(
      await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()
    );
  };
  return {
    noms: () => Object.keys(fichiers).filter(nom => !nom.endsWith("/")),
    octets,
    async texte(nom) {
      const contenu = await octets(nom);
      return contenu ? new TextDecoder().decode(contenu) : null;
    },
  };
}
/** Le rang d'une colonne d'après une référence de cellule (« C12 » → 2). @param {string} ref @returns {number} */
const indexDeColonne = ref => {
  let n = 0;
  for (const lettre of ref.replace(/\d+/g, "")) n = n * 26 + lettre.charCodeAt(0) - 64;
  return n - 1;
};
/** les feuilles d'un classeur ouvert par lireZip : {nom de feuille: chemin dans le zip} (lecture, export de l'emploi du temps) */
async function cheminsXlsx(zip) {
  const lecteur = new DOMParser(),
    xml = source => lecteur.parseFromString(source, "application/xml");
  const classeur = await zip.texte("xl/workbook.xml");
  if (!classeur) throw new Error("ce fichier n'est pas un classeur Excel (.xlsx)");
  const rels = {},
    relations = await zip.texte("xl/_rels/workbook.xml.rels");
  if (relations)
    for (const relation of xml(relations).getElementsByTagName("Relationship"))
      rels[relation.getAttribute("Id")] = relation.getAttribute("Target");
  const chemins = {};
  let n = 0;
  for (const feuille of xml(classeur).getElementsByTagName("sheet")) {
    n++;
    const rid =
      feuille.getAttribute("r:id") || [...feuille.attributes].find(attribut => attribut.localName === "id")?.value;
    chemins[feuille.getAttribute("name")] =
      "xl/" + (rels[rid] || `worksheets/sheet${n}.xml`).replace(/^\/?(xl\/)?/, "");
  }
  return chemins;
}
/* la valeur d'une case selon son type : texte partagé, texte dans la case, texte, erreur, vrai/faux, nombre (une
   case sans valeur donne un texte vide) */
function valeurDeLaCase(cellule, partages) {
  const type = cellule.getAttribute("t"),
    valeur = cellule.getElementsByTagName("v")[0]?.textContent;
  if (type === "s") return partages[+valeur] ?? "";
  if (type === "inlineStr")
    return [...cellule.getElementsByTagName("t")].map(noeudTexte => noeudTexte.textContent).join("");
  if (type === "str" || type === "e") return valeur ?? "";
  if (type === "b") return valeur === "1";
  return valeur == null || valeur === "" ? "" : +valeur;
}
/** Les feuilles d'un classeur Excel : nom → lignes de cellules. @param {ArrayBuffer} buf @returns {Promise<object>} */
async function lireXlsx(buf) {
  let zip;
  try {
    zip = await lireZip(buf);
  } catch {
    throw new Error("ce fichier n'est pas un classeur Excel (.xlsx)");
  }
  const lecteur = new DOMParser(),
    xml = source => lecteur.parseFromString(source, "application/xml"),
    chemins = await cheminsXlsx(zip);
  const chaines = await zip.texte("xl/sharedStrings.xml");
  const partages = chaines
    ? [...xml(chaines).getElementsByTagName("si")].map(entree =>
        [...entree.getElementsByTagName("t")]
          .filter(noeud => /** @type {Element} */ (noeud.parentNode).localName !== "rPh")
          .map(noeud => noeud.textContent)
          .join("")
      )
    : [];
  const feuilles = {};
  for (const [nom, chemin] of Object.entries(chemins)) {
    const texteFeuille = await zip.texte(chemin);
    if (!texteFeuille) continue;
    const doc = xml(texteFeuille),
      lignes = [];
    let ligneAvant = -1;
    for (const row of doc.getElementsByTagName("row")) {
      const numeroLigne = row.getAttribute("r") ? +row.getAttribute("r") - 1 : ligneAvant + 1;
      ligneAvant = numeroLigne;
      const cells = [];
      let colonneAvant = -1;
      for (const cellule of row.getElementsByTagName("c")) {
        const colonne = cellule.getAttribute("r") ? indexDeColonne(cellule.getAttribute("r")) : colonneAvant + 1;
        colonneAvant = colonne;
        cells[colonne] = valeurDeLaCase(cellule, partages);
      }
      lignes[numeroLigne] = cells;
    }
    /* cases fusionnées, en plus des lignes (propriété non énumérable) : [{r1, c1, r2, c2}], indices à partir de 0 */
    const fusions = [...doc.getElementsByTagName("mergeCell")]
      .map(fusion => (fusion.getAttribute("ref") || "").match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/))
      .filter(Boolean)
      .map(trouve => ({
        r1: +trouve[2] - 1,
        c1: indexDeColonne(trouve[1]),
        r2: +trouve[4] - 1,
        c2: indexDeColonne(trouve[3]),
      }));
    Object.defineProperty(lignes, "fusions", { value: fusions });
    feuilles[nom] = lignes;
  }
  return feuilles;
}

export { lireZip, indexDeColonne, cheminsXlsx, lireXlsx };
