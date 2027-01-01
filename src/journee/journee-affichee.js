/* LE WIDGET JOURNÉE de l'Accueil : une demi-journée en grand, debout (journee/liste-journee.js) ou couchée (bandeau-journee.js),
   l'autre sur une ligne ; une activité touchée se déplie sur place, ou au-dessus du bandeau.
   Couche : fonctions (journee/). Emploie les rangées du jour, les cellules, l'activité dépliée, les pièces jointes, la
     taille du texte et le socle ; rendu.js le dessine à chaque dessin de la journée, widgets-types.js quand sa taille
     change ; demarrage.js le branche.
   Données : aucune en propre ; cocher une case passe par Deroule (section « deroule » du fichier du jour).
   Accroches : aucune.
   Pourquoi ainsi : la demi-journée choisie et l'activité ouverte ne sont que des façons de regarder : elles restent ici, et
     s'oublient quand l'activité en cours change. Tout le reste se recalcule à chaque dessin. Les gestes sont écoutés une
     seule fois, sur la zone, qui garde sa place quand son contenu change. */
import { svg } from "../coeur/icones.js";
import { placerPresDe } from "../coeur/menu-flottant.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { heureTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { activiteDepliee, noterLaCellule } from "./activite-depliee.js";
import { bandeauDeLaJourneeHtml } from "./bandeau-journee.js";
import { decrireLaCellule, jourMontre } from "./cellule-de-la-journee.js";
import { demiJourneeDuMoment, demiJournees, rangeesDuJour } from "./demi-journee.js";
import { activitesDe, autreDemiJournee, listeDeLaJourneeHtml, NOMS_DES_DEMI_JOURNEES } from "./liste-journee.js";
import { PiecesJointes } from "./pieces-jointes.js";
import { ajusterLaJournee } from "./taille-de-la-journee.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./cellule-de-la-journee.js").Cellule} Cellule */
/** @typedef {import("./cellule-de-la-journee.js").JourMontre} JourMontre */
/** @typedef {import("./demi-journee.js").NomDeLaDemiJournee} NomDeLaDemiJournee */
/** @typedef {import("./demi-journee.js").Rangee} Rangee */

/** Ce que le widget montre : le jour ; la demi-journée choisie (null : celle du moment) ; la cellule ouverte (sa clé) ; ce qui
 *  les fait oublier (repere : le jour et l'activité en cours) ; la taille du widget et la minute du dernier dessin ; les
 *  cellules dessinées. @type {{jour: ?JourMontre, demi: ?NomDeLaDemiJournee, ouverte: ?string, repere: string, taille: string,
 *    minute: number, cellules: Map<string, Cellule>}} */
const affichage = {
  jour: null,
  demi: null,
  ouverte: null,
  repere: "",
  taille: "",
  minute: -1,
  cellules: new Map(),
};

/** La carte du widget. */
const carteDeLaJournee = () => elementExige("#friseJournee");

/** La taille choisie pour le widget (« moyen », « grand », « bandeau »). */
const tailleDuWidget = () =>
  /** @type {?HTMLElement} */ (carteDeLaJournee().closest(".widgetDeGrille"))?.dataset.taille ?? "grand";

const estCouche = () => affichage.taille === "bandeau";

/** L'heure qu'il est, en minutes. */
function minutesDeMaintenant() {
  const date = maintenant();
  return date.getHours() * 60 + date.getMinutes();
}

/** Les rangées avec leurs cellules. @param {Rangee[]} rangees @param {JourMontre} jour */
const decrireLesRangees = (rangees, jour) =>
  rangees.map(rangee => ({
    rangee,
    colonnes: rangee.colonnes.map(colonne => colonne.map(creneau => decrireLaCellule(creneau, rangee.commune, jour))),
  }));

/* ---------- dessiner ---------- */

/** Dessine le jour de la liste. @param {EtatDeLaJournee} etat @param {import("./carte-moment.js").ListeDuJour} liste */
function dessinerLaJournee(etat, { dListe, liste }) {
  const repere = `${dListe ? texteDeLaDate(dListe) : ""}|${etat.type}|${etat.i}`;
  if (repere !== affichage.repere) Object.assign(affichage, { repere, demi: null, ouverte: null });
  affichage.jour = dListe && liste?.length ? jourMontre(etat, dListe, liste) : null;
  redessinerLaJournee();
}

