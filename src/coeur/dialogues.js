/* =====================================================================
   FENÊTRES DE DIALOGUE INTÉGRÉES (remplacent les fenêtres du navigateur)
   =====================================================================
   Couche : socle (coeur/). Emploie temps.js et icones.js ; employé par tout module qui demande une confirmation ou un texte.
   Données : aucune.
   Accroches : aucune. */
import { $, el, esc } from "./page.js";
import { svg } from "./icones.js";

/* « saisir » : le champ d'une seule ligne */
function champSurUneLigne(valeur, placeholder) {
  return `<input type="text" id="champTexteDialogue" value="${esc(valeur)}" placeholder="${esc(placeholder)}">`;
}
/* le pavé du code : une case vide, un chiffre, ou la touche qui efface le dernier chiffre */
function toucheDuPaveHtml(touche) {
  if (touche === "") return "<span></span>";
  if (touche !== "eff") return `<button class="btn" data-k="${touche}">${touche}</button>`;
  return `<button class="btn" data-k="eff" title="Effacer le dernier chiffre" aria-label="Effacer le dernier chiffre">${svg("gomme")}</button>`;
}
/** Les fenêtres de dialogue de Glacis (à la place de alert, confirm, prompt) : confirmer, demander, choisir… */
const Dialogue = {
  /** La fermeture de la fenêtre ouverte (avec la réponse donnée) ; null sans fenêtre. @type {?(valeur: *) => void} */
  fermer: null,
  /** Ouvre une fenêtre de dialogue et rend la réponse choisie. */
  ouvrir(html, monter) {
    return new Promise(resoudre => {
      document.querySelector(".dlgFond")?.remove();
      const fond = el("div", { class: "dlgFond" });
      const dialogue = el("div", { class: "fenetreDialogue", "data-tour": "dialogue" }, html);
      fond.append(dialogue);
      document.body.append(fond); // data-tour : repère @dialogue des tutoriels
      const fermer = valeur => {
        fond.remove();
        document.removeEventListener("keydown", clavier, true);
        if (this.fermer === fermer) this.fermer = null;
        resoudre(valeur);
      };
      /** Ferme avec Échap et garde le clavier dans la fenêtre. */
      const clavier = evenement => {
        if (evenement.key === "Escape") {
          evenement.stopPropagation();
          evenement.preventDefault();
          fermer(null);
        }
      };
      this.fermer = fermer;
      document.addEventListener("keydown", clavier, true);
      fond.addEventListener("pointerdown", evenement => {
        if (evenement.target === fond) fermer(null);
      });
      monter(dialogue, fermer);
    });
  },
  /** Demande un texte à l'utilisateur. */
  saisir({ titre, aide = "", valeur = "", multi = false, ok: texteOk = "Enregistrer", placeholder = "" }) {
    return this.ouvrir(
      `<h3>${esc(titre)}</h3>${aide ? `<p class="small">${aide}</p>` : ""}
      ${multi ? `<textarea id="champTexteDialogue" rows="5" placeholder="${esc(placeholder)}">${esc(valeur)}</textarea>` : champSurUneLigne(valeur, placeholder)}
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${esc(texteOk)}</button></div>`,
      (dialogue, fermer) => {
        const champ = $("#champTexteDialogue", dialogue);
        setTimeout(() => {
          champ.focus();
          champ.setSelectionRange?.(champ.value.length, champ.value.length);
        }, 30);
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () => fermer(champ.value);
        champ.addEventListener("keydown", (/** @type {KeyboardEvent} */ evenement) => {
          if (evenement.key === "Enter" && (!multi || evenement.ctrlKey)) {
            evenement.preventDefault();
            fermer(champ.value);
          }
        });
      }
    );
  },
  /** Demande une confirmation (oui ou non). */
  confirmer(texteHtml, { ok: texteOk = "Confirmer", danger = false } = {}) {
    return this.ouvrir(
      `<p style="font-size:1.15rem;margin:.2rem 0 1rem">${texteHtml}</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale${danger ? " danger" : ""}" data-ok>${esc(texteOk)}</button></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = () => fermer(false);
        $("[data-ok]", dialogue).onclick = () => fermer(true);
        setTimeout(() => $("[data-ok]", dialogue).focus(), 30);
      }
    ).then(valeur => !!valeur);
  },
  /* pavé numérique pour le code */
  code(titre, aide = "") {
    return this.ouvrir(
      `<h3>${esc(titre)}</h3>${aide ? `<p class="small">${aide}</p>` : ""}
      <div class="pinPts">${"<i></i>".repeat(4)}</div>
      <div class="pinPad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "eff"].map(toucheDuPaveHtml).join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
      (dialogue, fermer) => {
        let saisie = "";
        const maj_ = () =>
          dialogue.querySelectorAll(".pinPts i").forEach((point, i) => point.classList.toggle("on", i < saisie.length));
        /** Ajoute ou efface un chiffre du code. */
        const touche = k => {
          if (k === "eff") saisie = saisie.slice(0, -1);
          else if (/^\d$/.test(k) && saisie.length < 4) saisie += k;
          maj_();
          if (saisie.length === 4) setTimeout(() => fermer(saisie), 120);
        };
        dialogue
          .querySelectorAll("[data-k]")
          .forEach(bouton => (bouton.onclick = () => touche(String(bouton.dataset.k))));
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        dialogue.tabIndex = -1;
        setTimeout(() => dialogue.focus(), 30);
        dialogue.addEventListener("keydown", evenement => {
          if (/^\d$/.test(evenement.key)) touche(evenement.key);
          else if (evenement.key === "Backspace") touche("eff");
          evenement.stopPropagation();
        });
      }
    );
  },
};

export { Dialogue };
