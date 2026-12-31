/* Des PDF minuscules pour les tests du coloriage (tests/logique/pdf-colorier.test.js), écrits ici en clair : une page, une
   police par sorte d'encodage, et le contenu que le test donne. Charge aussi la bibliothèque qui réécrit les PDF, que
   Glacis, lui, charge depuis la page. */
import fs from "node:fs";

const BIBLIOTHEQUE = new URL("../../vendor/pdf-ecriture/pdf-ecriture.min.js", import.meta.url);
globalThis.EcriturePdf = new Function(fs.readFileSync(BIBLIOTHEQUE, "utf8") + "\nreturn EcriturePdf;")();

/** Un flux : son dictionnaire et son contenu, un octet par caractère. */
const flux = (contenu, details = "") => `<< ${details} /Length ${contenu.length} >>\nstream\n${contenu}\nendstream`;

/** Une table « ToUnicode » qui donne ces lettres aux signes 1, 2, 3… */
const tableDesLettres = lettres => {
  const lignes = lettres.map((texte, rang) => {
    const unites = Array.from(texte, unite => unite.charCodeAt(0).toString(16).padStart(4, "0"));
    return `<${(rang + 1).toString(16).padStart(4, "0")}> <${unites.join("")}>`;
  });
  return flux(`${lignes.length} beginbfchar\n${lignes.join("\n")}\nendbfchar`);
};

/** Les octets d'un PDF d'une page. contenu : les ordres de la page. Polices : /F1 (simple, 500 de large par lettre),
 *  /F2 (composée : le signe n est la n-ième des « lettres »), /F3 (composée, sans table : illisible),
 *  /F4 (simple, sans table : le signe n porte le n-ième des « noms », « /e.fin /t »), /F5 (Type 3 : des signes dessinés).
 *  dessin : le contenu
 *  du dessin réutilisé /X1, posé à (100, 100). racine : ce qui s'ajoute à la fin du fichier (« /Encrypt … »). */
function pdfMinuscule(contenu, { lettres = [], noms = "", dessin = "", racine = "" } = {}) {
  const largeurs = Array(224).fill(500).join(" "),
    composee = "/Type /Font /Subtype /Type0 /Encoding /Identity-H /DescendantFonts [8 0 R]",
    objets = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 600 800] /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 12 0 R /F5 13 0 R >>" +
        " /XObject << /X1 10 0 R >> /ColorSpace << /Noir [/Separation /Black /DeviceCMYK 11 0 R] /Vif [/Separation /Orange /DeviceCMYK 11 0 R] >> >> >>",
      "<< /Type /Page /Parent 2 0 R /Contents 4 0 R >>",
      flux(contenu),
      `<< /Type /Font /Subtype /TrueType /Encoding /WinAnsiEncoding /FirstChar 32 /Widths [${largeurs}] >>`,
      `<< ${composee} /ToUnicode 9 0 R >>`,
      `<< ${composee} >>`,
      "<< /Type /Font /Subtype /CIDFontType2 /DW 500 >>",
      tableDesLettres(lettres),
      flux(dessin, "/Type /XObject /Subtype /Form /BBox [0 0 600 800] /Matrix [1 0 0 1 100 100]"),
      "<< /FunctionType 2 /Domain [0 1] /N 1 >>",
      `<< /Type /Font /Subtype /Type1 /FirstChar 1 /Widths [${largeurs}] /Encoding << /Differences [1 ${noms}] >> >>`,
      `<< /Type /Font /Subtype /Type3 /Encoding /WinAnsiEncoding /FirstChar 32 /Widths [${largeurs}] >>`,
    ];
  let texte = "%PDF-1.4\n";
  const places = objets.map((objet, rang) => {
    const place = texte.length;
    texte += `${rang + 1} 0 obj\n${objet}\nendobj\n`;
    return String(place).padStart(10, "0") + " 00000 n \n";
  });
  const table = `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${places.join("")}`;
  const fin = `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R ${racine} >>\nstartxref\n${texte.length}\n%%EOF`;
  return Uint8Array.from(texte + table + fin, caractere => caractere.charCodeAt(0));
}

export { pdfMinuscule };
