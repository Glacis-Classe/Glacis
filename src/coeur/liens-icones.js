/* Choix de l'icône d'un site de la barre latérale : les pictogrammes et couleurs proposés, la fenêtre où l'on choisit
   pictogramme, lettres et couleur de fond.
   Couche : socle (coeur/). Emploie les dialogues et les icônes ; offert à liens-barre.js, qui dessine l'icône d'un site.
   Données : aucune ; le choix est rendu à l'appelant, qui l'enregistre avec le site (réglages « liens »).
   Accroches : aucune.
   Pourquoi ainsi : la fenêtre reçoit la fonction qui dessine l'icône (aperçu) au lieu de l'importer : liens-barre.js
     l'emploie déjà, et une boucle entre les deux modules n'apporterait rien. */
import { Dialogue } from "./dialogues.js";
import { svg } from "./icones.js";
import { $, elementExige, html } from "./page.js";

/* Icône d'un lien : une icône au choix, une couleur de fond, ou 1 à 3 lettres (pour distinguer les sites d'un coup d'œil) */
const LIEN_ICONES = [
  "globe",
  "livre",
  "abc",
  "nombres",
  "calendrier",
  "crayon",
  "ardoise",
  "cahierJ",
  "evaluation",
  "resultats",
  "note",
  "piano",
  "palette",
  "image",
  "photo",
  "ballon",
  "carteGeo",
  "horloge",
  "loupe",
  "fichier",
  "message",
  "eleves",
  "groupe",
  "maison",
  "etoile",
  "coeur",
  "soleil",
  "ampoule",
  "outils",
  "monnaie",
];
/** La couleur de fond d'un site, si c'est une couleur « #rrggbb » (ou « #rgb ») ; sinon aucune. La couleur vient des
 *  réglages (un fichier qu'on peut modifier à la main) : elle n'entre dans le dessin qu'après cette vérification.
 *  @param {string|undefined} couleur @returns {string} */
const couleurLienSure = couleur =>
  /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(couleur || "")) ? /** @type {string} */ (couleur) : "";
/** Les boutons-pictogrammes à choisir. @returns {string} un morceau html`…` */
function boutonsDesIconesHtml() {
  return html`${LIEN_ICONES.map(
    icone => html`<button class="btn" data-icone-lien="${icone}" title="${icone}">${svg(icone)}</button>`
  )}`;
}

/** Les pastilles de couleur de fond à choisir (la première : sans fond). @param {string[]} couleurs @returns {string} un morceau html`…` */
function pastillesDeCouleurHtml(couleurs) {
  return html`${couleurs.map(
    teinte =>
      html`<button class="echantillonCouleur${teinte ? "" : " sans"}" data-couleur-lien="${teinte}"
        style="${teinte ? "background:" + teinte : ""}" title="${teinte ? "" : "Sans fond"}">${teinte ? "" : "∅"}</button>`
  )}`;
}

/** La saisie de 1 à 3 lettres à la place d'un pictogramme. @param {string} lettres les lettres déjà choisies
 *  @returns {string} un morceau html`…` */
function saisieDesLettresHtml(lettres) {
  return html`<div class="ligne"><input type="text" id="lettresLien" maxlength="3" placeholder="ex. ENT, M, 🙂" value="${lettres}" style="width:7rem"
    ><span class="small">1 à 3 caractères ; videz pour revenir à l'icône.</span></div>`;
}

/** Un site de la barre latérale, tel que la fenêtre de choix le lit : son nom et, s'il en a, son pictogramme, sa couleur
 *  de fond ou ses lettres. @typedef {{ nom: string, icone?: string, couleur?: string, lettres?: string }} SiteDeLaBarre */

/** Ce que rend la fenêtre : le pictogramme, la couleur de fond et les lettres choisis.
 *  @typedef {{ icone: string, couleur: string, lettres: string }} ChoixDIcone */

/** Allume les boutons du choix d'icône et redessine l'aperçu. @param {HTMLElement} dialogue @param {SiteDeLaBarre} lien
 *  @param {ChoixDIcone} choix @param {(lien: SiteDeLaBarre) => string} dessinerIcone */
