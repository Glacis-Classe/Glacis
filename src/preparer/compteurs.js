/* PRÉPARER › COMPTEURS DE RÉUSSITE : une jauge graduée que l'élève colorie
   jusqu'au nombre de réussites ; paliers de couleur (avec un nom facultatif).
   Affiche (1 par page) ou vignettes à découper (4, 12, 20 par page).
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil) ; les formes illustrées sont dans
     compteurs-formes.js ; pastilleCouleur sert aussi au graphisme.
   Données : lit et écrit reglages/preferences.json, section « prep », clé « compteurs » (par A4).
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { dessinerBoutsDeCrayon, dessinerLesCrans, dessinerLimitesDesPaliers } from "./compteurs-dessin.js";
import { CPT_FORMES, FormesDesCompteurs } from "./compteurs-formes.js";
import { COUL_NOM, COULEURS_CRAYONS_PREPARER, COULEURS_PREPARER, CPT_COUL } from "./preparer-couleurs.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./compteurs-formes.js").Palier} Palier */
/** @typedef {import("./compteurs-formes.js").ModeleDesFormes & {premiereLegende: string, secondeLegende: string,
 *    format: string, nombreCompteurs: number, prenom: boolean}} ModeleDeCompteur les réglages d'un compteur */
/** @typedef {{nom: string, colonnes: number, rangees: number}} FormatDePage une disposition des compteurs sur la page */
/** @typedef {import("./compteurs-dessin.js").Jauge} Jauge */

/** @type {Object<string, FormatDePage>} */
const CPT_FORMATS = {
  affiche: { nom: "Affiche (1 par page)", colonnes: 1, rangees: 1 },
  v2: { nom: "2 par page", colonnes: 1, rangees: 2 },
  v4: { nom: "4 par page", colonnes: 1, rangees: 4 },
  v6: { nom: "6 par page", colonnes: 2, rangees: 3 },
  v12: { nom: "12 par page", colonnes: 2, rangees: 6 },
  v20: { nom: "20 par page", colonnes: 2, rangees: 10 },
};
/** Une pastille de couleur à choisir (Compteurs, Graphisme). @param {string} teinte la couleur @param {boolean} choisie @returns {string} */
const pastilleCouleur = (teinte, choisie) =>
  html`<button type="button" class="pastilleTeinte${choisie ? " on" : ""}" data-teinte="${teinte}" style="background:${teinte}" title="${COUL_NOM[teinte] || teinte}" \
aria-label="${COUL_NOM[teinte] || teinte}" aria-pressed="${!!choisie}"></button>`;
/** Les réglages de départ d'un compteur. @returns {ModeleDeCompteur} */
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
    { limite: 25, couleur: COULEURS_CRAYONS_PREPARER.rougeVif, nom: "" },
    { limite: 50, couleur: COULEURS_CRAYONS_PREPARER.orangeClair, nom: "" },
    { limite: 75, couleur: COULEURS_CRAYONS_PREPARER.jaune, nom: "" },
    { limite: 100, couleur: COULEURS_CRAYONS_PREPARER.vert, nom: "" },
  ],
});
/** tous les combien de crans écrire un chiffre : aucun, chaque cran, ou selon la longueur
 *  (chaque cran jusqu'à 20, puis tous les 5, 10 ou 25) @param {string} chiffres @param {number} n @returns {number} */
function pasDesChiffres(chiffres, n) {
  if (chiffres === "aucun") return 0;
  if (chiffres === "tous" || n <= 20) return 1;
  if (n <= 50) return 5;
  if (n <= 120) return 10;
  return 25;
}

/** les deux légendes écrites au-dessus d'un compteur @param {ModeleDeCompteur} modele @returns {string} */
function legendesHtml({ premiereLegende, secondeLegende }) {
  const premiere = premiereLegende ? `<div class="compteurLegendePremiere">${esc(premiereLegende)}</div>` : "";
  const seconde = secondeLegende ? `<div class="compteurLegendeSeconde">${esc(secondeLegende)}</div>` : "";
  return premiere + seconde;
}

/** la valeur d'un bouton de réglage : « true » et « false » deviennent des booléens @param {string|undefined} valeur @returns {string|boolean|undefined} */
function valeurDuBouton(valeur) {
  if (valeur === "true") return true;
  if (valeur === "false") return false;
  return valeur;
}

