/* PRÉPARER › COMPTEURS DE RÉUSSITE : une jauge graduée que l'élève colorie
   jusqu'au nombre de réussites ; paliers de couleur (avec un nom facultatif).
   Affiche (1 par page) ou vignettes à découper (4, 12, 20 par page).
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil) ; les formes illustrées sont dans
     compteurs-formes.js ; pastilleCouleur sert aussi au graphisme.
   Données : lit et écrit reglages/preferences.json, section « prep », clé « compteurs » (par A4).
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { $, esc, html } from "../coeur/page.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { CPT_FORMES, FormesDesCompteurs } from "./compteurs-formes.js";
import { Preparer } from "./preparer.js";

const CPT_FORMATS = {
  affiche: { nom: "Affiche (1 par page)", colonnes: 1, rangees: 1 },
  v2: { nom: "2 par page", colonnes: 1, rangees: 2 },
  v4: { nom: "4 par page", colonnes: 1, rangees: 4 },
  v6: { nom: "6 par page", colonnes: 2, rangees: 3 },
  v12: { nom: "12 par page", colonnes: 2, rangees: 6 },
  v20: { nom: "20 par page", colonnes: 2, rangees: 10 },
};
const CPT_COUL = ["#e74c3c", "#f39c12", "#f1c40f", "#7bc043", "#2a8f51", "#2f6fd6", "#8e44ad"];
/* nom d'une couleur des palettes de Préparer (Compteurs, Graphisme) : étiquette au survol et lecteur d'écran */
const COUL_NOM = {
  "#e74c3c": "Rouge",
  "#d23b3b": "Rouge",
  "#f39c12": "Orange",
  "#e0761e": "Orange",
  "#f1c40f": "Jaune",
  "#7bc043": "Vert clair",
  "#2a8f51": "Vert",
  "#2f6fd6": "Bleu",
  "#8e44ad": "Violet",
  "#1d2733": "Noir",
};
/** Une pastille de couleur à choisir (Compteurs, Graphisme). @param {string} teinte la couleur @param {boolean} choisie @returns {string} */
const pastilleCouleur = (teinte, choisie) =>
  html`<button type="button" class="pastilleTeinte${choisie ? " on" : ""}" data-teinte="${teinte}" style="background:${teinte}" title="${COUL_NOM[teinte] || teinte}" \
aria-label="${COUL_NOM[teinte] || teinte}" aria-pressed="${!!choisie}"></button>`;
/** Les réglages de départ d'un compteur. */
const CPT_DEF = () => ({
  crans: 20,
  premiereLegende: "Lecture flash",
  secondeLegende: "",
  couleur: true,
  forme: "barre",
  format: "v4",
  nombreCompteurs: 4,
  prenom: true,
  chiffres: "auto",
  paliers: [
    { limite: 25, couleur: "#e74c3c", nom: "" },
    { limite: 50, couleur: "#f39c12", nom: "" },
    { limite: 75, couleur: "#f1c40f", nom: "" },
    { limite: 100, couleur: "#2a8f51", nom: "" },
  ],
});
/* tous les combien de crans écrire un chiffre : aucun, chaque cran, ou selon la longueur
   (chaque cran jusqu'à 20, puis tous les 5, 10 ou 25) */
function pasDesChiffres(chiffres, n) {
  if (chiffres === "aucun") return 0;
  if (chiffres === "tous" || n <= 20) return 1;
  if (n <= 50) return 5;
  if (n <= 120) return 10;
  return 25;
}

/* les deux légendes écrites au-dessus d'un compteur */
function legendesHtml(modele) {
  const premiere = modele.premiereLegende ? `<div class="cptL1">${esc(modele.premiereLegende)}</div>` : "";
  const seconde = modele.secondeLegende ? `<div class="cptL2">${esc(modele.secondeLegende)}</div>` : "";
  return premiere + seconde;
}

/* la valeur d'un bouton de réglage : « true » et « false » deviennent des booléens */
function valeurDuBouton(valeur) {
  if (valeur === "true") return true;
  if (valeur === "false") return false;
  return valeur;
}

