/* Grille horaire de Préparer, le dessin des jours : le cadre de la grille, l'en-tête (coin des colonnes de niveau, titre
   de chaque jour, boutons « + »), les colonnes avec leurs cartes, les bandes communes, le trait « maintenant », et les
   gestes de la grille dessinée (« + », voies, colonnes, appui, Entrée).
   Couche : fonctions (preparer/). Fonctions libres : la grille entière leur est donnée en argument ; emploient les cartes
     (edt-grille-cartes.js), la jauge de vigilance (edt-chrono.js) et l'édition de la classe (EDITION).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille.js pour tenir le plafond de taille de ce fichier. */
import { EDITION } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { heureTexte } from "../coeur/temps.js";
import { pictogrammeDuCreneau } from "../journee/pictogramme-du-creneau.js";
import { EdtChrono } from "./edt-chrono.js";
import { ajouterEnFin, menuDesColonnes } from "./edt-grille-ajouts.js";
import { ouvrirPanneauBande } from "./edt-grille-bandes.js";
import { dessinerCarte, dessinerCarteDeFond } from "./edt-grille-cartes.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").ColonneDeGrille} ColonneDeGrille */
/** @typedef {import("./edt-grille.js").BandeCommune} BandeCommune */
/** @typedef {import("./edt-grille.js").Mise} Mise */
/** @typedef {import("./edt-grille.js").DetailDeCarte} DetailDeCarte */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */

/** Une récréation ou la pause méridienne : une bande sur toute la largeur de la grille.
 *  @param {BandeCommune} bande @param {number} indice @param {(minutes: number) => number} y @returns {string} */
function htmlBande(bande, indice, y) {
  const positionDebut = y(bande.debut),
    hauteur = y(bande.fin) - positionDebut - 3;
  const horaire = `${heureTexte(bande.debut)} – ${heureTexte(bande.fin)}`;
  const ouverture = html`<div class="grilleBande${bande.midi ? " midi" : ""}" data-bande="${indice}" tabindex="0" title="Glisser pour déplacer (tous les jours) · clic : modifier"`;
  const contenuHtml = html`${svg(pictogrammeDuCreneau(bande.creneau))}<b>${bande.creneau.titre}</b><span>${horaire}</span>`;
  return html`${ouverture} style="top:${positionDebut + 1}px;height:${hauteur}px">${contenuHtml}</div>`;
}

/** Le trait « maintenant » : l'heure sur l'axe et un trait sur le jour d'aujourd'hui.
 *  @param {number|null} position @param {number} minutes @param {number} rangDuJour @param {number} nombreDeJours
 *  @returns {string} */
function traitMaintenant(position, minutes, rangDuJour, nombreDeJours) {
  if (position == null) return "";
  return html`<div class="grilleHeureActuelle" style="top:${position}px"><span \
class="grilleHeureActuelleTexte">${heureTexte(minutes)}</span><i style="left:calc(${rangDuJour} * (100% + .5rem) / ${nombreDeJours})"></i></div>`;
}

/** Le bouton du coin de la grille : ajouter ou retirer une colonne de niveau (cours double, cours triple).
 *  @returns {string} */
function boutonColonnes() {
  const bulle =
    "Colonnes de l'emploi du temps : une par niveau de la classe (cours double, cours triple) ; en ajouter ou en retirer";
  return html`<button type="button" class="btn mini grilleBoutonColonnes" data-cols title="${bulle}">${svg("ajouter")}<span>Colonne</span></button>`;
}

/** Le titre d'un jour en tête de la grille : son nom, ses outils et, pour un cours double, un bouton « + » par niveau.
 *  @param {ColonneDeGrille} colonne @param {number} numeroColonne @param {string[]} niveaux @returns {string} */
