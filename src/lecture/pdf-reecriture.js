/* PDF, la réécriture : redonne le texte d'un flux, avec un changement de couleur devant chaque syllabe.
   Couche : fonctions (lecture/). Emploie teintes.js.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js.
   Pourquoi ainsi : un ordre « [(maison)] TJ » devient « rouge [(mai)] TJ bleu [(son)] TJ encre-d'avant ». Les octets des
     signes et leurs décalages sont recopiés tels quels, dans le même ordre : aucune lettre ne bouge. Tout ce qui n'est pas
     un ordre d'écriture colorié est recopié sans être touché. Des lettres grasses ou creuses demandent de tracer leur
     contour : elles s'écrivent à part, au même endroit et une seule fois, pour que le texte de la copie reste celui de la
     fiche. */
import { lireTeinte } from "./teintes.js";

/** @typedef {import("./pdf-etat.js").EtatDuDessin} EtatDuDessin */
/** @typedef {import("./pdf-etat.js").Matrice} Matrice */
/** @typedef {import("./pdf-signes.js").FluxReleve} FluxReleve */
/** @typedef {import("./pdf-signes.js").EcritureRelevee} EcritureRelevee */
/** @typedef {import("./pdf-signes.js").SigneDuPdf} SigneDuPdf */

/** L'épaisseur du trait qui engraisse des lettres, et de celui qui les dessine creuses (l'intérieur en cache la moitié), en
 *  parts de leur hauteur. */
const CONTOUR_DU_GRAS = 0.042,
  CONTOUR_DU_CREUX = 0.052;

/** Un nombre écrit pour un PDF : cinq décimales au plus, jamais de « 1e-7 ». @param {number} nombre */
const nombrePdf = nombre => String(Number(nombre.toFixed(5)));

/** Une couleur « #rrggbb » écrite pour un PDF : trois nombres de 0 à 1. @param {string} teinte */
const couleurPdf = teinte => [1, 3, 5].map(i => nombrePdf(parseInt(teinte.slice(i, i + 2), 16) / 255)).join(" ");

/** Des octets écrits en hexadécimal : « <0A41> ». @param {string} octets */
const hexaPdf = octets =>
  "<" + Array.from(octets, octet => octet.charCodeAt(0).toString(16).padStart(2, "0")).join("") + ">";

/** L'ordre qui choisit une couleur, pour l'intérieur des lettres et, si elles en ont un, pour leur contour (un faux gras).
 *  @param {string} teinte @param {number} mode */
const ordreDeCouleur = (teinte, mode) => `${couleurPdf(teinte)} rg ` + (mode === 2 ? `${couleurPdf(teinte)} RG ` : "");

/** Une matrice écrite pour un PDF, assez précise pour qu'une ligne reprise ne bouge pas. @param {Matrice} matrice */
const matricePdf = matrice => matrice.map(nombre => nombre.toFixed(8).replace(/\.?0+$/, "")).join(" ");

/** Des lettres grasses ou creuses, écrites au point de départ du repère en cours, dans un « q … Q » à refermer. Creuses :
 *  un contour deux fois trop épais, puis du blanc à l'intérieur ; les lettres liées d'une cursive ne forment ainsi
 *  qu'un seul contour. @param {string} teinte @param {EtatDuDessin} etat l'état du texte à cet endroit
 *  @param {number} agrandissement ce que ce repère ajoute à celui du document
 *  @param {string} police les ordres qui choisissent la police, s'il faut la redire
 *  @param {string} elements les octets et les décalages @param {number} longueur celle du texte, dans ce repère */
function lettresTracees(teinte, etat, agrandissement, police, elements, longueur) {
  const { couleur, trace } = lireTeinte(teinte),
    corps = Math.abs(etat.corps),
    // le contour d'un faux gras s'ajoute : il est écrit dans le repère d'avant
    dejaGras = etat.mode === 2 && agrandissement ? etat.trait / agrandissement : 0,
    trait = nombrePdf(corps * (trace === "creux" ? CONTOUR_DU_CREUX : CONTOUR_DU_GRAS) + dejaGras),
    encre = `${trait} w 1 j [] 0 d ${couleurPdf(couleur)} RG`;
  if (trace === "gras") return `${encre} ${couleurPdf(couleur)} rg BT ${police}2 Tr [${elements}] TJ ET`;
  const cadre = [Math.min(0, longueur) - 2 * corps, -3 * corps, Math.abs(longueur) + 4 * corps, 7 * corps];
  return `${encre} BT ${police}5 Tr [${elements}] TJ ET 1 g ${cadre.map(nombrePdf).join(" ")} re f`;
}

