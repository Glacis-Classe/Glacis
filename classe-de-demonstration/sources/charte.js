/* Ce qui se répète dans les documents de la classe de démonstration, ajouté à la page avant de l'imprimer : l'en-tête et le pied de
   page, les numéros des exercices et leur pictogramme, les lettres muettes en gris, les lignes Seyès avec leur modèle en
   cursive, et les dessins de maths ou de sciences tracés d'après un nombre.
   Une page HTML ne contient ainsi que son contenu. Employé par fabriquer.py, qui imprime chaque page en PDF.
   Longueurs en millimètres dans tous les dessins. */

const ESPACE_SVG = "http://www.w3.org/2000/svg";
/** L'interligne Seyès : la hauteur d'une lettre comme « a ». */
const INTERLIGNE = 3;
/** Le corps de la cursive qui donne cette hauteur (Marelle : 960 unités de haut pour 2 000 unités de corps). */
const CORPS_CURSIVE = (INTERLIGNE * 2000) / 960;
/** Marelle dessine ses majuscules bâton sur deux interlignes ; à l'école elles en font trois. */
const ETIREMENT_DES_MAJUSCULES = 1.5;
const COULEURS = { fin: "#c7c3e3", epais: "#8c86c4", marge: "#e58a98", texte: "#1f2430", rouge: "#d32f45", bleu: "#2f6db5" };

/** Les pictogrammes des gestes, au trait, dans un carré de 24. */
const GESTES = {
  lire: "M12 6C9 4 6 4 3 5v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v13",
  ecrire: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  ecouter: "M8 20c3 2 5 0 5-3 0-2 4-4 4-8a6 6 0 0 0-12 0M9 10a2 2 0 0 1 4 0c0 2-2 2-2 4",
  dessiner: "M4 20l1-4L14 7l3 3-9 9zM12 21h9",
  compter: "M3 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  relier: "M3 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 7.500l10 9",
};
/** Les trois visages de « Comment ça s'est passé ? » : la courbe de la bouche. */
const BOUCHES = ["M7 14c2 4 8 4 10 0", "M7 16h10", "M7 17c2-4 8-4 10 0"];

/** Un élément SVG et ses attributs. */
function noeudSvg(nom, attributs = {}, enfants = []) {
  const noeud = document.createElementNS(ESPACE_SVG, nom);
  for (const [cle, valeur] of Object.entries(attributs)) noeud.setAttribute(cle, valeur);
  noeud.append(...enfants);
  return noeud;
}
/** Un rond en quatre courbes : Chromium écrit un « circle » en plusieurs dizaines de courbes, et le PDF grossit. */
function rond(x, y, rayon, attributs = {}) {
  const k = rayon * 0.5523;
  const arcs = [
    `M${x + rayon} ${y}C${x + rayon} ${y + k} ${x + k} ${y + rayon} ${x} ${y + rayon}`,
    `${x - k} ${y + rayon} ${x - rayon} ${y + k} ${x - rayon} ${y}`,
    `${x - rayon} ${y - k} ${x - k} ${y - rayon} ${x} ${y - rayon}`,
    `${x + k} ${y - rayon} ${x + rayon} ${y - k} ${x + rayon} ${y}Z`,
  ];
  return noeudSvg("path", { d: arcs.join(" "), ...attributs });
}
/** Un dessin à ses dimensions réelles, en millimètres. */
function dessin(largeur, hauteur, enfants) {
  const attributs = { viewBox: `0 0 ${largeur} ${hauteur}`, width: `${largeur}mm`, height: `${hauteur}mm` };
  return noeudSvg("svg", attributs, enfants);
}
/** Un pictogramme au trait dans un carré de 24. */
function pictogramme(trace, classe = "") {
  const attributs = { viewBox: "0 0 24 24", class: classe, fill: "none", stroke: "currentColor", "stroke-width": 2 };
  return noeudSvg("svg", { ...attributs, "stroke-linecap": "round", "stroke-linejoin": "round" }, [
    noeudSvg("path", { d: trace }),
  ]);
}
/** Un élément HTML, sa classe et son texte. */
function element(nom, classe = "", texte = "") {
  const noeud = document.createElement(nom);
  if (classe) noeud.className = classe;
  noeud.textContent = texte;
  return noeud;
}

