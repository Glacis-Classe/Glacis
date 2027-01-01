/* Préparer : redessiner sans rien couper, ni la saisie, ni le geste de souris commencé, ni la lecture. Le panneau d'une
   activité (ou d'une pause) de la grille garde son curseur ; l'écran entier, son défilement et le bouton choisi.
   Couche : fonctions (preparer/). Fonctions libres, employées par edt-grille.js, edt-grille-panneau.js et preparer.js.
   Données : aucune ; l'attente d'un dessin ne vit que dans la mémoire de la page.
   Accroches : aucune ; écoute dans toute la page la fin d'un appui et la sortie d'un champ.
   Pourquoi ainsi : un champ s'enregistre quand on le quitte, juste avant que le suivant reçoive le curseur. Redessiner à
     cet instant détruit le champ visé : le curseur se perd et les lettres tapées partent en raccourcis clavier. Le dessin
     attend donc la fin du geste, puis rend le curseur au même champ du panneau neuf. L'écran entier se redessine aussi
     quand un autre poste change une donnée : l'enseignant n'a rien demandé, il ne doit pas perdre sa place. */
import { $ } from "../coeur/page.js";

/** @typedef {HTMLInputElement | HTMLTextAreaElement} ChampDeTexte */

/** Le dessin à faire dès que le geste en cours est fini. @type {(() => void) | null} */
let dessinEnAttente = null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let minuterie;
/** La souris (ou le doigt) est appuyée : un bouton redessiné maintenant ne recevrait jamais son clic. */
let appuiEnCours = false;

/** L'heure que l'on vient d'enregistrer par Entrée, en gardant le curseur : jusqu'à la touche suivante, rien ne s'y tape.
 *  @type {Element | null} */
let heureEnregistree = null;

/** Les deux champs d'heure où une heure refusée est encore affichée. @type {HTMLElement | null} */
let champsRefuses = null;

/** Les champs où rien n'est « en train d'être tapé » : ils s'enregistrent au clic, et gardent le curseur ensuite. */
const CHAMPS_SANS_SAISIE = ["button", "checkbox", "radio", "submit", "reset", "file"];

/** Un geste de souris (ou du doigt) est-il commencé ? Un appui, une activité que l'on glisse, une bande que l'on déplace.
 *  @returns {boolean} */
const gesteDeSourisEnCours = () => appuiEnCours || document.body.matches(".grilleGesteEnCours, .corpsEnGlissement");

/** Écrit-on dans un champ de cet écran, ou un geste de souris y est-il commencé ? Le redessiner couperait l'un ou l'autre.
 *  @param {Element} ecran @returns {boolean} */
function saisieOuGesteEnCours(ecran) {
  const actif = document.activeElement;
  if (gesteDeSourisEnCours()) return true;
  if (!actif || !ecran.contains(actif)) return false;
  return actif instanceof HTMLInputElement
    ? !CHAMPS_SANS_SAISIE.includes(actif.type)
    : actif.matches("textarea, select, [contenteditable]:not([contenteditable='false'])");
}

/** Un champ où l'on place un curseur dans du texte.
 *  @param {Element | null} element @returns {element is ChampDeTexte} */
const estChampDeTexte = element =>
  element instanceof HTMLTextAreaElement || (element instanceof HTMLInputElement && element.type === "text");

/** Faut-il laisser le panneau tel quel ? Oui si l'on a commencé à écrire dans le champ actif (la saisie n'est pas encore
 *  enregistrée), tant qu'une heure refusée est affichée, et toujours dans une heure, sauf juste après Entrée : le navigateur ne dit pas si le curseur est sur les
 *  heures ou les minutes.
 *  @param {HTMLElement} panneau @returns {boolean} */
function saisieEnCours(panneau) {
  const actif = document.activeElement;
  if (champsRefuses && panneau.contains(champsRefuses)) return true;
  if (!panneau.contains(actif)) return false;
  if (estChampDeTexte(actif)) return actif.value !== actif.defaultValue;
  return actif instanceof HTMLInputElement && actif.type === "time" && actif !== heureEnregistree;
}

/** Entrée vient d'enregistrer cette heure : le panneau peut se redessiner, le curseur reste dans le champ.
 *  @param {HTMLInputElement} champ */
function noterLHeureEnregistree(champ) {
  heureEnregistree = champ;
}

/** Ce qui désigne le même champ ou le même bouton dans le panneau redessiné : son identifiant, sinon son premier attribut
 *  « data- » (data-matiere="fr", data-joindre…). @param {Element} element @returns {string | null} */
function selecteurStable(element) {
  if (element.id) return `#${CSS.escape(element.id)}`;
  const attribut = [...element.attributes].find(({ name: nom }) => nom.startsWith("data-"));
  return attribut ? `[${attribut.name}="${CSS.escape(attribut.value)}"]` : null;
}

/** Redessine, puis remet le curseur (et le texte choisi) où il était : le panneau neuf remplace tous ses champs.
 *  @param {HTMLElement} panneau @param {() => void} dessiner */
function dessinerEnGardantLeCurseur(panneau, dessiner) {
  const actif = document.activeElement,
    selecteur = actif && panneau.contains(actif) ? selecteurStable(actif) : null,
    debut = estChampDeTexte(actif) ? actif.selectionStart : null,
    fin = estChampDeTexte(actif) ? actif.selectionEnd : null,
    defilement = panneau.scrollTop;
  dessiner();
  panneau.scrollTop = defilement;
  const champ = selecteur && $(selecteur, panneau);
  if (!champ || champ === actif) return;
  champ.focus({ preventScroll: true });
  if (!estChampDeTexte(champ)) return;
  champ.setSelectionRange(debut, fin);
}

