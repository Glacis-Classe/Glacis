/* =====================================================================
   FENÊTRES DE DIALOGUE INTÉGRÉES (remplacent les fenêtres du navigateur)
   =====================================================================
   Couche : socle (coeur/). Emploie temps.js et icones.js ; employé par tout module qui demande une confirmation ou un texte.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : la fenêtre est un élément de la page, avec le rôle « dialog », et non <dialog> ouvert par showModal().
     showModal() rend tout le reste inerte et passe au-dessus de tout : la bulle des visites guidées, l'assistant ouvert à
     côté et les boutons de la fenêtre Windows ne répondraient plus. Le clavier est donc tenu ici : le curseur entre dans la
     fenêtre, Tab n'en sort pas (borneDuClavier), et il revient à la commande d'où elle vient (commandeDOrigine).
     Un écran protégé par le code emploie DialogueProtege (dialogue-protege.js). */
import { svg } from "./icones.js";
import { $, el, elementExige, esc, html } from "./page.js";

/** « saisir » : le champ d'une seule ligne. @param {string} valeur @param {string} placeholder */
function champSurUneLigne(valeur, placeholder) {
  return `<input type="text" id="champTexteDialogue" value="${esc(valeur)}" placeholder="${esc(placeholder)}">`;
}
/** Le pavé du code : une case vide, un chiffre, ou la touche qui efface le dernier chiffre. @param {string|number} touche */
function toucheDuPaveHtml(touche) {
  if (touche === "") return "<span></span>";
  if (touche !== "eff") return `<button class="btn" data-touche="${touche}">${touche}</button>`;
  return `<button class="btn" data-touche="eff" title="Effacer le dernier chiffre" aria-label="Effacer le dernier chiffre">${svg("gomme")}</button>`;
}
/** Ce qui reçoit le clavier dans une fenêtre. */
const COMMANDES = "button, a[href], input, select, textarea, summary, iframe, [tabindex]:not([tabindex='-1'])";
/** Une borne invisible, avant ou après la fenêtre : la touche Tab qui l'atteint repart de l'autre bout. Une borne, plutôt que
 *  l'écoute de la touche, suit l'ordre du navigateur : boutons radio, page affichée dans la fenêtre…
 *  @param {HTMLElement} dialogue @param {"debut" | "fin"} repart le bout de la fenêtre où le curseur repart */
