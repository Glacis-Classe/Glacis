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
const COULEURS = {
  fin: "#c7c3e3",
  epais: "#8c86c4",
  marge: "#e58a98",
  texte: "#1f2430",
  rouge: "#d32f45",
  bleu: "#2f6db5",
};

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
    titre.prepend(
      element("span", "numero", rang + Number(page.dataset.premierNumero || 1)),
      pictogramme(GESTES[exercice.dataset.geste], "geste")
    );
    const { competence, points } = exercice.dataset;
    if (competence) titre.append(element("span", "competence", `${competence}   …… / ${points}`));
  });
}
/** Un signe double (« ? ! : ; ») ou un guillemet ne se sépare jamais de son mot en fin de ligne ; l'apostrophe est courbe. */
function soignerLaPonctuation() {
  const textes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (textes.nextNode()) {
    const noeud = textes.currentNode;
    noeud.data = noeud.data
      .replace(/ ([?!:;»])/g, "\u00a0$1")
      .replace(/« /g, "«\u00a0")
      .replaceAll("'", "’");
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
    noeudSvg("rect", {
      x: 9,
      y: 3,
      width: 5,
      height: 68,
      rx: 2.5,
      fill: "#fff",
      stroke: COULEURS.texte,
      "stroke-width": 0.4,
    }),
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
    cases.push(
      noeudSvg("rect", {
        x,
        y: 0.3,
        width: cote,
        height: 12,
        fill: "none",
        stroke: COULEURS.texte,
        "stroke-width": 0.35,
      })
    );
    if (!aEcrire.includes(nombre))
      cases.push(noeudSvg("text", { x: x + cote / 2, y: 8.6, "font-size": 6.4, "text-anchor": "middle" }, [nombre]));
  }
  return dessin(161, 12.6, cases);
}
/** Le plan de la classe, vu de dessus, sans prénom (les mêmes places que dans Préparer › Plan de classe). */
function plan() {
  const rectangle = (x, y, width, height, nom = "", fill = "#fff") => {
    const cadre = {
      x: x - width / 2,
      y: y - height / 2,
      width,
      height,
      rx: 4,
      fill,
      stroke: COULEURS.texte,
      "stroke-width": 2,
    };
    const texte = noeudSvg("text", { x, y: y + 7, "font-size": 20, "text-anchor": "middle" }, [nom]);
    return [noeudSvg("rect", cadre), texte];
  };
  const formes = [
    noeudSvg("rect", { x: 2, y: 2, width: 896, height: 696, fill: "none", stroke: COULEURS.texte, "stroke-width": 5 }),
  ];
  formes.push(
    ...rectangle(450, 16, 320, 26, "le tableau", "#dfe3e8"),
    ...rectangle(770, 85, 140, 60, "le bureau", "#f1e6d3")
  );
  formes.push(
    ...rectangle(175, 600, 220, 160, "le coin lecture", "#fff5d6"),
    ...rectangle(720, 665, 130, 45, "les jeux", "#dfe3e8")
  );
  formes.push(
    ...rectangle(6, 230, 12, 180, "", "#bfe0f5"),
    ...rectangle(6, 480, 12, 180, "", "#bfe0f5"),
    ...rectangle(893, 610, 14, 90, "", "#c99a6b")
  );
  for (let rang = 0; rang < 3; rang++)
    for (let table = 0; table < 4; table++) {
      const x = 165 + 190 * table;
      const y = 190 + 115 * rang;
      formes.push(...rectangle(x, y, 130, 50));
      formes.push(
        noeudSvg("line", { x1: x, x2: x, y1: y - 25, y2: y + 25, stroke: COULEURS.texte, "stroke-width": 1 })
      );
      for (const cote of [-32, 32])
        formes.push(rond(x + cote, y + 40, 11, { fill: "#fff", stroke: COULEURS.texte, "stroke-width": 2 }));
    }
  formes.push(rond(500, 610, 55, { fill: "#fff", stroke: COULEURS.texte, "stroke-width": 2 }));
  const svg = noeudSvg("svg", { viewBox: "0 0 900 700", width: "164mm", height: "127.5mm" }, formes);
  return svg;
}
/** Les dessins simples que la banque d'images n'a pas : un chou, une olive, une fillette, sa mère, un verre d'eau, un glaçon. Carré de 24. */
const DESSINS_SIMPLES = {
  chou: '<path d="M12 21.500C6.500 22.500 2 19 1.500 13.500c-.2-2 .8-3.500 2.300-3.800L12 12zM12 21.500c5.500 1 10-2.500 10.500-8 .2-2-.8-3.500-2.300-3.800L12 12z" fill="#8cbf6c"/><path d="M12 20.500c-5 0-8-4-7.500-8.500C5 7 8 3.500 12 3.500S19 7 19.500 12c.5 4.500-2.500 8.500-7.500 8.500z" fill="#d8edc2"/><path d="M12 20.500C7.500 17 7 9 13.500 4M12 20.500c4.500-3 6-8.500 3-14M9.300 13.500C7.500 12.500 6.300 11 6 9M9.800 16.500c-2 0-3.800-1-4.800-2.500M14.800 15c1.700-.5 3-1.700 3.700-3.500"/>',
  olive:
    '<ellipse cx="11" cy="15" rx="6" ry="7.500" fill="#a9c46c"/><path d="M12 7.500c1-3 3-5 6-5.500-.5 3.500-2.500 5.500-6 5.500zM9 11c-1 1.500-1.500 3-1 5"/>',
  fillette:
    '<path d="M12 2C8 2 6.500 5 6.500 8.500L4 21h16L17.500 8.500C17.500 5 16 2 12 2z" fill="#e2574c"/><circle cx="12" cy="8" r="3.300" fill="#fbe3d0"/><path d="M11 7.800h.1M13 7.800h.1M11 9.300c.7.600 1.300.600 2 0M12 13v4"/>',
  mere: '<path d="M12 9.500c-3 0-4.500 1.800-4.800 4.500L6 22.500h12L16.800 14c-.3-2.700-1.800-4.500-4.800-4.500z" fill="#6f9fd8"/><circle cx="12" cy="1.900" r="1.500" fill="#7a5230"/><circle cx="12" cy="6" r="3.500" fill="#fbe3d0"/><path d="M8.500 6c0-3 1.500-3.800 3.500-3.800s3.500.8 3.500 3.800c-1-1.700-2-2.300-3.500-2.300S9.500 4.300 8.500 6z" fill="#7a5230"/><path d="M10.900 6h.1M13 6h.1M11 7.600c.7.600 1.300.600 2 0M9.500 14v5M14.500 14v5"/>',
  verre: '<path d="M6.500 9.500h11L16.500 21h-9z" fill="#bfe3f7"/><path d="M6 4l1.500 17h9L18 4z"/>',
  glacon: '<path d="M4 8l8-4 8 4v9l-8 4-8-4z" fill="#dff1fb"/><path d="M4 8l8 4 8-4M12 12v9M7 12.500v2"/>',
};
function dessinSimple({ nom, taille = "" }) {
  const svg = pictogramme("", `dessinSimple vignette ${taille}`);
  svg.setAttribute("stroke-width", 1.1);
  svg.innerHTML = DESSINS_SIMPLES[nom];
  return svg;
}
/** Une bande partagée en parts égales ; « coloriees » : les premières parts sont en couleur. */
function bandeDeParts({ parts, coloriees = 0, largeur = 120 }) {
  const part = largeur / parts;
  const cases = Array.from({ length: parts }, (_, rang) => {
    const fill = rang < coloriees ? "#f0a9b3" : "#fff";
    return noeudSvg("rect", {
      x: rang * part + 0.3,
      y: 0.3,
      width: part,
      height: 8,
      fill,
      stroke: COULEURS.texte,
      "stroke-width": 0.4,
    });
  });
  return dessin(Number(largeur) + 0.6, 8.6, cases);
}
/** Une demi-droite graduée de « de » à « jusqua », chaque unité partagée en « parts » ; « fleches » : les graduations montrées
 *  par une lettre, comptées depuis le début. */
