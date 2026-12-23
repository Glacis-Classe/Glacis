/* WIDGETS DE L'ACCUEIL, 2e LOT : les outils de la classe (moteur : journee/widgets.js ; styles : journee/widgets.css).
   · Raccourcis : les applis du dossier « Applis » (application Windows) puis les sites enregistrés ; un clic les ouvre ;
   · Notes (l'ancien Post-it, 14 novembre 2026) : les notes de Rappels › Notes sur l'Accueil, une ou plusieurs selon la
     taille, à écrire et modifier ici comme dans les Rappels ; lecture seule en remplacement ;
   · Minuteur : le minuteur de la classe (outils/minuteur.js) : temps qui reste sur un anneau, Démarrer / Pause,
     Recommencer ; en moyen, des durées et « Fin de l'activité » ; un clic sur l'anneau ouvre la fenêtre du minuteur ;
   · Tirage au sort : le tirage équitable du panneau Élèves (eleves/tirage.js : absents, élèves hors tirage, tour de
     chacun, nombre et niveau réglés dans le panneau) ;
   · Métiers : les métiers de la semaine (eleves/metiers.js), en images (eleves/metiers-images.js), absents barrés et remplaçants du jour ; un clic ouvre
     l'onglet Métiers du panneau Élèves ;
   · Rappels : alarmes et notes du jour (entete/rappels.js) ; les notes restent cachées en remplacement, comme dans
     le panneau ; un clic ouvre les Rappels.
   Mis à jour avec l'Accueil (⚓ journee:rendu, chaque seconde quand il est affiché), seulement si leur contenu change.
   L'Accueil s'installe une fois tous les modules chargés (journee/widgets-installer.js).
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js), les pièces jointes, le minuteur, le tirage et
     les métiers (eleves/), les notes et les rappels (entete/), les applis et le socle.
   Données : lit la section « accueil » (par Widgets) et « liens » des préférences ; écrit par les propriétaires (Notes,
     Rappels, Metiers, Tirage, Minuteur).
   Accroches : se déclare auprès du moteur (Widgets.declarer). */

import { Applis } from "../applis/applis.js";
import { Mouv } from "../coeur/animations.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { svg } from "../coeur/icones.js";
import { iconeLien, ouvrirLien } from "../coeur/liens-barre.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { vue } from "../coeur/vues.js";
import { absents, eleves, jour } from "../eleves/eleves-et-appel.js";
import { iconeDuMetier, imageDuMetier } from "../eleves/metiers-images.js";
import { DOSSIER_ATTENDU, Metiers } from "../eleves/metiers.js";
import { Tirage } from "../eleves/tirage.js";
import { Rappels } from "../entete/rappels.js";
import { CARTE_DES_NOTES } from "./widgets-notes-carte.js";
import { NOTES_DE_L_ACCUEIL } from "./widgets-notes.js";
import { Widgets } from "./widgets.js";
import { Minuteur } from "../outils/minuteur.js";

/* ----- Raccourcis ----- */
/** Un raccourci de l'Accueil : une appli ou un site, son icône et le geste qui l'ouvre.
 *  @typedef {{cle: string, nom: string, iconeHtml: MorceauHtml, ouvrir: (bouton: HTMLElement) => void}} RaccourciDeLAccueil */
