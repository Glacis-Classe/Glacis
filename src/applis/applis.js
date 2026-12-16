/* Explorer : l'écran « Apps » ouvert par « Explorer » dans la navigation de droite, dans toutes les versions.
   Onglets Applis, Outils, Sites web et Documents (et des dossiers de « documents » choisis : chaque onglet s'allume ou
   s'éteint dans les réglages du panneau), recherche dans tous les onglets allumés, grille d'icônes, ouverture et
   fermeture animées ; « Choisir » (onglets Applis et Outils) décoche ce qu'on ne veut pas voir, comme pour les tableaux et
   les rituels ; clic droit sur une icône : épingler au dock ou masquer.
   Couche : fonctions (applis/). Emploie outils/ (BoiteOutils, Outils, OUTILS, OutilsPerso : onglet Outils), documents/
     documents.js (extensions, Visionneuse), tableaux/ (Tableau, Lecture : ouvrir un tableau ou un texte à lire),
     et le socle (norm ; ModeRemplacant : pas de « Choisir » pendant le mode remplaçant, lu au socle). L'objet Applis
     est écrit en quatre fichiers (declarerPartie) : ce fichier (le panneau et ses onglets),
     applis-lancement.js (lire, lancer et afficher une appli), applis-pont.js (ce que l'appli demande à Glacis) et
     applis-reglages.js (les réglages du panneau).
   Données : préférences « applis » (onglets allumés, dossiers de documents, applis masquées : Applis.regler, seul point
     d'écriture ici) et « outilsMasques » (écrite par Outils) ; lit les sites enregistrés (préférence « liens ») ; le
     dernier onglet ouvert est retenu sur ce poste (clé du navigateur MC + « -applis-onglet »).
   Accroches : déclare la vue « appli » (titre dans la barre de menus, encre des tableaux) ; Panneaux.garderEchap ; deux
     sources du dock (Lanceur.declarerSource « a: » : les applis ouvertes ou épinglées, « e: » : un document par son
     chemin) ; écoute « dock:epingle » (marquer les tuiles épinglées) et « vue:affichee » (quitter la vue appli) ; écoute
     les messages de la page (le pont des applis : applis-pont.js). Appelé par demarrage/, accompagnement/ et
     journee/widgets-classe.js.
   Pourquoi ainsi : (1) la règle de recherche « mot par mot » (motsRecherche, rangRecherche) est rangée ici : Explorer
     ne doit pas employer l'assistant, qui s'en sert aussi (accompagnement/recherche.js) ;
     (2) l'objet est coupé en quatre fichiers : le panneau, le lancement, le pont, les réglages, chacun sous les
     1 000 lignes de code ; les trois derniers se chargent après celui-ci (build/modules.txt). */
import { DOSSIER_NOM, EDITION, MC, ModeRemplacant } from "../coeur/edition.js";
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc, html } from "../coeur/page.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerVue, vue } from "../coeur/vues.js";
import { iconeOutil } from "../coeur/icones-illustrees.js";
import { Mouv } from "../coeur/animations.js";
import { Lanceur } from "../coeur/lanceur.js";
import { creerSite, iconeLien, modeLien, ouvrirLien } from "../coeur/liens-barre.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { Panneaux } from "../coeur/panneaux.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { BoiteOutils, Outils, OUTILS } from "../outils/outils.js";
import { EXT_IMG, EXT_PDF, Visionneuse } from "../documents/documents.js";
import { Tableau } from "../tableaux/tableaux.js";
import { EXT_LECT, Lecture } from "../tableaux/lecture.js";

/* La règle de recherche d'Explorer, « mot par mot », dans n'importe quel ordre (« jeu sons » trouve « Jeu des sons ») :
   chaque mot tapé doit commencer un mot du nom, de la description ou des mots-clés ; à partir de 3 lettres, il peut
   aussi être au milieu d'un mot du nom. L'assistant s'en sert aussi (accompagnement/recherche.js : Recherche.mots,
   Recherche.rang). Rangée ici : Explorer ne doit pas employer l'assistant. */
/** Les mots d'une recherche, normalisés (sans accents ni majuscules). @param {string} saisie @returns {string[]} */
function motsRecherche(saisie) {
  return texteDeRecherche(saisie).split(" ").filter(Boolean);
}
/** Rang d'un élément : 0 = tous les mots dans le nom, 1 = une partie dans le nom, 2 = seulement ailleurs, -1 = absent.
 *  @param {{nom: string, desc?: string, mots?: string}} element @param {string[]} mots @returns {number} */
function rangRecherche(element, mots) {
  const nom = texteDeRecherche(element.nom),
    motsNom = nom.split(" "),
    motsDescription = texteDeRecherche([element.desc, element.mots].filter(Boolean).join(" ")).split(" ");
  let dansNom = 0;
  for (const mot of mots) {
    if (motsNom.some(motDuNom => motDuNom.startsWith(mot)) || (mot.length >= 3 && nom.includes(mot))) dansNom++;
    else if (!motsDescription.some(motDeDescription => motDeDescription.startsWith(mot))) return -1;
  }
  if (dansNom === mots.length) return 0;
  return dansNom ? 1 : 2;
}
/* Explorer : le champ de recherche, en haut */
const CHAMP_DE_RECHERCHE =
  `<input type="search" id="appliRecherche" autocomplete="off" spellcheck="false" placeholder="Rechercher" ` +
  `aria-label="Rechercher une appli, un outil, un site ou un document">`;
