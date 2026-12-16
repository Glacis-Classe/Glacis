/* PRÉPARER › GRAPHISME : frises à continuer ou à repasser, sur lignage réel
   (fiche A4 ou bandes à coller dans le cahier). Dessin SVG en millimètres.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), fiche par A4 ; emploie pastilleCouleur
     (compteurs.js).
   Données : lit et écrit reglages/preferences.json, section « prep », clé « graphisme » (par A4).
   Accroches : aucune. */
import { $, esc, html } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { Preparer } from "./preparer.js";
import { pastilleCouleur } from "./compteurs.js";

const GR_LIGNAGES = {
  seyes3: { nom: "Seyès 3 mm", type: "seyes", unite: 3 },
  "seyes2.5": { nom: "Seyès 2,5 mm", type: "seyes", unite: 2.5 },
  seyes2: { nom: "Seyès 2 mm", type: "seyes", unite: 2 },
  carreaux: { nom: "Petits carreaux 5 mm", type: "carreaux", unite: 5 },
  mat1: { nom: "Maternelle 1 cm", type: "mat", unite: 10 },
  "mat1.5": { nom: "Maternelle 1,5 cm", type: "mat", unite: 15 },
  mat2: { nom: "Maternelle 2 cm", type: "mat", unite: 20 },
  blanc: { nom: "Page blanche (ligne de base)", type: "blanc", unite: 5 },
};
/* motifs : largeur relative à la hauteur, tracé d'une case (x, ligne de base 0, hauteur H, largeur w) */
const GR_MOTIFS = {
  batons: { nom: "Bâtons", k: 0.5, trace: (x, hauteurMotif, w) => `M${x + w / 2} 0V${-hauteurMotif}` },
  boucles: {
    nom: "Boucles",
    k: 0.75,
    lie: true,
    trace: (x, hauteurMotif, w) =>
      `M${x} 0C${x + 0.98 * w} ${-0.2 * hauteurMotif} ${x + 0.98 * w} ${-hauteurMotif} ${x + 0.5 * w} ${-hauteurMotif}` +
      `C${x + 0.02 * w} ${-hauteurMotif} ${x + 0.02 * w} ${-0.2 * hauteurMotif} ${x + w} 0`,
  },
  ponts: {
    nom: "Ponts",
    k: 0.8,
    lie: true,
    trace: (x, hauteurMotif, w) => `M${x} 0C${x} ${-1.33 * hauteurMotif} ${x + w} ${-1.33 * hauteurMotif} ${x + w} 0`,
  },
  coupes: {
    nom: "Coupes",
    k: 0.8,
    lie: true,
    trace: (x, hauteurMotif, w) =>
      `M${x} ${-hauteurMotif}C${x} ${0.33 * hauteurMotif} ${x + w} ${0.33 * hauteurMotif} ${x + w} ${-hauteurMotif}`,
  },
  vagues: {
    nom: "Vagues",
    k: 1.3,
    lie: true,
    /** Trace le contour de ce motif (coordonnées en mm). */
    trace: (x, hauteurMotif, w) => {
      let trace = "";
      for (let i = 0; i <= 24; i++) {
        const fraction = i / 24;
        trace += `${i ? "L" : "M"}${(x + fraction * w).toFixed(2)} ${(-hauteurMotif / 2 - (hauteurMotif / 2) * Math.sin(2 * Math.PI * fraction)).toFixed(2)}`;
      }
      return trace;
    },
  },
  creneaux: {
    nom: "Créneaux",
    k: 1,
    lie: true,
    trace: (x, hauteurMotif, w) => `M${x} 0V${-hauteurMotif}H${x + w / 2}V0H${x + w}`,
  },
  zigzags: {
    nom: "Zigzags",
    k: 0.8,
    lie: true,
    trace: (x, hauteurMotif, w) => `M${x} 0L${x + w / 2} ${-hauteurMotif}L${x + w} 0`,
  },
  ronds: {
    nom: "Ronds",
    k: 1.35,
    forme: true,
    /** Trace le contour de ce motif (coordonnées en mm). */
    trace: (x, hauteurMotif, w) => {
      const centreX = x + w / 2,
        rayon = hauteurMotif / 2;
      return `M${centreX - rayon} ${-rayon}a${rayon} ${rayon} 0 1 0 ${2 * rayon} 0a${rayon} ${rayon} 0 1 0 ${-2 * rayon} 0Z`;
    },
  },
  carres: {
    nom: "Carrés",
    k: 1.4,
    forme: true,
    trace: (x, hauteurMotif, w) => `M${x + (w - hauteurMotif) / 2} 0V${-hauteurMotif}H${x + (w + hauteurMotif) / 2}V0Z`,
  },
  triangles: {
    nom: "Triangles",
    k: 1.35,
    forme: true,
    trace: (x, hauteurMotif, w) =>
      `M${x + w / 2 - 0.55 * hauteurMotif} 0L${x + w / 2} ${-hauteurMotif}L${x + w / 2 + 0.55 * hauteurMotif} 0Z`,
  },
  losanges: {
    nom: "Losanges",
    k: 1.1,
    forme: true,
    trace: (x, hauteurMotif, w) =>
      `M${x + w / 2} ${-hauteurMotif}L${x + w / 2 + 0.4 * hauteurMotif} ${-hauteurMotif / 2}L${x + w / 2} 0L${x + w / 2 - 0.4 * hauteurMotif} ${-hauteurMotif / 2}Z`,
  },
  paves: {
    nom: "Pavés",
    k: 1.6,
    forme: true,
    trace: (x, hauteurMotif, w) =>
      `M${x + (w - 1.2 * hauteurMotif) / 2} 0V${-hauteurMotif}H${x + (w + 1.2 * hauteurMotif) / 2}V0Z`,
  },
};
const GR_MODES = { repasser: "À repasser puis continuer", continuer: "À continuer", modele: "Modèle complet" };
const GR_COUL = ["#2f6fd6", "#d23b3b", "#2a8f51", "#e0761e", "#8e44ad", "#1d2733"];
const GR_FORMATS = {
  fiche: { nom: "Fiche A4", w: 186 },
  b24: { nom: "Bandes cahier 24 × 32", w: 186 },
  b17: { nom: "Bandes cahier 17 × 22", w: 150 },
  demi: { nom: "Bandes demi-page", w: 90 },
};
/** Les réglages de départ d'une feuille de graphisme. */
const GR_DEF = () => ({
  lignage: "seyes3",
  format: "fiche",
  zones: false,
  titre: "Graphisme",
  frises: [
    { motif: "ponts", motif2: "", h: 2, mode: "repasser", depart: 2, couleur: "#2f6fd6", plein: false },
    { motif: "coupes", motif2: "", h: 2, mode: "repasser", depart: 2, couleur: "#d23b3b", plein: false },
    { motif: "boucles", motif2: "", h: 2, mode: "continuer", depart: 3, couleur: "#2a8f51", plein: false },
    { motif: "zigzags", motif2: "", h: 2, mode: "continuer", depart: 2, couleur: "#e0761e", plein: false },
    { motif: "creneaux", motif2: "", h: 2, mode: "repasser", depart: 2, couleur: "#8e44ad", plein: false },
    { motif: "ronds", motif2: "carres", h: 2, mode: "continuer", depart: 4, couleur: "#2f6fd6", plein: false },
  ],
});
/* où commence la première frise : après la marge du lignage */
function departDeLaFrise(lignage, unite) {
  if (lignage.type === "seyes") return 4 * unite;
  if (lignage.type === "carreaux") return 2 * unite;
  return 6;
}