/** Un rappel du jour et son état (« sonne »…). @typedef {{x: Rappel, e: string}} RappelDuJour */
/** Un métier de la classe. @typedef {{id: string, nom: string, icone: string}} PosteDeMetier */
/** Une appli du bureau, telle que ce widget la montre. @typedef {{id: string, nom: string, icone?: string}} AppliListee */
const WidgetRaccourcis = {
  cle: "",
  creer() {
    return el("div", { class: "card carteDeWidget widgetRaccourcis" });
  },
  /** Liste les raccourcis à afficher (applis et liens). */
  elements() {
    const applis = AppliBureau.actif
      ? (Applis.liste || []).map(appli => ({
          cle: "a:" + appli.id,
          nom: appli.nom,
          iconeHtml: Applis.iconeAppli(appli),
          ouvrir: /** @param {HTMLElement} bouton */ bouton => Applis.lancer(appli, bouton),
        }))
      : [];
    const sites = (Prefs.lire().liens || [])
      .filter(lien => lien?.url)
      .map(lien => ({
        cle: "s:" + lien.url,
        nom: lien.nom || lien.url,
        iconeHtml: html`<span class="vignetteAppli iconeDeSite">${iconeLien(lien, "iconeSvg iconeLienSiteInternet")}</span>`,
        ouvrir: () => ouvrirLien(lien),
      }));
    return [...applis, ...sites];
  },
  /** Les raccourcis : un bouton par site ou appli (icône et nom). @param {RaccourciDeLAccueil[]} elements */
  grilleHtml(elements) {
    /** @param {RaccourciDeLAccueil} element @param {number} i */
    const bouton = (element, i) => {
      const debut = html`<button type="button" class="boutonRaccourci" data-indice="${i}" title="Ouvrir ${element.nom}">`;
      return html`${debut}${element.iconeHtml}<span>${element.nom}</span></button>`;
    };
    return html`<div class="grilleRaccourcis">${elements.map(bouton)}</div>`;
  },
  /* aucun raccourci : où les ajouter (les applis, seulement dans l'application de bureau) */
  aucunRaccourciHtml() {
    const applis = AppliBureau.actif ? ", les applis par l'écran « Applis »" : "";
    return html`<div class="widgetVide">${svg("applis")}<span>Aucun raccourci. Les sites s'ajoutent dans Réglages › Sites internet${applis}.</span></div>`;
  },
  /** Met à jour le widget des raccourcis. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.raccourcis._el;
    if (!carte?.isConnected) return;
    if (force && AppliBureau.actif && Store.dir && !(/** @type {{dejaLu?: boolean}} */ (this).dejaLu)) {
      /** @type {{dejaLu?: boolean}} */ (this).dejaLu = true;
      Applis.lireApplis().then(
        () => this.maj(true),
        () => {}
      );
    }
    const elements = this.elements(),
      cle = elements.map(element => element.cle + element.nom).join("|");
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.innerHTML = html`${elements.length ? this.grilleHtml(elements) : this.aucunRaccourciHtml()}`;
    carte
      .querySelectorAll("[data-indice]")
      .forEach(
        bouton => (bouton.onclick = () => elements[+(/** @type {string} */ (bouton.dataset.indice))].ouvrir(bouton))
      );
  },
};
Widgets.declarer("raccourcis", 210, {
  nom: "Raccourcis",
  icone: "applis",
  groupe: "classe",
  defaut: "moyen",
  description: "Vos applis et vos sites (ENT, sites de la classe…) à un clic.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetRaccourcis.creer(),
  maj: force => WidgetRaccourcis.maj(force),
});

/* ----- Notes (l'ancien Post-it, 14 novembre 2026) : les notes des Rappels (entete/notes.js) sur l'Accueil ----------
   Une note s'écrit et se modifie ici comme dans Rappels › Notes : c'est la même (reglages/rappels.json). Petit : une
   note ; moyen : deux, côte à côte ; grand : quatre. À toutes les tailles, « ＋ » écrit une nouvelle note et « Ouvrir »
   en remet une autre sur l'Accueil ; une note retirée de l'Accueil reste dans les Rappels. Les notes affichées sont
   notées dans prefs.accueil.notes.ids (sinon : les épinglées, puis les plus récentes). L'ancien texte du post-it
   (prefs.accueil.postit) devient une note au premier affichage. Remplaçant : seulement les notes que l'enseignant a
   posées sur l'Accueil (ou l'ancien post-it), en lecture, sans accès aux autres. */
