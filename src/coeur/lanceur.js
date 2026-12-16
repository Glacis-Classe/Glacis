/* =====================================================================
   LANCEUR — la partie du dock de navigation qui change. Après « Explorer », le dock montre :
   · les APPLIS OUVERTES (applis/applis.js : Applis.scenes), tant qu'elles ne sont pas quittées : on va aux Tableaux ou
     aux Rituels, un clic sur la tuile y revient, rien n'est perdu ; clic droit : « Quitter l'appli » ;
     (les outils et les fonctions ouverts n'y passent plus : avant, les deux derniers ouverts y restaient) ;
   · puis, après un filet, les ÉPINGLÉS, dans l'ordre où ils ont été épinglés ; gardés avec la classe (prefs.dock.epingles) ; tant
     que rien n'a été choisi : Élèves, Préparer, Résultats.
   Épingler ou retirer : clic droit (ou touche Menu) sur une tuile du dock ou d'Explorer.
   Une clé désigne ce qui s'ouvre : « f:… » fonction, « o:… » outil, « p:… » outil de l'enseignant, « a:… » appli,
   « s:adresse » site enregistré, « e:chemin » document du dossier « documents ».
   Tout ce qui s'épingle se retrouve dans Explorer (onglets Applis, où sont aussi les fonctions, Outils, Sites web, Documents) : rien ne se perd en le retirant.
   La grille des outils n'est plus une fonction : c'est la boîte à outils, ouverte par sa languette du bord gauche (outils/outils.js).
   =====================================================================
   Couche : socle (coeur/). Emploie les icônes, les animations et les préférences ; les écrans, outils et sites s'y inscrivent
     (declarerFonction, declarerSource) ; employé par la navigation, les panneaux et le démarrage.
   Données : écrit la section « dock » des préférences (épingles) : le seul module qui l'écrit.
   Accroches : annonce « dock:epingle » et « dock:rendu » ; écoute « vue:affichee », « panneau:ouvert », « panneau:fermeture »,
     « dossier:branche », « dossier:recharge », « rafraichir ». */
import { EDITION } from "./edition.js";
import { Crochets } from "./crochets.js";
import { Cadence } from "./cadence.js";
import { $, el, esc, html } from "./page.js";
import { svg } from "./icones.js";
import { Prefs } from "./preferences.js";
import { vue } from "./vues.js";
import { ICONES_ILLUSTREES, tuileIllustree } from "./icones-illustrees.js";
import { Mouv } from "./animations.js";

/* une tuile sans fonction de la barre : allumée si sa source dit l'élément affiché ; un document, jamais ; sinon, si
   son panneau est ouvert */
function allumeeSansFonction(source, id, action) {
  if (source?.affiche) return !!source.affiche(id);
  if (action.startsWith("doc:")) return false;
  return !!document.getElementById("p-" + action);
}
/* le menu d'une tuile : ajouter aux marque-pages, ou les retirer */
function marquePageDuMenuHtml(actif) {
  const action = actif ? "Retirer des marque-pages" : "Ajouter aux marque-pages";
  return `<button type="button" role="menuitem" data-m="marque">${svg("marquePage")}${action}</button>`;
}
/** Inscriptions : le dock est dans le socle ; il ne connaît aucun écran par son nom.
   · chaque fonction (Élèves, Atelier, Préparer, Résultats) s'y déclare : Lanceur.declarerFonction ;
   · chaque sorte de clé (« o: » outil, « p: » outil de l'enseignant, « a: » appli, « e: » document, « s: » site) a sa
     source, déclarée par le module qui la connaît : Lanceur.declarerSource(prefixe, {element(id, cle), …}) ;
   · le minuteur déclare sa pastille, le démarrage les touches des raccourcis. */
