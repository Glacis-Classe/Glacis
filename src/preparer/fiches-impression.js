/* FICHES DE PRÉPARATION : LA FICHE EN A4 (blocs, mise en pages, aperçu)
   Les blocs d'une fiche (en-tête, objectif, matériel, tableau des phases, différenciation, bilan) sont mesurés à la
   largeur d'une page A4, puis répartis sur les pages (le tableau se coupe entre deux phases) ; l'aperçu les montre à
   l'échelle de sa zone. L'impression et l'enregistrement en PDF passent par documents/fiche-a4.js.
   Couche : fonctions (preparer/) ; emploie la page A4 (documents/fiche-a4.js), les élèves (niveaux) et le socle ; reçoit
     les fiches de préparation (FichesPrep) en argument, il n'importe pas fiches-preparation.js (qui l'emploie).
   Données : aucune ; ne fait que lire une fiche et ce que FichesPrep en dit (matière, durée, activité liée).
   Accroches : aucune.
   Pourquoi ainsi : sorti de fiches-preparation.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; la mise en pages forme un tout qui ne dépend de l'écran de Préparer que par les fonctions de FichesPrep. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { $, el, html } from "../coeur/page.js";
import { dateTexte, majuscule, plage } from "../coeur/temps.js";
import { A4 } from "../documents/fiche-a4.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** Les couleurs de la fiche de préparation imprimée. */
const COULEURS_FICHE_IMPRIMEE = Object.freeze({
  teinteParDefaut: "#56687b",
  fondDeConsigne: "#f3f5f8",
  texteDeSecondPlan: "#3a4654",
});

/** @typedef {import("./fiches-preparation.js").Fiche} Fiche */
/** @typedef {import("./fiches-preparation.js").UsageDeFiche} UsageDeFiche */
/** @typedef {import("./fiches-preparation.js").MembresDeFichesPrep} MembresDeFichesPrep */
/** Le déroulé de la fiche prêt à mettre en pages : les blocs avant le tableau, les lignes du tableau, les blocs après.
 *  @typedef {{avant: string[], lignes: string[], apres: string[]}} BlocsDeFiche */
/** Une zone qui garde l'observateur de sa taille. @typedef {ElementDePage & {_ro?: ResizeObserver}} ZoneObservee */

/** Le style de la fiche imprimée, ajouté à celui de la page A4. */
const CSS_DE_LA_FICHE =
  `.ficheTete{display:flex;align-items:stretch;gap:5mm;border-bottom:1.6px solid ${COULEURS_PREPARER.encre};padding-bottom:3mm;margin-bottom:4mm}
.ficheTeteMatiere{flex:none;display:flex;align-items:center;justify-content:center;min-width:26mm;max-width:40mm;padding:1.5mm ` +
  `3mm;border-radius:3mm;color:${COULEURS_PREPARER.texteSurFonce};font-weight:700;font-size:11pt;text-align:center;line-height:1.15;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ficheTete h1{flex:1;font-size:18pt;margin:0;line-height:1.15;align-self:center}\
.ficheTete h1 small{display:block;font-size:10.5pt;font-weight:400;color:${COULEURS_PREPARER.texteDiscret};margin-top:1mm}
.ficheTeteDate{flex:none;align-self:center;text-align:right;font-size:10pt;color:${COULEURS_PREPARER.texteDiscret};line-height:1.35}
.ficheBloc{margin-bottom:3.5mm;font-size:11.5pt;line-height:1.35}
.ficheBloc>b,.ficheBlocTitre{display:block;font-size:9.5pt;text-transform:uppercase;letter-spacing:.06em;color:${COULEURS_PREPARER.texteDiscret};font-weight:700;margin-bottom:.8mm}
.ficheObjectif{border:1.3px solid ${COULEURS_PREPARER.encre};border-radius:2.5mm;padding:2.5mm 3.5mm}
.ficheObjectif .ficheCompetence{margin-top:1.5mm;font-size:10.5pt;color:${COULEURS_FICHE_IMPRIMEE.texteDeSecondPlan}}
.fichePreparationTableau{width:100%;border-collapse:collapse;font-size:10.5pt;line-height:1.3;margin-bottom:3.5mm;table-layout:fixed}
.fichePreparationTableau th{font-size:9pt;text-transform:uppercase;letter-spacing:.05em;color:${COULEURS_PREPARER.texteDiscret}\
;text-align:left;padding:1.2mm 2mm;border-bottom:1.3px solid ${COULEURS_PREPARER.encre}}
.fichePreparationTableau td{vertical-align:top;padding:2mm;border-bottom:.8px solid ${COULEURS_PREPARER.filet}}
.fichePreparationTableau .ficheColonnePhase{width:46mm}.fichePreparationTableau .ficheColonneRole{width:42%}
.fichePreparationTableau td.c1 b{display:block;font-size:10pt;overflow-wrap:anywhere}\
.fichePreparationTableau td.c1 span{display:block;color:${COULEURS_PREPARER.texteDiscret};font-size:9.5pt;margin-top:.6mm}
.fichePreparationTableau td.ficheColonneConsigne{background:${COULEURS_FICHE_IMPRIMEE.fondDeConsigne};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ficheDeuxColonnes{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.ficheDeuxColonnes b{display:block;font-size:10pt;color:${COULEURS_FICHE_IMPRIMEE.texteDeSecondPlan};margin-bottom:.5mm}
.ficheLigneBilan{border-bottom:1px dotted ${COULEURS_PREPARER.traitLeger};height:8mm}
.ficheTexteVide{color:${COULEURS_PREPARER.traitLeger};font-style:italic}`;

