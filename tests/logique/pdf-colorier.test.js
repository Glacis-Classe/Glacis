// couvre: lecture/couleurs-du-texte.js lecture/pdf-bibliotheque.js lecture/pdf-colorier.js lecture/pdf-encres.js lecture/pdf-etat.js lecture/pdf-ordres.js lecture/pdf-polices.js
// couvre: lecture/pdf-ponts.js lecture/pdf-reecriture.js lecture/pdf-signes.js lecture/pdf-texte.js
/* Colorier les syllabes d'un PDF (lecture/pdf-*.js) : la couleur est posée, rien d'autre ne change, et ce qui ne se lit pas
   reste comme il était. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { pdfMinuscule } from "./pdf-minuscule.mjs";
import "../../src/lecture/syllabes-unites.js"; // une partie de Syllabes : elle se déclare en se chargeant
import { couleursDuTexte } from "../../src/lecture/couleurs-du-texte.js";
import { ouvrirPdf, texteDuFlux } from "../../src/lecture/pdf-bibliotheque.js";
import { colorierPdf } from "../../src/lecture/pdf-colorier.js";
import { ordresDuFlux } from "../../src/lecture/pdf-ordres.js";

window.EcriturePdf = globalThis.EcriturePdf;
const REGLAGES = { syllabes: ["#ff0000", "#0000ff"], muette: "#cccccc" },
  ROUGE = "1 0 0",
  BLEU = "0 0 1",
  GRIS = "0.8 0.8 0.8";

/** Le contenu d'un objet d'un PDF déjà colorié, et le bilan. */
async function colorier(contenu, options = {}, reglages = {}) {
  const { octets, bilan } = await colorierPdf(pdfMinuscule(contenu, options), { ...REGLAGES, ...reglages });
  const { contexte, pages } = await ouvrirPdf(octets),
    lire = cle => EcriturePdf.PDFName.of(cle),
    dessin = pages[0].Resources().lookup(lire("XObject")).lookup(lire("X1"));
  return { bilan, page: texteDuFlux(pages[0].lookup(lire("Contents"))), dessin: texteDuFlux(dessin), contexte };
}
/** Ce qu'un contenu écrit : pour chaque chaîne, son encre et ses octets (« 1 0 0:mai »). */
function ecrits(contenu) {
  const liste = [];
  let encre = "0";
  for (const { nom, valeurs } of ordresDuFlux(contenu)) {
    if (["rg", "g", "scn"].includes(nom)) encre = valeurs.map(({ nombre }) => nombre).join(" ");
    const morceaux = nom === "TJ" ? valeurs[0].liste : valeurs.slice(-1);
    if (["TJ", "Tj"].includes(nom)) for (const { chaine } of morceaux) if (chaine) liste.push(`${encre}:${chaine}`);
  }
  return liste;
}

