/* Rubrique « Thème » des Réglages : collection choisie, thèmes à choisir, import, retrait, dossier des thèmes.
   Couche : fonctions (themes/). Emploie le socle (DialogueProtege, Store, esc, html, svg, toast). N'emploie pas Themes :
     l'objet Themes (themes-importes.js) est donné à chaque appel.
   Données : aucune ; lit et écrit par les méthodes de Themes (collection, importer, retirer, supprimer, choisir…), seul
     propriétaire des préférences « themeCollection » et « themesMasques ».
   Accroches : aucune ; Themes.html et Themes.brancher (themes-importes.js) appellent ce module ; ils sont appelés par
     accompagnement/reglages.js.
   Pourquoi ainsi : themes-importes.js dépassait 1 000 lignes ; l'écran des Réglages ne dépend que de ce que Themes sait
     faire, il vit à part. Il reçoit Themes en paramètre (et non en import) pour ne pas refermer une boucle entre les
     deux modules. */
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";

/** Le bouton qui retire une collection importée. */
const BOUTON_RETIRER_LA_COLLECTION = html`<button class="btn" id="boutonRetirerCollectionThemes" title="Retirer toute cette collection de « Glacis »">Retirer la collection</button>`;

/** Description et auteur d'une collection importée. @param {{ description?: string, auteur?: string } | undefined} collection
 *  @returns {string} un morceau de page (rien si la collection n'en dit rien) */
function presentationDeLaCollection(collection) {
  if (!collection || !(collection.description || collection.auteur)) return "";
  return html`<p class="small">${collection.description}${collection.auteur ? html` <i>(${collection.auteur})</i>` : ""}</p>`;
}

/** Le bouton qui réaffiche les thèmes de Glacis masqués. @param {number} nombreMasques @returns {string} */
function boutonReafficher(nombreMasques) {
  const lesThemes = nombreMasques > 1 ? `les ${nombreMasques} thèmes` : "le thème";
  return html`<button class="btn mini" id="boutonReafficherThemes">Réafficher ${lesThemes} de Glacis masqué${nombreMasques > 1 ? "s" : ""}</button>`;
}

/** Où sont rangées les collections : dans le dossier de la classe (connecté) ou seulement dans ce navigateur.
 *  @returns {string} */
function lieuDesCollections() {
  if (!Store.dir)
    return html`Sans dossier connecté, les thèmes restent dans ce navigateur.
      Choisissez le dossier « ${DOSSIER_NOM} » pour les ranger dans Glacis/themes.`;
  return html`${svg("dossier", "iconeSvg iconeDansTexte")}Les collections sont rangées dans le dossier
    <b>Glacis/themes</b>, un fichier par collection. Vous pouvez y déposer un fichier de thèmes, puis :
    <button class="btn mini" id="boutonRelireDossierThemes">Relire le dossier</button>`;
}

/** L'objet Themes (themes-importes.js), que la rubrique reçoit. @typedef {typeof import("./themes-importes.js").Themes} ObjetThemes */
/** @typedef {import("./validation-themes.js").Collection} Collection */

/** La carte d'un thème à choisir, avec sa croix pour le masquer (thème de Glacis) ou le supprimer.
 *  @param {ObjetThemes} themes l'objet Themes @param {string} identifiant @param {{ nom: string, accent: string }} theme
 *  @param {boolean} estChoisi @param {boolean} deGlacis @returns {string} */
function carteDuTheme(themes, identifiant, theme, estChoisi, deGlacis) {
  const croix = html`<span class="retirerTheme" role="button" data-sup="${identifiant}"
    title="${deGlacis ? "Masquer" : "Supprimer"} ce thème">${svg("fermer")}</span>`;
  return html`<button class="thermometreCarte carteTheme${estChoisi ? " on" : ""}"
    data-identifiant-theme="${identifiant}" title="Choisir ce thème"><i
    style="background:${theme.accent}">${themes.miniatureHtml(identifiant)}</i>${theme.nom}${croix}</button>`;
}

/** Les options du choix de collection : une par collection importée. @param {Record<string, Collection>} collections celles que Themes a importées
 *  @param {string} choisie l'identifiant de la collection affichée @returns {string} */
function optionsDesCollections(collections, choisie) {
  return html`${Object.values(collections).map(
    collection =>
      html`<option value="${collection.id}"${collection.id === choisie ? html` selected` : ""}>${collection.nom}</option>`
  )}`;
}

