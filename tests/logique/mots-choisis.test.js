// couvre: lecture/mots-choisis.js lecture/teintes.js lecture/pdf-mots.js
/* Colorier seulement les mots choisis (lecture/mots-choisis.js), et les lettres grasses ou creuses d'une copie en noir et
   blanc : le mot d'à côté reste comme il est, et le texte de la copie reste celui de la fiche. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { pdfMinuscule } from "./pdf-minuscule.mjs";
import "../../src/lecture/syllabes-unites.js"; // une partie de Syllabes : elle se déclare en se chargeant
import { couleursDuTexte } from "../../src/lecture/couleurs-du-texte.js";
import { accorderLesMots, changerLesMots, couleursDesMotsChoisis, dejaPoses } from "../../src/lecture/mots-choisis.js";
import { ouvrirPdf, texteDuFlux } from "../../src/lecture/pdf-bibliotheque.js";
import { colorierPdf } from "../../src/lecture/pdf-colorier.js";
import { ordresDuFlux } from "../../src/lecture/pdf-ordres.js";
import { lireTeinte } from "../../src/lecture/teintes.js";

window.EcriturePdf = globalThis.EcriturePdf;
const REGLAGES = { syllabes: ["R", "B"], muette: "m", encreDesPonts: "N" };

/** Le texte, chaque caractère remplacé par sa teinte (« . » : on n'y touche pas), et le pont de chaque syllabe. */
function poser(texte, choisis, reglages = {}) {
  const { teintes, syllabes } = couleursDesMotsChoisis(texte, { ...REGLAGES, ...reglages }, choisis, 1),
    ponts = syllabes.map(({ debut, fin, teinte }) => `${texte.slice(debut, fin)}:${teinte}`);
  return [teintes.map(teinte => teinte ?? ".").join(""), ponts.join(" ")];
}
/** Colorie un PDF minuscule : le bilan, et le contenu de sa page. */
async function colorier(contenu, reglages, options = {}) {
  const { octets, bilan } = await colorierPdf(pdfMinuscule(contenu, options), reglages),
    { pages } = await ouvrirPdf(octets);
  return { bilan, page: texteDuFlux(pages[0].lookup(EcriturePdf.PDFName.of("Contents"))) };
}
/** Tout ce qu'un contenu écrit, dans l'ordre. */
const texteEcrit = contenu =>
  [...ordresDuFlux(contenu)]
    .filter(({ nom }) => ["TJ", "Tj"].includes(nom))
    .flatMap(({ nom, valeurs }) => (nom === "TJ" ? valeurs[0].liste : valeurs.slice(-1)))
    .map(({ chaine = "" }) => chaine)
    .join("");

bloc("sans choix, tout le texte est colorié, comme avant", () => {
  const texte = "le chat dort";
  egal(couleursDesMotsChoisis(texte, REGLAGES), couleursDuTexte(texte, REGLAGES));
});
bloc("chaque pose change ce qu'elle dit, et le mot d'à côté reste comme il est", () => {
  const texte = "le chat le chat"; // le mot 3 est le second « chat » : même mot, autre place
  egal(poser(texte, { 1: { 3: "deux" } }), ["...........RRRm", "cha:R"]);
  egal(poser(texte, { 1: { 3: "couleurs" } }), ["...........RRRm", ""]);
  egal(
    poser(texte, { 1: { 3: "ponts" } }),
    ["..............m", "cha:N"],
    "l'encre ne change pas, hors lettres muettes"
  );
  egal(poser(texte, { 1: { 3: "ponts" } }, { muette: null }), ["...............", "cha:N"]);
  egal(poser(texte, { 1: { 3: "muettes" } }), ["..............m", ""]);
  egal(poser(texte, { 1: { 0: "couleurs", 1: "ponts" } }), ["RR....m........", "cha:N"], "chaque mot garde sa pose");
});
bloc("un choix ne vaut que dans son lieu ; là où rien ne se choisit, rien ne change", () => {
  egal(poser("le chat", { 2: { 0: "deux" } }), [".......", ""]);
  egal(poser("le chat", {}), [".......", ""]);
  egal(couleursDesMotsChoisis("le", REGLAGES, { 1: { 0: "deux" } }, null).teintes, [null, null]);
});
bloc("un mot au découpage corrigé garde sa place parmi les mots", () => {
  const corrige = { muette: null, corrections: { ananas: "anan-as" } };
  egal(poser("un ananas dort", { 1: { 1: "couleurs" } }, corrige)[0], "...RRRRBB.....");
  egal(poser("un ananas dort", { 1: { 2: "couleurs" } }, corrige)[0], "..........RRRR");
});
bloc("choisir, remplacer, enlever : les anciens choix ne changent pas (↶ les remet)", () => {
  const mots = [0, 1, 2].map(rang => ({ mot: "m" + rang, lieu: 4, rang, clair: false })),
    poses = changerLesMots({}, mots, "ponts"),
    moins = changerLesMots(poses, mots.slice(1), null);
  egal(poses, { 4: { 0: "ponts", 1: "ponts", 2: "ponts" } });
  egal(moins, { 4: { 0: "ponts" } });
  egal(changerLesMots(moins, mots, null), {}, "un lieu vide disparaît");
  egal(
    [dejaPoses(poses, mots, "ponts"), dejaPoses(poses, mots, "deux"), dejaPoses(moins, mots, "ponts")],
    [true, false, false]
  );
  egal(dejaPoses(poses, [], "ponts"), false);
});
bloc("l'aperçu et le fichier s'accordent sur les mots, même quand l'un en a un de plus", () => {
  const duFichier = texte => texte.split(" ").map((mot, rang) => ({ mot, lieu: 0, rang, clair: false })),
    accordes = (affiche, fichier) =>
      accorderLesMots(affiche.split(" "), duFichier(fichier))
        .map(mot => mot?.rang ?? "-")
        .join("");
  egal(accordes("le lapin dort", "le lapin dort"), "012");
  egal(accordes("le lapin dort", "le petit lapin dort"), "023", "un mot absent de l'aperçu décale les suivants");
  egal(accordes("le grand lapin dort", "le lapin dort"), "0-12");
  egal(accordes("la la la", "la la"), "01-", "des mots pareils : jamais deux fois le même");
});
bloc("une teinte dit sa couleur, et comment tracer les lettres", () => {
  egal(lireTeinte("#d0312d"), { couleur: "#d0312d", trace: "plein" });
  egal(lireTeinte("#000000 creux"), { couleur: "#000000", trace: "creux" });
  egal(lireTeinte("#000000 gras"), { couleur: "#000000", trace: "gras" });
});

