/* PRÉPARER › GRAPHISME : frises à continuer ou à repasser, sur lignage réel
   (fiche A4 ou bandes à coller dans le cahier). Dessin SVG en millimètres.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), fiche par A4 ; emploie pastilleCouleur
     (compteurs.js).
   Données : lit et écrit reglages/preferences.json, section « prep », clé « graphisme » (par A4).
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { pastilleCouleur } from "./compteurs.js";
import { GR_COUL, GR_DEF, GR_FORMATS, GR_LIGNAGES, GR_MODES, GR_MOTIFS } from "./graphisme-donnees.js";
import { dessinDeLaReglure } from "./graphisme-reglure.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";
import { Preparer } from "./preparer.js";

/** Les couleurs des frises : le tracé à repasser et la ligne d'une feuille sans lignage. */
const COULEURS_FRISE = Object.freeze({ traitARepasser: "#a3abb5", ligneDeBaseSansLignage: "#7d8793" });

/** @typedef {import("./graphisme-donnees.js").Motif} Motif */
/** @typedef {ReturnType<typeof GR_DEF>} ModeleDeGraphisme les réglages d'une feuille de graphisme */
/** @typedef {ModeleDeGraphisme["frises"][number]} Frise une frise : motif, hauteur, mode, départ, couleur */
/** @typedef {{type: string, unite: number, nom?: string}} Lignage le lignage de la feuille */
/** @typedef {{H: number, svg: string}} BandeDessinee une bande dessinée : sa hauteur et son SVG */

/** où commence la première frise : après la marge du lignage @param {Lignage} lignage @param {number} unite @returns {number} */
function departDeLaFrise(lignage, unite) {
  if (lignage.type === "seyes") return 4 * unite;
  if (lignage.type === "carreaux") return 2 * unite;
  return 6;
}

/** un motif d'une frise : plein (modèle, début de la frise) ou en pointillés gris (à repasser)
 *  @param {string} trace @param {number} bande @param {boolean} plein @param {Frise} frise @param {Motif} motif @returns {string} */
function motifDeFriseHtml(trace, bande, plein, frise, motif) {
  const remplissage = plein && frise.plein && motif.forme ? frise.couleur : "none";
  const pointilles = plein ? "" : ` stroke-dasharray="1.1 1"`;
  return (
    `<path d="${trace}" transform="translate(0 ${bande})" fill="${remplissage}" ` +
    `stroke="${plein ? frise.couleur : COULEURS_FRISE.traitARepasser}" stroke-width="${plein ? 0.6 : 0.45}" ` +
    `stroke-linecap="round" stroke-linejoin="round"${pointilles}/>`
  );
}

/** les hauteurs de frise proposées : en interlignes (Seyès, lignes) ou en carreaux @param {Lignage} lignage @returns {number[]} */
function hauteursPossibles(lignage) {
  if (lignage.type === "mat") return [1, 2];
  if (lignage.type === "seyes") return [1, 2, 3, 4];
  return [1, 2, 3];
}

/** la case « Interlignes colorés » (lignage Seyès seulement) @param {ModeleDeGraphisme} modele @returns {string} */
function caseDesZonesHtml(modele) {
  return html`<label class="caseACocher"><input type="checkbox" id="graphismeZones"${modele.zones ? html` checked` : ""}> Interlignes colorés</label>`;
}

/** la liste des hauteurs d'une frise, en interlignes ou en carreaux @param {number[]} hauteurs @param {Frise} frise @param {Lignage} lignage @returns {string[]} */
function choixDeLaHauteurHtml(hauteurs, frise, lignage) {
  const unite = lignage.type === "seyes" || lignage.type === "mat" ? "interligne" : "carreau";
  return hauteurs.map(
    (/** @type {number} */ hauteur) =>
      html`<option value="${hauteur}"${+frise.h === hauteur ? html` selected` : ""}>${hauteur} ${unite}${hauteur > 1 ? "s" : ""}</option>`
  );
}

/** le nombre de motifs déjà tracés au début d'une frise @param {Frise} frise @returns {string} */
function choixDuDepartHtml(frise) {
  const options = [1, 2, 3, 4].map(
    (/** @type {number} */ numero) =>
      html`<option value="${numero}"${+frise.depart === numero ? html` selected` : ""}>${numero} motif${numero > 1 ? "s" : ""}</option>`
  );
  return html`<label>Départ <select data-champ="depart">${options}</select></label>`;
}

/** la case « Plein » des motifs qui ont une forme à remplir @param {Frise} frise @returns {string} */
function casePleinHtml(frise) {
  return html`<label class="caseACocher"><input type="checkbox" data-plein${frise.plein ? html` checked` : ""}> Plein</label>`;
}

