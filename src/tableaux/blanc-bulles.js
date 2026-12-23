/* Tableau blanc, bulles d'écriture : petites fenêtres lignées posées sur le tableau blanc (10 novembre 2026). Un clic sur
   « Bulle d'écriture » en ouvre une, sans fenêtre de réglage, et la met en saisie ; la barre du haut la déplace, A− et A+
   changent la taille de l'écriture, la croix la ferme (↶ la remet), le coin bas droit règle sa largeur et son nombre de
   lignes ; on écrit en cursive ligne par ligne, comme sur le tableau avec lignages.
   Couche : fonctions (tableaux/).
   Données : lit et écrit les bulles parmi les éléments posés (prefs.tableau.blanc.elements, par Tableau.regler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de actions.js, sans rien changer : la saisie d'une ligne
     (editerBulleLigne, 91 lignes) et la bulle (rendreBulle, 82 lignes) sont coupées en fin de saisie, touches, coin de
     taille. Membres ajoutés à Tableau par declarerPartie. */
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./tableaux.js").ElementPose} ElementPose */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** Les mesures d'une bulle : taille de l'écriture (F), interligne (I), écart entre deux lignes principales (R), départ de
 *  l'écriture, base de la ligne n et hauteur d'une bulle de n lignes.
 *  @typedef {{F: number, I: number, R: number, departX: number, base: (n: number) => number,
 *    haut: (n: number) => number}} GeometrieDeBulle */
/** La ligne en cours de saisie : son numéro, son texte, la place du curseur.
 *  @typedef {{n: number, texte: string, caret: number|null}} LigneDeBulleEnSaisie */
/** La saisie d'une ligne : le corps de la bulle, son champ, le texte d'avant et les mesures.
 *  @typedef {{corps: HTMLElement, champ: HTMLInputElement, avant: string, geometrie: GeometrieDeBulle}} SaisieDeBulle */
/** Termine la saisie : garder le texte ou non, puis ouvrir la ligne « suite » si elle est donnée.
 *  @typedef {(garder: boolean, suite?: number|null) => void} FinDeSaisie */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{reglureBulles: (etat?: ReglagesDuTableau) => string,
 *    ajouterBulle: () => void,
 *    geoBulle: (e: ElementPose) => GeometrieDeBulle,
 *    svgBulleHtml: (e: ElementPose, edition?: LigneDeBulleEnSaisie|null) => MorceauHtml,
 *    ligneBulle: (e: ElementPose, y: number) => number,
 *    editerBulleLigne: (element: HTMLElement, e: ElementPose, n: number) => void,
 *    finBulleLigne: (element: HTMLElement, e: ElementPose, n: number, saisie: SaisieDeBulle, garder: boolean,
 *      suite?: number|null) => void,
 *    brancherBulleLigne: (champ: HTMLInputElement, e: ElementPose, n: number, geometrie: GeometrieDeBulle,
 *      rendre: () => void, fin: FinDeSaisie) => void,
 *    rendreBulle: (element: HTMLElement, e: ElementPose, fond: HTMLElement) => void,
 *    brancherCoinBulle: (element: HTMLElement, e: ElementPose, fond: HTMLElement, corps: HTMLElement,
 *      geometrie: GeometrieDeBulle, n: number) => void,
 *    optionsBlanc: (conteneur: HTMLElement, reglages: ReglagesDuTableau) => void}} MembresDesBulles */