/** Préparer › Compteurs de réussite : la jauge graduée à colorier et ses fiches. */
const GenCompteurs = {
  /** Les réglages du compteur courant. */
  modele() {
    const modele = A4.lire("compteurs", CPT_DEF);
    if (!CPT_FORMES[modele.forme]) modele.forme = "barre";
    return modele;
  },
  /** Modifie les réglages, puis redessine. */
  regler(action, form = true) {
    const modele = this.modele();
    action(modele);
    modele.crans = Math.max(1, Math.min(CPT_FORMES[modele.forme]?.max || 250, modele.crans));
    modele.paliers.sort((premier, second) => premier.limite - second.limite);
    if (modele.paliers.length) modele.paliers[modele.paliers.length - 1].limite = 100;
    A4.ecrire("compteurs", modele);
    if (form) this.formulaire();
    this.apercu();
  },
  /* couleur du cran k (1..n) selon les paliers */
  palier(modele, k) {
    return FormesDesCompteurs.palier(modele, k);
  },
  pale: teinte => teinte + "38",
  /* limites des paliers de la jauge : trait épais, nom du palier (J : la géométrie de la jauge) */
  limitesPaliers(dessin, modele, jauge) {
    const { n, vert, departX, departY, longueur, largeurCase, epaisseur, pasNum } = jauge;
    let deb = 0;
    modele.paliers.forEach((palier, i) => {
      const fin = Math.round((palier.limite / 100) * n);
      if (fin <= deb) return;
      const debutPalier = deb * largeurCase,
        finPalier = fin * largeurCase;
      if (i < modele.paliers.length - 1) {
        const trace = vert
          ? `M${departX - 1.5} ${(departY + longueur - finPalier).toFixed(2)}h${epaisseur + 3}`
          : `M${(departX + finPalier).toFixed(2)} ${departY - 1.5}v${epaisseur + 3}`;
        dessin.push(`<path d="${trace}" stroke="${modele.couleur ? palier.couleur : "#1d2733"}" stroke-width=".9"/>`);
      }
      if (modele.couleur)
        dessin.push(
          vert
            ? `<rect x="${departX - 2.2}" y="${(departY + longueur - finPalier).toFixed(2)}" width="1.6" height="${(finPalier - debutPalier).toFixed(2)}" fill="${palier.couleur}"/>`
            : `<rect x="${(departX + debutPalier).toFixed(2)}" y="${departY - 2.2}" width="${(finPalier - debutPalier).toFixed(2)}" height="1.6" fill="${palier.couleur}"/>`
        );
      if (palier.nom) {
        const taillePolice = 3.4,
          teinte = modele.couleur ? palier.couleur : "#1d2733",
          ecartSous = pasNum ? 9.5 : 5;
        dessin.push(
          vert
            ? `<text x="${departX - 3.5}" y="${(departY + longueur - (debutPalier + finPalier) / 2).toFixed(2)}"` +
                ` font-size="${taillePolice}" text-anchor="end"` +
                ` font-family="Glacis Lecture" font-weight="700" fill="${teinte}">${esc(palier.nom)}</text>`
            : `<text x="${(departX + (debutPalier + finPalier) / 2).toFixed(2)}" y="${(departY + epaisseur + ecartSous).toFixed(2)}"` +
                ` font-size="${taillePolice}" text-anchor="middle"` +
                ` font-family="Glacis Lecture" font-weight="700" fill="${teinte}">${esc(palier.nom)}</text>`
        );
      }
      deb = fin;
    });
  },
  /* crayon : gomme et virole à gauche, pointe taillée à droite */
  boutsCrayon(dessin, modele, jauge) {
    const { departX, departY, longueur, epaisseur, ecartGauche, ecartDroit } = jauge;
    const arrondir = valeur => valeur.toFixed(2),
      trait = `stroke="#1d2733" stroke-width=".6" stroke-linejoin="round"`;
    const largeurPointe = ecartGauche * 0.55,
      xGauche = departX - ecartGauche;
    dessin.push(
      `<path d="M${arrondir(xGauche + largeurPointe)} ${arrondir(departY)}H${arrondir(xGauche + epaisseur * 0.35)}` +
        `a${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)} 0 0 0 -${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)}` +
        `V${arrondir(departY + epaisseur * 0.65)}a${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)} 0 0 0 ${arrondir(epaisseur * 0.35)} ${arrondir(epaisseur * 0.35)}` +
        `H${arrondir(xGauche + largeurPointe)}z"` +
        ` fill="${modele.couleur ? "#f4a6b7" : "#fff"}" ${trait}/>`
    );
    dessin.push(
      `<rect x="${arrondir(xGauche + largeurPointe)}" y="${arrondir(departY - 0.4)}"` +
        ` width="${arrondir(ecartGauche - largeurPointe)}" height="${arrondir(epaisseur + 0.8)}" fill="${modele.couleur ? "#c9cfd6" : "#fff"}" ${trait}/>` +
        `<path d="M${arrondir(xGauche + largeurPointe + (ecartGauche - largeurPointe) / 3)} ${arrondir(departY - 0.4)}v${arrondir(epaisseur + 0.8)}` +
        `M${arrondir(xGauche + largeurPointe + (2 * (ecartGauche - largeurPointe)) / 3)} ${arrondir(departY - 0.4)}v${arrondir(epaisseur + 0.8)}"` +
        ` stroke="#1d2733" stroke-width=".3"/>`
    );
    const xFin = departX + longueur,
      xPointe = xFin + ecartDroit;
    dessin.push(
      `<path d="M${arrondir(xFin)} ${arrondir(departY)}L${arrondir(xPointe)} ${arrondir(departY + epaisseur / 2)}L${arrondir(xFin)} ${arrondir(departY + epaisseur)}z"` +
        ` fill="${modele.couleur ? "#f2d2a4" : "#fff"}" ${trait}/>`
    );
    dessin.push(
      `<path d="M${arrondir(xFin + ecartDroit * 0.64)} ${arrondir(departY + epaisseur * 0.32)}L${arrondir(xPointe)} ${arrondir(departY + epaisseur / 2)}` +
        `L${arrondir(xFin + ecartDroit * 0.64)} ${arrondir(departY + epaisseur * 0.68)}z" fill="#4a5560" ${trait}/>`
    );
  },
  /* un rectangle par cran (teinté selon son palier si la couleur est choisie), avec son chiffre quand il en a un */
  crans(dessin, modele, jauge) {
    const { n, vert, departX, departY, longueur, largeurCase, epaisseur, pasNum } = jauge;
    for (let k = 1; k <= n; k++) {
      const palier = this.palier(modele, k),
        fond = modele.couleur && modele.paliers.length ? this.pale(palier.couleur) : "#fff";
      const [x, y, w, h] = vert
        ? [departX, departY + longueur - k * largeurCase, epaisseur, largeurCase]
        : [departX + (k - 1) * largeurCase, departY, largeurCase, epaisseur];
      dessin.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}"` +
          ` fill="${fond}" stroke="#5a6470" stroke-width="${n > 100 ? 0.12 : 0.22}"/>`
      );
      if (pasNum && (k % pasNum === 0 || pasNum === 1)) {
        const taillePolice = Math.min(4.2, Math.max(2.1, (pasNum === 1 ? largeurCase : largeurCase * pasNum) * 0.55));
        if (vert)
          dessin.push(
            `<text x="${(departX + epaisseur + 1.6).toFixed(2)}" y="${(y + h / 2 + taillePolice * 0.35).toFixed(2)}"` +
              ` font-size="${taillePolice.toFixed(2)}" font-family="Glacis Lecture" fill="#3a4552">${k}</text>`
          );
        else
          dessin.push(
            `<text x="${(x + w / 2).toFixed(2)}" y="${(departY + epaisseur + taillePolice + 0.8).toFixed(2)}"` +
              ` font-size="${taillePolice.toFixed(2)}" text-anchor="middle" font-family="Glacis Lecture" fill="#3a4552">${k}</text>`
          );
      }
    }
  },
  /* une jauge en SVG, dans une boîte W × H (mm) */
  /* les formes illustrées sont dessinées par CptF (compteurs-formes.js) */
  jauge(modele, largeurJauge, hauteurJauge) {
    return CPT_FORMES[modele.forme]?.mat
      ? FormesDesCompteurs.dessiner(modele, largeurJauge, hauteurJauge)
      : this.jaugeSimple(modele, largeurJauge, hauteurJauge);
  },
  /** Dessine une jauge simple (sans crayon ni thermomètre). */
  jaugeSimple(modele, largeurJauge, hauteurJauge) {
    // nombre de crans de la jauge : de 1 à 250
    const n = Math.max(1, Math.min(250, modele.crans)),
      vert = false,
      thermo = modele.forme === "thermometre",
      dessin = [];
    // chiffres : aucun, sous chaque cran, ou selon la longueur (chaque cran jusqu'à 20, puis tous les 5, 10 ou 25)
    const pasNum = pasDesChiffres(modele.chiffres, n);
    const crayon = modele.forme === "crayon";
    // mesures en mm : le thermomètre garde de la place pour son bulbe, le crayon pour ses deux bouts
    const epaisseur = Math.min(hauteurJauge * 0.42, 22),
      bulbe = thermo ? epaisseur * 1.5 : 0,
      ecartGauche = crayon ? epaisseur * 1.1 : 0,
      ecartDroit = crayon ? epaisseur * 1.6 : 0;
    const longueur = largeurJauge - 6 - bulbe - ecartGauche - ecartDroit,
      departX = 3 + bulbe + ecartGauche,
      departY = 2 + (thermo ? epaisseur * 0.3 : 0),
      largeurCase = longueur / n;
    // les mesures, transmises aux fonctions qui dessinent les paliers et les bouts du crayon
    const jauge = {
      n,
      vert,
      departX,
      departY,
      longueur,
      largeurCase,
      epaisseur,
      ecartGauche,
      ecartDroit,
      pasNum,
    };
    dessin.push(
      `<svg viewBox="0 0 ${largeurJauge} ${hauteurJauge}" width="${largeurJauge}mm" height="${hauteurJauge}mm" class="compteurDessinSvg">`
    );
    this.crans(dessin, modele, jauge);
    // puis les limites des paliers, le contour, et les bouts du crayon ou le bulbe du thermomètre
    this.limitesPaliers(dessin, modele, jauge);
    dessin.push(
      `<rect x="${departX}" y="${departY}" width="${vert ? epaisseur : longueur}" height="${vert ? longueur : epaisseur}"` +
        ` fill="none" stroke="#1d2733" stroke-width=".6" rx=".8"/>`
    );
    if (crayon) this.boutsCrayon(dessin, modele, jauge);
    if (thermo) {
      const rayon = epaisseur * 0.78,
        centreX = departX - rayon + epaisseur * 0.25;
      dessin.push(
        `<circle cx="${centreX.toFixed(2)}" cy="${(departY + epaisseur / 2).toFixed(2)}" r="${rayon.toFixed(2)}"` +
          ` fill="${modele.couleur && modele.paliers[0] ? modele.paliers[0].couleur : "#fff"}" stroke="#1d2733" stroke-width=".6"/>`
      );
    }
    dessin.push(`</svg>`);
    return dessin.join("");
  },
  /* un compteur de la page : ses légendes, sa jauge, la légende d'une forme illustrée et la ligne du prénom */
  compteurHtml(modele, format, largeurZone, hauteurZone) {
    const hauteurPremiere = format.rangees > 6 ? 5 : 7;
    const hTexte =
      (modele.premiereLegende ? hauteurPremiere : 0) + (modele.secondeLegende ? 5 : 0) + (modele.prenom ? 7 : 0) + 4;
    const mat = CPT_FORMES[modele.forme]?.mat,
      legendeTexte = mat
        ? FormesDesCompteurs.legende(modele, Math.min(modele.crans, CPT_FORMES[modele.forme].max))
        : "",
      largeurJauge = largeurZone - 6,
      hauteurJauge = Math.max(12, hauteurZone - hTexte - 4 - (legendeTexte ? 6 : 0));
    const plafond = modele.format === "affiche" ? 60 : 30;
    const jauge = this.jauge(modele, largeurJauge, mat ? hauteurJauge : Math.min(hauteurJauge, plafond));
    return (
      `<div class="cptC${modele.format === "affiche" ? " aff" : ""}">${legendesHtml(modele)}${jauge}${legendeTexte}` +
      `${modele.prenom ? `<div class="compteurPrenomLigne">Prénom : <span></span></div>` : ""}</div>`
    );
  },
  /** Construit les pages de compteurs. */
  pages(modele) {
    const format = CPT_FORMATS[modele.format] || CPT_FORMATS.v4,
      par = format.colonnes * format.rangees,
      nombre =
        modele.format === "affiche"
          ? Math.max(1, Math.min(60, modele.nombreCompteurs))
          : Math.max(1, Math.min(60, modele.nombreCompteurs)),
      pages = [];
    const largeurZone = (210 - 24 - (format.colonnes - 1) * 4) / format.colonnes,
      hauteurZone = (297 - 22 - (format.rangees - 1) * 4) / format.rangees;
    for (let numeroPage = 0; numeroPage * par < nombre; numeroPage++) {
      const cel = [];
      for (let k = numeroPage * par; k < Math.min(nombre, (numeroPage + 1) * par); k++) {
        cel.push(this.compteurHtml(modele, format, largeurZone, hauteurZone));
      }
      pages.push(
        A4.page(
          `<div class="compteurGrille f-${modele.format}" style="grid-template-columns:repeat(${format.colonnes},1fr);` +
            `grid-template-rows:repeat(${format.rangees},1fr)">${cel.join("")}</div>`
        )
      );
    }
    return pages;
  },
  CSS:
    `.compteurGrille{flex:1;display:grid;gap:4mm;min-height:0}.pageA4:has(.compteurGrille){padding:11mm 12mm}
.cptC{border:.3mm dashed #9aa3ad;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2mm 3mm;min-height:0;overflow:hidden}
.cptC.aff{border:0}.compteurDessinSvg{display:block;max-width:100%;max-height:100%}
.cptL1{font-weight:700;font-size:13pt;text-align:center}.cptL2{font-size:10.5pt;color:#5a6470;text-align:center}
.f-affiche .cptL1{font-size:26pt}.f-affiche .cptL2{font-size:15pt}.f-v20 .cptL1{font-size:10.5pt}.f-v20 .cptL2{font-size:8.5pt}
.compteurPrenomLigne{align-self:stretch;font-size:10.5pt;margin-top:1.5mm;display:flex;gap:2mm}.compteurPrenomLigne span{flex:1;border-bottom:1.2px solid #1d2733}
.f-affiche .compteurPrenomLigne{font-size:16pt}
.cptLg{display:flex;flex-wrap:wrap;justify-content:center;gap:1mm 4mm;font-size:9.5pt;margin-top:1mm}.cptLg ` +
    `span{display:flex;align-items:center;gap:1.2mm}.cptLg i{width:3.2mm;height:3.2mm;border:.25mm solid ` +
    `#1d2733;border-radius:.6mm}.f-affiche .cptLg{font-size:14pt}`,
  /** Dessine l'écran dans la zone donnée. */
  rendre(zone) {
    this.zone = zone;
    const boutonImprimerHtml = BarreSortie.imprimer("cptImp", "Imprimer", "Compteurs");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="cptForm"></div><div class="card editeurApercu"><div class="editeurApercuEntete"><b id="cptInfo">\
</b><span style="flex:1"></span>${html.brut(boutonImprimerHtml)}</div><div class="meZone a4Zone" id="cptZone"></div></div></div>`;
    $("#cptImp", zone).onclick = () =>
      A4.imprimer("Compteurs de réussite", this.pages(this.modele()), { css: this.CSS });
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#cptForm", this.zone);
    if (!formulaire) return;
    const modele = this.modele();
    formulaire.innerHTML = this.htmlFormulaire(modele);
    this.brancherJauge(formulaire);
    this.brancherTextes(formulaire);
    this.brancherPaliers(formulaire);
  },
  /* le formulaire : la jauge, les paliers, la page */
  htmlFormulaire(modele) {
    // les réglages à boutons (jauge, nombres, couleur, format), puis les paliers, puis la page
    const formes = mat =>
      Object.entries(CPT_FORMES)
        .filter(([, x]) => !!x.mat === mat)
        .map(([cle, x]) => [cle, x.nom]);
    const jaugeHtml = A4.seg("forme", modele.forme, formes(false)),
      illustreeHtml = A4.seg("forme", modele.forme, formes(true)),
      chiffresHtml = A4.seg("chiffres", modele.chiffres, [
        ["auto", "Automatique"],
        ["tous", "Tous"],
        ["aucun", "Aucun"],
      ]),
      couleurHtml = A4.seg("couleur", modele.couleur, [
        [true, "En couleur"],
        [false, "À colorier (noir et blanc)"],
      ]),
      formatHtml = A4.seg(
        "format",
        modele.format,
        Object.entries(CPT_FORMATS).map(([cle, x]) => [cle, x.nom])
      );
    const maximum = CPT_FORMES[modele.forme]?.max || 250;
    const dernier = modele.paliers.length - 1;
    const paliers = modele.paliers.map(
      (
        palier,
        i
      ) => html`<div class="cptPa" data-palier="${i}"><span class="pastillesTeintes">${CPT_COUL.map(teinte => pastilleCouleur(teinte, palier.couleur === teinte))}</span>
          <label>jusqu'à <input type="number" min="5" max="100" step="5" value="${palier.limite}" data-limite${i === dernier ? html` disabled` : ""}> %</label>
          <input class="cptNom" value="${palier.nom || ""}" placeholder="Nom (facultatif)" data-nom>
          <button class="btn mini" data-x title="Retirer ce palier">${html.brut(svg("fermer"))}</button></div>`
    );
    return html`<h3>1. La jauge</h3>
      <div class="editeurLigne"><span>Jauge</span>${html.brut(jaugeHtml)}</div>
      <div class="editeurLigne cptFm"><span>Illustrée</span>${html.brut(illustreeHtml)}</div>
      <div class="editeurLigne"><span>Crans</span><input aria-label="Crans" type="number" min="1" max="${maximum}" id="compteurCrans" value="${modele.crans}" \
style="width:5rem"> <span class="small">un cran = une réussite (1 à ${maximum})</span></div>
      <div class="editeurLigne"><span>Maternelle</span><button class="btn mini" id="cptMat">Chemin de 10 à colorier, 2 par page</button>\
<button class="btn mini" id="cptMat2">Gommettes : 12 cases, 4 par page</button></div>
      <div class="editeurLigne"><span>Nombres</span>${html.brut(chiffresHtml)}</div>
      <div class="editeurLigne"><span>Légende</span><input aria-label="Légende" id="compteurPremiereLegende" value="${modele.premiereLegende}" placeholder="Ligne 1 : l'exercice, la compétence…" \
style="flex:1"></div>
      <div class="editeurLigne"><span></span><input id="compteurSecondeLegende" value="${modele.secondeLegende}" placeholder="Ligne 2 (facultatif) : la date, la période…" style="flex:1"></div>
      <h3>2. Les paliers de réussite</h3>
      <div class="editeurLigne"><span>Couleur</span>${html.brut(couleurHtml)}</div>
      <div class="cptPs">${paliers.length ? paliers : html`<p class="small">Aucun palier : la jauge est d'une seule couleur.</p>`}</div>
      <div class="editeurLigne"><button class="btn mini" id="cptAdd"${modele.paliers.length >= 6 ? html` disabled` : ""}>+ Palier</button>\
<button class="btn mini" id="compteurPaliersQuarts">4 quarts</button><button class="btn mini" id="compteurPaliersMetaux">Bronze · Argent · Or</button></div>
      <h3>3. La page</h3>
      <div class="editeurLigne"><span>Format</span>${html.brut(formatHtml)}</div>
      <div class="editeurLigne"><span>Nombre</span><input aria-label="Nombre" type="number" min="1" max="60" id="compteurNombre" value="${modele.nombreCompteurs}" \
style="width:5rem"> <span class="small">jusqu'à 60 ; les pages s'ajoutent toutes seules</span></div>
      <div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" id="compteurAvecPrenom"${modele.prenom ? html` checked` : ""}> Ligne « Prénom »</label></div>`;
  },
  /* les réglages de la jauge (forme, crans, matériel, nombre) */
  brancherJauge(formulaire) {
    formulaire.onkeydown = evenement => evenement.stopPropagation();
    // boutons de réglage : data-k nomme le réglage, data-v sa valeur
    formulaire.querySelectorAll("[data-k]").forEach(
      second =>
        (second.onclick = () =>
          this.regler(x => {
            const valeur = second.dataset.v;
            x[second.dataset.k] = valeurDuBouton(valeur);
          }))
    );
    // nombre de crans, entre 1 et 250
    $("#compteurCrans", formulaire).onchange = evenement =>
      this.regler(x => {
        x.crans = Math.max(1, Math.min(250, +evenement.target.value || 1));
      });
    // deux modèles prêts à l'emploi pour la maternelle : chemin de 10 (2 par page) et gommettes de 12 cases (4 par page)
    $("#cptMat", formulaire).onclick = () =>
      this.regler(x =>
        Object.assign(x, {
          forme: "chemin",
          crans: 10,
          chiffres: "tous",
          format: "v2",
          nombreCompteurs: 2,
          couleur: false,
          premiereLegende: x.premiereLegende || "Mes réussites",
          paliers: [{ limite: 100, couleur: "#2a8f51", nom: "" }],
        })
      );
    $("#cptMat2", formulaire).onclick = () =>
      this.regler(x =>
        Object.assign(x, {
          forme: "gommettes",
          crans: 12,
          chiffres: "aucun",
          format: "v4",
          nombreCompteurs: 4,
          couleur: false,
          paliers: [{ limite: 100, couleur: "#2a8f51", nom: "" }],
        })
      );
    // nombre de compteurs imprimés, de 1 à 60
    $("#compteurNombre", formulaire).onchange = evenement =>
      this.regler(x => {
        x.nombreCompteurs = Math.max(1, Math.min(60, +evenement.target.value || 1));
      });
  },
  /* les deux lignes de texte et la ligne « Prénom » */
  brancherTextes(formulaire) {
    ["L1", "L2"].forEach(
      nomChamp =>
        ($(nomChamp === "L1" ? "#compteurPremiereLegende" : "#compteurSecondeLegende", formulaire).oninput =
          evenement => {
            clearTimeout(this.minuteurSaisie);
            this.minuteurSaisie = setTimeout(
              () =>
                this.regler(x => {
                  x[nomChamp.toLowerCase()] = evenement.target.value;
                }, false),
              250
            );
          })
    );
    $("#compteurAvecPrenom", formulaire).onchange = evenement =>
      this.regler(x => {
        x.prenom = evenement.target.checked;
      }, false);
  },
  /* les paliers de couleur (nom, couleur, limite), en ajouter, quarts, moitiés */
  brancherPaliers(formulaire) {
    // chaque ligne de palier : couleur, limite (de 5 à 100, par pas de 5), nom, suppression
    formulaire.querySelectorAll(".cptPa").forEach(ligne => {
      const i = +ligne.dataset.palier;
      ligne.querySelectorAll(".pastilleTeinte").forEach(
        second =>
          (second.onclick = () =>
            this.regler(x => {
              x.paliers[i].couleur = second.dataset.teinte;
            }))
      );
      $("[data-limite]", ligne).onchange = evenement =>
        this.regler(x => {
          x.paliers[i].limite = Math.max(5, Math.min(100, Math.round((+evenement.target.value || 5) / 5) * 5));
        });
      $("[data-nom]", ligne).onchange = evenement =>
        this.regler(x => {
          x.paliers[i].nom = evenement.target.value.trim();
        });
      $("[data-x]", ligne).onclick = () =>
        this.regler(x => {
          x.paliers.splice(i, 1);
        });
    });
    // « Ajouter » : le nouveau palier se glisse avant le dernier
    $("#cptAdd", formulaire).onclick = () =>
      this.regler(x => {
        const der = x.paliers[x.paliers.length - 2]?.limite || 0;
        x.paliers.splice(Math.max(0, x.paliers.length - 1), 0, {
          limite: Math.min(95, Math.round((der + 100) / 10) * 5),
          couleur: CPT_COUL[x.paliers.length % CPT_COUL.length],
          nom: "",
        });
      });
    // paliers tout faits : « 4 quarts » (ceux par défaut) ou « Bronze · Argent · Or »
    $("#compteurPaliersQuarts", formulaire).onclick = () =>
      this.regler(x => {
        x.paliers = CPT_DEF().paliers;
      });
    $("#compteurPaliersMetaux", formulaire).onclick = () =>
      this.regler(x => {
        x.paliers = [
          { limite: 35, couleur: "#b87333", nom: "Bronze" },
          { limite: 70, couleur: "#9aa3ad", nom: "Argent" },
          { limite: 100, couleur: "#d4a017", nom: "Or" },
        ];
      });
  },
  /** Dessine l'aperçu des pages. */
  apercu() {
    const zone = $("#cptZone", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele);
    A4.apercu(zone, pages, { css: this.CSS });
    $("#cptInfo", this.zone).textContent =
      `${modele.nombreCompteurs} compteur${modele.nombreCompteurs > 1 ? "s" : ""} de ${modele.crans} cran${modele.crans > 1 ? "s" : ""} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
  },
};
Preparer.declarerOutil("compteurs", {
  rang: 70,
  nom: "Compteurs",
  icone: "thermo",
  aide: "Jauges de réussite à colorier, avec des paliers : affiche ou vignettes à découper.",
  rendre: zone => GenCompteurs.rendre(zone),
});

export { pastilleCouleur, GenCompteurs };