/** De quoi retrouver un élément dans l'écran redessiné : son identifiant, sinon ses classes et son rang parmi ceux qui les
 *  portent. @param {Element} element @param {Element} ecran @returns {() => Element | undefined} */
function retrouverApresDessin(element, ecran) {
  const selecteur = element.id
      ? `#${CSS.escape(element.id)}`
      : [element.localName, ...element.classList].map(mot => CSS.escape(mot)).join("."),
    rang = [...ecran.querySelectorAll(selecteur)].findIndex(semblable => semblable === element);
  return () => ecran.querySelectorAll(selecteur)[rang];
}

/** Ce qui a défilé dans l'écran, et autour de lui, à remettre en place après le dessin. @param {Element} ecran
 *  @returns {() => void} */
function noterLesDefilements(ecran) {
  const defiles = [...ecran.querySelectorAll("*")].filter(element => element.scrollTop || element.scrollLeft),
    places = defiles.map(element => ({
      trouver: retrouverApresDessin(element, ecran),
      haut: element.scrollTop,
      gauche: element.scrollLeft,
    }));
  // l'écran lui-même et ce qui le contient restent en place, mais l'écran vidé un instant peut les ramener en haut
  for (let element = /** @type {Element | null} */ (ecran); element; element = element.parentElement) {
    const contenant = element;
    places.push({ trouver: () => contenant, haut: element.scrollTop, gauche: element.scrollLeft });
  }
  return () => {
    for (const { trouver, haut, gauche } of places) {
      const element = trouver();
      if (element) [element.scrollTop, element.scrollLeft] = [haut, gauche];
    }
  };
}

/** Redessine tout un écran que l'enseignant n'a pas demandé à changer : le défilement reste où il était, et le bouton
 *  choisi au clavier le reste. @param {Element} ecran @param {() => unknown} dessiner peut rendre une promesse
 *  @returns {Promise<void>} */
async function redessinerSurPlace(ecran, dessiner) {
  const actif = document.activeElement,
    selecteur = actif && ecran.contains(actif) ? selecteurStable(actif) : null,
    remettreLesDefilements = noterLesDefilements(ecran);
  await dessiner();
  remettreLesDefilements();
  const semblables = selecteur ? ecran.querySelectorAll(/** @type {"button"} */ (selecteur)) : [];
  // le curseur a pu être posé ailleurs pendant un dessin qui lit le dossier : il y reste
  if (semblables.length === 1 && document.activeElement === document.body) semblables[0].focus({ preventScroll: true });
}

/** Fait le dessin en attente, sauf si un appui ou une saisie est en cours : leur fin rappellera cette fonction. */
function dessinerSiLibre() {
  const panneau = $("#panneauEdit"),
    dessiner = dessinEnAttente;
  if (!dessiner || (panneau && (appuiEnCours || saisieEnCours(panneau)))) return;
  dessinEnAttente = null;
  if (panneau) dessinerEnGardantLeCurseur(panneau, dessiner);
}

/** Regarde après l'événement en cours : le champ suivant a alors reçu le curseur, et le bouton son clic. */
function reprendreLeDessin() {
  if (!dessinEnAttente) return;
  clearTimeout(minuterie);
  minuterie = setTimeout(dessinerSiLibre, 0);
}

/** Une heure refusée est encore affichée : le panneau attend l'autre heure pour se redessiner, sinon elle disparaîtrait.
 *  @param {HTMLElement | null} boite les deux champs, ou rien quand c'est réglé */
function noterLHeureRefusee(boite) {
  champsRefuses = boite;
  reprendreLeDessin();
}

/** Redessine le panneau déjà ouvert dès que le geste en cours est fini ; de plusieurs demandes, seule la dernière compte.
 *  @param {() => void} dessiner */
function redessinerApresLeGeste(dessiner) {
  dessinEnAttente = dessiner;
  reprendreLeDessin();
}

document.addEventListener("pointerdown", () => (appuiEnCours = true), true);
/* relâchée hors de la fenêtre, la souris n'envoie pas sa fin d'appui : son mouvement suivant, sans bouton, la donne */
document.addEventListener(
  "pointermove",
  ({ buttons }) => {
    if (!appuiEnCours || buttons) return;
    appuiEnCours = false;
    reprendreLeDessin();
  },
  true
);
/* en capture : la touche Entrée qui enregistre l'heure (edt-grille-panneau-heures.js) la note ensuite */
document.addEventListener(
  "keydown",
  ({ target: champ }) => champ === heureEnregistree && (heureEnregistree = null),
  true
);
/* « keydown » et « input » finissent aussi l'appui : une liste déroulante garde pour elle le relâchement de la souris */
for (const evenement of ["pointerup", "pointercancel", "keydown", "input"])
  document.addEventListener(
    evenement,
    () => {
      appuiEnCours = false;
      reprendreLeDessin();
    },
    true
  );
/* un texte enregistré devient le texte de départ du champ : « a-t-on commencé à écrire ? » repart de là (saisieEnCours) */
document.addEventListener(
  "change",
  ({ target: champ }) => {
    if (champ instanceof HTMLElement && champ.closest("#panneauEdit") && estChampDeTexte(champ))
      champ.defaultValue = champ.value;
  },
  true
);
/* sans capture : les heures (edt-grille-panneau-heures.js) s'enregistrent d'abord, le panneau se redessine ensuite */
document.addEventListener("focusout", reprendreLeDessin);

export {
  gesteDeSourisEnCours,
  saisieOuGesteEnCours,
  noterLHeureEnregistree,
  redessinerSurPlace,
  noterLHeureRefusee,
  redessinerApresLeGeste,
};
