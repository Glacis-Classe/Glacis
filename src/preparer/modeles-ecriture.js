/* PRÉPARER › MODÈLES D'ÉCRITURE
   Bandes de Seyès à imprimer, découper et coller dans les cahiers.
   Cursive CP (minuscules Marelle + majuscules bâtons), cursive, script, capitales.
   Tout est dessiné en SVG à l'échelle réelle (unité : 0,1 mm).
   Couche : fonctions (preparer/) ; outil de Préparer, déclaré dans preparer.js (premier outil après Ma journée) ;
     impression par A4, PDF par ExportPdf.
   Données : lit et écrit reglages/preferences.json, sections « modeleEcriture » et « modelesEcritureSauves » (par Prefs).
   Accroches : aucune. */
import { Dialogue } from "../coeur/dialogues.js";
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { ExportPdf } from "../documents/export-pdf.js";

const ME_COUL = {
  noir: ["Noir", "#1d2733"],
  gris: ["Gris : à repasser", "#b3b9c0"],
  bleu: ["Bleu", "#2f6fd6"],
  rouge: ["Rouge", "#d23b3b"],
  vert: ["Vert", "#2a8f51"],
};
const ME_POLICES = {
  cp: "Cursive CP (majuscules bâtons)",
  cursive: "Cursive (majuscules cursives)",
  script: "Script (lettres d'imprimerie)",
  capitales: "Capitales bâtons",
};
const ME_SEYES = {
  violet: { fin: "#cbc5ee", fort: "#8c80d4", marge: "#e06a6a", nom: "Violet (cahier)" },
  gris: { fin: "#d2d4d7", fort: "#8e9297", marge: "#9a9da1", nom: "Gris" },
  couleur: {
    fin: "#cbc5ee",
    fort: "#8c80d4",
    marge: "#e06a6a",
    nom: "Interlignes colorés",
    zones: ["#fff2b3", "#efe2cc", "#f2f7ff", "#e1eeff"],
  },
};
/** Les réglages de départ d'un modèle d'écriture. */
const ME_DEFAUT = () => ({
  lignage: 3,
  seyes: "violet",
  marge: false,
  police: "cp",
  trace: "fin",
  align: "gauche",
  pas: 1,
  n: 4,
  lignes: [
    { texte: "Le petit chat joue.", couleur: "noir" },
    { texte: "Le petit chat joue.", couleur: "gris" },
    { texte: "", couleur: "noir" },
    { texte: "", couleur: "noir" },
  ],
  orient: "portrait",
  cols: 1,
  nombreParPage: 0,
  bordure: true,
});
/** @typedef {{i: number, x: number, w: number, glyphe?: {w: number, d: string}, decalageGlyphe?: number,
 *    unite?: number, lettre?: string, g?: {w: number, d: string}, gl?: number, u?: number, t?: string}} MorceauDeModele
 *  Un morceau de ligne : les capitales du modèle le nomment en toutes lettres, l'écriture cursive du cœur
 *  (coeur/ecriture-cursive.js) avec g, gl, u et t. */

/* le contour qui épaissit les lettres d'un modèle « gras » (rien sinon) */
function contourGras(gros, couleur, epaisseur) {
  if (!gros) return "";
  return ` stroke="${couleur}" stroke-width="${epaisseur.toFixed(2)}" stroke-linejoin="round"`;
}

/* la ligne sous l'aperçu : combien de modèles par page, leur taille, et l'alerte d'un texte trop long */
function infoDeLaPageHtml(geometrie, trop) {
  const pluriel = geometrie.nombreDeModeles > 1 ? "s" : "";
  const alerte = trop.some(Boolean) && html` · <span class="meTrop">texte trop long (en rouge)</span>`;
  return html`${geometrie.nombreDeModeles} modèle${pluriel} par page · ${geometrie.w.toFixed(0)} × ${geometrie.h.toFixed(0)} mm${alerte}`;
}

