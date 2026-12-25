/* « Données fermées » : ce qu'un écran montre au remplaçant à la place de données réservées à l'enseignant.
   Couche : socle (coeur/). Emploie les dialogues, les pictogrammes et les préférences ; employé par le code de protection
     (Code.exiger : tous les écrans déjà protégés) et par les quelques écrans qui montrent une partie fermée.
   Données : lit la section « codeHash » des préférences (y a-t-il un code ?) ; n'écrit rien.
   Accroches : aucune ; le mode remplaçant dit comment en sortir (declarerSortie).
   Pourquoi ainsi : un écran fermé ne doit jamais paraître vide. Un remplaçant qui voit une page blanche croit que tout est
     perdu, et l'enseignant aussi. La même phrase partout dit que rien n'est perdu, et qui peut ouvrir. */
import { Dialogue } from "./dialogues.js";
import { svg } from "./icones.js";
import { $, html } from "./page.js";
import { Prefs } from "./preferences.js";

/** Ce que voit le remplaçant à la place d'une donnée fermée : html (dans un écran), dire (en fenêtre). */
const DonneesFermees = {
  /** Comment quitter le mode remplaçant (remplacant/mode-remplacant.js). @type {?() => unknown} */
  sortie: null,
  /** @param {() => unknown} sortie */
  declarerSortie(sortie) {
    this.sortie = sortie;
  },
  /** Le sceau, le titre et la phrase ; avec un code, le bouton qui le demande. @param {string} titre ce qui est fermé
   *  (« Résultats des élèves ») */
  html(titre) {
    const code = !!Prefs.lire().codeHash,
      suite = code ? "Elles s'ouvrent avec le code de l'enseignant." : "Elles sont masquées pendant le remplacement.",
      bouton = code ? html`<button class="btn" data-ouvrir-ferme>${svg("verrou")} J'ai le code</button>` : "";
    return html`<div class="donneesFermees"><span class="donneesFermeesSceau">${svg("verrou")}</span>
      <h3>Données ${code ? "fermées" : "masquées"}</h3><p><b>${titre}</b></p>
      <p>Ces données existent bien, rien n'est perdu. ${suite}</p>${bouton}</div>`;
  },
  /** Branche le bouton « J'ai le code » d'une zone où html() a été écrit. @param {ParentNode} zone */
  brancher(zone) {
    const bouton = $("[data-ouvrir-ferme]", zone);
    if (bouton) bouton.onclick = () => this.sortie?.();
  },
  /** La même chose dans une fenêtre, quand un geste demande un écran fermé. @param {string} titre */
  async dire(titre) {
    const reponse = await Dialogue.ouvrir(
      html`${this.html(titre)}<div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>Fermer</button></div>`,
      (dialogue, fermer) => {
        /** @type {HTMLElement} */ ($("[data-ok]", dialogue)).onclick = () => fermer(null);
        const bouton = $("[data-ouvrir-ferme]", dialogue);
        if (bouton) bouton.onclick = () => fermer("code");
      }
    );
    if (reponse === "code") this.sortie?.();
  },
};

export { DonneesFermees };