/** réglure des bulles d'écriture du Tableau blanc (options du haut), comme sur le tableau avec lignages */
/** @type {Object<string, string>} */
const REGLURES_BULLE = {
  seyes: "Seyès",
  simple: "Lignes simples",
  carreaux: "Petits carreaux",
  uni: "Uni (sans lignes)",
};
/** La classe de chaque réglure de bulle (« seyes » : le fond par défaut). @type {Object<string, string>} */
const CLASSES_DE_REGLURE = {
  seyes: "lignageSeyes",
  simple: "lignageSimple",
  carreaux: "lignageCarreaux",
  uni: "lignageSansLignes",
};
/** Les bulles d'écriture du tableau blanc (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesBulles & ThisType<TableauEntier>} */ ({
    /* ---------- bulles d'écriture : petites fenêtres lignées posées sur le tableau blanc (10 novembre 2026) ----------
     Un clic sur « Bulle d'écriture » en ouvre une, sans fenêtre de réglage, et la met en saisie ; chaque clic en ajoute une
     autre, en cascade. Bordure fine : la barre du haut la déplace (et la sélectionne, comme les autres objets), A− et A+
     changent la taille de l'écriture, la croix discrète la ferme (↶ la remet) ; le coin bas droit règle
     sa largeur et son nombre de lignes. Comme sur le tableau avec lignages : un clic sur une ligne pour y écrire en cursive,
     Entrée ou ↓ pour la ligne suivante (une ligne s'ajoute après la dernière), ↑ pour la précédente, Échap pour annuler ;
     réglure (Seyès, lignes simples, petits carreaux, uni) et niveau d'écriture (majuscules bâtons au CP) dans les options
     du haut du tableau blanc. Élément : {kind:"bulle", txt (lignes séparées par \n), lignes, largeur (rem), taille (rem), x, y}. */
    reglureBulles(etat = Tableau.prefs()) {
      const reglure = /** @type {string} */ (etat.blanc?.reglure);
      return REGLURES_BULLE[reglure] ? reglure : "seyes";
    },
    /** Pose une nouvelle bulle sur le tableau blanc. */
    ajouterBulle() {
      /* places des bulles successives : deux colonnes, deux rangées, puis au milieu, puis on recommence un peu décalé */
      const PLACES = [
          [0.04, 0.05],
          [0.52, 0.05],
          [0.04, 0.47],
          [0.52, 0.47],
          [0.28, 0.26],
        ],
        n = (this.prefs().blanc?.elements || []).filter(element => element.kind === "bulle").length,
        [x, y] = PLACES[n % 5],
        k = (Math.floor(n / 5) % 3) * 0.025;
      const id = "b" + Date.now().toString(36);
      this.blancSel.clear();
      this.outilBlanc = null;
      this.regBlanc(objets =>
        objets.push({
          id,
          kind: "bulle",
          police: "cursive",
          texte: "",
          lignes: 3,
          largeur: 34,
          taille: 2.6,
          x: +(x + k).toFixed(3),
          y: +(y + k).toFixed(3),
        })
      );
      /* la première ligne s'ouvre tout de suite (une frappe rapide ne part pas dans les raccourcis de l'appli), sinon à l'image suivante */
      const ouvrir = () => {
        const element = $(`#surfaceDuTableau .tableauBlancElement.bulle[data-element="${id}"]`),
          e = this.elementBlanc(id);
        if (element && e) this.editerBulleLigne(element, e, 0);
        return !!element;
      };
      if (!ouvrir()) requestAnimationFrame(ouvrir);
    },
    /* géométrie d'une bulle : F (taille de l'écriture), I (interligne), R (écart entre deux lignes principales : 4 interlignes) */
    geoBulle(/** @type {ElementPose} */ e) {
      const tailleLettre = (e.taille || 3) * parseFloat(getComputedStyle(document.documentElement).fontSize),
        unite = 0.48 * tailleLettre,
        hauteurLigne = 4 * unite;
      return {
        F: tailleLettre,
        I: unite,
        R: hauteurLigne,
        departX: hauteurLigne + 0.7 * unite,
        base: (/** @type {number} */ n) => (n + 1) * hauteurLigne,
        haut: (/** @type {number} */ n) => n * hauteurLigne + 2 * unite,
      };
    },
    /* le texte écrit sur les lignes (la réglure est le fond CSS du corps de la bulle) ; ed : ligne en cours de saisie */
    svgBulleHtml(/** @type {ElementPose} */ e, /** @type {LigneDeBulleEnSaisie|null} */ edition = null) {
      const geometrie = this.geoBulle(e),
        n = Math.max(1, e.lignes || 1),
        lignes = (e.texte || "").split("\n");
      if (edition) lignes[edition.n] = edition.texte;
      let dessinHtml = "";
      for (let k = 0; k < n; k++)
        if (lignes[k])
          dessinHtml += Ecriture.svg(lignes[k], geometrie.departX, geometrie.base(k), geometrie.F, geometrie.I, {});
      if (edition?.caret != null) {
        const x =
            geometrie.departX +
            Ecriture.disposer(edition.texte, geometrie.F, geometrie.I).caret(
              Math.min(edition.caret, edition.texte.length)
            ),
          y = geometrie.base(edition.n);
        dessinHtml += `<path class="curseurDeBulle" d="M${x} ${y - 3.2 * geometrie.I}v${3.9 * geometrie.I}" stroke="${COULEURS_TABLEAUX.curseurDEcriture}" stroke-width="2"/>`;
      }
      return html`<svg width="100%" height="${geometrie.haut(n)}" style="display:block;overflow:hidden">${html.brut(dessinHtml)}</svg>`;
    },
    /* la ligne la plus proche d'un clic dans le corps de la bulle */
    ligneBulle(/** @type {ElementPose} */ e, /** @type {number} */ y) {
      const geometrie = this.geoBulle(e);
      return Math.max(
        0,
        Math.min(Math.max(1, e.lignes || 1) - 1, Math.floor((y + 0.2 * geometrie.R) / geometrie.R) - 1)
      );
    },
    /** Passe une ligne de la bulle en édition (champ de saisie sur le dessin). */
    editerBulleLigne(/** @type {HTMLElement} */ element, /** @type {ElementPose} */ e, /** @type {number} */ n) {
      const corps = /** @type {HTMLElement | null} */ (element.querySelector(".tableauBulleCorps"));
      if (!corps || corps.querySelector("input")) return;
      const geometrie = this.geoBulle(e),
        avant = (e.texte || "").split("\n")[n] || "";
      const champ = el("input", {
        type: "text",
        class: "champEditionTableau tableauBulleSaisie",
        value: avant,
        "aria-label": "Écrire sur la ligne " + (n + 1),
        spellcheck: "false",
        autocomplete: "off",
      });
      Object.assign(champ.style, {
        left: geometrie.departX + "px",
        width: Math.max(40, corps.clientWidth - geometrie.departX - geometrie.I) + "px",
        top: geometrie.base(n) - 0.8 * geometrie.F + "px",
        height: geometrie.F + "px",
        font: `${geometrie.F}px Marelle`,
      });
      corps.append(champ);
      element.classList.add("saisie");
      const suivi = { fini: false };
      // redessine les lignes d'écriture avec le texte en cours de frappe
      const rendre = () => {
        if (!suivi.fini)
          /** @type {Element} */ (corps.querySelector("svg")).outerHTML =
            html`${this.svgBulleHtml(e, { n, texte: champ.value, caret: champ.selectionStart })}`;
      };
      const surSel = () => {
        if (document.activeElement === champ) rendre();
      };
      /** Termine l'édition de la ligne : enregistre si garder, puis passe à la suivante si demandé. */
      const fin = (/** @type {boolean} */ garder, /** @type {number|null|undefined} */ suite) => {
        if (suivi.fini) return;
        suivi.fini = true;
        document.removeEventListener("selectionchange", surSel);
        this.finBulleLigne(element, e, n, { corps, champ, avant, geometrie: geometrie }, garder, suite);
      };
      document.addEventListener("selectionchange", surSel);
      this.brancherBulleLigne(champ, e, n, geometrie, rendre, fin);
      champ.focus();
      champ.setSelectionRange(champ.value.length, champ.value.length);
      rendre();
    },
    /* fin de la saisie d'une ligne : le texte est gardé (ou rendu, avec Échap), une ligne s'ajoute après la dernière ;
     suite : la ligne à ouvrir ensuite */
    finBulleLigne(
      /** @type {HTMLElement} */ element,
      /** @type {ElementPose} */ e,
      /** @type {number} */ n,
      { corps, champ, avant, geometrie: geometrie },
      /** @type {boolean} */ garder,
      /** @type {number|null|undefined} */ suite
    ) {
      element.classList.remove("saisie");
      const texte = garder ? champ.value.replace(/[\t\n]/g, " ") : avant;
      champ.remove();
      const lignes = (e.texte || "").split("\n");
      while (lignes.length <= n) lignes.push("");
      lignes[n] = texte;
      e.texte = lignes.join("\n").replace(/\n+$/, "");
      const plus = suite != null && suite >= (e.lignes || 1);
      if (plus) e.lignes = suite + 1;
      if ((garder && texte !== avant) || plus)
        this.regler(etat => {
          const bulle = etat[this.cleEls(etat)]?.elements?.find(bulle => bulle.id === e.id);
          if (bulle) {
            bulle.texte = e.texte;
            bulle.lignes = e.lignes;
          }
        });
      if (plus) {
        const corps = /** @type {HTMLElement} */ (element.querySelector(".tableauBulleCorps"));
        corps.style.height = geometrie.haut(/** @type {number} */ (e.lignes)) + "px";
      }
      /** @type {Element} */ (corps.querySelector("svg")).outerHTML = html`${this.svgBulleHtml(e)}`;
      /* la ligne suivante s'ouvre tout de suite : une frappe rapide ne part pas dans les raccourcis de l'appli */
      if (suite != null) this.editerBulleLigne(element, e, suite);
    },
    /* la ligne en saisie : chaque frappe redessine la cursive ; Entrée ou ↓ : ligne suivante, ↑ : précédente, Échap : annuler */
    brancherBulleLigne(
      /** @type {HTMLInputElement} */ champ,
      /** @type {ElementPose} */ e,
      /** @type {number} */ n,
      /** @type {GeometrieDeBulle} */ geometrie,
      /** @type {() => void} */ rendre,
      /** @type {FinDeSaisie} */ fin
    ) {
      champ.oninput = rendre;
      champ.onkeyup = rendre;
      champ.onpointerdown = evenement => evenement.stopPropagation();
      /* un clic dans la ligne place le curseur d'après le tracé (le champ de saisie, invisible, ne connaît pas les majuscules bâtons) */
      champ.onclick = evenement => {
        evenement.stopPropagation();
        const disposition = Ecriture.disposer(champ.value, geometrie.F, geometrie.I),
          x = evenement.clientX - champ.getBoundingClientRect().left;
        let best = 0;
        for (let k = 0; k <= champ.value.length; k++)
          if (Math.abs(disposition.caret(k) - x) < Math.abs(disposition.caret(best) - x)) best = k;
        champ.setSelectionRange(best, best);
        rendre();
      };
      champ.onkeydown = evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Escape") {
          evenement.preventDefault();
          fin(false);
        } else if (evenement.key === "Enter" || evenement.key === "ArrowDown") {
          evenement.preventDefault();
          fin(true, n + 1 < (e.lignes || 1) || n + 1 < 12 ? n + 1 : null);
        } else if (evenement.key === "ArrowUp" && n > 0) {
          evenement.preventDefault();
          fin(true, n - 1);
        }
      };
      champ.onblur = () => fin(true);
    },
    /** Dessine une bulle et branche ses poignées, son coin et ses boutons. */
    rendreBulle(/** @type {HTMLElement} */ element, /** @type {ElementPose} */ e, /** @type {HTMLElement} */ fond) {
      const geometrie = this.geoBulle(e),
        n = Math.max(1, e.lignes || 1);
      element.style.width = (e.largeur || 34) + "rem";
      // la bulle : barre de déplacement avec ses boutons (écriture plus petite, plus grande, fermer), lignes d'écriture, poignée de taille
      element.innerHTML = html`<div class="tableauBulleTete" title="Déplacer la bulle"><span class="tableauBulleGrip" aria-hidden="true"></span><span class="tableauBulleBoutons">
        <button type="button" data-bulle-action="moins" title="Écriture plus petite"
          aria-label="Écriture plus petite">A−</button><button type="button" data-bulle-action="plus"
          title="Écriture plus grande" aria-label="Écriture plus grande">A+</button>
        <button type="button" class="tableauBulleFermer" data-bulle-action="x" title="Fermer la bulle" aria-label="Fermer la bulle">${svg("fermer")}</button></span></div>
      <div class="tableauBulleCorps ${CLASSES_DE_REGLURE[this.reglureBulles()] ?? ""}" tabindex="0" role="button" aria-label="Écrire dans la bulle"
        style="--ls:${geometrie.R}px;height:${geometrie.haut(n)}px">${this.svgBulleHtml(e)}</div>
      <span class="tableauBulleTaille" title="Agrandir ou rapetisser la bulle (largeur et nombre de lignes)" aria-hidden="true"></span>`;
      const corps = /** @type {HTMLElement} */ ($(".tableauBulleCorps", element));
      // clic sur une ligne : on écrit à cet endroit ; Entrée ou Espace au clavier : sur la première ligne
      corps.addEventListener("pointerdown", evenement => {
        if (evenement.button === 0) evenement.stopPropagation();
      });
      corps.addEventListener("click", evenement => {
        if (/** @type {Element} */ (evenement.target).closest("input")) return;
        evenement.stopPropagation();
        this.editerBulleLigne(element, e, this.ligneBulle(e, evenement.clientY - corps.getBoundingClientRect().top));
      });
      corps.addEventListener("keydown", evenement => {
        if (evenement.target === corps && ["Enter", " "].includes(evenement.key)) {
          evenement.preventDefault();
          evenement.stopPropagation();
          this.editerBulleLigne(element, e, 0);
        }
      });
      // boutons de la bulle : fermer, ou écriture plus petite ou plus grande (de 1,6 à 6, par pas de 15 %)
      element.querySelectorAll("[data-bulle-action]").forEach(bouton => {
        bouton.onpointerdown = evenement => evenement.stopPropagation();
        bouton.onclick = evenement => {
          evenement.stopPropagation();
          const action = bouton.dataset.bulleAction;
          if (action === "x") return this.retirerSelection([e.id]);
          this.regBlanc(objets => {
            const bulle = objets.find(objet => objet.id === e.id);
            if (bulle)
              bulle.taille = Math.max(
                1.6,
                Math.min(6, +((bulle.taille || 3) * (action === "plus" ? 1.15 : 1 / 1.15)).toFixed(2))
              );
          });
        };
      });
      // la poignée du coin règle la largeur et le nombre de lignes
      this.brancherCoinBulle(element, e, fond, corps, geometrie, n);
    },
    /* coin bas droit : largeur (en rem) et nombre de lignes (de 1 à 12), qui suivent la souris */
    brancherCoinBulle(
      /** @type {HTMLElement} */ element,
      /** @type {ElementPose} */ e,
      /** @type {HTMLElement} */ fond,
      /** @type {HTMLElement} */ corps,
      /** @type {GeometrieDeBulle} */ geometrie,
      /** @type {number} */ n
    ) {
      const coin = /** @type {HTMLElement} */ ($(".tableauBulleTaille", element));
      coin.addEventListener("pointerdown", evenement => {
        if (evenement.button > 0) return;
        evenement.preventDefault();
        evenement.stopPropagation();
        coin.setPointerCapture(evenement.pointerId);
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
          largeurDepart = element.getBoundingClientRect().width,
          hauteurDepart = corps.getBoundingClientRect().height,
          departX = evenement.clientX,
          departY = evenement.clientY,
          tailleDepart = n;
        let w = largeurDepart,
          k = tailleDepart;
        /** Suit la souris pendant qu'on étire la bulle par son coin. */
        const bouger = (/** @type {PointerEvent} */ mouvement) => {
          w = Math.max(14 * rem, Math.min(fond.clientWidth * 0.95, largeurDepart + mouvement.clientX - departX));
          k = Math.max(
            1,
            Math.min(12, Math.round((hauteurDepart + mouvement.clientY - departY - 2 * geometrie.I) / geometrie.R))
          );
          element.style.width = w + "px";
          corps.style.height = geometrie.haut(k) + "px";
          /** @type {Element} */ (corps.querySelector("svg")).outerHTML =
            html`${this.svgBulleHtml({ ...e, lignes: k })}`;
        };
        /** Termine l'étirement et enregistre la nouvelle taille. */
        const fin = (/** @type {PointerEvent} */ mouvement) => {
          coin.onpointermove = null;
          coin.onpointerup = coin.onpointercancel = null;
          if (mouvement.type === "pointercancel") {
            element.style.width = largeurDepart + "px";
            corps.style.height = geometrie.haut(tailleDepart) + "px";
            /** @type {Element} */ (corps.querySelector("svg")).outerHTML = html`${this.svgBulleHtml(e)}`;
            return;
          }
          this.regBlanc(objets => {
            const bulle = objets.find(objet => objet.id === e.id);
            if (bulle) {
              bulle.largeur = +(w / rem).toFixed(2);
              bulle.lignes = k;
            }
          });
        };
        coin.onpointermove = bouger;
        coin.onpointerup = fin;
        coin.onpointercancel = fin;
      });
    },
    /* tableau blanc : le niveau d'écriture (majuscules bâtons au CP) et la réglure valent pour les bulles d'écriture et les
     textes en cursive */
    optionsBlanc(/** @type {HTMLElement} */ conteneur, /** @type {ReglagesDuTableau} */ etat) {
      const reglure = this.reglureBulles(etat);
      const niveaux = Object.entries(Ecriture.NIVEAUX).map(
        ([cle, texte]) =>
          html`<option value="${cle}"${Ecriture.niveau() === cle ? html` selected` : ""}>${texte}</option>`
      );
      const reglures = Object.entries(REGLURES_BULLE).map(
        ([cle, valeur]) => html`<option value="${cle}"${reglure === cle ? html` selected` : ""}>${valeur}</option>`
      );
      conteneur.innerHTML = html`<label
      title="Bulles d'écriture et textes en cursive : au CP, les majuscules s'écrivent en bâtons ; ensuite, en cursive"
      >Niveau <select id="tableauxNiveauEcritureBlanc">${niveaux}</select></label>
        <label title="Lignes des bulles d'écriture, comme sur le tableau avec lignages">Réglure <select id="tableauxReglureBlanc">${reglures}</select></label>`;
      elementExige("#tableauxNiveauEcritureBlanc", conteneur).onchange = evenement => {
        Ecriture.regler(/** @type {HTMLInputElement} */ (evenement.target).value);
        this.fond(this.prefs());
      };
      elementExige("#tableauxReglureBlanc", conteneur).onchange = evenement => {
        this.regler((/** @type {ReglagesDuTableau} */ x) => {
          x.blanc = {
            elements: [],
            ...(x.blanc || {}),
            reglure: /** @type {HTMLInputElement} */ (evenement.target).value,
          };
        });
        this.fond(this.prefs());
      };
    },
  })
);
