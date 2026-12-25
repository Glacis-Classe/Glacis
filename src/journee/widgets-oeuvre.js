/* WIDGET « ŒUVRE DU JOUR », l'IMAGE ET LA CARTE : l'icône de chaque genre d'œuvre, les boutons d'image (voir,
   retirer, associer), l'image de l'enseignant (copiée dans le dossier de la classe, retirée, dessinée en vignette,
   son adresse oubliée) et le contenu de la carte (genre, titre, artiste, lieu, questions du cycle).
   Couche : fonctions (journee/), widgets. Membres du widget Œuvre (WidgetOeuvre, widgets-culture.js), qui les reprend
     à sa création ; emploie les outils communs (widgets-culture-outils.js), les données des œuvres, la fenêtre des
     documents, la visualisation et le socle.
   Données : écrit les images des œuvres (prefs.accueil.oeuvresImages) par le moteur des widgets ; copie les images
     choisies dans documents/accueil/oeuvres/.
   Accroches : aucune.
   Pourquoi ainsi : l'image et la carte de l'œuvre forment un tout ; à part, elles gardent widgets-culture.js sous les
     400 lignes de code (décembre 2026). Ses membres restent ceux de WidgetOeuvre : qui importe widgets-culture.js les
     a tous, comme avant. */

import { DOSSIER_NOM } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { typographieFrancaise } from "../coeur/temps.js";
import { CULTURE_QTYPES, CULTURE_TYPES } from "./culture-oeuvres.js";
import { Visu } from "./visualisation.js";
import { wgCultBadge } from "./widgets-culture-outils.js";
import { wgEcrireAccueil } from "./widgets-niveaux.js";
import { Widgets } from "./widgets.js";

/** @typedef {import("./culture-oeuvres.js").OeuvreDuJour} OeuvreDuJour */
/** @typedef {import("./widgets-culture.js").WidgetOeuvreEntier} WidgetOeuvreEntier */
/** L'icône de chaque type d'œuvre. @type {Object<string, string>} */
const WG_OE_IC = {
  peinture: "palette",
  estampe: "pinceau",
  dessin: "crayon",
  sculpture: "main",
  architecture: "ecole",
  musique: "note",
  photographie: "photo",
  tapisserie: "etoile",
};
/** Les boutons d'image d'une œuvre visuelle : voir et retirer son image, ou en associer une.
 *  @param {string|undefined} image @param {boolean} restreint */
function boutonsDImageHtml(image, restreint) {
  const retirer = html`<button type="button" class="petitBoutonWidget retirerOeuvre" title="Ne plus associer cette image à l'œuvre" aria-label="Retirer l'image">${svg("fermer")}</button>`;
  if (image)
    return html`<button type="button" class="petitBoutonWidget voirOeuvre" title="Afficher votre image en grand">${svg("loupe")}<span>Voir l'image</span></button>
        ${restreint ? "" : retirer}`;
  if (restreint) return "";
  const aide = "Associer à cette œuvre une image de votre choix (rangée dans le dossier de la classe)";
  return html`<button type="button" class="petitBoutonWidget joindreOeuvre" title="${aide}">${svg("image")}<span>Mon image</span></button>`;
}

/** L'image et la carte de l'œuvre : les signatures de leurs membres (le « this » des parties, sans boucle de types).
 *  @typedef {{oublierImage(objet: OeuvreDuJour): void,
 *    joindre(objet: OeuvreDuJour): Promise<void>,
 *    retirer(objet: OeuvreDuJour): void,
 *    vignette(objet: OeuvreDuJour, carte: HTMLElement): Promise<void>,
 *    contenu(objet: OeuvreDuJour, image: string|undefined, restreint: boolean, cycle: number): string}} MembresDeLImage */
