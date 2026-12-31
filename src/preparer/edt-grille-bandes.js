/* Grille horaire de Préparer, les bandes : la récréation et la pause méridienne communes à tous les jours se glissent,
   se renomment et se retirent d'un seul geste pour toutes les colonnes, depuis la bande ou son panneau.
   Couche : fonctions (preparer/). Fonctions libres : la grille (EdtGrille) est le premier argument ; emploie
   Creneaux (journee/glisser-creneaux.js) et l'écriture d'un geste (edt-grille-ecriture.js).
   Données : n'écrit rien elle-même : chaque colonne fournit lire() et ecrire(nv, msg) (preparer/ma-journee.js).
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille-gestes.js pour tenir le plafond de taille de ce fichier. Une bande vaut pour tous
     les jours où elle est dessinée : si un autre poste l'a changée un de ces jours, le geste ne se fait nulle part (sinon
     la pause ne serait plus commune, sans que rien ne le dise). */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { heureTexte, heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { direQueCelaAChange } from "../journee/activite-affichee.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { changerLaMatiere, poserLePictogramme } from "../journee/pictogramme-du-creneau.js";
import { ecrireEnsemble, peutEcrire } from "./edt-grille-ecriture.js";
import { EdtSemaine } from "./edt-semaine.js";
import { boutonDuPictogrammeHtml, messageDuPictogramme, ouvrirLaPalette } from "./palette-des-pictogrammes.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").BandeCommune} BandeCommune */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** Une colonne qui a la bande commune : sa liste copiée et le rang de la pause dedans.
 *  @typedef {{indexColonne: number, creneaux: Creneau[], k: number}} ColonneAvecBande */
/** @typedef {import("./edt-grille.js").Creneau} Creneau */

/** Est-ce la pause que montre la bande (mêmes horaires) ? @param {Creneau} creneau @param {BandeCommune} bande */
const estLaPauseDeLaBande = (creneau, bande) =>
  creneau?.type === "pause" && creneau.debut === bande.creneau.debut && creneau.fin === bande.creneau.fin;

/** Les colonnes (copiées) où la bande commune a sa pause, avec le rang de la pause dans chacune.
 *  @param {GrilleEntiere} grille la grille entière @param {BandeCommune} bande @returns {ColonneAvecBande[]} */
function colonnesDeLaBande(grille, bande) {
  return /** @type {ColonneAvecBande[]} */ (
    grille.colonnes
      .map((colonne, numeroColonne) => {
        if (colonne.off) return null;
        const plan = structuredClone(colonne.lire()),
          k = plan.findIndex(creneau => estLaPauseDeLaBande(creneau, bande));
        return k < 0 ? null : { indexColonne: numeroColonne, creneaux: plan, k };
      })
      .filter(Boolean)
  );
}
/** Les jours où la bande a sa pause, seulement si elle l'a encore dans tous les jours où on la voit ; sinon rien, et le
 *  message le dit. @param {GrilleEntiere} grille la grille entière @param {BandeCommune} bande
 *  @returns {ColonneAvecBande[] | null} */
function tousLesJoursDeLaBande(grille, bande) {
  const colonnes = colonnesDeLaBande(grille, bande),
    dessinee = grille.affichees.filter(plan => plan.some(creneau => estLaPauseDeLaBande(creneau, bande))).length;
  if (colonnes.length && colonnes.length >= dessinee) return colonnes;
  direQueCelaAChange(`« ${bande.creneau.titre} »`);
  return null;
}
/** Appui sur une bande (pause du midi) : prépare son déplacement.
 *  @param {GrilleEntiere} grille la grille entière @param {PointerEvent} evenement @param {HTMLElement} element @param {HTMLElement} corps */
