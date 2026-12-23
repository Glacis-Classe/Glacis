/* Fractions, dessins : les parts d'une ou plusieurs unités tracées en bande, en disque, sur une droite ou en grille.
   Couche : fonctions (outils/). N'emploie que coeur/page.js ; employé par outils/fractions.js.
   Données : ne lit ni n'écrit rien : des nombres en entrée, du dessin SVG en sortie.
   Accroches : aucune.
   Pourquoi ainsi : sortis de fractions.js (qui garde la fenêtre, les réglages et les écritures) parce que chaque dessin
     ne dépend que de ses paramètres : « n » parts sont coloriées, « k » dit quelle fraction on dessine (1ʳᵉ ou 2ᵉ), et
     « couleur » est la classe de sa couleur. Chaque part porte son numéro (data-fraction-part-numero) : un clic dessus
     colorie jusqu'à elle. */
import { html } from "../coeur/page.js";

/** Le réglage du numérateur que dessine une fraction : la première (« num ») ou la seconde (« num2 »).
 *  @typedef {"num" | "num2"} ChampNumerateur */

/** Le carreau qu'occupe une part dans la grille d'une unité : un dixième est une colonne entière, un centième un
 *  carreau, un millième une bande fine dans un carreau.
 *  @param {number} rangDeLaPart la part, de 0 à denominateur - 1 @param {number} denominateur 10, 100 ou 1000
 *  @param {number} departX le bord gauche de l'unité @param {number} departY son bord haut
 *  @returns {number[]} x, y, largeur et hauteur du carreau */
function placeDansLaGrille(rangDeLaPart, denominateur, departX, departY) {
  const cote = 300,
    cellule = cote / 10;
  if (denominateur === 10) return [departX + rangDeLaPart * cellule, departY, cellule, cote];
  if (denominateur === 100)
    return [
      departX + Math.floor(rangDeLaPart / 10) * cellule,
      departY + (rangDeLaPart % 10) * cellule,
      cellule,
      cellule,
    ];
  const colonne = Math.floor(rangDeLaPart / 100),
    ligne = Math.floor(rangDeLaPart / 10) % 10,
    rangDansDixaine = rangDeLaPart % 10;
  return [
    departX + colonne * cellule + (rangDansDixaine * cellule) / 10,
    departY + ligne * cellule,
    cellule / 10,
    cellule,
  ];
}

/** La grille d'une unité : ses parts (coloriées jusqu'à « n »), ses traits et son contour.
 *  @param {number} unite le rang de l'unité @param {number} n les parts coloriées en tout @param {number} denominateur
 *  @param {ChampNumerateur} k la fraction dessinée @param {string} couleur la classe de couleur @param {number} departX
 *  @returns {MorceauHtml} le dessin, à poser dans un <svg> */
function grilleDUneUnite(unite, n, denominateur, k, couleur, departX) {
  const cote = 300,
    departY = 10,
    cellule = cote / 10;
  const dessin = [];
  for (let rang = 0; rang < denominateur; rang++) {
    const numeroPart = unite * denominateur + rang,
      coloriee = numeroPart < n ? couleur : "",
      [x, y, w, h] = placeDansLaGrille(rang, denominateur, departX, departY);
    dessin.push(
      html`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}"
        class="fractionPart fractionGrille${denominateur === 1000 ? " fin" : ""} ${coloriee}" data-fraction="${k}" data-fraction-part-numero="${numeroPart}"/>`
    );
  }
  if (denominateur === 1000)
    for (let trait = 1; trait < 10; trait++)
      dessin.push(html`<path d="M${departX} ${departY + trait * cellule}h${cote}" class="fractionGrilleLigne"/>`);
  if (denominateur >= 100)
    for (let trait = 1; trait < 10; trait++)
      dessin.push(
        html`<path d="M${departX + trait * cellule} ${departY}v${cote}" class="fractionGrilleLigne traitFort"/>`
      );
  dessin.push(
    html`<rect x="${departX}" y="${departY}" width="${cote}" height="${cote}" class="fractionContourUnite"/>`
  );
  return html`${dessin}`;
}

/** Les unités en bandes découpées en parts égales, « n » parts coloriées.
 *  @param {number} nombreUnites @param {number} n @param {number} denominateur @param {ChampNumerateur} k @param {string} couleur
 *  @returns {MorceauHtml} un <svg> */
function svgBande(nombreUnites, n, denominateur, k, couleur) {
  const dessin = [];
  const largeurUnite = 860 / nombreUnites,
    hauteur = 70;
  for (let unite = 0; unite < nombreUnites; unite++)
    for (let rang = 0; rang < denominateur; rang++) {
      const numeroPart = unite * denominateur + rang;
      dessin.push(
        html`<rect x="${20 + unite * (largeurUnite + 12) + (rang * largeurUnite) / denominateur}" y="10" width="${largeurUnite / denominateur}"
          height="${hauteur}" class="fractionPart ${numeroPart < n ? couleur : ""}" data-fraction="${k}" data-fraction-part-numero="${numeroPart}"/>`
      );
    }
  for (let unite = 0; unite < nombreUnites; unite++)
    dessin.push(
      html`<rect x="${20 + unite * (largeurUnite + 12)}" y="10" width="${largeurUnite}" height="${hauteur}" class="fractionContourUnite"/>`
    );
  return html`<svg class="fractionDessin" viewBox="0 0 ${40 + nombreUnites * (largeurUnite + 12)} 90">${dessin}</svg>`;
}

