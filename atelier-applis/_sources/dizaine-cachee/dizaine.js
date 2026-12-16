/* =====================================================================
   LA DIZAINE CACHÉE — script de l'appli (maquette)
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure (SPDX : GPL-3.0-or-later).
   Idée : une dizaine, c'est dix unités, rangées en barre ou en vrac. L'appli entoure les dizaines cachées dans les cubes
   en vrac, puis les range en barres sous les yeux des élèves : rien n'est fabriqué, la dizaine était déjà là.
   Quatre modes (déclarés au canevas commun, posés dans la barre de menus de Glacis) : Manipuler, Cachée ?, Combien ?,
   Pareil ?. Aucune voix de synthèse : l'adulte lit.
   ===================================================================== */
(() => {
  "use strict";
  const chercher = selecteur => document.querySelector(selecteur);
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
      this.element.className = "calque";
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
      element.className = "cube abs";
      cube.element = element;
      this.element.insertBefore(element, this.svg);
      this.items.push(cube);
      return cube;
    }
    /* une collection : nb barres (à gauche) et nv cubes en vrac ; les dizaines cachées = paquets de 10 pris de gauche à
     droite, chacun entourable sans toucher un autre cube */
    poser(nombreBarres, nombreVrac, graine, reserve = 0) {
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
            points.every(
              autrePoint => Math.hypot(autrePoint[0] - point[0], autrePoint[1] - point[1]) > tailleCube * 1.6
            )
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
          const autres = new Set(groupes.filter(h => h !== groupe).flat());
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
        const [x, y, rotation] = this.position(cube, dimensions);
        cube.element.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rotation.toFixed(1)}deg)`;
        const colle = cube.place === "barre";
        cube.element.classList.toggle("colle", colle);
        cube.element.classList.toggle("haut", colle && cube.i === 9);
        cube.element.classList.toggle("bas", colle && cube.i === 0);
        cube.element.classList.toggle("fantome", cube.place === "fantome");
        cube.element.classList.toggle("etiq", colle && cube.i === 5);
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
      const [x, y, rotation] = this.position(cube, dimensions);
      cube.element.style.transform = `translate(${x}px,${y}px) rotate(${rotation}deg)`;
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

  /* =====================================================================
   ÉTAT, RÉGLAGES (gardés par le pont dans Glacis, sinon dans le navigateur)
   ===================================================================== */
  const etat = {
    mode: "cachee",
    max: 59,
    rangement: "vrac",
    serie: 8,
    ecrire: false,
    materiel: "cubes",
    flash: false,
  };
  Object.assign(etat, {
    question: null,
    revele: false,
    enCours: false,
    choix: null,
    liste: [],
    indiceQuestion: 0,
    graine: 1,
    scenes: [],
  });
  const Donnees = {
    pont: false,
    /** Cherche si le pont de Glacis est là ; sinon les réglages restent dans le navigateur. */
    async demarrer() {
      this.pont = !!(window.MaClasse && (await MaClasse.pret.catch(() => false)));
    },
    /** Lit les réglages enregistrés (dossier de la classe ou navigateur) ; un objet vide à défaut. */
    async lire() {
      if (this.pont) return (await MaClasse.lireJSON("reglages.json", {}).catch(() => ({}))) || {};
      try {
        return JSON.parse(localStorage.getItem(CLE) || "{}");
      } catch (e) {
        return {};
      }
    },
    /** Enregistre les réglages (dossier de la classe ou navigateur). */
    ecrire(reglages) {
      if (this.pont) return MaClasse.ecrireJSON("reglages.json", reglages).catch(e => console.warn("réglages", e));
      try {
        localStorage.setItem(CLE, JSON.stringify(reglages));
      } catch (e) {
        /* page ouverte dans un cadre protégé : rien à garder */
      }
    },
  };
  function sauver() {
    const { mode, max, rangement, serie, ecrire, materiel, flash } = etat;
    Donnees.ecrire({ mode, max, rangement, serie, ecrire, materiel, flash });
  }

  /* ---------- questions ---------- */
  function question(mode, graine) {
    const tirage = hasard(graine),
      maxB = Math.floor(etat.max / 10) - 1;
    const nombreBarresAuHasard = () =>
      etat.rangement === "vrac" ? 0 : entre(tirage, 1, Math.max(1, Math.min(4, maxB)));
    if (mode === "cachee") {
      const nombreBarres = nombreBarresAuHasard(),
        oui = tirage() < 0.55;
      let nombreVrac = oui
        ? entre(tirage, 10, Math.min(etat.max <= 20 ? 20 : 26, etat.max - nombreBarres * 10))
        : entre(tirage, 5, 9);
      return {
        nombreBarres,
        nombreVrac,
        juste: nombreVrac >= 10 ? "oui" : "non",
      };
    }
    if (mode === "combien") {
      const nombreBarres = etat.rangement === "vrac" ? 0 : entre(tirage, 0, Math.max(0, Math.min(4, maxB)));
      const nombreVrac = Math.min(
        etat.max - nombreBarres * 10,
        tirage() < 0.75 ? entre(tirage, 10, etat.max <= 20 ? 20 : 24) : entre(tirage, 3, 9)
      );
      return { nombreBarres, nombreVrac };
    }
    /* pareil : souvent la même quantité rangée autrement (une dizaine en barre d'un côté, cachée de l'autre) */
    const nombreBarresMax = Math.max(1, Math.min(3, maxB)),
      gauche = {
        nombreBarres: entre(tirage, 1, nombreBarresMax),
        nombreVrac: entre(tirage, 2, 9),
      };
    const meme = tirage() < 0.6,
      droite = { nombreBarres: gauche.nombreBarres - 1, nombreVrac: gauche.nombreVrac + 10 };
    if (!meme) droite.nombreVrac += tirage() < 0.5 ? -1 : 1;
    return tirage() < 0.5
      ? { gauche, droite, juste: meme ? "pareil" : "diff" }
      : { gauche: droite, droite: gauche, juste: meme ? "pareil" : "diff" };
  }

  /* ---------- options du mode (ligne d'options du canevas) ---------- */
  function seg(id, valeurChoisie, choix) {
    return `<span class="cvSeg" id="${id}">${choix.map(([cle, libelle]) => `<button type="button" data-v="${cle}" aria-pressed="${String(cle) === String(valeurChoisie)}"${String(cle) === String(valeurChoisie) ? ' class="on"' : ""}>${libelle}</button>`).join("")}</span>`;
  }
  /** Dessine la ligne d'options du mode courant et branche ses boutons. */
  function majOptions() {
    const zoneOptions = chercher("#opts"),
      zoneDroite = chercher("#droite");
    if (etat.mode === "manipuler") {
      zoneOptions.innerHTML = `<span class="cvG"><span class="cvNom">Ajouter</span><button type="button" class="cvBtn" id="plusCube">+ 1 cube</button><button type="button" class="cvBtn" id="plusBarre">+ 1 barre</button></span>
      <span class="cvG"><span class="cvNom">Ranger</span><button type="button" class="cvBtn" id="melanger">Mélanger</button><button type="button" class="cvBtn" id="vider">Vider</button></span>
      <span class="cvG"><span class="cvNom">Barres</span>${seg("segMat", etat.materiel, [
        ["cubes", "cubes"],
        ["sachets", "sachets"],
      ])}</span>
      <label class="cvPast" title="Montre « J'écris » et le nombre sous la feuille"><input type="checkbox" id="pEcrire"${etat.ecrire ? " checked" : ""}>J'écris</label>`;
      zoneDroite.innerHTML = `<button type="button" class="cvBtn" id="auHasard" title="Une collection au hasard"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/></svg>Au hasard</button>`;
      chercher("#plusCube").onclick = () => Manip.ajouterCube();
      chercher("#plusBarre").onclick = () => Manip.ajouterBarre();
      chercher("#melanger").onclick = () => Manip.melanger();
      chercher("#vider").onclick = () => Manip.vider();
      chercher("#pEcrire").onchange = e => {
        etat.ecrire = e.target.checked;
        sauver();
        Manip.compter();
      };
      chercher("#auHasard").onclick = () => Manip.auHasard();
    } else {
      zoneOptions.innerHTML = `<span class="cvG"><span class="cvNom">Jusqu'à</span>${seg("segMax", etat.max, [
        [20, "20"],
        [59, "59"],
        [99, "99"],
      ])}</span>
      <span class="cvG" id="grpRang"><span class="cvNom">Cubes</span>${seg("segRang", etat.rangement, [
        ["vrac", "en vrac"],
        ["barres", "avec barres"],
      ])}</span>
      <span class="cvG"><span class="cvNom">Barres</span>${seg("segMat", etat.materiel, [
        ["cubes", "cubes"],
        ["sachets", "sachets"],
      ])}</span>
      <label class="cvPast" title="La collection s'efface après deux secondes : on n'a pas le temps de compter un par un"><input type="checkbox" id="pFlash"${etat.flash ? " checked" : ""}>Flash</label>`;
      zoneDroite.innerHTML = '<div class="serie" id="serie"></div>';
      zoneOptions.querySelectorAll("#segMax button").forEach(
        bouton =>
          (bouton.onclick = () => {
            etat.max = +bouton.dataset.v;
            sauver();
            nouvelleSerie();
          })
      );
      zoneOptions.querySelectorAll("#segRang button").forEach(
        bouton =>
          (bouton.onclick = () => {
            etat.rangement = bouton.dataset.v;
            sauver();
            nouvelleSerie();
          })
      );
      chercher("#grpRang").hidden = etat.mode === "pareil";
      chercher("#pFlash").onchange = e => {
        etat.flash = e.target.checked;
        sauver();
        afficher();
      };
      majSerie();
    }
    zoneOptions.querySelectorAll("#segMat button").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.materiel = bouton.dataset.v;
          sauver();
          chercher("#scene").classList.toggle("sachets", etat.materiel === "sachets");
          zoneOptions.querySelectorAll("#segMat button").forEach(autreBouton => {
            autreBouton.classList.toggle("on", autreBouton === bouton);
            autreBouton.setAttribute("aria-pressed", autreBouton === bouton);
          });
          Canevas.glisser();
        })
    );
    Canevas.glisser();
  }
  /** Redessine la série de questions : une pastille par question, colorée selon la réponse. */
  function majSerie() {
    const element = chercher("#serie");
    if (!element) return;
    element.title = `Série de ${etat.serie} questions`;
    element.innerHTML = etat.liste
      .map((resultat, i) => `<i class="${resultat || ""}${i === etat.indiceQuestion ? " cur" : ""}"></i>`)
      .join("");
  }

  /* ---------- consigne, choix, message ---------- */
  const CONSIGNES = {
    manipuler: [
      "Où sont les dizaines ?",
      "Touche une barre pour l'ouvrir. « Grouper » cherche dix cubes en vrac et les range en barre.",
    ],
    cachee: ["Y a-t-il une dizaine cachée ?", "Dix cubes, rangés en barre ou en vrac, c'est toujours une dizaine."],
    combien: [
      "Combien de dizaines ? Combien d'unités ?",
      "Cherche les dizaines cachées, puis écris le nombre sur l'ardoise.",
    ],
    pareil: ["Pareil ou pas pareil ?", "Les deux côtés ont-ils autant de cubes ?"],
  };
  const PIC = {
    oui: '<svg class="pic" viewBox="0 0 58 44"><path d="M10 14c6-10 30-11 38-3 7 8 4 22-4 27-9 5-26 5-32-2-5-6-6-15-2-22z" fill="#fdf1d6" stroke="#d9891a" stroke-width="2.4" stroke-dasharray="5 3.5"/><rect x="18" y="14" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="31" y="12" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="24" y="25" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="37" y="25" width="8" height="8" rx="2" fill="#4b7be0"/></svg>',
    non: '<svg class="pic" viewBox="0 0 58 44"><rect x="10" y="20" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="24" y="11" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="36" y="24" width="8" height="8" rx="2" fill="#4b7be0"/><path d="M42 6l10 10M52 6 42 16" stroke="#e0604f" stroke-width="3" stroke-linecap="round"/></svg>',
    pareil:
      '<svg class="pic" viewBox="0 0 58 44"><path d="M14 17h30M14 27h30" stroke="#2f4fa8" stroke-width="4.5" stroke-linecap="round"/></svg>',
    diff: '<svg class="pic" viewBox="0 0 58 44"><path d="M14 17h30M14 27h30" stroke="#2f4fa8" stroke-width="4.5" stroke-linecap="round"/><path d="M36 7 22 37" stroke="#e0604f" stroke-width="4" stroke-linecap="round"/></svg>',
    ardoise:
      '<svg class="pic" viewBox="0 0 58 44"><rect x="5" y="5" width="48" height="34" rx="4" fill="#fff" stroke="#8a6a4a" stroke-width="3"/><text x="29" y="27" text-anchor="middle" font-size="13" font-weight="700" fill="#2f4fa8">… d … u</text></svg>',
  };
  /** Les réponses proposées pour le mode courant (libellé, geste, valeur). */
  function choixDefs() {
    if (etat.mode === "cachee")
      return [
        { valeurChoix: "oui", lib: "Oui", geste: "pouce en haut" },
        { valeurChoix: "non", lib: "Non", geste: "pouce en bas" },
      ];
    if (etat.mode === "pareil")
      return [
        { valeurChoix: "pareil", lib: "Pareil", geste: "pouce en haut" },
        { valeurChoix: "diff", lib: "Pas pareil", geste: "pouce en bas" },
      ];
    if (etat.mode === "combien")
      return [
        {
          valeurChoix: "ardoise",
          lib: "Sur l'ardoise",
          geste: "dizaines, unités, nombre",
          info: true,
        },
      ];
    return [];
  }
  const COCHE =
    '<span class="badge"><svg class="v" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg><svg class="x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></span>';
  /** Dessine les boutons de réponse du mode courant, ou le compte pour le mode Manipuler. */
  function dessinerChoix() {
    const definitions = choixDefs(),
      zoneChoix = chercher("#choix");
    zoneChoix.className = etat.mode === "manipuler" ? "compte" : "";
    zoneChoix.style.setProperty("--n", definitions.length || 1);
    if (etat.mode === "manipuler") {
      zoneChoix.innerHTML = `<div class="carteC"><span class="t">Je vois</span><span class="v" id="jeVois"></span></div>
      <div class="carteC${etat.ecrire ? "" : " masque"}" id="carteEcris"><span class="t">J'écris</span><span class="v" id="jEcris"></span></div>`;
      return;
    }
    /** Le bouton d'un choix de réponse : numéro de touche, dessin, libellé et geste associé. */
    const boutonDeChoix = (definition, rang) => {
      const debut = `<button type="button" class="choix" data-v="${definition.valeurChoix}"${definition.info ? " disabled" : ""}>`;
      const numero = definition.info ? "" : `<span class="k">${rang + 1}</span>`;
      const textes = `<span class="lib">${definition.lib}</span><span class="geste">${definition.geste}</span>`;
      return `${debut}${numero}${PIC[definition.valeurChoix]}${textes}${COCHE}</button>`;
    };
    zoneChoix.innerHTML = definitions.map(boutonDeChoix).join("");
    zoneChoix
      .querySelectorAll(".choix:not(:disabled)")
      .forEach(bouton => (bouton.onclick = () => choisir(bouton.dataset.v)));
  }
  function message(ligneHaute, ligneBasse = "") {
    chercher("#msg").innerHTML =
      `<div class="l1">${ligneHaute}</div>${ligneBasse ? `<div class="l2">${ligneBasse}</div>` : ""}`;
  }
  /** Montre ou cache les boutons « Voir », « Suivant », « Rejouer » et « Grouper » selon le mode et l'état. */
  function boutons() {
    const modeManipuler = etat.mode === "manipuler";
    chercher("#btnVoir").hidden = modeManipuler || etat.revele;
    chercher("#btnSuivant").hidden = modeManipuler || !etat.revele;
    chercher("#btnRejouer").hidden = modeManipuler || !etat.revele;
    chercher("#btnGrouper").hidden = !modeManipuler;
  }

  /* ---------- une question ---------- */
  function nouvelleSerie() {
    etat.liste = Array(etat.serie).fill("");
    etat.indiceQuestion = 0;
    etat.graine = Math.floor(Math.random() * 1e6);
    afficher();
  }
  /** Pose une question à l'écran : consigne, options, scène et message ; une question forcée sert aux essais. */
  function afficher(force) {
    const [consigne, sousConsigne] = CONSIGNES[etat.mode];
    chercher("#q").textContent = consigne;
    chercher("#sq").textContent = sousConsigne;
    etat.revele = false;
    etat.choix = null;
    majOptions();
    dessinerChoix();
    boutons();
    const hote = chercher("#scene");
    hote.innerHTML = "";
    hote.classList.toggle("manip", etat.mode === "manipuler");
    hote.classList.toggle("sachets", etat.materiel === "sachets");
    hote.classList.remove("eteint");
    clearTimeout(etat.minFlash);
    etat.scenes = [];
    if (etat.mode === "manipuler") {
      Manip.monter(hote);
      return;
    }
    etat.question = force || question(etat.mode, etat.graine + etat.indiceQuestion * 101);
    if (etat.mode === "pareil") {
      hote.innerHTML =
        '<div class="duo"><div class="moitie" id="mg"><span class="tot" id="tg"></span></div><div class="moitie" id="md"><span class="tot" id="td"></span></div></div>';
      etat.scenes = [
        new Scene(chercher("#mg")).poser(
          etat.question.gauche.nombreBarres,
          etat.question.gauche.nombreVrac,
          etat.graine + etat.indiceQuestion * 7
        ),
        new Scene(chercher("#md")).poser(
          etat.question.droite.nombreBarres,
          etat.question.droite.nombreVrac,
          etat.graine + etat.indiceQuestion * 13
        ),
      ];
    } else {
      const reserve = etat.mode === "combien" ? 0.25 : 0;
      etat.scenes = [
        new Scene(hote).poser(
          etat.question.nombreBarres,
          etat.question.nombreVrac,
          etat.graine + etat.indiceQuestion * 7,
          reserve
        ),
      ];
      if (etat.mode === "combien") {
        hote.insertAdjacentHTML(
          "beforeend",
          `<div class="ecr" id="ecr"><span class="t">Je vois</span><span class="du"><span class="trou">…</span> d <span class="trou">…</span> u</span>
        <span class="cache"></span><span class="t">J'écris</span><span class="du"><span class="trou">…</span> d <span class="trou">…</span> u</span><span class="nombre trou">?</span></div>`
        );
      }
    }
    if (etat.flash)
      etat.minFlash = setTimeout(() => {
        if (!etat.revele) hote.classList.add("eteint");
      }, 2000);
    message(
      etat.mode === "combien" ? "Écris ta réponse sur l'ardoise, puis regarde !" : "Choisis, puis regarde !",
      '<span class="discret">Espace : voir · 1, 2 : choisir · Entrée : suivant</span>'
    );
    majSerie();
  }
  /** Garde la réponse choisie par l'élève et la surligne. */
  function choisir(valeur) {
    if (etat.revele || etat.mode === "combien") return;
    etat.choix = valeur;
    document
      .querySelectorAll(".choix")
      .forEach(bouton => bouton.classList.toggle("choisi", bouton.dataset.v === valeur));
  }
  /** Les dizaines cachées en toutes lettres : « 2 dizaines cachées », « une dizaine cachée ». */
  function dizainesCachees(nombreGroupes, article = "une") {
    return nombreGroupes > 1 ? nombreGroupes + " dizaines cachées" : article + " dizaine cachée";
  }
  /** La note d'une réponse : « v » (vue sans choix), « j » (juste) ou « f » (fausse). */
  function noteDeLaReponse(choix, juste) {
    if (!choix) return "v";
    return choix === juste ? "j" : "f";
  }
  /** Minute la révélation : lassos, rangement des dizaines, puis fin ; une collection éteinte (Flash) attend un peu plus. */
  function animerRevelation() {
    const eteint = chercher("#scene").classList.contains("eteint");
    chercher("#scene").classList.remove("eteint");
    setTimeout(() => etat.scenes.forEach(scene => scene.lassos(scene.groupes)), eteint ? 500 : 0);
    setTimeout(
      () => {
        etat.scenes.forEach(scene => {
          scene.effacerLassos();
          scene.ranger(etat.mode === "cachee");
        });
      },
      eteint ? 1600 : 1100
    );
    setTimeout(
      () => {
        etat.enCours = false;
      },
      eteint ? 3100 : 2600
    );
  }
  /** Bloque les boutons de réponse, marque le juste et le faux choisi, et note la réponse dans la série. */
  function corrigerLesChoix(enonce) {
    const juste = enonce.juste;
    document.querySelectorAll(".choix").forEach(bouton => {
      bouton.disabled = true;
      if (bouton.dataset.v === juste) bouton.classList.add("juste");
      else if (bouton.dataset.v === etat.choix) bouton.classList.add("faux");
    });
    etat.liste[etat.indiceQuestion] = noteDeLaReponse(etat.choix, juste);
  }
  /** Le message du mode « Cachée ? » : oui (avec le compte) ou non (combien il en manque). */
  function messageDuModeCachee(enonce) {
    const nombreGroupes = Math.floor(enonce.nombreVrac / 10),
      unites = enonce.nombreVrac % 10,
      total = enonce.nombreBarres * 10 + enonce.nombreVrac;
    if (nombreGroupes)
      message(
        `Oui : dans les ${enonce.nombreVrac} cubes en vrac, il y a ${dizainesCachees(nombreGroupes)}.`,
        `<b>Je vois</b> ${enonce.nombreBarres ? pluriel(enonce.nombreBarres, "barre") + " et " : ""}${enonce.nombreVrac} cubes en vrac` +
          ` · <b>J'écris</b> ${(total / 10) | 0} d ${unites} u, c'est ${total}`
      );
    else
      message(
        `Non : ${enonce.nombreVrac} unités isolées. Il en manque ${10 - enonce.nombreVrac} pour faire une dizaine.`,
        enonce.nombreBarres ? `<b>J'écris</b> ${enonce.nombreBarres} d ${enonce.nombreVrac} u, c'est ${total}` : ""
      );
  }
  /** Le message du mode « Combien ? » ; l'écriture « Je vois / J'écris » apparaît sur la feuille un peu après. */
  function messageDuModeCombien(enonce) {
    const nombreGroupes = Math.floor(enonce.nombreVrac / 10),
      total = enonce.nombreBarres * 10 + enonce.nombreVrac,
      dizaines = (total / 10) | 0,
      unites = total % 10;
    const dizainesDuMessage = nombreGroupes ? dizainesCachees(nombreGroupes, "1") : "pas de dizaine cachée";
    setTimeout(() => {
      const zoneEcriture = chercher("#ecr");
      if (!zoneEcriture) return;
      zoneEcriture.classList.add("vu");
      zoneEcriture.innerHTML = `<span class="t">Je vois</span><span class="du apparait"><span class="d">${enonce.nombreBarres} d</span> <span class="u">${enonce.nombreVrac} u</span></span>
        <span class="cache apparait">${dizainesDuMessage}</span>
        <span class="t">J'écris</span><span class="du apparait" style="animation-delay:.9s"><span class="d">${dizaines} d</span> <span class="u">${unites} u</span></span>
        <span class="nombre apparait" style="animation-delay:1.4s">${total}</span>`;
    }, 900);
    message(
      `${pluriel(dizaines, "dizaine")} et ${pluriel(unites, "unité")} : ${total}.`,
      nombreGroupes
        ? `Dans les ${enonce.nombreVrac} unités, il y avait ${dizainesCachees(nombreGroupes)}.`
        : "Moins de dix cubes en vrac : pas de dizaine cachée."
    );
  }
  /** Le message du mode « Pareil ? » ; les deux totaux s'affichent sous les deux scènes au bout de deux secondes. */
  function messageDuModePareil(enonce) {
    const totalGauche = enonce.gauche.nombreBarres * 10 + enonce.gauche.nombreVrac,
      totalDroite = enonce.droite.nombreBarres * 10 + enonce.droite.nombreVrac;
    setTimeout(() => {
      chercher("#tg").textContent = totalGauche;
      chercher("#td").textContent = totalDroite;
      chercher("#tg").classList.add("on");
      chercher("#td").classList.add("on");
    }, 2000);
    message(
      totalGauche === totalDroite
        ? `Pareil : ${totalGauche} et ${totalDroite}. Une dizaine est rangée d'un côté, cachée de l'autre.`
        : `Pas pareil : ${totalGauche} et ${totalDroite}.`,
      totalGauche === totalDroite ? "" : "Une fois les dizaines cachées rangées, on voit la différence."
    );
  }
  /** Révèle la réponse : lassos, rangement des dizaines, correction et message. */
  function reveler() {
    if (etat.revele || etat.mode === "manipuler") return;
    etat.revele = true;
    etat.enCours = true;
    boutons();
    clearTimeout(etat.minFlash);
    const enonce = etat.question;
    animerRevelation();
    if (etat.mode !== "combien") corrigerLesChoix(enonce);
    else etat.liste[etat.indiceQuestion] = "v";
    majSerie();
    if (etat.mode === "cachee") messageDuModeCachee(enonce);
    else if (etat.mode === "combien") messageDuModeCombien(enonce);
    else messageDuModePareil(enonce);
  }
  /** Rejoue la révélation de la question courante, sans changer la réponse déjà notée. */
  function rejouer() {
    if (!etat.revele || etat.enCours) return;
    const choixFait = etat.choix,
      ancienResultat = etat.liste[etat.indiceQuestion];
    afficher();
    if (choixFait) choisir(choixFait);
    reveler();
    etat.liste[etat.indiceQuestion] = ancienResultat;
    majSerie();
  }
  /** Passe à la question suivante, ou termine la série et en commence une nouvelle. */
  function suivant() {
    if (!etat.revele || etat.enCours) return;
    if (etat.indiceQuestion < etat.serie - 1) {
      etat.indiceQuestion++;
      afficher();
      return;
    }
    const nombreJustes = etat.liste.filter(resultat => resultat === "j").length;
    const accord = nombreJustes > 1 ? "s" : "";
    const nombreDeQuestions = etat.liste.filter(resultat => resultat !== "v").length || etat.serie;
    message(
      `Série finie !`,
      etat.mode === "combien"
        ? "Une nouvelle série commence."
        : `${nombreJustes} bonne${accord} réponse${accord} sur ${nombreDeQuestions}. Une nouvelle série commence.`
    );
    setTimeout(nouvelleSerie, 1600);
  }

  /* =====================================================================
   MANIPULER : l'adulte (ou un élève au tableau) groupe, ouvre, ajoute
   ===================================================================== */
  const Manip = {
    scene: null,
    generateur: hasard(Math.floor(Math.random() * 1e6)),
    /** Pose la scène du mode Manipuler avec deux barres et quatorze cubes. */
    monter(hote) {
      this.scene = new Scene(hote);
      this.scene.poser(2, 14, Math.floor(Math.random() * 1e6));
      this.ecouter();
      this.compter();
      message(
        "Touche une barre pour l'ouvrir : les dix cubes partent en vrac, la dizaine reste là.",
        "<span class=\"discret\">Espace : grouper · « J'écris » montre l'écriture et le nombre</span>"
      );
    },
    /** Un toucher sur une barre l'ouvre. */
    ecouter() {
      this.scene.element.onclick = e => {
        const cube = this.scene.items.find(candidat => candidat.element === e.target);
        if (cube && cube.place === "barre") this.ouvrir(cube.numeroBarre);
      };
    },
    /** Met à jour « Je vois » et « J'écris » d'après les barres et les cubes présents. */
    compter() {
      const nombreBarres = this.scene.barres,
        nombreVrac = this.scene.libres.length,
        total = nombreBarres * 10 + nombreVrac;
      const zoneJeVois = chercher("#jeVois"),
        zoneJEcris = chercher("#jEcris");
      if (!zoneJeVois) return;
      zoneJeVois.innerHTML =
        [nombreBarres ? pluriel(nombreBarres, "barre") : "", nombreVrac ? pluriel(nombreVrac, "cube") + " en vrac" : ""]
          .filter(Boolean)
          .join(" et ") || "rien";
      zoneJEcris.innerHTML = `${(total / 10) | 0} d ${total % 10} u<span class="nb">${total}</span>`;
      chercher("#carteEcris").classList.toggle("masque", !etat.ecrire);
    },
    total() {
      return this.scene.barres * 10 + this.scene.libres.length;
    },
    /** Cherche dix cubes en vrac, les entoure puis les range en barre ; sinon secoue les cubes et dit combien il en
     *  manque. */
    grouper() {
      const scene = this.scene,
        cubesLibres = scene.libres;
      if (cubesLibres.length < 10) {
        cubesLibres.forEach(cube => {
          cube.element.classList.remove("refus");
          void cube.element.offsetWidth;
          cube.element.classList.add("refus");
        });
        message(
          cubesLibres.length
            ? `${pluriel(cubesLibres.length, "cube")} en vrac : pas de dizaine cachée. Il en manque ${10 - cubesLibres.length}.`
            : "Plus aucun cube en vrac : toutes les dizaines sont rangées."
        );
        return;
      }
      const groupe = [...cubesLibres].sort((premier, second) => premier.fractionX - second.fractionX).slice(0, 10);
      scene.lassos([groupe]);
      message(
        "Voici dix cubes en vrac : c'est une dizaine cachée.",
        "On les range en barre : rien ne change, la dizaine était déjà là."
      );
      setTimeout(() => {
        scene.effacerLassos();
        const numeroBarre = scene.barres;
        [...groupe]
          .sort((premier, second) => second.fractionY - premier.fractionY)
          .forEach((cube, i) =>
            Object.assign(cube, {
              place: "barre",
              numeroBarre,
              i,
              delai: i * 45,
            })
          );
        scene.marges.debut = numeroBarre + 1;
        scene.items.forEach(cube => {
          cube.element.style.transitionDelay = (cube.delai || 0) + "ms";
        });
        scene.placer();
        setTimeout(
          () =>
            scene.items.forEach(cube => {
              cube.element.style.transitionDelay = "";
              cube.delai = 0;
            }),
          1300
        );
        this.compter();
      }, 900);
    },
    /** Ouvre une barre : ses dix cubes partent en vrac, les barres suivantes se décalent. */
    ouvrir(numeroBarre) {
      const scene = this.scene;
      scene.items
        .filter(cube => cube.place === "barre" && cube.numeroBarre === numeroBarre)
        .forEach(cube => Object.assign(cube, scene.placeLibre(this.generateur), { place: "libre" }));
      scene.items
        .filter(cube => cube.place === "barre" && cube.numeroBarre > numeroBarre)
        .forEach(cube => {
          cube.numeroBarre--;
        });
      scene.marges.debut = scene.barres;
      scene.items.forEach((cube, rang) => {
        cube.element.style.transitionDelay = cube.place === "libre" ? (rang % 10) * 25 + "ms" : "";
      });
      scene.placer();
      message("La barre est ouverte : dix cubes en vrac.", "C'est toujours une dizaine : elle est seulement cachée.");
      this.compter();
    },
    /** Ajoute un cube en vrac, à la place la plus libre. */
    ajouterCube() {
      if (this.total() >= 99) return;
      const cube = this.scene.cube(Object.assign(this.scene.placeLibre(this.generateur), { place: "libre" }));
      cube.element.style.opacity = "0";
      this.scene.placerUn(cube);
      requestAnimationFrame(() => {
        cube.element.style.transition = "opacity .3s";
        cube.element.style.opacity = "1";
        setTimeout(() => {
          cube.element.style.transition = "";
        }, 350);
      });
      this.compter();
    },
    /** Ajoute une barre de dix cubes à droite des autres. */
    ajouterBarre() {
      if (this.total() > 89) return;
      const numeroBarre = this.scene.barres;
      for (let i = 0; i < 10; i++) {
        const cube = this.scene.cube({ place: "barre", numeroBarre, i });
        this.scene.placerUn(cube);
        cube.element.classList.add("colle");
      }
      this.scene.marges.debut = numeroBarre + 1;
      this.scene.placer();
      this.compter();
    },
    /** Remet les cubes en vrac à de nouvelles places. */
    melanger() {
      this.scene.libres.forEach(cube =>
        Object.assign(cube, this.scene.placeLibre(this.generateur), { place: "libre" })
      );
      this.scene.placer();
    },
    /** Vide la feuille. */
    vider() {
      this.scene.vider();
      this.scene.marges.debut = 0;
      this.compter();
      message("La feuille est vide.", "Ajoute des cubes ou des barres.");
    },
    /** Pose une collection au hasard. */
    auHasard() {
      const nombreBarres = entre(this.generateur, 0, 3),
        nombreVrac = entre(this.generateur, 8, 24);
      this.scene.poser(nombreBarres, nombreVrac, Math.floor(this.generateur() * 1e6));
      this.ecouter();
      this.compter();
    },
  };

  /* ---------- commandes ---------- */
  chercher("#btnVoir").addEventListener("click", () => reveler());
  chercher("#btnSuivant").addEventListener("click", suivant);
  chercher("#btnRejouer").addEventListener("click", rejouer);
  chercher("#btnGrouper").addEventListener("click", () => Manip.grouper());
  /** Ouvre le panneau des réglages (nombre de questions par série). */
  function ouvrirReglages(position) {
    Canevas.panneau(
      `<h3>Réglages</h3>
    <div class="cvLig"><span class="cvNom">Questions par série</span>${seg("segSerie", etat.serie, [
      [6, "6"],
      [8, "8"],
      [10, "10"],
    ])}</div>
    <p class="cvNote">Les réglages sont gardés dans le dossier de la classe.</p>`,
      position
    );
    document.querySelectorAll("#segSerie button").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.serie = +bouton.dataset.v;
          sauver();
          document.querySelectorAll("#segSerie button").forEach(autreBouton => {
            autreBouton.classList.toggle("on", autreBouton === bouton);
            autreBouton.setAttribute("aria-pressed", autreBouton === bouton);
          });
          Canevas.glisser();
          if (etat.mode !== "manipuler") nouvelleSerie();
        })
    );
  }
  /** Ouvre le panneau d'aide. */
  function ouvrirAide(position) {
    Canevas.panneau(
      `<h3>La dizaine cachée</h3>
    <p><b>Manipuler</b> : on ouvre une barre (elle part en vrac), on groupe dix cubes en vrac (ils se rangent en barre). La dizaine reste une dizaine.</p>
    <p><b>Cachée ?</b> : y a-t-il une dizaine dans les cubes en vrac ? On répond au pouce, puis on regarde.</p>
    <p><b>Combien ?</b> : on écrit sur l'ardoise les dizaines, les unités, puis le nombre.</p>
    <p><b>Pareil ?</b> : une barre d'un côté, dix cubes en vrac de l'autre : est-ce autant ?</p>
    <p class="cvNote">Touches : 1 et 2 pour choisir · Espace pour voir (ou grouper) · Entrée pour la question suivante · R pour revoir le rangement.</p>`,
      position
    );
  }
  document.addEventListener("keydown", e => {
    if (e.target.closest && e.target.closest("input,textarea")) return;
    if (e.key === " ") {
      e.preventDefault();
      if (etat.mode === "manipuler") Manip.grouper();
      else if (!etat.revele) reveler();
      return;
    }
    if (e.key === "Enter" || e.key === "ArrowRight") {
      if (etat.revele && !etat.enCours) {
        e.preventDefault();
        suivant();
      }
      return;
    }
    if (e.key === "r" || e.key === "R") {
      rejouer();
      return;
    }
    const chiffre = parseInt(e.key, 10);
    if (chiffre >= 1) {
      const definition = choixDefs()[chiffre - 1];
      if (definition && !definition.info) choisir(definition.valeurChoix);
    }
  });
  let minuteur = null;
  addEventListener("resize", () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      etat.scenes.forEach(scene => scene.instant());
      if (Manip.scene && etat.mode === "manipuler") Manip.scene.instant();
    }, 160);
  });

  /* ---------- démarrage ---------- */
  (async () => {
    await Donnees.demarrer();
    const reglagesLus = await Donnees.lire();
    if (["manipuler", "cachee", "combien", "pareil"].includes(reglagesLus.mode)) etat.mode = reglagesLus.mode;
    if ([20, 59, 99].includes(reglagesLus.max)) etat.max = reglagesLus.max;
    if (["vrac", "barres"].includes(reglagesLus.rangement)) etat.rangement = reglagesLus.rangement;
    if ([6, 8, 10].includes(reglagesLus.serie)) etat.serie = reglagesLus.serie;
    if (typeof reglagesLus.ecrire === "boolean") etat.ecrire = reglagesLus.ecrire;
    if (["cubes", "sachets"].includes(reglagesLus.materiel)) etat.materiel = reglagesLus.materiel;
    if (typeof reglagesLus.flash === "boolean") etat.flash = reglagesLus.flash;
    await Canevas.monter({
      nom: "La dizaine cachée",
      icone: document.getElementById("iconeDizaine")?.innerHTML || "",
      modes: [
        { id: "manipuler", nom: "Manipuler", icone: "main" },
        { id: "cachee", nom: "Cachée ?", icone: "mystere" },
        { id: "combien", nom: "Combien ?", icone: "ardoise" },
        { id: "pareil", nom: "Pareil ?", icone: "comparer" },
      ],
      mode: etat.mode,
      /** Change de mode, l'enregistre et lance une nouvelle série. */
      surMode: id => {
        if (id !== etat.mode) {
          etat.mode = id;
          sauver();
          nouvelleSerie();
        }
      },
      reglages: { libelle: "Réglages", ouvrir: ouvrirReglages },
      aide: { libelle: "Aide", ouvrir: ouvrirAide },
    });
    nouvelleSerie();
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(() => {
        majOptions();
      });
  })();
  window.__dizaine = etat; // pour les essais (tests/essai.py) : état, et une question posée à la main
  window.__poser = enonce => afficher(enonce);
})();