/** L'en-tête du tableau des phases. */
const TETE_DU_TABLEAU = html`<thead><tr><th class="ficheColonnePhase">Phase</th><th class="ficheColonneRole">Ce que je fais</th>\
<th class="ficheColonneConsigne">Consigne pour les élèves</th></tr></thead>`;

/** Sur la fiche imprimée : le jour et l'horaire de l'activité liée. @param {?UsageDeFiche|undefined} usage @returns {string} */
function dateDeLaSeanceHtml(usage) {
  if (!usage) return "";
  const dateIso = dateDuTexte(/** @type {string} */ (usage.date));
  return html`${majuscule(dateTexte(dateIso))}<br>${plage(usage.activite)}`;
}

/** Sur la fiche imprimée : l'objectif (« à préciser » s'il manque) et la compétence du programme.
 *  @param {Fiche} fiche @param {(texte: string) => string} ligneHtml @returns {MorceauHtml} */
function objectifImprimeHtml(fiche, ligneHtml) {
  const competence = fiche.competence
    ? html`<div class="ficheCompetence"><b>Compétence du programme :</b> ${ligneHtml(fiche.competence)}</div>`
    : "";
  return html`<div class="ficheBloc ficheObjectif"><b>Objectif</b>${ligneHtml(fiche.objectif) || html`<span class="ficheTexteVide">à préciser</span>`}\
${competence}</div>`;
}

/** La couleur d'impression selon le type de fiche. @param {?string|undefined} type @returns {string} */
function couleurImpression(type) {
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue("--c-" + (type || "rituel"))
      .trim() || COULEURS_FICHE_IMPRIMEE.teinteParDefaut
  );
}

