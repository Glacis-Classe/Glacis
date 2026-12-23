/* Tableaux, tableau avec lignages : la feuille de cahier (A5, A4) à l'échelle et centrée, la bande d'en-tête et la
   reliure, l'écart des lignes (réglure réelle sur une feuille, curseur sinon), la barre d'options (support, réglure,
   taille, page, marge, niveau d'écriture).
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages du tableau avec lignages (prefs.tableau.lignes, par Tableau.regler) ; le niveau
     d'écriture se règle dans Ecriture (coeur/ecriture-cursive.js).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : sorti de tableaux.js pour tenir son plafond de taille (docs/REGLES_DU_CODE.md § 2), sans rien
     changer ; typé en mode strict dès sa naissance. */
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { $, el, elementExige, esc, html } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { FEUILLES, Tableau } from "./tableaux.js";

/** lignes d'écriture : réglure (mm entre deux lignes principales) et supports (feuille de cahier)
 *  @type {Object<string, {nom: string, interligneEnMillimetres: number, cls: string}>} */
const LIGNAGES = {
  seyes2: { nom: "Seyès (interligne 2 mm)", interligneEnMillimetres: 8, cls: "" },
  seyes25: { nom: "Seyès 2,5 mm", interligneEnMillimetres: 10, cls: "" },
  seyes3: { nom: "Seyès 3 mm (CP)", interligneEnMillimetres: 12, cls: "" },
  simple: { nom: "Lignes simples", interligneEnMillimetres: 9, cls: "lignageSimple" },
  carreaux: { nom: "Petits carreaux (5 mm)", interligneEnMillimetres: 20, cls: "lignageCarreaux" },
  uni: { nom: "Uni (sans lignes)", interligneEnMillimetres: 8, cls: "lignageSansLignes" },
};
/** Avec une feuille : la page de gauche ou de droite d'un cahier ouvert (la reliure de l'autre côté).
 *  @param {ReglagesDuTableau} reglages @returns {string} */
function pageDuCahierHtml(reglages) {
  if (!reglages.lignes.feuille) return "";
  return `<span class="numerationGroupeReglage"><span class="libelleReglage">Page</span><span class="boutonsSegmentes">${[
    ["gauche", "de gauche"],
    ["droite", "de droite"],
  ]
    .map(
      ([cle, libelle]) =>
        `<button class="btn${(reglages.lignes.cote || "droite") === cle ? " on" : ""}" ` +
        `data-cote="${cle}" ` +
        `title="Page ${esc(libelle)} d'un cahier ouvert : la reliure est ${cle === "gauche" ? "à droite" : "à gauche"}">${esc(libelle)}</button>`
    )
    .join("")}</span></span>`;
}
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas) ; _roZ : l'observateur de la taille de la
 *  zone (et la zone observée) ; _mmPx : pixels par millimètre de papier.
 *  @typedef {{placerFeuille: (reglages: ReglagesDuTableau, fond: HTMLElement) => void,
 *    _roZ?: ResizeObserver & {z?: HTMLElement}, _mmPx?: number, enTete: (reglages: ReglagesDuTableau) => number,
 *    lsRem: (reglages: ReglagesDuTableau) => number,
 *    fondLignes: (reglages: ReglagesDuTableau, fond: HTMLElement) => void,
 *    optionsLignes: (conteneur: HTMLElement, reglages: ReglagesDuTableau) => void}} MembresDeLaFeuille */