/** Le HTML de la rubrique Thème des Réglages : collection, thèmes à choisir, dossier.
 *  @param {ObjetThemes} themes l'objet Themes @param {string} themeChoisi l'identifiant du thème affiché @returns {MorceauHtml} */
function rubriqueTheme(themes, themeChoisi) {
  const choisie = themes.collection(),
    importees = themes.importes(),
    nombreMasques = themes.masques().length,
    deGlacis = choisie === "base";
  const cartes = themes
    .liste(choisie)
    .map(([identifiant, theme]) => carteDuTheme(themes, identifiant, theme, themeChoisi === identifiant, deGlacis));
  return html`<section><h3>Thème</h3>
      <div class="ligne collectionDeThemes"><label>Collection <select id="choixCollectionThemes">
        <option value="base">Thèmes de Glacis</option>${optionsDesCollections(importees, choisie)}</select></label>
        <button class="btn" id="boutonImporterThemes"
        title="Ajouter une collection de thèmes (fichier .json)">${svg("importer", "iconeSvg iconeDansTexte")}Importer des thèmes…</button>
        ${importees[choisie] ? BOUTON_RETIRER_LA_COLLECTION : ""}
        <input type="file" id="champImporterThemes" class="hidden" accept=".json,application/json" multiple></div>
      ${presentationDeLaCollection(importees[choisie])}
      <p class="small">Cliquez sur un thème pour le choisir : il reste en place jusqu'à ce que vous en choisissiez
      un autre. ✕ : ${deGlacis ? "masquer un thème de Glacis" : "supprimer un thème"}.</p>
      <div class="themes">${cartes}</div>
      ${deGlacis && nombreMasques ? boutonReafficher(nombreMasques) : ""}
    <p class="small dossierDesThemes">${lieuDesCollections()}</p></section>`;
}

/** Branche le choix de collection, l'import, le retrait d'une collection et le réaffichage des thèmes masqués.
 *  @param {ObjetThemes} themes l'objet Themes @param {HTMLElement} conteneur la rubrique @param {() => void} rendre redessine */
function brancherLesCollections(themes, conteneur, rendre) {
  const choix = /** @type {HTMLSelectElement} */ ($("#choixCollectionThemes", conteneur));
  choix.onchange = () => {
    themes.choisirLaCollection(choix.value);
    rendre();
  };
  const champ = /** @type {HTMLInputElement} */ ($("#champImporterThemes", conteneur));
  elementExige("#boutonImporterThemes", conteneur).onclick = () => champ.click();
  champ.onchange = async () => {
    if (await themes.importer([...(champ.files || [])])) rendre();
    champ.value = "";
  };
  $("#boutonRetirerCollectionThemes", conteneur)?.addEventListener("click", async () => {
    const identifiant = themes.collection(),
      question = `Retirer toute la collection « ${esc(themes.packs()[identifiant]?.nom)} » ?`;
    if (!(await DialogueProtege.confirmer(question, { ok: "Retirer", danger: true }))) return;
    themes.retirer(identifiant);
    rendre();
  });
  $("#boutonReafficherThemes", conteneur)?.addEventListener("click", () => {
    themes.reafficherLesThemes();
    rendre();
  });
}

/** Branche la rubrique Thème : choix de collection, import, retrait, réaffichage, choix et suppression d'un thème, et
 *  « Relire le dossier ». @param {ObjetThemes} themes l'objet Themes @param {HTMLElement} conteneur la rubrique
 *  @param {() => void} rendre redessine la rubrique */
function brancherLaRubrique(themes, conteneur, rendre) {
  brancherLesCollections(themes, conteneur, rendre);
  conteneur.querySelectorAll(".themes [data-identifiant-theme]").forEach(carte => {
    /** @type {HTMLElement} */ (carte).onclick = evenement => {
      const croix = /** @type {HTMLElement} */ (evenement.target).closest("[data-sup]");
      if (croix instanceof HTMLElement) {
        evenement.stopPropagation();
        themes.supprimer(/** @type {string} */ (croix.dataset.sup)).then(rendre);
        return;
      }
      themes.choisir(/** @type {string} */ (/** @type {HTMLElement} */ (carte).dataset.identifiantTheme));
      rendre();
    };
  });
  /* le dossier des thèmes : « Relire le dossier » (themes-dossier.js) */
  $("#boutonRelireDossierThemes", conteneur)?.addEventListener("click", async () => {
    await themes.relireLeDossier?.();
    toast("Dossier des thèmes relu.");
    rendre();
  });
}

export { rubriqueTheme, brancherLaRubrique };