/** Les unités en disques partagés en parts ; les parts coloriées sont celles du numérateur.
 *  @param {number} nombreUnites @param {number} n @param {number} denominateur @param {ChampNumerateur} k @param {string} couleur
 *  @returns {MorceauHtml} un <svg> */
function svgDisque(nombreUnites, n, denominateur, k, couleur) {
  const dessin = [];
  const rayon = 80;
  for (let unite = 0; unite < nombreUnites; unite++) {
    const centreX = 100 + unite * 190,
      centreY = 95;
    for (let rang = 0; rang < denominateur; rang++) {
      const numeroPart = unite * denominateur + rang,
        angleDebut = (rang / denominateur) * 2 * Math.PI,
        angleFin = ((rang + 1) / denominateur) * 2 * Math.PI;
      /** @param {number} angle @returns {string} le point du bord du disque, à cet angle */
      const point = angle =>
        `${(centreX + rayon * Math.sin(angle)).toFixed(2)} ${(centreY - rayon * Math.cos(angle)).toFixed(2)}`;
      const coloriee = numeroPart < n ? couleur : "",
        grandArc = angleFin - angleDebut > Math.PI ? 1 : 0;
      dessin.push(
        denominateur === 1
          ? html`<circle cx="${centreX}" cy="${centreY}" r="${rayon}" class="fractionPart ${coloriee}" data-fraction="${k}" data-fraction-part-numero="${numeroPart}"/>`
          : html`<path d="M${centreX} ${centreY}L${point(angleDebut)}A${rayon} ${rayon} 0 ${grandArc} 1 ${point(angleFin)}Z"
            class="fractionPart ${coloriee}" data-fraction="${k}" data-fraction-part-numero="${numeroPart}"/>`
      );
    }
    dessin.push(html`<circle cx="${centreX}" cy="${centreY}" r="${rayon}" class="fractionContourUnite"/>`);
  }
  return html`<svg class="fractionDessin fractionDisque" viewBox="0 0 ${nombreUnites * 190 + 10} 190">${dessin}</svg>`;
}

/** La droite graduée par parts, avec un segment et un point à la fraction ; chaque graduation se clique.
 *  @param {number} nombreUnites @param {number} n @param {number} denominateur @param {ChampNumerateur} k @param {string} couleur
 *  @returns {MorceauHtml} un <svg> */
function svgDroite(nombreUnites, n, denominateur, k, couleur) {
  const longueur = 860,
    ordonnee = 55;
  /** @param {number} valeur @returns {number} l'abscisse de cette valeur sur la droite */
  const abscisseDe = valeur => 30 + (valeur / nombreUnites) * longueur;
  const dessin = [html`<line x1="20" y1="${ordonnee}" x2="${longueur + 45}" y2="${ordonnee}" class="droiteLigne"/>`];
  for (let graduation = 0; graduation <= nombreUnites * denominateur; graduation++) {
    const entiere = graduation % denominateur === 0;
    dessin.push(
      html`<line x1="${abscisseDe(graduation / denominateur)}" y1="${ordonnee - (entiere ? 18 : 11)}" x2="${abscisseDe(graduation / denominateur)}"
        y2="${ordonnee + (entiere ? 18 : 11)}" class="traitGraduation${entiere ? " traitFort" : ""}"/>
            <rect x="${abscisseDe(graduation / denominateur) - longueur / nombreUnites / denominateur / 2}" y="${ordonnee - 40}"
              width="${longueur / nombreUnites / denominateur}" height="80" class="droiteZoneDeClic" data-fraction="${k}" data-fraction-part-numero="${graduation - 1}"/>`
    );
    if (entiere)
      dessin.push(
        html`<text x="${abscisseDe(graduation / denominateur)}" y="${ordonnee + 45}" class="droiteNombre" style="font-size:24px">${graduation / denominateur}</text>`
      );
  }
  if (n > 0)
    dessin.push(
      html`<line x1="${abscisseDe(0)}" y1="${ordonnee}" x2="${abscisseDe(n / denominateur)}" y2="${ordonnee}" class="fractionSegment ${couleur}"/><circle
        cx="${abscisseDe(n / denominateur)}" cy="${ordonnee}" r="10" class="fractionPoint ${couleur}"/>`
    );
  return html`<svg class="fractionDessin" viewBox="0 0 ${longueur + 60} 110">${dessin}</svg>`;
}

export { grilleDUneUnite, svgBande, svgDisque, svgDroite };
