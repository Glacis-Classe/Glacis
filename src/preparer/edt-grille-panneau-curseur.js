/* Grille horaire de Préparer : redessiner le panneau d'une activité (ou d'une pause) sans faire perdre le curseur.
   Couche : fonctions (preparer/). Fonctions libres, employées par edt-grille.js et edt-grille-panneau.js.
   Données : aucune ; l'attente d'un dessin ne vit que dans la mémoire de la page.
   Accroches : aucune ; écoute dans toute la page la fin d'un appui et la sortie d'un champ.
   Pourquoi ainsi : un champ s'enregistre quand on le quitte, juste avant que le suivant reçoive le curseur. Redessiner à
     cet instant détruit le champ visé : le curseur se perd et les lettres tapées partent en raccourcis clavier. Le dessin
     attend donc la fin du geste, puis rend le curseur au même champ du panneau neuf. */
import { $ } from "../coeur/page.js";

/** @typedef {HTMLInputElement | HTMLTextAreaElement} ChampDeTexte */

/** Le dessin à faire dès que le geste en cours est fini. @type {(() => void) | null} */
let dessinEnAttente = null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let minuterie;
/** La souris (ou le doigt) est appuyée : un bouton redessiné maintenant ne recevrait jamais son clic. */
let appuiEnCours = false;

/** Un champ où l'on place un curseur dans du texte.
 *  @param {Element | null} element @returns {element is ChampDeTexte} */
const estChampDeTexte = element =>
  element instanceof HTMLTextAreaElement || (element instanceof HTMLInputElement && element.type === "text");

/** Faut-il laisser le panneau tel quel ? Oui si l'on a commencé à écrire dans le champ actif (la saisie n'est pas encore
 *  enregistrée), et toujours dans une heure : le navigateur ne dit pas si le curseur est sur les heures ou les minutes.
 *  @param {HTMLElement} panneau @returns {boolean} */
function saisieEnCours(panneau) {
  const actif = document.activeElement;
  if (!panneau.contains(actif)) return false;
  if (estChampDeTexte(actif)) return actif.value !== actif.defaultValue;
  return actif instanceof HTMLInputElement && actif.type === "time";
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
  /* le titre d'une nouvelle activité s'ouvre vide, puis se redessine avec son nom provisoire : la frappe doit le remplacer */
  if (estChampDeTexte(actif) && !actif.value) champ.select();
  else champ.setSelectionRange(debut, fin);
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

/** Redessine le panneau déjà ouvert dès que le geste en cours est fini ; de plusieurs demandes, seule la dernière compte.
 *  @param {() => void} dessiner */
function redessinerApresLeGeste(dessiner) {
  dessinEnAttente = dessiner;
  reprendreLeDessin();
}

document.addEventListener("pointerdown", () => (appuiEnCours = true), true);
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
/* sans capture : les heures (saisieHeures) s'enregistrent d'abord, le panneau se redessine ensuite */
document.addEventListener("focusout", reprendreLeDessin);

export { redessinerApresLeGeste };