/* un motif d'une frise : plein (modèle, début de la frise) ou en pointillés gris (à repasser) */
function motifDeFriseHtml(trace, bande, plein, frise, motif) {
  const remplissage = plein && frise.plein && motif.forme ? frise.couleur : "none";
  const pointilles = plein ? "" : ` stroke-dasharray="1.1 1"`;
  return (
    `<path d="${trace}" transform="translate(0 ${bande})" fill="${remplissage}" ` +
    `stroke="${plein ? frise.couleur : "#a3abb5"}" stroke-width="${plein ? 0.6 : 0.45}" ` +
    `stroke-linecap="round" stroke-linejoin="round"${pointilles}/>`
  );
}

/* les hauteurs de frise proposées : en interlignes (Seyès, lignes) ou en carreaux */
function hauteursPossibles(lignage) {
  if (lignage.type === "mat") return [1, 2];
  if (lignage.type === "seyes") return [1, 2, 3, 4];
  return [1, 2, 3];
}

/* la case « Interlignes colorés » (lignage Seyès seulement) */
function caseDesZonesHtml(modele) {
  return html`<label class="caseACocher"><input type="checkbox" id="graphismeZones"${modele.zones ? html` checked` : ""}> Interlignes colorés</label>`;
}

/* la liste des hauteurs d'une frise, en interlignes ou en carreaux */
function choixDeLaHauteurHtml(hauteurs, frise, lignage) {
  const unite = lignage.type === "seyes" || lignage.type === "mat" ? "interligne" : "carreau";
  return hauteurs.map(
    hauteur =>
      html`<option value="${hauteur}"${+frise.h === hauteur ? html` selected` : ""}>${hauteur} ${unite}${hauteur > 1 ? "s" : ""}</option>`
  );
}

