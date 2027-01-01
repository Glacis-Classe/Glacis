/* WIDGETS DE L'ACCUEIL : « Culture et découverte » (moteur : journee/widgets.js ; styles : journee/widgets-culture.css).
   · Ce jour-là : un fait de la date du jour (journee/culture-ephemeride.js) et « il y a N ans » ; au CE1 et après,
     un clic montre la soustraction (2026 − 1907 = 119) ; au CM, le siècle en chiffres romains. Journée internationale
     du jour s'il y en a une. ✎ « Mon fait » : le fait de l'enseignant pour cette date (prefs.accueil.cejour).
   · Où est-ce ? : une carte (fonds de vendor/geo/cartes.json, ceux de Préparer › Cartes de géographie, projections
     d3-geo) avec un lieu mis en évidence ; un clic sur la carte ou « Montrer » révèle son nom. Lieux selon le niveau :
     GS-CP continents, océans, la France ; CE1 la France, ses voisins, ses mers, Paris et Metz ; CE2 régions, grandes
     villes, grands fleuves ; CM1 régions, départements du Grand Est, reliefs, rivières ; CM2 pays et capitales
     d'Europe, continents.
   · Œuvre du jour : une œuvre du domaine public (journee/culture-oeuvres.js) et deux questions d'observation ou
     d'écoute du niveau ; aucune image intégrée, l'enseignant peut associer la sienne (« Mon image », copiée dans le
     dossier de la classe : documents/accueil/oeuvres/, prefs.accueil.oeuvresImages).
   Le choix du jour est stable toute la journée (date, niveau) ; « Autre » passe au suivant (décalage gardé pour la
   journée dans prefs.accueil.culture ; en remplacement, en mémoire seulement). En remplacement : lecture et « Autre »,
   rien d'autre ne se modifie.
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js), les données de culture (culture-ephemeride.js,
     culture-oeuvres.js), les rituels (ritNiveau, nbR), la fenêtre des documents, la visualisation et le socle (données
     géographiques : coeur/geo-donnees.js).
   Données : écrit la section « accueil » des préférences par Widgets (mon fait, images des œuvres) ; copie les images
     choisies dans documents/accueil/oeuvres/.
   Accroches : se déclare auprès du moteur (Widgets.declarer, declarerGroupesWidgets). */
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, MOIS, texteDeLaDate, typographieFrancaise } from "../coeur/temps.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { CULTURE_DOMAINES, CULTURE_FAITS, CULTURE_JOURNEES } from "./culture-ephemeride.js";
import { CULTURE_OEUVRES } from "./culture-oeuvres.js";
import { MARQUES_DE_LA_CARTE } from "./widgets-carte-marques.js";
import { FONDS_DE_LA_CARTE } from "./widgets-carte.js";
import { wgCultBadge, wgCultCycle, wgCultHash, wgCultNiv, wgCultRomain } from "./widgets-culture-outils.js";
import { declarerGroupesWidgets } from "./widgets-edition.js";
import { wgEcrireAccueil, wgEditeur } from "./widgets-niveaux.js";
import { IMAGE_DE_L_OEUVRE } from "./widgets-oeuvre.js";
import { Widgets } from "./widgets.js";
import { nombreALaFrancaise, ritNiveau } from "../rituels/rituels-multi-niveaux.js";

/** @typedef {import("./culture-oeuvres.js").OeuvreDuJour} OeuvreDuJour */
/** @typedef {import("./widgets-carte.js").CouchesDUnFond} CouchesDUnFond */
/** @typedef {import("./widgets-carte.js").FondDessine} FondDessine */
/** @typedef {import("./widgets-carte.js").CibleDeLaCarte} CibleDeLaCarte */
/** @typedef {import("./widgets-carte-marques.js").MarqueDuLieu} MarqueDuLieu */