/* ---------- en-tête, pied, exercices ---------- */
function visages() {
  const zone = element("div", "visages", "Comment ça s'est passé ?");
  for (const bouche of BOUCHES) {
    const visage = pictogramme(bouche);
    visage.setAttribute("stroke-width", 1.5);
    visage.append(rond(12, 12, 10.5), noeudSvg("path", { d: "M9 9h.1M15 9h.1" }));
    zone.append(visage);
  }
  return zone;
}
function poserEnTete(page) {
  const { sequence, matiere, sujet, visages: avecVisages } = page.dataset;
  const matiereDeLaPage = element("div", "matiere", sujet);
  matiereDeLaPage.prepend(element("b", "", matiere));
  const enTete = element("div", "enTete");
  enTete.append(element("div", "sequence", sequence), matiereDeLaPage);
  if (avecVisages !== "non") enTete.append(visages());
  page.prepend(enTete);
}
function poserPied(page, rang, nombre) {
  const pied = element("div", "pied");
  const credit = page.querySelector("img") ? "Dessins : OpenMoji, CC BY-SA 4.0" : "";
  pied.append(element("span", "", document.title), element("span", "", credit));
  pied.append(element("span", "", nombre > 1 ? `${rang + 1} / ${nombre}` : ""));
  page.append(pied);
}
/** Le numéro, le pictogramme et, pour une évaluation, la compétence et le nombre de points de chaque exercice d'une page ;
 *  data-premier-numero : une page qui continue la précédente. */
function numeroterLesExercices(page) {
  page.querySelectorAll(".exercice").forEach((exercice, rang) => {
    const titre = exercice.querySelector("h2");
    titre.prepend(element("span", "numero", rang + Number(page.dataset.premierNumero || 1)), pictogramme(GESTES[exercice.dataset.geste], "geste"));
    const { competence, points } = exercice.dataset;
    if (competence) titre.append(element("span", "competence", `${competence}   …… / ${points}`));
  });
}
/** Un signe double (« ? ! : ; ») ou un guillemet ne se sépare jamais de son mot en fin de ligne ; l'apostrophe est courbe. */
function soignerLaPonctuation() {
  const textes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (textes.nextNode()) {
    const noeud = textes.currentNode;
    noeud.data = noeud.data.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replaceAll("'", "’");
  }
}
/** Les lettres qui ne s'entendent pas, écrites entre accolades dans la page (« cha{t} »), passent en gris. */
function griserLesMuettes() {
  for (const zone of document.querySelectorAll(".lu, .texteLu"))
    zone.innerHTML = zone.innerHTML.replace(/\{(.+?)\}/g, '<span class="muette">$1</span>');
}

/* ---------- la cursive sur ses lignes ---------- */
/** Un texte en cursive posé sur sa ligne ; chaque majuscule est étirée depuis cette ligne. Rend la fin du texte. */
function ecrireEnCursive(svg, texte, gauche, base) {
  let position = gauche;
  for (const morceau of texte.match(/[A-ZÉÈÀ]|[^A-ZÉÈÀ]+/g) || []) {
    const majuscule = /^[A-ZÉÈÀ]$/.test(morceau);
    const attributs = { "font-family": "Marelle Baton", "font-size": CORPS_CURSIVE, fill: COULEURS.texte };
    const etirement = majuscule ? ETIREMENT_DES_MAJUSCULES : 1;
    const transform = `translate(${position} ${base}) scale(1 ${etirement})`;
    const noeud = noeudSvg("text", { ...attributs, transform }, [morceau]);
    noeud.style.textRendering = "geometricPrecision";
    noeud.style.whiteSpace = "pre";
    svg.append(noeud);
    position += noeud.getComputedTextLength();
  }
  return position;
}
/** Des lignes Seyès ; data-modele : un modèle en cursive par ligne, séparés par « | » (vide : la ligne reste à écrire). */
function tracerSeyes(zone) {
  const largeur = zone.clientWidth / (96 / 25.4);
  const modeles = (zone.dataset.modele || "").split("|");
  const lignes = Number(zone.dataset.lignes || modeles.length);
  const interlignes = 4 * lignes + 2;
  const svg = dessin(largeur, interlignes * INTERLIGNE + 0.5, []);
  for (let rang = 0; rang <= interlignes; rang++) {
    const y = rang * INTERLIGNE + 0.25;
    const epais = rang % 4 === 0;
    const trait = { x1: 0, x2: largeur, y1: y, y2: y, stroke: epais ? COULEURS.epais : COULEURS.fin };
    svg.append(noeudSvg("line", { ...trait, "stroke-width": epais ? 0.3 : 0.15 }));
  }
  const marge = { x1: 12, x2: 12, y1: 0, y2: interlignes * INTERLIGNE, stroke: COULEURS.marge, "stroke-width": 0.3 };
  svg.append(noeudSvg("line", marge));
  zone.append(svg);
  for (let ligne = 0; ligne < lignes; ligne++)
    ecrireEnCursive(svg, modeles[ligne] || "", 15, (ligne + 1) * 4 * INTERLIGNE + 0.25);
}
/** Un mot en cursive sans ligne, à ses dimensions (étiquettes à découper). */
function ecrireUneEtiquette(zone) {
  const texte = zone.dataset.cursive;
  const svg = dessin(80, 16, []);
  zone.append(svg);
  const fin = ecrireEnCursive(svg, texte, 0.5, 9.6) + 0.5;
  svg.setAttribute("viewBox", `0 0 ${fin} 16`);
  svg.setAttribute("width", `${fin}mm`);
}

