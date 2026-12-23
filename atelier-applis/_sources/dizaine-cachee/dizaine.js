/* =====================================================================
   LA DIZAINE CACHÉE — script de l'appli (maquette)
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure (SPDX : GPL-3.0-or-later).
   Idée : une dizaine, c'est dix unités, rangées en barre ou en vrac. L'appli entoure les dizaines cachées dans les cubes
   en vrac, puis les range en barres sous les yeux des élèves : rien n'est fabriqué, la dizaine était déjà là.
   Quatre modes (déclarés au canevas commun, posés dans la barre de menus de Glacis) : Manipuler, Cachée ?, Combien ?,
   Pareil ?. Aucune voix de synthèse : l'adulte lit.
   ===================================================================== */
// les petits outils communs des applis (voir l'en-tête de _canevas/canevas.js)
const { chercher, html, poser, poserALaFin } = Canevas;
const CLE = "applis-classe.dizaine-cachee";
const pluriel = (quantite, mot) => `${quantite} ${mot}${quantite > 1 ? "s" : ""}`;

/* hasard reproductible : une même graine redonne la même question (Rejouer, redimensionnement) */
function hasard(graine) {
  let etat = graine >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let brouille = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    brouille = (brouille + Math.imul(brouille ^ (brouille >>> 7), 61 | brouille)) ^ brouille;
    return ((brouille ^ (brouille >>> 14)) >>> 0) / 4294967296;
  };
}
const entre = (tirage, minimum, maximum) => minimum + Math.floor(tirage() * (maximum - minimum + 1));

/* ---------- géométrie du lasso : enveloppe convexe des cubes entourés ---------- */
function enveloppe(points) {
  points = [...new Map(points.map(point => [point.join(), point])).values()].sort(
    (premier, second) => premier[0] - second[0] || premier[1] - second[1]
  );
  if (points.length < 3) return points;
  const produitVectoriel = (origine, premier, second) =>
    (premier[0] - origine[0]) * (second[1] - origine[1]) - (premier[1] - origine[1]) * (second[0] - origine[0]);
  const bas = [],
    haut = [];
  for (const point of points) {
    while (bas.length > 1 && produitVectoriel(bas[bas.length - 2], bas[bas.length - 1], point) <= 0) bas.pop();
    bas.push(point);
  }
  for (const point of [...points].reverse()) {
    while (haut.length > 1 && produitVectoriel(haut[haut.length - 2], haut[haut.length - 1], point) <= 0) haut.pop();
    haut.push(point);
  }
  return bas.slice(0, -1).concat(haut.slice(0, -1));
}
/** Les points d'un cercle de rayon donné : de quoi dessiner le lasso autour d'un cube. */
function anneau(centreX, centreY, rayon, nombrePoints = 16) {
  const points = [];
  for (let i = 0; i < nombrePoints; i++)
    points.push([
      centreX + rayon * Math.cos((2 * Math.PI * i) / nombrePoints),
      centreY + rayon * Math.sin((2 * Math.PI * i) / nombrePoints),
    ]);
  return points;
}
/** La distance d'un point à un polygone (0 s'il est dedans). */
function distance(point, poly) {
  const dedans = poly.every((sommet, i) => {
    const suivant = poly[(i + 1) % poly.length];
    return (suivant[0] - sommet[0]) * (point[1] - sommet[1]) - (suivant[1] - sommet[1]) * (point[0] - sommet[0]) >= 0;
  });
  if (dedans) return 0;
  let plusProche = 1e9;
  poly.forEach((sommet, i) => {
    const suivant = poly[(i + 1) % poly.length],
      dx = suivant[0] - sommet[0],
      dy = suivant[1] - sommet[1],
      longueurCarree = dx * dx + dy * dy || 1e-9;
    const fraction = Math.max(
      0,
      Math.min(1, ((point[0] - sommet[0]) * dx + (point[1] - sommet[1]) * dy) / longueurCarree)
    );
    plusProche = Math.min(
      plusProche,
      Math.hypot(point[0] - sommet[0] - fraction * dx, point[1] - sommet[1] - fraction * dy)
    );
  });
  return plusProche;
}

