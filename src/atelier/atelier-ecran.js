/* Atelier, écran : la barre du haut, les volets, les pages et le ruban de mise en forme.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/ (temps, icones, vues) et texte-riche.js.
   Données : rien ne s'enregistre ici ; l'écran se redessine d'après Atelier.doc (et le zoom, la page et l'élément choisis).
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.monter construit l'écran une seule fois, à la première
     ouverture ; un ResizeObserver redessine la page quand la scène change de
     taille (tant que le zoom est automatique). */
import { Atelier } from "./atelier.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";

/** Le premier élément de l'écran de l'Atelier qui répond au sélecteur (Atelier.dansAtelier, avec son type).
 *  @param {string} selecteur @returns {HTMLElement} */
const dansLEcran = selecteur => Atelier.dansAtelier(selecteur);

const PARTIE_ECRAN_DE_L_ATELIER = {
  /* ---------- l'écran ---------- */
  monter() {
    if (Atelier.monte) return;
    Atelier.monte = true;
    // l'écran : la barre du haut, le ruban, le volet « Insérer », la page et ses vignettes, le volet des réglages
    elementExige("#vueAtelier").innerHTML = html`<div class="atelierBarre">
        <span class="boutonsSegmentes" id="atelierFormats" role="group" aria-label="Format de la fiche"></span>
        <button type="button" class="btn" id="atelierGrilleBouton"
          title="Socle en grille : tout se cale sur des carreaux de 8 mm (au demi-carreau près) ; la grille ne s'imprime pas">${svg("grille")} Grille</button>
        <input class="atelierNom champBrut" id="atelierNomFiche" aria-label="Nom de la fiche" placeholder="Nom de la fiche"><button
          type="button" class="btn" id="atelierEnregistrer"
          title="Garder cette fiche dans « Mes fiches » : elle reste modifiable">${svg("enregistrer")} Enregistrer</button><span class="atelierEtat" id="atelierEtatTexte"></span>
        <button type="button" class="btn" id="atelierFiches"
          title="Mes fiches enregistrées et la banque de fiches">${svg("dossier")} Fiches</button>
        <span class="atelierEspace"></span>
        <span class="atelierHistorique" role="group" aria-label="Annuler, rétablir"><button type="button" class="boutonPictogramme" id="atelierAnnuler"
          title="Annuler (Ctrl+Z)" aria-label="Annuler" disabled>${svg("annuler")}</button><button type="button" class="boutonPictogramme"
          id="atelierRetablir" title="Rétablir (Ctrl+Y)" aria-label="Rétablir" disabled>${svg("retablir")}</button></span>
        <button type="button" class="boutonPictogramme" id="atelierZoomMoins" title="Réduire" aria-label="Réduire">${svg("zoomMoins")}</button><span
          class="atelierZoom" id="atelierZoomValeur">100 %</span><button type="button" class="boutonPictogramme" id="atelierZoomPlus" title="Agrandir"
          aria-label="Agrandir">${svg("zoomPlus")}</button>
        <button type="button" class="boutonPictogramme" id="atelierAideBouton" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>
        <button type="button" class="btn actionPrincipale" id="atelierImprimer">${svg("imprimer")} Imprimer · PDF</button></div>
      ${html.brut(Atelier.rubanHtml())}
      <div class="atelierCorps">
        <div class="atelierVolet"><h3>Insérer</h3><div class="atelierBoite" id="atelierBoiteZone"></div><h3>Petites icônes</h3><div class="atelierIcones" id="atelierIconesZone"></div>
          <input type="file" id="atelierFichier" accept="image/*" hidden></div>
        <div class="atelierMilieu"><div class="atelierScene" id="atelierSceneZone"><div class="atelierCale" id="atelierCaleZone"><div class="atelierPage" id="atelierPageEnCours"></div></div></div>
          <div class="atelierPages"><div class="atelierVignettes" id="atelierVignettesZone"></div><button type="button" class="boutonPictogramme" id="atelierPageAjouter"
            title="Ajouter une page après celle-ci" aria-label="Ajouter une page">${svg("ajouter")}</button><span class="atelierEspace"></span>
            <button type="button" class="boutonPictogramme" id="atelierPageAvancer" title="Avancer cette page" aria-label="Avancer cette page">${svg("precedent")}</button><button
            type="button" class="boutonPictogramme" id="atelierPageReculer" title="Reculer cette page" aria-label="Reculer cette page">${svg("suivant")}</button>
            <button type="button" class="boutonPictogramme" id="atelierPageDupliquer" title="Dupliquer cette page" aria-label="Dupliquer cette page">${svg("dupliquer")}</button><button
            type="button" class="btn" id="atelierPageSupprimer" title="Supprimer cette page">Supprimer</button></div></div>
        <div class="atelierVolet" id="atelierProprietes"></div></div>`;
    // puis les tuiles à insérer et les gestes de chaque partie
    Atelier.remplirPalettes();
    Atelier.brancherBarre();
    Atelier.brancherGestes();
    Atelier.brancherDepot();
    Atelier.brancherRuban();
    Atelier.suivreScene();
  },

  /* les tuiles d'éléments et les petites icônes du volet « Insérer » */
  /** @returns {void} */
  remplirPalettes() {
    dansLEcran("#atelierBoiteZone").innerHTML = html`${Object.entries(Atelier.TYPES)
      .filter(([cle]) => cle !== "icone")
      .map(
        ([cle, typeInfo]) =>
          html`<button type="button" class="atelierTuile" data-type-element="${cle}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
            stroke-linecap="round" stroke-linejoin="round">${html.brut(Atelier.APERCU[cle])}</svg>${typeInfo.nom}</button>`
      )}`;
    dansLEcran("#atelierIconesZone").innerHTML = html`${Object.keys(Atelier.ICO).map(cle => {
      const icoHtml = Atelier.ico(cle, "currentColor");
      return html`<button type="button" data-icone-choisie="${cle}" title="${Atelier.ICONOM[cle]}" aria-label="${Atelier.ICONOM[cle]}">${html.brut(icoHtml)}</button>`;
    })}`;
    Atelier.palette(dansLEcran("#atelierBoiteZone"), "data-type-element", (/** @type {HTMLElement} */ bouton) => [
      /** @type {SorteDElement} */ (bouton.dataset.typeElement),
      {},
    ]);
    Atelier.palette(dansLEcran("#atelierIconesZone"), "data-icone-choisie", (/** @type {HTMLElement} */ bouton) => [
      "icone",
      { i: bouton.dataset.iconeChoisie },
    ]);
  },

  /* la barre du haut, les vignettes et les boutons de pages : format, grille, nom, enregistrer, zoom, pages */
  brancherBarre() {
    // choix d'un fichier image : il est posé à l'endroit mémorisé dans Atelier.ouImage
    /** @type {HTMLInputElement} */ (dansLEcran("#atelierFichier")).onchange = evenement => {
      const fichier = /** @type {HTMLInputElement} */ (evenement.target).files?.[0];
      if (fichier) Atelier.ajouterImage(fichier, Atelier.ouImage);
    };
    // format de la page, grille de fond, banque de fiches et enregistrement
    dansLEcran("#atelierFormats").onclick = evenement => {
      const bouton = /** @type {?HTMLElement} */ (
        /** @type {HTMLElement} */ (evenement.target).closest("[data-format-page]")
      );
      if (bouton && bouton.dataset.formatPage !== Atelier.doc.format)
        Atelier.changerFormat(/** @type {string} */ (bouton.dataset.formatPage));
    };
    dansLEcran("#atelierGrilleBouton").onclick = () => {
      Atelier.doc.grille = !Atelier.doc.grille;
      Atelier.dessiner();
    };
    dansLEcran("#atelierFiches").onclick = () => Atelier.ouvrirFiches(Atelier.fiches().length ? "miennes" : "banque");
    dansLEcran("#atelierEnregistrer").onclick = () => Atelier.enregistrer();
    // le nom de la fiche suit la frappe ; la touche Entrée l'enregistre
    dansLEcran("#atelierNomFiche").oninput = evenement => {
      Atelier.doc.nom = /** @type {HTMLInputElement} */ (evenement.target).value;
      Atelier.majEtat();
      Atelier.garder();
    };
    dansLEcran("#atelierNomFiche").onkeydown = evenement => {
      if (evenement.key === "Enter") {
        /** @type {HTMLElement} */ (evenement.target).blur();
        Atelier.enregistrer();
      }
      evenement.stopPropagation();
    };
    // impression, annuler / rétablir et aide
    dansLEcran("#atelierImprimer").onclick = Atelier.ouvrirImpression;
    dansLEcran("#atelierAnnuler").onclick = () => Atelier.annuler();
    dansLEcran("#atelierRetablir").onclick = () => Atelier.retablir();
    dansLEcran("#atelierAideBouton").onclick = () => Atelier.basculerAide();
    // zoom : pas de 15 %, entre 30 % et 300 %
    dansLEcran("#atelierZoomPlus").onclick = () => {
      Atelier.zoom = Math.min(3, +(dansLEcran("#atelierPageEnCours").dataset.zoom ?? 1) + 0.15);
      Atelier.dessiner();
    };
    dansLEcran("#atelierZoomMoins").onclick = () => {
      Atelier.zoom = Math.max(0.3, +(dansLEcran("#atelierPageEnCours").dataset.zoom ?? 1) - 0.15);
      Atelier.dessiner();
    };
    // les vignettes et les boutons des pages : aller à, ajouter, dupliquer, supprimer (jamais la dernière), déplacer
    dansLEcran("#atelierVignettesZone").onclick = evenement => {
      const bouton = /** @type {?HTMLElement} */ (
        /** @type {HTMLElement} */ (evenement.target).closest("[data-page-numero]")
      );
      if (bouton) Atelier.aller(+(bouton.dataset.pageNumero ?? 0));
    };
    dansLEcran("#atelierPageAjouter").onclick = () => {
      Atelier.doc.pages.splice(Atelier.pageCourante + 1, 0, { elements: [] });
      Atelier.aller(Atelier.pageCourante + 1);
    };
    dansLEcran("#atelierPageDupliquer").onclick = () => {
      // chaque élément copié reçoit un nouvel identifiant, et les éléments attachés suivent la copie de leur consigne
      const copie = structuredClone(Atelier.P()),
        /** @type {Record<string, string>} */
        ids = {};
      for (const element of copie.elements) {
        ids[element.id] = "e" + Atelier.compteur++;
        element.id = ids[element.id];
      }
      for (const element of copie.elements) if (element.attache) element.attache = ids[element.attache];
      Atelier.doc.pages.splice(Atelier.pageCourante + 1, 0, copie);
      Atelier.aller(Atelier.pageCourante + 1);
    };
    dansLEcran("#atelierPageSupprimer").onclick = () => {
      if (Atelier.doc.pages.length < 2) return;
      Atelier.doc.pages.splice(Atelier.pageCourante, 1);
      Atelier.aller(Math.min(Atelier.pageCourante, Atelier.doc.pages.length - 1));
    };
    dansLEcran("#atelierPageAvancer").onclick = () => Atelier.deplacerPage(-1);
    dansLEcran("#atelierPageReculer").onclick = () => Atelier.deplacerPage(1);
  },

  /* la page suit la taille de la scène : redessinée à l'image suivante, et seulement si la scène a vraiment changé
       (redessiner pendant la notification relançait l'observateur : « ResizeObserver loop… » dans le journal) */
  suivreScene() {
    let tScene = "",
      attente = 0;
    new ResizeObserver(() => {
      if (attente) return;
      attente = requestAnimationFrame(() => {
        attente = 0;
        const scene = dansLEcran("#atelierSceneZone"),
          tailleScene = scene.clientWidth + "×" + scene.clientHeight;
        if (tailleScene === tScene) return;
        tScene = tailleScene;
        if (!Atelier.zoom && vue === "atelier") Atelier.dessiner();
      });
    }).observe(dansLEcran("#atelierSceneZone"));
  },

  /** Va à une page de la fiche. */
  aller: (/** @type {number} */ i) => {
    Atelier.validerTexte();
    Atelier.validerLigne();
    Atelier.pageCourante = Math.max(0, Math.min(Atelier.doc.pages.length - 1, i));
    Atelier.elementChoisi = null;
    Atelier.dessiner();
  },

  /** Déplace la page courante d'un cran. */
  deplacerPage: (/** @type {number} */ sens) => {
    const j = Atelier.pageCourante + sens;
    if (j < 0 || j >= Atelier.doc.pages.length) return;
    [Atelier.doc.pages[Atelier.pageCourante], Atelier.doc.pages[j]] = [
      Atelier.doc.pages[j],
      Atelier.doc.pages[Atelier.pageCourante],
    ];
    Atelier.aller(j);
  },

  /** Change le format de la fiche (A4, A5…) et replace les éléments. */
  changerFormat(/** @type {string} */ fmt) {
    const ancienSocle = Atelier.socle(),
      pageGardee = Atelier.pageCourante;
    Atelier.doc.format = fmt;
    const socle = Atelier.socle();
    Atelier.zoom = 0;
    Atelier.doc.pages.forEach((/** @type {import('./atelier.js').PageAtelier} */ page, /** @type {number} */ i) => {
      Atelier.pageCourante = i;
      for (const element of page.elements) {
        element.x = Atelier.cran(socle.x + (element.x - ancienSocle.x), socle.x);
        element.y = Atelier.cran(socle.y + (element.y - ancienSocle.y), socle.y);
        if (element.x + element.w > socle.x + socle.W + 4) element.w = Math.max(8, socle.x + socle.W - element.x);
        Atelier.ajuster(element);
      }
    });
    Atelier.pageCourante = pageGardee;
    Atelier.dessiner();
  },

  /** Dessine la page courante. */
  dessinerPage() {
    const pageVue = dansLEcran("#atelierPageEnCours");
    if (Atelier.edition) {
      const x = Atelier.positionDEdition();
      if (x) Object.assign(Atelier.edition, x);
    }
    Atelier.suivre();
    pageVue.innerHTML = html`${html.brut(Atelier.pageHtml(Atelier.P(), true))}`;
    const attache = Atelier.element(Atelier.elementChoisi)?.attache;
    if (attache) $(`.atelierElement[data-id="${attache}"]`, pageVue)?.classList.add("aimant");
    /* un texte en cours d'écriture le reste (réglé depuis le ruban ou les réglages) : rien de ce qui est écrit ne se perd */
    if (Atelier.edition) {
      const e = /** @type {ElementDeTexte | undefined} */ (Atelier.element(Atelier.edition.id));
      if (e && Atelier.elementChoisi === e.id) Atelier.ecrire(e, Atelier.edition.debut, Atelier.edition.fin);
      else Atelier.edition = null;
    }
  },

  /** Dessine tout l'écran de l'Atelier. @returns {void} */
  dessiner() {
    if (!Atelier.monte) return;
    // zoom automatique : la page tient dans la scène (marge de 40 px) tant que l'utilisateur n'a pas choisi son zoom
    const format = Atelier.F(),
      pageVue = dansLEcran("#atelierPageEnCours"),
      scene = dansLEcran("#atelierSceneZone"),
      socle = Atelier.socle();
    const auto = Math.min(
        (scene.clientWidth - 40) / (format.w * Atelier.PX),
        (scene.clientHeight - 40) / (format.h * Atelier.PX)
      ),
      k = Atelier.zoom || Math.max(0.3, auto || 0.3);
    // la page garde sa taille réelle en mm, mise à l'échelle par le zoom ; la cale prend la taille vue à l'écran
    pageVue.style.width = format.w + "mm";
    pageVue.style.height = format.h + "mm";
    pageVue.style.transform = `scale(${k})`;
    pageVue.dataset.zoom = String(k);
    pageVue.classList.toggle("grille", !!Atelier.doc.grille);
    // les carreaux de la grille sont centrés dans la page (le socle) : le fond est décalé pour coïncider
    pageVue.style.backgroundPosition = `${socle.x - 4}mm ${socle.y - 4}mm`;
    dansLEcran("#atelierCaleZone").style.width = format.w * Atelier.PX * k + "px";
    dansLEcran("#atelierCaleZone").style.height = format.h * Atelier.PX * k + "px";
    dansLEcran("#atelierZoomValeur").textContent = Math.round(k * 100) + " %";
    // d'abord la page, puis les boutons de format et de grille, puis les vignettes des pages
    Atelier.dessinerPage();
    dansLEcran("#atelierFormats").innerHTML = html`${Object.entries(Atelier.FORMATS).map(
      ([cle, format]) =>
        html`<button type="button" class="btn${cle === Atelier.doc.format ? " on" : ""}" data-format-page="${cle}">${format.nom}</button>`
    )}`;
    dansLEcran("#atelierGrilleBouton").classList.toggle("on", !!Atelier.doc.grille);
    dansLEcran("#atelierGrilleBouton").setAttribute("aria-pressed", String(!!Atelier.doc.grille));
    dansLEcran("#atelierVignettesZone").innerHTML = html`${Atelier.doc.pages.map(
      (/** @type {import('./atelier.js').PageAtelier} */ page, /** @type {number} */ i) => {
        const miniHtml = Atelier.mini(page, Atelier.doc.format, 46);
        return html`<button type="button" class="atelierVignette${i === Atelier.pageCourante ? " on" : ""}" data-page-numero="${i}" title="Page ${i + 1}">${miniHtml}${i + 1}</button>`;
      }
    )}`;
    /** @type {HTMLButtonElement} */ (dansLEcran("#atelierPageAvancer")).disabled = Atelier.pageCourante === 0;
    /** @type {HTMLButtonElement} */ (dansLEcran("#atelierPageReculer")).disabled =
      Atelier.pageCourante === Atelier.doc.pages.length - 1;
    /** @type {HTMLButtonElement} */ (dansLEcran("#atelierPageSupprimer")).disabled = Atelier.doc.pages.length < 2;
    // la case active d'un tableau est oubliée quand l'élément choisi a changé ou a disparu
    if (Atelier.caseAct && (Atelier.caseAct.id !== Atelier.elementChoisi || !Atelier.element(Atelier.elementChoisi)))
      Atelier.caseAct = null;
    // enfin les réglages, le ruban, l'état des boutons et la garde du brouillon
    Atelier.dessinerProps();
    Atelier.majRuban();
    Atelier.majEtat();
    Atelier.garder();
  },
};
Atelier.declarerPartie(PARTIE_ECRAN_DE_L_ATELIER);
/** Les membres de l'écran (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_ECRAN_DE_L_ATELIER} MembresDeLEcran */
