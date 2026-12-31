/* IMPRIMER L'EMPLOI DU TEMPS : une page A4 paysage, en deux versions
   · « Affichage de classe » : titres et pictogrammes, en grand, pour le mur de la classe ;
   · « Détaillée » : avec les descriptions, le lieu et l'intervenant, les semaines A et B et les périodes particulières,
     pour un remplaçant ou une inspection.
   La grille reprend l'axe de la grille horaire de Préparer (EdtGrille.mise, EdtGrille.places) : les mêmes horaires sont
   en face d'un jour à l'autre, une activité courte garde une hauteur lisible, les récréations communes sont des bandes.
   « Imprimer » passe par A4.imprimer (documents/fiche-a4.js) ; « PDF » par ExportPdf (documents/export-pdf.js), sans Internet.
   Couche : fonctions (preparer/) ; emploie la grille (mise, places), les périodes, A4 et ExportPdf, le calendrier et les
     élèves ; Préparer (Preparer.joursType).
   Données : lit l'emploi du temps (Store « edt ») ; n'écrit rien.
   Accroches : aucune. */
import { Calendrier } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { heureTexte, majuscule } from "../coeur/temps.js";
import { ExportPdf } from "../documents/export-pdf.js";
import { A4 } from "../documents/fiche-a4.js";
import { niveauxClasse, nomClasse } from "../eleves/eleves-et-appel.js";
import { pictogrammeDuCreneau } from "../journee/pictogramme-du-creneau.js";
import { EdtGrille } from "./edt-grille.js";
import { EdtPeriodes } from "./edt-periodes.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";
import { Preparer } from "./preparer.js";

/** Les couleurs de l'emploi du temps imprimé. */
const COULEURS_EDT_IMPRIME = Object.freeze({
  teinteParDefaut: "#8a94a3",
  ligneDHeure: "#d8dde3",
  fondDePause: "#f1f3f5",
  bordDePause: "#d5dae0",
  rayureDePause: "#f3f4f6",
  bordDeRayure: "#e1e4e8",
  texteDeDetail: "#3d4753",
  lieu: "#2a5ca8",
});

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").Bloc} Bloc */
/** @typedef {import("./edt-periodes.js").Periode} Periode */
/** Ce que l'impression d'une activité lit : sa place, sa version, l'alternance A/B et les largeurs.
 *  @typedef {{y: (minutes: number) => number, detail: boolean, alternance: boolean, COL: number, AXE: number}} ContexteDImpression */
/** Une activité prête à être écrite : ses morceaux de texte et sa place.
 *  @typedef {{creneau: Creneau, h: number, titreHtml: string, plage: string, lieuHtml: string, alternance: boolean,
 *    estPause: boolean, teinte?: string}} ActiviteImprimee */

/** la description d'une activité imprimée, sur une ou deux lignes selon la place (rien sans place ou pour une pause)
 *  @param {Creneau} creneau @param {number} h @param {boolean} estPause @returns {string} */
function descriptionImprimeeHtml(creneau, h, estPause) {
  if (!(creneau.detail && !estPause && h >= 42)) return "";
  return `<span class="impressionEmploiDuTempsDetail" style="-webkit-line-clamp:${h >= 56 ? 2 : 1}">${esc(creneau.detail)}</span>`;
}

/** version détaillée : une ligne (titre, horaire, lieu) pour une activité courte ; sinon la description en plus
 *  @param {ActiviteImprimee} activite @returns {string} */
function corpsDetailleHtml({ creneau, h, titreHtml, plage, lieuHtml, alternance, estPause }) {
  if (h < 40)
    return (
      `<b class="titreImpressionEmploiDuTemps activiteSeule">${titreHtml}</b>` +
      `<span class="horaireImpressionEmploiDuTemps activiteSeule">${plage}${lieuHtml ? " · " + lieuHtml : ""}</span>`
    );
  return (
    `<b class="titreImpressionEmploiDuTemps">${titreHtml}</b>` +
    `<span class="horaireImpressionEmploiDuTemps">${plage}</span>${lieuHtml ? `<span class="lieuImpressionEmploiDuTemps">${lieuHtml}</span>` : ""}` +
    `${descriptionImprimeeHtml(creneau, h, estPause)}` +
    `${alternance && creneau.enSemaineB?.detail && h >= 62 ? `<span class="impressionEmploiDuTempsDetail"><b>B :</b> ${esc(creneau.enSemaineB.detail)}</span>` : ""}`
  );
}