declarerGroupesWidgets({ culture: "Culture et découverte" });
/** le choix du jour : stable pour une date et un niveau ; « Autre » ajoute un décalage gardé pour la journée */
const WgCulture = {
  memoire: /** @type {{jour: string, decalages: Object<string, number>}} */ ({ jour: "", decalages: {} }),
  /** Les décalages de la culture selon la date. @returns {Object<string, number>} */
  decalages() {
    const auj = texteDeLaDate(maintenant()),
      prefs = Prefs.lire().accueil?.culture,
      garde = prefs?.jour === auj ? prefs.decalages || {} : {};
    if (!Widgets.restreint()) return garde;
    if (this.memoire.jour !== auj) this.memoire = { jour: auj, decalages: { ...garde } };
    return this.memoire.decalages;
  },
  /** Le rang de l'élément du jour parmi n. @param {string} k @param {number} n @param {string} [selection] */
  choisir(k, n, selection = "") {
    return n ? (wgCultHash(`${texteDeLaDate(maintenant())}|${k}|${selection}`) + (this.decalages()[k] || 0)) % n : -1;
  },
  /** Passe à un autre élément de la culture (suivant ou au hasard). @param {string} k */
  autre(k) {
    const auj = texteDeLaDate(maintenant());
    if (Widgets.restreint()) {
      this.decalages();
      this.memoire.decalages[k] = (this.memoire.decalages[k] || 0) + 1;
      return;
    }
    wgEcrireAccueil("culture", objet => {
      const date = objet?.jour === auj ? { ...(objet.decalages || {}) } : {};
      date[k] = (date[k] || 0) + 1;
      return { jour: auj, decalages: date };
    });
  },
};

/* ----- Ce jour-là ----- */
/** Un fait d'une date : son année (0 : sans année), son domaine, son texte ; perso : écrit par l'enseignant.
 *  @typedef {{annee: number, dom: string, texte: string, perso?: boolean}} FaitDuJour */
/** Depuis combien d'années (rien pour un fait sans année). @param {FaitDuJour|undefined} fait @param {number} n */
function ilYaCombienHtml(fait, n) {
  if (!fait?.annee) return "";
  if (n === 0) return "C'était cette année !";
  return html`Il y a <b>${nombreALaFrancaise(n)}</b> an${n > 1 ? "s" : ""}`;
}

/** Le calcul des années (et le siècle, en chiffres romains, au cycle 3).
 *  @param {number} annee @param {FaitDuJour} fait @param {number} n @param {number} cycle @param {number} siecle */
function calculDesAnsHtml(annee, fait, n, cycle, siecle) {
  const siecleHtml = cycle === 2 ? html` · ${wgCultRomain(siecle)}<sup>e</sup> siècle` : "";
  return html`<span class="calculDesAnnees">${annee} − ${fait.annee} = ${n}${siecleHtml}</span>`;
}

/** Le domaine du fait, ou « Votre fait » pour un fait écrit par l'enseignant. @param {FaitDuJour} fait */
function domaineDuFait(fait) {
  return fait.perso ? "Votre fait" : CULTURE_DOMAINES[fait.dom] || "";
}

/** « 2 / 3 » quand la date a plusieurs faits. @param {number} i @param {unknown[]} liste */
function rangDuFaitHtml(i, liste) {
  return liste.length > 1 ? html`<span class="numeroDuFait">${i + 1} / ${liste.length}</span>` : "";
}