function enteteDuJour(colonne, numeroColonne, niveaux) {
  const classes = `grilleJourEntete${colonne.auj ? " auj" : ""}${colonne.off ? " off" : ""}`;
  const boutons = niveaux.map(niveau => boutonVoie(colonne, numeroColonne, niveau));
  const voies = niveaux.length > 1 && !colonne.off ? html`<span class="grilleVoies">${boutons}</span>` : "";
  const sousTitreHtml = colonne.sousTitre
    ? html` <small class="grillePeriodeSousTitre">${colonne.sousTitre}</small>`
    : "";
  const titreHtml = html`<div class="grilleJourTitre"><b>${colonne.titre}${sousTitreHtml}</b>${colonne.outils || ""}</div>`;
  return html`<div class="${classes}" ${colonne.attr || ""} data-col="${numeroColonne}">${titreHtml}${colonne.sous || ""}${voies}</div>`;
}

/** Le bouton « + » d'un niveau en tête d'un jour : ajoute une activité de ce niveau à la fin du jour.
 *  @param {ColonneDeGrille} colonne @param {number} numeroColonne @param {string} niveau @returns {string} */
function boutonVoie(colonne, numeroColonne, niveau) {
  const bulle = `Colonne du ${niveau} : ajouter une activité du ${niveau} à la fin du ${colonne.nomJour || colonne.titre}`;
  return html`<button type="button" class="grilleVoie" data-voie="${numeroColonne}" data-voie-niveau="${niveau}" title="${bulle}">${niveau}${svg("ajouter")}</button>`;
}

/** Le cadre de la grille : sa classe (une seule colonne, vigilance) et sa largeur en colonnes.
 *  @param {string} quoi « type » (emploi du temps) ou « semaine » @param {ColonneDeGrille[]} colonnes @param {boolean} chrono @returns {HTMLElement} */
function creerConteneur(quoi, colonnes, chrono) {
  const unique = colonnes.length === 1 && colonnes[0].un ? " activiteSeule" : "";
  const conteneur = el("div", {
    class: "card grilleSemaine" + unique + (chrono ? " chrono" : ""),
    id: quoi === "type" ? "egType" : "egSem",
  });
  conteneur.style.setProperty("--n", String(colonnes.length));
  return conteneur;
}

/** Les activités et les activités de fond de chaque colonne : celles qui ont des horaires et un niveau de la classe.
 *  @param {ColonneDeGrille[]} colonnes @param {string[]} niveaux @returns {{plans: Creneau[][], fonds: Creneau[][]}} */
function activitesVisibles(colonnes, niveaux) {
  const estValide = (/** @type {Creneau} */ item) =>
    item?.debut && item.fin && (!item.niveau || niveaux.includes(item.niveau));
  const parColonne = (/** @type {"plan" | "fond"} */ cle) =>
    colonnes.map(colonne => (colonne.off ? [] : (colonne[cle] || []).filter(estValide)));
  return { plans: parColonne("plan"), fonds: parColonne("fond") };
}

/** L'en-tête de la grille : le coin (colonnes de niveau) et le titre de chaque jour, avec ses outils et ses voies.
 *  @param {string} quoi @param {ColonneDeGrille[]} colonnes @param {string[]} niveaux @returns {string} */
function teteHtml(quoi, colonnes, niveaux) {
  const coin = EDITION === "remplacant" ? "" : boutonColonnes();
  const titres = colonnes.map((colonne, numeroColonne) => enteteDuJour(colonne, numeroColonne, niveaux));
  return html`<div class="grilleEnteteDesJours"><span class="grilleCoinDeLEntete">${coin}</span>${titres}</div><div class="grilleCorpsDuJour" data-tour="${quoi}.activites"></div>`;
}

/** Les colonnes des jours : séparations des niveaux, activités de l'année en fond, cartes des activités.
 *  @param {GrilleEntiere} grille la grille dessinée (son axe, ses places) @param {ColonneDeGrille[]} colonnes
 *  @param {Creneau[][]} plans @param {Creneau[][]} fonds @param {string[]} niveaux @param {boolean} chrono @param {DetailDeCarte} detail
 *  @returns {string} */
