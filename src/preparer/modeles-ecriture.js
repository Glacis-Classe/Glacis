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
import { $, el, elementExige, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { ExportPdf } from "../documents/export-pdf.js";
import { dessinerLigne, infoDeLaPageHtml, PAGE_TROP_HAUTE, svgDeLaPage } from "./modeles-ecriture-dessin.js";
import { ME_COUL, ME_DEFAUT, ME_POLICES, ME_SEYES } from "./modeles-ecriture-donnees.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** @typedef {import("./modeles-ecriture-donnees.js").ReglagesDeModele} ReglagesDeModele */
/** La place des modèles sur la page A4 (unités SVG, millimètres, nombre de rangs et de modèles).
 *  @typedef {{U: number, P: number[], marge: number, gap: number, I: number, w: number, h: number, rangs: number,
 *    max: number, nombreDeModeles: number}} GeometrieDeLaPage */
/** Un modèle enregistré sous un nom. @typedef {{nom: string, modele: ReglagesDeModele}} ModeleEnregistre */

/** L'outil « Modèles d'écriture » de Préparer : bandes de Seyès à l'échelle réelle, à imprimer et coller. */
const ModelesEcriture = {
  U: 10, // unités SVG par millimètre
  zone: /** @type {?ElementDePage} */ (null),
  minuteurSaisie: /** @type {ReturnType<typeof setTimeout>|undefined} */ (undefined),
  dernier: /** @type {?Document} */ (null),
  nomTape: "", // le nom en cours de frappe : chaque réglage redessine le formulaire, et l'effacerait
  _ok: false,
  _rs: 0,
  _cx: /** @type {?CanvasRenderingContext2D} */ (null),
  /** @returns {ReglagesDeModele} */
  reglages() {
    const preferences = Prefs.lire().modeleEcriture;
    return preferences ? { ...ME_DEFAUT(), ...structuredClone(preferences) } : ME_DEFAUT();
  },
  /** Modifie les réglages, puis redessine. @param {(modele: ReglagesDeModele) => unknown} action @param {boolean} [formulaire] */
  regler(action, formulaire) {
    const modele = this.reglages();
    action(modele);
    modele.lignes = Array.from({ length: modele.n }, (_, i) => modele.lignes[i] || { texte: "", couleur: "noir" });
    Prefs.ecrire({ modeleEcriture: modele });
    if (formulaire) this.formulaire();
    this.apercu();
  },
  /** @returns {ModeleEnregistre[]} */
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
    const contexte = /** @type {CanvasRenderingContext2D} */ (document.createElement("canvas").getContext("2d"));
    contexte.font = "200px Glacis Lecture";
    const ratio = contexte.measureText("x").actualBoundingBoxAscent / 200;
    return (this._rs = ratio > 0.3 && ratio < 0.8 ? ratio : 0.5);
  },
  /** Mesure la largeur d'un mot écrit en cursive. @param {string} texte @param {number} taillePolice */
  largeurScript(texte, taillePolice) {
    const contexte = /** @type {CanvasRenderingContext2D} */ (
      this._cx ||= document.createElement("canvas").getContext("2d")
    );
    contexte.font = `${taillePolice}px Glacis Lecture`;
    return contexte.measureText(texte).width;
  },
  /** ----- géométrie de la page ----- @param {ReglagesDeModele} modele @returns {GeometrieDeLaPage} */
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
  /** Dessine une page de modèles en SVG. @param {ReglagesDeModele} modele @param {boolean} [imprimer] */
  svgPageHtml(modele, imprimer) {
    return svgDeLaPage(this, modele, imprimer);
  },
  /** textes trop longs pour la largeur du modèle @param {ReglagesDeModele} modele */
  tropLongs(modele) {
    const geometrie = this.page(modele),
      interligne = geometrie.I * this.U,
      largeurUtile =
        geometrie.w * this.U - (modele.marge ? 8 * interligne + 0.8 * interligne : 1.2 * interligne) - 0.8 * interligne;
    return modele.lignes.map(ligne =>
      ligne.texte.trim()
        ? dessinerLigne(this, modele, ligne.texte, 0, 0, interligne, COULEURS_PREPARER.mesure, largeurUtile).w >
          largeurUtile
        : false
    );
  },
  /** ----- écran ----- @param {ElementDePage} zone */
  async rendre(zone) {
    this.zone = zone;
    const imprimerHtml = BarreSortie.imprimer("meImp", "Imprimer", "Modèles d'écriture");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" \
id="modelesEcritureFormulaire"></div><div class="card editeurApercu"><div class="editeurApercuEntete"><b id="modeleInformation">\
</b><span style="flex:1"></span>${imprimerHtml}</div><div class="modeleZoneDeTravail" id="modelesEcritureZone"></div></div></div>`;
    elementExige("#meImp", zone).onclick = () => this.imprimer();
    await this.polices();
    if (!zone.isConnected) return;
    this.formulaire();
    this.apercu();
  },
  /** une rangée de boutons exclusifs pour le réglage cle de m (opts : [valeur, libellé])
   *  @param {ReglagesDeModele} modele @param {string} cle @param {Array<[number|string, number|string]>} options */
  seg(modele, cle, options) {
    /** @param {[number|string, number|string]} paire */
    const bouton = ([valeur, texte]) =>
      html`<button class="btn${String(/** @type {Record<string, unknown>} */ (modele)[cle]) === String(valeur) ? " on" : ""}" \
data-cle-reglage="${cle}" data-valeur-reglage="${valeur}">${texte}</button>`;
    return html`<div class="boutonsSegmentes">${options.map(bouton)}</div>`;
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#modelesEcritureFormulaire", /** @type {ElementDePage} */ (this.zone));
    if (!formulaire) return;
    const modele = this.reglages();
    formulaire.innerHTML = html`${this.htmlFormulaire(modele)}`;
    this.brancherReglages(formulaire);
    this.brancherLignes(formulaire);
    this.brancherModeles(formulaire, modele);
  },
  /** le formulaire : le cahier, l'écriture, les lignes du modèle, la page A4, mes modèles @param {ReglagesDeModele} modele */
  htmlFormulaire(modele) {
    // les réglages à boutons, puis la police, les lignes du modèle, la page et les modèles enregistrés
    const polices = Object.entries(ME_POLICES).map(
      ([cle, texte]) => html`<option value="${cle}"${modele.police === cle ? html` selected` : ""}>${texte}</option>`
    );
    const sauves = this.sauves().map(
      (modeleSauve, i) =>
        html`<span class="modeleSauvegarde"><button class="btn mini" data-ouvrir-modele="${i}">${modeleSauve.nom}</button><button class="btn mini" data-supprimer-modele="${i}" \
title="Supprimer">${svg("fermer")}</button></span>`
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
title="Une ligne de moins">${svg("moins")}</button><b class="modeleNombreLignes">${modele.n}</b><button class="btn" data-ecart-lignes="1" aria-label="Une ligne de plus" \
title="Une ligne de plus">${svg("ajouter")}</button></div>
        <button class="btn mini" id="modeleRecopierPremiereLigne" title="Recopier le texte de la 1re ligne en gris sur toutes les lignes, pour repasser">1re ligne en gris partout</button>\
<button class="btn mini" id="modeleViderLeReste" title="Garder la 1re ligne, vider les autres">Vider le reste</button></div>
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
      <div class="editeurLigne"><input type="text" id="modeleNom" value="${this.nomTape}" placeholder="Nom du modèle (ex. : le son [ou])">\
<button class="btn" id="modeleEnregistrer">Enregistrer</button></div>
      <div class="modelesSauvegardes">${sauves.length ? sauves : html`<span class="small">Aucun modèle enregistré.</span>`}</div>`;
  },
  /** les lignes du modèle : numéro, pastilles de couleur et texte de chaque ligne @param {ReglagesDeModele} modele */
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
  /** les réglages (boutons, cases, listes, nombre de lignes) @param {ElementDePage} formulaire */
  brancherReglages(formulaire) {
    formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
    formulaire.querySelectorAll("[data-cle-reglage]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.regler(x => {
            const valeur = /** @type {string} */ (bouton.dataset.valeurReglage);
            /** @type {Record<string, unknown>} */ (x)[/** @type {string} */ (bouton.dataset.cleReglage)] = isNaN(
              +valeur
            )
              ? valeur
              : +valeur;
            if (bouton.dataset.cleReglage === "cols" || bouton.dataset.cleReglage === "orient") x.nombreParPage = 0;
          }, true))
    );
    formulaire.querySelectorAll("[data-option-reglage]:not(.pastilleTeinte)").forEach(
      bouton =>
        (bouton.onchange = () =>
          this.regler(x => {
            /** @type {Record<string, unknown>} */ (x)[/** @type {string} */ (bouton.dataset.optionReglage)] =
              /** @type {HTMLInputElement} */ (bouton).checked;
            x.nombreParPage = 0;
          }, true))
    );
    formulaire.querySelectorAll("select[data-liste-reglage]").forEach(
      bouton =>
        (bouton.onchange = () =>
          this.regler(x => {
            /** @type {Record<string, unknown>} */ (x)[/** @type {string} */ (bouton.dataset.listeReglage)] = isNaN(
              +(/** @type {HTMLInputElement} */ (bouton).value)
            )
              ? /** @type {HTMLInputElement} */ (bouton).value
              : +(/** @type {HTMLInputElement} */ (bouton).value);
          }, bouton.dataset.listeReglage === "police"))
    );
    formulaire.querySelectorAll("[data-ecart-lignes]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.regler(x => {
            x.n = Math.max(1, Math.min(12, x.n + +(/** @type {string} */ (bouton.dataset.ecartLignes))));
            x.nombreParPage = 0;
          }, true))
    );
  },
  /** le texte et la couleur de chaque ligne @param {ElementDePage} formulaire */
  brancherLignes(formulaire) {
    formulaire.querySelectorAll(".modeleLigne").forEach(rangee => {
      const i = +(/** @type {string} */ (rangee.dataset.ligneModele)),
        champ = /** @type {HTMLInputElement} */ ($("input", rangee));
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
              x.lignes[i].couleur = /** @type {string} */ (bouton.dataset.teinteLigne);
            }, true))
      );
    });
  },
  /** « 1re ligne en gris partout », « Vider le reste », mes modèles enregistrés @param {ElementDePage} formulaire @param {ReglagesDeModele} modele */
  async brancherModeles(formulaire, modele) {
    // la 1re ligne est recopiée en gris sur toutes les autres, pour repasser
    elementExige("#modeleRecopierPremiereLigne", formulaire).onclick = () =>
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
    elementExige("#modeleViderLeReste", formulaire).onclick = () =>
      this.regler(x => {
        x.lignes.forEach((ligne, i) => {
          if (i) ligne.texte = "";
        });
      }, true);
    // enregistrer le modèle sous un nom (celui du champ, sinon le début de la première ligne écrite) ; un modèle du même nom est remplacé
    const champDuNom = /** @type {HTMLInputElement} */ (elementExige("#modeleNom", formulaire));
    champDuNom.addEventListener("input", () => (this.nomTape = champDuNom.value));
    elementExige("#modeleEnregistrer", formulaire).onclick = () => {
      const nom =
        champDuNom.value.trim() || modele.lignes.find(ligne => ligne.texte.trim())?.texte.slice(0, 30) || "Modèle";
      const liste = /** @type {ModeleEnregistre[]} */ (Prefs.lire().modelesEcritureSauves || []).filter(
        sauve => sauve.nom !== nom
      );
      liste.push({ nom, modele: this.reglages() });
      Prefs.ecrire({ modelesEcritureSauves: liste });
      toast(`Modèle « ${nom} » enregistré.`);
      this.nomTape = "";
      this.formulaire();
    };
    // les modèles que montrent les boutons : la liste a pu changer depuis, sur un autre poste
    const montres = this.sauves();
    // ouvrir un modèle enregistré : ses réglages remplacent les réglages actuels
    formulaire.querySelectorAll("[data-ouvrir-modele]").forEach(bouton => {
      const montre = montres[Number(bouton.dataset.ouvrirModele)];
      bouton.onclick = () => {
        this.nomTape = ""; // il nommait l'autre feuille
        this.regler(x => Object.assign(x, structuredClone(montre.modele)), true);
      };
    });
    formulaire.querySelectorAll(".modeleSauvegarde [data-supprimer-modele]").forEach(bouton => {
      const montre = montres[Number(bouton.dataset.supprimerModele)];
      bouton.onclick = () => this.supprimer(montre);
    });
  },
  /** Supprime un modèle enregistré, après confirmation : celui que nomme la question, retrouvé par son nom (deux modèles n'ont
   *  jamais le même). Réécrit entre-temps sur un autre poste, il reste : on ne supprime que ce que l'on a vu.
   *  @param {ModeleEnregistre} montre */
  async supprimer(montre) {
    const accepte = await Dialogue.confirmer(`Supprimer le modèle « ${esc(montre.nom)} » ?`, {
      ok: "Supprimer",
      danger: true,
    });
    if (!accepte) return;
    const enregistre = this.sauves().find(({ nom }) => nom === montre.nom);
    if (!enregistre) toast(`« ${montre.nom} » n'est plus là : déjà supprimé, sans doute sur un autre poste.`, "warn");
    else if (JSON.stringify(enregistre.modele) !== JSON.stringify(montre.modele))
      toast(`« ${montre.nom} » vient de changer, sans doute sur un autre poste : il n'est pas supprimé.`, "warn");
    else Prefs.ecrire({ modelesEcritureSauves: this.sauves().filter(({ nom }) => nom !== montre.nom) });
    this.formulaire();
  },
  /** Dessine l'aperçu de la page. */
  apercu() {
    const zone = $("#modelesEcritureZone", /** @type {ElementDePage} */ (this.zone));
    if (!zone) return;
    const modele = this.reglages(),
      geometrie = this.page(modele);
    zone.innerHTML = html`${this.svgPageHtml(modele)}`;
    const champNombre = $("#modeleNombreParPage", /** @type {ElementDePage} */ (this.zone));
    if (champNombre)
      champNombre.innerHTML = html`<option value="0"${!modele.nombreParPage || modele.nombreParPage > geometrie.max ? html` selected` : ""}>Page pleine (${geometrie.max})</option>${Array.from(
        { length: Math.max(0, geometrie.max - 1) },
        (_, k) =>
          html`<option value="${k + 1}"${modele.nombreParPage === k + 1 ? html` selected` : ""}>${k + 1}</option>`
      )}`;
    const trop = this.tropLongs(modele);
    /** @type {ElementDePage} */ (this.zone)
      .querySelectorAll(".modeleLigne")
      .forEach((rangee, i) => rangee.classList.toggle("modeleLigneTrop", !!trop[i]));
    const info = geometrie.max ? infoDeLaPageHtml(geometrie, trop) : PAGE_TROP_HAUTE;
    elementExige("#modeleInformation", /** @type {ElementDePage} */ (this.zone)).innerHTML = html`${info}`;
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
    /** @type {(info: import("../documents/export-pdf.js").DocumentCapture) => void} */ (ExportPdf.attente)({
      document: this.dernier !== avant ? this.dernier : null,
      titre: "Modèles d'écriture",
    });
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
    document.getElementById("modeleImpressionFeuille")?.remove();
    const formulaire = /** @type {HTMLIFrameElement} */ (
      el("iframe", { id: "modeleImpressionFeuille", title: "Impression" })
    );
    formulaire.style.cssText =
      "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
    document.body.append(formulaire);
    const docImpression = /** @type {Document} */ (formulaire.contentDocument);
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
          /** @type {Window} */ (formulaire.contentWindow).focus();
          /** @type {Window} */ (formulaire.contentWindow).print();
        } catch (e) {
          toast("Impression impossible : " + /** @type {Error} */ (e).message, "warn");
        }
      }, 250)
    );
  },
};

export { ModelesEcriture };
