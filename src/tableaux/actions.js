/* Tableaux, actions et dock : la barre d'actions propre à chaque tableau (en haut, après les options) et le dock en
   verre du bas (pointeur géant, cache coulissant, dessin repliable, outils propres au tableau, lèvre, épingle), le zoom
   des tableaux, le nombre caché et les cartes flash de la Numération, les aides de l'ancien tableau d'opérations.
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages du tableau (prefs.tableau, par Tableau.regler) et l'épingle du dock (section
     « dockEpingle » des préférences).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : ce fichier faisait 1 787 lignes de code ; les éléments posés du tableau blanc
     (blanc-elements.js), ses bulles d'écriture (blanc-bulles.js) et ses flèches (blanc-fleches.js), le modèle d'écriture
     du tableau avec lignages (lignes-modele.js) en sont sortis, sans rien changer ; outils() (273 lignes) est coupé en
     une fonction par partie du dock. */
import { Mouv } from "../coeur/animations.js";
import { Crochets } from "../coeur/crochets.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { ICONES, svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { $, el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { BanqueImages } from "./banque-images.js";
import { styleBoites } from "./dizaines.js";
import { EncreTab } from "./encre-tableaux.js";
import { Geometrie } from "./geometrie.js";
import { HistoTab } from "./historique.js";
import { Manip } from "./manipulation.js";
import { OutilsLignes } from "./outils-lignes.js";
import { reglagesNumeration, Tableau, ZOOMS_TAB } from "./tableaux.js";

/* la tuile d'un outil du dock : du HTML fabriqué ici, posé tel quel */
const tuileOutilHtml = dessin => tuileOutil(dessin);

/* une action de la barre, en mots ; inactif : le bouton reste à sa place, grisé (il n'y a rien sur quoi agir) */
const fabriqueAction = (id, contenuHtml, title, actif, inactif) => ({ id, contenuHtml, title, on: actif, inactif });
/* une action du lexique (charte § 14.2, article 3) : un bouton-icône, son nom dans l'infobulle et pour les lecteurs d'écran */
const fabriqueIcone = (id, icone, nom, title, actif) => ({ id, icone, nom, title, on: actif });

/* le bouton d'une action, en haut : un bouton-icône (avec son état enfoncé s'il en a un) ou un bouton en mots */
function boutonDActionHtml(action) {
  if (!action.icone)
    return html`<button class="btn ac${action.on ? " on" : ""}" id="${action.id}" title="${action.title}"${action.inactif ? html` disabled` : ""}>${html.brut(action.contenuHtml)}</button>`;
  const enfonce = action.on !== undefined ? html` aria-pressed="${!!action.on}"` : "";
  return html`<button type="button" class="btnIc ac${action.on ? " on" : ""}" id="${action.id}" title="${action.title}" aria-label="${action.nom}"${enfonce}>${html.brut(svg(action.icone))}</button>`;
}

/* les bornes du nombre mystère selon le rang choisi : dizaines, centaines ou milliers */
function bornesDuMystere(rang) {
  if (rang === "d") return [11, 99];
  if (rang === "c") return [101, 999];
  return [1001, 9999];
}