/** La demi-journée du moment. @param {JourMontre} jour @param {import("./demi-journee.js").DemiJournees} demis */
const demiDuMoment = ({ etat, seNote }, demis) =>
  demiJourneeDuMoment(demis, {
    rangEnCours: etat.type === "cours" ? etat.i : -1,
    minutes: seNote ? minutesDeMaintenant() : 0,
  });

/** Écrit le widget en entier, puis cherche la taille du texte. */
function redessinerLaJournee() {
  const zone = elementExige("#rows"),
    focus = repereDuFocus(zone),
    { jour } = affichage;
  affichage.taille = tailleDuWidget();
  affichage.minute = -1;
  affichage.cellules.clear();
  carteDeLaJournee().classList.toggle("journeeCouchee", estCouche());
  if (jour) ecrireLaDemiJournee(zone, jour);
  else {
    zone.replaceChildren();
    poserLeBoutonAutreDemi(null);
  }
  poserLHeure();
  ajusterLeTexte();
  if (focus) $(focus, zone)?.focus({ preventScroll: true });
}

/** Écrit la demi-journée montrée. @param {HTMLElement} zone @param {JourMontre} jour */
function ecrireLaDemiJournee(zone, jour) {
  const demis = demiJournees(rangeesDuJour(jour.date)),
    choisie = affichage.demi,
    demi = choisie && demis[choisie].length ? choisie : demiDuMoment(jour, demis),
    montrees = decrireLesRangees(demis[demi], jour),
    autres = decrireLesRangees(demis[autreDemiJournee(demi)], jour),
    moyen = affichage.taille === "moyen",
    journee = { jour, demi, montrees, autres, ouverte: affichage.ouverte, moyen };
  for (const cellule of montrees.flatMap(({ colonnes }) => colonnes.flat()))
    affichage.cellules.set(cellule.cle, cellule);
  zone.innerHTML = html`${estCouche() ? bandeauDeLaJourneeHtml(journee) : listeDeLaJourneeHtml(journee)}`;
  poserLeBoutonAutreDemi((estCouche() || moyen) && activitesDe(autres).length ? autreDemiJournee(demi) : null);
  for (const morceau of zone.querySelectorAll("[data-cellule]")) {
    const cellule = affichage.cellules.get(/** @type {HTMLElement} */ (morceau).dataset.cellule || "");
    if (cellule) completerLaCellule(/** @type {HTMLElement} */ (morceau), cellule);
  }
  remontrerLActiviteOuverte(zone, jour);
}

/** L'activité ouverte le reste une fois la zone redessinée : dépliée dans la liste, ou au-dessus du bandeau.
 *  @param {HTMLElement} zone @param {JourMontre} jour */
function remontrerLActiviteOuverte(zone, jour) {
  const ouverte = affichage.cellules.get(affichage.ouverte || ""),
    auDessus = fenetreOuverte()?.dataset.cellule;
  if (ouverte && !estCouche()) deplierDansLaListe(zone, ouverte, jour);
  if (auDessus !== undefined) direSiElleEstOuverte(auDessus, true);
}

/** Ce qui ne s'écrit pas en HTML : la case à moitié cochée, le bouton des pièces jointes. @param {HTMLElement} morceau
 *  @param {Cellule} cellule */
function completerLaCellule(morceau, { statut, pieces }) {
  const caseCochee = /** @type {?HTMLInputElement} */ ($(".caseDeLigneFaite input", morceau));
  if (caseCochee) caseCochee.indeterminate = statut === "partiel";
  if (!pieces.length || !morceau.classList.contains("celluleDeLaJournee")) return;
  morceau.insertAdjacentHTML("beforeend", html`${PiecesJointes.bouton(pieces)}`);
  PiecesJointes.brancher(morceau, pieces);
}