/** Écrit un morceau gras ou creux au milieu d'une ligne, puis reprend la ligne où il finit.
 *  @param {string} teinte @param {EcritureRelevee} ecriture @param {string} elements
 *  @param {Matrice} depart la place du crayon avant le morceau @param {Matrice} arrivee sa place après */
function morceauTrace(teinte, { etat, ligne }, elements, depart, arrivee) {
  const [sensX, sensY] = ligne,
    /** De combien le crayon avance le long de la ligne. @type {(avant: Matrice, apres: Matrice) => number} */
    distance = (avant, apres) =>
      ((apres[4] - avant[4]) * sensX + (apres[5] - avant[5]) * sensY) / (sensX ** 2 + sensY ** 2 || 1),
    lettres = lettresTracees(teinte, etat, Math.hypot(depart[2], depart[3]), "", elements, distance(depart, arrivee)),
    recul = nombrePdf((-1000 * distance(ligne, arrivee)) / (etat.corps * etat.etirement || 1));
  return `ET q ${matricePdf(depart)} cm ${lettres} Q BT ${matricePdf(ligne)} Tm [${recul}] TJ `;
}

/** Un signe à cheval sur deux syllabes dont l'une est grasse ou creuse. @param {SigneDuPdf} signe */
const melangeDeTraces = signe =>
  signe.parts.length > 0 &&
  [signe, ...signe.parts].some(({ teinte }) => teinte && lireTeinte(teinte).trace !== "plein");

/** La teinte d'un signe là où il est écrit : un signe partagé l'est en lettres pleines, puis ses parts sont redessinées.
 *  @param {SigneDuPdf} signe @returns {?string} */
const teinteSurPlace = signe =>
  signe.teinte && melangeDeTraces(signe) ? lireTeinte(signe.teinte).couleur : signe.teinte;

/** Réécrit un ordre d'écriture, une couleur après l'autre, puis remet les encres du document.
 *  @param {EcritureRelevee} ecriture @returns {string} */
function reecrireOrdre(ecriture) {
  const { ordre, etat, suite } = ecriture,
    { remplissage, contour, mode } = etat,
    encres = `${remplissage.espace} ${remplissage.ordre} ` + (mode === 2 ? `${contour.espace} ${contour.ordre} ` : "");
  let sortie = "",
    octets = "",
    elements = "",
    depart = ecriture.ligne;
  /** La teinte du morceau en cours, et celle que l'encre a déjà. @type {?string} */
  let teinte = null,
    /** @type {?string} */
    encre = null;
  // ce que « ' » et « " » font avant d'écrire : régler les écarts, aller à la ligne
  if (ordre.nom === '"') sortie = `${nombrePdf(etat.entreMots)} Tw ${nombrePdf(etat.entreLettres)} Tc `;
  if (ordre.nom === '"' || ordre.nom === "'") sortie += "T* ";
  // une chaîne finit à chaque décalage ; un morceau, à chaque changement de couleur
  const finirChaine = () => {
    if (octets) elements += hexaPdf(octets);
    octets = "";
  };
  /** Prend l'encre d'une teinte (null : celles du document). @param {?string} voulue */
  const prendreLEncre = voulue => {
    if (voulue !== encre) sortie += voulue ? ordreDeCouleur(voulue, mode) : encres;
    encre = voulue;
  };
  /** Écrit le morceau en attente dans la teinte en cours. @param {Matrice} arrivee la place du crayon après lui */
  const finirMorceau = arrivee => {
    finirChaine();
    if (elements && teinte && lireTeinte(teinte).trace !== "plein")
      sortie += morceauTrace(teinte, ecriture, elements, depart, arrivee);
    else if (elements) {
      prendreLEncre(teinte);
      sortie += `[${elements}] TJ `;
    }
    elements = "";
  };
  for (const element of suite) {
    if (typeof element === "number") {
      finirChaine();
      elements += ` ${nombrePdf(element)} `;
      continue;
    }
    const nouvelle = typeof element === "string" ? null : teinteSurPlace(element);
    if (typeof element === "object" && nouvelle !== teinte) {
      finirMorceau(element.crayon);
      depart = element.crayon;
      teinte = nouvelle;
    }
    octets += typeof element === "string" ? element : element.octets;
  }
  finirMorceau(ecriture.crayon);
  prendreLEncre(null);
  return sortie;
}

