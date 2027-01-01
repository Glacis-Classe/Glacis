/* Résultats · appréciations : sous un champ, ce qui a été écrit sur les mêmes semaines avant un changement de découpage (P1, P2 et P3
   sous le semestre 1), à relire et à reprendre d'un geste.
   Couche : fonctions (resultats/). Emploie coeur/page.js et appreciations.js (écrire dans un champ) ; les textes viennent de
     decoupages.js.
   Données : aucune à lui ; reprendre un texte passe par le champ, comme une frappe : Ctrl+Z l'enlève.
   Accroches : l'écran des appréciations dessine ce morceau dans chaque champ, puis le branche.
   Pourquoi ainsi : les textes d'avant ne sont jamais recopiés tout seuls. Un semestre se rédige à neuf, avec eux sous les yeux. */
import { html } from "../coeur/page.js";
import { ecrireDansLeChamp } from "./appreciations.js";

/** @typedef {import("./decoupages.js").TexteDUneAutrePeriode} TexteDUneAutrePeriode */

/** Les textes des autres périodes, repliés sous le champ ; rien s'il n'y en a pas. @param {TexteDUneAutrePeriode[]} textes */
function autresPeriodesHtml(textes) {
  if (!textes.length) return "";
  const periodes = textes.map(({ periode }) => periode).join(", ");
  const lignes = textes.map(
    ({ periode, texte }) =>
      html`<p><b>${periode}</b> <span data-texte-autre-periode>${texte}</span> <button class="btn mini"
        data-reprendre="une" title="Ajouter ce texte dans le champ">Reprendre</button></p>`
  );
  const toutReprendre =
    textes.length > 1
      ? html`<button class="btn mini" data-reprendre="toutes" title="Ajouter ces textes dans le champ, l'un sous l'autre">Tout reprendre</button>`
      : "";
  return html`<details class="resultatsAutresPeriodes"><summary>Déjà écrit : ${periodes}</summary>${lignes}${toutReprendre}</details>`;
}

/** Branche les boutons « Reprendre » d'un champ : le texte s'ajoute sous ce qui y est déjà.
 *  @param {ElementDePage} zoneChamp @param {HTMLTextAreaElement} zoneTexte */
function brancherLesAutresPeriodes(zoneChamp, zoneTexte) {
  zoneChamp.querySelectorAll("[data-reprendre]").forEach(
    bouton =>
      (bouton.onclick = () => {
        const dOu = bouton.dataset.reprendre === "une" ? bouton.closest("p") : bouton.closest("details"),
          textes = [...(dOu?.querySelectorAll("[data-texte-autre-periode]") || [])].map(
            texte => texte.textContent || ""
          );
        ecrireDansLeChamp(zoneTexte, [zoneTexte.value.trimEnd(), ...textes].filter(Boolean).join("\n"));
      })
  );
}

export { autresPeriodesHtml, brancherLesAutresPeriodes };