/* le nombre de motifs déjà tracés au début d'une frise */
function choixDuDepartHtml(frise) {
  const options = [1, 2, 3, 4].map(
    numero =>
      html`<option value="${numero}"${+frise.depart === numero ? html` selected` : ""}>${numero} motif${numero > 1 ? "s" : ""}</option>`
  );
  return html`<label>Départ <select data-champ="depart">${options}</select></label>`;
}

/* la case « Plein » des motifs qui ont une forme à remplir */
function casePleinHtml(frise) {
  return html`<label class="caseACocher"><input type="checkbox" data-plein${frise.plein ? html` checked` : ""}> Plein</label>`;
}

/** Préparer › Graphisme : les fiches de tracés à repasser. */
const GenGraphisme = {
  modele() {
    return A4.lire("graphisme", GR_DEF);
  },
  /** Modifie les réglages, puis redessine. */
  regler(action, form = true) {
    const modele = this.modele();
    action(modele);
    A4.ecrire("graphisme", modele);
    if (form) this.formulaire();
    this.apercu();
  },
  /* hauteur d'une bande (mm) et position de la ligne de base */
  bande(lignage, h) {
    const unite = lignage.unite;
    if (lignage.type === "seyes") {
      const groupes = Math.ceil((h + 0.5) / 4);
      return { H: 4 * unite * (groupes + 1), base: 4 * unite * groupes };
    }
    if (lignage.type === "mat") return { H: unite * (h + 1), base: unite * h + unite * 0.5 };
    return { H: unite * (h + 2), base: unite * (h + 1) };
  },
  /* lignage d'une bande (W × H mm) */
  fond(lignage, largeurBande, hauteurBande, zones) {
    const unite = lignage.unite,
      dessin = [];
    if (lignage.type === "seyes") {
      if (zones)
        for (let j = 0; j * unite < hauteurBande - 0.01; j++) {
          const teinte = ["#fff2b3", "#efe2cc", "#f2f7ff", "#e1eeff"][(j + 1) % 4];
          dessin.push(`<rect x="0" y="${j * unite}" width="${largeurBande}" height="${unite}" fill="${teinte}"/>`);
        }
      for (let x = 0; x <= largeurBande + 0.01; x += 4 * unite)
        dessin.push(`<line x1="${x}" y1="0" x2="${x}" y2="${hauteurBande}" stroke="#cbc5ee" stroke-width=".13"/>`);
      for (let j = 0; j * unite <= hauteurBande + 0.01; j++)
        dessin.push(
          `<line x1="0" y1="${j * unite}" x2="${largeurBande}" y2="${j * unite}" stroke="${j % 4 === 0 ? "#8c80d4" : "#cbc5ee"}" stroke-width="${j % 4 === 0 ? 0.26 : 0.13}"/>`
        );
    } else if (lignage.type === "carreaux") {
      for (let x = 0; x <= largeurBande + 0.01; x += unite)
        dessin.push(`<line x1="${x}" y1="0" x2="${x}" y2="${hauteurBande}" stroke="#b9cbe0" stroke-width=".15"/>`);
      for (let y = 0; y <= hauteurBande + 0.01; y += unite)
        dessin.push(`<line x1="0" y1="${y}" x2="${largeurBande}" y2="${y}" stroke="#b9cbe0" stroke-width=".15"/>`);
    } else if (lignage.type === "mat") {
      for (let y = unite * 0.5; y <= hauteurBande + 0.01; y += unite) {
        dessin.push(`<line x1="0" y1="${y}" x2="${largeurBande}" y2="${y}" stroke="#7d93ad" stroke-width=".35"/>`);
        if (y + unite / 2 < hauteurBande)
          dessin.push(
            `<line x1="0" y1="${y + unite / 2}" x2="${largeurBande}" y2="${y + unite / 2}" stroke="#a9b9cc" stroke-width=".25" stroke-dasharray="1.5 1.2"/>`
          );
      }
    }
    return dessin.join("");
  },
  /* une frise : motifs posés sur la ligne de base */
  frise(lignage, frise, largeurBande, bande) {
    const unite = lignage.unite,
      hauteurFrise = frise.h * (lignage.type === "mat" ? unite : unite),
      motifPrincipal = GR_MOTIFS[frise.motif] || GR_MOTIFS.ponts,
      motifBis = GR_MOTIFS[frise.motif2];
    const pas = lignage.type === "seyes" ? unite : unite / 2,
      larg = motif => Math.max(pas, Math.round((motif.k * hauteurFrise) / pas) * pas);
    const departX = departDeLaFrise(lignage, unite),
      dessin = [];
    let x = departX,
      i = 0;
    if (lignage.type === "blanc")
      dessin.push(
        `<line x1="2" y1="${bande}" x2="${largeurBande - 2}" y2="${bande}" stroke="#7d8793" stroke-width=".3"/>`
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
  /** Le texte de la consigne d'une frise. */
  consigne(frise) {
    if (frise.mode === "repasser") return "Repasse en suivant les pointillés, puis continue.";
    if (frise.mode === "continuer") return "Continue la frise jusqu'au bout.";
    return "Observe, puis reproduis la frise en dessous.";
  },
  /** Dessine une bande de motifs en SVG. */
  svgBande(lignage, frise, largeurBande, zones, modele) {
    const { H: hauteurBande, base } = this.bande(lignage, frise.h);
    return {
      H: hauteurBande,
      svg:
        `<svg width="${largeurBande}mm" height="${hauteurBande}mm" viewBox="0 0 ${largeurBande} ${hauteurBande}" class="graphismeBandeSvg">` +
        `${this.fond(lignage, largeurBande, hauteurBande, zones)}` +
        `${this.frise(lignage, modele ? { ...frise, mode: "modele" } : frise, largeurBande, base)}</svg>`,
    };
  },
  /** Construit les pages de la feuille. */
  pages(modele) {
    const lignage = GR_LIGNAGES[modele.lignage] || GR_LIGNAGES.seyes3,
      format = GR_FORMATS[modele.format] || GR_FORMATS.fiche,
      pages = [],
      dispo = 297 - 22;
    if (modele.format === "fiche") {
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
    `b{display:inline-block;min-width:5.5mm;height:5.5mm;border-radius:50%;background:#1d2733;color:#fff;text-align:center;font-size:9.5pt;line-height:5.5mm;margin-right:1.5mm}
.graphismeBandeSvg{display:block}.graphismePlanche{display:grid;gap:3mm ` +
    `6mm;justify-content:center;align-content:start;margin-top:2mm}.graphismeBandes{border:.3mm dashed ` +
    `#8a929c;padding:1mm 0;box-sizing:content-box}`,
  /** Dessine l'écran dans la zone donnée. */
  rendre(zone) {
    this.zone = zone;
    const hasardHtml = BarreSortie.de("grHas", "Frises au hasard : remplacer les frises par une série tirée au hasard");
    const imprimerHtml = BarreSortie.imprimer("grImp", "Imprimer", "Graphisme");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="grForm"></div><div class="card editeurApercu"><div class="editeurApercuEntete"><b id="grInfo">\
</b><span style="flex:1"></span>
      ${html.brut(hasardHtml)}${html.brut(imprimerHtml)}</div><div class="meZone a4Zone" id="grZone"></div></div></div>`;
    $("#grImp", zone).onclick = () => A4.imprimer("Graphisme", this.pages(this.modele()), { css: this.CSS });
    $("#grHas", zone).onclick = () =>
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
          plein: GR_MOTIFS[motif].forme && Math.random() < 0.3,
        }));
      });
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#grForm", this.zone);
    if (!formulaire) return;
    const modele = this.modele(),
      lignage = GR_LIGNAGES[modele.lignage];
    formulaire.innerHTML = this.htmlFormulaire(modele, lignage);
    this.brancherFeuille(formulaire);
    this.brancherFrises(formulaire);
  },
  /* le formulaire : le lignage et la feuille, les frises */
  htmlFormulaire(modele, lignage) {
    const hauteurs = hauteursPossibles(lignage);
    /** Dessine l'icône d'un motif. */
    const iconeDuMotif = k => {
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
      Object.entries(GR_FORMATS).map(([cle, x]) => [cle, x.nom])
    );
    const modes = frise =>
      Object.entries(GR_MODES).map(
        ([cle, libelle]) => html`<option value="${cle}"${frise.mode === cle ? html` selected` : ""}>${libelle}</option>`
      );
    /* les motifs en options ; cle2 : « motif » (le premier) ou « motif2 » (en alternance) */
    const motifs = (frise, cle2) =>
      Object.entries(GR_MOTIFS).map(
        ([cle, x]) =>
          html`<option value="${cle}"${frise[cle2] === cle ? html` selected` : ""}>${cle2 === "motif2" ? "en alternance : " + x.nom.toLowerCase() : x.nom}</option>`
      );
    const frises = modele.frises.map(
      (frise, i) => html`<div class="graphismeFormulaireFrise" data-frise="${i}">
        <div class="grFrH"><b>${i + 1}</b><span class="grIcW" style="color:${frise.couleur}">${iconeDuMotif(frise.motif)}</span>
          <select data-champ="motif" aria-label="Motif">${motifs(frise, "motif")}</select>
          <select data-champ="motif2" title="Alterner avec un second motif"><option value="">— seul —</option>${motifs(frise, "motif2")}</select>
          <span style="flex:1"></span><button class="btn mini" data-deplacement="-1" title="Monter">${html.brut(svg("haut"))}</button><button class="btn mini" data-deplacement="1" \
title="Descendre">${html.brut(svg("bas"))}</button><button class="btn mini" data-x title="Supprimer">${html.brut(svg("fermer"))}</button></div>
        <div class="grFrB"><select data-champ="mode" aria-label="Mode de tracé">${modes(frise)}</select>
          <label>Hauteur <select data-champ="h">${choixDeLaHauteurHtml(hauteurs, frise, lignage)}</select></label>
          ${frise.mode !== "modele" && choixDuDepartHtml(frise)}
          <span class="pastillesTeintes">${GR_COUL.map(teinte => pastilleCouleur(teinte, frise.couleur === teinte))}</span>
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
  /* le lignage, la taille, les réglages, le titre */
  brancherFeuille(formulaire) {
    formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
    $("[data-reglage=lignage]", formulaire).onchange = evenement =>
      this.regler(x => {
        x.lignage = evenement.target.value;
        const libelle = GR_LIGNAGES[x.lignage].type;
        x.frises.forEach(frise => {
          if (libelle === "mat") frise.h = Math.min(frise.h, 2);
          else if (libelle !== "seyes") frise.h = Math.min(frise.h, 3);
        });
      });
    $("#graphismeZones", formulaire)?.addEventListener("change", evenement =>
      this.regler(x => {
        x.zones = evenement.target.checked;
      }, false)
    );
    formulaire.querySelectorAll("[data-k]").forEach(
      bande =>
        (bande.onclick = () =>
          this.regler(x => {
            x[bande.dataset.k] = bande.dataset.v;
          }))
    );
    $("#graphismeTitre", formulaire).oninput = evenement => {
      clearTimeout(this.minuteurSaisie);
      this.minuteurSaisie = setTimeout(
        () =>
          this.regler(x => {
            x.titre = evenement.target.value;
          }, false),
        250
      );
    };
  },
  /* chaque frise (motif, hauteur, couleur, retirer), en ajouter */
  brancherFrises(formulaire) {
    // chaque ligne du formulaire règle une frise de la feuille (x.frises[i])
    formulaire.querySelectorAll(".graphismeFormulaireFrise").forEach(ligne => {
      const i = +ligne.dataset.frise;
      // la hauteur (h) et le départ (depart) sont des nombres, les autres champs restent du texte
      ligne.querySelectorAll("[data-champ]").forEach(
        selecteur =>
          (selecteur.onchange = () =>
            this.regler(x => {
              const valeur = selecteur.value;
              x.frises[i][selecteur.dataset.champ] = ["h", "depart"].includes(selecteur.dataset.champ)
                ? +valeur
                : valeur;
            }))
      );
      ligne.querySelectorAll(".pastilleTeinte").forEach(
        bande =>
          (bande.onclick = () =>
            this.regler(x => {
              x.frises[i].couleur = bande.dataset.teinte;
            }))
      );
      $("[data-plein]", ligne)?.addEventListener("change", evenement =>
        this.regler(x => {
          x.frises[i].plein = evenement.target.checked;
        }, false)
      );
      $("[data-x]", ligne).onclick = () =>
        this.regler(x => {
          x.frises.splice(i, 1);
        });
      // monter ou descendre la frise : échange avec sa voisine (rien aux extrémités)
      ligne.querySelectorAll("[data-deplacement]").forEach(
        bande =>
          (bande.onclick = () =>
            this.regler(x => {
              const k = i + +bande.dataset.deplacement;
              if (k < 0 || k >= x.frises.length) return;
              [x.frises[i], x.frises[k]] = [x.frises[k], x.frises[i]];
            }))
      );
    });
    // nouvelle frise : même hauteur que la dernière, couleur suivante de la palette
    $("#graphismeAjouterFrise", formulaire).onclick = () =>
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
    const zone = $("#grZone", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele);
    A4.apercu(zone, pages, { css: this.CSS });
    $("#grInfo", this.zone).textContent =
      `${modele.frises.length} frise${modele.frises.length > 1 ? "s" : ""} · ${GR_FORMATS[modele.format].nom} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
  },
};
Preparer.declarerOutil("graphisme", {
  rang: 30,
  nom: "Graphisme",
  icone: "graphisme",
  aide: "Frises à repasser ou à continuer, sur un vrai lignage : fiche A4 ou bandes à coller.",
  rendre: zone => GenGraphisme.rendre(zone),
});

export { GenGraphisme };