/* la sorte d'un document d'après son nom : tableau, PDF, image, Word, ou texte */
function sorteDuDocument(nomDuFichier) {
  if (/\.tableau\.json$/i.test(nomDuFichier)) return "tab";
  if (EXT_PDF.test(nomDuFichier)) return "pdf";
  if (EXT_IMG.test(nomDuFichier)) return "img";
  return /\.docx$/i.test(nomDuFichier) ? "word" : "texte";
}
/** Explorer : l'écran des applis, outils, sites et documents (panneau, onglets, recherche, grille). Écrit en quatre
 *  fichiers ; `Applis.ouvrir()` l'ouvre, `Applis.lancer(a)` lance une appli. */
const Applis = {
  /** Une partie de l'objet écrite dans un autre module (applis-lancement.js, applis-pont.js, applis-reglages.js) :
   *  elle ajoute ses membres ici, sans en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Applis.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  CLE_ONGLET: MC + "-applis-onglet",
  BASE: [
    { id: "marques", type: "marques", nom: "Marque-pages", icone: "marquePage" },
    { id: "applis", type: "applis", nom: "Applis", icone: "applis" },
    { id: "outils", type: "outils", nom: "Outils", icone: "outils" },
    { id: "sites", type: "sites", nom: "Sites web", icone: "globe" },
    { id: "documents", type: "documents", nom: "Documents", icone: "dossier" },
  ],
  ouvert: false,
  onglet: null,
  chemin: [],
  requete: "",
  reglage: null,
  choix: false,
  items: [],
  urls: [],
  liste: [],
  scene: null, // appli affichée : {a, cadre, url}
  scenes: [], // applis ouvertes (vivantes), dans l'ordre d'ouverture
  disponible() {
    return true;
  },
  /** Branche l'écoute des messages des applis et le retour de la vue « appli ». */
  init() {
    window.addEventListener("message", evenement => this.pontMessage(evenement));
    Crochets.sur("vue:affichee", (nouvelle, avant) => {
      if (avant === "appli" && nouvelle !== "appli") document.body.classList.remove("focus");
    });
  },

  /* ---------- réglages (prefs.applis, dans le dossier de la classe) ---------- */
  config() {
    const reglages = Prefs.lire().applis || {};
    const base = this.BASE.map(ongletBase => ({ ...ongletBase, actif: reglages.base?.[ongletBase.id] !== false }));
    const dossiers = (reglages.dossiers || [])
      .filter(dossier => Array.isArray(dossier.chemin) && dossier.chemin.length)
      .map(dossier => ({
        id: "d:" + dossier.chemin.join("/"),
        type: "dossier",
        chemin: dossier.chemin,
        nom: dossier.nom || dossier.chemin.at(-1),
        icone: "dossier",
        actif: dossier.actif !== false,
      }));
    const marquePages = Array.isArray(reglages.marquePages) ? reglages.marquePages : [];
    return { base, dossiers, masquees: reglages.masquees || [], marquePages };
  },
  /** Applique une modification aux réglages des applis et les enregistre. */
  regler(modification) {
    const reglagesApplis = Prefs.lire().applis || {};
    modification(reglagesApplis);
    Prefs.ecrire({ applis: reglagesApplis });
  },
  /** Les onglets affichés d'Explorer : les onglets de base allumés, puis les dossiers choisis, puis les onglets de
   *  fin. */
  onglets() {
    const configuration = this.config();
    return [
      ...configuration.base.filter(onglet => !onglet.fin),
      ...configuration.dossiers,
      ...configuration.base.filter(onglet => onglet.fin),
    ].filter(onglet => onglet.actif);
  },
  /** L'onglet d'Explorer gardé la dernière fois (« » si rien). */
  ongletRetenu() {
    try {
      return localStorage.getItem(this.CLE_ONGLET) || "";
    } catch {
      return "";
    }
  },
  /** Garde l'onglet d'Explorer choisi pour la prochaine ouverture. */
  retenirOnglet(id) {
    try {
      localStorage.setItem(this.CLE_ONGLET, id);
    } catch {
      // stockage plein ou refusé : l'onglet n'est pas retenu
    }
  },

  /* ---------- panneau ---------- */
  construire() {
    if ($("#applis")) return $("#applis");
    const fond = el(
      "div",
      { id: "applis", class: "apFond hidden", role: "dialog", "aria-modal": "true", "aria-label": "Explorer" },
      `
      <div class="apPanneau">
        <div class="apTete">
          <div class="apTitre">${svg("applis")}<span>Explorer</span></div>
          <div class="boutonsSegmentes apOnglets" id="appliOnglets" role="tablist" aria-label="Onglets"></div>
          <label class="apCherche">${svg("loupe")}${CHAMP_DE_RECHERCHE}</label>
          <div class="apBoutons">
            <button type="button" class="btnIc" id="apRegler" title="Choisir les onglets et les applis affichés" aria-label="Réglages d'Explorer" aria-pressed="false">${svg("rouage")}</button>
            <button type="button" class="btnIc" id="apAideB" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>
            <button type="button" class="apFermer" id="appliFermer" title="Fermer (Échap)" aria-label="Fermer">${svg("fermer")}</button>
          </div>
        </div>
        <div class="apCorps" id="apCorps"></div>
      </div>`
    );
    document.body.append(fond);
    fond.addEventListener("pointerdown", evenement => {
      if (evenement.target === fond) this.fermer();
    });
    $("#appliFermer", fond).onclick = () => this.fermer();
    $("#apRegler", fond).onclick = () => this.basculerReglages();
    /* le « ? » : une bulle numérotée par commande (coeur/aide-bulles.js), à la place des phrases d'aide sous la grille */
    const pan = $(".apPanneau", fond);
    $("#apAideB", fond).onclick = () =>
      $("#apAideB", fond).setAttribute("aria-pressed", String(AideBulles.basculer(pan, this.bulles())));
    pan.addEventListener("aide:retiree", () => $("#apAideB", fond).setAttribute("aria-pressed", "false"));
    const champ = $("#appliRecherche", fond);
    champ.addEventListener("input", () => {
      this.requete = champ.value.trim();
      this.rendre();
    });
    champ.addEventListener("keydown", evenement => {
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        this.items[0]?.ouvrir($("#apCorps .appliTuile"));
      }
    });
    fond.addEventListener("keydown", evenement => {
      if (evenement.key === "Escape" && !document.querySelector(".dlgFond")) {
        evenement.stopPropagation();
        evenement.preventDefault();
        if (this.requete) {
          champ.value = "";
          this.requete = "";
          this.rendre();
        } else this.fermer();
        return;
      }
      /* une lettre tapée hors d'un champ part dans la recherche */
      if (
        evenement.key.length === 1 &&
        !evenement.ctrlKey &&
        !evenement.metaKey &&
        !evenement.altKey &&
        !evenement.target.matches("input,textarea,select") &&
        !this.reglage &&
        evenement.key !== " "
      ) {
        evenement.stopPropagation();
        champ.focus();
      }
    });
    return fond;
  },
  /** Les bulles d'aide du « ? » : une phrase par commande visible. @returns {{sur: string, texte: string}[]} */
  bulles() {
    return [
      { sur: "#appliOnglets", texte: "Les onglets : applis, outils, sites web, documents." },
      { sur: ".apCherche", texte: "Cherche dans tous les onglets. Entrée ouvre le premier résultat." },
      { sur: "#apRegler", texte: "Choisir les onglets et les applis qui s'affichent." },
      {
        sur: ".appliTuile",
        texte: "Un clic ouvre. Un clic droit : la garder dans le dock, l'en retirer ou la masquer.",
      },
      {
        sur: "[data-choix]",
        texte: "Décocher ce qu'on ne veut pas voir : tout reste disponible, il suffit de le recocher.",
      },
    ];
  },
  basculer() {
    this.ouvert ? this.fermer() : this.ouvrir();
  },
  /** Ouvre Explorer : construit le panneau, choisit l'onglet et dessine son contenu avec l'animation d'ouverture. */
  async ouvrir() {
    if (!this.disponible()) return;
    const fond = this.construire();
    if (this.ouvert) return;
    this.ouvert = true;
    this.reglage = null;
    this.choix = false;
    this.requete = "";
    $("#appliRecherche", fond).value = "";
    const onglet = this.onglets(),
      memo = this.ongletRetenu();
    if (!onglet.some(onglet => onglet.id === this.onglet))
      this.onglet = onglet.find(onglet => onglet.id === memo)?.id || this.ongletParDefaut(onglet);
    fond.getAnimations({ subtree: true }).forEach(animation => animation.cancel()); // une fermeture encore en cours ne garde pas le panneau effacé
    fond.classList.remove("hidden");
    fond.classList.add("ouvert");
    this.allumerBouton();
    this._focusAvant = document.activeElement;
    await this.rendre(true);
    this.animerOuverture(fond);
    setTimeout(() => $("#appliRecherche", fond)?.focus({ preventScroll: true }), 30);
  },
  /** Ferme Explorer (avec animation), puis exécute « ensuite » ; rend le focus à ce qui l'avait. */
  fermer(ensuite) {
    const fond = $("#applis");
    if (!fond || !this.ouvert) return ensuite?.();
    this.ouvert = false;
    fond.classList.remove("ouvert");
    this.allumerBouton();
    /** Cache le panneau une fois la fermeture terminée et libère les adresses créées. */
    const fini = () => {
      if (!this.ouvert) {
        fond.classList.add("hidden");
        fond.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
        this.liberer();
      }
    };
    const anim = this.animerFermeture(fond);
    if (anim) anim.finished.then(fini, fini);
    else fini();
    if (ensuite) ensuite();
    else this._focusAvant?.focus?.({ preventScroll: true });
  },
  allumerBouton() {
    document.querySelector('#side [data-act="applis"]')?.classList.toggle("on", this.ouvert);
  },
  liberer() {
    this.urls.forEach(adresse => URL.revokeObjectURL(adresse));
    this.urls = [];
  },

  /* ---------- mouvements (coupés en mode léger et avec « réduire les animations ») ---------- */
  origine(panneau) {
    const bouton = document.querySelector('#side [data-act="applis"]'),
      rectPanneau = panneau.getBoundingClientRect();
    if (!bouton || !bouton.offsetParent || !rectPanneau.width) return "50% 45%";
    const rectBouton = bouton.getBoundingClientRect();
    return `${rectBouton.left + rectBouton.width / 2 - rectPanneau.left}px ${rectBouton.top + rectBouton.height / 2 - rectPanneau.top}px`;
  },
  /** Anime l'ouverture : le fond, puis le panneau qui sort du bouton des applis, puis les tuiles. */
  animerOuverture(fond) {
    if (Mouv.reduit()) return;
    const panneau = $(".apPanneau", fond);
    fond.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    panneau.style.transformOrigin = this.origine(panneau);
    panneau.animate(
      [
        { opacity: 0, transform: "scale(.6)", filter: "blur(8px)" },
        { opacity: 1, transform: "scale(1.018)", filter: "blur(0)", offset: 0.62 },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 480, easing: "cubic-bezier(.2,.8,.25,1)" }
    );
    this.animerTuiles(140);
  },
  /** Anime la fermeture ; rend l'animation du panneau (ou null si les animations sont coupées). */
  animerFermeture(fond) {
    if (Mouv.reduit()) return null;
    const panneau = $(".apPanneau", fond);
    panneau.style.transformOrigin = this.origine(panneau);
    fond.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230, easing: "ease-in", fill: "forwards" });
    return panneau.animate(
      [
        { opacity: 1, transform: "scale(1)", filter: "blur(0)" },
        { opacity: 0, transform: "scale(.72)", filter: "blur(6px)" },
      ],
      { duration: 230, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }
    );
  },
  /** Fait apparaître les tuiles une à une (les 40 premières), de gauche ou de droite selon le sens. */
  animerTuiles(attente = 0, sens = 0) {
    if (Mouv.reduit()) return;
    $("#apCorps")
      ?.querySelectorAll(".appliTuile")
      .forEach((tuile, i) => {
        if (i > 40) return;
        tuile.animate(
          [
            { opacity: 0, transform: `translate(${sens * 1.4}rem, .7rem) scale(.88)` },
            { opacity: 1, transform: "none" },
          ],
          { duration: 320, delay: attente + Math.min(i, 24) * 16, easing: Mouv.ressort, fill: "backwards" }
        );
      });
  },

  /* ---------- rendu ---------- */
  async rendre(premier) {
    const fond = $("#applis");
    if (!fond) return;
    const corps = $("#apCorps", fond),
      listeOnglets = this.onglets(),
      n = (this._n = (this._n || 0) + 1);
    $("#apRegler", fond).classList.toggle("on", !!this.reglage);
    $("#apRegler", fond).setAttribute("aria-pressed", String(!!this.reglage));
    fond.classList.toggle("reglage", !!this.reglage);
    if (this.reglage) return this.rendreReglages(corps);
    this.rendreOnglets(fond, listeOnglets);
    if (!listeOnglets.length) {
      corps.innerHTML = html`<div class="apVide">${html.brut(svg("rouage"))}<b>Aucun onglet affiché</b><span>Le rouage, en haut à droite, permet de les choisir.</span></div>`;
      return;
    }
    const { items, titre, onglet: onglet, choisissable } = await this.lireContenu(listeOnglets);
    if (n !== this._n) return; // une saisie plus récente a déjà redessiné
    this.liberer();
    this.items = items;
    const vide = this.requete ? `Rien ne correspond à « ${esc(this.requete)} ».` : this.messageVide();
    const barre = !choisissable || this.requete ? "" : this.barreDeChoixHtml(onglet);
    const icone = this.requete ? "loupe" : "applis";
    const contenu = items.length
      ? this.grilleHtml(items, onglet)
      : `<div class="apVide">${svg(icone)}<span>${vide}</span></div>`;
    corps.innerHTML = titre + contenu + barre;
    this.brancherTuiles(corps, items, choisissable);
    this.brancherMarquePages(corps, onglet);
    this.marquerEpingles();
  },
  /* sous la grille d'applis ou d'outils : « Choisir les … affichés » (et combien sont masqués), ou « Terminé » pendant le choix */
  barreDeChoixHtml(onglet) {
    const quoi = onglet?.type === "applis" ? "applis" : "outils";
    if (this.choix)
      return (
        `<div class="apChoix on"><span>${svg("coche")} Cochez les ${quoi} à afficher : un clic sur une icône la montre ou la masque.</span>` +
        `<button type="button" class="btn actionPrincipale" data-choix>Terminé</button></div>`
      );
    const nMasq = this.masquesDe(onglet.type).length;
    const pluriel = nMasq > 1 ? "s" : "";
    const masques = nMasq ? `<span class="small">${nMasq} masqué${pluriel}</span>` : "";
    return (
      `<div class="apChoix"><button type="button" class="btn mini" data-choix title="Décocher les ${quoi} à ne pas montrer (ils restent disponibles : il suffit de les recocher)">` +
      `${svg("rouage")}<span>Choisir les ${quoi} affichés</span></button>${masques}</div>`
    );
  },
  /* les onglets (contrôle segmenté : la pastille glisse, coeur/animations.js) */
  rendreOnglets(fond, onglets) {
    // un bouton par onglet ; l'infobulle d'un dossier donne son chemin dans « documents »
    const bouton = onglet => {
      const choisi = onglet.id === this.onglet && !this.requete;
      const infoBulle = onglet.type === "dossier" ? "documents › " + onglet.chemin.join(" › ") : onglet.nom;
      return html`<button type="button" class="btnIc apOngB${choisi ? " on" : ""}" role="tab" aria-selected="${choisi}" aria-label="${onglet.nom}"
        data-o="${onglet.id}" title="${infoBulle}">${html.brut(svg(onglet.icone))}<span>${onglet.nom}</span></button>`;
    };
    $("#appliOnglets", fond).innerHTML = html`${onglets.map(bouton)}`;
    $("#appliOnglets", fond)
      .querySelectorAll("[data-o]")
      .forEach(bouton => (bouton.onclick = () => this.choisirOnglet(bouton.dataset.o)));
  },
  /* le contenu de l'onglet choisi, ou les résultats de la recherche dans tous les onglets */
  async lireContenu(listeOnglets) {
    let items,
      titre = "";
    const onglet = this.requete ? null : listeOnglets.find(entree => entree.id === this.onglet) || listeOnglets[0];
    /* « Choisir » (onglets Applis et Outils) : tout est montré, une pastille dit ce qui est affiché */
    const choisissable =
      !!onglet && ["applis", "outils"].includes(onglet.type) && EDITION !== "remplacant" && !ModeRemplacant.actif();
    if (!choisissable) this.choix = false;
    try {
      if (this.requete) items = await this.chercher(this.requete, listeOnglets);
      else {
        this.onglet = onglet.id;
        items = await this.elements(onglet, this.choix);
        titre = this.fil(onglet);
      }
    } catch (e) {
      console.warn("applis", e);
      JournalErreurs.rattrapee(e, "applis : liste d'Explorer");
      items = [];
    }
    return { items, titre, onglet: onglet, choisissable };
  },
  /* ce qu'on fait sur la grille : ouvrir ou masquer une tuile, « Choisir », fil d'Ariane, clic droit */
  brancherTuiles(corps, items, choisissable) {
    corps.querySelectorAll(".appliTuile").forEach(
      tuile =>
        (tuile.onclick = () => {
          const element = this.items[+tuile.dataset.i];
          if (!element) return;
          if (this.choix && element.cle) {
            this.masquer(element.cle, !element.masque);
            return this.rendre();
          }
          if (!this.choix || element.nouveau) element.ouvrir(tuile);
        })
    );
    corps.querySelectorAll("[data-choix]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.choix = !this.choix;
          this.rendre();
        })
    );
    corps.querySelectorAll("[data-fil]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.chemin = this.chemin.slice(0, +bouton.dataset.fil);
          this.rendre().then(() => this.animerTuiles(0, -1));
        })
    );
    items.forEach((element, i) => element.vignette?.(corps.querySelector(`.appliTuile[data-i="${i}"] .apIcW`)));
    /* clic droit (ou touche Menu) sur ce qui s'épingle : le petit menu du dock (coeur/lanceur.js) */
    corps.oncontextmenu = evenement => {
      const tuile = evenement.target.closest(".appliTuile"),
        element = tuile && this.items[+tuile.dataset.i];
      if (element && Lanceur.epinglable(element.cle) && !this.choix) {
        evenement.preventDefault();
        Lanceur.menu(tuile, element.cle, {
          marquePage: this.optionMarquePage(element),
          masquer:
            choisissable && this.masquable(element.cle)
              ? () => {
                  this.masquer(element.cle, true);
                  this.rendre();
                }
              : null,
        });
      }
    };
  },
  /* une petite épingle sur les tuiles gardées dans le dock */
  marquerEpingles() {
    $("#apCorps")
      ?.querySelectorAll(".appliTuile")
      .forEach(tuile => {
        const element = this.items[+tuile.dataset.i],
          epingle = !!element && Lanceur.epinglable(element.cle) && Lanceur.epingle(element.cle),
          marque = tuile.querySelector(".apEpi");
        if (epingle && !marque)
          tuile.append(el("span", { class: "apEpi", title: "Gardé dans le dock" }, svg("epingle")));
        else if (!epingle && marque) marque.remove();
      });
  },
  /** Le message affiché quand l'onglet n'a rien à montrer. */
  messageVide() {
    const onglet = this.onglets().find(onglet => onglet.id === this.onglet);
    if (!Store.dir && !["outils", "sites", "applis", "marques"].includes(onglet?.type))
      return "Le dossier « " + DOSSIER_NOM + " » n'est pas connecté.";
    return (
      {
        marques: "Aucun marque-page : le ruban d'une icône la garde ici.",
        applis: "Aucune appli affichée : « Choisir les applis affichées » permet de les retrouver.",
        outils: "Aucun outil affiché.",
        sites: "Aucun site enregistré : le bouton « Nouveau site » en crée un.",
        documents: "Ce dossier est vide.",
        dossier: "Ce dossier est vide.",
      }[onglet?.type] || ""
    );
  },
  /** Le fil d'Ariane des documents (dossiers ouverts), ou rien si on est à la racine. */
  fil(onglet) {
    if (!["documents", "dossier"].includes(onglet.type) || !this.chemin.length) return "";
    const racine = onglet.type === "dossier" ? onglet.nom : "Documents";
    const etape = (nomDossier, i) =>
      `<span>›</span><button type="button" data-fil="${i + 1}">${esc(nomDossier)}</button>`;
    return `<div class="apFil"><button type="button" data-fil="0">${svg("dossier")}${esc(racine)}</button>${this.chemin.map(etape).join("")}</div>`;
  },
  /** Change d'onglet : efface la recherche, retient l'onglet et redessine avec un glissement dans le sens du
   *  changement. */
  choisirOnglet(id) {
    if (this.requete) {
      this.requete = "";
      $("#appliRecherche").value = "";
    }
    const onglet = this.onglets(),
      i = onglet.findIndex(onglet => onglet.id === id),
      j = onglet.findIndex(onglet => onglet.id === this.onglet);
    this.onglet = id;
    this.chemin = [];
    this.retenirOnglet(id);
    this.rendre().then(() => this.animerTuiles(0, Math.sign(i - j)));
  },

  /* ---------- contenu des onglets ---------- */
  /* masquer ou remontrer un outil (« o:… », « p:… ») ou une appli (« a:… ») : prefs.outilsMasques, prefs.applis.masquees */
  masquable(cle) {
    return /^[opa]:/.test(String(cle || ""));
  },
  masquesDe(type) {
    return type === "applis" ? this.config().masquees : Outils.masques();
  },
  /** Masque ou remontre un outil ou une appli (réglage gardé dans les préférences). */
  masquer(cle, oui) {
    const cleTexte = String(cle),
      id = cleTexte.startsWith("o:") || cleTexte.startsWith("a:") ? cleTexte.slice(2) : cleTexte; // les outils-images gardent leur « p: »
    if (cleTexte.startsWith("a:"))
      this.regler(x => {
        const ensemble = new Set(x.masquees || []);
        oui ? ensemble.add(id) : ensemble.delete(id);
        x.masquees = [...ensemble];
      });
    else Outils.masquerOutil(id, oui);
    BoiteOutils.rafraichir();
  },
  /** Les éléments d'un onglet : applis, outils, sites, documents ou dossier. */
  async elements(onglet, tout = false) {
    if (onglet.type === "marques") return this.elementsMarquePages();
    if (onglet.type === "applis") return this.elementsApplis(tout);
    if (onglet.type === "outils") return this.elementsOutils(tout);
    if (onglet.type === "sites") return this.elementsSites();
    if (onglet.type === "documents") return this.elementsDocs(this.chemin);
    if (onglet.type === "dossier") return this.elementsDocs([...onglet.chemin, ...this.chemin]);
    return [];
  },
  /** Cherche dans tous les onglets : les éléments dont les mots correspondent, les meilleurs d'abord (120 au plus). */
  async chercher(texte, listeOnglets) {
    const mots = motsRecherche(texte),
      out = [];
    for (const onglet of listeOnglets) {
      if (onglet.type === "marques") continue; // ses éléments sont déjà dans leurs onglets
      const chemin = onglet.type === "dossier" ? onglet.chemin : [];
      // un dossier illisible ne donne aucun élément
      const trouves = await (
        onglet.type === "documents" || onglet.type === "dossier" ? this.elementsDocs(chemin, 3) : this.elements(onglet)
      ).catch(() => []);
      for (const element of trouves) {
        if (element.nouveau) continue;
        const rangTrouve = this.rang(element, mots);
        if (rangTrouve >= 0) out.push({ ...element, etiquette: onglet.nom, rang: rangTrouve });
      }
    }
    /* ce qui est trouvé dans le nom passe avant ce qui l'est seulement dans la description (tri stable : onglets, puis ordre alphabétique) */
    out.sort((premier, second) => premier.rang - second.rang);
    /* un même document trouvé dans « Documents » et dans un de ses dossiers n'apparaît qu'une fois */
    const vus = new Set();
    return out.filter(element => !element.cle || (vus.has(element.cle) ? false : vus.add(element.cle))).slice(0, 120);
  },
  /* la règle « mot par mot » est celle du moteur commun (accompagnement/recherche.js), partagé avec l'assistant */
  rang(element, mots) {
    return rangRecherche(element, mots);
  },
  /* les fonctions de Glacis (Élèves, Préparer, Résultats… : ce qui peut quitter le dock, coeur/lanceur.js) : rangées
     avec les applis depuis le 20 novembre 2026 (« on va simplifier » : plus d'onglet Fonctions) ; elles ne se masquent pas */
  elementsFonctions() {
    return Lanceur.fonctions().map(fonction => ({
      cle: fonction.cle,
      nom: fonction.nom,
      desc: fonction.desc,
      icone: Lanceur.element(fonction.cle).tuile,
      ouvrir: () => this.fermer(() => fonction.ouvrir()),
    }));
  },
  async elementsApplis(tout = false) {
    return [...(await this.applisSeules(tout)), ...(tout ? [] : this.elementsFonctions())];
  },
  /** Les applis du dossier et les applis intégrées, sous forme d'éléments à afficher (les masquées seulement si «
   *  tout »). */
  async applisSeules(tout = false) {
    const masquees = this.config().masquees;
    return (await this.lireApplis())
      .filter(appli => tout || !masquees.includes(appli.id))
      .map(appli => ({
        cle: "a:" + appli.id,
        nom: appli.nom,
        desc: appli.description || "Appli",
        icone: this.iconeAppli(appli),
        masque: masquees.includes(appli.id),
        etiquette: this.scenes.some(scene => scene.appli.id === appli.id) ? "Ouverte" : "",
        /** Dessine l'icône de l'appli : son image si elle en a une. */
        vignette: async zoneIcone => {
          const adresse = await this.imageAppli(appli);
          if (adresse && zoneIcone?.isConnected)
            $(".vignetteAppli", zoneIcone)?.replaceWith(
              el("span", { class: "vignetteAppli apImg" }, `<img src="${adresse}" alt="">`)
            );
        },
        ouvrir: tuile => this.lancer(appli, tuile),
      }));
  },
  /** Les outils (et les outils-images) sous forme d'éléments à afficher, puis « Nouvel outil ». */
  elementsOutils(tout = false) {
    const masques = Outils.masques(),
      quitter = suite => () => this.fermer(suite);
    const elements = [
      ...OUTILS.filter(outil => tout || !masques.includes(outil.id)).map(outil => ({
        cle: "o:" + outil.id,
        nom: outil.nom,
        desc: outil.desc,
        icone: iconeOutil(outil.id, outil.icone),
        masque: masques.includes(outil.id),
        ouvrir: quitter(() => outil.ouvrir()),
      })),
      ...OutilsPerso.liste()
        .filter(outil => tout || !masques.includes("p:" + outil.id))
        .map(outil => ({
          cle: "p:" + outil.id,
          nom: outil.nom,
          desc: outil.desc || "Image",
          icone: iconeOutil("p:" + outil.id, outil.icone),
          masque: masques.includes("p:" + outil.id),
          ouvrir: quitter(() => OutilsPerso.ouvrir(outil.id)),
        })),
    ];
    /* « Nouvel outil » (une image à montrer) : la boîte à outils et Explorer le proposent (pas en remplacement) */
    if (EDITION !== "remplacant" && !ModeRemplacant.actif())
      elements.push({
        nouveau: true,
        nom: "Nouvel outil",
        desc: "Créer un outil à partir d'une image (affiche, carte, modèle…)",
        icone: `<span class="vignetteAppli apNouveau">${svg("ajouter")}</span>`,
        ouvrir: () => this.fermer(() => OutilsPerso.editer(null)),
      });
    return elements;
  },
  /* les sites enregistrés (gardés dans le dock par « s:adresse »), puis « Nouveau site » (14 novembre 2026 ; pas en remplacement) */
  elementsSites() {
    const sites = (Prefs.lire().liens || [])
      .filter(lien => lien?.url)
      .map(lien => ({
        cle: "s:" + lien.url,
        nom: lien.nom || lien.url,
        desc: lien.url + (modeLien(lien) === "navigateur" ? " · s'ouvre dans le navigateur" : ""),
        icone: `<span class="vignetteAppli apSite${lien.couleur ? " plein" : ""}">${iconeLien(lien, "iconeSvg iconeLienSiteWeb")}</span>`,
        ouvrir: () => this.fermer(() => ouvrirLien(lien)),
      }));
    if (EDITION !== "remplacant" && !ModeRemplacant.actif())
      sites.push({
        nouveau: true,
        nom: "Nouveau site",
        desc: "Enregistrer un site : son adresse, son nom, et où il s'ouvre (le navigateur par défaut)",
        icone: `<span class="vignetteAppli apNouveau">${svg("ajouter")}</span>`,
        ouvrir: async () => {
          if (await creerSite()) this.rendre();
        },
      });
    return sites;
  },
  /* documents d'un dossier de « documents » ; prof > 0 : aussi ceux des sous-dossiers (recherche) */
  async elementsDocs(chemin, prof = 0) {
    if (!Store.dir) return [];
    let dossierDocs;
    try {
      dossierDocs = await Store.sousDossier(["documents", ...chemin], false);
    } catch {
      return [];
    }
    const { dossiers, fichiers } = await this.contenuDuDossier(dossierDocs);
    const liste = fichiers.filter(
      fichier => !/\.tableau\.json$/i.test(fichier.nom) && !/\.(odt|txt|md)$/i.test(fichier.nom)
    );
    const out = [];
    if (!prof) for (const x of dossiers) out.push(this.elementDossier(chemin, x));
    for (const x of fichiers) out.push(this.elementDoc(chemin, x, liste));
    if (prof > 0) for (const x of dossiers) out.push(...(await this.elementsDocs([...chemin, x.nom], prof - 1)));
    return out;
  },
  /* les sous-dossiers et les documents que montre Explorer (images, PDF, textes à lire, tableaux), chacun par nom */
  async contenuDuDossier(dossierDocs) {
    const dossiers = [],
      fichiers = [];
    for await (const [nom, h] of dossierDocs.entries()) {
      if (nom.startsWith(".")) continue;
      if (h.kind === "directory") dossiers.push({ nom, h });
      else if (EXT_IMG.test(nom) || EXT_PDF.test(nom) || EXT_LECT.test(nom) || /\.tableau\.json$/i.test(nom))
        fichiers.push({ nom, h });
    }
    const tri = (premier, second) => premier.nom.localeCompare(second.nom, "fr", { numeric: true });
    dossiers.sort(tri);
    fichiers.sort(tri);
    return { dossiers, fichiers };
  },
  /* la tuile d'un sous-dossier : un clic l'ouvre, les tuiles glissent vers la gauche */
  elementDossier(chemin, x) {
    return {
      cle: "d:" + [...chemin, x.nom].join("/"),
      nom: x.nom,
      desc: "Dossier",
      icone: `<span class="vignetteAppli apDossier">${svg("dossier")}</span>`,
      ouvrir: () => {
        this.chemin.push(x.nom);
        this.rendre().then(() => this.animerTuiles(0, 1));
      },
    };
  },
  /* la sorte d'un document et la marque de sa tuile (Explorer et dock) */
  sorteDoc(n) {
    const sorte = sorteDuDocument(n);
    return {
      sorte,
      marque: {
        tab: svg("tableau"),
        pdf: "<b>PDF</b>",
        img: svg("image"),
        word: "<b>W</b>",
        texte: `<b>${esc((n.match(/\.([a-z0-9]+)$/i)?.[1] || "txt").toUpperCase())}</b>`,
      }[sorte],
    };
  },
  nomDoc(n) {
    return n.replace(/\.tableau\.json$/i, "").replace(/\.[^.]+$/, "");
  },
  /* un document se garde dans le dock sous la clé « e:chemin/nom » (chemin depuis « documents » ; 14 novembre 2026) */
  elementDoc(chemin, x, liste) {
    const n = x.nom,
      { sorte, marque } = this.sorteDoc(n);
    return {
      cle: "e:" + [...chemin, n].join("/"),
      nom: this.nomDoc(n),
      desc: [...chemin, n].join(" › "),
      icone: `<span class="vignetteAppli apDoc ${sorte}">${marque}</span>`,
      vignette:
        sorte === "img"
          ? async zoneIcone => {
              // photo illisible : la vignette reste
              const adresse = await x.h.getFile().then(URL.createObjectURL, () => null);
              if (!adresse) return;
              this.urls.push(adresse);
              if (zoneIcone?.isConnected)
                $(".vignetteAppli", zoneIcone).outerHTML =
                  html`<span class="vignetteAppli apImg apPhoto"><img src="${adresse}" alt=""></span>`;
            }
          : null,
      ouvrir: () => this.fermer(() => this.ouvrirDoc(chemin, n, x.h, liste)),
    };
  },
  /* ouvrir un document : un tableau enregistré revient au tableau, un texte dans Lecture, le reste dans la visionneuse */
  async ouvrirDoc(chemin, n, h, liste) {
    try {
      if (/\.tableau\.json$/i.test(n)) {
        Tableau.restaurer(JSON.parse(await (await h.getFile()).text()));
        return;
      }
      if (/\.(odt|txt|md)$/i.test(n)) {
        Lecture.ouvrirDoc([...chemin], n);
        return;
      }
      Visionneuse.retablir({ dossier: [...chemin] });
      Visionneuse.ouvrirFichier(await h.getFile(), liste, n);
    } catch (e) {
      toast("Impossible d'ouvrir ce document : " + esc(e.message), "warn");
    }
  },
  /* depuis le dock : retrouver le fichier par son chemin (il a pu être déplacé ou supprimé) */
  async ouvrirDocChemin(cheminTexte) {
    const parts = String(cheminTexte).split("/").filter(Boolean),
      n = parts.pop();
    if (!Store.dir) return toast("Le dossier « " + DOSSIER_NOM + " » n'est pas connecté.", "warn");
    let dossierDocs, h;
    try {
      dossierDocs = await Store.sousDossier(["documents", ...parts], false);
      h = await dossierDocs.getFileHandle(n);
    } catch (e) {
      return toast(
        `« ${esc(this.nomDoc(n || ""))} » n'est plus dans documents${parts.length ? " › " + esc(parts.join(" › ")) : ""} : clic droit sur sa tuile pour la retirer du dock.`,
        "warn"
      );
    }
    const liste = [];
    try {
      for await (const [nom, x] of dossierDocs.entries())
        if (
          x.kind === "file" &&
          !nom.startsWith(".") &&
          (EXT_IMG.test(nom) || EXT_PDF.test(nom) || /\.docx$/i.test(nom))
        )
          liste.push({ nom, h: x });
    } catch (e) {
      JournalErreurs.rattrapee(e, "Applis.ouvrirDocChemin");
    }
    liste.sort((premier, second) => premier.nom.localeCompare(second.nom, "fr", { numeric: true }));
    return this.ouvrirDoc(parts, n, h, liste);
  },
};
Applis.init();