/** Préparer › Compteurs de réussite : la jauge graduée à colorier et ses fiches. */
const GenCompteurs = {
  zone: /** @type {ElementDePage} */ (/** @type {unknown} */ (null)),
  /** Les réglages du compteur courant. @returns {ModeleDeCompteur} */
  modele() {
    /** @type {ModeleDeCompteur} */
    const modele = A4.lire("compteurs", CPT_DEF);
    if (!CPT_FORMES[modele.forme]) modele.forme = "barre";
    return modele;
  },
  /** Modifie les réglages, puis redessine. @param {(modele: ModeleDeCompteur) => void} action @param {boolean} [form] */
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
  /** couleur du cran k (1..n) selon les paliers @param {ModeleDeCompteur} modele @param {number} k @returns {Palier} */
  palier(modele, k) {
    return FormesDesCompteurs.palier(modele, k);
  },
  /** une jauge en SVG, dans une boîte W × H (mm) ; les formes illustrées sont dessinées par FormesDesCompteurs (compteurs-formes.js)
   *  @param {ModeleDeCompteur} modele @param {number} largeurJauge @param {number} hauteurJauge @returns {string} */
  jauge(modele, largeurJauge, hauteurJauge) {
    return CPT_FORMES[modele.forme]?.mat
      ? FormesDesCompteurs.dessiner(modele, largeurJauge, hauteurJauge)
      : this.jaugeSimple(modele, largeurJauge, hauteurJauge);
  },
  /** Dessine une jauge simple (sans crayon ni thermomètre).
   *  @param {ModeleDeCompteur} modele @param {number} largeurJauge @param {number} hauteurJauge @returns {string} */
  jaugeSimple(modele, largeurJauge, hauteurJauge) {
    // nombre de crans de la jauge : de 1 à 250
    const n = Math.max(1, Math.min(250, modele.crans)),
      vert = false,
      thermo = modele.forme === "thermometre",
      /** @type {string[]} */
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
    /** @type {Jauge} */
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
    dessinerLesCrans(dessin, modele, jauge);
    // puis les limites des paliers, le contour, et les bouts du crayon ou le bulbe du thermomètre
    dessinerLimitesDesPaliers(dessin, modele, jauge);
    dessin.push(
      `<rect x="${departX}" y="${departY}" width="${vert ? epaisseur : longueur}" height="${vert ? longueur : epaisseur}"` +
        ` fill="none" stroke="${COULEURS_PREPARER.encre}" stroke-width=".6" rx=".8"/>`
    );
    if (crayon) dessinerBoutsDeCrayon(dessin, modele, jauge);
    if (thermo) {
      const rayon = epaisseur * 0.78,
        centreX = departX - rayon + epaisseur * 0.25;
      dessin.push(
        `<circle cx="${centreX.toFixed(2)}" cy="${(departY + epaisseur / 2).toFixed(2)}" r="${rayon.toFixed(2)}"` +
          ` fill="${modele.couleur && modele.paliers[0] ? modele.paliers[0].couleur : COULEURS_PREPARER.papier}" stroke="${COULEURS_PREPARER.encre}" stroke-width=".6"/>`
      );
    }
    dessin.push(`</svg>`);
    return dessin.join("");
  },
  /** un compteur de la page : ses légendes, sa jauge, la légende d'une forme illustrée et la ligne du prénom
   *  @param {ModeleDeCompteur} modele @param {FormatDePage} format @param {number} largeurZone @param {number} hauteurZone @returns {string} */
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
  /** Construit les pages de compteurs. @param {ModeleDeCompteur} modele @returns {string[]} */
  pages(modele) {
    const format = CPT_FORMATS[modele.format] || CPT_FORMATS.v4,
      par = format.colonnes * format.rangees,
      nombre =
        modele.format === "affiche"
          ? Math.max(1, Math.min(60, modele.nombreCompteurs))
          : Math.max(1, Math.min(60, modele.nombreCompteurs)),
      /** @type {string[]} */
      pages = [];
    const largeurZone = (210 - 24 - (format.colonnes - 1) * 4) / format.colonnes,
      hauteurZone = (297 - 22 - (format.rangees - 1) * 4) / format.rangees;
    for (let numeroPage = 0; numeroPage * par < nombre; numeroPage++) {
      /** @type {string[]} */
      const cel = [];
      for (let k = numeroPage * par; k < Math.min(nombre, (numeroPage + 1) * par); k++) {
        cel.push(this.compteurHtml(modele, format, largeurZone, hauteurZone));
      }
      pages.push(
        A4.page(
          `<div class="compteurGrille" data-format-compteur="${modele.format}" style="grid-template-columns:repeat(${format.colonnes},1fr);` +
            `grid-template-rows:repeat(${format.rangees},1fr)">${cel.join("")}</div>`
        )
      );
    }
    return pages;
  },
  CSS:
    `.compteurGrille{flex:1;display:grid;gap:4mm;min-height:0}.pageA4:has(.compteurGrille){padding:11mm 12mm}
.cptC{border:.3mm dashed ${COULEURS_PREPARER.traitLeger};display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2mm 3mm;min-height:0;overflow:hidden}
.cptC.aff{border:0}.compteurDessinSvg{display:block;max-width:100%;max-height:100%}
.compteurLegendePremiere{font-weight:700;font-size:13pt;text-align:center}.compteurLegendeSeconde{font-size:10.5pt;color:${COULEURS_PREPARER.texteDiscret};text-align:center}
[data-format-compteur=affiche] .compteurLegendePremiere{font-size:26pt}[data-format-compteur=affiche] .compteurLegendeSeconde{font-size:15pt}
[data-format-compteur=v20] .compteurLegendePremiere{font-size:10.5pt}[data-format-compteur=v20] .compteurLegendeSeconde{font-size:8.5pt}
.compteurPrenomLigne{align-self:stretch;font-size:10.5pt;margin-top:1.5mm;display:flex;gap:2mm}.compteurPrenomLigne span{flex:1;border-bottom:1.2px solid ${COULEURS_PREPARER.encre}}
[data-format-compteur=affiche] .compteurPrenomLigne{font-size:16pt}
.compteurLegendePaliers{display:flex;flex-wrap:wrap;justify-content:center;gap:1mm 4mm;font-size:9.5pt;margin-top:1mm}.compteurLegendePaliers ` +
    `span{display:flex;align-items:center;gap:1.2mm}.compteurLegendePaliers i{width:3.2mm;height:3.2mm;border:.25mm solid ` +
    `${COULEURS_PREPARER.encre};border-radius:.6mm}[data-format-compteur=affiche] .compteurLegendePaliers{font-size:14pt}`,
  /** Dessine l'écran dans la zone donnée. @param {ElementDePage} zone */
  rendre(zone) {
    this.zone = zone;
    const boutonImprimerHtml = BarreSortie.imprimer("cptImp", "Imprimer", "Compteurs");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="compteursFormulaire"></div>\
<div class="card editeurApercu"><div class="editeurApercuEntete"><b id="compteurInformation">\
</b><span style="flex:1"></span>${boutonImprimerHtml}</div><div class="modeleZoneDeTravail a4Zone" id="compteurZoneDeTravail"></div></div></div>`;
    elementExige("#cptImp", zone).onclick = () =>
      A4.imprimer("Compteurs de réussite", this.pages(this.modele()), { css: this.CSS });
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#compteursFormulaire", this.zone);
    if (!formulaire) return;
    const modele = this.modele();
    formulaire.innerHTML = html`${this.htmlFormulaire(modele)}`;
    this.brancherJauge(formulaire);
    this.brancherTextes(formulaire);
    this.brancherPaliers(formulaire);
  },
  /** le formulaire : la jauge, les paliers, la page @param {ModeleDeCompteur} modele @returns {string} */
  htmlFormulaire(modele) {
    // les réglages à boutons (jauge, nombres, couleur, format), puis les paliers, puis la page
    const formes = (/** @type {boolean} */ mat) =>
      Object.entries(CPT_FORMES)
        .filter(([, x]) => !!x.mat === mat)
        .map(([cle, forme]) => [cle, forme.nom]);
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
        Object.entries(CPT_FORMATS).map(([cle, format]) => [cle, format.nom])
      );
    const maximum = CPT_FORMES[modele.forme]?.max || 250;
    const dernier = modele.paliers.length - 1;
    const paliers = modele.paliers.map(
      (/** @type {Palier} */ palier, /** @type {number} */ i) => html`<div class="compteurPalier" \
        data-palier="${i}"><span class="pastillesTeintes">${CPT_COUL.map((/** @type {string} */ teinte) => pastilleCouleur(teinte, palier.couleur === teinte))}</span>
          <label>jusqu'à <input type="number" min="5" max="100" step="5" value="${palier.limite}" data-limite${i === dernier ? html` disabled` : ""}> %</label>
          <input class="compteurNomDuPalier" value="${palier.nom || ""}" placeholder="Nom (facultatif)" data-nom>
          <button class="btn mini" data-retirer title="Retirer ce palier">${svg("fermer")}</button></div>`
    );
    return html`<h3>1. La jauge</h3>
      <div class="editeurLigne"><span>Jauge</span>${html.brut(jaugeHtml)}</div>
      <div class="editeurLigne compteurFormeIllustree"><span>Illustrée</span>${html.brut(illustreeHtml)}</div>
      <div class="editeurLigne"><span>Crans</span><input aria-label="Crans" type="number" min="1" max="${maximum}" id="compteurCrans" value="${modele.crans}" \
style="width:5rem"> <span class="small">un cran = une réussite (1 à ${maximum})</span></div>
      <div class="editeurLigne"><span>Maternelle</span><button class="btn mini" id="compteurCheminMaternelle">Chemin de 10 à colorier, 2 par page</button>\
<button class="btn mini" id="compteurGommettesMaternelle">Gommettes : 12 cases, 4 par page</button></div>
      <div class="editeurLigne"><span>Nombres</span>${html.brut(chiffresHtml)}</div>
      <div class="editeurLigne"><span>Légende</span><input aria-label="Légende" id="compteurPremiereLegende" value="${modele.premiereLegende}" placeholder="Ligne 1 : l'exercice, la compétence…" \
style="flex:1"></div>
      <div class="editeurLigne"><span></span><input id="compteurSecondeLegende" value="${modele.secondeLegende}" placeholder="Ligne 2 (facultatif) : la date, la période…" style="flex:1"></div>
      <h3>2. Les paliers de réussite</h3>
      <div class="editeurLigne"><span>Couleur</span>${html.brut(couleurHtml)}</div>
      <div class="compteurPaliers">${paliers.length ? paliers : html`<p class="small">Aucun palier : la jauge est d'une seule couleur.</p>`}</div>
      <div class="editeurLigne"><button class="btn mini" id="compteurAjouterPalier"${modele.paliers.length >= 6 ? html` disabled` : ""}>+ Palier</button>\
<button class="btn mini" id="compteurPaliersQuarts">4 quarts</button><button class="btn mini" id="compteurPaliersMetaux">Bronze · Argent · Or</button></div>
      <h3>3. La page</h3>
      <div class="editeurLigne"><span>Format</span>${html.brut(formatHtml)}</div>
      <div class="editeurLigne"><span>Nombre</span><input aria-label="Nombre" type="number" min="1" max="60" id="compteurNombre" value="${modele.nombreCompteurs}" \
style="width:5rem"> <span class="small">jusqu'à 60 ; les pages s'ajoutent toutes seules</span></div>
      <div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" id="compteurAvecPrenom"${modele.prenom ? html` checked` : ""}> Ligne « Prénom »</label></div>`;
  },
  /** les réglages de la jauge (forme, crans, matériel, nombre) @param {ElementDePage} formulaire */
  brancherJauge(formulaire) {
    formulaire.onkeydown = evenement => evenement.stopPropagation();
    // boutons de réglage : data-cle-reglage nomme le réglage, data-valeur-reglage sa valeur
    /** @type {NodeListOf<HTMLElement>} */ (formulaire.querySelectorAll("[data-cle-reglage]")).forEach(
      second =>
        (second.onclick = () =>
          this.regler(x => {
            const valeur = second.dataset.valeurReglage;
            /** @type {Record<string, unknown>} */ (x)[/** @type {string} */ (second.dataset.cleReglage)] =
              valeurDuBouton(valeur);
          }))
    );
    // nombre de crans, entre 1 et 250
    elementExige("#compteurCrans", formulaire).onchange = evenement =>
      this.regler(x => {
        x.crans = Math.max(1, Math.min(250, +(/** @type {HTMLInputElement} */ (evenement.target).value) || 1));
      });
    // deux modèles prêts à l'emploi pour la maternelle : chemin de 10 (2 par page) et gommettes de 12 cases (4 par page)
    elementExige("#compteurCheminMaternelle", formulaire).onclick = () =>
      this.regler(x =>
        Object.assign(x, {
          forme: "chemin",
          crans: 10,
          chiffres: "tous",
          format: "v2",
          nombreCompteurs: 2,
          couleur: false,
          premiereLegende: x.premiereLegende || "Mes réussites",
          paliers: [{ limite: 100, couleur: COULEURS_CRAYONS_PREPARER.vert, nom: "" }],
        })
      );
    elementExige("#compteurGommettesMaternelle", formulaire).onclick = () =>
      this.regler(x =>
        Object.assign(x, {
          forme: "gommettes",
          crans: 12,
          chiffres: "aucun",
          format: "v4",
          nombreCompteurs: 4,
          couleur: false,
          paliers: [{ limite: 100, couleur: COULEURS_CRAYONS_PREPARER.vert, nom: "" }],
        })
      );
    // nombre de compteurs imprimés, de 1 à 60
    elementExige("#compteurNombre", formulaire).onchange = evenement =>
      this.regler(x => {
        x.nombreCompteurs = Math.max(1, Math.min(60, +(/** @type {HTMLInputElement} */ (evenement.target).value) || 1));
      });
  },
  /** les deux lignes de texte et la ligne « Prénom » @param {ElementDePage} formulaire */
  brancherTextes(formulaire) {
    [
      /** @type {const} */ (["#compteurPremiereLegende", "premiereLegende"]),
      /** @type {const} */ (["#compteurSecondeLegende", "secondeLegende"]),
    ].forEach(([selecteur, propriete]) => {
      // un minuteur par ligne : passer vite de l'une à l'autre ne fait pas perdre la première
      /** @type {ReturnType<typeof setTimeout>|undefined} */
      let minuteur;
      elementExige(selecteur, formulaire).oninput = evenement => {
        const texte = /** @type {HTMLInputElement} */ (evenement.target).value;
        clearTimeout(minuteur);
        minuteur = setTimeout(
          () =>
            this.regler(x => {
              x[propriete] = texte;
            }, false),
          250
        );
      };
    });
    elementExige("#compteurAvecPrenom", formulaire).onchange = evenement =>
      this.regler(x => {
        x.prenom = /** @type {HTMLInputElement} */ (evenement.target).checked;
      }, false);
  },
  /** les paliers de couleur (nom, couleur, limite), en ajouter, quarts, moitiés @param {ElementDePage} formulaire */
  brancherPaliers(formulaire) {
    // chaque ligne de palier : couleur, limite (de 5 à 100, par pas de 5), nom, suppression
    /** @type {NodeListOf<HTMLElement>} */ (formulaire.querySelectorAll(".compteurPalier")).forEach(ligne => {
      const i = +(/** @type {string} */ (ligne.dataset.palier));
      /** @type {NodeListOf<HTMLElement>} */ (ligne.querySelectorAll(".pastilleTeinte")).forEach(
        second =>
          (second.onclick = () =>
            this.regler(x => {
              x.paliers[i].couleur = /** @type {string} */ (second.dataset.teinte);
            }))
      );
      elementExige("[data-limite]", ligne).onchange = evenement =>
        this.regler(x => {
          x.paliers[i].limite = Math.max(
            5,
            Math.min(100, Math.round((+(/** @type {HTMLInputElement} */ (evenement.target).value) || 5) / 5) * 5)
          );
        });
      elementExige("[data-nom]", ligne).onchange = evenement =>
        this.regler(x => {
          x.paliers[i].nom = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
        });
      elementExige("[data-retirer]", ligne).onclick = () =>
        this.regler(x => {
          x.paliers.splice(i, 1);
        });
    });
    // « Ajouter » : le nouveau palier se glisse avant le dernier
    elementExige("#compteurAjouterPalier", formulaire).onclick = () =>
      this.regler(x => {
        const der = x.paliers[x.paliers.length - 2]?.limite || 0;
        x.paliers.splice(Math.max(0, x.paliers.length - 1), 0, {
          limite: Math.min(95, Math.round((der + 100) / 10) * 5),
          couleur: CPT_COUL[x.paliers.length % CPT_COUL.length],
          nom: "",
        });
      });
    // paliers tout faits : « 4 quarts » (ceux par défaut) ou « Bronze · Argent · Or »
    elementExige("#compteurPaliersQuarts", formulaire).onclick = () =>
      this.regler(x => {
        x.paliers = CPT_DEF().paliers;
      });
    elementExige("#compteurPaliersMetaux", formulaire).onclick = () =>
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
    const zone = $("#compteurZoneDeTravail", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele);
    A4.apercu(zone, pages, { css: this.CSS });
    elementExige("#compteurInformation", this.zone).textContent =
      `${modele.nombreCompteurs} compteur${modele.nombreCompteurs > 1 ? "s" : ""} de ${modele.crans} cran${modele.crans > 1 ? "s" : ""} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
  },
};
Preparer.declarerOutil("compteurs", {
  rang: 70,
  nom: "Compteurs",
  icone: "thermo",
  aide: "Jauges de réussite à colorier, avec des paliers : affiche ou vignettes à découper.",
  rendre: /** @param {ElementDePage} zone */ zone => GenCompteurs.rendre(zone),
});

export { pastilleCouleur, GenCompteurs };
