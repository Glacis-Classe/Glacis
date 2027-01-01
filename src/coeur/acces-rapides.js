/* =====================================================================
   BARRE DE MENUS, en haut de l'écran. Elle remplace les languettes « Accès rapides » du 4 novembre 2026, leur poignée et leur survol.
   · toujours visible, sur tous les écrans (sauf en plein écran de travail : il ne reste que l'heure) ;
   · à gauche (#barreGauche) : le nom de l'écran, ou les onglets de l'écran affiché quand il en donne
     (Tableaux et Rituels : coeur/onglets.js les y pose avec leur menu « Séances ») ;
   · à droite : la pastille « en ce moment → ensuite » (journee/rendu.js), les accès rapides en icônes
     (rappels, présents, cantine, documents, sites ; message et verrou de l'édition remplaçant),
     la date courte et l'heure.
   Les boutons gardent leurs identifiants, actions et raccourcis (#date, #chipPresents, #chipDocs…).
   Quand la place manque, la barre se resserre par paliers (ajuster) : noms courts des onglets et pastille
   réduite à l'activité en cours (.barreResserree), puis seul l'onglet affiché garde son nom (.barreTresResserree), puis
   la pastille et la date s'effacent (.barreEtroite : tablette ou fenêtre étroite).
   Le nom « AccesRapides » est gardé pour les modules qui s'en servent (navigation, assistant, visites).
   =====================================================================
   Couche : socle (coeur/). Emploie les sites (liens-barre.js) et les vues ; employé par la navigation, les onglets et
     les écrans qui posent leurs onglets dans la barre.
   Données : aucune.
   Accroches : écoute « vue:affichee » (nom de l'écran). */
import { Crochets } from "./crochets.js";
import { Sites, SitesBarre } from "./liens-barre.js";
import { $ } from "./page.js";
import { titreDeVue, vue } from "./vues.js";

/** Ce que la barre de menus offre aux autres modules (décrit un par un plus bas).
 *  @typedef {{ouvert: boolean, proprio: string|null, _imageAnimation: number, _ro?: ResizeObserver,
 *    NOMS: Record<string, string>, survolPossible: () => boolean, init: () => void, suivre: (element: Element) => void,
 *    poser: (rang: HTMLElement, nomVue: string) => void, rang: (nomVue: string) => ?ElementDePage, liberer: () => void,
 *    ecran: (nomVue: string) => void, demander: () => void, ajuster: () => void, ouvrir: () => void,
 *    fermerBientot: () => void, fermer: () => void}} MembresDesAccesRapides */

/** La barre de menus en haut de l'écran : le nom ou les onglets de l'écran affiché (poser), les accès rapides à droite.
 *  @type {MembresDesAccesRapides & ThisType<MembresDesAccesRapides>} */
const AccesRapides = {
  ouvert: true,
  proprio: null,
  _imageAnimation: 0,
  NOMS: {
    journee: "Accueil",
    tab: "Tableaux",
    rit: "Rituels",
    prep: "Préparer",
    atelier: "Atelier",
    res: "Résultats",
    doc: "Documents",
    visu: "Au tableau",
    site: "Sites internet",
    appli: "Explorer",
    auto: "Autonomie",
    cal: "Calendrier",
  },
  survolPossible: () => matchMedia("(hover: hover) and (pointer: fine)").matches,
  /** Prépare les accès rapides de la barre. */
  init() {
    const top = $("#top");
    if (!top || top.dataset.pret) return;
    top.dataset.pret = "1";
    top.setAttribute("aria-label", "Barre de menus");
    addEventListener("resize", () => this.demander());
    /* un bouton qui change de taille (présents, cantine, pastille, date) : la barre se réajuste */
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => this.demander());
      [...top.children].forEach(
        enfant => enfant.id !== "barreGauche" && /** @type {ResizeObserver} */ (this._ro).observe(enfant)
      );
    }
    document.fonts?.ready?.then(() => this.demander());
    Crochets.sur("vue:affichee", nomVue => this.ecran(nomVue));
    this.ecran(typeof vue === "string" ? vue : "journee");
  },
  /** Un bouton ajouté après coup dans la barre (la pastille) est suivi lui aussi. @param {Element} x */
  suivre(x) {
    this._ro?.observe(x);
    this.demander();
  },
  /** Les onglets d'un écran (v : "vueDesTableaux", "vueRituels", "vPrep" ou "vueResultats") prennent la place du nom de
   *  l'écran. @param {HTMLElement} rang @param {string} nomVue */
  poser(rang, nomVue) {
    const gauche = $("#barreGauche");
    if (!gauche) return;
    gauche.querySelectorAll(":scope > .rangeeDeBarre").forEach(rang => rang.remove());
    this.proprio = nomVue;
    gauche.append(rang);
    gauche.classList.add("avecOnglets");
    this._ro?.observe(rang);
    this.ajuster();
  },
  /** La rangée d'onglets posée par cet écran (null si un autre écran occupe la barre). @param {string} nomVue */
  rang(nomVue) {
    return this.proprio === nomVue ? $("#barreGauche > .rangeeDeBarre") : null;
  },
  /** Libère la place des accès rapides. */
  liberer() {
    const gauche = $("#barreGauche");
    gauche?.querySelectorAll(":scope > .rangeeDeBarre").forEach(rang => rang.remove());
    gauche?.classList.remove("avecOnglets");
    this.proprio = null;
  },
  /** Après un changement d'écran : son nom, et plus d'onglets s'il n'en a pas. @param {string} nomVue */
  ecran(nomVue) {
    const attendu =
      /** @type {Record<string, string>} */ ({
        tab: "vueDesTableaux",
        rit: "vueRituels",
        prep: "vuePreparer",
        res: "vueResultats",
        appli: "vueApplis",
      })[nomVue] || null;
    if (this.proprio !== attendu) this.liberer();
    const e = $("#bmEcran");
    if (e)
      e.textContent =
        (nomVue === "site" && Sites.courant?.nom) ||
        (nomVue === "appli" && titreDeVue("appli")) ||
        this.NOMS[nomVue] ||
        "";
    this.demander();
  },
  demander() {
    cancelAnimationFrame(this._imageAnimation);
    this._imageAnimation = requestAnimationFrame(() => this.ajuster());
  },
  /* la barre se resserre par paliers tant que sa partie gauche déborde */
  ajuster() {
    const top = $("#top"),
      gauche = $("#barreGauche");
    if (!top || !gauche) return;
    const paliers = ["barreResserree", "barreTresResserree", "barreEtroite"];
    top.classList.remove(...paliers);
    for (const palier of paliers) {
      if (gauche.scrollWidth <= gauche.clientWidth + 1) return;
      top.classList.add(palier);
    }
  },
  /* gardés pour les modules qui ouvraient ou fermaient les anciennes languettes : la barre est toujours là */
  ouvrir() {},
  fermerBientot() {},
  fermer() {
    if (SitesBarre.ouvert?.()) SitesBarre.fermer();
  },
};
AccesRapides.init();

export { AccesRapides };