/** Les blocs de la fiche, dans l'ordre : l'en-tête, les informations, le déroulement (une ligne par phase), la fin.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {Fiche} fiche @returns {BlocsDeFiche} */
function blocsDeLaFiche(fiches, fiche) {
  /* un texte de la fiche, ses retours à la ligne gardés (rien s'il est vide) */
  const ligneHtml = /** @param {string} texte */ texte =>
      texte
        ? html`${String(texte)
            .split("\n")
            .flatMap((ligne, i) => [i ? html`<br>` : "", ligne])}`
        : "",
    matiere = fiches.matiere(fiche),
    total = fiches.total(fiche),
    usage = fiches.usages(fiche.id).find(usage => usage.quoi === "jour");
  // l'en-tête : la matière, le titre, la séance et, si la fiche est liée à un jour, sa date
  const quand = dateDeLaSeanceHtml(usage);
  const sous = [
    fiche.seance,
    fiche.niveau || (coursDouble() ? "" : niveauxClasse()[0]),
    total ? fiches.dureeTexte(total) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const tete = html`<div class="ficheTete"><div class="ficheTeteMatiere" style="background:${couleurImpression(fiche.type)}">${matiere.nom}</div>\
<h1>${fiche.titre || "Fiche de préparation"}${sous ? html`<small>${sous}</small>` : ""}</h1>${quand ? html`<div class="ficheTeteDate">${quand}</div>` : ""}</div>`;
  const avant = [tete];
  // avant le tableau : l'objectif (et la compétence), le matériel
  if (fiche.objectif || fiche.competence) avant.push(objectifImprimeHtml(fiche, ligneHtml));
  if (fiche.materiel) avant.push(html`<div class="ficheBloc"><b>Matériel</b>${ligneHtml(fiche.materiel)}</div>`);
  // le déroulement : une ligne du tableau par phase
  const lignes = (fiche.phases || []).map(
    (phase, i) =>
      html`<tr><td class="ficheColonnePhase"><b>${i + 1}. ${phase.nom || "Phase"}</b>\
<span>${[+phase.duree ? fiches.dureeTexte(+phase.duree) : "", phase.modalite].filter(Boolean).join(" · ")}</span>\
</td><td class="ficheColonneRole">${ligneHtml(phase.role)}</td>\
<td class="ficheColonneConsigne">${ligneHtml(phase.consigne)}</td></tr>`
  );
  // après le tableau : la différenciation, puis le bilan (des lignes à remplir s'il n'est pas écrit)
  const apres = [];
  if (fiche.aide || fiche.plus)
    apres.push(
      html`<div class="ficheBloc"><div class="ficheBlocTitre">Différenciation</div><div class="ficheDeuxColonnes"><div>\
<b>Pour aider</b>${ligneHtml(fiche.aide)}</div><div>\
<b>Pour aller plus loin</b>${ligneHtml(fiche.plus)}</div></div></div>`
    );
  apres.push(
    html`<div class="ficheBloc"><b>Bilan</b>\
${fiche.bilan ? ligneHtml(fiche.bilan) : html`${[0, 1, 2].map(() => html`<div class="ficheLigneBilan"></div>`)}`}</div>`
  );
  return { avant, lignes, apres };
}

/** Mise en pages : les blocs sont mesurés à la largeur d'une page A4, puis répartis (le tableau se coupe entre deux
 *  phases). @param {Fiche} fiche @param {BlocsDeFiche} blocs @returns {string[]} les pages A4 */
function pagesDeLaFicheDePreparation(fiche, blocs) {
  const { avant, lignes, apres } = blocs,
    tab = /** @param {string[]} lignes */ lignes =>
      lignes.length
        ? html`<table class="fichePreparationTableau">${TETE_DU_TABLEAU}<tbody>${lignes}</tbody></table>`
        : "";
  const mesure = el("div");
  mesure.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none";
  const styleHtml = `${A4.CSS}${CSS_DE_LA_FICHE}.seriesDeFichesImprimees .pageA4{height:auto;overflow:visible}`;
  mesure.innerHTML = html`<style>${html.brut(styleHtml)}</style>\
<div class="seriesDeFichesImprimees">\
<section class="pageA4">${avant.map(bloc => html`<div data-bloc>${bloc}</div>`)}${tab(lignes)}${apres.map(bloc => html`<div data-bloc>${bloc}</div>`)}</section></div>`;
  document.body.append(mesure);
  /** Mesure la hauteur d'un élément. */
  const haut = /** @param {Element} x */ x => {
    const rect = x.getBoundingClientRect(),
      styleCalcule = getComputedStyle(x.firstElementChild || x);
    return rect.height + (parseFloat(styleCalcule.marginBottom) || 0);
  };
  const hautBlocs = [...mesure.querySelectorAll("[data-bloc]")].map(haut),
    hautLignes = [...mesure.querySelectorAll(".fichePreparationTableau tbody tr")].map(
      ligne => ligne.getBoundingClientRect().height
    ),
    hautEntete = mesure.querySelector(".fichePreparationTableau thead")?.getBoundingClientRect().height || 0;
  const pixelsParMm = 96 / 25.4,
    hauteurUtile = (297 - 22 - 7) * pixelsParMm; // hauteur utile : la page moins ses marges et le pied
  mesure.remove();
  const pages = /** @type {string[][]} */ ([[]]);
  let h = 0;
  const page = () => {
      pages.push([]);
      h = 0;
    },
    /** Place un bloc dans la page. */
    poser = /** @param {string} html @param {number} x */ (html, x) => {
      if (h && h + x > hauteurUtile) page();
      pages[pages.length - 1].push(html);
      h += x;
    };
  avant.forEach((bloc, i) => poser(bloc, hautBlocs[i]));
  let lot = /** @type {string[]} */ ([]);
  /** Vide la page en cours. */
  const vider = () => {
    if (lot.length) {
      pages[pages.length - 1].push(tab(lot));
      lot = [];
      h += 3.5 * pixelsParMm;
    }
  };
  lignes.forEach((ligne, i) => {
    const besoin = hautLignes[i] + (lot.length ? 0 : hautEntete);
    if (h && h + besoin > hauteurUtile) {
      vider();
      page();
    }
    if (!lot.length) h += hautEntete;
    lot.push(ligne);
    h += hautLignes[i];
  });
  vider();
  apres.forEach((bloc, i) => poser(bloc, hautBlocs[avant.length + i]));
  const n = pages.length;
  return pages.map((page, i) =>
    A4.page(
      html`${page}<div class="a4Pied">Fiche de préparation${fiche.titre ? html` · ${fiche.titre}` : ""}${n > 1 ? ` · page ${i + 1} sur ${n}` : ""}</div>`
    )
  );
}

/** Aperçu à l'échelle de la zone (chaque zone garde son propre suivi de taille).
 *  @param {ZoneObservee} zone @param {string[]} pages les pages A4 de la fiche @returns {number} le nombre de pages */
function apercuDeLaFiche(zone, pages) {
  zone.classList.add("a4Zone");
  const styleHtml = A4.CSS + CSS_DE_LA_FICHE,
    pagesHtml = pages.join("");
  zone.innerHTML = html`<style>${html.brut(styleHtml)}</style><div class="a4Pile">${html.brut(pagesHtml)}</div>`;
  const pile = /** @type {ElementDePage} */ ($(".a4Pile", zone)),
    ajuster = () => {
      if (!pile.isConnected) return zone._ro?.disconnect();
      pile.style.zoom = String(Math.max(0.2, Math.min(1.4, (zone.clientWidth - 40) / ((210 * 96) / 25.4))));
    };
  ajuster();
  zone._ro?.disconnect();
  zone._ro = new ResizeObserver(ajuster);
  zone._ro.observe(zone);
  return pages.length;
}

export { CSS_DE_LA_FICHE, blocsDeLaFiche, pagesDeLaFicheDePreparation, apercuDeLaFiche };
