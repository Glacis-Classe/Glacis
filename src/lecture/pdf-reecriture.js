/* PDF, la réécriture : redonne le texte d'un flux, avec un changement de couleur devant chaque syllabe.
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js.
   Pourquoi ainsi : un ordre « [(maison)] TJ » devient « rouge [(mai)] TJ bleu [(son)] TJ encre-d'avant ». Les octets des
     signes et leurs décalages sont recopiés tels quels, dans le même ordre : aucune lettre ne bouge. Tout ce qui n'est pas
     un ordre d'écriture colorié est recopié sans être touché. */

/** @typedef {import("./pdf-signes.js").FluxReleve} FluxReleve */
/** @typedef {import("./pdf-signes.js").EcritureRelevee} EcritureRelevee */
/** @typedef {import("./pdf-signes.js").SigneDuPdf} SigneDuPdf */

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

/** Réécrit un ordre d'écriture, une couleur après l'autre, puis remet les encres du document.
 *  @param {EcritureRelevee} ecriture @returns {string} */
function reecrireOrdre({ ordre, etat, suite }) {
  const { remplissage, contour, mode } = etat,
    encres = `${remplissage.espace} ${remplissage.ordre} ` + (mode === 2 ? `${contour.espace} ${contour.ordre} ` : "");
  let sortie = "",
    octets = "",
    elements = "";
  /** @type {?string} */
  let teinte = null;
  // ce que « ' » et « " » font avant d'écrire : régler les écarts, aller à la ligne
  if (ordre.nom === '"') sortie = `${nombrePdf(etat.entreMots)} Tw ${nombrePdf(etat.entreLettres)} Tc `;
  if (ordre.nom === '"' || ordre.nom === "'") sortie += "T* ";
  // une chaîne finit à chaque décalage ; un morceau, à chaque changement de couleur
  const finirChaine = () => {
    if (octets) elements += hexaPdf(octets);
    octets = "";
  };
  // écrit le morceau en attente dans la couleur en cours
  const finirMorceau = () => {
    finirChaine();
    if (elements) sortie += `[${elements}] TJ `;
    elements = "";
  };
  for (const element of suite) {
    if (typeof element === "number") {
      finirChaine();
      elements += ` ${nombrePdf(element)} `;
      continue;
    }
    const nouvelle = typeof element === "string" ? null : element.teinte;
    if (nouvelle !== teinte) {
      finirMorceau();
      sortie += nouvelle ? ordreDeCouleur(nouvelle, mode) : encres;
      teinte = nouvelle;
    }
    octets += typeof element === "string" ? element : element.octets;
  }
  finirMorceau();
  return sortie + (teinte ? encres : "");
}

/** Redessine, dans une autre couleur, la fin d'un signe qui porte les lettres de deux syllabes (« ff », « fi » d'un seul
 *  signe) : le même signe, au même endroit, vu à travers une fenêtre qui ne laisse passer que cette fin.
 *  @param {SigneDuPdf} signe @returns {string} */
function redessinerLesParts({ octets, parts, ecriture: { repere, largeur, etat } }) {
  const corps = Math.abs(etat.corps),
    gras = etat.mode === 2 ? `${nombrePdf(etat.trait)} w ` : "";
  return parts
    .map(({ teinte, debut, fin }) => {
      // la dernière part déborde à droite : une lettre penchée dépasse sa largeur
      const large = largeur * (fin - debut) + (fin === 1 ? corps : 0),
        fenetre = [largeur * debut, -corps, large, corps * 3].map(nombrePdf).join(" "),
        texte = [
          `${etat.nomDePolice} ${nombrePdf(etat.corps)} Tf`,
          `${nombrePdf(etat.etirement * 100)} Tz ${nombrePdf(etat.decalage)} Ts ${etat.mode} Tr`,
          `${ordreDeCouleur(teinte, etat.mode)}${hexaPdf(octets)} Tj`,
        ].join(" ");
      return `q ${repere.map(nombrePdf).join(" ")} cm ${fenetre} re W n ${gras}BT ${texte} ET Q\n`;
    })
    .join("");
}

/** Le texte d'un flux, syllabes coloriées. ajout : des ordres à dessiner par-dessus, dans le repère de départ du flux
 *  (les ponts d'une page). @param {FluxReleve} flux @param {string} [ajout] @returns {string} */
function reecrireFlux({ source, ecritures, ouverts }, ajout = "") {
  let sortie = "",
    place = 0;
  for (const ecriture of ecritures) {
    if (!ecriture.suite.some(element => typeof element === "object" && element.teinte)) continue;
    sortie += source.slice(place, ecriture.ordre.debut) + "\n" + reecrireOrdre(ecriture);
    place = ecriture.ordre.fin;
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
