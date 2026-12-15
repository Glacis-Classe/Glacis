/* ACCUEIL À WIDGETS : l'écran d'accueil de Glacis (l'ancienne « Journée ») est une
   grille magnétique de 4 × 4 cases, façon écran d'accueil de l'iPad.
   · chaque widget a des tailles fixes (petit, moyen, grand) déclarées par son type
     (journee/widgets-types.js : En ce moment, Ensuite, Journée, Horloge, Date) ;
   · « Modifier l'accueil » : glisser pour déplacer, choisir la taille, retirer, ajouter.
     Un widget posé sur d'autres les pousse : d'abord à la place qu'il quitte, sinon à la
     première place libre ; si l'un d'eux ne trouve plus de place, le geste est refusé ;
   · la disposition est enregistrée dans prefs.accueil (reglages/preferences.json, dans le
     dossier de la classe) ; sans disposition enregistrée, l'Accueil reprend l'ancienne Journée ;
   · édition remplaçant et mode remplaçant : l'Accueil s'affiche, il ne se modifie pas.
   L'identifiant interne de l'écran reste « journee » (vue, data-act, #vJournee) : rien ne change
   pour les autres modules.
   Couche : fonctions (journee/), le moteur des widgets : n'emploie que le socle. Les modules de widgets s'y déclarent
     (Widgets.declarer, declarerGroupesWidgets) ; widgets-installer.js installe la grille.
   Données : écrit la section « accueil » des préférences (par Prefs : widgets posés, tailles, places).
   Accroches : émet « accueil:change » ; écoute « vue:affichee » et « metiers:change » (eleves/metiers.js : les métiers
     de la semaine changent, les widgets se redessinent). */
import { modeRestreint } from "../coeur/edition.js";
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { Mouv } from "../coeur/animations.js";
import { Panneaux } from "../coeur/panneaux.js";

const WG_COLS = 4,
  WG_LIGNES = 4;