function appuyerSurBande(grille, evenement, element, corps) {
  const bande = grille.L.bandes[+(/** @type {string} */ (element.dataset.bande))];
  if (!bande) return;
  const dur = bande.fin - bande.debut,
    departY = evenement.clientY,
    haut = corps.getBoundingClientRect().top;
  let limiteBasse = 6 * 60,
    limiteHaute = 21 * 60,
    nouveauDebut = bande.debut,
    bouge = false;
  for (const colonne of colonnesDeLaBande(grille, bande)) {
    const bornes = Creneaux.bornesPause(colonne.creneaux, colonne.k);
    limiteBasse = Math.max(limiteBasse, bornes.basse);
    limiteHaute = Math.min(limiteHaute, bornes.haute);
  }
  /** Suit la souris pendant le déplacement de la bande. */
  const deplacer = (/** @type {PointerEvent} */ e) => {
    if (!bouge && Math.abs(e.clientY - departY) < 5) return;
    if (!bouge) {
      bouge = true;
      element.classList.add("geste");
      document.body.classList.add("grilleGesteEnCours", "grilleGesteSurBande");
    }
    nouveauDebut = Math.max(
      limiteBasse,
      Math.min(
        limiteHaute - dur,
        grille.pas(bande.debut + grille.L.minutes(e.clientY - haut) - grille.L.minutes(departY - haut))
      )
    );
    const positionDebut = grille.L.y(nouveauDebut);
    element.style.top = positionDebut + 1 + "px";
    element.style.height = Math.max(14, grille.L.y(nouveauDebut + dur) - positionDebut - 3) + "px";
    const h = $("span", element);
    if (h) h.textContent = `${heureTexte(nouveauDebut)} – ${heureTexte(nouveauDebut + dur)}`;
  };
  /** Termine le déplacement de la bande. */
  const fin = () => {
    removeEventListener("pointermove", deplacer);
    removeEventListener("pointerup", fin);
    removeEventListener("pointercancel", fin);
    document.body.classList.remove("grilleGesteEnCours", "grilleGesteSurBande");
    grille.finGeste = Date.now();
    if (!bouge) return ouvrirPanneauBande(grille, bande);
    if (nouveauDebut === bande.debut) return Preparer.rendre();
    deplacerBande(grille, bande, nouveauDebut, nouveauDebut + dur);
  };
  addEventListener("pointermove", deplacer);
  addEventListener("pointerup", fin);
  addEventListener("pointercancel", fin);
  evenement.preventDefault();
}
/** La pause de chaque jour à ses nouveaux horaires (minutes), et/ou renommée.
 *  @param {GrilleEntiere} grille la grille entière @param {BandeCommune} second @param {number} nouveauDebut @param {number} nouvelleFin @param {string} [titre]
 *  @returns {Promise<unknown>} */
async function deplacerBande(grille, second, nouveauDebut, nouvelleFin, titre) {
  if (!(await peutEcrire(grille.colonnes, () => !!tousLesJoursDeLaBande(grille, second)))) return Preparer.rendre();
  const colonnes = colonnesDeLaBande(grille, second),
    ouvert = !!grille.selection?.bande;
  for (const colonne of colonnes) {
    if (
      (nouveauDebut !== second.debut || nouvelleFin !== second.fin) &&
      !Creneaux.bougerPause(colonne.creneaux, colonne.k, nouveauDebut, nouvelleFin)
    ) {
      toast(
        html`« ${second.creneau.titre} » ne peut pas aller de ${heureTexte(nouveauDebut)} \
à ${heureTexte(nouvelleFin)} : elle recouvrirait une activité \
(${grille.colonnes[colonne.indexColonne].nomJour}).`,
        "warn"
      );
      return Preparer.rendre();
    }
    if (titre) changerLaMatiere(colonne.creneaux[colonne.k], { titre });
  }
  if (ouvert)
    grille.selection = { bande: true, debut: heureVers(nouveauDebut), fin: heureVers(nouvelleFin), enEcriture: true };
  const message = titre
    ? html`« ${second.creneau.titre} » devient « ${titre} », tous les jours`
    : html`« ${second.creneau.titre} » : ${heureTexte(nouveauDebut)} – ${heureTexte(nouvelleFin)}, tous les jours`;
  await ecrireLesJours(grille, colonnes, message);
}
/** Change le pictogramme de la pause, tous les jours. @param {GrilleEntiere} grille @param {BandeCommune} second */
async function pictogrammeDeLaBande(grille, second) {
  const reponse = await ouvrirLaPalette(second.creneau);
  if (!reponse) return;
  if (!(await peutEcrire(grille.colonnes, () => !!tousLesJoursDeLaBande(grille, second)))) return Preparer.rendre();
  const colonnes = colonnesDeLaBande(grille, second);
  for (const { creneaux, k } of colonnes) poserLePictogramme(creneaux[k], reponse.icone);
  await ecrireLesJours(
    grille,
    colonnes,
    messageDuPictogramme(second.creneau.titre ?? "", reponse.icone, ", tous les jours")
  );
}
/** Écrit la pause changée de chaque jour. @param {GrilleEntiere} grille @param {ColonneAvecBande[]} colonnes
 *  @param {string} message */