/** Préparer › Graphisme : les fiches de tracés à repasser. */
const GenGraphisme = {
  zone: /** @type {ElementDePage} */ (/** @type {unknown} */ (null)),
  minuteurSaisie: /** @type {ReturnType<typeof setTimeout>|undefined} */ (undefined),
  /** Les réglages courants. @returns {ModeleDeGraphisme} */
  modele() {
    return A4.lire("graphisme", GR_DEF);
  },
  /** Modifie les réglages, puis redessine. @param {(modele: ModeleDeGraphisme) => void} action @param {boolean} [form] */
  regler(action, form = true) {
    const modele = this.modele();
    action(modele);
    A4.ecrire("graphisme", modele);
    if (form) this.formulaire();
    this.apercu();
  },
  /** hauteur d'une bande (mm) et position de la ligne de base @param {Lignage} lignage @param {number} h @returns {{H: number, base: number}} */
  bande(lignage, h) {
    const unite = lignage.unite;
    if (lignage.type === "seyes") {
      const groupes = Math.ceil((h + 0.5) / 4);
      return { H: 4 * unite * (groupes + 1), base: 4 * unite * groupes };
    }
    if (lignage.type === "mat") return { H: unite * (h + 1), base: unite * h + unite * 0.5 };
    return { H: unite * (h + 2), base: unite * (h + 1) };
  },
  /** une frise : motifs posés sur la ligne de base @param {Lignage} lignage @param {Frise} frise @param {number} largeurBande @param {number} bande @returns {string} */
  frise(lignage, frise, largeurBande, bande) {
    const unite = lignage.unite,
      hauteurFrise = frise.h * (lignage.type === "mat" ? unite : unite),
      motifPrincipal = GR_MOTIFS[frise.motif] || GR_MOTIFS.ponts,
      motifBis = GR_MOTIFS[frise.motif2];
    const pas = lignage.type === "seyes" ? unite : unite / 2,
      larg = (/** @type {Motif} */ motif) => Math.max(pas, Math.round((motif.k * hauteurFrise) / pas) * pas);
    const departX = departDeLaFrise(lignage, unite),
      /** @type {string[]} */
      dessin = [];
    let x = departX,
      i = 0;
    if (lignage.type === "blanc")
      dessin.push(
        `<line x1="2" y1="${bande}" x2="${largeurBande - 2}" y2="${bande}" stroke="${COULEURS_FRISE.ligneDeBaseSansLignage}" stroke-width=".3"/>`
      );
    while (true) {
      const motif = motifBis && i % 2 ? motifBis : motifPrincipal,
        w = larg(motif);
      if (x + w > largeurBande - 3) break;
      const plein = i < frise.depart || frise.mode === "modele";
      if (plein || frise.mode === "repasser") {
        const trace = motif.trace(x, hauteurFrise, w); // coordonnées en mm, ligne de base à 0
        dessin.push(motifDeFriseHtml(trace, bande, plein, frise, motif));
      }
      x += w;
      i++;
    }
    return dessin.join("");
  },
  /** Le texte de la consigne d'une frise. @param {Frise} frise @returns {string} */
  consigne(frise) {
    if (frise.mode === "repasser") return "Repasse en suivant les pointillés, puis continue.";
    if (frise.mode === "continuer") return "Continue la frise jusqu'au bout.";
    return "Observe, puis reproduis la frise en dessous.";
  },
  /** Dessine une bande de motifs en SVG. @param {Lignage} lignage @param {Frise} frise @param {number} largeurBande @param {boolean} [zones] @param {boolean} [modele] @returns {BandeDessinee} */
  svgBande(lignage, frise, largeurBande, zones, modele) {
    const { H: hauteurBande, base } = this.bande(lignage, frise.h);
    return {
      H: hauteurBande,
      svg:
        `<svg width="${largeurBande}mm" height="${hauteurBande}mm" viewBox="0 0 ${largeurBande} ${hauteurBande}" class="graphismeBandeSvg">` +
        `${dessinDeLaReglure(lignage, largeurBande, hauteurBande, zones)}` +
        `${this.frise(lignage, modele ? { ...frise, mode: "modele" } : frise, largeurBande, base)}</svg>`,
    };
  },
  /** Construit les pages de la feuille. @param {ModeleDeGraphisme} modele @returns {string[]} */
  pages(modele) {
    const lignage = GR_LIGNAGES[modele.lignage] || GR_LIGNAGES.seyes3,
      format = GR_FORMATS[modele.format] || GR_FORMATS.fiche,
      /** @type {string[][]} */
      pages = [],
      dispo = 297 - 22;
    if (modele.format === "fiche") {
      /** @type {string[]} */
      let cour = [],
        h = 22; // en-tête
      modele.frises.forEach((frise, i) => {
        const bande = this.svgBande(lignage, frise, format.w, modele.zones && lignage.type === "seyes"),
          bloc = `<div class="graphismeFrise"><div class="graphismeConsigne"><b>${i + 1}</b> ${this.consigne(frise)}</div>${bande.svg}</div>`,
          hautTotale = bande.H + 7.5;
        if (h + hautTotale > dispo && cour.length) {
          pages.push(cour);
          cour = [];
          h = 6;
        }
        cour.push(bloc);
        h += hautTotale;
      });
      if (cour.length) pages.push(cour);
      return pages.map((page, indice) =>
        A4.page(
          `${indice ? "" : A4.tete(esc(modele.titre || "Graphisme"))}<div class="graphismeListe">${page.join("")}</div>`
        )
      );
    }
    /* bandes à coller : le même modèle répété, avec des traits de coupe */
    const bandes = modele.frises.map(frise =>
      this.svgBande(lignage, frise, format.w, modele.zones && lignage.type === "seyes")
    );
    const hauteurBandes = bandes.reduce((somme, bande) => somme + bande.H, 0) + 2,
      colonnes = modele.format === "demi" ? 2 : 1,
      rangs = Math.max(1, Math.floor(dispo / (hauteurBandes + 3)));
    const une = `<div class="graphismeBandes" style="width:${format.w}mm">${bandes.map(bande => bande.svg).join("")}</div>`;
    return [
      A4.page(
        `<div class="graphismePlanche" style="grid-template-columns:repeat(${colonnes},${format.w}mm)">${Array(
          rangs * colonnes
        )
          .fill(une)
          .join("")}</div><div class="a4Pied">${esc(modele.titre || "Graphisme")} · découper sur les pointillés</div>`
      ),
    ];
  },
  CSS:
    `.graphismeListe{display:flex;flex-direction:column;gap:1.5mm}.graphismeFrise{break-inside:avoid}.graphismeConsigne{font-size:11.5pt;margin:0 ` +
    `0 1mm}.graphismeConsigne ` +
    `b{display:inline-block;min-width:5.5mm;height:5.5mm;border-radius:50%;background:${COULEURS_PREPARER.encre};color:${COULEURS_PREPARER.texteSurFonce}\
;text-align:center;font-size:9.5pt;line-height:5.5mm;margin-right:1.5mm}
.graphismeBandeSvg{display:block}.graphismePlanche{display:grid;gap:3mm ` +
    `6mm;justify-content:center;align-content:start;margin-top:2mm}.graphismeBandes{border:.3mm dashed ` +
    `${COULEURS_PREPARER.trait};padding:1mm 0;box-sizing:content-box}`,
  /** Dessine l'écran dans la zone donnée. @param {ElementDePage} zone */
  rendre(zone) {
    this.zone = zone;
    const hasardHtml = BarreSortie.de("grHas", "Frises au hasard : remplacer les frises par une série tirée au hasard");
    const imprimerHtml = BarreSortie.imprimer("grImp", "Imprimer", "Graphisme");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="graphismeFormulaire"></div>\
<div class="card editeurApercu"><div class="editeurApercuEntete"><b id="friseInformation">\
</b><span style="flex:1"></span>
      ${hasardHtml}${imprimerHtml}</div><div class="modeleZoneDeTravail a4Zone" id="graphismeZone"></div></div></div>`;
    elementExige("#grImp", zone).onclick = () => A4.imprimer("Graphisme", this.pages(this.modele()), { css: this.CSS });
    elementExige("#grHas", zone).onclick = () =>
      this.regler(x => {
        const motifs = A4.melanger(Object.keys(GR_MOTIFS)),
          n = x.format === "fiche" ? 6 : 3;
        x.frises = motifs.slice(0, n).map((motif, i) => ({
          motif,
          motif2: Math.random() < 0.25 ? motifs[(i + 5) % motifs.length] : "",
          h: x.lignage.startsWith("mat") ? 1 : 2,
          mode: Math.random() < 0.5 ? "repasser" : "continuer",
          depart: 2 + A4.hasard(2),
          couleur: GR_COUL[i % GR_COUL.length],
          plein: /** @type {boolean} */ (GR_MOTIFS[motif].forme && Math.random() < 0.3),
        }));
      });
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#graphismeFormulaire", this.zone);
    if (!formulaire) return;
    const modele = this.modele(),
      lignage = GR_LIGNAGES[modele.lignage];
    formulaire.innerHTML = html`${this.htmlFormulaire(modele, lignage)}`;
    this.brancherFeuille(formulaire);
    this.brancherFrises(formulaire);
  },
  /** le formulaire : le lignage et la feuille, les frises @param {ModeleDeGraphisme} modele @param {Lignage} lignage @returns {string} */
  htmlFormulaire(modele, lignage) {
    const hauteurs = hauteursPossibles(lignage);
    /** Dessine l'icône d'un motif. */
    const iconeDuMotif = (/** @type {string} */ k) => {
      const motif = GR_MOTIFS[k];
      const traces = [0, 1, 2].map(i => {
        const w = motif.k * 10;
        return html`<path d="${motif.trace(2 + i * w, 10, w)}" transform="translate(0 13)" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      });
      return html`<svg viewBox="0 0 ${4 + 3 * motif.k * 10} 16" class="graphismeIconeMotif">${traces}</svg>`;
    };
    const lignages = Object.entries(GR_LIGNAGES).map(
      ([cle, libelle]) =>
        html`<option value="${cle}"${modele.lignage === cle ? html` selected` : ""}>${libelle.nom}</option>`
    );
    const formatHtml = A4.seg(
      "format",
      modele.format,
      Object.entries(GR_FORMATS).map(([cle, format]) => [cle, format.nom])
    );
    const modes = (/** @type {Frise} */ frise) =>
      Object.entries(GR_MODES).map(
        ([cle, libelle]) => html`<option value="${cle}"${frise.mode === cle ? html` selected` : ""}>${libelle}</option>`
      );
    /* les motifs en options ; cle2 : « motif » (le premier) ou « motif2 » (en alternance) */
    const motifs = (/** @type {Frise} */ frise, /** @type {string} */ cle2) =>
      Object.entries(GR_MOTIFS).map(
        ([cle, motif]) =>
          html`<option value="${cle}"${/** @type {Record<string, unknown>} */ (frise)[cle2] === cle ? html` selected` : ""}>\
${cle2 === "motif2" ? "en alternance : " + motif.nom.toLowerCase() : motif.nom}</option>`
      );
    const frises = modele.frises.map(
      (
        /** @type {Frise} */ frise,
        /** @type {number} */ i
      ) => html`<div class="graphismeFormulaireFrise" data-frise="${i}">
        <div class="friseEntete"><b>${i + 1}</b><span class="friseIcone" style="color:${frise.couleur}">${iconeDuMotif(frise.motif)}</span>
          <select data-champ="motif" aria-label="Motif">${motifs(frise, "motif")}</select>
          <select data-champ="motif2" title="Alterner avec un second motif"><option value="">— seul —</option>${motifs(frise, "motif2")}</select>
          <span style="flex:1"></span><button class="btn mini" data-deplacement="-1" title="Monter">${svg("haut")}</button><button class="btn mini" data-deplacement="1" \
title="Descendre">${svg("bas")}</button><button class="btn mini" data-retirer title="Supprimer">${svg("fermer")}</button></div>
        <div class="friseBoutons"><select data-champ="mode" aria-label="Mode de tracé">${modes(frise)}</select>
          <label>Hauteur <select data-champ="h">${choixDeLaHauteurHtml(hauteurs, frise, lignage)}</select></label>
          ${frise.mode !== "modele" && choixDuDepartHtml(frise)}
          <span class="pastillesTeintes">${GR_COUL.map((/** @type {string} */ teinte) => pastilleCouleur(teinte, frise.couleur === teinte))}</span>
          ${!!GR_MOTIFS[frise.motif].forme && casePleinHtml(frise)}</div></div>`
    );
    return html`<h3>1. Le lignage et la feuille</h3>
      <div class="editeurLigne"><span>Lignage</span><select aria-label="Lignage" data-reglage="lignage">${lignages}</select>
        ${lignage.type === "seyes" && caseDesZonesHtml(modele)}</div>
      <div class="editeurLigne"><span>Format</span>${html.brut(formatHtml)}</div>
      <div class="editeurLigne"><span>Titre</span><input aria-label="Titre" type="text" id="graphismeTitre" aria-label="Titre" value="${modele.titre || ""}" style="flex:1"></div>
      <h3>2. Les frises</h3>
      <div class="graphismeFormulaireFrises">${frises}</div>
      <button class="btn" id="graphismeAjouterFrise">+ Ajouter une frise</button>`;
  },
  /** le lignage, la taille, les réglages, le titre @param {ElementDePage} formulaire */
  brancherFeuille(formulaire) {
    formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
    elementExige("[data-reglage=lignage]", formulaire).onchange = evenement =>
      this.regler(x => {
        x.lignage = /** @type {HTMLSelectElement} */ (evenement.target).value;
        const libelle = GR_LIGNAGES[x.lignage].type;
        x.frises.forEach((/** @type {Frise} */ frise) => {
          if (libelle === "mat") frise.h = Math.min(frise.h, 2);
          else if (libelle !== "seyes") frise.h = Math.min(frise.h, 3);
        });
      });
    $("#graphismeZones", formulaire)?.addEventListener("change", evenement =>
      this.regler(x => {
        x.zones = /** @type {HTMLInputElement} */ (evenement.target).checked;
      }, false)
    );
    formulaire.querySelectorAll("[data-cle-reglage]").forEach(
      bande =>
        (bande.onclick = () =>
          this.regler(x => {
            /** @type {Record<string, unknown>} */ (x)[/** @type {string} */ (bande.dataset.cleReglage)] =
              bande.dataset.valeurReglage;
          }))
    );
    elementExige("#graphismeTitre", formulaire).oninput = evenement => {
      clearTimeout(this.minuteurSaisie);
      this.minuteurSaisie = setTimeout(
        () =>
          this.regler(x => {
            x.titre = /** @type {HTMLInputElement} */ (evenement.target).value;
          }, false),
        250
      );
    };
  },
  /** chaque frise (motif, hauteur, couleur, retirer), en ajouter @param {ElementDePage} formulaire */
  brancherFrises(formulaire) {
    // chaque ligne du formulaire règle une frise de la feuille (x.frises[i])
    formulaire.querySelectorAll(".graphismeFormulaireFrise").forEach(ligne => {
      const i = +(/** @type {string} */ (ligne.dataset.frise));
      // la hauteur (h) et le départ (depart) sont des nombres, les autres champs restent du texte
      ligne.querySelectorAll("[data-champ]").forEach(
        selecteur =>
          (selecteur.onchange = () =>
            this.regler(x => {
              const valeur = /** @type {HTMLSelectElement} */ (selecteur).value,
                champ = /** @type {string} */ (selecteur.dataset.champ);
              /** @type {Record<string, unknown>} */ (x.frises[i])[champ] = ["h", "depart"].includes(champ)
                ? +valeur
                : valeur;
            }))
      );
      ligne.querySelectorAll(".pastilleTeinte").forEach(
        bande =>
          (bande.onclick = () =>
            this.regler(x => {
              x.frises[i].couleur = /** @type {string} */ (bande.dataset.teinte);
            }))
      );
      $("[data-plein]", ligne)?.addEventListener("change", evenement =>
        this.regler(x => {
          x.frises[i].plein = /** @type {HTMLInputElement} */ (evenement.target).checked;
        }, false)
      );
      elementExige("[data-retirer]", ligne).onclick = () =>
        this.regler(x => {
          x.frises.splice(i, 1);
        });
      // monter ou descendre la frise : échange avec sa voisine (rien aux extrémités)
      ligne.querySelectorAll("[data-deplacement]").forEach(
        bande =>
          (bande.onclick = () =>
            this.regler(x => {
              const k = i + +(/** @type {string} */ (bande.dataset.deplacement));
              if (k < 0 || k >= x.frises.length) return;
              [x.frises[i], x.frises[k]] = [x.frises[k], x.frises[i]];
            }))
      );
    });
    // nouvelle frise : même hauteur que la dernière, couleur suivante de la palette
    elementExige("#graphismeAjouterFrise", formulaire).onclick = () =>
      this.regler(x => {
        const derniere = x.frises[x.frises.length - 1];
        x.frises.push({
          motif: "vagues",
          motif2: "",
          h: derniere?.h || 2,
          mode: "repasser",
          depart: 2,
          couleur: GR_COUL[x.frises.length % GR_COUL.length],
          plein: false,
        });
      });
  },
  /** Dessine l'aperçu de la feuille. */
  apercu() {
    const zone = $("#graphismeZone", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele);
    A4.apercu(zone, pages, { css: this.CSS });
    elementExige("#friseInformation", this.zone).textContent =
      `${modele.frises.length} frise${modele.frises.length > 1 ? "s" : ""} · ${GR_FORMATS[modele.format].nom} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
  },
};
Preparer.declarerOutil("graphisme", {
  rang: 30,
  nom: "Graphisme",
  icone: "graphisme",
  aide: "Frises à repasser ou à continuer, sur un vrai lignage : fiche A4 ou bandes à coller.",
  rendre: /** @param {ElementDePage} zone */ zone => GenGraphisme.rendre(zone),
});

export { GenGraphisme };