/** Le widget « Ce jour-là » de l'Accueil. */
const WidgetCeJour = {
  cle: "",
  calc: false,
  edition: false,
  /** « Le 1er mars 1907 ». @param {Date} date @param {number} annee */
  jourTexte(date, annee) {
    return `Le ${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]}${annee ? " " + annee : ""}`;
  },
  /** Les faits d'une date : celui de l'enseignant d'abord (« 1907 : … » donne l'année), puis ceux de l'appli.
   *  @param {Date} date @returns {FaitDuJour[]} */
  faits(date) {
    const k = texteDeLaDate(date).slice(5),
      perso = String((Prefs.lire().accueil?.cejour || {})[k] || "").trim(),
      liste = /** @type {FaitDuJour[]} */ (
        (CULTURE_FAITS[k] || []).map(([annee, dom, texte]) => ({ annee: annee, dom, texte: texte }))
      );
    if (perso) {
      const trouve = /^(\d{3,4})\s*[:,–-]\s*([\s\S]+)$/.exec(perso);
      liste.unshift(
        trouve
          ? { annee: +trouve[1], dom: "perso", texte: trouve[2].trim(), perso: true }
          : { annee: 0, dom: "perso", texte: perso, perso: true }
      );
    }
    return liste;
  },
  /** Crée la carte du widget. */
  creer() {
    const carte = el("div", { class: "card carteDeWidget widgetCulture widgetFaitDuJour" });
    carte.addEventListener("click", evenement => {
      if (/** @type {HTMLElement} */ (evenement.target).closest(".autreFait")) {
        WgCulture.autre("cejour");
        this.calc = false;
        this.maj(true);
      } else if (/** @type {HTMLElement} */ (evenement.target).closest(".boutonAnneesEcoulees")) {
        if (wgCultCycle() > 0) {
          this.calc = !this.calc;
          this.maj(true);
        }
      } else if (/** @type {HTMLElement} */ (evenement.target).closest(".ecrireListeWidget") && !Widgets.restreint()) {
        const k = texteDeLaDate(maintenant()).slice(5);
        this.edition = true;
        wgEditeur(
          carte,
          (Prefs.lire().accueil?.cejour || {})[k] || "",
          bouton =>
            wgEcrireAccueil("cejour", objet => {
              const copie = { ...(objet || {}) };
              if (bouton.trim()) copie[k] = bouton.trim().slice(0, 600);
              else delete copie[k];
              return copie;
            }),
          () => {
            this.edition = false;
            this.maj(true);
          }
        );
        const champ = $(".texteEditionWidget", carte);
        if (champ)
          champ.placeholder =
            "Votre fait pour aujourd'hui, par exemple : 1907 : Paul Cornu fait voler le premier hélicoptère.";
      }
    });
    return carte;
  },
  /** Le fait du jour : sa date, son texte, depuis combien d'années (et le calcul), son domaine, son rang.
   *  @param {FaitDuJour} fait @param {Date} date @param {number} i @param {FaitDuJour[]} liste @param {number} cycle
   *  @param {string} ilya @param {string} calc */
  faitHtml(fait, date, i, liste, cycle, ilya, calc) {
    return html`<div class="faitDuJour">
          <p class="texteDuFait"><span class="dateDuFait">${this.jourTexte(date, fait.annee)},</span> ${typographieFrancaise(fait.texte)}</p>
          <div class="piedDuFait">${fait.annee ? this.boutonDesAnsHtml(cycle, ilya, calc) : ""}
            <span class="domaineDuFait${fait.perso ? " perso" : ""}">${domaineDuFait(fait)}</span>${rangDuFaitHtml(i, liste)}</div></div>`;
  },
  /** Le bouton « Il y a … ans » : un clic montre le calcul (pas avant le CE1).
   *  @param {number} cycle @param {string} ilya @param {string} calc */
  boutonDesAnsHtml(cycle, ilya, calc) {
    const attribut = cycle > 0 ? html` title="Un clic : le calcul"` : html` disabled`;
    return html`<button type="button" class="boutonAnneesEcoulees${this.calc ? " vu" : ""}"${attribut}>${svg("horloge")}<span>${ilya}</span>${calc}</button>`;
  },
  /** Met à jour la carte du widget. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.cejour._el;
    if (!carte?.isConnected || this.edition) return;
    const date = maintenant(),
      liste = this.faits(date),
      i = WgCulture.choisir("cejour", liste.length),
      fait = liste[i],
      cycle = wgCultCycle(),
      restreint = Widgets.restreint();
    const cle = JSON.stringify([texteDeLaDate(date), ritNiveau(), i, fait?.texte, this.calc, restreint, liste.length]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.innerHTML = html`${this.contenu(date, { fait, i, liste, cycle, restreint })}`;
  },
  /** La carte : l'en-tête (autre fait, mon fait), le fait et son calcul, la journée mondiale ou nationale.
   *  @param {Date} date
   *  @param {{fait: FaitDuJour|undefined, i: number, liste: FaitDuJour[], cycle: number, restreint: boolean}} etat */
  contenu(date, { fait, i, liste, cycle, restreint }) {
    const annee = date.getFullYear(),
      n = fait?.annee ? annee - fait.annee : 0,
      siecle = fait?.annee ? Math.floor((fait.annee - 1) / 100) + 1 : 0,
      journee = CULTURE_JOURNEES[texteDeLaDate(date).slice(5)];
    const ilya = ilYaCombienHtml(fait, n);
    const calc = this.calc && fait?.annee ? calculDesAnsHtml(annee, fait, n, cycle, siecle) : "";
    const autre = html`<button type="button" class="petitBoutonWidget autreFait" title="Un autre fait de cette date">${svg("de")}<span>Autre</span></button>`;
    const monFait = html`<button type="button" class="petitBoutonWidget ecrireListeWidget" title="Écrire votre propre fait pour cette date (commencez par l'année : « 1907 : … »)">${svg("crayon")}<span>Mon fait</span></button>`;
    const rien = html`<div class="widgetVide"><span>Rien de noté pour cette date : « Mon fait » pour écrire le vôtre.</span></div>`;
    return html`<div class="enteteListeWidget">${svg("calendrier")}<b>Ce jour-là</b>${wgCultBadge()}
        ${liste.length > 1 ? autre : ""}
        ${restreint ? "" : monFait}</div>
      <div class="corpsListeWidget">${fait ? this.faitHtml(fait, date, i, liste, cycle, ilya, calc) : rien}
        ${journee ? html`<div class="journeeInternationale">${svg("globe")}<span>Aujourd'hui : ${journee}</span></div>` : ""}</div>`;
  },
};
Widgets.declarer("cejour", 510, {
  nom: "Ce jour-là",
  icone: "calendrier",
  groupe: "culture",
  defaut: "moyen",
  description:
    "Un fait marquant de la date du jour (sciences, espace, arts, livres, sport…) et il y a combien d'années.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetCeJour.creer(),
  maj: force => WidgetCeJour.maj(force),
});

