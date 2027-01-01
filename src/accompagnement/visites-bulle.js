/* Les visites guidées, la bulle : son texte (pictogrammes), son HTML, ses boutons, l'essai possible, la découpe du
   voile et le pointeur. Partie de l'objet Tour (declarerPartie).
   Couche : haut (accompagnement/). Emploie visites-guidees.js (Tour.declarerPartie), la démonstration et le socle.
   Données : aucune qui lui soit propre : lit l'état du Tour (this).
   Accroches : aucune.
   Pourquoi ainsi : sorti de visites-guidees.js pour tenir sous 400 lignes de code ; le moteur appelle ces membres par this (aucun import en retour). */

import { Demonstration } from "./demonstration.js";
import { boutonsDeNavigationHtml, Tour } from "./visites-guidees.js";
import { Mouv } from "../coeur/animations.js";
import { Crochets } from "../coeur/crochets.js";
import { DEMO } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { $, esc, html } from "../coeur/page.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";

/** @typedef {import("./visites-guidees.js").EtapeMontree} EtapeMontree */
/** @typedef {import("./visites-guidees.js").GesteAEssayer<unknown>} Essai */
/** @typedef {import("./visites-guidees.js").CibleTrouvee} CibleTrouvee */
/** Le voile, la bulle et le pointeur d'une visite. @typedef {{fond: HTMLElement, bulle: HTMLElement, main: HTMLElement}} ElementsDeVisite */
/** Comparer des libellés : le texte en minuscules, sans accents ni signes. @typedef {(x: ?string | undefined) => string} Normaliser */
/** Les membres que cette partie ajoute au Tour : le texte et le HTML de la bulle, ses boutons, l'essai, le pointeur.
 *  @typedef {{textePictoHtml: (texte: string) => string,
 *    textePictoSurHtml: (texte: string, boutons: HTMLElement[], norm: Normaliser) => string,
 *    bulleHtml: (e: EtapeMontree, essai: ?Essai | undefined, rectangle: DOMRect | null | undefined, trouvee: CibleTrouvee,
 *      rang: number, total: number) => MorceauHtml,
 *    indisponibleHtml: (e: EtapeMontree, rectangle: DOMRect | null | undefined) => string,
 *    essaiPossible: (e: EtapeMontree) => unknown, lectureHtml: (e: EtapeMontree, essai: ?Essai | undefined) => string,
 *    boutonDemonstrationHtml: (e: EtapeMontree) => string,
 *    brancherBulle: (bulle: HTMLElement, main: HTMLElement, essai: ?Essai | undefined) => void,
 *    guetterEssai: (essai: Essai, rectangle: DOMRect, marge: number, elements: ElementsDeVisite, jeton: number) => void,
 *    placeAuRepos: (element: Element | null | undefined) => string | null,
 *    placerBulle: (bulle: HTMLElement, rectangle: DOMRect | null | undefined, marge: number) => void,
 *    pointer: (main: HTMLElement, rectangle: DOMRect | null | undefined, e: EtapeMontree) => void}} MembresDeLaBulle */