/** affichage de classe : icône, titre, et l'horaire s'il y a la place @param {ActiviteImprimee} activite @returns {string} */
function corpsAffichageHtml({ creneau, h, titreHtml, plage, lieuHtml, teinte }) {
  let horaire = "";
  if (h >= 34)
    horaire = `<span class="horaireImpressionEmploiDuTemps">${plage}${lieuHtml ? " · " + lieuHtml : ""}</span>`;
  return (
    `<span class="iconeImpressionEmploiDuTemps" style="background:${teinte}">${svg(pictogrammeDuCreneau(creneau))}</span>` +
    `<b class="titreImpressionEmploiDuTemps">${titreHtml}</b>${horaire}`
  );
}

/** les périodes particulières du pied (six au plus, puis « et N autres ») ; rien s'il n'y en a pas @param {Periode[]} pers @returns {string} */
function periodesDuPiedTexte(pers) {
  if (!pers.length) return "";
  return `Périodes particulières : ${pers
    .slice(0, 6)
    .map(
      valeur =>
        `${esc(valeur.nom)} (${esc(EdtPeriodes.resume(valeur))}${valeur.portee === "journee" ? ", toute la journée" : ""})`
    )
    .join(" · ")}${pers.length > 6 ? ` · et ${pers.length - 6} autres` : ""}.`;
}