function borneDuClavier(dialogue, repart) {
  const borne = el("span", { class: "borneDeDialogue", tabindex: "0" });
  borne.addEventListener("focus", () => {
    const commandes = [.../** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll(COMMANDES))];
    if (repart === "fin") commandes.reverse();
    // une commande éteinte ou cachée refuse le curseur : on passe à la suivante
    const prise = commandes.some(commande => {
      commande.focus();
      return document.activeElement === commande;
    });
    if (!prise) dialogue.focus();
  });
  return borne;
}
/** Donne à la fenêtre le rôle et le nom que dit un lecteur d'écran : son titre, sinon sa première phrase.
 *  @param {HTMLElement} dialogue */
function nommerLaFenetre(dialogue) {
  const titre = dialogue.querySelector("h2, h3") ?? dialogue.querySelector("p");
  if (!titre) return;
  titre.id ||= "titreDeDialogue";
  dialogue.setAttribute("aria-labelledby", titre.id);
}
/** La commande à qui rendre le curseur quand la fenêtre se fermera : le champ où l'on écrivait, ou le bouton pressé au
 *  clavier. Un bouton cliqué à la souris ne le reprend pas : la barre d'espace, qui fait avancer un rituel ou le minuteur,
 *  presserait ce bouton et rouvrirait la fenêtre devant la classe. @returns {?HTMLElement} */
function commandeDOrigine() {
  const actif = /** @type {?HTMLElement} */ (document.activeElement);
  return actif?.matches(":focus-visible") ? actif : null;
}
/** À l'ouverture et à la fermeture d'une fenêtre : la touche Entrée qui en est la cause, gardée enfoncée, ne compte plus
 *  jusqu'à ce qu'on la relâche. Sinon elle confirmerait une question qu'on n'a pas lue, ou presserait encore le bouton qui
 *  reprend le curseur. Dans un texte sur plusieurs lignes, elle continue d'aller à la ligne. */
function ignorerEntreeMaintenue() {
  const ignorer = (/** @type {KeyboardEvent} */ evenement) => {
    if (evenement.key !== "Enter" || !evenement.repeat || evenement.target instanceof HTMLTextAreaElement) return;
    evenement.preventDefault();
    evenement.stopImmediatePropagation();
  };
  document.addEventListener("keydown", ignorer, true);
  document.addEventListener("keyup", () => document.removeEventListener("keydown", ignorer, true), {
    capture: true,
    once: true,
  });
}
/** La fermeture d'une fenêtre de dialogue, avec la réponse donnée (null, ou rien : aucune).
 *  @template [Reponse=any] @typedef {(valeur?: ?Reponse) => void} FermetureDeDialogue */
/** Ce que les fenêtres de dialogue offrent aux autres modules. fermer : la fermeture de la fenêtre ouverte, null sans
 *  fenêtre ; ouvrir : le HTML de la fenêtre et ce qui l'anime, rend la réponse choisie (saisir : le texte, ou null si la fenêtre est fermée sans OK).
 *  @typedef {{fermer: ?FermetureDeDialogue,
 *    ouvrir: <Reponse = any>(contenuHtml: string,
 *      monter: (dialogue: HTMLElement, fermer: FermetureDeDialogue<Reponse>) => void) => Promise<Reponse>,
 *    saisir: (options: {titre: string, aide?: string, valeur?: string, multi?: boolean, ok?: string,
 *      placeholder?: string, dejaTape?: boolean}) => Promise<?string>,
 *    confirmer: (texteHtml: string, options?: {ok?: string, danger?: boolean}) => Promise<boolean>,
 *    code: (titre: string, aide?: string) => Promise<?string>}} MembresDuDialogue */

/** Les fenêtres de dialogue de Glacis (à la place de alert, confirm, prompt) : confirmer, demander, choisir…
 *  @type {MembresDuDialogue & ThisType<MembresDuDialogue>} */
const Dialogue = {
  fermer: null,
  /** Ouvre une fenêtre de dialogue et rend la réponse choisie. */
  ouvrir(contenuHtml, monter) {
    return new Promise(resoudre => {
      this.fermer?.(null); // une seule fenêtre à la fois : celle qu'on remplace se ferme sans réponse
      const origine = commandeDOrigine();
      ignorerEntreeMaintenue();
      const fond = el("div", { class: "fondDeDialogue" });
      const dialogue = el(
        "div",
        { class: "fenetreDialogue", "data-tour": "dialogue", role: "dialog", "aria-modal": "true", tabindex: "-1" },
        html.brut(contenuHtml)
      );
      nommerLaFenetre(dialogue);
      fond.append(borneDuClavier(dialogue, "fin"), dialogue, borneDuClavier(dialogue, "debut"));
      document.body.append(fond); // data-tour : repère @dialogue des tutoriels
      const fermer = (/** @type {*} la réponse, dont « monter » connaît la forme */ valeur) => {
        const actif = document.activeElement,
          curseurPerdu = fond.isConnected && (fond.contains(actif) || actif === document.body);
        fond.remove();
        ignorerEntreeMaintenue();
        document.removeEventListener("keydown", clavier, true);
        if (this.fermer === fermer) this.fermer = null;
        if (curseurPerdu && origine?.isConnected) origine.focus({ preventScroll: true });
        resoudre(valeur);
      };
      /** Ferme avec Échap ; Tab repart de la fenêtre quand l'élément qui avait le curseur vient de disparaître. */
      const clavier = (/** @type {KeyboardEvent} */ evenement) => {
        if (evenement.key === "Tab" && document.activeElement === document.body) dialogue.focus();
        if (evenement.key !== "Escape") return;
        evenement.stopPropagation();
        evenement.preventDefault();
        fermer(null);
      };
      this.fermer = fermer;
      document.addEventListener("keydown", clavier, true);
      fond.addEventListener("pointerdown", evenement => {
        if (evenement.target === fond) fermer(null);
      });
      dialogue.focus(); // tout de suite : une touche tapée avant le curseur de « monter » irait à l'écran de derrière
      monter(dialogue, fermer);
    });
  },
  /** Demande un texte à l'utilisateur. dejaTape : la valeur proposée vient d'être tapée, rien ne l'a enregistrée ; le verrou la
   *  rend, même si elle ne change plus (ecrans-proteges.js). */
  saisir({
    titre,
    aide = "",
    valeur = "",
    multi = false,
    ok: texteOk = "Enregistrer",
    placeholder = "",
    dejaTape = false,
  }) {
    return this.ouvrir(
      `<h3>${esc(titre)}</h3>${aide ? `<p class="small">${aide}</p>` : ""}
      ${multi ? `<textarea id="champTexteDialogue" rows="5" placeholder="${esc(placeholder)}">${esc(valeur)}</textarea>` : champSurUneLigne(valeur, placeholder)}
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${esc(texteOk)}</button></div>`,
      (dialogue, fermer) => {
        const champ = /** @type {HTMLInputElement} */ ($("#champTexteDialogue", dialogue));
        champ.toggleAttribute("data-deja-tape", dejaTape);
        setTimeout(() => {
          champ.focus();
          champ.setSelectionRange?.(champ.value.length, champ.value.length);
        }, 30);
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () => fermer(champ.value);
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
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(false);
        elementExige("[data-ok]", dialogue).onclick = () => fermer(true);
        setTimeout(() => elementExige("[data-ok]", dialogue).focus(), 30);
      }
    ).then(valeur => !!valeur);
  },
  /* pavé numérique pour le code */
  code(titre, aide = "") {
    return this.ouvrir(
      `<h3>${esc(titre)}</h3>${aide ? `<p class="small">${aide}</p>` : ""}
      <div class="codeSecretPoints">${"<i></i>".repeat(4)}</div>
      <div class="codeSecretPave">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "eff"].map(toucheDuPaveHtml).join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
      (dialogue, fermer) => {
        let saisie = "";
        const maj_ = () =>
          dialogue
            .querySelectorAll(".codeSecretPoints i")
            .forEach((point, i) => point.classList.toggle("on", i < saisie.length));
        /** Ajoute ou efface un chiffre du code. */
        const touche = (/** @type {string} */ k) => {
          if (k === "eff") saisie = saisie.slice(0, -1);
          else if (/^\d$/.test(k) && saisie.length < 4) saisie += k;
          maj_();
          if (saisie.length === 4) setTimeout(() => fermer(saisie), 120);
        };
        dialogue
          .querySelectorAll("[data-touche]")
          .forEach(bouton => (bouton.onclick = () => touche(String(bouton.dataset.touche))));
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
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