function actualiserLeChoix(dialogue, lien, choix, dessinerIcone) {
  const apercu = /** @type {HTMLElement} */ ($("#apercuLien", dialogue));
  apercu.innerHTML = html`<span class="apercuIconeLienContenu">${dessinerIcone({ ...lien, ...choix })}<span>${lien.nom}</span></span>`;
  dialogue
    .querySelectorAll("[data-icone-lien]")
    .forEach(bouton =>
      bouton.classList.toggle(
        "on",
        !choix.lettres && /** @type {HTMLElement} */ (bouton).dataset.iconeLien === choix.icone
      )
    );
  dialogue
    .querySelectorAll("[data-couleur-lien]")
    .forEach(bouton =>
      bouton.classList.toggle("on", /** @type {HTMLElement} */ (bouton).dataset.couleurLien === choix.couleur)
    );
}

/** Branche les boutons de la fenêtre de choix : un pictogramme, une couleur, des lettres, annuler, enregistrer.
 *  @param {HTMLElement} dialogue @param {(choix: ChoixDIcone | null) => void} fermer @param {ChoixDIcone} choix
 *  @param {() => void} actualiser redessine l'aperçu et les boutons allumés */
function brancherLeChoix(dialogue, fermer, choix, actualiser) {
  const saisie = /** @type {HTMLInputElement} */ ($("#lettresLien", dialogue));
  dialogue.querySelectorAll("[data-icone-lien]").forEach(bouton => {
    /** @type {HTMLElement} */ (bouton).onclick = () => {
      choix.icone = /** @type {string} */ (/** @type {HTMLElement} */ (bouton).dataset.iconeLien);
      choix.lettres = "";
      saisie.value = "";
      actualiser();
    };
  });
  dialogue.querySelectorAll("[data-couleur-lien]").forEach(bouton => {
    /** @type {HTMLElement} */ (bouton).onclick = () => {
      choix.couleur = /** @type {string} */ (/** @type {HTMLElement} */ (bouton).dataset.couleurLien);
      actualiser();
    };
  });
  saisie.oninput = () => {
    choix.lettres = saisie.value.trim();
    actualiser();
  };
  saisie.onkeydown = evenement => evenement.stopPropagation();
  elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
  elementExige("[data-ok]", dialogue).onclick = () => fermer(choix);
}

/** Fenêtre de choix de l'icône d'un lien ; renvoie {icone, couleur, lettres} ou null.
 *  @param {SiteDeLaBarre} lien le site
 *  @param {(lien: SiteDeLaBarre) => string} dessinerIcone dessine l'icône d'un site (iconeLien, de liens-barre.js)
 *  @param {string[]} couleurs les couleurs de fond proposées (« #rrggbb »), la première vide : sans fond
 *  @returns {Promise<ChoixDIcone | null>} */
function ouvrirChoixIconeLien(lien, dessinerIcone, couleurs) {
  /** @type {ChoixDIcone} */
  const choix = { icone: lien.icone || "globe", couleur: lien.couleur || "", lettres: lien.lettres || "" };
  return Dialogue.ouvrir(
    html`<h3>Icône de « ${lien.nom} »</h3><p class="small">Pour reconnaitre ce site d'un coup d'œil dans la barre latérale.</p>
    <div class="apercuIconeLien" id="apercuLien"></div>
    <h4>Icône</h4><div class="grilleIconesLien">${boutonsDesIconesHtml()}</div>
    <h4>Ou des lettres</h4>${saisieDesLettresHtml(choix.lettres)}
    <h4>Couleur de fond</h4><div class="grilleCouleursLien">${pastillesDeCouleurHtml(couleurs)}</div>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`,
    /** @param {HTMLElement} dialogue @param {(choix: ChoixDIcone | null) => void} fermer */
    (dialogue, fermer) => {
      const actualiser = () => actualiserLeChoix(dialogue, lien, choix, dessinerIcone);
      brancherLeChoix(dialogue, fermer, choix, actualiser);
      actualiser();
    }
  );
}

export { couleurLienSure, ouvrirChoixIconeLien };
