/* =====================================================================
   FENÊTRES MINIMALES ET RÉDUCTIBLES
   · Les outils (minuteur, horloge, chronomètre…) et les documents s'ouvrent
     dans une fenêtre sans bande de titre : une petite poignée au centre du
     haut pour la déplacer, et deux pastilles discrètes en haut à droite :
     jaune « réduire » et rouge « fermer » (plus d'« agrandir » vert).
   · Réduire : la fenêtre se range en pastille en bas de l'écran ; elle reste
     là quand on change d'onglet (Journée, Tableaux…). Un clic la rouvre
     telle qu'elle était (un minuteur continue de tourner).
   · Documents : un PDF, un Word (.docx), une image ou des consignes, ouverts
     depuis la Journée ou depuis le dossier de la barre du haut, s'affichent
     dans une de ces fenêtres (plusieurs à la fois si l'on veut).
   =====================================================================
   Couche : socle (coeur/). Emploie les panneaux et les animations ; employé par les outils, les documents et les tutoriels.
   Données : aucune.
   Accroches : écoute « panneau:demande », « panneau:ouvert », « panneau:fermeture ». */
import { Mouv } from "./animations.js";
import { Crochets } from "./crochets.js";
import { svg } from "./icones.js";
import { $, el, html } from "./page.js";
import { panneauOuvert } from "./panneaux-identifiants.js";
import { Panneaux } from "./panneaux.js";

/** Le nom d'une fenêtre : le texte de son titre sans celui de son icône. Plusieurs icônes d'outils écrivent des
   chiffres ou des signes dans leur dessin (« 0 1 2 » du tableau des nombres, « kg », « € ») : lus avec le titre, ils
   se collaient devant le nom (« 012101112202122Tableau des nombres »). @param {?HTMLElement} titre */
function nomDuTitre(titre) {
  if (!titre) return "";
  const copie = /** @type {HTMLElement} */ (titre.cloneNode(true));
  copie.querySelectorAll("svg").forEach(icone => icone.remove());
  return /** @type {string} */ (copie.textContent).trim();
}

/** Ce que les fenêtres réductibles offrent aux autres modules (décrit un par un plus bas).
 *  @typedef {{declarerMini: (id: string) => void, ids: Set<string>, estMini: (id: string) => boolean,
 *    panneau: (id: string) => ?HTMLElement, preparer: (panneau: ?HTMLElement, id: string) => void,
 *    barre: () => HTMLElement, pastille: (id: string) => ?HTMLElement, reduire: (id: string) => void,
 *    restaurer: (id: string) => void}} MembresDesFenetres */

/** Les fenêtres réductibles : réduire, restaurer, la rangée des fenêtres réduites, declarerMini.
 *  @type {MembresDesFenetres & ThisType<MembresDesFenetres>} */
