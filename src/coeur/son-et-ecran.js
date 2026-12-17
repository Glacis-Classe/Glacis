/* Son et écran : les petits sons de Glacis (son, SON_FIN, SON_ALERTE, contexte audio unique), l'écran gardé allumé
   pendant la classe (garderEcranAllume) et le plein écran (pleinEcran).
   Couche : socle (coeur/). Emploie appli-bureau.js et application.js ; employé par le minuteur, les rituels, les raccourcis, la recherche et le démarrage.
   Données : aucune.
   Accroches : écoute « fullscreenchange » (le bouton du dock s'allume en plein écran). */
import { AppliBureau } from "./appli-bureau.js";
import { demarre } from "./application.js";

/** @type {?AudioContext} */
let audioCtx = null;
/** Le contexte audio de la page, créé au premier son : un seul pour toute la page (le navigateur en limite le nombre).
 *  Les autres modules l'obtiennent par cette fonction au lieu d'écrire audioCtx. */
function contexteAudio() {
  audioCtx = audioCtx || new (window.AudioContext || /** @type {typeof AudioContext} */ (window.webkitAudioContext))();
  return audioCtx;
}
/** Joue des notes. @param {Array<[number, number, number, number?]>} notes fréquence, début, durée (secondes), volume */
function son(notes) {
  try {
    const audio = contexteAudio(),
      depart = audio.currentTime;
    notes.forEach(([frequence, debut, duree, vol = 0.25]) => {
      const oscillateur = audio.createOscillator(),
        gain = audio.createGain();
      oscillateur.type = "sine";
      oscillateur.frequency.value = frequence;
      gain.gain.setValueAtTime(0, depart + debut);
      gain.gain.linearRampToValueAtTime(vol, depart + debut + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, depart + debut + duree);
      oscillateur.connect(gain).connect(audio.destination);
      oscillateur.start(depart + debut);
      oscillateur.stop(depart + debut + duree + 0.05);
    });
  } catch {
    // son impossible (pas de carte son, navigateur qui le refuse avant un geste) : la classe continue sans bip
  }
}
/** Les notes de fin du minuteur. @type {Array<[number, number, number, number?]>} */
const SON_FIN = [
  [523, 0, 0.6],
  [659, 0.25, 0.6],
  [784, 0.5, 1.1],
  [523, 1.4, 0.6],
  [659, 1.65, 0.6],
  [784, 1.9, 1.2],
];
/** La note d'alerte (une seule). @type {Array<[number, number, number, number?]>} */
const SON_ALERTE = [[880, 0, 0.35, 0.15]];

/* ---------- Écran toujours allumé ---------- */
/* le verrou rendu par le navigateur : gardé (jamais relu) pour que la page en tienne la référence tant qu'elle est visible */
let _verrouEcran = null;
/** Garde l'écran allumé pendant la classe (Wake Lock), et le redemande quand la page revient au premier plan. */
async function garderEcranAllume() {
  try {
    if ("wakeLock" in navigator && document.visibilityState === "visible")
      _verrouEcran = await navigator.wakeLock.request("screen");
  } catch {
    // écran allumé refusé (batterie faible, onglet caché) : le redemander au retour au premier plan suffit
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && demarre) garderEcranAllume();
});

/* ---------- Plein écran ---------- */
/** Passe Glacis en plein écran ou l'en sort (la fenêtre de l'application de bureau, sinon la page) : bouton « Plein
 *  écran » du dock, touche F, recherche de l'assistant. Rangé ici (avant, dans accompagnement/reglages.js) pour
 *  que les raccourcis clavier et le démarrage ne passent plus par les Réglages. */
function pleinEcran() {
  if (AppliBureau.actif) return AppliBureau.pleinEcran();
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
/* le bouton du dock s'allume tant que la page est en plein écran (aussi quand on en sort par Échap) */
document.addEventListener("fullscreenchange", () =>
  /** @type {HTMLElement} */ (document.querySelector('.boutonLateral[data-act="ecran"]')).classList.toggle(
    "on",
    !!document.fullscreenElement
  )
);

export { contexteAudio, son, SON_FIN, SON_ALERTE, garderEcranAllume, pleinEcran };