const NOIR_ET_CREUX = { syllabes: ["#000000", "#000000 creux"], muette: "#a8a8a8" };

bloc("un PDF : seul le mot choisi est écrit autrement, et chaque mot sait où il est", async () => {
  const contenu = "BT /F1 20 Tf 50 700 Td 0.1 g (la moto ) Tj 1 g (la) Tj ET",
    { page, bilan } = await colorier(contenu, { syllabes: ["#ff0000", "#0000ff"], choisis: { 1: { 1: "couleurs" } } });
  vrai(/\[<6c6120>\] TJ 1 0 0 rg \[<6d6f>\] TJ 0 0 1 rg \[<746f>\] TJ {2}0\.1 g \[<20>\] TJ/.test(page), page);
  egal(
    bilan.mots.map(({ mot, lieu, rang, clair }) => [mot, lieu, rang, clair]),
    [
      ["la", 1, 0, false],
      ["moto", 1, 1, false],
      ["la", 1, 2, true],
    ]
  );
  egal(
    (await colorier(contenu, { syllabes: ["#ff0000"], choisis: {} })).page,
    contenu,
    "rien de choisi : rien ne change"
  );
});
bloc("un mot coupé en fin de ligne a deux traits", async () => {
  const signes = "BT /F2 20 Tf 50 700 Td <000100020003> Tj 0 -30 Td <00040005> Tj ET",
    { bilan } = await colorier(signes, { syllabes: [] }, { lettres: ["m", "o", "\u00ad", "t", "o"] });
  egal(
    bilan.mots[0].traits.map(({ x, y, x2 }) => [x, y, x2]),
    [
      [50, 700, 80],
      [50, 670, 70],
    ]
  );
});
bloc("noir et creux : une syllabe creuse s'écrit une seule fois, et la suite de la ligne ne bouge pas", async () => {
  const { page, bilan } = await colorier("BT /F1 20 Tf 50 700 Td (moto) Tj 8 0 Td (va) Tj ET", NOIR_ET_CREUX);
  egal(texteEcrit(page), "motova");
  // le contour, puis le blanc à travers les lettres ; la ligne reprend à son début, le crayon où il était
  vrai(
    /ET q 1 0 0 1 70 700 cm 1\.04 w 1 j \[\] 0 d 0 0 0 RG BT 5 Tr \[<746f>\] TJ ET 1 g \S+ \S+ \S+ \S+ re f Q/.test(
      page
    ),
    page
  );
  vrai(page.includes("Q BT 1 0 0 1 50 700 Tm [-2000] TJ"), page);
  egal(bilan.sansTrace, 0);
});
bloc("gras, creux, noir : le gras épaissit les lettres, l'encre du document revient après", async () => {
  const syllabes = ["#000000 gras", "#000000 creux", "#000000"],
    { page } = await colorier("BT /F1 20 Tf 50 700 Td 0.2 g [(ca) 30 (nari.)] TJ ET", { syllabes });
  egal(texteEcrit(page), "canari.");
  vrai(/0\.84 w 1 j \[\] 0 d 0 0 0 RG 0 0 0 rg BT 2 Tr \[<6361> 30 \] TJ ET Q/.test(page), page);
  vrai(/0 0 0 rg \[<7269>\] TJ {2}0\.2 g \[<2e>\] TJ/.test(page), page);
});
bloc("« ff » d'un seul signe entre une syllabe noire et une creuse : chaque moitié a son allure", async () => {
  const signes = "BT /F2 20 Tf 50 700 Td <000100020003000400050006> Tj ET",
    lettres = ["g", "r", "i", "ff", "o", "n"],
    { page } = await colorier(signes, NOIR_ET_CREUX, { lettres });
  vrai(
    /q 1 0 0 1 80 700 cm 5 -20 25 60 re W n .* BT \/F2 20 Tf 100 Tz 0 Ts 5 Tr \[<0004>\] TJ ET 1 g/.test(page),
    page
  );
  const inverse = await colorier(signes, { syllabes: ["#000000 creux", "#000000"] }, { lettres });
  vrai(
    /80 700 cm 0 -20 5 60 re W n .* 5 Tr \[<0004>\]/.test(inverse.page),
    "le début creux est redessiné : " + inverse.page
  );
});
bloc(
  "une police faite de petits dessins ne peut être ni grasse ni creuse : elle est noire, et c'est compté",
  async () => {
    const { page, bilan } = await colorier("BT /F5 20 Tf 50 700 Td (moto) Tj ET", NOIR_ET_CREUX);
    egal(bilan.sansTrace, 2);
    vrai(!page.includes("5 Tr"), page);
  }
);