/* ---------- les dessins tracés d'après un nombre ---------- */
/** Une suite de nombres qui paraît désordonnée, mais toujours la même pour un nombre de départ. */
function suiteDesordonnee(depart) {
  let etat = depart * 7919 + 17;
  return () => (etat = (etat * 48271) % 2147483647) / 2147483647;
}
/** Une collection de points à entourer par dix : une case par point, chacun un peu décalé. */
function points({ nombre, largeur = 160, hauteur = 34 }) {
  const cote = 6.6;
  const colonnes = Math.floor(largeur / cote);
  const tirage = suiteDesordonnee(Number(nombre));
  const places = Array.from({ length: colonnes * Math.floor(hauteur / cote) }, (_, rang) => rang);
  places.sort((premiere, seconde) => ((premiere * 7919) % 101) - ((seconde * 7919) % 101));
  const ronds = places.slice(0, nombre).map(place => {
    const cx = (place % colonnes) * cote + 2.4 + tirage() * 1.8;
    const cy = Math.floor(place / colonnes) * cote + 2.4 + tirage() * 1.8;
    return rond(cx, cy, 2, { fill: "none", stroke: COULEURS.rouge, "stroke-width": 0.5 });
  });
  return dessin(largeur, hauteur, ronds);
}
/** Des barres de dix et des cubes seuls. */
function barres({ dizaines, unites }) {
  const cote = 3.2;
  const cube = (x, y) =>
    noeudSvg("rect", { x, y, width: cote, height: cote, fill: "#fff", stroke: COULEURS.bleu, "stroke-width": 0.35 });
  const dessins = [];
  for (let barre = 0; barre < dizaines; barre++)
    for (let rang = 0; rang < 10; rang++) dessins.push(cube(barre * 5 + 0.3, rang * cote + 0.3));
  const debut = dizaines * 5 + 3;
  for (let rang = 0; rang < unites; rang++)
    dessins.push(cube(debut + Math.floor(rang / 5) * 5, (9 - (rang % 5) * 1.6) * cote + 0.3));
  return dessin(debut + 10, 10 * cote + 0.6, dessins);
}
/** Un thermomètre à liquide gradué de 0 à 30 ; sans température, il reste à colorier. */
function thermometre({ temperature }) {
  const base = 74;
  const hauteurDe = degres => base - 6 - degres * 2;
  const traits = [
    noeudSvg("rect", { x: 9, y: 3, width: 5, height: 68, rx: 2.5, fill: "#fff", stroke: COULEURS.texte, "stroke-width": 0.4 }),
    rond(11.5, base, 5, { fill: COULEURS.rouge, stroke: COULEURS.texte, "stroke-width": 0.4 }),
  ];
  const niveau = hauteurDe(Number(temperature || 0));
  traits.push(noeudSvg("rect", { x: 10.3, y: niveau, width: 2.4, height: base - niveau, fill: COULEURS.rouge }));
  for (let degres = 0; degres <= 30; degres++) {
    const y = hauteurDe(degres);
    const dizaine = degres % 10 === 0;
    const trait = { x1: 14, x2: dizaine ? 19 : degres % 5 === 0 ? 17.5 : 16, y1: y, y2: y, stroke: COULEURS.texte };
    traits.push(noeudSvg("line", { ...trait, "stroke-width": dizaine ? 0.45 : 0.2 }));
    if (dizaine) traits.push(noeudSvg("text", { x: 20, y: y + 1.5, "font-size": 4.4 }, [degres]));
  }
  traits.push(noeudSvg("text", { x: 27, y: 8, "font-size": 4.4 }, ["°C"]));
  return dessin(34, 80, traits);
}
/** La bande des nombres ; « vides » : les nombres laissés à écrire. */
function bande({ de, jusqua, vides = "" }) {
  const aEcrire = vides.split(" ").map(Number);
  const cases = [];
  const cote = 160 / (jusqua - de + 1);
  for (let nombre = Number(de); nombre <= jusqua; nombre++) {
    const x = (nombre - de) * cote + 0.3;
    cases.push(noeudSvg("rect", { x, y: 0.3, width: cote, height: 12, fill: "none", stroke: COULEURS.texte, "stroke-width": 0.35 }));
    if (!aEcrire.includes(nombre))
      cases.push(noeudSvg("text", { x: x + cote / 2, y: 8.6, "font-size": 6.4, "text-anchor": "middle" }, [nombre]));
  }
  return dessin(161, 12.6, cases);
}
/** Le plan de la classe, vu de dessus, sans prénom (les mêmes places que dans Préparer › Plan de classe). */
function plan() {
  const rectangle = (x, y, width, height, nom = "", fill = "#fff") => {
    const cadre = { x: x - width / 2, y: y - height / 2, width, height, rx: 4, fill, stroke: COULEURS.texte, "stroke-width": 2 };
    const texte = noeudSvg("text", { x, y: y + 7, "font-size": 20, "text-anchor": "middle" }, [nom]);
    return [noeudSvg("rect", cadre), texte];
  };
  const formes = [noeudSvg("rect", { x: 2, y: 2, width: 896, height: 696, fill: "none", stroke: COULEURS.texte, "stroke-width": 5 })];
  formes.push(...rectangle(450, 16, 320, 26, "le tableau", "#dfe3e8"), ...rectangle(770, 85, 140, 60, "le bureau", "#f1e6d3"));
  formes.push(...rectangle(175, 600, 220, 160, "le coin lecture", "#fff5d6"), ...rectangle(720, 665, 130, 45, "les jeux", "#dfe3e8"));
  formes.push(...rectangle(6, 230, 12, 180, "", "#bfe0f5"), ...rectangle(6, 480, 12, 180, "", "#bfe0f5"), ...rectangle(893, 610, 14, 90, "", "#c99a6b"));
  for (let rang = 0; rang < 3; rang++)
    for (let table = 0; table < 4; table++) {
      const x = 165 + 190 * table;
      const y = 190 + 115 * rang;
      formes.push(...rectangle(x, y, 130, 50));
      formes.push(noeudSvg("line", { x1: x, x2: x, y1: y - 25, y2: y + 25, stroke: COULEURS.texte, "stroke-width": 1 }));
      for (const cote of [-32, 32])
        formes.push(rond(x + cote, y + 40, 11, { fill: "#fff", stroke: COULEURS.texte, "stroke-width": 2 }));
    }
  formes.push(rond(500, 610, 55, { fill: "#fff", stroke: COULEURS.texte, "stroke-width": 2 }));
  const svg = noeudSvg("svg", { viewBox: "0 0 900 700", width: "164mm", height: "127.5mm" }, formes);
  return svg;
}
/** Les dessins simples que la banque d'images n'a pas : un chou, une olive, une fillette, un glaçon. Carré de 24. */
const DESSINS_SIMPLES = {
  chou: '<circle cx="12" cy="13" r="9" fill="#cfe8b8"/><path d="M12 22V9M12 15C8 14 5 11 4.5 8.5M12 15c4-1 7-4 7.500-6.500M12 19c-3-.5-6-2-7.500-4M12 19c3-.5 6-2 7.500-4M8 5.500c2-2 6-2 8 0"/>',
  olive: '<ellipse cx="11" cy="15" rx="6" ry="7.500" fill="#a9c46c"/><path d="M12 7.500c1-3 3-5 6-5.500-.5 3.500-2.500 5.500-6 5.500zM9 11c-1 1.500-1.500 3-1 5"/>',
  fillette:
    '<path d="M12 2C8 2 6.500 5 6.500 8.500L4 21h16L17.500 8.500C17.500 5 16 2 12 2z" fill="#e2574c"/><circle cx="12" cy="8" r="3.300" fill="#fbe3d0"/><path d="M11 7.800h.1M13 7.800h.1M11 9.300c.7.600 1.300.600 2 0M12 13v4"/>',
  glacon: '<path d="M4 8l8-4 8 4v9l-8 4-8-4z" fill="#dff1fb"/><path d="M4 8l8 4 8-4M12 12v9M7 12.500v2"/>',
};
function dessinSimple({ nom, taille = "" }) {
  const svg = pictogramme("", `dessinSimple vignette ${taille}`);
  svg.setAttribute("stroke-width", 1.1);
  svg.innerHTML = DESSINS_SIMPLES[nom];
  return svg;
}
const DESSINS = { points, barres, thermometre, bande, plan, simple: dessinSimple };

/* ---------- la page se complète, puis le dit ---------- */
document.fonts.ready
  .then(() => Promise.all(["16px 'Glacis Lecture'", "700 16px 'Glacis Lecture'", "16px 'Marelle Baton'"].map(police => document.fonts.load(police))))
  .then(() => {
    const pages = document.querySelectorAll(".page");
    pages.forEach(numeroterLesExercices);
    pages.forEach(poserEnTete);
    pages.forEach((page, rang) => poserPied(page, rang, pages.length));
    soignerLaPonctuation();
    griserLesMuettes();
    document.querySelectorAll("[data-dessin]").forEach(zone => zone.append(DESSINS[zone.dataset.dessin](zone.dataset)));
    document.querySelectorAll(".seyes").forEach(tracerSeyes);
    document.querySelectorAll("[data-cursive]").forEach(ecrireUneEtiquette);
    document.documentElement.dataset.pret = "oui";
  });