const Lanceur = {
  /** Le bouton où rendre le focus quand le petit menu se ferme. @param {HTMLElement} bouton */
  retenirRetour(bouton) {
    this._retour = bouton;
  },
  DEFAUT: ["f:tirage", "f:atelier", "f:preparer", "f:resultats"],
  _sig: null,
  _img: {},
  FONCTIONS: [],
  SOURCES: {},
  /** Une fonction de Glacis se déclare au dock.
   *  @param {{cle: string, act: string, nom: string, icone: string, desc: string, ouvrir: Function, rang: number,
   *    vueId?: string, panneauId?: string}} fonction rang : sa place parmi les fonctions ; vueId : la vue qu'elle affiche (sa
   *    tuile est allumée sur cette vue) ; panneauId : la fenêtre qu'elle ouvre */
  declarerFonction(fonction) {
    this.FONCTIONS.push(fonction);
    this.FONCTIONS.sort((premier, second) => premier.rang - second.rang);
  },
  /** Une source de clés se déclare au dock.
   *  @param {string} prefixe « o: », « p: », « a: », « e: » ou « s: »
   *  @param {{element: Function, ouvertes?: Function, affiche?: Function, vivante?: Function, quitter?: Function,
   *    clePanneau?: Function, relire?: Function}} source element(id, cle) : ce qui s'ouvre (ou null) ; ouvertes() :
   *    clés ouvertes à montrer ; affiche(id) : vrai si c'est l'écran affiché ; vivante(id) : ouvert mais pas affiché ;
   *    quitter(id) ; clePanneau(id) : la clé d'une fenêtre ; relire() : à attendre, une fois le dossier lu, avant de
   *    dessiner le dock si une clé épinglée en dépend */
  declarerSource(prefixe, source) {
    /* dans l'ordre des préfixes (outils, Préparer, sites, applis, élèves) : c'est l'ordre des fenêtres ouvertes dans le
       dock ; il ne dépend pas de l'ordre où les modules se chargent */
    const ordre = ["o:", "p:", "s:", "a:", "e:"],
      rang = prefixeSource => (ordre.includes(prefixeSource) ? ordre.indexOf(prefixeSource) : ordre.length);
    this.SOURCES = Object.fromEntries(
      [...Object.entries(this.SOURCES), [prefixe, source]].sort((premier, second) => rang(premier[0]) - rang(second[0]))
    );
  },
  _touche: null,
  /** Le démarrage déclare la touche de raccourci de chaque action (demarrage/demarrage.js : Raccourcis). */
  declarerTouches(fonction) {
    this._touche = fonction;
  },
  _pastille: null,
  /** Un outil en marche (le minuteur) montre une pastille sur sa tuile, sinon sur Explorer.
   *  @param {string} act @param {Function} enMarche */
  declarerPastille(act, enMarche) {
    this._pastille = { act, enMarche };
  },
  /* l'édition remplaçant n'a ni Atelier, ni Préparer, ni Résultats (remplacant/edition-remplacant.css les masque aussi) */
  fonctions() {
    return this.FONCTIONS.filter(
      fonction => EDITION !== "remplacant" || !["atelier", "preparer", "resultats"].includes(fonction.act)
    );
  },
  /* ---------- ce qui s'ouvre ---------- */
  element(cle) {
    const prefixeCle = String(cle).slice(0, 2),
      id = String(cle).slice(2);
    if (prefixeCle === "f:") {
      const fonction = this.fonctions().find(entree => entree.cle === cle);
      return fonction ? { ...fonction, tuile: tuileIllustree(ICONES_ILLUSTREES[fonction.icone]) } : null;
    }
    return this.SOURCES[prefixeCle]?.element(id, cle) || null;
  },
  epinglable(cle) {
    return /^[fopase]:/.test(String(cle || ""));
  },
  /* l'image d'une appli, gardée tant que la page vit (celles d'Explorer sont libérées à sa fermeture) */
  async image(appli) {
    if (appli.integree) return appli.integree.icone || null;
    if (!appli.iconeFichier || !appli.dossier) return null;
    if (!this._img[appli.id])
      try {
        this._img[appli.id] = URL.createObjectURL(await (await appli.h.getFileHandle(appli.iconeFichier)).getFile());
      } catch (e) {
        return null;
      }
    return this._img[appli.id];
  },
  /* ---------- épinglés (dossier de la classe) et derniers ouverts (ce poste) ---------- */
  /* l'Atelier (20 novembre 2026) rejoint une fois les épinglés déjà choisis, au-dessus de Préparer ; retiré ensuite, il le reste (dock.atelier) */
  epingles() {
    const dock = Prefs.lire().dock,
      e = dock?.epingles;
    if (!Array.isArray(e)) return this.DEFAUT;
    const cles = e.filter(cle => typeof cle === "string");
    if (dock.atelier || cles.includes("f:atelier")) return cles;
    const i = cles.indexOf("f:preparer");
    cles.splice(i < 0 ? cles.length : i, 0, "f:atelier");
    return cles;
  },
  epingle(cle) {
    return this.epingles().includes(cle);
  },
  /** Épingle ou désépingle un élément dans la barre. */
  basculerEpingle(cle) {
    const e = [...this.epingles()],
      i = e.indexOf(cle);
    if (i < 0) e.push(cle);
    else e.splice(i, 1);
    Prefs.ecrire({ dock: { ...Prefs.lire().dock, epingles: e, atelier: 1 } });
    this.rendre();
  },
  /* les applis ouvertes qui ne sont pas épinglées (une appli épinglée garde sa place parmi les épinglés) */
  ouvertes() {
    const cles = Object.values(this.SOURCES).flatMap(source => source.ouvertes?.() || []);
    return cles.filter(cle => !this.epingle(cle) && this.element(cle));
  },
  /* la clé de ce qu'une fenêtre ou un écran représente */
  clePanneau(id) {
    const fonction = this.FONCTIONS.find(entree => entree.panneauId === id);
    if (fonction) return fonction.cle;
    for (const source of Object.values(this.SOURCES)) {
      const cle = source.clePanneau?.(id);
      if (cle) return cle;
    }
    return null;
  },
  parAct(act) {
    const fonction = this.fonctions().find(entree => entree.act === act);
    return fonction ? this.element(fonction.cle) : null;
  },
  /* la petite tuile devant le titre d'une fenêtre : celle du dock et d'Explorer */
  tuilePanneau(id) {
    const cle = this.clePanneau(id),
      e = cle && !cle.startsWith("p:") ? this.element(cle) : null;
    return e && e.tuile.includes("outIllu") ? e.tuile : "";
  },

  /* ---------- le dock ---------- */
  cles() {
    const ouvertes = this.ouvertes();
    return [...ouvertes, ...this.epingles().filter(cle => !ouvertes.includes(cle) && this.element(cle))];
  },
  /** Dessine les boutons des éléments ouverts et épinglés. */
  rendre() {
    const zone = $("#sideDyn");
    if (!zone) return;
    const ouvertes = this.ouvertes(),
      cles = this.cles(),
      sig = cles.join("|") + "#" + ouvertes.length + "#" + cles.map(cle => this.element(cle).nom).join("|");
    if (sig === this._sig) return this.etat();
    const avant = new Set([...zone.children].map((/** @type {HTMLElement} */ bouton) => bouton.dataset.cle)),
      premier = this._sig === null;
    this._sig = sig;
    /* un filet avant les épinglés : Élèves, Préparer, Résultats forment un groupe,
       comme Accueil, Rituels, Tableaux ; Explorer et les applis ouvertes restent ensemble au-dessus */
    const nombreOuvertes = cles.filter(cle => ouvertes.includes(cle)).length,
      trait = nombreOuvertes < cles.length ? el("hr", { class: "sideTrait sideTraitEp", "aria-hidden": "true" }) : null;
    zone.replaceChildren(
      ...cles.flatMap((cle, indice) => {
        const e = this.element(cle);
        const bouton = el(
          "button",
          {
            type: "button",
            class: "boutonLateral" + (ouvertes.includes(cle) ? " navRecent navOuverte" : "") + (e.vue ? " navVue" : ""),
            "data-act": e.act,
            "data-cle": cle,
            "data-nom": e.nom,
            "aria-label": e.nom,
          },
          `<span class="tuileBoutonLateral">${e.tuile}</span><span class="nomBoutonLateral">${esc(e.nom)}</span>`
        );
        const touche = this._touche?.(e.act);
        if (touche) {
          bouton.dataset.touche = touche;
          bouton.setAttribute("aria-keyshortcuts", touche);
        }
        bouton.onclick = () => e.ouvrir();
        e.image?.().then(adresse => {
          if (adresse && bouton.isConnected)
            $(".tuileBoutonLateral", bouton).innerHTML =
              html`<span class="navImg"><img src="${adresse}" alt=""></span>`;
        });
        if (!premier && !avant.has(cle) && !Mouv.reduit())
          bouton.animate(
            [
              { opacity: 0, scale: ".4" },
              { opacity: 1, scale: "1" },
            ],
            { duration: 320, easing: Mouv.ressort }
          );
        return indice === nombreOuvertes && trait ? [trait, bouton] : [bouton];
      })
    );
    this.etat();
    Crochets.annoncer("dock:rendu"); // la navigation vérifie que les noms tiennent (coeur/navigation.js)
  },
  /* le point d'une fenêtre ouverte, la plaque de l'écran affiché */
  etat() {
    const actionDe = bouton => bouton.dataset.act || "";
    document.querySelectorAll("#sideDyn .boutonLateral").forEach(bouton => {
      const action = bouton.dataset.act,
        source = this.SOURCES[bouton.dataset.cle?.slice(0, 2)],
        id = bouton.dataset.cle?.slice(2),
        fonction = this.FONCTIONS.find(entree => entree.act === action && entree.vueId);
      /* une appli ouverte mais pas affichée garde un point (navVivante) : elle attend derrière */
      if (actionDe(bouton).startsWith("appli:")) bouton.classList.toggle("navVivante", !!source?.vivante?.(id));
      const allume = fonction ? vue === fonction.vueId : allumeeSansFonction(source, id, action);
      bouton.classList.toggle("on", allume);
    });
    this.pastille();
  },
  /* minuteur en marche : une pastille sur sa tuile si elle est dans le dock, sinon sur Explorer */
  pastille() {
    const pastille = this._pastille,
      marche = !!pastille?.enMarche(),
      cible = marche
        ? document.querySelector(`#sideDyn [data-act="${pastille.act}"]`) ||
          document.querySelector('#side [data-act="applis"]')
        : null;
    document.querySelectorAll("#side .boutonLateral > .badge.navMinut").forEach(badge => {
      if (badge.parentElement !== cible) badge.remove();
    });
    if (cible && !cible.querySelector(".badge"))
      cible.append(el("span", { class: "badge navMinut", title: "Minuteur en cours" }));
  },

  /* ---------- le petit menu d'une tuile : garder dans le dock, retirer du dock ---------- */
  /* opts.masquer : la tuile vient d'Explorer (onglets Applis et Outils), on peut la masquer ; opts.marquePage : {actif, basculer}, Explorer propose le marque-page */
  menu(cible, cle, options = {}) {
    this.fermerMenu();
    if (!this.epinglable(cle) || !this.element(cle)) return;
    const epinglee = this.epingle(cle),
      vivante = !!this.SOURCES[String(cle).slice(0, 2)]?.vivante?.(String(cle).slice(2)),
      menu = el(
        "div",
        { class: "navMenu", role: "menu" },
        `<button type="button" role="menuitem" data-m="epingle">${svg("epingle")}${epinglee ? "Retirer du dock" : "Garder dans le dock"}</button>` +
          (vivante
            ? `<button type="button" role="menuitem" data-m="quitter">${svg("fermer")}Quitter l'appli</button>`
            : "") +
          (options.marquePage ? marquePageDuMenuHtml(options.marquePage.actif) : "") +
          (options.masquer
            ? `<button type="button" role="menuitem" data-m="masquer">${svg("oeilBarre")}Masquer dans Explorer</button>`
            : "")
      );
    document.body.append(menu);
    const rect = cible.getBoundingClientRect(),
      largeurMenu = menu.offsetWidth,
      h = menu.offsetHeight,
      x =
        rect.left - largeurMenu - 8 > 4
          ? rect.left - largeurMenu - 8
          : Math.min(rect.right + 8, innerWidth - largeurMenu - 4);
    menu.style.left = Math.max(4, x) + "px";
    menu.style.top = Math.max(4, Math.min(rect.top + rect.height / 2 - h / 2, innerHeight - h - 4)) + "px";
    menu.querySelector('[data-m="epingle"]').onclick = () => {
      this.fermerMenu();
      this.basculerEpingle(cle);
      Crochets.annoncer("dock:epingle", cle); // Explorer ouvert marque ses tuiles (applis/applis.js)
    };
    menu.querySelector('[data-m="quitter"]')?.addEventListener("click", () => {
      this.fermerMenu();
      this.SOURCES[String(cle).slice(0, 2)].quitter(String(cle).slice(2));
    });
    menu.querySelector('[data-m="marque"]')?.addEventListener("click", () => {
      this.fermerMenu();
      options.marquePage.basculer(); // Explorer garde ou retire le marque-page (applis/applis-marque-pages.js)
    });
    menu.querySelector('[data-m="masquer"]')?.addEventListener("click", () => {
      this.fermerMenu();
      options.masquer(); // Explorer masque la tuile et se redessine (applis/applis.js)
    });
    /** @type {HTMLElement} */ (menu.firstElementChild).focus({ preventScroll: true });
    this._retour = cible;
    if (!Mouv.reduit())
      menu.animate(
        [
          { opacity: 0, scale: ".92" },
          { opacity: 1, scale: "1" },
        ],
        { duration: 160, easing: "ease-out" }
      );
  },
  /** Ferme le menu d'un bouton. */
  fermerMenu() {
    const menu = document.querySelector(".navMenu");
    if (menu) {
      menu.remove();
      return true;
    }
    return false;
  },

  /** Installe la zone des éléments ouverts et épinglés. */
  init() {
    const zone = $("#sideDyn");
    if (!zone) return;
    zone.addEventListener("contextmenu", evenement => {
      const bouton = evenement.target.closest(".boutonLateral[data-cle]");
      if (bouton) {
        evenement.preventDefault();
        this.menu(bouton, bouton.dataset.cle);
      }
    });
    document.addEventListener(
      "pointerdown",
      evenement => {
        if (!evenement.target.closest(".navMenu")) this.fermerMenu();
      },
      true
    );
    document.addEventListener(
      "keydown",
      evenement => {
        if (evenement.key === "Escape" && this.fermerMenu()) {
          evenement.stopPropagation();
          evenement.preventDefault();
          this._retour?.focus?.({ preventScroll: true });
        }
      },
      true
    );
    addEventListener("blur", () => this.fermerMenu());
    Crochets.sur("panneau:ouvert", () => this.etat());
    Crochets.sur("panneau:fermeture", () => setTimeout(() => this.etat(), 0));
    Crochets.sur("vue:affichee", () => this.etat());
    /* les applis épinglées ou récentes ne sont connues qu'une fois le dossier lu */
    const relire = async () => {
      for (const [prefixeSource, source] of Object.entries(this.SOURCES))
        if (source.relire && this.epingles().some(cle => cle.startsWith(prefixeSource))) await source.relire();
      this.rendre();
    };
    Crochets.sur("dossier:branche", relire);
    Crochets.sur("dossier:recharge", relire);
    Crochets.sur("rafraichir", () => this.rendre());
    Cadence.chaque(1, () => this.pastille(), { visible: true });
    this.rendre();
  },
};

/* la tuile du dock devant le titre d'une fenêtre : avant les autres abonnés (l'animation d'ouverture et le verre liquide
   la reprennent) */
Crochets.sur(
  "panneau:ouvert",
  (panneau, id, deja) => {
    if (deja) return;
    const tuile = Lanceur.tuilePanneau(id),
      icone = panneau.querySelector(".phead .pt svg.iconeSvg");
    if (tuile && icone) icone.outerHTML = tuile;
  },
  { ordre: -1 }
);

export { Lanceur };
