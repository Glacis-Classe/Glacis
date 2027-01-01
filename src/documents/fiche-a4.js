/* Fiches A4 : outils communs aux générateurs de fiches (A4, aperçu, impression).
   Couche : fonctions (documents/) ; employé par les outils de Préparer, l'impression de l'emploi du temps et les résultats.
     Dans preparer/commun-a4.js autrefois : les résultats, que la journée emploie, l'importaient (boucle de dossiers).
   Données : lit et écrit reglages/preferences.json, section « prep » (les réglages de chaque outil, par Prefs).
   Accroches : écoute « verrou:ferme » et « eleve:efface » : la dernière fiche imprimée peut être un bilan ; elle ne reste pas dans la page. */
import { Crochets } from "../coeur/crochets.js";
import { melanger } from "../coeur/hasard.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { couleurDeCharte, feuilleDeCharte } from "../coeur/palette.js";
import { Prefs } from "../coeur/preferences.js";
import { ExportPdf } from "./export-pdf.js";

/** Les couleurs de l'en-tête et du pied d'une fiche imprimée. @type {Readonly<Record<string, string>>} */
const COULEURS_FICHE_A4 = Object.freeze({
  encre: "#1d2733",
  sousTitre: "#5a6470",
  corrige: "#c23b3b",
  pied: "#9aa3ad",
});

/** Les règles d'un document « à suivre ». Une page de fiche a la taille exacte de la feuille et cache ce qui dépasse : c'est
 *  voulu pour un dessin, mais une longue liste d'élèves y perdrait ses dernières lignes. Ici, le navigateur coupe lui-même
 *  les pages, entre deux lignes, et répète les titres du tableau. Chaque page garde son orientation ; un navigateur qui ne
 *  connait pas les pages nommées imprime tout dans la première orientation, sans rien couper. Le millimètre du haut garde
 *  l'accent d'une majuscule du titre sur sa feuille, le demi-millimètre des côtés le trait du bord d'un tableau. */
const CSS_A_SUIVRE = [
  "@page{margin:8mm 12mm}@page feuilleEnPortrait{size:A4 portrait;margin:8mm 12mm}",
  "@page feuilleEnPaysage{size:A4 landscape;margin:8mm 12mm}",
  ".pageA4,.pageA4.paysage{display:block;width:auto;height:auto;padding:1mm .5mm 0;overflow:visible;page:feuilleEnPortrait}",
  ".pageA4.paysage{page:feuilleEnPaysage}",
  "tr,li,h2,h3{break-inside:avoid}.pageA4Suivie>*>tr{break-inside:auto}h2,h3{break-after:avoid}thead{display:table-header-group}tfoot{display:table-row-group}",
  ".pageA4Suivie{width:100%;border-collapse:collapse}.pageA4Suivie>*>tr>td{padding:0;border:0}",
].join("");