function htmlColonnes(grille, colonnes, plans, fonds, niveaux, chrono, detail) {
  const mise = grille.L,
    y = mise.y,
    n = niveaux.length;
  const enBande = (/** @type {Creneau} */ item) =>
    item.type === "pause" &&
    mise.bandes.some(bande => bande.creneau.debut === item.debut && bande.creneau.fin === item.fin);
  return html`${colonnes.map((colonne, numeroColonne) => {
    if (colonne.off)
      return html`<div class="grilleJour off" data-col="${numeroColonne}" ${colonne.attr || ""}><p class="small">${colonne.vide || "Pas de classe."}</p></div>`;
    const sep =
      n > 1
        ? html`${niveaux
            .slice(1)
            .map(
              (valeur, indice) =>
                html`<i class="grilleSeparateurDeColonne" style="left:${((indice + 1) * 100) / n}%"></i>`
            )}`
        : "";
    // d'abord les activités de l'année (en fond), puis celles du plan, chacune avec sa hauteur selon l'axe du temps
    const fond = grille.places(fonds[numeroColonne], niveaux, enBande).map(bloc => {
      const positionDebut = y(bloc.debut);
      return dessinerCarteDeFond(bloc, positionDebut + 1, Math.max(14, y(bloc.fin) - positionDebut - 3), numeroColonne);
    });
    const cartes = grille.places(plans[numeroColonne], niveaux, enBande).map(bloc => {
      const positionDebut = y(bloc.debut);
      return dessinerCarte(
        bloc,
        positionDebut + 1,
        Math.max(14, y(bloc.fin) - positionDebut - 3),
        numeroColonne,
        detail,
        grille.quoi
      );
    });
    return html`<div class="grilleJour${colonne.auj ? " auj" : ""}" data-col="${numeroColonne}" \
${colonne.attr || ""}>${chrono ? EdtChrono.jauge(mise, colonne.cle) : ""}${sep}${fond}${cartes}</div>`;
  })}`;
}

/** Les gestes de la grille dessinée (edt-grille-gestes.js) : « + », voies, colonnes, appui, Entrée.
 *  @param {GrilleEntiere} grille @param {HTMLElement} conteneurGrille @param {HTMLElement} corps @param {Mise} mise */
function brancherGrille(grille, conteneurGrille, corps, mise) {
  conteneurGrille
    .querySelectorAll("[data-ajout]")
    .forEach(bande => (bande.onclick = () => ajouterEnFin(grille, +(/** @type {string} */ (bande.dataset.ajout)))));
  conteneurGrille
    .querySelectorAll("[data-voie]")
    .forEach(
      bande =>
        (bande.onclick = () =>
          ajouterEnFin(grille, +(/** @type {string} */ (bande.dataset.voie)), bande.dataset.voieNiveau))
    );
  $("[data-cols]", conteneurGrille)?.addEventListener("click", evenement =>
    menuDesColonnes(/** @type {HTMLElement} */ (evenement.currentTarget))
  );
  corps.addEventListener("pointerdown", evenement => grille.appui(evenement, corps));
  corps.addEventListener("keydown", evenement => {
    if (evenement.key !== "Enter" && evenement.key !== " ") return;
    const colonne = /** @type {EventTarget} */ (evenement.target).closest?.(".grilleCarte"),
      bord = /** @type {EventTarget} */ (evenement.target).closest?.(".grilleBande");
    if (colonne) {
      evenement.preventDefault();
      grille.ouvrir(
        +(/** @type {string} */ (colonne.dataset.col)),
        +(/** @type {string} */ (colonne.dataset.carteRang))
      );
    } else if (bord) {
      evenement.preventDefault();
      ouvrirPanneauBande(grille, mise.bandes[+(/** @type {string} */ (bord.dataset.bande))]);
    }
  });
}

export { htmlBande, traitMaintenant, creerConteneur, activitesVisibles, teteHtml, htmlColonnes, brancherGrille };