declarerVue("appli", {
  titre: () => Applis.scene?.appli.nom, // son nom dans la barre de menus (coeur/acces-rapides.js)
  encre: () => Applis.scene && "appli|" + (Applis.scene.appli?.id || Applis.scene.appli?.nom || ""), // tableaux/surcouche.js
});

Panneaux.garderEchap(() => Applis.ouvert);

/* les applis et les documents dans le dock (coeur/lanceur.js) : clés « a:… » et « e:… » */
Lanceur.declarerSource("a:", {
  /** Un appli pour le dock : sa tuile, son image et sa façon de s'ouvrir. */
  element(id, cle) {
    const appli = Applis.liste.find(entree => entree.id === id);
    if (!appli) return null;
    return {
      cle,
      act: "appli:" + id,
      vue: true,
      nom: appli.nom,
      tuile: Applis.iconeAppli(appli).replace("vignetteAppli apLettres", "navLettres"),
      image: () => Lanceur.image(appli),
      ouvrir: () => Applis.lancer(appli),
    };
  },
  ouvertes: () => Applis.scenes.map(scene => "a:" + scene.appli.id),
  affiche: id => vue === "appli" && Applis.scene?.appli.id === id,
  vivante: id => Applis.ouverte(id),
  quitter(id) {
    Applis.quitterScene(true, id);
    if ($("#applis.ouvert")) Applis.rendre();
  },
  relire: () => Applis.lireApplis(),
});
/* un document : retrouvé par son chemin à l'ouverture (déplacé ou supprimé : un message le dit) */
Lanceur.declarerSource("e:", {
  /** Un document pour le dock : sa tuile, son nom, son chemin et sa façon de s'ouvrir. */
  element(id, cle) {
    const n = id.split("/").pop();
    if (!n) return null;
    const { sorte, marque } = Applis.sorteDoc(n);
    return {
      cle,
      act: "doc:" + id,
      nom: Applis.nomDoc(n),
      desc: "documents › " + id.split("/").join(" › "),
      tuile: `<span class="navDoc apDoc ${sorte}">${marque}</span>`,
      ouvrir: () => Applis.ouvrirDocChemin(id),
    };
  },
});
/* une tuile épinglée ou retirée depuis le petit menu du dock : Explorer ouvert met à jour ses épingles */
Crochets.sur("dock:epingle", () => {
  if ($("#applis.ouvert")) Applis.marquerEpingles();
});

export { motsRecherche, rangRecherche, Applis };