/** La feuille et la barre du tableau avec lignages (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDeLaFeuille & ThisType<TableauEntier>} */ ({
    /* ----- lignes d'écriture : feuille de cahier (A5, A4) à l'échelle, centrée sur le tableau ----- */
    placerFeuille(reglages, fond) {
      // feuille : un cahier ou une page à dimensions réelles (FEUILLES) ; sans elle, le fond occupe toute la zone
      const zone = $("#tableauZone"),
        feuille = FEUILLES[reglages.lignes.feuille];
      zone?.classList.toggle("avecFeuille", !!feuille);
      ["left", "top", "width", "height", "inset"].forEach(propriete => fond.style.removeProperty(propriete));
      fond.classList.toggle("feuille", !!feuille);
      if (!feuille || !zone) return;
      // zone pas encore mise en page (moins de 60 px de haut) : on réessaie à l'image suivante
      if (zone.clientHeight < 60) {
        requestAnimationFrame(() => {
          if (vue === "tab") this.fond(this.prefs());
        });
        return;
      }
      // quand la zone change de taille (de 2 px ou plus), la feuille est recalculée ; un seul observateur par zone
      if (!this._roZ || this._roZ.z !== zone) {
        this._roZ?.disconnect();
        let hauteurDepart = zone.clientHeight,
          largeurDepart = zone.clientWidth;
        this._roZ = new ResizeObserver(() => {
          if (Math.abs(zone.clientHeight - hauteurDepart) < 2 && Math.abs(zone.clientWidth - largeurDepart) < 2) return;
          hauteurDepart = zone.clientHeight;
          largeurDepart = zone.clientWidth;
          const reglagesApres = this.prefs();
          if (vue === "tab" && reglagesApres.type === "lignes" && FEUILLES[reglagesApres.lignes.feuille])
            requestAnimationFrame(() => this.fond(this.prefs()));
        });
        this._roZ.z = zone;
        this._roZ.observe(zone);
      }
      // la feuille est agrandie au maximum dans la zone (marge de 16 px), sans déformation, et centrée
      const marge = 16,
        hauteurUtile = zone.clientHeight - 2 * marge,
        largeurUtile = zone.clientWidth - 2 * marge,
        k = Math.min(hauteurUtile / feuille.h, largeurUtile / feuille.w),
        w = feuille.w * k,
        h = feuille.h * k;
      Object.assign(fond.style, {
        inset: "auto",
        left: (zone.clientWidth - w) / 2 + "px",
        top: (zone.clientHeight - h) / 2 + "px",
        width: w + "px",
        height: h + "px",
      });
      // k : pixels par millimètre de papier, gardé pour convertir des tailles réelles
      this._mmPx = k;
    },
    /* hauteur (px) de la bande d'en-tête d'une feuille, sans lignes horizontales : un nombre entier de carreaux, environ 8 % de la page */
    enTete(reglages) {
      const feuille = FEUILLES[reglages.lignes.feuille],
        lignage = LIGNAGES[reglages.lignes.lignage] || LIGNAGES.seyes2;
      if (!feuille || !this._mmPx) return 0;
      const pas =
        lignage.interligneEnMillimetres === 0 || reglages.lignes.lignage === "uni"
          ? 8
          : lignage.interligneEnMillimetres;
      return Math.max(1, Math.round((feuille.h * 0.08) / pas)) * pas * this._mmPx;
    },
    /* écart entre deux lignes principales, en rem : réglure réelle sur une feuille, curseur sinon */
    lsRem(reglages) {
      const feuille = FEUILLES[reglages.lignes.feuille],
        lignage = LIGNAGES[reglages.lignes.lignage] || LIGNAGES.seyes2;
      if (!feuille) return reglages.lignes.taille;
      const zone = $("#tableauZone"),
        rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      if (!zone) return reglages.lignes.taille;
      const k = Math.min((zone.clientHeight - 32) / feuille.h, (zone.clientWidth - 32) / feuille.w);
      return (lignage.interligneEnMillimetres * k) / rem;
    },
    /* tableau avec lignages : réglure, marge ; sur une feuille (A5, A4) : bande d'en-tête comme sur un vrai cahier, puis les
     lignes jusqu'en bas, et la reliure du côté choisi */
    fondLignes(reglages, fond) {
      this.placerFeuille(reglages, fond);
      fond.style.setProperty("--ls", this.lsRem(reglages) + "rem");
      fond.classList.toggle("sansMarge", !reglages.lignes.marge);
      const lignage = LIGNAGES[reglages.lignes.lignage] || LIGNAGES.seyes2;
      if (lignage.cls) fond.classList.add(lignage.cls);
      /* sur une feuille : bande d'en-tête comme sur un vrai cahier, puis les lignes jusqu'en bas ; la reliure du côté choisi */
      if (FEUILLES[reglages.lignes.feuille]) {
        const tete = this.enTete(reglages);
        fond.style.backgroundPosition = `0 ${tete}px`;
        const aGauche = reglages.lignes.cote === "gauche";
        fond.classList.add(aGauche ? "pageGauche" : "pageDroite");
        fond.append(
          el("div", { class: "feuilleEnTete", style: `height:${tete}px` }),
          el("div", { class: "feuilleReliure" }, html`<i></i><i></i>`)
        );
      }
    },
    /* tableau avec lignages : support (tableau, cahier A5, feuille A4), réglure, taille des lignes, page, marge, niveau */
    optionsLignes(conteneur, reglages) {
      // la barre : support (tableau ou feuille), réglure, taille des lignes (sans feuille), côté de la page (avec feuille), marge, niveau d'écriture
      const supports = [["", "Tableau"], ...Object.entries(FEUILLES).map(([cle, feuille]) => [cle, feuille.nom])].map(
        ([cle, libelle]) =>
          html`<button class="btn${(reglages.lignes.feuille || "") === cle ? " on" : ""}" data-support-format="${cle}">${libelle}</button>`
      );
      const reglures = Object.entries(LIGNAGES).map(
        ([cle, libelle]) =>
          html`<option value="${cle}"${(reglages.lignes.lignage || "seyes2") === cle ? html` selected` : ""}>${libelle.nom}</option>`
      );
      const niveaux = Object.entries(Ecriture.NIVEAUX).map(
        ([cle, valeur]) =>
          html`<option value="${cle}"${Ecriture.niveau() === cle ? html` selected` : ""}>${valeur}</option>`
      );
      const taille = reglages.lignes.feuille
        ? ""
        : html`<label>Taille des lignes <input type="range" id="tableauxTailleLignes" min="2.5" max="14" step="0.25" value="${reglages.lignes.taille}"></label>`;
      conteneur.innerHTML = html`<span class="numerationGroupeReglage"><span class="libelleReglage">Support</span><span class="boutonsSegmentes">${supports}</span></span>
        <label>Réglure <select id="tableauxReglure">${reglures}</select></label>
        ${taille}
        ${html.brut(pageDuCahierHtml(reglages))}
        <label class="caseACocher"><input type="checkbox" id="tableauxMarge" ${reglages.lignes.marge ? html`checked` : ""}> marge</label>
        <label title="Au CP, les majuscules s'écrivent en bâtons ; les majuscules cursives viennent ensuite">Niveau <select id="tableauxNiveauEcriture">${niveaux}</select></label>`;
      // choisir le support (tableau, cahier A5, feuille A4) redessine tout, car les autres options en dépendent
      /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-support-format]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            this.regler(x => (x.lignes.feuille = /** @type {string} */ (bouton.dataset.supportFormat)));
            this.rendre();
          })
      );
      elementExige("#tableauxReglure", conteneur).onchange = evenement => {
        this.regler(x => (x.lignes.lignage = /** @type {HTMLInputElement} */ (evenement.target).value));
        this.fond(this.prefs());
      };
      // la taille des lignes se voit en direct pendant qu'on glisse (input), et ne s'enregistre qu'au lâcher (change)
      $("#tableauxTailleLignes", conteneur)?.addEventListener("input", evenement => {
        elementExige("#surfaceDuTableau").style.setProperty(
          "--ls",
          /** @type {HTMLInputElement} */ (evenement.target).value + "rem"
        );
      });
      $("#tableauxTailleLignes", conteneur)?.addEventListener("change", evenement =>
        this.regler(x => (x.lignes.taille = +(/** @type {HTMLInputElement} */ (evenement.target).value)))
      );
      // côté de la page d'un cahier ouvert : la reliure change de côté, donc barre, outils et fond sont refaits
      /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-cote]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            this.regler(x => (x.lignes.cote = /** @type {string} */ (bouton.dataset.cote)));
            this.options(this.prefs());
            this.outils();
            this.fond(this.prefs());
          })
      );
      elementExige("#tableauxMarge", conteneur).onchange = evenement => {
        this.regler(x => (x.lignes.marge = /** @type {HTMLInputElement} */ (evenement.target).checked));
        this.fond(this.prefs());
      };
      // niveau d'écriture (au CP, majuscules en bâtons) : il se règle dans Ecriture, pas dans les réglages du tableau
      elementExige("#tableauxNiveauEcriture", conteneur).onchange = evenement => {
        Ecriture.regler(/** @type {HTMLInputElement} */ (evenement.target).value);
        this.fond(this.prefs());
      };
    },
  })
);