bloc("les ordres d'une page : chaînes, nombres, listes, images, chacun à sa place", () => {
  const source = "% rien (\n/F1 12 Tf (a\\(b\\)\\351(c)) Tj <41 4> Tj [(x) -.5 (y)] TJ BI /W 1 ID a EI\x01b EI Q";
  const ordres = [...ordresDuFlux(source)];
  egal(
    ordres.map(({ nom }) => nom),
    ["Tf", "Tj", "Tj", "TJ", "BI", "Q"]
  );
  egal(ordres[1].valeurs, [{ chaine: "a(b)\xe9(c)" }]);
  egal(ordres[2].valeurs, [{ chaine: "A@" }], "le dernier chiffre omis vaut zéro");
  egal(ordres[3].valeurs, [{ liste: [{ chaine: "x" }, { nombre: -0.5 }, { chaine: "y" }] }]);
  egal(source.slice(ordres[3].debut, ordres[3].fin), "[(x) -.5 (y)] TJ");
  egal([...ordresDuFlux("[ (a ) ] >> Tj")].at(-1).nom, "Tj", "un flux abîmé ne bloque pas la lecture");
});
bloc("les couleurs d'un texte : accents séparés, lettres liées, coupures invisibles, signe illisible", () => {
  const couleurs = texte =>
    couleursDuTexte(texte, { syllabes: ["R", "B"], muette: "m" }).teintes.map(teinte => teinte ?? ".");
  egal(couleurs("le chat").join(""), "RR.RRRm");
  egal(couleurs("e\u0301cole").join(""), "RRBBRR");
  egal(couleurs("gri\ufb00on").join(""), "RRRRBB", "« ff » d'un seul caractère : la couleur de sa première moitié");
  egal(couleurs("mou\u00adton").join(""), "RRR.BBB");
  egal(couleurs("la\ufffde vélo").join(""), "....." + "RRBB", "le mot collé à un signe illisible reste comme il est");
});
bloc("un mot : chaque syllabe prend sa couleur, octets et décalages gardés, encre du document remise", async () => {
  const { page, bilan } = await colorier(
    "BT /F1 20 Tf 50 700 Td 0.1 g [(m) 15 (ais) -8 (on)] TJ (, petit) Tj ET 9 9 9 9 re f"
  );
  egal(ecrits(page), [
    `${ROUGE}:m`,
    `${ROUGE}:ai`,
    `${BLEU}:s`,
    `${BLEU}:on`,
    "0.1:, ",
    `${ROUGE}:pe`,
    `${BLEU}:ti`,
    `${GRIS}:t`,
  ]);
  vrai(/15 +<6169>/.test(page) && / -8 +<6f6e>/.test(page), "les décalages entre lettres sont gardés");
  vrai(page.endsWith("0.1 g  ET 9 9 9 9 re f"), "la suite de la page est recopiée telle quelle, à l'encre d'avant");
  egal([bilan.lettres, bilan.coloriees, bilan.illisibles], [11, 11, 0]);
});
bloc(
  "le gris d'une consigne, le rouge et le bleu d'un titre se recolorient ; le gris pâle et le jaune non",
  async () => {
    const colorie = async encre => (await colorier(`BT /F1 20 Tf ${encre} rg (la) Tj ET`)).bilan.coloriees > 0;
    for (const encre of ["0.357 0.38 0.439", "0.827 0.184 0.271", "0.184 0.427 0.71", "0.498 0.498 0.498"])
      vrai(await colorie(encre), encre);
    for (const encre of ["0.663 0.678 0.714", "0.89 0.635 0.102"]) vrai(!(await colorie(encre)), encre);
  }
);
bloc("une adresse de site ou de messagerie n'est pas découpée en syllabes", () => {
  const colorie = texte => couleursDuTexte(texte, { syllabes: ["R"] }).mots.map(({ mot }) => mot);
  egal(colorie("voir http://mon-site.eklablog.com/lire ici, ou\nmon.site.fr et moi@ecole.fr."), [
    "voir",
    "ici",
    "ou",
    "et",
  ]);
  egal(
    colorie("Il lit.La suite."),
    ["Il", "lit", "La", "suite"],
    "une espace oubliée après un point n'est pas une adresse"
  );
});
bloc("une cursive scolaire : les noms de signes disent la lettre, puis sa forme (« e.fin »)", async () => {
  const { bilan, page } = await colorier("BT /F4 20 Tf 50 700 Td <0102030405060708> Tj ET", {
    noms: "/guillemotleft /l.prl /eacute.lis /f_f.lis /e.dls /t.lst /guillemotright.alt /g41",
  });
  egal(bilan.texte, "«léffet»\ufffd\n");
  egal([bilan.lettres, bilan.illisibles], [5, 1], "un nom qui ne dit rien reste illisible");
  vrai(page.includes(ROUGE), page);
});
bloc("l'écriture claire, vive, d'une encre inconnue ou invisible garde sa couleur", async () => {
  const intacts = ["1 g (maison) Tj", "1 0.5 0 rg (maison) Tj", "3 Tr (maison) Tj", "/Vif cs 1 scn (maison) Tj"];
  for (const ordres of intacts) {
    const contenu = `BT /F1 20 Tf ${ordres} ET`;
    egal((await colorier(contenu)).page, contenu, ordres);
  }
  const { page } = await colorier("BT /F1 20 Tf /Noir cs 1 scn (maison.) Tj ET");
  egal(ecrits(page), [`${ROUGE}:mai`, `${BLEU}:son`, "1:."], "l'encre noire d'imprimeur se recolorie");
  vrai(page.includes("/Noir cs 1 scn [<2e>]"), "et son espace de couleur est remis");
});
bloc("un faux gras : le contour des lettres prend la couleur, puis retrouve la sienne", async () => {
  const { page } = await colorier("BT /F1 20 Tf 2 Tr 0 g 0.2 G (la.) Tj ET");
  vrai(page.includes("1 0 0 rg 1 0 0 RG [<6c61>] TJ  0 g  0.2 G [<2e>] TJ"), page);
});
bloc("les ordres « ' » et « \" » vont à la ligne avant d'écrire", async () => {
  const { page } = await colorier("BT /F1 20 Tf 22 TL 50 700 Td (la) ' 3 1 (le) \" ET", {}, { ponts: true });
  egal(page.match(/T\*/g).length, 2);
  vrai(page.includes("3 Tw 1 Tc T*"), page);
  vrai(/50\S* 673\.2 m/.test(page) || /51 673\.2 m/.test(page), "le premier pont est sous la deuxième ligne : " + page);
});
bloc(
  "un signe pour deux lettres, « ff » à cheval sur deux syllabes : sa fin est redessinée dans l'autre couleur",
  async () => {
    const signes = "<000100020003000400050006> Tj",
      { page, bilan } = await colorier(`BT /F2 20 Tf 50 700 Td ${signes} ET`, {
        lettres: ["g", "r", "i", "ff", "o", "n"],
      });
    egal(ecrits(page).slice(0, 2), [`${ROUGE}:\0\x01\0\x02\0\x03\0\x04`, `${BLEU}:\0\x05\0\x06`]);
    vrai(/q 1 0 0 1 80 700 cm 5 -20 25 60 re W n BT \/F2 20 Tf .* 0 0 1 rg <0004> Tj ET Q/.test(page), page);
    egal(bilan.texte, "griffon\n");
  }
);
bloc("une police sans table des lettres : rien n'est deviné, le document reste comme il était", async () => {
  const contenu = "BT /F3 20 Tf 50 700 Td <00010002> Tj ET",
    { page, bilan } = await colorier(contenu);
  egal(page, contenu);
  egal([bilan.lettres, bilan.illisibles], [0, 2]);
});
bloc("le vrai texte d'un signe (ActualText) : la cursive et ses traits de liaison", async () => {
  const contenu = "BT /F2 20 Tf /Span <</ActualText <FEFF006C>>> BDC <00010002> Tj EMC <0003> Tj ET",
    { page, bilan } = await colorier(contenu, { lettres: ["x", "y", "a"] });
  egal(bilan.texte, "la\n");
  egal(ecrits(page), [`${ROUGE}:\0\x01\0\x02`, `${ROUGE}:\0\x03`], "le trait de liaison prend la couleur de sa lettre");
});
bloc("un dessin réutilisé est colorié à sa place dans le texte, son cadre gardé", async () => {
  const { page, dessin, bilan } = await colorier("/X1 Do BT /F1 20 Tf 50 700 Td (vélo) Tj ET".replace("é", "\xe9"), {
    dessin: "BT /F1 20 Tf (lapin) Tj ET",
  });
  egal(ecrits(dessin), [`${ROUGE}:la`, `${BLEU}:pin`]);
  egal(ecrits(page), [`${ROUGE}:v\xe9`, `${BLEU}:lo`]);
  egal(bilan.texte, "lapin\nvélo\n");
});
bloc("un dessin posé plusieurs fois : chaque pose a sa copie, ses mots à elle et ses ponts", async () => {
  const trois = "/X1 Do q 1 0 0 1 0 -200 cm /X1 Do Q\nq 1 0 0 1 0 -400 cm /X1 Do Q",
    dessin = { dessin: "BT /F1 20 Tf 0 500 Td (lapin) Tj ET" },
    /** Ce que le premier dessin et ses copies écrivent. */
    dessins = octets =>
      ouvrirPdf(octets).then(({ pages }) => {
        const objets = pages[0].Resources().lookup(EcriturePdf.PDFName.of("XObject"));
        return objets.entries().map(([nom]) => [nom.decodeText(), ecrits(texteDuFlux(objets.lookup(nom)))]);
      }),
    noir = ["0:lapin"],
    couleurs = [`${ROUGE}:la`, `${BLEU}:pin`],
    choix = { ...REGLAGES, ponts: true, choisis: { 1: { 1: "deux" } } },
    { octets, bilan } = await colorierPdf(pdfMinuscule(trois, dessin), choix);
  egal(
    bilan.mots.map(({ mot, rang, y }) => [mot, rang, y]),
    [
      ["lapin", 0, 600],
      ["lapin", 1, 400],
      ["lapin", 2, 200],
    ]
  );
  const attendu = [
    ["X1", noir],
    ["GlacisCopie1", couleurs],
    ["GlacisCopie2", noir],
  ];
  egal(await dessins(octets), attendu, "seul le mot choisi change");
  // la copie restée noire est le premier dessin lui-même : un décor répété n'alourdit pas le fichier
  const objets = (await ouvrirPdf(octets)).pages[0].Resources().get(EcriturePdf.PDFName.of("XObject")),
    renvois = objets.entries().map(([, renvoi]) => String(renvoi));
  egal([renvois[0] === renvois[1], renvois[0] === renvois[2]], [false, true]);
  // la copie enregistrée, coloriée à son tour : les noms déjà pris restent à leurs dessins
  const { octets: encore, bilan: second } = await colorierPdf(octets, { ...choix, choisis: {} });
  egal(await dessins(encore), [...attendu, ["GlacisCopie3", noir]]);
  egal(second.texte, bilan.texte);
  const { page, bilan: tout } = await colorier(trois, dessin, { ponts: true });
  egal(page.match(/ c S/g).length, 6, "avec « Tout », des ponts sous chaque pose");
  egal(tout.coloriees, 15);
  const vide = await colorier("/X1 Do /X1 Do", { dessin: "0 0 10 10 re f" });
  egal(vide.page, "/X1 Do /X1 Do", "un dessin sans texte n'est pas copié");
});
bloc("les ponts : un arc par syllabe, sous la ligne ; aucun pour une syllabe coupée en deux lignes", async () => {
  const { page, bilan } = await colorier(
    "q 2 0 0 2 0 0 cm BT /F1 10 Tf 50 300 Td (lapin) Tj ET " +
      "BT /F2 10 Tf 50 200 Td <000100020003> Tj 0 -14 Td <0004000500060004> Tj ET",
    { lettres: ["p", "a", "\u00ad", "r", "t", "i"] },
    { ponts: true }
  );
  egal(page.match(/ c S/g).length, 3, "la-pin, tir ; « par » est coupé");
  egal(bilan.sansPont, 1);
  vrai(page.includes("1 0 0 RG 1.1 w 101 595.2 m"), "le pont suit l'échelle de la page : " + page);
  vrai(/\nQ Q \n+q 1 J \[\] 0 d/.test(page), "un « q » resté ouvert est fermé avant de dessiner");
});
bloc("un PDF protégé ou abîmé est refusé, avec son motif et une phrase qui dit quoi faire", async () => {
  // le motif du refus et sa phrase, ou « accepté »
  const refus = octets =>
    colorierPdf(octets, REGLAGES).then(
      () => ({ motif: "accepté", message: "" }),
      ({ motif, message }) => ({ motif, message })
    );
  const protege = await refus(pdfMinuscule("", { racine: "/Encrypt << /Filter /Standard >>" })),
    illisible = await refus(new TextEncoder().encode("ceci n'est pas un PDF"));
  egal([protege.motif, illisible.motif], ["protege", "illisible"]);
  vrai(protege.message.includes("ouvrez une copie sans protection"), protege.message);
  vrai(illisible.message.includes("vérifiez qu'il s'ouvre"), illisible.message);
});