/** L'outil « Modèles d'écriture » de Préparer : bandes de Seyès à l'échelle réelle, à imprimer et coller. */
const ModelesEcriture = {
  U: 10, // unités SVG par millimètre
  reglages() {
    const preferences = Prefs.lire().modeleEcriture;
    return preferences ? { ...ME_DEFAUT(), ...structuredClone(preferences) } : ME_DEFAUT();
  },
  /** Modifie les réglages, puis redessine. */
  regler(action, formulaire) {
    const modele = this.reglages();
    action(modele);
    modele.lignes = Array.from({ length: modele.n }, (_, i) => modele.lignes[i] || { texte: "", couleur: "noir" });
    Prefs.ecrire({ modeleEcriture: modele });
    if (formulaire) this.formulaire();
    this.apercu();
  },
  sauves() {
    return Prefs.lire().modelesEcritureSauves || [];
  },
  /* ----- mesures ----- */
  async polices() {
    if (this._ok) return;
    // sans conséquence si une police ne se charge pas : les mesures prennent la police de secours
    await Promise.all([document.fonts.load("40px Marelle"), document.fonts.load("40px Glacis Lecture")]).catch(
      () => null
    );
    Ecriture.retablir({ charge: true });
    this._ok = true;
  },
  /** Le rapport entre la hauteur d'une lettre cursive et l'interligne. */
  ratioScript() {
    if (this._rs) return this._rs;
    const contexte = document.createElement("canvas").getContext("2d");
    contexte.font = "200px Glacis Lecture";
    const ratio = contexte.measureText("x").actualBoundingBoxAscent / 200;
    return (this._rs = ratio > 0.3 && ratio < 0.8 ? ratio : 0.5);
  },
  /** Mesure la largeur d'un mot écrit en cursive. */
  largeurScript(texte, taillePolice) {
    const contexte = (this._cx ||= document.createElement("canvas").getContext("2d"));
    contexte.font = `${taillePolice}px Glacis Lecture`;
    return contexte.measureText(texte).width;
  },
  /* capitales bâtons : lettres espacées, vrai blanc entre les mots */
  disposerCapitales(texte, taillePolice, interligne) {
    const unite = 0.3 * interligne,
      gap = 0.75 * interligne,
      /** @type {MorceauDeModele[]} */
      parts = [];
    let x = 0;
    for (let i = 0; i < texte.length; i++) {
      const lettre = texte[i],
        glyphe = Ecriture.glyphe(lettre);
      if (lettre === " ") {
        x += 1.9 * interligne;
        continue;
      }
      if (glyphe) {
        parts.push({ glyphe, i, x, w: glyphe.w * unite + gap, decalageGlyphe: 0, unite });
        x += glyphe.w * unite + gap;
        continue;
      }
      const w = Ecriture.mesure(lettre, taillePolice);
      parts.push({ lettre: lettre, i, x, w });
      x += w + gap * 0.4;
    }
    return { parts, w: Math.max(0, x - gap) };
  },
  /* une ligne de texte posée sur la ligne d'écriture y */
  ligne(modele, texteBrut, departX, y, interligne, fill, largeurUtile) {
    const gros = modele.trace === "gros",
      morceaux = [];
    // l'écriture script : le texte d'un seul tenant
    if (modele.police === "script") {
      const taillePolice = interligne / this.ratioScript(),
        w = this.largeurScript(texteBrut, taillePolice),
        x = modele.align === "centre" ? departX + Math.max(0, (largeurUtile - w) / 2) : departX;
      return {
        w,
        svg:
          `<text x="${x}" y="${y}" font-family="Glacis Lecture" font-size="${taillePolice}" fill="${fill}"` +
          `${contourGras(gros, fill, 0.07 * interligne)} style="white-space:pre">${esc(texteBrut)}</text>`,
      };
    }
    // cursive et capitales : lettre par lettre (certaines lettres sont des tracés dessinés)
    const taillePolice = interligne / 0.48,
      texte = modele.police === "capitales" ? texteBrut.toLocaleUpperCase("fr") : texteBrut,
      disposition =
        modele.police === "capitales"
          ? this.disposerCapitales(texte, taillePolice, interligne)
          : Ecriture.disposer(texte, taillePolice, interligne, modele.police !== "cursive");
    const x = modele.align === "centre" ? departX + Math.max(0, (largeurUtile - disposition.w) / 2) : departX;
    const epaisseurDuTrait = (gros ? 0.3 : 0.19) * interligne;
    for (const morceau of /** @type {MorceauDeModele[]} */ (disposition.parts)) {
      const { glyphe = morceau.g, decalageGlyphe = morceau.gl, unite = morceau.u, lettre = morceau.t } = morceau;
      morceaux.push(
        glyphe
          ? `<path d="${glyphe.d}" ` +
              `transform="translate(${(x + morceau.x + decalageGlyphe).toFixed(2)} ` +
              `${(y - 10 * unite).toFixed(2)}) scale(${unite})" fill="none" stroke="${fill}" ` +
              `stroke-width="${(epaisseurDuTrait / unite).toFixed(3)}" ` +
              `stroke-linecap="round" stroke-linejoin="round"/>`
          : `<text x="${(x + morceau.x).toFixed(2)}" y="${y}" font-family="Marelle" ` +
              `font-size="${taillePolice.toFixed(2)}" fill="${fill}"${contourGras(gros, fill, 0.09 * interligne)} ` +
              `style="white-space:pre">${esc(lettre)}</text>`
      );
    }
    return { w: disposition.w, svg: morceaux.join("") };
  },
  /* ----- géométrie de la page ----- */
  page(modele) {
    const unite = this.U,
      formatPage = modele.orient === "paysage" ? [297, 210] : [210, 297],
      marge = 8,
      gap = modele.bordure ? 4 : 0,
      interligne = modele.lignage;
    const w = (formatPage[0] - 2 * marge - (modele.cols - 1) * gap) / modele.cols,
      h = (4 + 4 * modele.pas * (modele.n - 1) + 3) * interligne;
    const rangs = Math.max(0, Math.floor((formatPage[1] - 2 * marge + gap) / (h + gap))),
      max = rangs * modele.cols,
      nombre = modele.nombreParPage && modele.nombreParPage <= max ? modele.nombreParPage : max;
    return { U: unite, P: formatPage, marge, gap, I: interligne, w, h, rangs, max, nombreDeModeles: nombre };
  },
  /* un modèle (bande de Seyès + lignes de texte), en unités SVG */
  modele(modele, geometrie, origineX, origineY, k) {
    // nombreL : hauteur du modèle en interlignes : 4 au-dessus de la 1re ligne, 4 × pas entre deux lignes, 3 sous la dernière
    const unite = geometrie.U,
      interligne = geometrie.I * unite,
      largeurUtile = geometrie.w * unite,
      hauteurPage = geometrie.h * unite,
      couleurs = ME_SEYES[modele.seyes] || ME_SEYES.violet,
      nombreL = 4 + 4 * modele.pas * (modele.n - 1) + 3,
      elements = [];
    // tout ce qui suit est découpé au cadre du modèle
    elements.push(
      `<clipPath id="meC${k}"><rect x="${origineX}" y="${origineY}" width="${largeurUtile}" height="${hauteurPage}"/></clipPath><g clip-path="url(#meC${k})">`
    );
    // fond : bandes de couleur, une par interligne, selon un cycle de 4 couleurs (quand la couleur de Seyès en a)
    if (couleurs.zones)
      for (let j = 0; j < nombreL; j++)
        elements.push(
          `<rect x="${origineX}" y="${origineY + j * interligne}" width="${largeurUtile}" height="${interligne}" fill="${couleurs.zones[(j + 1) % 4]}"/>`
        );
    // lignes verticales tous les 4 interlignes
    for (let x = 0; x <= largeurUtile + 0.1; x += 4 * interligne)
      elements.push(
        `<line x1="${origineX + x}" y1="${origineY}" x2="${origineX + x}" y2="${origineY + hauteurPage}" stroke="${couleurs.fin}" stroke-width="${0.13 * unite}"/>`
      );
    // lignes horizontales : une ligne forte sur quatre
    for (let j = 0; j <= nombreL; j++) {
      const fort = j % 4 === 0;
      elements.push(
        `<line x1="${origineX}" y1="${origineY + j * interligne}" ` +
          `x2="${origineX + largeurUtile}" y2="${origineY + j * interligne}" ` +
          `stroke="${fort ? couleurs.fort : couleurs.fin}" stroke-width="${(fort ? 0.26 : 0.13) * unite}"/>`
      );
    }
    // marge verticale colorée, à 8 interlignes du bord
    const margeGauche = modele.marge ? 2 * 4 * interligne : 0;
    if (modele.marge)
      elements.push(
        `<line x1="${origineX + margeGauche}" y1="${origineY}" x2="${origineX + margeGauche}" y2="${origineY + hauteurPage}" stroke="${couleurs.marge}" stroke-width="${0.3 * unite}"/>`
      );
    // le texte commence un peu à droite de la marge (ou du bord) ; largeurRestante est la place disponible pour une ligne
    const departX = origineX + margeGauche + (modele.marge ? 0.8 : 1.2) * interligne,
      largeurRestante = largeurUtile - (departX - origineX) - 0.8 * interligne;
    // chaque ligne de texte non vide est posée sur sa ligne forte (tous les 4 × pas interlignes)
    modele.lignes.forEach((ligne, i) => {
      if (!ligne.texte.trim()) return;
      elements.push(
        this.ligne(
          modele,
          ligne.texte,
          departX,
          origineY + (4 + 4 * modele.pas * i) * interligne,
          interligne,
          (ME_COUL[ligne.couleur] || ME_COUL.noir)[1],
          largeurRestante
        ).svg
      );
    });
    elements.push(`</g>`);
    // la bordure est tracée hors du découpage, pour ne pas être rognée
    if (modele.bordure)
      elements.push(
        `<rect x="${origineX}" y="${origineY}" width="${largeurUtile}" height="${hauteurPage}" fill="none" stroke="#6b7480" stroke-width="${0.25 * unite}"/>`
      );
    return elements.join("");
  },
  /** Dessine une page de modèles en SVG. */
  svgPageHtml(modele, imprimer) {
    const geometrie = this.page(modele),
      unite = geometrie.U,
      [largeurPage, hauteurPage] = geometrie.P,
      elements = [];
    const departY = geometrie.marge;
    for (let k = 0; k < geometrie.nombreDeModeles; k++) {
      const colonne = k % modele.cols,
        rangee = Math.floor(k / modele.cols);
      elements.push(
        this.modele(
          modele,
          geometrie,
          (geometrie.marge + colonne * (geometrie.w + geometrie.gap)) * unite,
          (departY + rangee * (geometrie.h + geometrie.gap)) * unite,
          k
        )
      );
    }
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" ${imprimer ? `width="${largeurPage}mm" height="${hauteurPage}mm"` : `class="mePage"`} viewBox="0 0 ${largeurPage * unite} ${hauteurPage * unite}">` +
      `<rect width="${largeurPage * unite}" height="${hauteurPage * unite}" fill="#fff"/>${elements.join("")}</svg>`
    );
  },
  /* textes trop longs pour la largeur du modèle */
  tropLongs(modele) {
    const geometrie = this.page(modele),
      interligne = geometrie.I * this.U,
      largeurUtile =
        geometrie.w * this.U - (modele.marge ? 8 * interligne + 0.8 * interligne : 1.2 * interligne) - 0.8 * interligne;
    return modele.lignes.map(ligne =>
      ligne.texte.trim()
        ? this.ligne(modele, ligne.texte, 0, 0, interligne, "#000", largeurUtile).w > largeurUtile
        : false
    );
  },
  /** ----- écran ----- */
  async rendre(zone) {
    this.zone = zone;
    const imprimerHtml = BarreSortie.imprimer("meImp", "Imprimer", "Modèles d'écriture");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="meForm"></div><div class="card editeurApercu"><div class="editeurApercuEntete"><b id="meInfo">\
</b><span style="flex:1"></span>${html.brut(imprimerHtml)}</div><div class="meZone" id="meZone"></div></div></div>`;
    $("#meImp", zone).onclick = () => this.imprimer();
    await this.polices();
    if (!zone.isConnected) return;
    this.formulaire();
    this.apercu();
  },
  /* une rangée de boutons exclusifs pour le réglage cle de m (opts : [valeur, libellé]) */
  seg(modele, cle, options) {
    const bouton = ([valeur, texte]) =>
      html`<button class="btn${String(modele[cle]) === String(valeur) ? " on" : ""}" data-cle-reglage="${cle}" data-valeur-reglage="${valeur}">${texte}</button>`;
    return html`<div class="boutonsSegmentes">${options.map(bouton)}</div>`;
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#meForm", this.zone);
    if (!formulaire) return;
    const modele = this.reglages();
    formulaire.innerHTML = this.htmlFormulaire(modele);
    this.brancherReglages(formulaire);
    this.brancherLignes(formulaire);
    this.brancherModeles(formulaire, modele);
  },
  /* le formulaire : le cahier, l'écriture, les lignes du modèle, la page A4, mes modèles */
  htmlFormulaire(modele) {
    // les réglages à boutons, puis la police, les lignes du modèle, la page et les modèles enregistrés
    const polices = Object.entries(ME_POLICES).map(
      ([cle, texte]) => html`<option value="${cle}"${modele.police === cle ? html` selected` : ""}>${texte}</option>`
    );
    const sauves = this.sauves().map(
      (modeleSauve, i) =>
        html`<span class="modeleSauvegarde"><button class="btn mini" data-ouvrir-modele="${i}">${modeleSauve.nom}</button><button class="btn mini" data-supprimer-modele="${i}" \
title="Supprimer">${html.brut(svg("fermer"))}</button></span>`
    );
    return html`<h3>1. Le cahier</h3>
      <div class="editeurLigne"><span>Lignage Seyès</span>${this.seg(modele, "lignage", [
        [2, "2 mm"],
        [2.5, "2,5 mm"],
        [3, "3 mm"],
        [4, "4 mm"],
      ])}</div>
      <div class="editeurLigne"><span>Couleurs</span>${this.seg(
        modele,
        "seyes",
        Object.entries(ME_SEYES).map(([cle, seyes]) => [cle, seyes.nom])
      )}</div>
      <div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" data-option-reglage="marge"${modele.marge ? html` checked` : ""}> Marge rouge</label></div>
      <h3>2. L'écriture</h3>
      <div class="editeurLigne"><span>Police</span><select aria-label="Police" data-liste-reglage="police">${polices}</select></div>
      <div class="editeurLigne"><span>Tracé</span>${this.seg(modele, "trace", [
        ["fin", "Fin"],
        ["gros", "Gros"],
      ])}<span class="editeurLigneEtiquette">Alignement</span>${this.seg(modele, "align", [
        ["gauche", "Gauche"],
        ["centre", "Centré"],
      ])}</div>
      <h3>3. Les lignes du modèle</h3>
      <div class="editeurLigne"><span>Espacement</span>${this.seg(modele, "pas", [
        [1, "Une ligne sur chaque grande ligne"],
        [2, "Une ligne sur deux"],
      ])}</div>
      <div class="editeurLigne"><span>Lignes</span><div class="boutonsSegmentes"><button class="btn" data-ecart-lignes="-1" aria-label="Une ligne de moins" \
title="Une ligne de moins">${html.brut(svg("moins"))}</button><b class="modeleNombreLignes">${modele.n}</b><button class="btn" data-ecart-lignes="1" aria-label="Une ligne de plus" \
title="Une ligne de plus">${html.brut(svg("ajouter"))}</button></div>
        <button class="btn mini" id="modeleRecopierPremiereLigne" title="Recopier le texte de la 1re ligne en gris sur toutes les lignes, pour repasser">1re ligne en gris partout</button>\
<button class="btn mini" id="meVide" title="Garder la 1re ligne, vider les autres">Vider le reste</button></div>
      <div class="modeleLignes">${this.lignesDuModeleHtml(modele)}</div>
      <h3>4. La page A4</h3>
      <div class="editeurLigne"><span>Orientation</span>${this.seg(modele, "orient", [
        ["portrait", "Portrait"],
        ["paysage", "Paysage"],
      ])}</div>
      <div class="editeurLigne"><span>Colonnes</span>${this.seg(
        modele,
        "cols",
        [1, 2, 3, 4, 5, 6].map(nombre => [nombre, nombre])
      )}</div>
      <div class="editeurLigne"><span>Modèles</span><select aria-label="Modèles" data-liste-reglage="nombreParPage" id="modeleNombreParPage"></select><label class="caseACocher">\
<input type="checkbox" data-option-reglage="bordure"${modele.bordure ? html` checked` : ""}> Bordure (à découper)</label></div>
      <h3>Mes modèles</h3>
      <div class="editeurLigne"><input type="text" id="modeleNom" placeholder="Nom du modèle (ex. : le son [ou])"><button class="btn" id="meSauve">Enregistrer</button></div>
      <div class="modelesSauvegardes">${sauves.length ? sauves : html`<span class="small">Aucun modèle enregistré.</span>`}</div>`;
  },
  /* les lignes du modèle : numéro, pastilles de couleur et texte de chaque ligne */
  lignesDuModeleHtml(modele) {
    return modele.lignes.map((ligne, i) => {
      const pastilles = Object.entries(ME_COUL).map(
        ([cle, [nom, teinte]]) =>
          html`<button class="pastilleTeinte${ligne.couleur === cle ? " on" : ""}" data-teinte-ligne="${cle}" title="${nom}" style="background:${teinte}"></button>`
      );
      return html`<div class="modeleLigne" data-ligne-modele="${i}"><span class="modeleLigneNumero">${i + 1}</span>
          <span class="pastillesTeintes">${pastilles}</span>
          <input type="text" value="${ligne.texte}" placeholder="Ligne vide (l'élève écrit)" spellcheck="false"></div>`;
    });
  },
  /* les réglages (boutons, cases, listes, nombre de lignes) */
  brancherReglages(formulaire) {
    formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
    formulaire.querySelectorAll("[data-cle-reglage]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.regler(x => {
            const valeur = bouton.dataset.valeurReglage;
            x[bouton.dataset.cleReglage] = isNaN(+valeur) ? valeur : +valeur;
            if (bouton.dataset.cleReglage === "cols" || bouton.dataset.cleReglage === "orient") x.nombreParPage = 0;
          }, true))
    );
    formulaire.querySelectorAll("[data-option-reglage]:not(.pastilleTeinte)").forEach(
      bouton =>
        (bouton.onchange = () =>
          this.regler(x => {
            x[bouton.dataset.optionReglage] = bouton.checked;
            x.nombreParPage = 0;
          }, true))
    );
    formulaire.querySelectorAll("select[data-liste-reglage]").forEach(
      bouton =>
        (bouton.onchange = () =>
          this.regler(x => {
            x[bouton.dataset.listeReglage] = isNaN(+bouton.value) ? bouton.value : +bouton.value;
          }, bouton.dataset.listeReglage === "police"))
    );
    formulaire.querySelectorAll("[data-ecart-lignes]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.regler(x => {
            x.n = Math.max(1, Math.min(12, x.n + +bouton.dataset.ecartLignes));
            x.nombreParPage = 0;
          }, true))
    );
  },
  /* le texte et la couleur de chaque ligne */
  brancherLignes(formulaire) {
    formulaire.querySelectorAll(".modeleLigne").forEach(rangee => {
      const i = +rangee.dataset.ligneModele,
        champ = $("input", rangee);
      champ.oninput = () => {
        clearTimeout(this.minuteurSaisie);
        this.minuteurSaisie = setTimeout(
          () =>
            this.regler(x => {
              x.lignes[i].texte = champ.value;
            }),
          150
        );
      };
      champ.onkeydown = evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter" || evenement.key === "ArrowDown") {
          evenement.preventDefault();
          formulaire.querySelector(`.modeleLigne[data-ligne-modele="${i + 1}"] input`)?.focus();
        }
        if (evenement.key === "ArrowUp") {
          evenement.preventDefault();
          formulaire.querySelector(`.modeleLigne[data-ligne-modele="${i - 1}"] input`)?.focus();
        }
      };
      rangee.querySelectorAll(".pastilleTeinte").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.regler(x => {
              x.lignes[i].couleur = bouton.dataset.teinteLigne;
            }, true))
      );
    });
  },
  /* « 1re ligne en gris partout », « Vider le reste », mes modèles enregistrés */
  async brancherModeles(formulaire, modele) {
    // la 1re ligne est recopiée en gris sur toutes les autres, pour repasser
    $("#modeleRecopierPremiereLigne", formulaire).onclick = () =>
      this.regler(x => {
        const texte = x.lignes[0]?.texte || "";
        x.lignes.forEach((ligne, i) => {
          if (i) {
            ligne.texte = texte;
            ligne.couleur = "gris";
          }
        });
      }, true);
    // vider toutes les lignes sauf la première
    $("#meVide", formulaire).onclick = () =>
      this.regler(x => {
        x.lignes.forEach((ligne, i) => {
          if (i) ligne.texte = "";
        });
      }, true);
    // enregistrer le modèle sous un nom (celui du champ, sinon le début de la première ligne écrite) ; un modèle du même nom est remplacé
    $("#meSauve", formulaire).onclick = () => {
      const nom =
        $("#modeleNom", formulaire).value.trim() ||
        modele.lignes.find(ligne => ligne.texte.trim())?.texte.slice(0, 30) ||
        "Modèle";
      const liste = (Prefs.lire().modelesEcritureSauves || []).filter(sauve => sauve.nom !== nom);
      liste.push({ nom, modele: this.reglages() });
      Prefs.ecrire({ modelesEcritureSauves: liste });
      toast(`Modèle « ${esc(nom)} » enregistré.`);
      this.formulaire();
    };
    // ouvrir un modèle enregistré : ses réglages remplacent les réglages actuels
    formulaire.querySelectorAll("[data-ouvrir-modele]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const sauve = this.sauves()[+bouton.dataset.ouvrirModele];
          if (sauve) this.regler(x => Object.assign(x, structuredClone(sauve.modele)), true);
        })
    );
    // supprimer un modèle enregistré, après confirmation
    formulaire.querySelectorAll(".modeleSauvegarde [data-supprimer-modele]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          const sauve = this.sauves()[+bouton.dataset.supprimerModele];
          if (
            !sauve ||
            !(await Dialogue.confirmer(`Supprimer le modèle « ${esc(sauve.nom)} » ?`, {
              ok: "Supprimer",
              danger: true,
            }))
          )
            return;
          Prefs.ecrire({
            modelesEcritureSauves: this.sauves().filter((_, i) => i !== +bouton.dataset.supprimerModele),
          });
          this.formulaire();
        })
    );
  },
  /** Dessine l'aperçu de la page. */
  apercu() {
    const zone = $("#meZone", this.zone);
    if (!zone) return;
    const modele = this.reglages(),
      geometrie = this.page(modele);
    zone.innerHTML = html.brut(this.svgPageHtml(modele));
    const champNombre = $("#modeleNombreParPage", this.zone);
    if (champNombre)
      champNombre.innerHTML = html`<option value="0"${!modele.nombreParPage || modele.nombreParPage > geometrie.max ? html` selected` : ""}>Page pleine (${geometrie.max})</option>${Array.from(
        { length: Math.max(0, geometrie.max - 1) },
        (_, k) =>
          html`<option value="${k + 1}"${modele.nombreParPage === k + 1 ? html` selected` : ""}>${k + 1}</option>`
      )}`;
    const trop = this.tropLongs(modele);
    this.zone
      .querySelectorAll(".modeleLigne")
      .forEach((rangee, i) => rangee.classList.toggle("modeleLigneTrop", !!trop[i]));
    $("#meInfo", this.zone).innerHTML = geometrie.max
      ? infoDeLaPageHtml(geometrie, trop)
      : html`<span class="meTrop">Le modèle est trop haut pour la page : moins de lignes ou un lignage plus petit.</span>`;
  },
  /* si un PDF est demandé (export-pdf.js), le document est préparé sans partir à l'imprimante, puis remis à ExportPdf */
  imprimer() {
    if (!ExportPdf.attente) return this.imprimerFiche();
    const sansImpression = window.__sansImpression,
      avant = this.dernier;
    window.__sansImpression = true;
    try {
      this.imprimerFiche();
    } finally {
      window.__sansImpression = sansImpression;
    }
    ExportPdf.attente({ d: this.dernier !== avant ? this.dernier : null, titre: "Modèles d'écriture" });
  },
  /** Imprime la fiche de modèles d'écriture. */
  imprimerFiche() {
    const modele = this.reglages(),
      geometrie = this.page(modele);
    if (!geometrie.max) return toast("Le modèle est trop haut pour une page A4.", "warn");
    // les polices de l'appli, recopiées dans la page à imprimer
    const polices = [...document.styleSheets]
      .flatMap(feuille => {
        try {
          return [...feuille.cssRules];
        } catch {
          return [];
        }
      })
      .filter(rangee => rangee.type === CSSRule.FONT_FACE_RULE && /Marelle|Glacis Lecture/.test(rangee.cssText))
      .map(rangee => rangee.cssText)
      .join("\n");
    // la page, écrite dans un cadre caché, puis imprimée une fois les polices prêtes
    document.getElementById("mePrintF")?.remove();
    const formulaire = el("iframe", { id: "mePrintF", title: "Impression" });
    formulaire.style.cssText =
      "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
    document.body.append(formulaire);
    const docImpression = formulaire.contentDocument;
    docImpression.open();
    docImpression.write(
      `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Modèles d'écriture</title>` +
        `<style>${polices}@page{size:A4 ${modele.orient === "paysage" ? "landscape" : "portrait"};margin:0}html,body{margin:0;padding:0}svg{display:block}</style>` +
        `</head><body>${this.svgPageHtml(modele, true)}</body></html>`
    );
    docImpression.close();
    this.dernier = docImpression;
    if (window.__sansImpression) return;
    (docImpression.fonts?.ready || Promise.resolve()).then(() =>
      setTimeout(() => {
        try {
          formulaire.contentWindow.focus();
          formulaire.contentWindow.print();
        } catch (e) {
          toast("Impression impossible : " + esc(e.message), "warn");
        }
      }, 250)
    );
  },
};

export { ModelesEcriture };