/** Impression de l'emploi du temps : une page A4 paysage, affichage de classe ou version détaillée. */
const EdtImpression = {
  version: "classe",
  /** Ouvre la fenêtre d'impression (choix de la version, aperçu, Imprimer, PDF). */
  ouvrir() {
    Dialogue.ouvrir(
      `<h3>Imprimer l'emploi du temps</h3><p class="small">Une page A4 paysage, d'après l'emploi du temps de l'année (${Preparer.joursType().join(", ")}).</p>
      <div class="grilleChamp">Version<span class="boutonsSegmentes" id="impressionEmploiDuTempsVersion">` +
        `<button class="btn${this.version === "classe" ? " on" : ""}" data-version-impression="classe" title="Titres ` +
        `et pictogrammes, en grand : pour l'afficher en classe">Affichage de classe</button>` +
        `<button class="btn${this.version === "detail" ? " on" : ""}" data-version-impression="detail" title="Descriptions, ` +
        `lieu et intervenant, semaines A et B, périodes particulières : pour un remplaçant ou une ` +
        `inspection">Détaillée</button></span></div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Fermer</button><span style="flex:1">` +
        `</span>` +
        `<button class="btn" data-pdf title="Enregistrer en PDF, dans le dossier de votre choix">${svg("pdf")} PDF</button>` +
        `<button class="btn actionPrincipale" data-imp>${svg("imprimer")} Imprimer</button></div>`,
      (/** @type {ElementDePage} */ dialogue, /** @type {() => void} */ fermer) => {
        dialogue.classList.add("impressionEmploiDuTempsDialogue");
        dialogue.querySelectorAll("#impressionEmploiDuTempsVersion [data-version-impression]").forEach(
          bouton =>
            (bouton.onclick = () => {
              this.version = /** @type {string} */ (bouton.dataset.versionImpression);
              dialogue
                .querySelectorAll("#impressionEmploiDuTempsVersion [data-version-impression]")
                .forEach(element => element.classList.toggle("on", element === bouton));
            })
        );
        elementExige("[data-annuler]", dialogue).onclick = () => fermer();
        const imp = /** @type {ElementDePage} */ ($("[data-imp]", dialogue));
        imp.onclick = () => this.imprimer();
        elementExige("[data-pdf]", dialogue).onclick = () => {
          imp.dataset.pdfNom = `Emploi du temps - ${this.version === "detail" ? "détaillé" : "affichage"}`;
          ExportPdf.enregistrer(imp);
        };
      }
    );
  },
  /** Le titre de la page imprimée. @returns {string} */
  titre() {
    return `Emploi du temps${nomClasse() ? " · " + nomClasse() : ""}`;
  },
  /** Imprime la version choisie. */
  imprimer() {
    A4.imprimer(this.titre(), [this.page(this.version)], { orient: "paysage", css: this.CSS });
  },
  /** la couleur d'une matière, lue dans la page (les variables CSS n'existent pas dans le document imprimé)
   *  @param {string} type @returns {string} */
  couleur(type) {
    return (
      getComputedStyle(document.documentElement)
        .getPropertyValue("--c-" + (type || "rituel"))
        .trim() || COULEURS_EDT_IMPRIME.teinteParDefaut
    );
  },
  /** Construit la page d'impression de la semaine type. @param {string} version @returns {string} */
  page(version) {
    const e = Store.get("edt"),
      joursType = Preparer.joursType(),
      niveaux = niveauxClasse(),
      detail = version === "detail",
      alternance = e.alternance?.actif;
    const largeurPage = 1032,
      hauteurPage = detail ? 592 : 610,
      AXE = 50,
      COL = (largeurPage - AXE) / joursType.length; // en px, dans 273 × 188 mm
    const plans = joursType.map(j =>
      (e.jours?.[j] || []).filter(
        (/** @type {Creneau} */ creneau) =>
          creneau?.debut && creneau.fin && (!creneau.niveau || niveaux.includes(creneau.niveau))
      )
    );
    const mise = EdtGrille.mise(
        plans.filter(plan => plan.length).length ? plans : [[{ debut: "08:30", fin: "16:30" }]],
        hauteurPage
      ),
      y = mise.y;
    const enBande = (/** @type {Creneau} */ creneau) =>
      creneau.type === "pause" &&
      mise.bandes.some(bouton => bouton.creneau.debut === creneau.debut && bouton.creneau.fin === creneau.fin);
    /** @type {string[]} */
    const lab = [];
    let der = -99;
    for (const instant of mise.instants) {
      const position = y(instant);
      if (
        position - der < 15 ||
        mise.bandes.some(bouton => bouton.midi && instant > bouton.debut && instant < bouton.fin)
      )
        continue;
      lab.push(`<span style="top:${position}px">${heureTexte(instant)}</span>`);
      der = position;
    }
    /** @type {ContexteDImpression} */
    const contexte = { y, detail, alternance: alternance, COL, AXE };
    const cartes = plans
      .map((plan, numeroColonne) =>
        EdtGrille.places(plan, niveaux, enBande)
          .map(bloc => this.carte(bloc, numeroColonne, contexte))
          .join("")
      )
      .join("");
    const bandes = mise.bandes
      .map(bouton => {
        const positionDebut = y(bouton.debut);
        return (
          `<div class="impressionEmploiDuTempsPause" style="top:${positionDebut + 1}px;height:${Math.max(10, y(bouton.fin) - positionDebut - 2)}px;left:${AXE}px;width:${largeurPage - AXE}px">` +
          `<b>${esc(bouton.creneau.titre)}</b> ${heureTexte(bouton.debut)} – ${heureTexte(bouton.fin)}</div>`
        );
      })
      .join("");
    const tetes = joursType
      .map((j, numeroColonne) => `<b style="left:${AXE + numeroColonne * COL}px;width:${COL}px">${majuscule(j)}</b>`)
      .join("");
    /** @type {string[]} */
    const lignes = [];
    for (let minutes = Math.ceil(mise.debut / 60) * 60; minutes < mise.fin; minutes += 60)
      if (!mise.bandes.some(bouton => bouton.midi && minutes > bouton.debut && minutes < bouton.fin))
        lignes.push(`<i style="top:${y(minutes)}px"></i>`);
    const pied = this.pied(detail, alternance);
    const annee = Calendrier.data().annee || "";
    return A4.page(
      `<div class="ficheA4EnTete enTeteImpressionEmploiDuTemps">` +
        `<h1>${esc(this.titre())}<small>${detail ? "Version détaillée" : "Affichage de classe"}${annee ? " · " + esc(annee) : ""}` +
        `${niveaux.length ? " · " + esc(niveaux.join(", ")) : ""}</small></h1></div>
      <div class="grilleImpressionEmploiDuTemps${detail ? " avecDetails" : ""}" style="width:${largeurPage}px">` +
        `<div class="joursImpressionEmploiDuTemps">${tetes}</div><div class="impressionEmploiDuTempsCorps" style="height:${mise.total}px">` +
        `<div class="graduationDesHeures">${lab.join("")}</div>` +
        `<div class="impressionEmploiDuTempsLignes">${lignes.join("")}</div>${bandes}${cartes}</div></div>
      ${pied ? `<p class="impressionEmploiDuTempsPied">${pied}</p>` : ""}`,
      "paysage"
    );
  },
  /** une activité dans la grille imprimée (G : l'axe y, la version, l'alternance A/B et les largeurs)
   *  @param {Bloc} bloc @param {number} numeroColonne @param {ContexteDImpression} contexte @returns {string} */
  carte(bloc, numeroColonne, contexte) {
    const { y, detail, alternance: alternance, COL, AXE } = contexte;
    const creneau = bloc.creneau,
      positionDebut = y(bloc.debut),
      h = Math.max(12, y(bloc.fin) - positionDebut - 2),
      teinte = this.couleur(creneau.type),
      estPause = creneau.type === "pause";
    const titreHtml =
        esc(creneau.titre) + (alternance && creneau.enSemaineB ? ` <i>/ ${esc(creneau.enSemaineB.titre)}</i>` : ""),
      plage = `${heureTexte(bloc.debut)} – ${heureTexte(bloc.fin)}`;
    const lieuHtml = [creneau.lieu, creneau.intervenant].filter(Boolean).map(esc).join(" · ");
    /* version détaillée : une ligne (titre, horaire, lieu) pour une activité courte ; sinon la description en plus */
    const cas = { creneau, h, titreHtml, plage, lieuHtml, alternance, estPause, teinte },
      corps = detail ? corpsDetailleHtml(cas) : corpsAffichageHtml(cas);
    return (
      `<div class="creneauImpressionEmploiDuTemps${estPause ? " creneauPause" : ""}${h < 30 ? " creneauTresCourt" : ""}` +
      `${detail && h < 40 ? " ligne" : ""}${creneau.parallele ? " enParallele" : ""}" ` +
      `style="top:${positionDebut + 1}px;height:${h}px;left:calc(${(numeroColonne * COL + AXE + bloc.x0 * COL).toFixed(1)}px + 2px);` +
      `width:calc(${((bloc.x1 - bloc.x0) * COL).toFixed(1)}px - 4px);--c:${teinte}">${corps}</div>`
    );
  },
  /** le pied de la version détaillée : semaines A et B, périodes particulières @param {boolean} detail @param {boolean} alternance @returns {string} */
  pied(detail, alternance) {
    const pers = EdtPeriodes.liste();
    if (!detail) return "";
    return [
      alternance ? `Semaines A et B : le contenu de semaine B suit la barre oblique (A / <i>B</i>).` : "",
      periodesDuPiedTexte(pers),
    ]
      .filter(Boolean)
      .join(" ");
  },
  CSS:
    `.enTeteImpressionEmploiDuTemps{margin-bottom:2mm}.enTeteImpressionEmploiDuTemps h1{font-size:17pt}
.grilleImpressionEmploiDuTemps{position:relative;font-family:Glacis Lecture,sans-serif}.joursImpressionEmploiDuTemps{position:relative;height:24px;margin-bottom:3px}
.joursImpressionEmploiDuTemps b{position:absolute;top:0;text-align:center;font-size:13pt;color:${COULEURS_PREPARER.encre}}
.impressionEmploiDuTempsCorps{position:relative}.graduationDesHeures span{position:absolute;left:0;width:44px;text-align:right;transform:translateY(-50%);\
font-size:8pt;color:${COULEURS_PREPARER.repere}}
.impressionEmploiDuTempsLignes i{position:absolute;left:50px;right:0;border-top:1px dashed ${COULEURS_EDT_IMPRIME.ligneDHeure}}
.creneauImpressionEmploiDuTemps{position:absolute;box-sizing:border-box;border-radius:6px;border:1px solid color-mix(in srgb,var(--c) 45%,${COULEURS_PREPARER.papier});border-left:5px solid var(--c);
  background:color-mix(in srgb,var(--c) 14%,${COULEURS_PREPARER.papier}\
);padding:2px 5px;overflow:hidden;display:flex;flex-wrap:wrap;align-content:flex-start;align-items:center;gap:0 5px;line-height:1.15}
.creneauImpressionEmploiDuTemps.enParallele{border-left-style:dashed}.creneauImpressionEmploiDuTemps.creneauPause{background:${COULEURS_EDT_IMPRIME.fondDePause}\
;border-color:${COULEURS_EDT_IMPRIME.bordDePause};color:${COULEURS_PREPARER.texteDiscret}}
.iconeImpressionEmploiDuTemps{width:18px;height:18px;border-radius:5px;display:inline-grid;place-items:center;color:${COULEURS_PREPARER.texteSurFonce};flex:none}.iconeImpressionEmploiDuTemps ` +
    `svg.iconeSvg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.titreImpressionEmploiDuTemps{font-size:11pt;flex:1 1 60%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\
.titreImpressionEmploiDuTemps i{font-weight:600;color:${COULEURS_EDT_IMPRIME.texteDeDetail}}
.horaireImpressionEmploiDuTemps{font-size:7.5pt;color:${COULEURS_PREPARER.texteDiscret};width:100%}
.creneauImpressionEmploiDuTemps.creneauTresCourt .titreImpressionEmploiDuTemps{font-size:9.5pt}.creneauImpressionEmploiDuTemps.creneauTresCourt{align-content:center;flex-wrap:nowrap}
.creneauImpressionEmploiDuTemps.ligne{flex-wrap:nowrap;align-content:center}.titreImpressionEmploiDuTemps.activiteSeule{flex:1 1 auto}
.horaireImpressionEmploiDuTemps.activiteSeule{width:auto;flex:none;margin-left:auto;white-space:nowrap}
.grilleImpressionEmploiDuTemps.avecDetails .titreImpressionEmploiDuTemps{font-size:9pt;flex-basis:100%}
.grilleImpressionEmploiDuTemps.avecDetails .horaireImpressionEmploiDuTemps{font-size:7pt}
.lieuImpressionEmploiDuTemps{font-size:7pt;color:${COULEURS_EDT_IMPRIME.lieu};width:100%;font-weight:600}
.impressionEmploiDuTempsDetail{font-size:6.8pt;color:${COULEURS_EDT_IMPRIME.texteDeDetail}\
;font-style:italic;width:100%;line-height:1.12;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.impressionEmploiDuTempsPause{position:absolute;box-sizing:border-box;border-radius:6px;\
background:repeating-linear-gradient(-45deg,${COULEURS_EDT_IMPRIME.rayureDePause} 0 6px,${COULEURS_PREPARER.papier} 6px 12px);border:1px solid ${COULEURS_EDT_IMPRIME.bordDeRayure};
  display:flex;align-items:center;justify-content:center;gap:6px;font-size:8pt;color:${COULEURS_PREPARER.texteDiscret}}
.impressionEmploiDuTempsPied{margin:2mm 0 0;font-size:8pt;color:${COULEURS_EDT_IMPRIME.texteDeDetail}\
;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}`,
};

export { EdtImpression };