/* ----- Où est-ce ? (carte) ----- */
/** La carte avec ses parties (widgets-carte.js, widgets-carte-marques.js) : le « this » de chacune.
 *  @typedef {typeof WgCarte} WgCarteEntier */
/** La carte du monde des widgets : pays, capitales, voisins de la France. */
const WgCarte = {
  /* les fonds (widgets-carte.js) et les marques (widgets-carte-marques.js) */
  ...FONDS_DE_LA_CARTE,
  ...MARQUES_DE_LA_CARTE,
  /** @type {Object<string, CouchesDUnFond>} */
  _geographies: {},
  /** @type {Object<string, FondDessine>} */
  _fonds: {},
};
/** La précision sous le nom du lieu : le pays d'une capitale, le numéro d'un département. @param {CibleDeLaCarte} cible */
function detailDuLieu(cible) {
  if (cible.type === "capitale") return `capitale : ${cible.pays}`;
  if (cible.type === "dep") return `département ${cible.code}`;
  return "";
}

/** La réponse : le nom du lieu et sa précision. @param {CibleDeLaCarte} cible @param {string} detail */
function nomDuLieuHtml(cible, detail) {
  return html`${cible.nom}${detail ? html`<small>${detail}</small>` : ""}`;
}

/** Où écrire le nom du lieu : près de sa marque sans sortir de la carte, sinon au milieu.
 *  @param {MarqueDuLieu|null|undefined} marque @param {number} largeurCarte @param {number} hauteurCarte
 *  @param {number} taillePolice */
function placeDuNom(marque, largeurCarte, hauteurCarte, taillePolice) {
  if (!marque) return [largeurCarte / 2, hauteurCarte / 2];
  return [
    Math.min(Math.max(marque.x, largeurCarte * 0.12), largeurCarte * 0.88),
    Math.min(Math.max(marque.y, taillePolice * 1.2), hauteurCarte - taillePolice * 0.4),
  ];
}

/** La boîte de la carte a changé de taille de plus de 6 pixels : il faut redessiner.
 *  @param {DOMRect} rect @param {number[]} dimensions */
function tailleChangee(rect, dimensions) {
  return Math.abs(rect.width - dimensions[0]) > 6 || Math.abs(rect.height - dimensions[1]) > 6;
}

