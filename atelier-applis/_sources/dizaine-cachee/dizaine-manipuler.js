/* =====================================================================
   LA DIZAINE CACHÉE — le mode Manipuler, les commandes, l'aide et le démarrage
   Suite de dizaine.js : les fichiers de la dizaine cachée forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* =====================================================================
   MANIPULER : l'adulte (ou un élève au tableau) groupe, ouvre, ajoute
   ===================================================================== */
const Manip = {
  scene: null,
  /* le rangement annoncé (les dix cubes sont entourés), tant qu'il n'est pas fait : sa minuterie */
  rangementAnnonce: null,
  generateur: hasard(Math.floor(Math.random() * 1e6)),
  /** Pose la scène du mode Manipuler avec deux barres et quatorze cubes. */
  monter(hote) {
    this.renoncerAuRangement();
    this.scene = new Scene(hote);
    this.scene.poser(2, 14, Math.floor(Math.random() * 1e6));
    this.ecouter();
    this.compter();
    message(
      "Touche une barre pour l'ouvrir : les dix cubes partent en vrac, la dizaine reste là.",
      html`<span class="discret">Espace : grouper · « J'écris » montre l'écriture et le nombre</span>`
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
    const zoneJeVois = chercher("#nombreObserve"),
      zoneJEcris = chercher("#nombreEcrit");
    if (!zoneJeVois) return;
    zoneJeVois.textContent =
      [nombreBarres ? pluriel(nombreBarres, "barre") : "", nombreVrac ? pluriel(nombreVrac, "cube") + " en vrac" : ""]
        .filter(Boolean)
        .join(" et ") || "rien";
    poser(zoneJEcris, html`${(total / 10) | 0} d ${total % 10} u<span class="nombreEntier">${total}</span>`);
    chercher("#carteEcris").classList.toggle("masque", !etat.ecrire);
  },
  total() {
    return this.scene.barres * 10 + this.scene.libres.length;
  },
  /** Cherche dix cubes en vrac, les entoure puis les range en barre ; sinon secoue les cubes et dit combien il en
   *  manque. Un second clic avant qu'ils soient rangés ne fait rien : les mêmes cubes seraient rangés deux fois. */
  grouper() {
    if (this.rangementAnnonce) return;
    // moins de dix cubes libres : on les secoue et on dit combien il en manque ; sinon on en entoure dix et on les range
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
    this.rangementAnnonce = setTimeout(() => {
      this.rangementAnnonce = null;
      this.rangerEnBarre(groupe);
    }, 900);
  },
  /** Les dix cubes entourés deviennent une barre, à droite des autres. */
  rangerEnBarre(groupe) {
    const scene = this.scene,
      numeroBarre = scene.barres;
    scene.effacerLassos();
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
  },
  /** Le nombre change : ce que disait le dernier message (« il en manque 7 ») n'est plus vrai ; un rangement annoncé, si. */
  oublierLeMessage() {
    if (!this.rangementAnnonce) message("");
  },
  /** Les cubes entourés changent de place ou s'en vont : le rangement annoncé n'a plus lieu, et le message qui l'annonce s'efface. */
  renoncerAuRangement() {
    if (this.rangementAnnonce) message("");
    clearTimeout(this.rangementAnnonce);
    this.rangementAnnonce = null;
    this.scene?.effacerLassos();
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
    this.oublierLeMessage();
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
    this.oublierLeMessage();
    const numeroBarre = this.scene.barres;
    for (let i = 0; i < 10; i++) {
      const cube = this.scene.cube({ place: "barre", numeroBarre, i });
      this.scene.placerUn(cube);
      cube.element.classList.add("enDizaine");
    }
    this.scene.marges.debut = numeroBarre + 1;
    this.scene.placer();
    this.compter();
  },
  /** Remet les cubes en vrac à de nouvelles places. */
  melanger() {
    this.renoncerAuRangement();
    this.scene.libres.forEach(cube => Object.assign(cube, this.scene.placeLibre(this.generateur), { place: "libre" }));
    this.scene.placer();
  },
  /** Vide la feuille. */
  vider() {
    this.renoncerAuRangement();
    this.scene.vider();
    this.scene.marges.debut = 0;
    this.compter();
    message("La feuille est vide.", "Ajoute des cubes ou des barres.");
  },
  /** Pose une collection au hasard. */
  auHasard() {
    const nombreBarres = entre(this.generateur, 0, 3),
      nombreVrac = entre(this.generateur, 8, 24);
    this.renoncerAuRangement();
    message("");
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
    html`<h3>Réglages</h3>
    <div class="canevasRangee"><span class="canevasNomGroupe">Questions par série</span>${seg(
      "selecteurSerie",
      etat.serie,
      [
        [6, "6"],
        [8, "8"],
        [10, "10"],
      ]
    )}</div>
    <p class="canevasNote">Les réglages sont gardés dans le dossier de la classe.</p>`,
    position
  );
  document.querySelectorAll("#selecteurSerie button").forEach(
    bouton =>
      (bouton.onclick = () => {
        etat.serie = +bouton.dataset.valeur;
        sauver();
        document.querySelectorAll("#selecteurSerie button").forEach(autreBouton => {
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
    html`<h3>La dizaine cachée</h3>
    <p><b>Manipuler</b> : on ouvre une barre (elle part en vrac), on groupe dix cubes en vrac (ils se rangent en barre). La dizaine reste une dizaine.</p>
    <p><b>Cachée ?</b> : y a-t-il une dizaine dans les cubes en vrac ? On répond au pouce, puis on regarde.</p>
    <p><b>Combien ?</b> : on écrit sur l'ardoise les dizaines, les unités, puis le nombre.</p>
    <p><b>Pareil ?</b> : une barre d'un côté, dix cubes en vrac de l'autre : est-ce autant ?</p>
    <p class="canevasNote">Touches : 1 et 2 pour choisir · Espace pour voir (ou grouper) · Entrée pour la question suivante · R pour revoir le rangement.</p>`,
    position
  );
}
/** Les touches 1, 2… : choisit la réponse de ce rang, si le mode en propose une. */
function choisirAuClavier(touche) {
  const chiffre = parseInt(touche, 10);
  if (chiffre >= 1) {
    const definition = choixDefs()[chiffre - 1];
    if (definition && !definition.info) choisir(definition.valeurChoix);
  }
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
  choisirAuClavier(e.key);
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
  // les cubes se posent d'après la taille de la feuille : sans la vraie police, la ligne d'options et la consigne n'ont
  // pas encore leur hauteur, et les cubes tombaient à d'autres places
  await Promise.all([...document.fonts].map(police => police.load().catch(() => null)));
  nouvelleSerie();
})();
window.__dizaine = etat; // pour les essais (tests/essai.py) : état, et une question posée à la main
window.__poser = enonce => afficher(enonce);
