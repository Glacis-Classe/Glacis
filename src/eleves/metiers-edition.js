/* Métiers, édition : créer, renommer, ordonner et supprimer les métiers de la classe, choisir leur icône.
   Couche : fonctions (eleves/), partie de Metiers (voir metiers.js). Emploie coeur/ (dialogues, icônes, messages, page,
     stockage), metiers-images.js (les icônes) et eleves-et-appel.js.
   Données : écrit metiers (reglages/metiers.json : postes, semaine en cours) par Metiers.enregistrer ; rien d'autre.
   Accroches : ajoute ses membres à Metiers (declarerPartie) ; le bouton « Les métiers de la classe » de l'onglet Métiers
     appelle Metiers.editer.
   Pourquoi ainsi : l'éditeur est sorti de metiers.js pour que le tirage et l'affichage des métiers tiennent dans leur
     module ; il reste une partie de Metiers, qui garde la semaine en cours à jour (completer). */
import { Dialogue } from "../coeur/dialogues.js";
import { melanger } from "../coeur/hasard.js";
import { ICONES, svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { eleves } from "./eleves-et-appel.js";
import {
  cleDeLIcone,
  IMAGE_DU_PICTOGRAMME,
  imageDuMetier,
  imagesDesMetiers,
  METIERS_ILLUSTRES,
} from "./metiers-images.js";
import { iconeDuMetierHtml, Metiers } from "./metiers.js";

/** @typedef {import("./metiers.js").PosteDeMetier} PosteDeMetier */
/** @typedef {import("./metiers.js").MetiersComplet} MetiersComplet */
/** Les membres que cette partie ajoute à Metiers (l'éditeur des métiers).
 *  @typedef {{ICONES: string[], editer: () => Promise<void>,
 *    brancherEditeur: (dialogue: HTMLElement, fermer: (reponse: ?PosteDeMetier[]) => void, lignes: PosteDeMetier[],
 *      icones: string[]) => void,
 *    completer: () => void}} MembresDeLEdition */

/** Un choix de la palette d'icônes de l'éditeur : une image (son nom au survol) ou un pictogramme. @param {string} icone @param {string} choisie la clé du choix actuel */
const mtChoix = (icone, choisie) => {
  const estImage = icone.startsWith("metier-");
  const nom = estImage ? METIERS_ILLUSTRES[icone.slice("metier-".length)].nom : "";
  return html`<button class="metiersEditionChoixIcone${icone === choisie ? " on" : ""}${estImage ? " metiersImage" : ""}"
    data-icone-metier="${icone}" title="${nom}">${iconeDuMetierHtml(icone)}</button>`;
};
/* une ligne de l'éditeur : icône, nom, nombre d'élèves, monter, descendre, supprimer (et la palette d'icônes quand elle est ouverte) */
/** @param {PosteDeMetier} poste @param {number} i son rang @param {PosteDeMetier[]} lignes tous les métiers
 *  @param {number} ouvert le rang du métier dont la palette est ouverte (-1 : aucune) @param {string[]} icones la palette
 *  @returns {string} HTML */
const mtLigne = (poste, i, lignes, ouvert, icones) => html`<div class="metiersEditionLigne" data-ligne-metier="${i}">
          <button class="metierIcone metiersEditionIconeActuelle${imageDuMetier(poste.icone) ? " metiersImage" : ""}"
            data-changer-icone title="Changer l'icône">${iconeDuMetierHtml(poste.icone)}</button>
          <input class="metiersEditionNom" value="${poste.nom}" placeholder="Nom du métier" maxlength="30">
          <label class="small">élèves <input class="metiersEditionNombre" type="number" min="1" max="6" value="${poste.nombre}"></label>
          ${boutonsMonterDescendreHtml(i, lignes.length)}
          <button class="btn mini" data-sup title="Supprimer ce métier">${svg("corbeille")}</button>
          ${ouvert === i ? html`<div class="metiersEditionPictogrammes">${icones.map(icone => mtChoix(icone, cleDeLIcone(poste.icone)))}</div>` : ""}</div>`;
/* le mode d'emploi de l'éditeur des métiers */
const AIDE_DE_L_EDITEUR =
  "Le nom, le nombre d'élèves et l'icône de chaque métier. Un nouveau métier est attribué tout de suite, cette semaine, aux élèves qui n'en ont pas encore.";
/* les deux boutons du bas de l'éditeur des métiers */
const ANNULER_ENREGISTRER = html`<button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button>`;
/* les flèches « monter » et « descendre » d'une ligne de l'éditeur des métiers (grisées aux deux bouts) */
/** @param {number} i le rang de la ligne @param {number} nombre le nombre de lignes @returns {string} HTML */
function boutonsMonterDescendreHtml(i, nombre) {
  const monter = html`<button class="btn mini" data-deplacement="-1" title="Monter"${i ? "" : html` disabled`}>${svg("haut")}</button>`,
    descendre = html`<button class="btn mini" data-deplacement="1" title="Descendre"${i < nombre - 1 ? "" : html` disabled`}>${svg("bas")}</button>`;
  return html`${monter}${descendre}`;
}

/** @type {MembresDeLEdition & ThisType<MetiersComplet>} */
const membresDeLEdition = {
  ICONES: [
    "distrib",
    "panier",
    "rang",
    "gomme",
    "lettre",
    "calendrier",
    "crayon",
    "livre",
    "horloge",
    "coeur",
    "etoile",
    "soleil",
    "fleur",
    "feuille",
    "goutte",
    "note",
    "ballon",
    "globe",
    "loupe",
    "palette",
    "ampoule",
    "repas",
    "maison",
    "ardoise",
    "eleves",
    "bulle",
    "de",
    "nombres",
  ],
  /** Ouvre l'éditeur des métiers (noms, nombres d'élèves, icônes, ordre) et enregistre ce qui est validé. */
  async editer() {
    const lignes = structuredClone(this.data().postes),
      icones = [...imagesDesMetiers(), ...this.ICONES.filter(icone => ICONES[icone] && !IMAGE_DU_PICTOGRAMME[icone])];
    const reponse = await Dialogue.ouvrir(
      html`<h3>Les métiers de la classe</h3><p class="small">${AIDE_DE_L_EDITEUR}</p>
      <div class="metiersEditionLignes" id="metiersEditionListe"></div>
      <div class="boutonsDialogue"><button class="btn" id="metiersNouveau">+ Nouveau métier</button><span style="flex:1"></span>${ANNULER_ENREGISTRER}</div>`,
      (/** @type {HTMLElement} */ dialogue, /** @type {(reponse: ?PosteDeMetier[]) => void} */ fermer) =>
        this.brancherEditeur(dialogue, fermer, lignes, icones)
    );
    if (!reponse) return;
    const donnees = structuredClone(this.data());
    donnees.postes = reponse;
    this.enregistrer(donnees);
    this.completer();
    this.rendre();
    toast(`${reponse.length} métier${reponse.length > 1 ? "s" : ""} enregistré${reponse.length > 1 ? "s" : ""}.`);
  },
  /* gestes de la fenêtre d'édition des métiers : nom, nombre d'élèves, icône, ordre, suppression, ajout, validation */
  brancherEditeur(dialogue, fermer, lignes, icones) {
    let ouvert = -1;
    dialogue.classList.add("metiersEditionDialogue");
    dialogue.addEventListener("keydown", evenement => {
      if (evenement.key !== "Escape") evenement.stopPropagation();
    });
    /** Relit dans les champs de l'éditeur les noms et les nombres d'élèves tapés. */
    const lire = () =>
      dialogue.querySelectorAll(".metiersEditionLigne").forEach((ligneEl, i) => {
        lignes[i].nom = /** @type {HTMLInputElement} */ ($(".metiersEditionNom", ligneEl)).value;
        lignes[i].nombre = Math.max(
          1,
          Math.min(6, +(/** @type {HTMLInputElement} */ ($(".metiersEditionNombre", ligneEl)).value) || 1)
        );
      });
    /** Redessine les lignes de l'éditeur (une par métier) et rebranche leurs boutons. */
    const dessiner = () => {
      elementExige("#metiersEditionListe", dialogue).innerHTML = lignes.length
        ? html`${lignes.map((poste, i) => mtLigne(poste, i, lignes, ouvert, icones))}`
        : html`<p class="small">Aucun métier : ajoutez-en un.</p>`;
      dialogue.querySelectorAll(".metiersEditionLigne").forEach(ligneEl => {
        const i = +(/** @type {string} */ (ligneEl.dataset.ligneMetier));
        elementExige("[data-changer-icone]", ligneEl).onclick = () => {
          lire();
          ouvert = ouvert === i ? -1 : i;
          dessiner();
        };
        ligneEl.querySelectorAll("[data-icone-metier]").forEach(
          corps =>
            (corps.onclick = () => {
              lire();
              lignes[i].icone = /** @type {string} */ (corps.dataset.iconeMetier);
              ouvert = -1;
              dessiner();
            })
        );
        ligneEl.querySelectorAll("[data-deplacement]").forEach(
          corps =>
            (corps.onclick = () => {
              lire();
              const k = i + +(/** @type {string} */ (corps.dataset.deplacement));
              [lignes[i], lignes[k]] = [lignes[k], lignes[i]];
              ouvert = -1;
              dessiner();
            })
        );
        elementExige("[data-sup]", ligneEl).onclick = () => {
          lire();
          lignes.splice(i, 1);
          ouvert = -1;
          dessiner();
        };
      });
    };
    dessiner();
    elementExige("#metiersNouveau", dialogue).onclick = () => {
      lire();
      lignes.push({ id: "m" + Math.random().toString(36).slice(2, 8), nom: "", nombre: 1, icone: "etoile" });
      ouvert = -1;
      dessiner();
      const n = dialogue.querySelectorAll(".metiersEditionNom");
      n[n.length - 1]?.focus();
    };
    elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
    elementExige("[data-ok]", dialogue).onclick = () => {
      lire();
      if (lignes.some(poste => !poste.nom.trim()))
        return toast("Donnez un nom à chaque métier (ou supprimez-le).", "warn");
      fermer(lignes.map(poste => ({ ...poste, nom: poste.nom.trim() })));
    };
  },
  /* la semaine en cours suit les métiers : métier supprimé = élèves libérés ; métier nouveau ou agrandi = élèves sans métier */
  completer() {
    const donnees = structuredClone(this.data()),
      semaineNoms = donnees.semaines[this.semaine()];
    if (!semaineNoms) return;
    for (const k of Object.keys(semaineNoms)) if (!donnees.postes.some(poste => poste.id === k)) delete semaineNoms[k];
    for (const poste of donnees.postes) {
      semaineNoms[poste.id] = (semaineNoms[poste.id] || []).slice(0, poste.nombre);
    }
    const pris = new Set(Object.values(semaineNoms).flat()),
      libres = melanger(eleves().filter(eleve => !donnees.exclus.includes(eleve) && !pris.has(eleve)));
    for (const poste of donnees.postes)
      while (semaineNoms[poste.id].length < poste.nombre && libres.length)
        semaineNoms[poste.id].push(/** @type {string} */ (libres.shift()));
    this.enregistrer(donnees);
  },
};
Metiers.declarerPartie(membresDeLEdition);