/** Le widget Notes de l'Accueil (l'ancien Post-it). */
/** @typedef {import("../entete/rappels.js").Rappel} Rappel */
/** Ce qu'une note attend d'écrire (titre, texte, liste) : l'écriture et son minuteur.
 *  @typedef {{fonction: () => void, minuterie: ReturnType<typeof setTimeout>}} EcritureEnAttente */
/** Le widget Notes avec ses parties (widgets-notes.js, widgets-notes-carte.js) : le « this » de chacune.
 *  @typedef {typeof WidgetNotes} WidgetNotesEntier */
const WidgetNotes = {
  /* les notes affichées (widgets-notes.js) et la carte (widgets-notes-carte.js) */
  ...NOTES_DE_L_ACCUEIL,
  ...CARTE_DES_NOTES,
  cle: "",
  brouillon: /** @type {?Rappel} */ (null),
  attentes: /** @type {Object<string, EcritureEnAttente>} */ ({}),
};
Widgets.declarer("postit", 220, {
  nom: "Notes",
  icone: "postit",
  groupe: "classe",
  defaut: "petit",
  description:
    "Vos notes des Rappels sur l'Accueil : en écrire une, en ouvrir une ancienne, les modifier ici ou dans Rappels › Notes. Moyen et grand : plusieurs notes.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetNotes.creer(),
  maj: force => WidgetNotes.maj(force),
});

