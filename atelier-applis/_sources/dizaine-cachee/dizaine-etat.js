/* =====================================================================
   LA DIZAINE CACHÉE — l'état, les questions, la ligne d'options, les réponses
   Suite de dizaine.js : les fichiers de la dizaine cachée forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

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
  const nombreBarresAuHasard = () => (etat.rangement === "vrac" ? 0 : entre(tirage, 1, Math.max(1, Math.min(4, maxB))));
  if (mode === "cachee") {
    const nombreBarres = nombreBarresAuHasard(),
      oui = tirage() < 0.55;
    const plusGrandVrac = etat.max <= 20 ? 20 : 26;
    let nombreVrac = oui
      ? entre(tirage, 10, Math.min(plusGrandVrac, etat.max - nombreBarres * 10))
      : entre(tirage, 5, 9);
    return {
      nombreBarres,
      nombreVrac,
      juste: nombreVrac >= 10 ? "oui" : "non",
    };
  }
  if (mode === "combien") {
    const nombreBarres = etat.rangement === "vrac" ? 0 : entre(tirage, 0, Math.max(0, Math.min(4, maxB)));
    const plusGrandVrac = etat.max <= 20 ? 20 : 24;
    const nombreVrac = Math.min(
      etat.max - nombreBarres * 10,
      tirage() < 0.75 ? entre(tirage, 10, plusGrandVrac) : entre(tirage, 3, 9)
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
  const juste = meme ? "pareil" : "diff";
  return tirage() < 0.5 ? { gauche, droite, juste } : { gauche: droite, droite: gauche, juste };
}

/* ---------- options du mode (ligne d'options du canevas) ---------- */
/** Un bouton d'un choix à plusieurs cases, enfoncé si c'est la valeur choisie. */
function boutonDeChoix(cle, libelle, choisi) {
  return html`<button type="button" data-valeur="${cle}" aria-pressed="${String(choisi)}"${choisi ? html` class="on"` : ""}>${libelle}</button>`;
}
/** Un choix à plusieurs cases côte à côte : « choix » liste les couples [valeur, libellé]. */
function seg(id, valeurChoisie, choix) {
  const boutons = choix.map(([cle, libelle]) => boutonDeChoix(cle, libelle, String(cle) === String(valeurChoisie)));
  return html`<span class="canevasSelecteur" id="${id}">${boutons}</span>`;
}
/** Dessine la ligne d'options du mode courant et branche ses boutons. */
function majOptions() {
  // les options du haut changent avec le mode : manipuler, ou les questions (cachée, combien, pareil)
  const zoneOptions = chercher("#optionsDuMode"),
    zoneDroite = chercher("#droite");
  if (etat.mode === "manipuler") {
    poser(
      zoneOptions,
      html`<span class="canevasGroupe"><span class="canevasNomGroupe">Ajouter</span><button type="button" class="canevasBouton" id="plusCube">+ 1 cube</button><button type="button" class="canevasBouton" id="plusBarre">+ 1 barre</button></span>
      <span class="canevasGroupe"><span class="canevasNomGroupe">Ranger</span><button type="button" class="canevasBouton" id="melanger">Mélanger</button><button type="button" class="canevasBouton" id="boutonViderCubes">Vider</button></span>
      <span class="canevasGroupe"><span class="canevasNomGroupe">Barres</span>${seg(
        "selecteurMateriel",
        etat.materiel,
        [
          ["cubes", "cubes"],
          ["sachets", "sachets"],
        ]
      )}</span>
      <label class="canevasPastille" title="Montre « J'écris » et le nombre sous la feuille"><input type="checkbox" id="caseEcrire"${etat.ecrire ? " checked" : ""}>J'écris</label>`
    );
    poser(
      zoneDroite,
      html`<button type="button" class="canevasBouton" id="auHasard" title="Une collection au hasard"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/></svg>Au hasard</button>`
    );
    chercher("#plusCube").onclick = () => Manip.ajouterCube();
    chercher("#plusBarre").onclick = () => Manip.ajouterBarre();
    chercher("#melanger").onclick = () => Manip.melanger();
    chercher("#boutonViderCubes").onclick = () => Manip.vider();
    chercher("#caseEcrire").onchange = e => {
      etat.ecrire = e.target.checked;
      sauver();
      Manip.compter();
    };
    chercher("#auHasard").onclick = () => Manip.auHasard();
  } else {
    poser(
      zoneOptions,
      html`<span class="canevasGroupe"><span class="canevasNomGroupe">Jusqu'à</span>${seg(
        "selecteurMaximum",
        etat.max,
        [
          [20, "20"],
          [59, "59"],
          [99, "99"],
        ]
      )}</span>
      <span class="canevasGroupe" id="groupeRangement"><span class="canevasNomGroupe">Cubes</span>${seg(
        "selecteurRangement",
        etat.rangement,
        [
          ["vrac", "en vrac"],
          ["barres", "avec barres"],
        ]
      )}</span>
      <span class="canevasGroupe"><span class="canevasNomGroupe">Barres</span>${seg(
        "selecteurMateriel",
        etat.materiel,
        [
          ["cubes", "cubes"],
          ["sachets", "sachets"],
        ]
      )}</span>
      <label class="canevasPastille" title="La collection s'efface après deux secondes : on n'a pas le temps de compter un par un"><input type="checkbox" id="caseFlash"${etat.flash ? " checked" : ""}>Flash</label>`
    );
    poser(zoneDroite, html`<div class="pastillesSerie" id="zoneSerie"></div>`);
    zoneOptions.querySelectorAll("#selecteurMaximum button").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.max = +bouton.dataset.valeur;
          sauver();
          nouvelleSerie();
        })
    );
    zoneOptions.querySelectorAll("#selecteurRangement button").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.rangement = bouton.dataset.valeur;
          sauver();
          nouvelleSerie();
        })
    );
    chercher("#groupeRangement").hidden = etat.mode === "pareil";
    chercher("#caseFlash").onchange = e => {
      etat.flash = e.target.checked;
      sauver();
      afficher();
    };
    majSerie();
  }
  zoneOptions.querySelectorAll("#selecteurMateriel button").forEach(
    bouton =>
      (bouton.onclick = () => {
        etat.materiel = bouton.dataset.valeur;
        sauver();
        chercher("#zoneScene").classList.toggle("sachets", etat.materiel === "sachets");
        zoneOptions.querySelectorAll("#selecteurMateriel button").forEach(autreBouton => {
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
  const element = chercher("#zoneSerie");
  if (!element) return;
  element.title = `Série de ${etat.serie} questions`;
  poser(
    element,
    etat.liste.map(
      (resultat, i) =>
        html`<i data-resultat="${resultat || ""}" class="${i === etat.indiceQuestion ? "courante" : ""}"></i>`
    )
  );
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
  oui:
    '<svg class="pictoPouce" viewBox="0 0 58 44">' +
    '<path d="M10 14c6-10 30-11 38-3 7 8 4 22-4 27-9 5-26 5-32-2-5-6-6-15-2-22z" fill="#fdf1d6" stroke="#d9891a" stroke-width="2.4" ' +
    'stroke-dasharray="5 3.5"/>' +
    '<rect x="18" y="14" width="8" height="8" rx="2" fill="#4b7be0"/>' +
    '<rect x="31" y="12" width="8" height="8" rx="2" fill="#4b7be0"/>' +
    '<rect x="24" y="25" width="8" height="8" rx="2" fill="#4b7be0"/>' +
    '<rect x="37" y="25" width="8" height="8" rx="2" fill="#4b7be0"/></svg>',
  non:
    '<svg class="pictoPouce" viewBox="0 0 58 44">' +
    '<rect x="10" y="20" width="8" height="8" rx="2" fill="#4b7be0"/>' +
    '<rect x="24" y="11" width="8" height="8" rx="2" fill="#4b7be0"/>' +
    '<rect x="36" y="24" width="8" height="8" rx="2" fill="#4b7be0"/>' +
    '<path d="M42 6l10 10M52 6 42 16" stroke="#e0604f" stroke-width="3" stroke-linecap="round"/></svg>',
  pareil:
    '<svg class="pictoPouce" viewBox="0 0 58 44"><path d="M14 17h30M14 27h30" stroke="#2f4fa8" stroke-width="4.5" stroke-linecap="round"/></svg>',
  diff:
    '<svg class="pictoPouce" viewBox="0 0 58 44">' +
    '<path d="M14 17h30M14 27h30" stroke="#2f4fa8" stroke-width="4.5" stroke-linecap="round"/>' +
    '<path d="M36 7 22 37" stroke="#e0604f" stroke-width="4" stroke-linecap="round"/></svg>',
  ardoise:
    '<svg class="pictoPouce" viewBox="0 0 58 44">' +
    '<rect x="5" y="5" width="48" height="34" rx="4" fill="#fff" stroke="#8a6a4a" stroke-width="3"/>' +
    '<text x="29" y="27" text-anchor="middle" font-size="13" font-weight="700" fill="#2f4fa8">… d … u</text>' +
    "</svg>",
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
  '<span class="badge"><svg class="cocheJuste" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' +
  '<svg class="croixErreur" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></span>';
/** Dessine les boutons de réponse du mode courant, ou le compte pour le mode Manipuler. */
function dessinerChoix() {
  const definitions = choixDefs(),
    zoneChoix = chercher("#zoneDesChoix");
  zoneChoix.className = etat.mode === "manipuler" ? "compte" : "";
  zoneChoix.style.setProperty("--n", definitions.length || 1);
  if (etat.mode === "manipuler") {
    poser(
      zoneChoix,
      html`<div class="carteNombre"><span class="libelleNombre">Je vois</span><span class="valeurNombre" id="nombreObserve"></span></div>
      <div class="carteNombre${etat.ecrire ? "" : " masque"}" id="carteEcris"><span class="libelleNombre">J'écris</span><span class="valeurNombre" id="nombreEcrit"></span></div>`
    );
    return;
  }
  /** Le bouton d'un choix de réponse : numéro de touche, dessin, libellé et geste associé. */
  const boutonDeChoix = (definition, rang) => {
    const numero = definition.info ? "" : html`<span class="numeroChoix">${rang + 1}</span>`;
    const textes = html`<span class="libelleChoix">${definition.lib}</span><span class="geste">${definition.geste}</span>`;
    return html`<button type="button" class="choix" data-valeur="${definition.valeurChoix}"${definition.info ? " disabled" : ""}>${numero}${html.brut(PIC[definition.valeurChoix])}${textes}${html.brut(COCHE)}</button>`;
  };
  poser(zoneChoix, definitions.map(boutonDeChoix));
  zoneChoix
    .querySelectorAll(".choix:not(:disabled)")
    .forEach(bouton => (bouton.onclick = () => choisir(bouton.dataset.valeur)));
}
// pose le message de la zone de messages : une ligne haute, une ligne basse facultative
function message(ligneHaute, ligneBasse = "") {
  poser(
    chercher("#texteMessageRetour"),
    html`<div class="premiereLigne">${ligneHaute}</div>${ligneBasse ? html`<div class="secondeLigne">${ligneBasse}</div>` : ""}`
  );
}
/** Montre ou cache les boutons « Voir », « Suivant », « Rejouer » et « Grouper » selon le mode et l'état. */
function boutons() {
  const modeManipuler = etat.mode === "manipuler";
  chercher("#btnVoir").hidden = modeManipuler || etat.revele;
  chercher("#btnSuivant").hidden = modeManipuler || !etat.revele;
  chercher("#btnRejouer").hidden = modeManipuler || !etat.revele;
  chercher("#btnGrouper").hidden = !modeManipuler;
}