const WG_TAILLES = { petit: "Petit", moyen: "Moyen", grand: "Grand" };
const WG_GROUPES = { journee: "La journée", classe: "Outils de la classe" };
/** La disposition de l'Accueil la première fois : « Maintenant », « Ensuite » et « La journée ». */
const WG_DEFAUT = [
  { type: "maintenant", x: 1, y: 1, taille: "grand" },
  { type: "ensuite", x: 1, y: 4, taille: "moyen" },
  { type: "journee", x: 3, y: 1, taille: "grand" },
];
/** Le moteur des widgets de l'Accueil : déclarer un widget, l'installer, le dessiner, la grille (places, tailles), la section « accueil » des préférences (ecrireAccueil). */
const Widgets = {
  types: {},
  ordre: [],
  edition: false,
  /* def : {nom, icone, description, groupe ("journee" par défaut, ou "classe"), tailles:{petit:[colonnes, lignes]…}, defaut,
     carte (sélecteur d'une carte existante) ou creer(), maj(force)} */
  declarer(type, definition) {
    this.types[type] = { groupe: "journee", ...definition };
    if (!this.ordre.includes(type)) this.ordre.push(type);
  },
  grille() {
    return $("#wgGrille");
  },
  restreint() {
    return !!modeRestreint();
  },
  present(type) {
    return !!document.querySelector(`#wgGrille > .widgetDeGrille[data-type-widget="${type}"]`);
  },

  /* ----- la disposition ----- */
  disposition() {
    const brut = Prefs.lire().accueil?.widgets;
    return this.verifier(Array.isArray(brut) ? brut : WG_DEFAUT);
  },
  /* types connus, une seule fois chacun, tailles permises, dans la grille et sans chevauchement (sinon : première place libre) */
  verifier(liste) {
    const acceptes = [];
    for (const w of liste) {
      const definition = this.types[w?.type];
      if (!definition || acceptes.some(autre => autre.type === w.type)) continue;
      const place = {
        type: w.type,
        x: Math.round(+w.x) || 1,
        y: Math.round(+w.y) || 1,
        taille: definition.tailles[w.taille] ? w.taille : definition.defaut,
      };
      if (!this.dedans(place) || acceptes.some(autre => this.chevauche(autre, place))) {
        const libre = this.placeLibre(acceptes, place.type, place.taille);
        if (!libre) continue;
        Object.assign(place, libre);
      }
      acceptes.push(place);
    }
    return this.trier(acceptes);
  },
  trier(liste) {
    return liste.sort((premier, second) => premier.y - second.y || premier.x - second.x);
  },
  dim(place) {
    return this.types[place.type].tailles[place.taille];
  },
  dedans(place) {
    const [w, h] = this.dim(place);
    return place.x >= 1 && place.y >= 1 && place.x + w - 1 <= WG_COLS && place.y + h - 1 <= WG_LIGNES;
  },
  /** Dit si deux widgets se chevauchent. */
  chevauche(placeA, placeB) {
    const [largeurA, hauteurA] = this.dim(placeA),
      [largeurB, hauteurB] = this.dim(placeB);
    return (
      placeA.x < placeB.x + largeurB &&
      placeB.x < placeA.x + largeurA &&
      placeA.y < placeB.y + hauteurB &&
      placeB.y < placeA.y + hauteurA
    );
  },
  /* première place où le widget tient sans recouvrir les autres ; « preferee » est essayée d'abord */
  placeLibre(liste, type, taille, preferee) {
    const essais = preferee ? [preferee] : [];
    for (let y = 1; y <= WG_LIGNES; y++) for (let x = 1; x <= WG_COLS; x++) essais.push({ x, y });
    for (const e of essais) {
      const place = { type: type, taille, x: e.x, y: e.y };
      if (this.dedans(place) && !liste.some(autre => autre.type !== type && this.chevauche(autre, place)))
        return { x: e.x, y: e.y };
    }
    return null;
  },
  /* poser un widget (déplacé, agrandi ou ajouté) ; ceux qu'il recouvre vont à la place qu'il quitte, sinon à la première place libre */
  poser(liste, place, quitte) {
    if (!this.types[place.type] || !this.dedans(place)) return null;
    const fixes = [place],
      pousses = [];
    for (const autre of liste)
      if (autre.type !== place.type) (this.chevauche(autre, place) ? pousses : fixes).push(autre);
    for (const autre of pousses) {
      const place = this.placeLibre(fixes, autre.type, autre.taille, quitte);
      if (!place) return null;
      fixes.push({ ...autre, ...place });
    }
    return this.trier(fixes);
  },
  /** Écrit des parties de la section « accueil » des préférences (seul point d'écriture) ; les autres parties restent.
   *  @param {object} parties { widgets, notes, postit, devoirs… } */
  ecrireAccueil(parties) {
    Prefs.ecrire({ accueil: { ...(Prefs.lire().accueil || {}), ...parties } });
  },
  /* prefs.accueil garde aussi le contenu de certains widgets (postit) : seule la disposition est remplacée */
  enregistrer(liste) {
    this.ecrireAccueil({
      version: 1,
      widgets: liste.map(({ type: type, x, y, taille }) => ({ type: type, x, y, taille })),
    });
  },

  /* ----- l'affichage ----- */
  carte(type) {
    const definition = this.types[type];
    if (definition.carte) return $(definition.carte);
    return (definition._el ||= definition.creer());
  },
  /* range la carte d'un widget retiré dans la réserve (les cartes de la journée doivent toujours exister) */
  ranger(w) {
    const carte = w.firstElementChild?.classList.contains("card") ? w.firstElementChild : null;
    if (carte) $("#wgReserve").append(carte);
    w.remove();
  },
  /** Dessine les widgets de l'accueil. */
  dessiner() {
    const grille = this.grille();
    if (!grille) return;
    const liste = this.disposition(),
      presents = new Set(liste.map(place => place.type));
    grille.querySelectorAll(":scope > .widgetDeGrille").forEach(widget => {
      if (!presents.has(widget.dataset.typeWidget)) this.ranger(widget);
    });
    liste.forEach((place, i) => {
      const [largeurCases, hauteurCases] = this.dim(place);
      let w = grille.querySelector(`:scope > .widgetDeGrille[data-type-widget="${place.type}"]`);
      if (!w) {
        w = el("div", { class: `widgetDeGrille wg-${place.type}`, "data-type-widget": place.type });
        w.append(this.carte(place.type));
      }
      w.dataset.taille = place.taille;
      w.style.gridArea = `${place.y} / ${place.x} / span ${hauteurCases} / span ${largeurCases}`;
      if (grille.children[i] !== w) grille.insertBefore(w, grille.children[i] || null); // ordre de lecture (clavier, lecteur d'écran)
    });
    $("#wgModifier")?.classList.toggle("hidden", this.restreint());
    this.voiles();
    liste.forEach(place => this.types[place.type].maj?.(true));
  },
  /** Note la position de chaque widget à l'écran. */
  positions() {
    const positions = new Map();
    this.grille()
      ?.querySelectorAll(":scope > .widgetDeGrille")
      .forEach(widget => positions.set(widget.dataset.typeWidget, widget.getBoundingClientRect()));
    return positions;
  },
  /* chaque widget glisse de son ancienne place à la nouvelle ; un nouveau venu apparaît avec un petit élan */
  animer(avant) {
    if (Mouv.reduit()) return;
    this.grille()
      .querySelectorAll(":scope > .widgetDeGrille")
      .forEach(widget => {
        const positionAvant = avant.get(widget.dataset.typeWidget),
          positionApres = widget.getBoundingClientRect();
        if (!positionAvant) {
          widget.animate(
            [
              { opacity: 0, scale: ".88" },
              { opacity: 1, scale: "1" },
            ],
            { duration: 420, easing: Mouv.ressort }
          );
          return;
        }
        const dx = positionAvant.left - positionApres.left,
          dy = positionAvant.top - positionApres.top,
          taille =
            Math.abs(positionAvant.width - positionApres.width) +
              Math.abs(positionAvant.height - positionApres.height) >
            2;
        if (Math.abs(dx) + Math.abs(dy) < 1 && !taille) return;
        widget.animate(
          taille
            ? [
                { translate: `${dx}px ${dy}px`, opacity: 0.35, scale: ".97" },
                { translate: "0 0", opacity: 1, scale: "1" },
              ]
            : [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }],
          { duration: taille ? 380 : 340, easing: Mouv.doux }
        );
      });
  },
  /** Change le nombre de colonnes ou de lignes de la grille. */
  changer(n, quoi) {
    const avant = this.positions();
    this.enregistrer(n);
    this.dessiner();
    this.animer(avant);
    if (quoi) Crochets.annoncer("accueil:change", quoi);
    this.galerie();
  },
  /** Refuse un déplacement et affiche pourquoi. */
  refuser(w, texte) {
    if (!w) return;
    if (!Mouv.reduit())
      w.animate(
        [
          { translate: "0" },
          { translate: "-.5rem" },
          { translate: ".5rem" },
          { translate: "-.3rem" },
          { translate: "0" },
        ],
        { duration: 360, easing: "ease-in-out" }
      );
    const message = $(".wgMsg", w);
    if (message) {
      message.textContent = texte;
      message.classList.add("on");
      clearTimeout(message._t);
      message._t = setTimeout(() => message.classList.remove("on"), 2600);
    }
  },

  /* ----- modifier l'accueil ----- */
  modifier(actif = !this.edition) {
    if (actif && this.restreint()) return;
    if (actif && vue !== "journee") afficherVue("journee");
    this.edition = actif;
    $("#vJournee").classList.toggle("wgEdition", actif);
    const bouton = $("#wgModifier");
    if (bouton) {
      bouton.setAttribute("aria-pressed", String(actif));
      bouton.classList.toggle("on", actif);
    }
    this.voiles();
    if (!actif) Panneaux.fermer("widgets");
  },
  /* en mode Modifier : un voile sur chaque widget (nom, tailles, retirer) qui capte les clics et sert de poignée */
  voiles() {
    const grille = this.grille();
    if (!grille) return;
    // un voile par widget en mode Modifier, retiré à la sortie du mode
    grille.querySelectorAll(":scope > .widgetDeGrille").forEach(widget => {
      let voile = $(":scope > .wgVoile", widget);
      if (!this.edition) {
        voile?.remove();
        return;
      }
      // le voile n'est refait que s'il manque ou si la taille du widget a changé
      const definition = this.types[widget.dataset.typeWidget],
        cle = JSON.stringify([widget.dataset.taille]);
      if (voile && voile.dataset.cle === cle) return;
      voile?.remove();
      voile = el("div", {
        class: "wgVoile",
        "data-cle": cle,
        tabindex: "0",
        role: "group",
        "aria-label": `${definition.nom} : glisser ou flèches du clavier pour déplacer`,
        title: `${definition.nom} : glisser pour déplacer`,
      });
      // le voile : nom, boutons de taille (s'il y en a plusieurs), bouton Retirer
      const tailles = Object.keys(definition.tailles);
      const taillesHtml =
        tailles.length > 1
          ? `<div class="wgTailles" role="group" aria-label="Taille">${tailles
              .map(
                taille =>
                  `<button type="button" data-taille="${taille}"` +
                  `${taille === widget.dataset.taille ? ' class="on" aria-pressed="true"' : ""}>${WG_TAILLES[taille]}</button>`
              )
              .join("")}</div>`
          : "";
      voile.innerHTML = `<button type="button" class="wgRetirer" title="Retirer « ${esc(definition.nom)} » de l'accueil" aria-label="Retirer ${esc(definition.nom)}">${svg("moins")}</button>
        <div class="wgNom">${svg(definition.icone)}<span>${esc(definition.nom)}</span></div>
        ${taillesHtml}
        <div class="wgMsg" aria-live="polite"></div>`;
      // gestes : retirer, changer de taille, glisser pour déplacer
      $(".wgRetirer", voile).onclick = () => this.retirer(widget.dataset.typeWidget);
      voile
        .querySelectorAll("[data-taille]")
        .forEach(bouton => (bouton.onclick = () => this.taille(widget.dataset.typeWidget, bouton.dataset.taille)));
      this.brancherGlisser(voile, widget);
      // au clavier, les flèches déplacent le widget quand le voile lui-même a le focus
      voile.addEventListener("keydown", evenement => {
        const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[evenement.key];
        if (dir && evenement.target === voile) {
          evenement.preventDefault();
          this.deplacer(widget.dataset.typeWidget, ...dir);
        }
      });
      widget.append(voile);
    });
  },
  /* au clavier : une case dans la direction de la flèche */
  deplacer(type, dx, dy) {
    const liste = this.disposition(),
      place = liste.find(autre => autre.type === type);
    if (!place) return;
    const n = this.poser(liste, { ...place, x: place.x + dx, y: place.y + dy }, { x: place.x, y: place.y });
    if (n) this.changer(n, "deplacement");
    else this.refuser($(`#wgGrille > .widgetDeGrille[data-type-widget="${type}"]`), "Pas de place de ce côté.");
    $(`#wgGrille > .widgetDeGrille[data-type-widget="${type}"] > .wgVoile`)?.focus();
  },
  /** Change la taille d'un widget. */
  taille(type, taille) {
    const liste = this.disposition(),
      place = liste.find(autre => autre.type === type);
    if (!place || place.taille === taille) return;
    const [largeurCases, hauteurCases] = this.types[type].tailles[taille];
    const n = {
      ...place,
      taille,
      x: Math.min(place.x, WG_COLS - largeurCases + 1),
      y: Math.min(place.y, WG_LIGNES - hauteurCases + 1),
    };
    const resultat = this.poser(liste, n, { x: place.x, y: place.y });
    if (!resultat)
      return this.refuser(
        $(`#wgGrille > .widgetDeGrille[data-type-widget="${type}"]`),
        "Pas assez de place : réduisez ou retirez un autre widget."
      );
    this.changer(resultat, "taille");
  },
  /** Retire un widget de l'accueil. */
  retirer(type) {
    const w = $(`#wgGrille > .widgetDeGrille[data-type-widget="${type}"]`),
      /** Termine l'animation. */
      fin = () =>
        this.changer(
          this.disposition().filter(autre => autre.type !== type),
          "retrait"
        );
    if (w && !Mouv.reduit()) {
      w.style.pointerEvents = "none";
      w.animate(
        [
          { opacity: 1, scale: "1" },
          { opacity: 0, scale: ".86" },
        ],
        { duration: 200, easing: "ease-in", fill: "forwards" }
      ).finished.then(fin, fin);
    } else fin();
  },
  /* ajouter un widget : sa taille par défaut, sinon une plus petite, à la première place libre */
  ajouter(type) {
    const definition = this.types[type],
      liste = this.disposition();
    if (!definition || liste.some(autre => autre.type === type)) return false;
    const essais = [
      definition.defaut,
      ...Object.keys(definition.tailles)
        .filter(cle => cle !== definition.defaut)
        .sort(
          (premier, second) =>
            definition.tailles[premier][0] * definition.tailles[premier][1] -
            definition.tailles[second][0] * definition.tailles[second][1]
        ),
    ];
    for (const taille of essais) {
      const place = this.placeLibre(liste, type, taille);
      if (place) {
        this.changer(this.trier([...liste, { type: type, taille, ...place }]), "ajout");
        return true;
      }
    }
    return false;
  },
  /** Remet les widgets de l'accueil comme au départ. */
  reinitialiser() {
    const avant = this.positions(),
      accueil = Prefs.lire().accueil;
    if (accueil) {
      const reste = { ...accueil };
      delete reste.widgets;
      Prefs.ecrire({ accueil: reste });
    } else Prefs.ecrire({ accueil });
    this.dessiner();
    this.animer(avant);
    Crochets.annoncer("accueil:change", "defaut");
    this.galerie();
  },
  /* glisser un widget : il suit le pointeur, une case en pointillés montre où il ira (rouge : impossible) */
  brancherGlisser(voile, w) {
    voile.addEventListener("pointerdown", evenement => {
      if (evenement.button !== 0 || evenement.target.closest("button")) return;
      evenement.preventDefault();
      const grille = this.grille(),
        rectGrille = grille.getBoundingClientRect(),
        rectWidget = w.getBoundingClientRect(),
        styleGrille = getComputedStyle(grille);
      const ecartX = parseFloat(styleGrille.columnGap) || 0,
        ecartY = parseFloat(styleGrille.rowGap) || 0,
        largeurCase = (rectGrille.width - ecartX * (WG_COLS - 1)) / WG_COLS,
        hauteurCase = (rectGrille.height - ecartY * (WG_LIGNES - 1)) / WG_LIGNES;
      const liste = this.disposition(),
        place = liste.find(autre => autre.type === w.dataset.typeWidget);
      if (!place) return;
      const [largeurCases, hauteurCases] = this.dim(place);
      let tire = false,
        cible = null,
        possible = false,
        fantome = null;
      /** Suit la souris pendant le glisser. */
      const bouge = e => {
        const dx = e.clientX - evenement.clientX,
          dy = e.clientY - evenement.clientY;
        if (!tire && Math.hypot(dx, dy) < 6) return;
        if (!tire) {
          tire = true;
          w.classList.add("wgTire");
          fantome = el("div", { class: "wgFantome", "aria-hidden": "true" });
          grille.append(fantome);
        }
        w.style.translate = `${dx}px ${dy}px`;
        const x = Math.min(
          Math.max(Math.round((rectWidget.left + dx - rectGrille.left) / (largeurCase + ecartX)) + 1, 1),
          WG_COLS - largeurCases + 1
        );
        const y = Math.min(
          Math.max(Math.round((rectWidget.top + dy - rectGrille.top) / (hauteurCase + ecartY)) + 1, 1),
          WG_LIGNES - hauteurCases + 1
        );
        if (cible?.x === x && cible?.y === y) return;
        cible = { x, y };
        possible =
          (x === place.x && y === place.y) || !!this.poser(liste, { ...place, x, y }, { x: place.x, y: place.y });
        fantome.style.gridArea = `${y} / ${x} / span ${hauteurCases} / span ${largeurCases}`;
        fantome.classList.toggle("refus", !possible);
      };
      /** Termine le glisser. */
      const fin = () => {
        removeEventListener("pointermove", bouge);
        removeEventListener("pointerup", fin);
        removeEventListener("pointercancel", fin);
        fantome?.remove();
        if (!tire) return;
        const avant = this.positions();
        w.classList.remove("wgTire");
        w.style.translate = "";
        const n =
          possible && cible && (cible.x !== place.x || cible.y !== place.y)
            ? this.poser(liste, { ...place, ...cible }, { x: place.x, y: place.y })
            : null;
        if (n) {
          this.enregistrer(n);
          this.dessiner();
          Crochets.annoncer("accueil:change", "deplacement");
        } else if (cible && !possible) this.refuser(w, "Pas de place ici.");
        this.animer(avant); // le widget glisse depuis l'endroit où on l'a lâché
      };
      addEventListener("pointermove", bouge);
      addEventListener("pointerup", fin);
      addEventListener("pointercancel", fin);
    });
  },
  /* la fenêtre « Ajouter un widget » : un widget par carte, déjà présent ou à ajouter */
  ouvrirGalerie() {
    if (!this.edition) this.modifier(true);
    Panneaux.ouvrir(
      "widgets",
      {
        titre: "Ajouter un widget",
        icone: "ajouter",
        largeur: 44,
        h: 40,
        x: Math.max(16, innerWidth / 2 - 22 * parseFloat(getComputedStyle(document.documentElement).fontSize)),
        y: innerHeight * 0.12,
      },
      bouton => {
        bouton.classList.add("wgGalB");
        this.galerie();
      }
    );
  },
  /** Dessine la galerie des widgets disponibles. */
  galerie() {
    const barre = $("#p-widgets .wgGalB");
    if (!barre) return;
    const presents = new Set(this.disposition().map(place => place.type));
    barre.innerHTML = `<p class="wgGalAide">Un clic sur « Ajouter » pose le widget à la première place libre. Glissez-le ensuite où vous voulez.</p>
      ${Object.entries(WG_GROUPES)
        .map(
          ([groupe, titre]) =>
            `<h4 class="wgGalT">${esc(titre)}</h4><div class="wgGal">${this.ordre
              .filter(type => this.types[type].groupe === groupe)
              .map(type => {
                const definition = this.types[type],
                  estPresent = presents.has(type);
                return (
                  `<div class="elementGalerieWidgets${estPresent ? " la" : ""}" data-type-galerie="${type}">` +
                  `<span class="wgGIc">${svg(definition.icone)}</span><div class="wgGTx"><b>${esc(definition.nom)}</b>` +
                  `<span>${esc(definition.description)}</span>
          <small>${Object.keys(definition.tailles)
            .map(cle => WG_TAILLES[cle])
            .join(" · ")}</small></div>
          ${
            estPresent
              ? `<span class="wgGLa">${svg("coche")} Sur l'accueil</span>`
              : `<button type="button" class="btn actionPrincipale" ` +
                `data-ajout="${type}">${svg("ajouter")}<span>Ajouter</span></button>`
          }</div>`
                );
              })
              .join("")}</div>`
        )
        .join("")}
      <p class="wgGalMsg" aria-live="polite"></p>`;
    // « Ajouter » pose le widget ; sans place libre, un message le dit
    barre.querySelectorAll("[data-ajout]").forEach(
      element =>
        (element.onclick = () => {
          if (!this.ajouter(element.dataset.ajout))
            $(".wgGalMsg", barre).textContent =
              "Plus de place sur l'accueil : réduisez ou retirez un widget, puis recommencez.";
        })
    );
  },
  /** Installe le bouton et la galerie des widgets. */
  installer() {
    const ecran = $("#vJournee");
    if (!ecran || $("#wgModifier")) return;
    const fenetre = el(
      "button",
      {
        type: "button",
        id: "wgModifier",
        class: "wgModifier",
        "aria-pressed": "false",
        title: "Modifier l'accueil : déplacer, agrandir, ajouter ou retirer des widgets",
      },
      `${svg("grille")}<span>Modifier l'accueil</span>`
    );
    fenetre.onclick = () => this.modifier();
    const barre = el(
      "div",
      { class: "wgBarre", id: "wgBarre", role: "toolbar", "aria-label": "Modifier l'accueil" },
      `<button type="button" class="btn" id="wgAjouter">${svg("ajouter")}<span>Ajouter un widget</span></button>
       <button type="button" class="btn" id="wgDefaut" title="Revenir à la disposition de départ : En ce moment, Ensuite et Journée">${svg("annuler")}<span>Disposition de départ</span></button>
       <button type="button" class="btn actionPrincipale" id="wgFini">${svg("coche")}<span>Terminé</span></button>`
    );
    $("#wgAjouter", barre).onclick = () => this.ouvrirGalerie();
    $("#wgDefaut", barre).onclick = () => this.reinitialiser();
    $("#wgFini", barre).onclick = () => this.modifier(false);
    ecran.append(fenetre, barre);
    this.dessiner();
  },
};
/* quitter l'Accueil, ou Échap, termine la modification */
Crochets.sur("vue:affichee", nomVue => {
  if (nomVue !== "journee" && Widgets.edition) Widgets.modifier(false);
  if (nomVue === "journee") Widgets.dessiner();
});
document.addEventListener("keydown", evenement => {
  if (evenement.key === "Escape" && Widgets.edition && !document.querySelector(".dlgFond")) {
    evenement.preventDefault();
    Widgets.modifier(false);
  }
});
/* les réglages de la classe relus (dossier branché ou rechargé) : la disposition enregistrée s'applique */
for (const nom of ["dossier:branche", "dossier:recharge", "rafraichir"]) Crochets.sur(nom, () => Widgets.dessiner());

Panneaux.garderEchap(() => Widgets.edition); // Échap quitte la modification de l'Accueil

/** Des widgets d'un autre module forment leur propre groupe dans « Modifier l'accueil » (ils n'écrivent pas dans WG_GROUPES). @param {Object<string, string>} groupes identifiant → nom */
function declarerGroupesWidgets(groupes) {
  Object.assign(WG_GROUPES, groupes);
}

/* les métiers de la semaine viennent d'être attribués, ou retirés (eleves/metiers.js) : les widgets se redessinent
   (les métiers appellent Widgets.dessiner sans importer ce module) */
Crochets.sur("metiers:change", () => Widgets.dessiner());

export { WG_DEFAUT, Widgets, declarerGroupesWidgets };
