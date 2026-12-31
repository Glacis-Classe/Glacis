/* PDF, colorier : donne aux syllabes d'un PDF leurs couleurs (et leurs ponts), sans toucher à sa mise en page.
   Couche : fonctions (lecture/). Emploie mots-choisis.js, pdf-bibliotheque.js, pdf-mots.js, pdf-ponts.js, pdf-reecriture.js, pdf-signes.js,
     pdf-texte.js, teintes.js.
   Données : aucune : les octets d'un PDF en entrée, ceux du PDF colorié en sortie.
   Accroches : aucune.
   Pourquoi ainsi : (1) la couleur est écrite dans le document lui-même, pas dessinée par-dessus : polices, places, images
     et cadres restent ceux de l'enseignant, et le résultat s'imprime net ; (2) les dessins réutilisés sont réécrits et
     les anciens flux retirés à la fin, une fois toutes les pages lues : plusieurs pages peuvent les partager ; (3) ce qui n'a pas pu être
     lu est compté dans le bilan, pour le dire à l'enseignant plutôt que de deviner. */
import { couleursDesMotsChoisis } from "./mots-choisis.js";
import { enregistrerPdf, fluxDuTexte, ouvrirPdf, texteDuFlux } from "./pdf-bibliotheque.js";
import { epargnerLesZones, motsPlaces } from "./pdf-mots.js";
import { dessinDesPonts, pontDeLaSyllabe } from "./pdf-ponts.js";
import { reecrireFlux } from "./pdf-reecriture.js";
import { nouveauReleve, releverPage } from "./pdf-signes.js";
import { texteDesSignes } from "./pdf-texte.js";
import { lireTeinte } from "./teintes.js";

/** @typedef {import("./couleurs-du-texte.js").ReglagesDesCouleurs & {ponts?: boolean, epargnes?: ZoneDuPdf[],
 *    choisis?: ?import("./mots-choisis.js").MotsChoisis}} ReglagesDuColoriage */
/** @typedef {import("./pdf-mots.js").ZoneDuPdf} ZoneDuPdf */
/** @typedef {import("./pdf-signes.js").SigneDuPdf} SigneDuPdf */
/** @typedef {import("./pdf-texte.js").Origine} Origine */
/** Ce que le coloriage a fait. lettres, coloriees : les lettres du document, celles qui ont reçu une couleur ; illisibles :
 *  les signes dont on ne connaît pas la lettre (leurs mots sont restés comme ils étaient) ; sansPont : les syllabes à
 *  cheval sur deux lignes ; sansTrace : les signes qui ne peuvent être ni gras ni creux, leur police étant faite de petits
 *  dessins ; texte : le texte lu, page après page (un document numérisé n'en a pas) ; mots :
 *  chaque mot et sa place.
 *  @typedef {{pages: number, lettres: number, coloriees: number, illisibles: number, sansPont: number, sansTrace: number,
 *    texte: string, mots: import("./pdf-mots.js").MotDuPdf[]}} BilanDuColoriage */

/** Où commencent et finissent des lettres d'un signe, de 0 à 1 dans sa largeur (« ff » d'un seul signe : la largeur se
 *  partage comme celles des lettres seules). @param {SigneDuPdf} signe @param {number} rang @returns {[number, number]} */
function partDeLaLettre(signe, rang) {
  const lettres = [...signe.texte],
    seules = lettres.map(lettre => signe.police.largeurDeLettre(lettre) ?? 0),
    largeurs = seules.every(Boolean) ? seules : lettres.map(() => 1),
    somme = /** @param {number[]} liste */ liste => liste.reduce((total, largeur) => total + largeur, 0),
    entiere = somme(largeurs);
  return [somme(largeurs.slice(0, rang)) / entiere, somme(largeurs.slice(0, rang + 1)) / entiere];
}

/** Pose les couleurs du texte sur les signes d'où viennent ses caractères. @param {SigneDuPdf[]} signes
 *  @param {Array<?Origine>} origines @param {Array<?string>} teintes
 *  @returns {number} les signes qui auraient dû être gras ou creux, et ne peuvent que prendre la couleur */
function poserLesCouleurs(signes, origines, teintes) {
  let sansTrace = 0;
  origines.forEach((origine, i) => {
    const demandee = teintes[i];
    if (!origine?.signe.recoloriable || !demandee) return;
    const { signe, rang } = origine,
      { couleur, trace } = lireTeinte(demandee),
      teinte = signe.police.dessinee ? couleur : demandee,
      derniere = signe.parts.at(-1);
    if (signe.police.dessinee && trace !== "plein") sansTrace++;
    if (rang === 0) signe.teinte ??= teinte;
    else if ((derniere?.teinte ?? signe.teinte) !== teinte) {
      const [debut, fin] = partDeLaLettre(signe, rang);
      signe.parts.push({ teinte, debut, fin });
    } else if (derniere) derniere.fin = partDeLaLettre(signe, rang)[1];
  });
  for (const signe of signes) if (signe.suitDe && signe.recoloriable) signe.teinte = signe.suitDe.teinte;
  return sansTrace;
}

/** Les ponts d'une page, et combien de syllabes n'en ont pas, coupées par la fin d'une ligne.
 *  @param {import("./couleurs-du-texte.js").SyllabeColoriee[]} syllabes @param {Array<?Origine>} origines */
