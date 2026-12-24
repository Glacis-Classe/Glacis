/* Grille horaire de Préparer, les bandes : la récréation et la pause méridienne communes à tous les jours se glissent,
   se renomment et se retirent d'un seul geste pour toutes les colonnes, depuis la bande ou son panneau.
   Couche : fonctions (preparer/). Fonctions libres : la grille (EdtGrille) est le premier argument ; emploie Annuler et
   Creneaux (journee/glisser-creneaux.js).
   Données : n'écrit rien elle-même : chaque colonne fournit lire() et ecrire(nv, msg) (preparer/ma-journee.js).
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille-gestes.js pour tenir le plafond de taille de ce fichier. */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { heureTexte, heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { couleur } from "../journee/deroule.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { Annuler } from "./annuler.js";
import { EdtSemaine } from "./edt-semaine.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").BandeCommune} BandeCommune */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** Une colonne qui a la bande commune : sa liste copiée et le rang de la pause dedans.
 *  @typedef {{indexColonne: number, creneaux: Creneau[], k: number}} ColonneAvecBande */
/** @typedef {import("./edt-grille.js").Creneau} Creneau */

/** Les colonnes (copiées) où la bande commune a sa pause, avec le rang de la pause dans chacune.
 *  @param {GrilleEntiere} grille la grille entière @param {BandeCommune} bande @returns {ColonneAvecBande[]} */
function colonnesDeLaBande(grille, bande) {
  return /** @type {ColonneAvecBande[]} */ (
    grille.colonnes
      .map((colonne, numeroColonne) => {
        if (colonne.off) return null;
        const plan = structuredClone(colonne.lire()),
          k = plan.findIndex(
            creneau =>
              creneau?.type === "pause" && creneau.debut === bande.creneau.debut && creneau.fin === bande.creneau.fin
          );
        return k < 0 ? null : { indexColonne: numeroColonne, creneaux: plan, k };
      })
      .filter(Boolean)
  );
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
    if (titre) colonne.creneaux[colonne.k].titre = titre;
  }
  if (ouvert)
    grille.selection = { bande: true, debut: heureVers(nouveauDebut), fin: heureVers(nouvelleFin), enEcriture: true };
  const message = titre
    ? html`« ${second.creneau.titre} » devient « ${titre} », tous les jours`
    : html`« ${second.creneau.titre} » : ${heureTexte(nouveauDebut)} – ${heureTexte(nouvelleFin)}, tous les jours`;
  await Annuler.lot(Annuler.texte(message), async () => {
    for (const colonne of colonnes) await grille.colonnes[colonne.indexColonne].ecrire(colonne.creneaux, message);
  });
}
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
  panneau.innerHTML = html`<div class="grillePanneauEntete"><span class="grilleIcone" style="--c:${couleur("pause")}">${svg(second.creneau.icone || "soleil")}</span>\
<b>Tous les jours · ${heureTexte(second.debut)} – ${heureTexte(second.fin)}</b><button class="grillePanneauFermer" data-fermer-panneau title="Fermer (Échap)" \
aria-label="Fermer">${svg("fermer")}</button></div>
  <label class="grilleChamp">Titre<input id="grilleTitre" value="${second.creneau.titre}" placeholder="Récréation, pause méridienne…"></label>
  <div class="grilleChamp">Horaires<div class="grilleChampHeures"><input type="time" id="grilleDebut" value="${second.creneau.debut}" step="300" aria-label="Début"> – <input type="time" \
id="grilleFin" value="${second.creneau.fin}" step="300" aria-label="Fin"><span class="small">${EdtSemaine.duree(second.fin - second.debut)}</span></div>
    <span class="small">${jours.join(", ")} : l'activité juste avant et celle juste après suivent. La bande se glisse aussi.</span></div>
  <div class="grillePanneauBoutons"><span style="flex:1"></span><button class="btn grilleBoutonRetirer" data-retirer-creneau>${svg("corbeille")} Retirer de tous les jours</button></div>`;
  elementExige("[data-fermer-panneau]", panneau).onclick = () => grille.fermer();
  const champTitre = /** @type {HTMLInputElement} */ ($("#grilleTitre", panneau));
  champTitre.addEventListener("change", () => {
    const texte = champTitre.value.trim();
    if (texte && texte !== second.creneau.titre) deplacerBande(grille, second, second.debut, second.fin, texte);
  });
  champTitre.addEventListener("keydown", evenement => {
    if (evenement.key !== "Enter") return;
    evenement.preventDefault();
    champTitre.blur();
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
    const message = html`« ${second.creneau.titre} » retirée de tous les jours`;
    grille.fermer();
    await Annuler.lot(Annuler.texte(message), async () => {
      for (const colonne of colonnesDeLaBande(grille, second)) {
        colonne.creneaux.splice(colonne.k, 1);
        await grille.colonnes[colonne.indexColonne].ecrire(Creneaux.normaliser(colonne.creneaux), message);
      }
    });
  };
}

export { appuyerSurBande, ouvrirPanneauBande };