/** Le widget Carte de l'Accueil. */
const WidgetCarte = {
  cle: "",
  id: "",
  estReponseMontree: false,
  dim: [0, 0],
  /** Les lieux à trouver au niveau de la classe. */
  liste() {
    return WgCarte.cibles(wgCultNiv());
  },
  /** Crée la carte du widget. */
  creer() {
    const carte = el("div", { class: "card carteDeWidget widgetCulture widgetCarteCulture" });
    carte.addEventListener("click", evenement => {
      if (/** @type {HTMLElement} */ (evenement.target).closest(".autreLieuCarte")) {
        WgCulture.autre("carte");
        this.estReponseMontree = false;
      } else if (/** @type {HTMLElement} */ (evenement.target).closest(".montrerLieuCarte, .boiteDeCarte"))
        this.estReponseMontree = !this.estReponseMontree;
      else return;
      this.maj(true);
    });
    carte.addEventListener("keydown", evenement => {
      if (
        (evenement.key === "Enter" || evenement.key === " ") &&
        /** @type {HTMLElement} */ (evenement.target).classList.contains("boiteDeCarte")
      ) {
        evenement.preventDefault();
        this.estReponseMontree = !this.estReponseMontree;
        this.maj(true);
        $(".boiteDeCarte", carte)?.focus();
      }
    });
    return carte;
  },
  /** La question, la réponse (cachée ou montrée) et le bouton « Montrer » ou « Cacher ».
   *  @param {HTMLElement} carte @param {CibleDeLaCarte} cib */
  ecrireLaQuestion(carte, cib) {
    const detail = detailDuLieu(cib);
    elementExige(".texteDeCarte", carte).innerHTML = html`<span class="questionDeCarte">${cib.question}…</span>
      <span class="reponseDeCarte${this.estReponseMontree ? " vu" : ""}" aria-live="polite">${this.estReponseMontree ? nomDuLieuHtml(cib, detail) : "?"}</span>
      <button type="button" class="petitBoutonWidget montrerLieuCarte">${svg(this.estReponseMontree ? "masque" : "oeil")}<span>${this.estReponseMontree ? "Cacher" : "Montrer"}</span></button>`;
  },
  /** Met à jour la carte du widget. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.carte._el;
    if (!carte?.isConnected) return;
    let liste;
    try {
      liste = this.liste();
    } catch (e) {
      carte.innerHTML = html`<div class="widgetVide"><span>Carte indisponible.</span></div>`;
      return;
    }
    const i = WgCulture.choisir("carte", liste.length, ritNiveau()),
      cib = liste[i],
      id = JSON.stringify([texteDeLaDate(maintenant()), ritNiveau(), i]);
    if (id !== this.id) {
      this.id = id;
      this.estReponseMontree = false;
    }
    const boite = $(".boiteDeCarte", carte),
      reste = boite?.getBoundingClientRect(),
      change = !!reste && tailleChangee(reste, this.dim);
    const cle = JSON.stringify([id, this.estReponseMontree]);
    if (!force && cle === this.cle && !change) return;
    this.cle = cle;
    /* d'abord la mise en page, puis la carte à la taille de sa boîte */
    if (!boite)
      carte.innerHTML = html`<div class="enteteListeWidget">${svg("carte")}<b>Où est-ce ?</b>${wgCultBadge()}
        <button type="button" class="petitBoutonWidget autreLieuCarte" title="Un autre lieu">${svg("de")}<span>Autre</span></button></div>
      <div class="corpsDeCarte"><div class="boiteDeCarte" role="button" tabindex="0" title="Un clic : le nom du lieu"></div><div class="texteDeCarte"></div></div>`;
    else elementExige(".niveauDeWidget", carte).textContent = ritNiveau();
    this.ecrireLaQuestion(carte, cib);
    const zoneBoite = /** @type {HTMLElement} */ ($(".boiteDeCarte", carte)),
      rectBoite = zoneBoite.getBoundingClientRect(),
      largeurCarte = Math.max(160, Math.round(rectBoite.width)),
      hauteurCarte = Math.max(100, Math.round(rectBoite.height));
    this.dim = [largeurCarte, hauteurCarte];
    const fond = WgCarte.fond(cib.fond, largeurCarte, hauteurCarte),
      marque = WgCarte.marque(cib, largeurCarte, hauteurCarte, fond),
      taillePolice = Math.max(13, Math.min(largeurCarte, hauteurCarte * 1.6) / 22);
    const [positionX, positionY] = placeDuNom(marque, largeurCarte, hauteurCarte, taillePolice);
    const fondSvgHtml = fond.svg,
      marqueSvgHtml = marque?.svg || "";
    const nom = html`<text class="nomDeLieuCarte" x="${positionX}" y="${positionY}" font-size="${taillePolice}" text-anchor="middle">${cib.nom}</text>`;
    zoneBoite.innerHTML = html`<svg viewBox="0 0 ${largeurCarte} ${hauteurCarte}" width="${largeurCarte}" height="${hauteurCarte}" role="img" aria-label="Carte : ${cib.question.toLowerCase()}">
      <g>${html.brut(fondSvgHtml)}${html.brut(marqueSvgHtml)}
      ${this.estReponseMontree ? nom : ""}</g></svg>`;
    zoneBoite.setAttribute("aria-pressed", String(this.estReponseMontree));
  },
};
Widgets.declarer("carte", 520, {
  nom: "Où est-ce ?",
  icone: "carte",
  groupe: "culture",
  defaut: "moyen",
  description:
    "Une carte avec un lieu à trouver (continents, pays, régions, villes, fleuves… selon le niveau) ; un clic révèle son nom.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetCarte.creer(),
  maj: force => WidgetCarte.maj(force),
});

