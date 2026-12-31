/* Les règles des groupes : le contenu du tiroir de la fenêtre Élèves (mode Groupes), élèves placés à la main et élèves à ne
   jamais mettre ensemble.
   Couche : fonctions (eleves/). Partie de Groupes (panneau-eleves.js), qui se donne en paramètre ; emploie le socle et la
     liste des élèves.
   Données : aucune directement : lit et change les réglages des groupes par Groupes.prefs et Groupes.regler.
   Accroches : aucune.
   Pourquoi ainsi : sorti de panneau-eleves.js pour que ce fichier reste sous les 400 lignes de code. Qui ne s'entend pas
     avec qui est l'affaire de l'enseignant : pendant un remplacement, les règles s'appliquent sans se montrer. */
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { encoreUnEleve } from "./eleves-et-appel.js";
import { OrdreDesPrenoms } from "./ordre-des-prenoms.js";

/** Ce que le tiroir demande à Groupes : ses réglages, et de quoi les changer.
 *  @typedef {Pick<import("./panneau-eleves.js").MembresDesGroupes, "prefs" | "regler">} ReglagesParGroupes */

const AIDE_PLACES_A_LA_MAIN = "Ils ne sont pas répartis au hasard : ils apparaissent dans « À placer ».";

/** Une paire d'élèves à séparer, et de quoi la retirer. @param {[string, string]} paire @param {number} rang */
function paireHtml([premier, second], rang) {
  const retirer = html`<button type="button" class="boutonPictogramme" data-rang-regle="${rang}" title="Retirer cette règle" \
aria-label="Retirer la règle ${premier} et ${second}">${svg("fermer")}</button>`;
  return html`<div class="ligne"><span>${premier} et ${second}</span>${retirer}</div>`;
}
/** Les paires à séparer et une ligne pour en ajouter ; pour un remplaçant, seulement ce qu'elles font.
 *  @param {Array<[string, string]>} jamais @returns {string} */
function pairesHtml(jamais) {
  if (ModeRemplacant.actif())
    return html`<p class="small">Réservé à l'enseignant. Ses règles s'appliquent quand vous faites les groupes.</p>`;
  const choix = OrdreDesPrenoms.eleves("groupes").map(eleve => html`<option>${eleve}</option>`),
    paires = jamais.length ? html`${jamais.map(paireHtml)}` : html`<p class="small">Aucune règle.</p>`;
  return html`${paires}<div class="ligne"><select id="groupesRegleElevePremier">${choix}</select> et \
<select id="groupesRegleEleveSecond">${choix}</select><button class="btn" id="groupesRegleAjouter">${svg("ajouter")}Ajouter</button></div>`;
}
/** Retirer une paire, en ajouter une (refusée si le même prénom est choisi deux fois).
 *  @param {HTMLElement} zone @param {(modification: (reglages: import("./panneau-eleves.js").ReglagesDesGroupes) => unknown) => void} changer */
function brancherLesPaires(zone, changer) {
  zone.querySelectorAll(/** @type {"button"} */ ("[data-rang-regle]")).forEach(bouton => {
    bouton.onclick = () => changer(reglages => reglages.jamais.splice(Number(bouton.dataset.rangRegle), 1));
  });
  $("#groupesRegleAjouter", zone)?.addEventListener("click", () => {
    const [premier, second] = ["#groupesRegleElevePremier", "#groupesRegleEleveSecond"].map(
      choix => /** @type {HTMLSelectElement} */ (elementExige(choix, zone)).value
    );
    if (premier === second || ![premier, second].every(encoreUnEleve)) return;
    zone.querySelectorAll("select").forEach(menu => (menu.selectedIndex = 0)); // la paire est ajoutée : les menus repartent
    changer(reglages => reglages.jamais.push([premier, second]));
  });
}
/** Dessine le tiroir des règles et le redessine après chaque changement ; les deux prénoms déjà choisis pour une paire le restent.
 *  @param {HTMLElement} zone le tiroir @param {ReglagesParGroupes} groupes */
function dessinerLesRegles(zone, groupes) {
  const { exclus, jamais } = groupes.prefs();
  const choisis = [...zone.querySelectorAll("select")].map(menu => menu.value);
  const places = OrdreDesPrenoms.eleves("groupes").map(
    eleve =>
      html`<button class="tag${exclus.includes(eleve) ? " vu" : ""}" data-eleve-exclu="${eleve}">${eleve}</button>`
  );
  zone.innerHTML = html`<div class="contenuDeReglages"><h3 class="titreDeGroupe">Élèves placés à la main</h3>
    <p class="small" style="margin-top:0">${AIDE_PLACES_A_LA_MAIN}</p><div class="tags">${places}</div>
    <h3 class="titreDeGroupe" style="margin-top:1rem">Ne jamais mettre ensemble</h3>${pairesHtml(jamais)}</div>`;
  zone.querySelectorAll("select").forEach((menu, rang) => {
    if (choisis[rang] && [...menu.options].some(({ value }) => value === choisis[rang])) menu.value = choisis[rang];
  });
  /** @param {Parameters<ReglagesParGroupes["regler"]>[0]} modification */
  const changer = modification => {
    groupes.regler(modification);
    dessinerLesRegles(zone, groupes);
  };
  // un clic sur un prénom le met ou le retire des élèves placés à la main
  zone.querySelectorAll(/** @type {"button"} */ ("[data-eleve-exclu]")).forEach(bouton => {
    const eleve = /** @type {string} */ (bouton.dataset.eleveExclu);
    bouton.onclick = () =>
      encoreUnEleve(eleve) &&
      changer(reglages => {
        reglages.exclus = reglages.exclus.includes(eleve)
          ? reglages.exclus.filter(autre => autre !== eleve)
          : [...reglages.exclus, eleve];
      });
  });
  brancherLesPaires(zone, changer);
}

export { dessinerLesRegles };