Tour.declarerPartie(
  /** @satisfies {MembresDeLaBulle & ThisType<import("./visites-guidees.js").MembresDuTour>} */ ({
    /* afficher, 3 bis : un libellé cité « … » qui n'est plus écrit à l'écran (bouton devenu icône, nom au survol) est
     suivi, dans la bulle, du pictogramme de ce bouton : le texte reste juste quand une commande change de forme
     (harmonisation, 29 novembre 2026 ; vérifié par le scénario assistant_tutoriels) */
    textePictoHtml(/** @type {string} */ texte) {
      /** Met un texte en minuscules sans accents ni signes, pour comparer des libellés. */
      const norm = (/** @type {?string | undefined} */ x) =>
        (x || "")
          .normalize("NFC")
          .replace(/[\u2019\u2018]/g, "'")
          .replace(/[^\p{L}\p{N}' ]+/gu, " ")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();
      const boutons = /** @type {HTMLElement[]} */ ([
        ...document.querySelectorAll("button, [role=button], a.btn, label"),
      ]).filter(
        bouton =>
          bouton.getClientRects().length &&
          !bouton.closest("#tourBulle") &&
          (bouton.querySelector("svg") || /^\S{1,2}$/u.test((bouton.innerText ?? bouton.textContent ?? "").trim()))
      );
      try {
        return this.textePictoSurHtml(texte, boutons, norm);
      } catch (e) {
        JournalErreurs.rattrapee(e, "tutoriel : pictogrammes de la bulle");
        return esc(texte);
      }
    },
    /** Ajoute à chaque libellé cité « … » le dessin du bouton correspondant. */
    textePictoSurHtml(texte, boutons, norm) {
      return esc(texte).replace(/«\s*([^»]+?)\s*»/g, (tout, cite) => {
        const n = norm(cite.replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&"));
        if (!n) return tout;
        const nom = (/** @type {HTMLElement} */ bouton) =>
          norm(bouton.getAttribute("aria-label") || bouton.title || "");
        const trouve =
          boutons.find(bouton => nom(bouton) === n && !norm(bouton.innerText ?? bouton.textContent).includes(n)) ||
          boutons.find(
            bouton => nom(bouton).startsWith(n) && !norm(bouton.innerText ?? bouton.textContent).includes(n)
          ) ||
          boutons.find(
            bouton => ` ${nom(bouton)} `.includes(` ${n} `) && !norm(bouton.innerText ?? bouton.textContent).includes(n)
          );
        /* le dessin du bouton, ou son signe écrit s'il n'a qu'un signe (✓, ½, ✕ du bilan de la journée) */
        const dessin =
          trouve?.querySelector("svg")?.outerHTML ||
          (trouve && /^\S{1,2}$/u.test((trouve.innerText ?? trouve.textContent ?? "").trim())
            ? esc((trouve.innerText ?? trouve.textContent ?? "").trim())
            : "");
        return dessin ? `${tout}<span class="tourPicto" aria-hidden="true">${dessin}</span>` : tout;
      });
    },
    /* afficher, 3 : le texte de la bulle (titre, texte, essai possible, boutons) */
    bulleHtml(e, essai, rectangle, trouvee, rang, total) {
      return html`<div class="visiteTitreVisite" data-etape-visite="${rang}">${e.visite} · ${rang} / ${total}</div><h3>${e.titre}</h3>\
<p>${html.brut(this.textePictoHtml(/** @type {string} */ (essai ? /** @type {string} */ (e.texte).replace(/\s+(?:Le|Ce) tutoriel ne [^.]*\.\s*$/, "") : e.texte)))}</p>
      ${this.indisponibleHtml(e, rectangle)}
      ${this.detaille && rectangle && trouvee.rang > 0 ? html`<p class="tourRepli">L’élément précis n’est pas affiché pour le moment : la zone qui le contient est mise en évidence.</p>` : ""}
      ${essai ? html`<p class="tourEssai" id="tourEssai"><b>À vous :</b> ${essai.consigne} <span class="tourFait" hidden>C’est fait.</span></p>` : ""}
      ${this.lectureHtml(e, essai)}
      <div class="visiteBoutons"><button class="btn" data-bouton-visite="quitter">Quitter</button>${this.boutonDemonstrationHtml(e)}<span style="flex:1">\
</span>${boutonsDeNavigationHtml(essai, rang, total)}</div>`;
    },
    /* afficher, 3 : le repère absent de l'écran (visite détaillée) */
    indisponibleHtml(e, rectangle) {
      if (!this.detaille || rectangle) return "";
      return html`<p class="tourIndisponible">${e.absente || "Ce repère apparaît lorsque cette fonction est disponible. Le tutoriel continue sans modifier votre contenu."}</p>`;
    },
    /* afficher, 3 : l'étape a un geste à essayer pour de vrai dans la classe de démonstration (hors remplacement) */
    essaiPossible(e) {
      return e.essai && this.guide && !Remplacant.restreint();
    },
    /* afficher, 3 : ce que fait la visite détaillée (rien d'enregistré, clics réels ou non) */
    lectureHtml(e, essai) {
      if (!this.detaille) return "";
      if (DEMO)
        return html`<p class="tourLecture">Classe de démonstration : ${essai ? "vos clics sont réels, rien n’est enregistré." : "rien n’est enregistré."}</p>`;
      return html`<p class="tourLecture">Démonstration visuelle : aucun clic n’est effectué à votre place.\
${this.essaiPossible(e) ? " Ce geste peut s’essayer pour de vrai dans la classe de démonstration." : ""}</p>`;
    },
    /* afficher, 3 : « Essayer en démonstration », hors de la classe de démonstration */
    boutonDemonstrationHtml(e) {
      if (!(this.detaille && !DEMO && this.essaiPossible(e))) return "";
      return html`<button class="btn" data-bouton-visite="demonstration">Essayer en démonstration</button>`;
    },
    /* afficher, 4 : les boutons de la bulle (quitter, précédent, suivant, essayer en démonstration, fais-le pour moi) */
    brancherBulle(bulle, main, essai) {
      /** @type {NodeListOf<HTMLButtonElement>} */ (bulle.querySelectorAll("[data-bouton-visite]")).forEach(
        bouton =>
          (bouton.onclick = () =>
            /** @type {Record<string, () => unknown>} */ ({
              quitter: () => this.fin(),
              precedent: () => this.aller(-1),
              suivant: () => this.aller(1),
              /** Quitte la visite et ouvre la classe de démonstration sur ce tutoriel. */
              demonstration: () => {
                const id = this.guide;
                this.fin(false);
                Demonstration.ouvrir(/** @type {string} */ (id));
              },
              /** Fait le geste de l'étape à la place de l'utilisateur. */
              faire: async () => {
                bouton.disabled = true;
                main.classList.add("visiteClicEnCours");
                try {
                  await /** @type {Essai} */ (essai).faire();
                } catch (err) {
                  Crochets.signaler("tutoriel:essai", err);
                }
              },
            })[/** @type {string} */ (bouton.dataset.boutonVisite)]())
      );
    },
    /* afficher, 5 : la zone à essayer reçoit les clics (le voile est percé à cet endroit) ; l'étape guette la réussite du geste */
    guetterEssai(essai, rectangle, marge, { fond, bulle, main }, jeton) {
      fond.style.clipPath =
        `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 ` +
        `0, ${rectangle.left - marge}px ${rectangle.top - marge}px, ${rectangle.right + marge}px ${rectangle.top - marge}px, ` +
        `${rectangle.right + marge}px ${rectangle.bottom + marge}px, ${rectangle.left - marge}px ${rectangle.bottom + marge}px, ` +
        `${rectangle.left - marge}px ${rectangle.top - marge}px)`;
      const depart = essai.debut ? essai.debut() : null;
      bulle.dataset.essai = "attente";
      this._essai = setInterval(() => {
        if (!this.actif || jeton !== this.jeton) return clearInterval(this._essai);
        let reussi = false;
        try {
          reussi = !!essai.fait(depart);
        } catch {
          // l'essai échoue : l'étape n'est pas réussie
        }
        if (!reussi) return;
        clearInterval(this._essai);
        bulle.dataset.essai = "fait";
        main.classList.remove("visiteClicEnCours");
        $(".tourFait", bulle)?.removeAttribute("hidden");
        $('[data-bouton-visite="faire"]', bulle)?.remove();
        $('[data-bouton-visite="suivant"]', bulle)?.focus({ preventScroll: true });
      }, 200);
    },
    /* afficher, 1 : la place de la cible, en texte pour la comparer ; rien si elle n'est pas dessinée, ou si le dock qui la
       porte est en train de sortir (sur un ordinateur chargé, son mouvement démarre en retard : il parait immobile) */
    placeAuRepos(element) {
      if (!element || element.closest("#dockDesOutils")?.getAnimations().length) return null;
      const { left, top, width, height } = element.getBoundingClientRect();
      return width >= 2 && height >= 2 ? [left, top, width, height].map(Math.round).join() : null;
    },
    /* afficher, 6 : la bulle sous la cible, sinon au-dessus, sinon à gauche */
    placerBulle(bulle, rectangle, marge) {
      const largeur = Math.min(520, innerWidth - 40);
      bulle.style.width = largeur + "px";
      bulle.style.visibility = "hidden";
      bulle.style.display = "block";
      const hauteur = bulle.offsetHeight;
      let x, y;
      if (!rectangle) {
        x = (innerWidth - largeur) / 2;
        y = (innerHeight - hauteur) / 2;
      } else if (rectangle.bottom + marge + 18 + hauteur < innerHeight) {
        x = rectangle.left + rectangle.width / 2 - largeur / 2;
        y = rectangle.bottom + marge + 18;
      } else if (rectangle.top - marge - 18 - hauteur > 0) {
        x = rectangle.left + rectangle.width / 2 - largeur / 2;
        y = rectangle.top - marge - 18 - hauteur;
      } else {
        x = rectangle.left - largeur - 30;
        y = rectangle.top + rectangle.height / 2 - hauteur / 2;
        if (x < 10) x = rectangle.right + 30;
      }
      bulle.style.left = Math.max(12, Math.min(x, innerWidth - largeur - 12)) + "px";
      bulle.style.top = Math.max(12, Math.min(y, innerHeight - hauteur - 12)) + "px";
      bulle.style.visibility = "visible";
    },
    /* afficher, 7 : le pointeur se déplace vers la cible puis « clique » (et refait le geste de l'étape) */
    pointer(main, rectangle, e) {
      main.classList.remove("visiteClicEnCours");
      if (rectangle) {
        main.style.display = "block";
        const versX = rectangle.left + Math.min(rectangle.width / 2, 120),
          versY = rectangle.top + Math.min(rectangle.height / 2, 60);
        main.style.left = versX + "px";
        main.style.top = versY + "px";
        clearTimeout(this._minuterieDuClic);
        if (e.clic)
          this._minuterieDuClic = setTimeout(() => {
            main.classList.add("visiteClicEnCours");
          }, 900);
      } else main.style.display = "none";
      if (this.detaille && rectangle && e.geste && (typeof Mouv === "undefined" || !Mouv.reduit())) {
        main.animate(
          [
            { translate: "0 0" },
            { translate: `${Math.min(e.geste[0], innerWidth - rectangle.left - 60)}px ${e.geste[1]}px` },
            { translate: "0 0" },
          ],
          { duration: 1900, iterations: 2, easing: "ease-in-out" }
        );
      }
    },
  })
);
