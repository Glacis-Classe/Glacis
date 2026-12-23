/* Messages en bandeau, en bas de l'écran : toast(message, type, durée).
   Couche : socle (coeur/). Rangé à part (avant : dans coeur/stockage.js, ce qui
   faisait tourner en rond le stockage, le journal des erreurs et l'application de bureau).
   Messages en bandeau : les messages d'information ne s'affichent plus. Seuls les avertissements (type « warn », bandeau
   orangé : erreur, fichier illisible, action impossible) restent, pour qu'un échec ne passe pas inaperçu. Les annonces utiles
   passent ailleurs (nouvelle version : conseil de l'assistant) ; les retraits s'annulent par Ctrl+Z ou par « Annuler ».
   Données : aucune.
   Accroches : annonce « message » (texte, type) à chaque message, montré ou non (les scénarios s'en servent pour
     savoir ce qui a été annoncé ; avant, ils remplaçaient toast, ce que les modules standard ne permettent plus). */
import { Crochets } from "./crochets.js";
import { el, elementExige, html } from "./page.js";

/** Un message en bandeau, en bas de l'écran. @param {string} texteHtml du HTML (échappé par l'appelant)
 *  @param {string} [type] le genre : « warn » pour un avertissement @param {number} [duree] en millisecondes */
function toast(texteHtml, type = "", duree = 4500) {
  Crochets.annoncer("message", texteHtml, type);
  if (type !== "warn") return;
  const message = el("div", { class: "toast " + type }, html`<span>${html.brut(texteHtml)}</span>`);
  const bouton = el("button", { onclick: () => message.remove() }, html`OK`);
  message.append(bouton);
  elementExige("#toasts").append(message); // la zone des messages est toujours dans la page
  setTimeout(() => message.remove(), duree);
}

export { toast };