/** Outils communs aux fiches de Préparer : page A4, aperçu à l'échelle, impression, réglages de chaque outil. */
const A4 = {
  /** L'observateur qui ajuste l'aperçu à la taille de la zone. @type {?ResizeObserver} */
  _ro: null,
  /** Le dernier document préparé pour l'imprimante (lu par l'export PDF). @type {?Document} */
  dernier: null,
  /** Les règles @font-face de la page (polices de la classe), à recopier dans le document d'impression. */
  polices() {
    return [...document.styleSheets]
      .flatMap(feuille => {
        try {
          return [...feuille.cssRules];
        } catch {
          return [];
        }
      })
      .filter(regle => regle.type === CSSRule.FONT_FACE_RULE && /Marelle|Glacis Lecture/.test(regle.cssText))
      .map(regle => regle.cssText)
      .join("\n");
  },
  CSS: [
    `.pageA4{width:210mm;height:297mm;box-sizing:border-box;padding:11mm 12mm;position:relative;overflow:hidden;background:${couleurDeCharte("blanc")};color:${COULEURS_FICHE_A4.encre};` +
      "font-family:Glacis Lecture,sans-serif;font-size:13pt;display:flex;flex-direction:column}",
    ".pageA4.paysage{width:297mm;height:210mm}.pageA4.a3{width:297mm;height:420mm}.pageA4.a3.paysage{width:420mm;height:297mm}",
    `.ficheA4EnTete{display:flex;align-items:flex-end;justify-content:space-between;gap:6mm;border-bottom:1.6px solid ${COULEURS_FICHE_A4.encre};padding-bottom:2mm;` +
      "margin-bottom:4mm}",
    ".ficheA4EnTete h1{font-size:19pt;margin:0;line-height:1.1}" +
      `.ficheA4EnTete h1 small{display:block;font-size:10.5pt;font-weight:400;color:${COULEURS_FICHE_A4.sousTitre};margin-top:.8mm}`,
    ".ficheA4EnTete .ficheA4PrenomDate{font-size:12pt;white-space:nowrap;display:block}" +
      `.ficheA4EnTete .ficheA4PrenomDate span{display:inline-block;width:42mm;border-bottom:1.3px solid ${COULEURS_FICHE_A4.encre};margin:0 3mm 0 1.5mm}`,
    `.coinDeFicheA4{position:absolute;top:4mm;right:6mm;font-size:9pt;color:${COULEURS_FICHE_A4.corrige};font-weight:700;letter-spacing:.05em}`,
    `.a4Pied{margin-top:auto;font-size:8.5pt;color:${COULEURS_FICHE_A4.pied};text-align:right}`,
  ].join("\n"),
  /** L'en-tête d'une fiche : titre, sous-titre, mention « Corrigé ». @param {string} titreHtml du HTML (échappé par l'appelant)
   *  @param {string} [sousTitreHtml] du HTML aussi @param {boolean} [cor] @returns {string} */
  tete(titreHtml, sousTitreHtml = "", cor = false) {
    const mention = cor ? html`<div class="coinDeFicheA4">CORRIGÉ</div>` : "";
    const prenomDate = cor ? "" : html`<div class="ficheA4PrenomDate">Prénom :<span></span>Date :<span></span></div>`;
    const sousTitre = sousTitreHtml ? html`<small>${html.brut(sousTitreHtml)}</small>` : "";
    // un texte, pas un morceau html`` : les outils de Préparer assemblent leurs pages en chaînes
    return String(
      html`${mention}<div class="ficheA4EnTete"><h1>${html.brut(titreHtml)}${sousTitre}</h1>${prenomDate}</div>`
    );
  },
  /** Une page A4 en HTML ; l'orientation est « portrait » (par défaut) ou « paysage ». @param {string} contenuHtml @param {string} [orient] @param {string} [taille] @returns {string} */
  page(contenuHtml, orient, taille) {
    const classes = `pageA4${orient === "paysage" ? " paysage" : ""}${taille === "A3" ? " a3" : ""}`;
    return String(html`<section class="${classes}">${html.brut(contenuHtml)}</section>`); // un texte, comme tete()
  },
  /** Une page dont le contenu peut continuer sur d'autres feuilles : son en-tête revient en haut de chacune, pour que deux feuilles
   *  d'élèves différents ne se mélangent pas. Pour un document imprimé avec `aSuivre`.
   *  @param {MorceauHtml} teteHtml @param {MorceauHtml} contenuHtml @returns {string} */
  pageSuivie(teteHtml, contenuHtml) {
    const lignes = html`<thead><tr><td>${teteHtml}</td></tr></thead><tbody><tr><td>${contenuHtml}</td></tr></tbody>`;
    return this.page(html`<table class="pageA4Suivie">${lignes}</table>`);
  },
  /** aperçu : pages à l'échelle de la zone */
  /** @param {HTMLElement} zone @param {Array<string|object>} pages @param {{orient?: string, css?: string}} [options] */
  apercu(zone, pages, { orient = "portrait", css = "" } = {}) {
    zone.classList.add("a4Zone");
    // les pages arrivent en HTML (chaînes ou morceaux html``) ; la feuille de style se pose telle quelle dans <style>
    const pagesHtml = pages.join(""),
      styleHtml = this.CSS + css;
    zone.innerHTML = html`<style>${html.brut(styleHtml)}</style><div class="a4Pile">${html.brut(pagesHtml)}</div>`;
    const pile = /** @type {ElementDePage} */ ($(".a4Pile", zone)),
      /** Ajuste le zoom de la pile de pages à la largeur de la zone d'aperçu. */
      ajuster = () => {
        const w = Math.max(
          ...[...pile.children].map(page => /** @type {HTMLElement} */ (page).offsetWidth || 0),
          ((orient === "paysage" ? 297 : 210) * 96) / 25.4
        );
        pile.style.zoom = String(Math.max(0.2, Math.min(1.2, (zone.clientWidth - 40) / w)));
      };
    ajuster();
    this._ro?.disconnect();
    this._ro = new ResizeObserver(ajuster);
    this._ro.observe(zone);
  },
  /** si un PDF est demandé (export-pdf.js), le document est préparé sans partir à l'imprimante, puis remis à ExportPdf */
  /** @param {string} titre @param {Array<string|object>} pages
   *  @param {{orient?: string, css?: string, taille?: string, aSuivre?: boolean}} [options] */
  imprimer(titre, pages, options) {
    if (!ExportPdf.attente) return this.imprimerFiche(titre, pages, options);
    const avant = window.__sansImpression;
    window.__sansImpression = true;
    try {
      this.imprimerFiche(titre, pages, options);
    } finally {
      window.__sansImpression = avant;
    }
    ExportPdf.attente({ document: this.dernier, titre });
  },
  /** Prépare le document d'impression dans un cadre caché et lance l'impression (sauf en mode PDF). */
  /** @param {string} titre @param {Array<string|object>} pages @param {{orient?: string, css?: string, taille?: string,
   *  aSuivre?: boolean}} [options] `aSuivre` : un contenu plus long qu'une feuille continue sur la suivante */
  imprimerFiche(titre, pages, { orient = "portrait", css = "", taille = "A4", aSuivre = false } = {}) {
    this.oublierLaDerniere();
    const cadre = el("iframe", { id: "feuilleImpressionFiche", title: "Impression" });
    cadre.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
    document.body.append(cadre);
    const docImprime = /** @type {Document} */ (cadre.contentDocument);
    docImprime.open();
    const sens = orient === "paysage" ? "landscape" : "portrait";
    const styleDImpression =
      `@page{size:${taille} ${sens};margin:0}html,body{margin:0;padding:0}` +
      ".pageA4{page-break-after:always;break-after:page}.pageA4:last-child{page-break-after:auto;break-after:auto}";
    const pagesHtml = pages.join(""),
      styleHtml =
        feuilleDeCharte() + "\n" + this.polices() + this.CSS + css + styleDImpression + (aSuivre ? CSS_A_SUIVRE : "");
    docImprime.write(
      html`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${titre}</title><style>${html.brut(styleHtml)}</style></head><body>${html.brut(pagesHtml)}</body></html>`
    );
    docImprime.close();
    this.dernier = docImprime;
    if (window.__sansImpression) return;
    (docImprime.fonts?.ready || Promise.resolve()).then(() =>
      setTimeout(() => {
        if (!cadre.isConnected) return; // le verrou vient de la retirer
        try {
          const fenetreDuCadre = /** @type {Window} */ (cadre.contentWindow);
          fenetreDuCadre.focus();
          fenetreDuCadre.print();
        } catch (e) {
          toast("Impression impossible : " + /** @type {Error} */ (e).message, "warn");
        }
      }, 250)
    );
  },
  /** Retire de la page la dernière fiche préparée pour l'imprimante. */
  oublierLaDerniere() {
    document.getElementById("feuilleImpressionFiche")?.remove();
    this.dernier = null;
  },
  /** réglages d'un outil, gardés dans prefs.prep[clé] */
  /** @param {string} cle @param {() => object} defaut */
  lire(cle, defaut) {
    const reglages = Prefs.lire().prep?.[cle];
    return reglages ? { ...defaut(), ...structuredClone(reglages) } : defaut();
  },
  /** Enregistre les réglages d'un outil (prefs.prep[clé]). @param {string} cle @param {object} valeur */
  ecrire(cle, valeur) {
    Prefs.ecrire({ prep: { ...(Prefs.lire().prep || {}), [cle]: valeur } });
  },
  /** petits morceaux de formulaire */
  /** @param {string} cle @param {string|number|boolean} valeurActuelle @param {Array<Array<string|number|boolean>>} options */
  seg(cle, valeurActuelle, options) {
    const bouton = /** @param {Array<string|number|boolean>} option */ ([valeur, libelle]) =>
      html`<button class="btn${String(valeurActuelle) === String(valeur) ? " on" : ""}" data-cle-reglage="${cle}" data-valeur-reglage="${valeur}">${libelle}</button>`;
    return String(html`<div class="boutonsSegmentes">${options.map(bouton)}</div>`); // un texte, comme tete()
  },
  /** @param {number} n */
  hasard(n) {
    return Math.floor(Math.random() * n);
  },
  melanger,
};

for (const nom of /** @type {const} */ (["verrou:ferme", "eleve:efface"]))
  Crochets.sur(nom, () => ExportPdf.apresLePdf(() => A4.oublierLaDerniere()));

export { A4 };