/** Le dock et la barre d'actions des tableaux (membres de Tableau). */
Tableau.declarerPartie({
  dessin: false,
  pointeur: false,
  rideau: null,
  elementChoisi: null,
  colPas: 0,
  blancSel: new Set(),
  outilBlanc: null,
  /* zoom d'un tableau, dans son dock : − pourcentage + ; un clic sur le pourcentage revient à 100 %.
     id : préfixe des boutons (mnp : Numération, geo : Géométrie) ; t : {nom, moins, plus} pour les infobulles */
  zoomHtml(id, zoom, titre) {
    const i = ZOOMS_TAB.indexOf(zoom),
      pourcentage = Math.round(zoom * 100) + " %";
    const boutonZoom = (k, icone, titre, off) =>
      html`<button class="dockBouton" id="${id}${k}" type="button" title="${titre}" aria-label="${titre}"${off ? html` disabled` : ""}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round">${html.brut(ICONES[icone])}</svg></button>`;
    return html`<span class="dkSep"></span><span class="dkZoom" role="group" aria-label="${titre.nom}"><span class="dockZoomBoutons">${boutonZoom("Zm", "zoomMoins", titre.moins, i <= 0)}
      <button class="dockZoomRevenir" id="${id}Zv" type="button" title="Revenir à 100 %" aria-label="${titre.nom} : ${pourcentage} (revenir à 100 \
%)">${pourcentage}</button>${boutonZoom("Zp", "zoomPlus", titre.plus, i >= ZOOMS_TAB.length - 1)}</span><span class="dockLibelle">Zoom</span></span>`;
  },
  /** Branche les boutons de zoom (moins, plus, rétablir). */
  brancherZoom(conteneur, id, action) {
    [
      ["Zm", -1],
      ["Zv", 0],
      ["Zp", 1],
    ].forEach(([cle, sens]) => $(`#${id}${cle}`, conteneur)?.addEventListener("click", () => action(sens)));
  },
  /* les actions du tableau avec lignages : image ou PDF, puis celles du modèle écrit (gris, lettre par lettre, effacer) */
  actionsLignes(etat) {
    const modele = etat.lignes.modele || {},
      texte = this.texteModele(modele);
    /* surligner, tracer à la règle, remplir une ligne, gommer : outils du dock (tableaux/outils-lignes.js) ; ↶ ↷ et la corbeille en haut (tableaux/historique.js) */
    const image = [
      fabriqueIcone(
        "acImg",
        "importer",
        "Image ou PDF",
        "Image ou PDF : ajouter une image, ou une page de PDF, sur les lignes"
      ),
    ];
    /* les actions du modèle restent dans la barre, grisées tant que rien n'est écrit : la barre garde sa hauteur,
       donc la feuille et ses lignes ne bougent pas quand on écrit ou qu'on vide le tableau */
    const rienEcrit = !texte && !Object.values(modele.marge || {}).some(Boolean);
    return [
      ...image,
      fabriqueAction("acGris", "Lettres à repasser", "Le modèle en gris clair, à repasser", modele.gris, rienEcrit),
      fabriqueAction(
        "acPas",
        modele.pas != null
          ? `${svg("suivant")}Lettre suivante (${modele.pas}/${[...texte].length})`
          : "Lettre par lettre",
        "Faire apparaître le modèle lettre après lettre",
        modele.pas != null,
        rienEcrit
      ),
      fabriqueAction("acModX", "Effacer le modèle", "Effacer tout ce qui est écrit sur les lignes", false, rienEcrit),
    ];
  },
  /** Les actions affichées dans la barre selon l'écran choisi. */
  actions(etat) {
    const definition = this.TYPES[etat.type];
    if (definition?.actions) return definition.actions(etat);
    if (etat.type === "blanc")
      return [
        fabriqueAction("acTxt", `${svg("abc")}Texte`, "Écrire un texte au clavier (police scolaire)"),
        fabriqueAction(
          "acEti",
          `${svg("etiquette")}Étiquettes`,
          "Créer des étiquettes à déplacer (mots, syllabes, nombres)"
        ),
        fabriqueIcone(
          "acImg",
          "importer",
          "Image ou PDF",
          "Image ou PDF : ajouter une image, ou une page de PDF, sur le tableau"
        ),
      ];
    if (etat.type === "lignes") return this.actionsLignes(etat);
    /* Numération : ses outils de manipulation sont dans son dock (outilsDock) */
    if (etat.type === "maths")
      return [
        fabriqueIcone(
          "acCache",
          etat.maths.cacheNombre ? "oeil" : "cache",
          etat.maths.cacheNombre ? "Montrer" : "Masquer",
          etat.maths.cacheNombre
            ? "Montrer le nombre"
            : "Masquer le nombre (tableau, bande, chiffres) pour que les élèves cherchent d'abord",
          etat.maths.cacheNombre
        ),
        fabriqueIcone("acMyst", "mystere", "Mystère", "Mystère : un nombre au hasard, caché, à trouver"),
      ];
    if (etat.type === "ops")
      return [
        fabriqueAction("acGen", `${svg("de")}Nouvelle opération`, "Remplir les opérations avec des nombres au hasard"),
        fabriqueAction(
          "acCol",
          this.colPas ? `${svg("suivant")}Colonne suivante` : `${svg("suivant")}Colonne par colonne`,
          "Corriger en avançant colonne par colonne (unités, dizaines…) avec les retenues"
        ),
        fabriqueAction(
          "acCorr",
          `${svg("coche")}Corriger`,
          "Vérifier le résultat écrit ; s'il est vide, montrer la réponse"
        ),
        fabriqueAction("acVide", "Vider", "Vider toutes les cases"),
      ];
    return [];
  },
  /* les outils propres au dock d'un tableau, à la place de Pointeur, Cache, Dessiner : la Numération, le Tableau avec lignages ;
     ce sont des outils, pas des réglages (les réglages et les actions restent en haut) */
  outilsDock(etat) {
    const icones = DOCK_ICONES;
    if (etat.type === "maths") {
      const mode = Manip.mode;
      /* sélectionner et déplacer se font sans outil : clic sur un élément, clic maintenu dans le vide (zone), Suppr */
      return {
        seuls: true,
        liste: [
          {
            id: "acPaquet",
            nom: "Faire un paquet",
            dessin: icones.paquet,
            on: mode === "paquet",
            title:
              "Entourer 10 éléments identiques (forme libre, rectangle ou ovale) pour les échanger contre 1 du rang supérieur" +
              " (10 unités → 1 dizaine) ; avec 10 éléments déjà sélectionnés, le paquet se fait tout de suite",
          },
          {
            id: "acCasser",
            nom: "Casser",
            dessin: icones.casser,
            on: mode === "casser",
            title:
              "Casser un paquet : cliquer sur une dizaine (centaine…) pour la changer en 10 éléments du rang inférieur ; les dizaines déjà sélectionnées sont cassées tout de suite",
          },
          /* colorier des éléments (pas la monnaie, qui garde ses vraies couleurs) : un paquet garde ensuite leurs couleurs */
          ...(styleBoites().repr === "monnaie"
            ? []
            : [
                {
                  id: "acColorier",
                  nom: "Colorier",
                  dessin: icones.colorier,
                  on: mode === "colorier",
                  title:
                    "Colorier des éléments : choisir la couleur au-dessus de l'outil, puis cliquer sur les éléments ou tracer une zone autour ; un paquet garde les couleurs de ses éléments",
                },
              ]),
        ],
        apres: Manip.zoomDockHtml(),
        brancher: conteneur => Manip.brancherDock(conteneur),
      };
    }
    /* Tableau avec lignages : seulement ses outils (Surligneur, Règle, Remplir, Gomme), ↶ et la corbeille (tableaux/outils-lignes.js) */
    if (etat.type === "lignes") return OutilsLignes.dock();
    if (etat.type === "geometrie") return Geometrie.dock();
    /* Tableau blanc : sélectionner et déplacer se font sans outil (clic, clic maintenu dans le vide, Suppr) */
    if (etat.type === "blanc")
      return {
        seuls: true,
        liste: [
          {
            id: "acBulle",
            nom: "Bulle d’écriture",
            dessin: icones.bulle,
            title: "Ouvrir une bulle lignée sur le tableau, puis cliquer sur une ligne pour écrire (un clic par bulle)",
          },
          {
            id: "acBanque",
            nom: "Banque d’images",
            dessin: icones.banque,
            title: "Choisir une image dans la banque hors ligne",
          },
          {
            id: "acFleche",
            nom: "Flèches",
            dessin: icones.fleche,
            on: this.outilBlanc === "fleche",
            title:
              "Tracer une flèche en faisant glisser la souris, comme dans un traitement de texte ; forme, couleur et épaisseur dans la palette",
          },
        ],
        brancher: conteneur => this.brancherFleches(conteneur),
      };
    return null;
  },
  /** Pose ou met à jour le dock d'outils du tableau. */
  outils() {
    this.masquerApercuGomme();
    const dock = $("#tbOutils"),
      etat = this.prefs(),
      options = $("#tbOpts");
    if (!dock) return;
    if (etat.type !== "blanc") this.outilBlanc = null; // l'outil Flèches se pose en quittant le tableau blanc
    const focus = this.dockFocusAvant(dock);
    const teintes = ["#1d2733", "#d23b3b", "#2f6fd6", "#2a8f51", "#e0761e"];
    const acts = this.actions(etat),
      outils = this.outilsDock(etat),
      propres = outils?.seuls ? outils.liste : null,
      enPlus = outils && !outils.seuls ? outils.liste : [];
    const tbi = ModeTBI.actif(),
      encre = this.dockEteindre(propres, tbi);
    this.dockActionsHaut(options, acts);
    /* (↶ ↷ et la corbeille rouge : au bout de la ligne d'options, à gauche de l'enregistrement, voir tableaux/pages-enregistrees.js) */
    HistoTab.maj();
    const largeurAvant = dock.offsetWidth,
      avant = dock.classList.contains("dessin");
    dock.innerHTML = this.dockHtml(outils, propres, enPlus, encre, tbi, teintes);
    dock.classList.remove("hidden");
    dock.classList.toggle("dessin", this.dessin);
    this.dockAnimer(dock, largeurAvant, avant);
    $("#tbEpingle", dock).onclick = () => {
      Prefs.ecrire({ dockEpingle: !Prefs.lire().dockEpingle });
      this.outils();
      $("#tbEpingle", dock)?.focus({ preventScroll: true });
    };
    this.dockLevre(dock);
    if (!this._dockResize) {
      this._dockResize = true;
      addEventListener("resize", () => this.placerDock());
    }
    this.dockEtat(dock, etat);
    this.dockBrancherDessin(dock);
    this.dockBrancherActions(acts, propres, enPlus);
    outils?.brancher?.(dock);
    EncreTab.brancherDock(dock);
    if (focus) this.dockRendreFocus(dock, focus);
  },
  /* le bouton du dock qui a le focus du clavier, pour le lui rendre une fois le dock refait */
  dockFocusAvant(dock) {
    const actif = /** @type {HTMLElement | null} */ (document.activeElement);
    if (dock.contains(actif) && actif.matches(":focus-visible")) return { id: actif.id, donnees: { ...actif.dataset } };
    return null;
  },
  /* rend le focus au même bouton (par son id, ou par ses données quand il n'en a pas) */
  dockRendreFocus(dock, focus) {
    const cible = focus.id
      ? dock.querySelector("#" + CSS.escape(focus.id))
      : [...dock.querySelectorAll("button")].find(bouton =>
          Object.entries(focus.donnees).every(([cle, valeur]) => bouton.dataset[cle] === valeur)
        );
    cible?.focus({ preventScroll: true });
  },
  /* éteint les outils qui n'ont pas leur place dans ce dock ; rend les boutons d'encre du mode TBI */
  dockEteindre(propres, tbi) {
    /* un tableau qui n'a que ses propres outils de dock n'a ni pointeur, ni cache, ni dessin : on les éteint en y arrivant */
    if (propres && (this.dessin || this.pointeur || this.rideau)) {
      this.dessin = false;
      this.outil = "main";
      this.pointeur = false;
      this.rideau = null;
      this.majPointeur();
      this.majRideau();
      this.majCurseur();
    }
    /* mode TBI/ENI : « Écrire » et « Effacer » (tableaux/encre-tableaux.js) en tête du dock remplacent « Dessiner » */
    const encre = EncreTab.dockHtml();
    if (tbi && this.dessin) {
      this.dessin = false;
      this.outil = "main";
      this.majCurseur();
    }
    return encre;
  },
  /* le dock s'élargit ou se resserre en douceur quand la palette s'ouvre ou se ferme */
  dockAnimer(conteneur, largeurAvant, avant) {
    if (
      avant !== this.dessin &&
      largeurAvant &&
      conteneur.classList.contains("ouvert") &&
      typeof Mouv !== "undefined" &&
      !Mouv.reduit()
    ) {
      const largeurApres = conteneur.offsetWidth;
      conteneur.classList.add("dkAnim");
      conteneur.animate([{ width: largeurAvant + "px" }, { width: largeurApres + "px" }], {
        duration: 360,
        easing: Mouv.ressort,
      }).onfinish = () => conteneur.classList.remove("dkAnim");
      if (this.dessin)
        conteneur.querySelectorAll(".dkPal > *").forEach((element, indice) =>
          element.animate(
            [
              { opacity: 0, scale: ".5" },
              { opacity: 1, scale: "1" },
            ],
            { duration: 300, delay: 40 + indice * 18, easing: Mouv.ressort, fill: "backwards" }
          )
        );
    }
  },
  /* la lèvre signale un outil pris ; le dock épinglé reste sorti */
  dockEtat(dock, etat) {
    $("#tbLevre")?.classList.toggle(
      "actif",
      !!(
        this.pointeur ||
        this.rideau ||
        this.dessin ||
        EncreTab.outil ||
        (etat.type === "maths" && Manip.mode) ||
        (etat.type === "lignes" && OutilsLignes.mode)
      )
    );
    const epingle = !!Prefs.lire().dockEpingle;
    document.body.classList.toggle("dockEpingle", epingle);
    if (epingle) this.afficherDock(true);
    else this.afficherDock(dock.classList.contains("ouvert") || !!EncreTab.outil);
    const boutonEpingle = $("#tbEpingle", dock);
    boutonEpingle.title = epingle
      ? "Revenir au masquage automatique des outils"
      : "Garder les outils visibles en bas du tableau";
    boutonEpingle.setAttribute("aria-label", boutonEpingle.title);
    this.placerDock();
  },
  /* les actions du tableau : en haut, à la suite des options */
  dockActionsHaut(options, acts) {
    options?.querySelector(".tbActs")?.remove();
    if (acts.length && options) {
      options.append(el("span", { class: "tbActs" }, html`${acts.map(boutonDActionHtml)}`));
    }
  },
  /* le dock en verre, en bas du tableau (façon Dock d'Apple) : pointeur, cache, dessin, et les outils propres au tableau ;
     la palette de dessin s'ouvre dans le dock, au-dessus. La Numération n'a que ses trois outils de manipulation. */
  dockHtml(outils, propres, enPlus, encre, tbi, teintes) {
    const tuile = (id, nom, dessin, actif, title) =>
      html`<button class="dockOutil${actif ? " on" : ""}" id="${id}" title="${title}" aria-pressed="${!!actif}">${html.brut(tuileOutilHtml(dessin))}<span class="dockLibelle">${nom}</span></button>`;
    const icone = (iconeHtml, label, attrs, actif) =>
      html`<button class="dockBouton${actif ? " on" : ""}" ${attrs} title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${html.brut(iconeHtml)}</svg></button>`;
    const icones = DOCK_ICONES;
    const boutonEpingle = html`<button class="dkEpingle" id="tbEpingle" type="button" aria-pressed="${!!Prefs.lire().dockEpingle}" title="Garder les outils visibles en bas du tableau"
      aria-label="Garder les outils visibles en bas du tableau">${html.brut(svg("epingle"))}</button>`;
    /* deux rangées quand on dessine : la palette au-dessus, les outils et les actions dessous (le dock garde la largeur de la plus longue) */
    if (propres)
      return html`<span class="dkRang">${encre}<span class="dockGroupeOutils"
        id="tbActG">${propres.map(propre => tuile(propre.id, propre.nom, propre.dessin, propre.on, propre.title))}</span>${outils.apres || ""}${boutonEpingle}</span>`;
    /* la palette de dessin : main, stylo, gomme, puis les couleurs et les épaisseurs */
    const outilsDuStylo = [
      icone(
        icones.main,
        "Main : écrire dans les cases, déplacer les étiquettes",
        html`data-o="main"`,
        this.outil === "main"
      ),
      icone(icones.stylo, "Stylo", html`data-o="stylo"`, this.outil === "stylo"),
      icone(icones.gomme, "Gomme", html`data-o="gomme"`, this.outil === "gomme"),
    ];
    const echantillons = teintes.map(
      teinte =>
        html`<button class="echantillonCouleur${this.couleur === teinte ? " on" : ""}" data-couleur-choix="${teinte}" style="--sw:${teinte}" title="Couleur" aria-label="Couleur"></button>`
    );
    /* les outils de tous les tableaux : pointeur, cache et (hors mode TBI) dessin */
    const tuilesCommunes = [
      tuile(
        "tbPtr",
        "Pointeur",
        icones.pointeur,
        this.pointeur,
        "Pointeur géant : un gros rond suit la souris pour montrer un endroit à la classe"
      ),
      tuile(
        "tbRid",
        "Cache",
        icones.cache,
        this.rideau,
        "Cache coulissant : masque le bas du tableau, à faire glisser pour découvrir"
      ),
      tbi ? "" : tuile("tbDes", "Dessiner", icones.dessin, this.dessin, "Stylo, gomme, couleurs"),
    ];
    const palette = this.dessin
      ? html`<span class="dkPal">
        ${outilsDuStylo}<span class="dockPointe"></span>
        ${echantillons}<span class="dockPointe"></span>
        ${[3, 6, 12].map(
          epaisseur =>
            html`<button class="dockBouton ep${this.epaisseur === epaisseur ? " on" : ""}" data-epaisseur-trait="${epaisseur}" title="Épaisseur" aria-label="Épaisseur"><i
              style="width:${epaisseur + 3}px;height:${epaisseur + 3}px"></i></button>`
        )}</span>`
      : "";
    const outilsEnPlus = enPlus.length
      ? html`<span class="dkSep"></span><span class="dockGroupeOutils" role="group" aria-label="Outils du \
tableau">${enPlus.map(enPlu => tuile(enPlu.id, enPlu.nom, enPlu.dessin, enPlu.on, enPlu.title))}</span>`
      : "";
    return html`${palette}
      <span class="dkRang">${encre}<span class="dockGroupeOutils" id="tbActG">${tuilesCommunes}</span>
      ${outilsEnPlus}
      ${boutonEpingle}</span>`;
  },
  /* le dock est caché tout en bas de l'écran : seule dépasse une petite lèvre de verre.
     Quand la souris arrive sur la lèvre, le dock en jaillit ; il y rentre peu après le départ de la souris.
     Au doigt (pas de survol), un appui sur la lèvre le fait sortir. Pendant qu'on écrit (mode TBI), il reste sorti. */
  dockLevre(dock) {
    const levre = $("#tbLevre");
    if (levre && !dock._dock) {
      dock._dock = true;
      let compteur = 0;
      /** Ouvre le dock. */
      const ouvrir = () => {
        clearTimeout(compteur);
        this.placerDock();
        this.afficherDock(true);
      };
      /** Referme le dock. */
      const fermer = () => {
        clearTimeout(compteur);
        compteur = setTimeout(() => {
          if (
            !Prefs.lire().dockEpingle &&
            !EncreTab.outil &&
            !dock.matches(":hover") &&
            !dock.querySelector(":focus-visible") &&
            !levre.matches(":hover,:focus-visible")
          )
            this.afficherDock(false);
        }, 450);
      };
      [dock, levre].forEach(bord => {
        bord.addEventListener("pointerenter", ouvrir);
        bord.addEventListener("pointerleave", fermer);
      });
      dock.addEventListener("focusin", ouvrir);
      dock.addEventListener("focusout", fermer);
      levre.addEventListener("focus", ouvrir);
      levre.addEventListener("blur", fermer);
      levre.addEventListener("click", ouvrir);
    }
  },
  /* la palette de dessin (main, stylo, gomme, couleurs, épaisseurs) et les trois outils communs */
  dockBrancherDessin(conteneur) {
    conteneur.querySelectorAll("[data-o]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.outil = bouton.dataset.o;
          this.outils();
          this.majCurseur();
        })
    );
    conteneur.querySelectorAll("[data-couleur-choix]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.couleur = bouton.dataset.couleurChoix;
          if (this.outil !== "stylo") this.outil = "stylo";
          this.outils();
          this.majCurseur();
        })
    );
    conteneur.querySelectorAll("[data-epaisseur-trait]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.epaisseur = +bouton.dataset.epaisseurTrait;
          if (this.outil === "main") this.outil = "stylo";
          this.outils();
          this.majCurseur();
        })
    );
    /** Montre ou cache les outils de dessin. */
    const basculeDessin = () => {
      this.dessin = !this.dessin;
      if (this.dessin && this.outil === "main") this.outil = "stylo";
      if (!this.dessin) this.outil = "main";
      this.outils();
      this.majCurseur();
    };
    $("#tbDes", conteneur)?.addEventListener("click", basculeDessin);
    $("#tbPtr", conteneur)?.addEventListener("click", () => {
      this.pointeur = !this.pointeur;
      this.majPointeur();
      this.outils();
    });
    $("#tbRid", conteneur)?.addEventListener("click", () => {
      this.rideau = this.rideau ? null : { y: 0.5 };
      this.majRideau();
      this.outils();
    });
  },
  /* chaque bouton d'action (en haut) et chaque outil propre au tableau (dans le dock) reçoit son geste */
  dockBrancherActions(acts, propres, enPlus) {
    const gestes = {
      acTxt: () => this.ajouterTexte("script"),
      acBulle: () => this.ajouterBulle(),
      acFleche: () => this.choisirFleche(),
      acBanque: () => BanqueImages.ouvrir(),
      acEti: () => this.ajouterEtiquettes(),
      acImg: () => this.ajouterImage(),
      acMod: () => this.modele(),
      acGris: () => this.regModele(modele => (modele.gris = !modele.gris)),
      /** Action « pas » : fait avancer le modèle d'une lettre à la fois (puis revient au modèle entier). */
      acPas: () =>
        this.regModele(modele => {
          const n = [...this.texteModele(modele)].length;
          modele.pas = modele.pas == null ? 0 : modele.pas + 1;
          if (modele.pas > n) modele.pas = null;
        }),
      /** Action « effacer le modèle » : vide le modèle, la marge et le pas. */
      acModX: () =>
        this.regModele(modele => {
          modele.lignes = {};
          modele.marge = {};
          modele.pas = null;
        }),
      lgSurl: () => OutilsLignes.choisir("surl"),
      lgRegle: () => OutilsLignes.choisir("regle"),
      lgRemp: () => OutilsLignes.choisir("remplir"),
      lgGomme: () => OutilsLignes.choisir("gomme"),
      /** Action « cacher le nombre » : montre ou cache le nombre de la bande. */
      acCache: () => {
        this.regler(x => (x.maths.cacheNombre = !x.maths.cacheNombre));
        this.majCache();
        this.outils();
      },
      acFlash: () => this.flash(),
      acMyst: () => this.mystere(),
      acPaquet: () => Manip.choisir("paquet"),
      acCasser: () => Manip.choisir("casser"),
      acColorier: () => Manip.choisir("colorier"),
      acGen: () => this.opsGenerer(),
      acCol: () => this.opsColonne(),
      acCorr: () => this.opsCorriger(),
      /** Action « vider » : efface toutes les cases des opérations posées. */
      acVide: () => {
        document.querySelectorAll("#tbFond .operationPoseeTableau input.celluleNombre").forEach(i => {
          i.value = "";
          i.classList.remove("ok", "faux", "colOn", "montre");
        });
        this.colPas = 0;
        this.outils();
      },
    };
    acts.forEach(action => {
      const bouton = document.getElementById(action.id);
      if (bouton) bouton.onclick = action.faire || gestes[action.id];
    });
    [...(propres || []), ...enPlus].forEach(element => {
      const bouton = document.getElementById(element.id);
      if (bouton) bouton.onclick = element.faire || gestes[element.id];
    });
  },
  /* le dock et sa lèvre sont centrés sous le tableau, tout en bas de l'écran */
  afficherDock(ouvert) {
    const dock = $("#tbOutils"),
      levre = $("#tbLevre");
    if (!dock) return;
    dock.classList.toggle("ouvert", ouvert);
    dock.inert = !ouvert;
    levre?.classList.toggle("ouvert", ouvert);
    levre?.setAttribute("aria-expanded", String(ouvert));
  },
  /** Place le dock selon la position de l'écran du tableau. */
  placerDock() {
    const vueTab = $("#vueDesTableaux");
    if (!vueTab || vueTab.classList.contains("hidden")) return;
    const rect = vueTab.getBoundingClientRect(),
      x = rect.left + rect.width / 2 + "px";
    ["#tbOutils", "#tbLevre"].forEach(selecteur => $(selecteur)?.style.setProperty("--cx", x));
  },
  /* ---------- pointeur géant ---------- */
  majPointeur() {
    const zone = /** @type {(ElementDePage & { _ptr?: boolean }) | null} */ ($("#tbZone"));
    if (!zone) return;
    let pointeur = $(".tbPtr", zone);
    zone.classList.toggle("ptrOn", this.pointeur);
    if (!this.pointeur) {
      pointeur?.remove();
      return;
    }
    if (!pointeur) {
      pointeur = el("div", { class: "tbPtr" });
      zone.append(pointeur);
    }
    if (!zone._ptr) {
      zone._ptr = true;
      zone.addEventListener("pointermove", evenement => {
        const pointeur = $(".tbPtr", zone);
        if (!pointeur) return;
        const rect = zone.getBoundingClientRect();
        pointeur.style.left = evenement.clientX - rect.left + "px";
        pointeur.style.top = evenement.clientY - rect.top + "px";
      });
    }
  },
  /* ---------- cache coulissant ---------- */
  majRideau() {
    const zone = $("#tbZone");
    if (!zone) return;
    let rideau = $(".tbRideau", zone);
    if (!this.rideau) {
      rideau?.remove();
      return;
    }
    if (!rideau) {
      rideau = el(
        "div",
        { class: "tbRideau" },
        `<div class="tbRidP" title="Faire glisser pour découvrir ou cacher">⇕ glisser</div>`
      );
      zone.append(rideau);
      const poignee = $(".tbRidP", rideau);
      let actif = false;
      poignee.addEventListener("pointerdown", evenement => {
        actif = true;
        poignee.setPointerCapture(evenement.pointerId);
      });
      poignee.addEventListener("pointermove", evenement => {
        if (!actif) return;
        const rectZone = zone.getBoundingClientRect();
        this.rideau.y = Math.min(0.98, Math.max(0.02, (evenement.clientY - rectZone.top) / rectZone.height));
        rideau.style.top = this.rideau.y * 100 + "%";
      });
      poignee.addEventListener("pointerup", () => (actif = false));
    }
    rideau.style.top = this.rideau.y * 100 + "%";
  },
  /* ---------- numération ---------- */
  majCache() {
    $("#vueDesTableaux")?.classList.toggle(
      "nbCache",
      !!this.prefs().maths.cacheNombre && this.prefs().type === "maths"
    );
  },
  /** Montre le nombre un instant, puis le cache. */
  flash() {
    const zone = $("#tbFond .tableauNumerationZone");
    if (!zone) return;
    if (this.flashCache) {
      this.flashCache = false;
      zone.classList.remove("flashCache");
      return this.outils();
    }
    clearTimeout(this._flash);
    zone.classList.remove("flashCache");
    this.regler(x => (x.maths.cacheNombre = true));
    this.majCache();
    this._flash = setTimeout(() => {
      this.flashCache = true;
      $("#tbFond .tableauNumerationZone")?.classList.add("flashCache");
      this.outils();
    }, 2000);
  },
  /** Choisit un nombre au hasard selon le niveau et le cache. */
  mystere() {
    const rang = reglagesNumeration().rang,
      [petit, grand] = bornesDuMystere(rang); // selon le niveau choisi
    this.regler(x => (x.maths.cacheNombre = true));
    this.poserNombre(petit + Math.floor(Math.random() * (grand - petit + 1)));
    this.majCache();
    this.outils();
    toast("Nombre mystère : comptez, puis « Montrer ».");
  },
  /* ---------- opérations ---------- */
  lignesOp(operation) {
    const rows = [...operation.querySelectorAll(".operationPoseeRangee")].filter(
      ligne => !ligne.classList.contains("operationPoseeRangeeEntete")
    );
    return { ret: rows[0], premier: rows[1], second: rows[2], res: rows.at(-1) };
  },
  lireNb(row) {
    const texte = [...row.querySelectorAll("input.celluleNombre")].map(i => i.value.trim()).join("");
    return /^\d+$/.test(texte) ? +texte : null;
  },
  /** Écrit un nombre dans les cases d'une ligne d'opération. */
  ecrireNb(row, n) {
    const cases = [...row.querySelectorAll("input.celluleNombre")],
      texte = n == null ? "" : String(n);
    cases.forEach((caseSaisie, i) => {
      const j = i - (cases.length - texte.length);
      caseSaisie.value = j >= 0 ? texte[j] : "";
    });
  },
  /* le résultat de l'opération de l'ancien tableau : addition, soustraction ou multiplication */
  calcul(premier, second, signe) {
    if (signe === "+") return premier + second;
    if (signe === "−") return premier - second;
    return premier * second;
  },
  /** Génère de nouvelles opérations au hasard. */
  opsGenerer() {
    const etat = this.prefs(),
      k = etat.ops.colonnes,
      signe = etat.ops.signe,
      max = 10 ** k - 1,
      tirer = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
    document.querySelectorAll("#tbFond .operationPoseeTableau").forEach(operation => {
      let premier, second;
      if (signe === "+") {
        const plancher = k >= 3 ? 10 ** (k - 2) : 1;
        premier = tirer(plancher, Math.floor(max * 0.6));
        second = tirer(plancher, Math.max(plancher, max - premier));
      } else if (signe === "−") {
        premier = tirer(10 ** (k - 1), max);
        second = tirer(k >= 3 ? 10 ** (k - 2) : 1, premier - 1);
      } else {
        second = tirer(2, 9);
        premier = tirer(k >= 3 ? 10 ** (k - 2) : 2, Math.max(2, Math.floor(max / second)));
      }
      const lignes = this.lignesOp(operation);
      this.ecrireNb(lignes.premier, premier);
      this.ecrireNb(lignes.second, second);
      this.ecrireNb(lignes.ret, null);
      this.ecrireNb(lignes.res, null);
      operation
        .querySelectorAll("input.celluleNombre")
        .forEach(i => i.classList.remove("ok", "faux", "colOn", "montre"));
    });
    this.colPas = 0;
    this.outils();
  },
  /** Corrige les opérations écrites (cases justes et fausses). */
  opsCorriger() {
    const signe = this.prefs().ops.signe;
    let rien = true;
    document.querySelectorAll("#tbFond .operationPoseeTableau").forEach(operation => {
      const lignes = this.lignesOp(operation),
        premier = this.lireNb(lignes.premier),
        second = this.lireNb(lignes.second);
      if (premier == null || second == null) return;
      rien = false;
      const resultat = this.calcul(premier, second, signe),
        cases = [...lignes.res.querySelectorAll("input.celluleNombre")],
        vide = cases.every(caseVide => !caseVide.value.trim());
      if (resultat < 0) return toast("Le premier nombre doit être le plus grand.", "warn");
      const texte = String(resultat).padStart(cases.length, " ");
      cases.forEach((caseEl, i) => {
        const att = texte[i].trim();
        caseEl.classList.remove("ok", "faux", "montre");
        if (vide) {
          caseEl.value = att;
          if (att) caseEl.classList.add("montre");
        } else if (caseEl.value.trim() || att) caseEl.classList.add(caseEl.value.trim() === att ? "ok" : "faux");
      });
    });
    if (rien) toast("Écrivez d'abord les deux nombres (ou « Nouvelle opération »).", "warn");
  },
  /* correction guidée : une colonne à la fois, de droite à gauche, avec la retenue */
  opsColonne() {
    const signe = this.prefs().ops.signe;
    let fini = true;
    document.querySelectorAll("#tbFond .operationPoseeTableau").forEach(operation => {
      const lignes = this.lignesOp(operation),
        premier = this.lireNb(lignes.premier),
        second = this.lireNb(lignes.second);
      if (premier == null || second == null || (signe === "−" && premier < second)) return;
      const resultat = this.calcul(premier, second, signe),
        n = lignes.res.querySelectorAll("input.celluleNombre").length,
        j = this.colPas;
      operation.querySelectorAll("input.celluleNombre").forEach(i => i.classList.remove("colOn"));
      if (j >= Math.min(n, String(resultat).length)) return;
      fini = false;
      /** Prend les cases de chaque ligne et les corrige (colonne par colonne). */
      const colonne = rows =>
        [lignes.ret, lignes.premier, lignes.second, lignes.res].forEach(ligne => {
          const cases = [...ligne.querySelectorAll("input.celluleNombre")];
          cases[cases.length - 1 - j]?.classList.add("colOn");
        });
      colonne();
      /* chiffre du résultat et retenue pour la colonne suivante */
      const casesRes = [...lignes.res.querySelectorAll("input.celluleNombre")],
        casesRet = [...lignes.ret.querySelectorAll("input.celluleNombre")];
      const puissance = 10 ** j,
        chiffre = Math.floor(resultat / puissance) % 10;
      casesRes[casesRes.length - 1 - j].value =
        j === String(resultat).length - 1 && signe !== "−"
          ? String(Math.floor(resultat / puissance)).slice(-1)
          : String(chiffre);
      casesRes[casesRes.length - 1 - j].classList.add("montre");
      let ret = 0;
      if (signe === "+")
        ret = Math.floor(((premier % (puissance * 10)) + (second % (puissance * 10))) / (puissance * 10));
      if (signe === "×") ret = Math.floor(((premier % (puissance * 10)) * second) / (puissance * 10)) % 10;
      if (signe === "−") ret = premier % (puissance * 10) < second % (puissance * 10) ? 1 : 0;
      if (ret && casesRet[casesRet.length - 2 - j]) casesRet[casesRet.length - 2 - j].value = String(ret);
    });
    this.colPas = fini ? 0 : this.colPas + 1;
    if (fini) toast("Opération terminée.");
    this.outils();
  },
});
/* le dock n'existe qu'avec les Tableaux : en arrivant sur les Tableaux, sa lèvre « pousse » doucement depuis le bas de l'écran */
{
  Crochets.sur("vue:affichee", (nomVue, avant) => {
    Tableau.masquerApercuGomme();
    document.body.classList.toggle("vueTab", nomVue === "tab");
    if (nomVue !== "tab") {
      Tableau.afficherDock(false);
      return;
    }
    Tableau.placerDock?.();
    const levre = $("#tbLevre");
    if (avant !== "tab" && levre && !Mouv.reduit())
      levre.animate(
        [
          { translate: "0 120%", opacity: 0.4 },
          { translate: "0 0", opacity: 1 },
        ],
        { duration: 620, delay: 220, easing: "cubic-bezier(.22,1.2,.36,1)", fill: "backwards" }
      );
  });
}