/** L'image et la carte de l'œuvre (membres de WidgetOeuvre) ; « satisfies » donne à « this » le widget entier. */
const IMAGE_DE_L_OEUVRE = /** @type {MembresDeLImage} */ (
  /** @satisfies {MembresDeLImage & ThisType<WidgetOeuvreEntier>} */ ({
    /** Oublie l'adresse de l'image d'une œuvre (rendue au navigateur) : elle sera relue au prochain dessin. */
    oublierImage(objet) {
      URL.revokeObjectURL(this.urls[objet.id]);
      delete this.urls[objet.id];
    },
    /* l'image de l'enseignant : copiée dans le dossier de la classe (documents/accueil/oeuvres/) */
    async joindre(objet) {
      if (Widgets.restreint()) return;
      if (!Store.dir)
        return toast(
          "Connectez le dossier « " +
            DOSSIER_NOM +
            " » (Réglages) pour associer une image : elle y sera rangée (documents/accueil/oeuvres).",
          "warn"
        );
      if (EnLigne.reservee("fichier")) return; // ce champ, hors de la page, échappe au garde-fou commun
      const reponse = await new Promise(accepter => {
        const champFichier = el("input", { type: "file", accept: "image/*" });
        champFichier.onchange = () => accepter(/** @type {FileList} */ (champFichier.files)[0] || null);
        champFichier.click();
      });
      if (!reponse) return;
      const ext = (/\.(png|jpe?g|gif|webp|svg)$/i.exec(reponse.name) || [])[1];
      if (!ext) return toast("Choisissez une image (PNG, JPEG, GIF, WebP ou SVG).", "warn");
      const nom = `${objet.id}.${ext.toLowerCase()}`;
      try {
        await Store.ecrire("documents/accueil/oeuvres/" + nom, reponse);
      } catch (e) {
        return toast("Impossible de ranger l'image : " + /** @type {Error} */ (e).message, "warn");
      }
      this.oublierImage(objet);
      wgEcrireAccueil("oeuvresImages", images => ({
        ...(images || {}),
        [objet.id]: "documents/accueil/oeuvres/" + nom,
      }));
      this.maj(true);
    },
    /** Retire l'image de l'œuvre. */
    retirer(objet) {
      if (Widgets.restreint()) return;
      this.oublierImage(objet);
      wgEcrireAccueil("oeuvresImages", images => {
        const copie = { ...(images || {}) };
        delete copie[objet.id];
        return copie;
      });
      this.maj(true);
    },
    /** Dessine la vignette de l'œuvre. */
    async vignette(objet, carte) {
      const chemin = this.images()[objet.id],
        visuel = $(".visuelOeuvre", carte);
      if (!chemin || !visuel) return;
      try {
        this.urls[objet.id] ||= URL.createObjectURL(await Visu.fichier(chemin));
        if (visuel.isConnected) visuel.innerHTML = html`<img src="${this.urls[objet.id]}" alt="${objet.titre}">`;
      } catch {
        if (visuel.isConnected) visuel.title = "Image introuvable dans le dossier de la classe";
      }
    },
    /* la carte : l'en-tête (autre œuvre, image), le genre, le titre, l'artiste, le lieu et les questions du cycle */
    contenu(objet, image, restreint, cycle) {
      const questions = [objet.questions[cycle], CULTURE_QTYPES[objet.k]?.[cycle]].filter(Boolean);
      const boutonsImage = this.visuelle(objet) ? boutonsDImageHtml(image, restreint) : "";
      const icone = svg(objet.lieu ? "globe" : "son");
      const lieu = html`<div class="lieuOeuvre"${objet.lieu && html` title="${objet.lieu}"`}>${icone}<span>${objet.lieu || "À écouter avec votre lecteur de musique"}</span></div>`;
      const lieuCourt = objet.lieu ? html`<span class="lieuCourtOeuvre">${objet.lieu}</span>` : "";
      return html`<div class="enteteListeWidget">${svg("palette")}<b>Œuvre du jour</b>${wgCultBadge()}
        <button type="button" class="petitBoutonWidget autreOeuvre" title="Une autre œuvre">${svg("de")}<span>Autre</span></button>${boutonsImage}</div>
      <div class="corpsOeuvre">
        <div class="visuelOeuvre${image ? " img" : ""}" data-genre-oeuvre="${objet.k}">${svg(WG_OE_IC[objet.k] || "palette")}<span>${CULTURE_TYPES[objet.k] || ""}</span></div>
        <div class="texteOeuvre"><div class="titreOeuvre">${typographieFrancaise(objet.titre)}</div>
          <div class="auteurOeuvre">${objet.artiste}<span class="dateOeuvre">${objet.date}</span>${lieuCourt}</div>
          ${lieu}
          <ol class="questionsOeuvre">${questions.map(question => html`<li>${typographieFrancaise(question)}</li>`)}</ol></div></div>`;
    },
  })
);

export { IMAGE_DE_L_OEUVRE };