/** Le bouton de l'autre demi-journée, dans l'en-tête, quand elle n'a pas sa ligne. @param {?NomDeLaDemiJournee} demi */
function poserLeBoutonAutreDemi(demi) {
  const bouton = elementExige("#boutonAutreDemi");
  bouton.classList.toggle("hidden", !demi);
  if (!demi) return;
  const nom = html`<span>${NOMS_DES_DEMI_JOURNEES[demi]}</span>`;
  bouton.innerHTML = html`${demi === "matin" ? svg("precedent") : ""}${nom}${demi === "apresMidi" ? svg("suivant") : ""}`;
  bouton.title = demi === "matin" ? "Voir le matin" : "Voir l'après-midi";
}

/** Cherche la plus grande taille de texte où tout tient. */
const ajusterLeTexte = () =>
  ajusterLaJournee(carteDeLaJournee(), {
    couche: estCouche(),
    depliee: affichage.cellules.has(affichage.ouverte || ""),
  });

/** L'heure qu'il est, à la rangée où l'on devrait en être : sous son heure, ou le long du bandeau. */
function poserLHeure() {
  const minute = minutesDeMaintenant();
  if (minute === affichage.minute) return;
  affichage.minute = minute;
  const { jour } = affichage,
    enClasse = jour?.seNote && jour.etat.type === "cours";
  /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("#rows .rangeeDeLaJournee")).forEach(rangee => {
    const commence = Number(rangee.dataset.commence),
      finit = Number(rangee.dataset.finit),
      ici = !!enClasse && minute >= commence && minute < finit,
      repere = $(".heureActuelle", rangee);
    rangee.classList.toggle("maintenant", ici);
    if (!repere) return;
    repere.textContent = ici && !estCouche() ? heureTexte(minute) : "";
    repere.style.setProperty("--avancement", `${Math.round(((minute - commence) / (finit - commence)) * 100)}%`);
  });
}

/** Met le widget à jour : l'heure avance ; il se redessine quand sa taille change. @param {boolean} [force] l'Accueil vient
 *  d'être disposé : la place du texte a pu changer */
function majDeLaJournee(force) {
  if (tailleDuWidget() !== affichage.taille) return redessinerLaJournee();
  poserLHeure();
  if (force) ajusterLeTexte();
}

/* ---------- ouvrir, choisir ---------- */

/** Où est le clavier dans la zone, pour l'y remettre une fois redessinée. @param {HTMLElement} zone @returns {string} */
function repereDuFocus(zone) {
  const actif = document.activeElement;
  if (!actif || !zone.contains(actif)) return "";
  const cle = /** @type {?HTMLElement} */ (actif.closest("[data-cellule]"))?.dataset.cellule;
  if (cle === undefined) return "";
  return `[data-cellule="${CSS.escape(cle)}"] ${actif.matches("input") ? "input" : ".ouvrirLaCellule"}`;
}

/** La fenêtre de l'activité ouverte au-dessus du bandeau (sa clé : data-cellule). */
const fenetreOuverte = () => /** @type {?ElementDePage} */ ($("#fenetreDActivite"));

/** Dit, sur le bouton d'une cellule du bandeau, si son activité est ouverte au-dessus. Le bouton se cherche à chaque fois :
 *  la Journée se redessine pendant que la fenêtre reste ouverte. @param {string} cle @param {boolean} ouverte */
function direSiElleEstOuverte(cle, ouverte) {
  $(`#rows [data-cellule="${CSS.escape(cle)}"] .ouvrirLaCellule`)?.setAttribute("aria-expanded", String(ouverte));
}

/** Rien n'est plus ouvert. */
function fermerLActivite() {
  affichage.ouverte = null;
  fenetreOuverte()?.hidePopover();
}

/** Déplie une activité sous sa rangée. @param {HTMLElement} zone @param {Cellule} cellule @param {JourMontre} jour */
function deplierDansLaListe(zone, cellule, jour) {
  const depliee = activiteDepliee(cellule, jour, {
    titree: false,
    fermer: () => {
      fermerLActivite();
      redessinerLaJournee();
    },
  });
  depliee.dataset.cellule = cellule.cle;
  $(".rangeeDeLaJournee.ouverte", zone)?.append(depliee);
}

/** Déplie une activité au-dessus du bandeau : il n'a pas la place de s'ouvrir. @param {HTMLElement} bouton
 *  @param {Cellule} cellule @param {JourMontre} jour */