function droite({ de, jusqua, parts, fleches = "", largeur = 155 }) {
  const graduations = (jusqua - de) * parts;
  const pas = (largeur - 12) / graduations;
  const placeDe = rang => 4 + rang * pas;
  const trait = { stroke: COULEURS.texte, "stroke-width": 0.4 };
  const traits = [noeudSvg("path", { d: `M4 14H${largeur - 1}m-2.5-1.5l2.5 1.5l-2.500 1.5`, fill: "none", ...trait })];
  for (let rang = 0; rang <= graduations; rang++) {
    const entier = rang % parts === 0;
    const haut = entier ? 2.6 : 1.6;
    traits.push(noeudSvg("line", { x1: placeDe(rang), x2: placeDe(rang), y1: 14 - haut, y2: 14 + haut, ...trait }));
    if (entier)
      traits.push(
        noeudSvg("text", { x: placeDe(rang), y: 21.5, "font-size": 4.6, "text-anchor": "middle" }, [
          Number(de) + rang / parts,
        ])
      );
  }
  fleches
    .split(" ")
    .filter(Boolean)
    .forEach((rang, numero) => {
      const x = placeDe(Number(rang));
      traits.push(
        noeudSvg("path", {
          d: `M${x} 5v5.500m-1.2-1.8l1.200 1.8l1.200-1.8`,
          fill: "none",
          stroke: COULEURS.rouge,
          "stroke-width": 0.5,
        })
      );
      traits.push(
        noeudSvg("text", { x, y: 4, "font-size": 4.4, "text-anchor": "middle", fill: COULEURS.rouge }, [
          "ABCDEF"[numero],
        ])
      );
    });
  return dessin(largeur, 23, traits);
}
/** Un numéro de légende dans son rond. */
function repere(x, y, numero) {
  const texte = noeudSvg("text", { x, y: y + 1.6, "font-size": 4.4, "font-weight": 700, "text-anchor": "middle" }, [
    numero,
  ]);
  return [rond(x, y, 3.2, { fill: "#fff", stroke: COULEURS.texte, "stroke-width": 0.4 }), texte];
}
/** Le plan d'une seigneurie imaginaire : château, église, village, réserve, tenures, moulin, forêt ; les lieux sont numérotés. */
function seigneurie() {
  const forme = (d, fill, options = {}) =>
    noeudSvg("path", { d, fill, stroke: "#6d5a3a", "stroke-width": 0.4, "stroke-linejoin": "round", ...options });
  const maison = (x, y) => forme(`M${x} ${y}v-4l3.500-3l3.500 3v4z`, "#e9c9a0");
  const arbre = (x, y) => [
    forme(`M${x} ${y}v3`, "none"),
    rond(x, y - 1.5, 2.6, { fill: "#8fbf7a", stroke: "#4f7d3e", "stroke-width": 0.3 }),
  ];
  const sillons = (x, y, largeur, hauteur) =>
    Array.from({ length: Math.floor(hauteur / 3) }, (_, rang) =>
      forme(`M${x + 1} ${y + 2 + rang * 3}h${largeur - 2}`, "none", { "stroke-width": 0.2 })
    );
  const champ = (x, y, largeur, hauteur, fill) => [
    forme(`M${x} ${y}h${largeur}v${hauteur}h${-largeur}z`, fill),
    ...sillons(x, y, largeur, hauteur),
  ];
  const arbres = [
    [10, 12],
    [17, 8],
    [24, 14],
    [31, 8],
    [12, 22],
    [20, 20],
    [28, 23],
    [38, 15],
    [36, 24],
  ];
  const formes = [
    forme("M0.300 0.300h164.400v84.400h-164.400z", "#eef4de"),
    ...arbres.flatMap(([x, y]) => arbre(x, y)),
    forme("M165 50C140 46 128 62 108 60S78 74 62 85h7C84 77 92 66 109 66S142 53 165 57z", "#bfe0f5", {
      stroke: "#6fa9cc",
    }),
    forme("M62 24h30v-16h-4v3h-4v-3h-4v3h-6v-3h-4v3h-4v-3h-4z", "#d9d2c5"),
    forme("M74 24v-5a3 3 0 0 1 6 0v5z", "#7a6a55"),
    ...champ(102, 6, 56, 30, "#f3dd8d"),
    ...champ(6, 42, 16, 15, "#e8d9a8"),
    ...champ(24, 42, 16, 15, "#dcc98e"),
    ...champ(6, 60, 16, 18, "#dcc98e"),
    ...champ(24, 60, 16, 18, "#e8d9a8"),
    ...[
      [56, 50],
      [66, 53],
      [76, 48],
      [60, 62],
    ].map(([x, y]) => maison(x, y)),
    forme("M88 52v-9h10v9zM98 52v-14l2.500-4l2.500 4v14z", "#f1e9dc"),
    forme("M128 52v-8l4-3l4 3v8z", "#e9c9a0"),
    rond(138.5, 51, 4, { fill: "none", stroke: "#6d5a3a", "stroke-width": 0.8 }),
  ];
  const reperes = [
    [77, 30],
    [108, 42],
    [71, 41],
    [130, 21],
    [23, 58.5],
    [126, 46],
    [24, 30],
  ].flatMap(([x, y], rang) => repere(x, y, rang + 1));
  return dessin(165, 85, [...formes, ...reperes]);
}
/** Une filtration, sans ses mots : un verre versé, un entonnoir et son papier, un second verre. */
function filtration() {
  const trait = { fill: "none", stroke: COULEURS.texte, "stroke-width": 0.5, "stroke-linejoin": "round" };
  const points = Array.from({ length: 12 }, (_, rang) =>
    rond(49 + (rang % 6) * 1.6, 35 + Math.floor(rang / 6) * 1.8, 0.45, { fill: "#a07a3c" })
  );
  const formes = [
    noeudSvg("path", { d: "M12 10l20-7l7 16l-20 8z", ...trait }),
    noeudSvg("path", { d: "M17 20l20-5.500l1.800 4.300l-19.600 7.700z", fill: "#cbb384" }),
    noeudSvg("path", { d: "M39 19c3 1 5 4 6 9", ...trait, stroke: "#b59a63", "stroke-width": 1.2 }),
    noeudSvg("path", { d: "M36 24l14 18v11h6v-11l14-18", ...trait }),
    noeudSvg("path", { d: "M39.500 25l13.500 16l13.500-16", ...trait, "stroke-dasharray": "1.5 1" }),
    noeudSvg("path", { d: "M44 30.500h18l-9 10.500z", fill: "#e3d5b4" }),
    ...points,
    noeudSvg("path", { d: "M53 55v4", ...trait, stroke: COULEURS.bleu, "stroke-width": 0.9 }),
    noeudSvg("path", { d: "M39 69h28v12h-28z", fill: "#d4ebf8" }),
    noeudSvg("path", { d: "M39 58v23h28v-23", ...trait }),
  ];
  const mots = [
    [30, 20, 92, 8],
    [64, 28, 92, 24],
    [56, 36, 92, 40],
    [50, 50, 92, 56],
    [62, 75, 92, 74],
  ];
  const fleches = mots.flatMap(([x1, y1, x2, y2]) => [
    noeudSvg("line", { x1, y1, x2, y2, stroke: COULEURS.texte, "stroke-width": 0.3 }),
    noeudSvg("line", {
      x1: x2 + 1,
      x2: 150,
      y1: y2 + 2,
      y2: y2 + 2,
      stroke: COULEURS.texte,
      "stroke-width": 0.3,
      "stroke-dasharray": "0.8 0.8",
    }),
  ]);
  return dessin(155, 84, [...formes, ...fleches]);
}
const DESSINS = {
  points,
  barres,
  thermometre,
  bande,
  plan,
  bandeDeParts,
  droite,
  seigneurie,
  filtration,
  simple: dessinSimple,
};

/* ---------- la page se complète, puis le dit ---------- */
document.fonts.ready
  .then(() =>
    Promise.all(
      ["16px 'Glacis Lecture'", "700 16px 'Glacis Lecture'", "16px 'Marelle Baton'"].map(police =>
        document.fonts.load(police)
      )
    )
  )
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