const Fenetres = {
  /** Un outil s'ouvre en fenêtre minimale (avant, il écrivait dans Fenetres.ids). @param {string} id */
  declarerMini(id) {
    this.ids.add(id);
  },
  ids: new Set([
    "minuteur",
    "chrono",
    "calendrier",
    "horloge",
    "thermometre",
    "conversion",
    "droite",
    "fractions",
    "monnaie",
    "balance",
    "multiplication",
    "numeration",
  ]),
  /** Vrai si la fenêtre se réduit. @param {string} id */
  estMini(id) {
    return this.ids.has(id) || /^o-/.test(id) || /^doc-/.test(id);
  },
  /** Le panneau d'une fenêtre. @param {string} id */
  panneau(id) {
    return panneauOuvert(id);
  },
  /** Ajoute le bouton « Réduire » à un panneau. @param {?HTMLElement} panneau @param {string} id */
  preparer(panneau, id) {
    if (!panneau || panneau.classList.contains("mini")) return;
    panneau.classList.add("mini");
    if (this.ids.has(id) || /^o-/.test(id)) panneau.classList.add("outil"); // fenêtre d'outil (charte des outils, composants.css)
    const h = /** @type {ElementDePage} */ ($(".panneauEntete", panneau)),
      titre = $(".titreDuPanneau", h),
      nom = nomDuTitre(titre);
    panneau.setAttribute("aria-label", nom);
    panneau.dataset.nom = nom;
    if (titre) titre.title = `${nom} · tirer pour déplacer · double-clic : taille et place d'origine`;
    h.querySelector('button[title^="Agrandir"]')?.remove();
    const boutonFermer = h.querySelector('button[title="Fermer"]');
    const boutonReduire = el(
      "button",
      {
        type: "button",
        class: "boutonReduirePanneau",
        title: "Réduire en bas de l'écran",
        "aria-label": "Réduire",
        onclick: () => this.reduire(id),
      },
      svg("fenetreReduire")
    );
    boutonFermer ? boutonFermer.before(boutonReduire) : h.append(boutonReduire);
  },
  /** La barre des fenêtres réduites, en bas à droite (à côté de la barre de droite). */
  barre() {
    let barre = $("#fenetresReduites");
    if (!barre) {
      barre = el("div", { id: "fenetresReduites", role: "toolbar", "aria-label": "Fenêtres réduites" });
      document.body.append(barre);
    }
    return barre;
  },
  /** La pastille d'une fenêtre réduite. @param {string} id */
  pastille(id) {
    return $(`#fenetresReduites [data-fen="${CSS.escape(id)}"]`);
  },
  /** Réduit un panneau en pastille dans la barre. @param {string} id */
  reduire(id) {
    const panneau = this.panneau(id);
    if (!panneau || panneau.classList.contains("reduit")) return;
    // la pastille reprend l'icône et le nom de la fenêtre : un clic la rouvre, la croix la ferme
    const iconeHtml = $(".panneauEntete .titreDuPanneau svg", panneau)?.outerHTML || svg("fichier");
    const pastille = el(
      "button",
      { class: "pastilleFenetre", title: `Rouvrir : ${panneau.dataset.nom || ""}` },
      html`<span class="pastilleIcone">${html.brut(iconeHtml)}</span><span class="pastilleTitre">${panneau.dataset.nom || "Fenêtre"}</span>\
<i class="pastilleFermer" title="Fermer">${svg("fermer")}</i>`
    );
    pastille.dataset.fen = id;
    pastille.onclick = evenement => {
      if (/** @type {HTMLElement} */ (evenement.target).closest(".pastilleFermer")) return Panneaux.fermer(id);
      this.restaurer(id);
    };
    this.barre().append(pastille);
    // la fenêtre rétrécit vers sa pastille ; en mouvement réduit, elle disparaît d'un coup
    const rectPanneau = panneau.getBoundingClientRect(),
      rectPastille = pastille.getBoundingClientRect();
    if (typeof Mouv !== "undefined" && !Mouv.reduit() && rectPanneau.width) {
      const echelle = Math.max(0.08, rectPastille.width / rectPanneau.width);
      panneau.style.transformOrigin = "0 0";
      panneau.animate(
        [
          { transform: "none", opacity: 1 },
          {
            transform: `translate(${rectPastille.left - rectPanneau.left}px, ${rectPastille.top - rectPanneau.top}px) scale(${echelle})`,
            opacity: 0,
          },
        ],
        { duration: 320, easing: "cubic-bezier(.4,0,.2,1)" }
      ).onfinish = () => panneau.classList.add("reduit");
      pastille.animate(
        [
          { opacity: 0, scale: ".6" },
          { opacity: 1, scale: "1" },
        ],
        { duration: 320, delay: 120, easing: "cubic-bezier(.22,1.2,.36,1)", fill: "backwards" }
      );
    } else panneau.classList.add("reduit");
    panneau.classList.add("enReduction");
    // le bouton qui ouvre cette fenêtre s'éteint
    document.querySelector(`[data-act="${id}"]`)?.classList.remove("on");
  },
  /** Rouvre un panneau réduit. @param {string} id */
  restaurer(id) {
    const panneau = this.panneau(id),
      pastille = this.pastille(id);
    if (!panneau) return pastille?.remove();
    const rectPastille = pastille?.getBoundingClientRect();
    pastille?.remove();
    panneau.getAnimations().forEach(animation => animation.cancel());
    panneau.classList.remove("reduit", "enReduction");
    Panneaux.devant(panneau);
    const rectPanneau = panneau.getBoundingClientRect();
    if (rectPastille && typeof Mouv !== "undefined" && !Mouv.reduit() && rectPanneau.width) {
      panneau.style.transformOrigin = "0 0";
      panneau.animate(
        [
          {
            transform: `translate(${rectPastille.left - rectPanneau.left}px, ${rectPastille.top - rectPanneau.top}px) scale(${Math.max(0.08, rectPastille.width / rectPanneau.width)})`,
            opacity: 0,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 340, easing: "cubic-bezier(.22,1.1,.36,1)" }
      );
    }
    panneau.dispatchEvent(new Event("taille"));
    document.querySelector(`[data-act="${id}"]`)?.classList.add("on");
  },
};
/* raccords avec les panneaux : ouvrir (ou basculer) une fenêtre réduite la rouvre ; la fermer retire sa pastille */
Crochets.sur("panneau:demande", id => {
  const panneau = panneauOuvert(id);
  if (panneau?.classList.contains("reduit") || panneau?.classList.contains("enReduction")) {
    Fenetres.restaurer(id);
    return true;
  }
});
Crochets.sur("panneau:ouvert", (panneau, id) => {
  if (Fenetres.estMini(id)) Fenetres.preparer(panneau, id);
});
Crochets.sur("panneau:fermeture", id => {
  Fenetres.pastille(id)?.remove();
});

export { Fenetres };