function ouvrirAuDessusDuBandeau(bouton, cellule, jour) {
  const fenetre = el("div", {
    id: "fenetreDActivite",
    class: "menuFlottant",
    popover: "auto",
    role: "dialog",
    "aria-label": cellule.creneau.titre,
    "data-cellule": cellule.cle,
  });
  fenetre.append(activiteDepliee(cellule, jour, { titree: true, fermer: fermerLActivite }));
  fenetre.addEventListener("toggle", evenement => {
    if (/** @type {ToggleEvent} */ (evenement).newState !== "closed") return;
    fenetre.remove();
    direSiElleEstOuverte(cellule.cle, false);
  });
  // un document s'ouvre dans sa propre fenêtre : celle-ci lui laisse la place
  fenetre.addEventListener("click", evenement => {
    if (/** @type {HTMLElement} */ (evenement.target).closest(".nowDocs button, .nowRess button")) fermerLActivite();
  });
  document.body.append(fenetre);
  fenetre.showPopover();
  direSiElleEstOuverte(cellule.cle, true);
  placerPresDe(fenetre, bouton.getBoundingClientRect(), "gauche");
  fenetre.querySelector("button")?.focus({ preventScroll: true });
}

/** Montre l'autre demi-journée. */
function changerDeDemiJournee() {
  const { jour } = affichage;
  if (!jour) return;
  const demis = demiJournees(rangeesDuJour(jour.date));
  affichage.demi = autreDemiJournee(affichage.demi ?? demiDuMoment(jour, demis));
  affichage.ouverte = null;
  redessinerLaJournee();
}

/** Écoute les gestes de la zone : la case d'une activité, ce qui l'ouvre, l'autre demi-journée. @param {HTMLElement} zone */
function ecouterLaJournee(zone) {
  /** @param {Event} evenement */
  const celluleTouchee = evenement => {
    const morceau = /** @type {HTMLElement} */ (evenement.target).closest("[data-cellule]");
    return affichage.cellules.get(/** @type {?HTMLElement} */ (morceau)?.dataset.cellule || "");
  };
  // un clic sur l'activité ouverte au-dessus du bandeau la ferme : le navigateur l'a déjà fermée au moment du clic, on
  // regarde donc si elle était ouverte quand le doigt s'est posé ; c'est la fenêtre qui le dit, le bouton a pu être redessiné
  let etaitOuverte = false;
  zone.addEventListener("pointerdown", evenement => {
    const cle = fenetreOuverte()?.dataset.cellule;
    etaitOuverte = cle !== undefined && celluleTouchee(evenement)?.cle === cle;
  });
  zone.addEventListener("change", evenement => {
    const cellule = celluleTouchee(evenement),
      caseTouchee = /** @type {HTMLInputElement} */ (evenement.target);
    if (cellule && affichage.jour) noterLaCellule(cellule, affichage.jour, caseTouchee.checked ? "fait" : null);
  });
  zone.addEventListener("click", evenement => {
    const cible = /** @type {HTMLElement} */ (evenement.target),
      bouton = /** @type {?HTMLElement} */ (cible.closest(".ouvrirLaCellule")),
      cellule = celluleTouchee(evenement);
    if (cible.closest("[data-demi-journee]")) return changerDeDemiJournee();
    if (!bouton || !cellule || !affichage.jour) return;
    if (estCouche()) {
      if (!etaitOuverte) ouvrirAuDessusDuBandeau(bouton, cellule, affichage.jour);
      etaitOuverte = false;
      return;
    }
    affichage.ouverte = affichage.ouverte === cellule.cle ? null : cellule.cle;
    redessinerLaJournee();
  });
}

/** Branche le widget, une fois, au démarrage : ses gestes, le bouton de l'autre demi-journée, et le texte réglé de nouveau (une
 *  fois par image) quand la fenêtre ou le widget change de taille. */
function brancherLaJournee() {
  ecouterLaJournee(elementExige("#rows"));
  elementExige("#boutonAutreDemi").addEventListener("click", changerDeDemiJournee);
  let attendu = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(attendu);
    attendu = requestAnimationFrame(ajusterLeTexte);
  }).observe(carteDeLaJournee());
}

export { dessinerLaJournee, majDeLaJournee, brancherLaJournee };