const ecrireLesJours = (grille, colonnes, message) =>
  ecrireEnsemble(
    colonnes.map(({ indexColonne, creneaux }) => ({ colonne: grille.colonnes[indexColonne], plan: creneaux })),
    message
  );
/** Ouvre le panneau d'une bande.
 *  @param {GrilleEntiere} grille la grille entière @param {BandeCommune | undefined} second */
function ouvrirPanneauBande(grille, second) {
  if (!second) return;
  document
    .querySelectorAll(".grilleCarte.elementChoisi, .ligneJour.elementChoisi")
    .forEach(element => element.classList.remove("elementChoisi"));
  grille.selection = { bande: true, debut: second.creneau.debut, fin: second.creneau.fin };
  const jours = colonnesDeLaBande(grille, second).map(colonne => grille.colonnes[colonne.indexColonne].nomJour);
  let panneau = $("#panneauEdit");
  if (!panneau) {
    panneau = el("div", {
      class: "grillePanneauDeModification",
      id: "panneauEdit",
      role: "dialog",
      "aria-label": "Modifier la pause",
    });
    document.body.append(panneau);
  }
  panneau.dataset.act = "bande";
  panneau.innerHTML = html`<div class="grillePanneauEntete">${boutonDuPictogrammeHtml(second.creneau)}\
<b>Tous les jours · ${heureTexte(second.debut)} – ${heureTexte(second.fin)}</b><button class="grillePanneauFermer" data-fermer-panneau title="Fermer (Échap)" \
aria-label="Fermer">${svg("fermer")}</button></div>
  <label class="grilleChamp">Titre<input id="grilleTitre" value="${second.creneau.titre}" placeholder="Récréation, pause méridienne…"></label>
  <div class="grilleChamp">Horaires<div class="grilleChampHeures"><input type="time" id="grilleDebut" value="${second.creneau.debut}" step="300" aria-label="Début"> – <input type="time" \
id="grilleFin" value="${second.creneau.fin}" step="300" aria-label="Fin"><span class="small">${EdtSemaine.duree(second.fin - second.debut)}</span></div>
    <span class="small">${jours.join(", ")} : l'activité juste avant et celle juste après suivent. La bande se glisse aussi.</span></div>
  <div class="grillePanneauBoutons"><span style="flex:1"></span><button class="btn grilleBoutonRetirer" data-retirer-creneau>${svg("corbeille")} Retirer de tous les jours</button></div>`;
  elementExige("[data-fermer-panneau]", panneau).onclick = () => grille.fermer();
  elementExige("[data-changer-pictogramme]", panneau).onclick = () => pictogrammeDeLaBande(grille, second);
  const champTitre = /** @type {HTMLInputElement} */ ($("#grilleTitre", panneau));
  champTitre.addEventListener("change", () => {
    const texte = champTitre.value.trim();
    if (texte && texte !== second.creneau.titre) deplacerBande(grille, second, second.debut, second.fin, texte);
  });
  /** Enregistre les heures saisies. */
  const heures = () => {
    const debut = /** @type {HTMLInputElement} */ ($("#grilleDebut", panneau)).value,
      fin = /** @type {HTMLInputElement} */ ($("#grilleFin", panneau)).value;
    if (!debut || !fin || (debut === second.creneau.debut && fin === second.creneau.fin)) return;
    if (minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut))
      return toast("L'heure de fin doit être après l'heure de début.", "warn");
    deplacerBande(grille, second, minutesDepuisMinuit(debut), minutesDepuisMinuit(fin));
  };
  grille.saisieHeures($(".grilleChampHeures", panneau), heures);
  elementExige("[data-retirer-creneau]", panneau).onclick = async () => {
    grille.fermer();
    if (!(await peutEcrire(grille.colonnes, () => !!tousLesJoursDeLaBande(grille, second)))) return Preparer.rendre();
    const colonnes = colonnesDeLaBande(grille, second);
    for (const { creneaux, k } of colonnes) {
      creneaux.splice(k, 1);
      Creneaux.normaliser(creneaux);
    }
    await ecrireLesJours(grille, colonnes, html`« ${second.creneau.titre} » retirée de tous les jours`);
  };
}

export { appuyerSurBande, ouvrirPanneauBande };