function pontsDeLaPage(syllabes, origines) {
  /** @type {(origine: ?Origine) => ?import("./pdf-ponts.js").Bout} */
  const bout = origine => {
    if (!origine?.signe.recoloriable) return null;
    const { signe, rang } = origine,
      { x, y, x2, y2, hauteur } = signe,
      [debut, fin] = partDeLaLettre(signe, rang);
    return {
      x: x + (x2 - x) * debut,
      y: y + (y2 - y) * debut,
      x2: x + (x2 - x) * fin,
      y2: y + (y2 - y) * fin,
      hauteur,
    };
  };
  const ponts = syllabes.flatMap(({ debut, fin, teinte }) => {
    const premier = bout(origines[debut]),
      dernier = bout(origines[fin - 1]);
    return premier && dernier ? [pontDeLaSyllabe(premier, dernier, teinte)] : [];
  });
  return { ponts: ponts.filter(Boolean), sansPont: ponts.filter(pont => !pont).length };
}

/** Le contenu d'une page, et les renvois vers les flux qui le portent (une page peut le couper en plusieurs flux).
 *  @param {ContextePdf} contexte @param {FeuillePdf} page @returns {{source: string, renvois: RenvoiPdf[]}} */
function contenuDeLaPage(contexte, page) {
  const range = page.get(EcriturePdf.PDFName.of("Contents")),
    contenu = contexte.lookup(range),
    flux = contenu instanceof EcriturePdf.PDFArray ? contenu.asArray() : [range],
    renvois = [range, ...flux].filter(objet => objet instanceof EcriturePdf.PDFRef);
  return { source: flux.map(objet => texteDuFlux(contexte.lookup(objet))).join("\n"), renvois };
}

/** Colorie les syllabes d'un PDF. Refuse (PdfRefuse) un PDF protégé ou abîmé.
 *  @param {Uint8Array} octets le PDF
 *  @param {ReglagesDuColoriage} reglages les couleurs et le découpage ; ponts : vrai pour les dessiner ; epargnes : les
 *    parties de page à laisser comme elles sont ; choisis : les seuls mots à colorier, page par page (null : tous)
 *  @returns {Promise<{octets: Uint8Array, bilan: BilanDuColoriage}>} le PDF colorié, et ce qui a été fait */
async function colorierPdf(octets, { ponts = false, epargnes = [], choisis = null, ...reglages }) {
  const { contexte, pages } = await ouvrirPdf(octets),
    releve = nouveauReleve(contexte),
    contenus = EcriturePdf.PDFName.of("Contents");
  /** @type {BilanDuColoriage} */
  const bilan = {
    pages: pages.length,
    lettres: 0,
    coloriees: 0,
    illisibles: 0,
    sansPont: 0,
    sansTrace: 0,
    texte: "",
    mots: [],
  };
  /** @type {Set<RenvoiPdf>} */
  const anciens = new Set();
  for (const [rang, page] of pages.entries()) {
    const { source, renvois } = contenuDeLaPage(contexte, page);
    if (!source) continue;
    const { contenu, signes } = releverPage(releve, source, page.Resources()),
      { texte, origines } = texteDesSignes(signes),
      { teintes, syllabes, mots, illisibles } = couleursDesMotsChoisis(texte, reglages, choisis, rang + 1);
    bilan.mots.push(...motsPlaces(mots, origines, rang + 1));
    epargnerLesZones(
      signes,
      epargnes.filter(zone => zone.page === rang + 1)
    );
    bilan.sansTrace += poserLesCouleurs(signes, origines, teintes);
    const arcs = ponts ? pontsDeLaPage(syllabes, origines) : { ponts: [], sansPont: 0 };
    page.set(contenus, contexte.register(fluxDuTexte(contexte, reecrireFlux(contenu, dessinDesPonts(arcs.ponts)))));
    renvois.forEach(renvoi => anciens.add(renvoi));
    bilan.lettres += signes.filter(signe => /\p{L}/u.test(signe.texte)).length;
    bilan.coloriees += signes.filter(signe => signe.teinte && /\p{L}/u.test(signe.texte)).length;
    bilan.illisibles += illisibles;
    bilan.sansPont += arcs.sansPont;
    bilan.texte += texte + "\n";
  }
  bilan.illisibles += releve.illisibles;
  reecrireLesDessins(contexte, releve.dessins);
  for (const renvoi of anciens) contexte.delete(renvoi); // les anciens flux ne servent plus
  return { octets: await enregistrerPdf(contexte), bilan };
}

/** Réécrit les dessins réutilisés, en gardant tout ce que le document dit d'eux (cadre, repère, ressources). Une copie
 *  pareille à un autre exemplaire du même dessin le partage : un décor répété n'est pas écrit à chaque page.
 *  @param {ContextePdf} contexte @param {import("./pdf-signes.js").ReleveDuPdf["dessins"]} dessins */
function reecrireLesDessins(contexte, dessins) {
  /** Les exemplaires écrits, dessin par dessin, d'après leur texte. @type {Map<FluxPdf, Map<string, RenvoiPdf>>} */
  const ecrits = new Map();
  for (const [renvoi, dessin] of dessins) {
    const texte = reecrireFlux(dessin),
      exemplaires = ecrits.get(dessin.flux) ?? new Map(),
      pareil = exemplaires.get(texte);
    if (pareil && dessin.copie) {
      dessin.copie.poses.set(EcriturePdf.PDFName.of(dessin.copie.nom), pareil);
      contexte.delete(renvoi);
      continue;
    }
    ecrits.set(dessin.flux, exemplaires.set(texte, renvoi));
    const neuf = fluxDuTexte(contexte, texte);
    for (const [cle, contenu] of dessin.flux.dict.entries())
      if (!["/Length", "/Filter", "/DecodeParms"].includes(cle.asString())) neuf.dict.set(cle, contenu);
    contexte.assign(renvoi, neuf);
  }
}

export { colorierPdf };