/* =====================================================================
   SCÈNE : des cubes posés sur la feuille. Chaque cube garde son élément d'un bout à l'autre ; on change sa PLACE
   (en barre, en vrac, rangé à côté des barres, empilé) et la transition CSS le fait voyager.
   ===================================================================== */
class Scene {
  /** Pose le calque des cubes (et le dessin du lasso) dans l'élément hôte. */
  constructor(hote) {
    this.element = document.createElement("div");
    this.element.className = "calqueDeCubes";
    this.element.style.cssText = "position:absolute;inset:0";
    hote.append(this.element);
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.svg.setAttribute("class", "lasso");
    this.element.append(this.svg);
    this.items = [];
    this.marges = { debut: 0, reserve: 0 };
    this.groupes = [];
  }
  /** Les mesures de la scène : taille du calque, marge, taille d'un cube et écart entre deux barres. */
  dims() {
    const largeur = this.element.clientWidth,
      hauteur = this.element.clientHeight,
      pad = Math.max(10, Math.min(largeur, hauteur) * 0.045);
    const tailleCube = Math.max(16, Math.min(58, (hauteur - 2 * pad) / 10.6));
    return {
      W: largeur,
      H: hauteur,
      pad,
      tailleCube,
      ecartBarres: tailleCube * 1.55,
    };
  }
  /** Retire tous les cubes et les lassos de la scène. */
  vider() {
    this.items.forEach(cube => cube.element.remove());
    this.items = [];
    this.svg.innerHTML = "";
    this.groupes = [];
  }
  /** Crée l'élément d'un cube et le range dans la scène. */
  cube(cube) {
    const element = document.createElement("div");
    element.className = "cube cubeDeScene";
    cube.element = element;
    this.element.insertBefore(element, this.svg);
    this.items.push(cube);
    return cube;
  }
  /* une collection : nb barres (à gauche) et nv cubes en vrac ; les dizaines cachées = paquets de 10 pris de gauche à
     droite, chacun entourable sans toucher un autre cube */
  poser(nombreBarres, nombreVrac, graine, reserve = 0) {
    // vider la scène, poser les barres complètes, puis chaque cube en vrac à une place libre
    this.vider();
    this.marges = { debut: nombreBarres, reserve };
    for (let numeroBarre = 0; numeroBarre < nombreBarres; numeroBarre++)
      for (let i = 0; i < 10; i++) this.cube({ place: "barre", numeroBarre, i });
    const { W: largeur, H: hauteur, pad, tailleCube, ecartBarres } = this.dims();
    const bordGauche = pad + nombreBarres * ecartBarres + (nombreBarres ? 0.9 * tailleCube : 0),
      bordDroit = largeur * (1 - reserve) - pad,
      bordHaut = pad,
      bordBas = hauteur - pad;
    const w = Math.max(tailleCube * 4, bordDroit - bordGauche - tailleCube),
      h = Math.max(tailleCube * 4, bordBas - bordHaut - tailleCube),
      nombreGroupes = Math.floor(nombreVrac / 10);
    let points = [],
      groupes = [];
    for (let essai = 0; essai < 600; essai++) {
      const tirage = hasard(graine * 977 + essai);
      points = [];
      for (let tentative = 0; points.length < nombreVrac && tentative < 5000; tentative++) {
        const point = [tirage() * w, tirage() * h];
        if (
          points.every(autrePoint => Math.hypot(autrePoint[0] - point[0], autrePoint[1] - point[1]) > tailleCube * 1.6)
        )
          points.push(point);
      }
      if (points.length < nombreVrac) continue;
      const ordre = points.map((point, i) => i).sort((premier, second) => points[premier][0] - points[second][0]);
      groupes = [];
      for (let numeroGroupe = 0; numeroGroupe < nombreGroupes; numeroGroupe++)
        groupes.push(ordre.slice(numeroGroupe * 10, numeroGroupe * 10 + 10));
      const groupesEntourables = groupes.every(groupe => {
        const poly = enveloppe(groupe.flatMap(i => anneau(points[i][0], points[i][1], tailleCube)));
        const autres = new Set(groupes.filter(autreGroupe => autreGroupe !== groupe).flat());
        return points.every(
          (point, i) =>
            groupe.includes(i) || distance(point, poly) >= (autres.has(i) ? tailleCube * 2.15 : tailleCube * 0.85)
        );
      });
      if (groupesEntourables) {
        this.rot = points.map(() => tirage() * 56 - 28);
        break;
      }
    }
    const libres = points.map((point, i) =>
      this.cube({
        place: "libre",
        fractionX: point[0] / w,
        fractionY: point[1] / h,
        rotation: this.rot?.[i] || 0,
      })
    );
    this.groupes = groupes.map(groupe => groupe.map(i => libres[i]));
    this.instant();
    return this;
  }
  /** Le nombre de barres posées : le plus grand numéro de barre, plus un. */
  get barres() {
    return this.items
      .filter(cube => cube.place === "barre")
      .reduce((maximum, cube) => Math.max(maximum, cube.numeroBarre + 1), 0);
  }
  get libres() {
    return this.items.filter(cube => cube.place === "libre");
  }
  /** Le coin haut-gauche (et l'inclinaison) d'un cube selon sa place : barre, pile, rangée ou en vrac. */
  position(cube, dimensions) {
    const { W: largeur, H: hauteur, pad, tailleCube, ecartBarres } = dimensions;
    if (cube.place === "barre" || cube.place === "pile" || cube.place === "fantome") {
      const ecart = cube.place === "barre" ? 0 : tailleCube * 0.1;
      return [pad + cube.numeroBarre * ecartBarres, hauteur - pad - (cube.i + 1) * tailleCube - cube.i * ecart, 0];
    }
    if (cube.place === "rang") {
      const colonne = cube.k % 5,
        ligne = Math.floor(cube.k / 5);
      return [
        pad + cube.apres * ecartBarres + 0.9 * tailleCube + colonne * tailleCube * 1.25,
        hauteur - pad - (ligne + 1) * tailleCube * 1.25,
        0,
      ];
    }
    const bordGauche = pad + this.marges.debut * ecartBarres + (this.marges.debut ? 0.9 * tailleCube : 0),
      bordDroit = largeur * (1 - this.marges.reserve) - pad;
    const w = Math.max(tailleCube * 4, bordDroit - bordGauche - tailleCube),
      h = Math.max(tailleCube * 4, hauteur - 2 * pad - tailleCube);
    return [bordGauche + cube.fractionX * w, pad + cube.fractionY * h, cube.rotation];
  }
  /** Place chaque cube à l'écran selon sa place et met à jour ses classes (barre, haut, bas, étiquette). */
  placer() {
    const dimensions = this.dims();
    this.element.style.setProperty("--cube", dimensions.tailleCube + "px");
    for (const cube of this.items) {
      const [decalageX, decalageY, rotation] = this.position(cube, dimensions);
      cube.element.style.transform = `translate(${decalageX.toFixed(1)}px,${decalageY.toFixed(1)}px) rotate(${rotation.toFixed(1)}deg)`;
      const colle = cube.place === "barre";
      cube.element.classList.toggle("enDizaine", colle);
      cube.element.classList.toggle("haut", colle && cube.i === 9);
      cube.element.classList.toggle("partieBasse", colle && cube.i === 0);
      cube.element.classList.toggle("fantome", cube.place === "fantome");
      cube.element.classList.toggle("etiquetteDizaine", colle && cube.i === 5);
    }
  }
  /** Place les cubes sans transition : on coupe l'animation le temps de poser, puis on la rétablit. */
  instant() {
    this.element.classList.add("instant");
    this.placer();
    void this.element.offsetWidth;
    this.element.classList.remove("instant");
  }
  /* lassos autour des groupes donnés (ou effacés) */
  lassos(groupes) {
    const dimensions = this.dims();
    this.svg.innerHTML = "";
    for (const groupe of groupes) {
      const points = groupe.flatMap(cube => {
        const [x, y] = this.position(cube, dimensions);
        return anneau(x + dimensions.tailleCube / 2, y + dimensions.tailleCube / 2, dimensions.tailleCube * 0.95);
      });
      const trace = document.createElementNS("http://www.w3.org/2000/svg", "path");
      trace.setAttribute(
        "d",
        "M" +
          enveloppe(points)
            .map(sommet => sommet.map(coordonnee => coordonnee.toFixed(1)).join(" "))
            .join("L") +
          "Z"
      );
      this.svg.append(trace);
      requestAnimationFrame(() => trace.classList.add("on"));
    }
  }
  /** Efface les lassos (ils s'estompent d'abord). */
  effacerLassos() {
    this.svg.querySelectorAll("path").forEach(trace => trace.classList.remove("on"));
  }
  /* rangement : chaque dizaine cachée devient une barre, les unités isolées se rangent à côté */
  ranger(fantomes = false) {
    // chaque groupe devient une barre (cubes triés de bas en haut), puis le reste va en pile ou reste en vrac
    const nombreBarres = this.marges.debut;
    this.groupes.forEach((groupe, rang) =>
      [...groupe]
        .sort((premier, second) => second.fractionY - premier.fractionY)
        .forEach((cube, i) =>
          Object.assign(cube, {
            place: "barre",
            numeroBarre: nombreBarres + rang,
            i,
            delai: i * 45 + rang * 260,
          })
        )
    );
    const reste = this.libres.sort((premier, second) => premier.fractionX - second.fractionX),
      apres = nombreBarres + this.groupes.length;
    if (fantomes && !this.groupes.length && reste.length < 10) {
      reste
        .sort((premier, second) => second.fractionY - premier.fractionY)
        .forEach((cube, i) =>
          Object.assign(cube, {
            place: "pile",
            numeroBarre: nombreBarres,
            i,
            delai: i * 45,
          })
        );
      for (let i = reste.length; i < 10; i++) {
        const fantome = this.cube({ place: "fantome", numeroBarre: nombreBarres, i });
        fantome.element.style.opacity = "0";
        this.placerUn(fantome);
        setTimeout(
          () => {
            fantome.element.style.transition = "opacity .4s";
            fantome.element.style.opacity = "1";
          },
          700 + i * 60
        );
      }
    } else
      reste.forEach((cube, rang) =>
        Object.assign(cube, {
          place: "rang",
          k: rang,
          apres,
          delai: 200 + rang * 35,
        })
      );
    this.items.forEach(cube => {
      cube.element.style.transitionDelay = (cube.delai || 0) + "ms";
    });
    this.placer();
    setTimeout(
      () =>
        this.items.forEach(cube => {
          cube.element.style.transitionDelay = "";
          cube.delai = 0;
        }),
      1800
    );
  }
  /** Place un seul cube, sans mettre à jour les classes des autres. */
  placerUn(cube) {
    const dimensions = this.dims();
    const [decalageX, decalageY, rotation] = this.position(cube, dimensions);
    cube.element.style.transform = `translate(${decalageX}px,${decalageY}px) rotate(${rotation}deg)`;
    cube.element.classList.toggle("fantome", cube.place === "fantome");
  }
  /* une place libre pour un cube qui arrive en vrac (le plus loin des autres) */
  placeLibre(tirage) {
    const dimensions = this.dims(),
      autres = this.libres.map(cube => this.position(cube, dimensions));
    let mieux = null,
      meilleureDistance = -1;
    for (let tentative = 0; tentative < 120; tentative++) {
      const candidat = {
          place: "libre",
          fractionX: tirage(),
          fractionY: tirage(),
          rotation: tirage() * 56 - 28,
        },
        [x, y] = this.position(candidat, dimensions);
      const ecartMini = autres.reduce(
        (plusProche, autre) => Math.min(plusProche, Math.hypot(autre[0] - x, autre[1] - y)),
        1e9
      );
      if (ecartMini > meilleureDistance) {
        meilleureDistance = ecartMini;
        mieux = candidat;
      }
      if (ecartMini > dimensions.tailleCube * 2) break;
    }
    return mieux;
  }
}