/* ----- Minuteur ----- */
const WidgetMinuteur = {
  cle: "",
  /** Crée le widget du minuteur. */
  creer() {
    const carte = el("div", { class: "card carteDeWidget widgetMinuteur" });
    const disque = html`<button type="button" class="disqueMinuteur" title="Ouvrir le minuteur (couleur, son, détacher)"><svg viewBox="0 0 100 100" aria-hidden="true">
        <circle class="fondMinuteur" cx="50" cy="50" r="44"/><circle class="progressionMinuteur" cx="50" cy="50" r="44" pathLength="100"/></svg><b class="chiffresMinuteur"></b></button>
      <div class="coteMinuteur">
        <div class="commandesMinuteur"><button type="button" class="btn actionPrincipale lancerMinuteur"></button>`;
    const recommencer = html`<button type="button" class="boutonPictogramme recommencerMinuteur" title="Recommencer" aria-label="Recommencer">${svg("annuler")}</button></div>
        <div class="dureesMinuteur">`;
    const durees = [1, 3, 5, 10].map(
      minutes => html`<button type="button" class="btn" data-minutes="${minutes}">${minutes} min</button>`
    );
    const jusquaLaFin = html`<button type="button" class="btn" data-fin title="Jusqu'à la fin de l'activité en cours">\
${svg("drapeau", "iconeSvg iconeDansTexte")}Fin de l'activité</button></div>
      </div>`;
    carte.innerHTML = html`${disque}${recommencer}${durees}${jusquaLaFin}`;
    /** Le geste, puis le dessin du widget. @param {() => void} suite */
    const apres = suite => () => {
      suite();
      this.maj(true);
    };
    elementExige(".disqueMinuteur", carte).onclick = () => Minuteur.ouvrir();
    elementExige(".lancerMinuteur", carte).onclick = apres(() => Minuteur.marcheArret());
    elementExige(".recommencerMinuteur", carte).onclick = apres(() => Minuteur.regler(Minuteur.total));
    carte
      .querySelectorAll("[data-minutes]")
      .forEach(
        bouton =>
          (bouton.onclick = apres(() => Minuteur.regler(+(/** @type {string} */ (bouton.dataset.minutes)) * 60000)))
      );
    elementExige("[data-fin]", carte).onclick = apres(() => Minuteur.jusquaFin(false));
    return carte;
  },
  /** Le bouton principal : Pause en marche ; sinon Reprendre (minuteur entamé) ou Démarrer.
   *  @param {typeof Minuteur} minuteur @param {number} reste */
  boutonHtml(minuteur, reste) {
    if (minuteur.fin) return html`${svg("pauseMedia")}<span>Pause</span>`;
    return html`${svg("lectureMedia")}<span>${reste > 0 && reste < minuteur.total ? "Reprendre" : "Démarrer"}</span>`;
  },
  /** Met à jour le widget du minuteur. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.minuteur._el;
    if (!carte?.isConnected) return;
    const minuteur = Minuteur,
      reste = minuteur.fin ? Math.max(0, minuteur.fin - Date.now()) : minuteur.reste,
      secondes = Math.ceil(reste / 1000),
      couleurMinuteur = minuteur.prefs().couleur;
    /* en marche : la prochaine mise à jour tombe juste au changement de seconde (l'Accueil ne se redessine qu'une fois par seconde) */
    clearTimeout(/** @type {{suite?: ReturnType<typeof setTimeout>}} */ (this).suite);
    if (minuteur.fin && vue === "journee")
      /** @type {{suite?: ReturnType<typeof setTimeout>}} */ (this).suite = setTimeout(
        () => this.maj(),
        (reste % 1000 || 1000) + 15
      );
    const cle = `${secondes}|${!!minuteur.fin}|${minuteur.total}|${couleurMinuteur}`;
    if (!force && cle === this.cle) return;
    this.cle = cle;
    elementExige(".chiffresMinuteur", carte).textContent =
      `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
    carte.style.setProperty("--tcol", couleurMinuteur);
    carte.style.setProperty("--p", minuteur.total ? (reste / minuteur.total).toFixed(4) : "0");
    elementExige(".lancerMinuteur", carte).innerHTML = html`${this.boutonHtml(minuteur, reste)}`;
    carte.classList.toggle("marche", !!minuteur.fin);
    carte.classList.toggle("fini", !minuteur.fin && reste <= 0);
    carte.classList.toggle("alerte", !!minuteur.fin && reste > 0 && reste <= 60000);
  },
};
Widgets.declarer("minuteur", 230, {
  nom: "Minuteur",
  icone: "minuteur",
  groupe: "classe",
  defaut: "petit",
  description: "Le minuteur de la classe : Démarrer, Pause ; en moyen, des durées et « Fin de l'activité ».",
  tailles: { petit: [1, 1], moyen: [2, 1] },
  creer: () => WidgetMinuteur.creer(),
  maj: force => WidgetMinuteur.maj(force),
});

/* ----- Tirage au sort ----- */
const WidgetTirage = {
  enCours: false,
  /** Crée le widget du tirage au sort. */
  creer() {
    const carte = el("div", { class: "card carteDeWidget widgetTirage" });
    carte.innerHTML = html`<div class="resultatTirage" aria-live="polite"><span class="videTirage">Qui va être choisi ?</span></div>
      <button type="button" class="btn actionPrincipale lancerTirage">${svg("de")}<span>Tirer au sort</span></button>`;
    elementExige(".lancerTirage", carte).onclick = () => this.tirer(carte);
    return carte;
  },
  /** Même tirage que le panneau Élèves (tour équitable, absents et élèves hors tirage écartés) ; les prénoms défilent
   *  un instant. @param {HTMLElement} carte */
  tirer(carte) {
    if (this.enCours) return;
    const { choix, presents } = Tirage.choisir(),
      resultat = /** @type {HTMLElement} */ ($(".resultatTirage", carte));
    Tirage.rendreTags();
    if (!choix.length) {
      resultat.innerHTML = html`<span class="videTirage">${eleves().length ? "Personne n'est présent." : "Aucun élève dans la classe : ajoutez-les dans Élèves."}</span>`;
      return;
    }
    /** Termine le tirage. */
    const fin = () => {
      this.enCours = false;
      resultat.classList.remove("defile");
      resultat.innerHTML = html`${choix.map(nom => html`<b>${nom}</b>`)}`;
      if (!Mouv.reduit())
        resultat.animate([{ scale: ".8", opacity: 0.3 }, { scale: "1.06", opacity: 1, offset: 0.6 }, { scale: "1" }], {
          duration: 360,
          easing: Mouv.doux,
        });
    };
    if (Mouv.reduit() || presents.length < 2) return fin();
    this.enCours = true;
    resultat.classList.add("defile");
    let k = 0;
    /** Fait un tour du tirage. */
    const tour = () => {
      resultat.innerHTML = html`<b>${presents[Math.floor(Math.random() * presents.length)]}</b>`;
      if (++k < 12) setTimeout(tour, 45 + k * 10);
      else fin();
    };
    tour();
  },
};
Widgets.declarer("tirage", 240, {
  nom: "Tirage au sort",
  icone: "de",
  groupe: "classe",
  defaut: "petit",
  description: "Le tirage équitable du panneau Élèves : chacun passe à son tour, absents écartés.",
  tailles: { petit: [1, 1], moyen: [2, 1] },
  creer: () => WidgetTirage.creer(),
});

/* ----- Métiers de la semaine ----- */
const WidgetMetiers = {
  cle: "",
  /** Crée le widget des métiers. */
  creer() {
    const carte = el("div", {
      class: "card carteDeWidget widgetMetiers",
      title: "Les métiers de la semaine : un clic pour les modifier",
    });
    carte.onclick = () => Tirage.ouvrir("metiers");
    return carte;
  },
  /** Met à jour le widget des métiers. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.metiers._el;
    if (!carte?.isConnected) return;
    /* nouvelle semaine : même rotation que le panneau ; jamais avant la lecture du dossier de la classe (le tirage
       remplacerait l'historique à son retour), ni si Glacis est ouvert sur un autre poste (les deux tireraient chacun
       leur rotation avant la synchronisation du dossier) : un clic l'attribue ici */
    const autre = Dossier.autrePoste(),
      dossierAttendu = Dossier.enAttente();
    if (!Metiers.data().semaines?.[Metiers.semaine()] && !autre && !dossierAttendu) Metiers.attribuer();
    const donnees = Metiers.data(),
      semaine = donnees.semaines[Metiers.semaine()],
      abs = absents(),
      remplacements = jour().remplacements || {};
    const cle = JSON.stringify([
      donnees.postes,
      semaine || null,
      abs,
      remplacements,
      autre?.poste || "",
      dossierAttendu,
    ]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.innerHTML = html`${this.contenu(donnees, semaine, dossierAttendu, autre, abs, remplacements)}`;
  },
  /** Ce que montre la carte : l'attente des métiers, les métiers, ou l'invitation à en créer.
   *  @param {{postes: PosteDeMetier[]}} donnees @param {?Object<string, string[]>} semaine les élèves de chaque métier
   *  @param {boolean} dossierAttendu @param {{poste: string}|null} autre @param {string[]} abs
   *  @param {Object<string, string>} remplacements */
  contenu(donnees, semaine, dossierAttendu, autre, abs, remplacements) {
    if (!semaine && (dossierAttendu || donnees.postes.length)) return this.htmlEnAttente(dossierAttendu, autre);
    if (donnees.postes.length)
      return this.htmlDesPostes(donnees.postes, /** @type {Object<string, string[]>} */ (semaine), abs, remplacements);
    return html`<div class="widgetVide">${svg("eleves")}<span>Aucun métier : un clic pour en créer.</span></div>`;
  },
  /** La carte quand les métiers de la semaine ne sont pas encore tirés : dossier de la classe pas encore lu, ou
   *  Glacis ouvert aussi sur un autre poste. @param {boolean} dossierAttendu @param {{poste: string}|null} autre
   *  @returns {string} */
  htmlEnAttente(dossierAttendu, autre) {
    const texte = dossierAttendu
      ? DOSSIER_ATTENDU()
      : `Métiers de la semaine à attribuer : Glacis est aussi ouvert sur « ${autre?.poste || "un autre poste"} ». Un clic pour les attribuer ici.`;
    return html`<div class="widgetVide">${svg("eleves")}<span>${texte}</span></div>`;
  },
  /** Chaque métier, son image et ses élèves de la semaine (absents barrés, suivis de leur remplaçant du jour).
   *  @param {PosteDeMetier[]} postes @param {Object<string, string[]>} semaine @param {string[]} abs
   *  @param {Object<string, string>} remplacements */
  htmlDesPostes(postes, semaine, abs, remplacements) {
    /** Un élève de la semaine : barré s'il est absent, suivi de son remplaçant du jour. @param {string} n */
    const nom = n => (abs.includes(n) ? html`<s>${n}</s>${remplacements[n] && ` ${remplacements[n]}`}` : n);
    /** @param {string[]} noms */
    const separes = noms => (noms.length ? noms.flatMap((unNom, i) => [i ? ", " : "", nom(unNom)]) : "—");
    /** Un métier : son image, son nom, ses élèves. @param {PosteDeMetier} poste */
    const carteDuMetier = poste => {
      const iconeHtml = iconeDuMetier(poste.icone);
      return html`<div class="carteMetier" title="${poste.nom}"><span class="iconeMetier${imageDuMetier(poste.icone) ? " imageMetier" : ""}">${iconeHtml}</span>
      <div class="texteMetier"><b>${poste.nom}</b><span>${separes(semaine[poste.id] || [])}</span></div></div>`;
    };
    return html`<div class="grilleMetiers">${postes.map(carteDuMetier)}</div>`;
  },
};
Widgets.declarer("metiers", 250, {
  nom: "Métiers",
  icone: "eleves",
  groupe: "classe",
  defaut: "moyen",
  description: "Les métiers de la semaine, avec les absents et leurs remplaçants du jour.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetMetiers.creer(),
  maj: force => WidgetMetiers.maj(force),
});

/* ----- Rappels du jour ----- */
const WidgetRappels = {
  cle: "",
  /** Crée le widget des rappels. */
  creer() {
    const carte = el("div", {
      class: "card carteDeWidget widgetRappels",
      title: "Rappels du jour : un clic pour les ouvrir",
    });
    carte.onclick = () => Rappels.ouvrir();
    return carte;
  },
  /** Met à jour le widget des rappels. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.rappels._el;
    if (!carte?.isConnected) return;
    const liste = /** @type {RappelDuJour[]} */ (Rappels.aujourdhui()),
      cle = JSON.stringify(liste.map(rappel => [Rappels.libelle(rappel.x), rappel.e, rappel.x.heure || ""]));
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.classList.toggle(
      "sonne",
      liste.some(rappel => rappel.e === "sonne")
    );
    /** Un rappel du jour : l'heure d'une alarme (ou le dessin d'une note), puis son texte. @param {RappelDuJour} ligne */
    const ligne = ligne => {
      const heureHtml = ligne.x.type === "alarme" ? Rappels.heure(ligne.x.heure) : svg("notes");
      return html`<li class="${ligne.e}"><span class="heureDuRappel">${heureHtml}</span><span class="texteDuRappel">${Rappels.libelle(ligne.x)}</span></li>`;
    };
    const titre = html`<div class="titreRappels">${svg("cloche")}<b>Rappels du jour</b>${liste.length ? html`<span class="nombreRappels">${liste.length}</span>` : ""}</div>`;
    const corps = liste.length
      ? html`<ul class="listeRappels">${liste.map(ligne)}</ul>`
      : html`<div class="widgetVide"><span>Rien de prévu aujourd'hui.</span></div>`;
    carte.innerHTML = html`${titre}${corps}`;
  },
};
Widgets.declarer("rappels", 260, {
  nom: "Rappels",
  icone: "cloche",
  groupe: "classe",
  defaut: "moyen",
  description: "Les alarmes et les notes du jour ; celle qui sonne passe en rouge.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetRappels.creer(),
  maj: force => WidgetRappels.maj(force),
});

export { WidgetNotes };