/* ----- Œuvre du jour ----- */

/** Le widget Œuvre de l'Accueil. */
/** Le widget Œuvre avec sa partie (widgets-oeuvre.js) : le « this » de chacune. @typedef {typeof WidgetOeuvre} WidgetOeuvreEntier */
const WidgetOeuvre = {
  /* l'image de l'enseignant et le contenu de la carte (widgets-oeuvre.js) */
  ...IMAGE_DE_L_OEUVRE,
  cle: "",
  /** @type {Object<string, string>} */
  urls: {},
  /** Les œuvres du niveau de la classe. */
  liste() {
    const n = wgCultNiv();
    return CULTURE_OEUVRES.filter(objet => (objet.n || 0) <= n);
  },
  /** Les images que l'enseignant a associées aux œuvres (id → chemin dans le dossier). @returns {Object<string, string>} */
  images() {
    return Prefs.lire().accueil?.oeuvresImages || {};
  },
  /** Une œuvre à voir (pas à écouter). @param {OeuvreDuJour} objet */
  visuelle(objet) {
    return objet.k !== "musique";
  },
  /** Crée la carte du widget. */
  creer() {
    const carte = el("div", { class: "card carteDeWidget widgetCulture widgetOeuvre" });
    carte.addEventListener("click", evenement => {
      const objet = this.oeuvre();
      if (!objet) return;
      if (/** @type {HTMLElement} */ (evenement.target).closest(".autreOeuvre")) {
        WgCulture.autre("oeuvre");
        this.maj(true);
      } else if (/** @type {HTMLElement} */ (evenement.target).closest(".joindreOeuvre")) this.joindre(objet);
      else if (/** @type {HTMLElement} */ (evenement.target).closest(".retirerOeuvre")) this.retirer(objet);
      else if (/** @type {HTMLElement} */ (evenement.target).closest(".voirOeuvre")) {
        const chemin = this.images()[objet.id];
        if (chemin)
          FenDoc.ouvrir({ type: "doc", nom: `${objet.titre}${chemin.slice(chemin.lastIndexOf("."))}`, chemin });
      }
    });
    return carte;
  },
  /** L'œuvre du jour (aucune si le niveau n'en a pas). @returns {OeuvreDuJour|undefined} */
  oeuvre() {
    const liste = this.liste();
    return liste[WgCulture.choisir("oeuvre", liste.length, ritNiveau())];
  },
  /** Met à jour la carte du widget. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.oeuvre._el;
    if (!carte?.isConnected) return;
    const objet = this.oeuvre(),
      cycle = wgCultCycle(),
      restreint = Widgets.restreint(),
      image = objet ? this.images()[objet.id] : "";
    const cle = JSON.stringify([texteDeLaDate(maintenant()), ritNiveau(), objet?.id, image, restreint, !!Store.dir]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    if (!objet) {
      carte.innerHTML = html`<div class="widgetVide"><span>Aucune œuvre pour ce niveau.</span></div>`;
      return;
    }
    carte.innerHTML = html`${this.contenu(objet, image, restreint, cycle)}`;
    if (image) this.vignette(objet, carte);
  },
};
Widgets.declarer("oeuvre", 530, {
  nom: "Œuvre du jour",
  icone: "palette",
  groupe: "culture",
  defaut: "moyen",
  description:
    "Une œuvre (peinture, sculpture, architecture, musique…) et deux questions d'observation ou d'écoute de votre niveau.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetOeuvre.creer(),
  maj: force => WidgetOeuvre.maj(force),
});

export { WgCulture, WidgetCeJour, WgCarte, WidgetCarte, WidgetOeuvre };
