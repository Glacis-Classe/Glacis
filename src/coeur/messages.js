/* Messages en bandeau, en bas de l'écran : toast(message, type, durée).
   Couche : socle (coeur/). Rangé à part (avant : dans coeur/stockage.js, ce qui
   faisait tourner en rond le stockage, le journal des erreurs et l'application de bureau).
   Messages en bandeau : les messages d'information ne s'affichent plus. Seuls les avertissements (type « warn », bandeau
   orangé : erreur, fichier illisible, action impossible) restent, pour qu'un échec ne passe pas inaperçu. Les annonces utiles
   passent ailleurs (nouvelle version : conseil de l'assistant) ; les retraits s'annulent par Ctrl+Z ou par « Annuler ».
   Données : aucune.
   Accroches : annonce « message » (texte, type) à chaque message, montré ou non (les scénarios s'en servent pour
     savoir ce qui a été annoncé ; avant, ils remplaçaient toast, ce que les modules standard ne permettent plus).
   Pourquoi ainsi : le bandeau protège lui-même le texte qu'on lui confie. Un prénom ou un nom de fichier venu d'ailleurs
     s'y affiche donc tel quel, même quand l'appelant n'y pense pas ; seul un morceau html`…` garde sa mise en forme. */
import { Crochets } from "./crochets.js";
import { el, elementExige, html } from "./page.js";

/** Un message en bandeau, en bas de l'écran. @param {string} texte un texte ordinaire, écrit tel quel (surtout pas
 *  d'esc() : les signes < et & s'afficheraient en code), ou un morceau html`…` pour une mise en forme
 *  @param {string} [type] le genre : « warn » pour un avertissement @param {number} [duree] en millisecondes */
function toast(texte, type = "", duree = 4500) {
  Crochets.annoncer("message", texte, type);
  if (type !== "warn") return;
  const message = el("div", { class: "toast " + type }, html`<span>${texte}</span>`);
  const bouton = el("button", { onclick: () => message.remove() }, html`OK`);
  message.append(bouton);
  elementExige("#toasts").append(message); // la zone des messages est toujours dans la page
  setTimeout(() => message.remove(), duree);
}

export { toast };