/** Redessine, dans une autre couleur, la fin d'un signe qui porte les lettres de deux syllabes (« ff », « fi » d'un seul
 *  signe) : le même signe, au même endroit, vu à travers une fenêtre qui ne laisse passer que cette fin. S'il se mêle des
 *  lettres grasses ou creuses, son début est redessiné aussi. @param {SigneDuPdf} signe @returns {string} */
function redessinerLesParts(signe) {
  const { octets, parts, teinte: premiere, ecriture } = signe,
    { repere, largeur, etat } = ecriture,
    corps = Math.abs(etat.corps),
    gras = etat.mode === 2 ? `${nombrePdf(etat.trait)} w ` : "",
    police =
      `${etat.nomDePolice} ${nombrePdf(etat.corps)} Tf ` +
      `${nombrePdf(etat.etirement * 100)} Tz ${nombrePdf(etat.decalage)} Ts `,
    surPlace = teinteSurPlace(signe),
    aRefaire = melangeDeTraces(signe)
      ? [{ teinte: premiere ?? "", debut: 0, fin: parts[0].debut }, ...parts].filter(
          ({ teinte }) => teinte !== surPlace
        )
      : parts;
  return aRefaire
    .map(({ teinte, debut, fin }) => {
      // la dernière part déborde à droite : une lettre penchée dépasse sa largeur
      const large = largeur * (fin - debut) + (fin === 1 ? corps : 0),
        fenetre = [largeur * debut, -corps, large, corps * 3].map(nombrePdf).join(" "),
        lettres =
          teinte && lireTeinte(teinte).trace !== "plein"
            ? lettresTracees(teinte, etat, Math.hypot(repere[2], repere[3]), police, hexaPdf(octets), largeur)
            : `${gras}BT ${police}${etat.mode} Tr ${ordreDeCouleur(teinte, etat.mode)}${hexaPdf(octets)} Tj ET`;
      return `q ${repere.map(nombrePdf).join(" ")} cm ${fenetre} re W n ${lettres} Q\n`;
    })
    .join("");
}

/** Le texte d'un flux, syllabes coloriées. ajout : des ordres à dessiner par-dessus, dans le repère de départ du flux
 *  (les ponts d'une page). @param {FluxReleve} flux @param {string} [ajout] @returns {string} */
function reecrireFlux({ source, ecritures, copies, ouverts }, ajout = "") {
  const changes = [
    ...ecritures
      .filter(({ suite }) => suite.some(element => typeof element === "object" && element.teinte))
      .map(ecriture => ({ ordre: ecriture.ordre, neuf: () => reecrireOrdre(ecriture) })),
    ...copies.map(({ ordre, nom }) => ({ ordre, neuf: () => `/${nom} Do ` })),
  ].sort((avant, apres) => avant.ordre.debut - apres.ordre.debut);
  let sortie = "",
    place = 0;
  for (const { ordre, neuf } of changes) {
    sortie += source.slice(place, ordre.debut) + "\n" + neuf();
    place = ordre.fin;
  }
  sortie += source.slice(place);
  const parts = ecritures
      .flatMap(({ suite }) => suite)
      .map(element => (typeof element === "object" ? redessinerLesParts(element) : ""))
      .join(""),
    dessus = parts + ajout;
  // « q … Q » : ce qui s'ajoute part du repère de départ, même si le flux laisse des « q » ouverts
  return dessus ? `q\n${sortie}\n${"Q ".repeat(ouverts + 1)}\n${dessus}` : sortie;
}

export { nombrePdf, couleurPdf, reecrireFlux };
