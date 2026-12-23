/* Atelier, impression : imprimer la fiche ou l'enregistrer en PDF, à taille réelle, seule sur la feuille ou à deux par
   feuille A4 paysage.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js et coeur/ (dialogues, icones, messages, page).
   Données : rien ne s'enregistre ici ; la feuille est construite d'après la fiche (Atelier.doc), puis imprimée.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; écoute « afterprint » le temps d'une impression.
   Pourquoi ainsi : « 2 par feuille A4 » est un choix d'impression, la fiche garde sa taille réelle ; la zone d'impression
     est retirée après coup pour que la page ne change pas. */

import { Atelier } from "./atelier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";

const PARTIE_IMPRESSION_DE_L_ATELIER = {
  /* ---------- impression et PDF : taille réelle ; « 2 par feuille A4 » est un choix d'impression ---------- */
  /** @returns {{ taille: number[], html: MorceauHtml, n: number }} */
  feuilles(/** @type {string} */ mode, /** @type {string} */ portee) {
    const format = Atelier.F();
    /** @type {import('./atelier.js').PageAtelier[]} */
    const pages = portee === "page" ? [Atelier.P()] : Atelier.doc.pages;
    if (Atelier.doc.format === "a5" && mode !== "simple") {
      /** @type {import('./atelier.js').PageAtelier[][]} */
      const paires =
        mode === "double"
          ? pages.map(page => [page, page])
          : pages.reduce(
              (paires, page, i) => (i % 2 ? paires[paires.length - 1].push(page) : paires.push([page]), paires),
              /** @type {import('./atelier.js').PageAtelier[][]} */ ([])
            );
      return {
        taille: [297, 210],
        html: html`${paires.map(
          (/** @type {import('./atelier.js').PageAtelier[]} */ [pageGauche, pageDroite]) =>
            html`<div class="atelierFeuille" style="width:297mm;height:210mm">\
<div class="atelierDemiPage">${Atelier.pageNue(pageGauche, "a5")}</div>\
<div class="atelierDemiPage">${Atelier.pageNue(pageDroite, "a5")}</div></div>`
        )}`,
        n: paires.length,
      };
    }
    return {
      taille: [format.w, format.h],
      html: html`${pages.map(
        (/** @type {import('./atelier.js').PageAtelier} */ page) =>
          html`<div class="atelierFeuille" style="width:${format.w}mm;height:${format.h}mm">${Atelier.pageNue(page, Atelier.doc.format)}</div>`
      )}`,
      n: pages.length,
    };
  },

  /** Imprime la fiche (simple, livret ou deux par feuille) ; rend le nombre de feuilles. @returns {number} */
  imprimer(mode = "simple", portee = "tout") {
    Atelier.validerTexte();
    Atelier.validerLigne();
    const x = Atelier.feuilles(mode, portee),
      h = document.documentElement;
    let zone = $("#atelierImpression");
    if (!zone) {
      zone = document.createElement("div");
      zone.id = "atelierImpression";
      document.body.append(zone);
    }
    zone.innerHTML = html`${x.html}`;
    $("#atImpStyle")?.remove();
    const style = document.createElement("style");
    style.id = "atImpStyle";
    style.textContent = `@media print{@page{size:${x.taille[0]}mm ${x.taille[1]}mm;margin:0}}`;
    document.head.append(style);
    /** Remet la page en état après l'impression. */
    const fin = () => {
      h.classList.remove("impressionAtelier");
      style.remove();
      zone.replaceChildren();
    };
    h.classList.add("impressionAtelier");
    if (window.__sansImpression) return x.n; // essais : la page reste prête à être regardée
    addEventListener("afterprint", fin, { once: true });
    setTimeout(() => {
      try {
        window.print();
      } catch (e) {
        fin();
        toast(html`Impression impossible : ${/** @type {Error} */ (e).message || e}`, "warn");
      }
    }, 80);
    return x.n;
  },

  /** Ouvre la fenêtre des choix d'impression. */
  ouvrirImpression() {
    // A5 : en double ou à la suite sur une A4 paysage, ou seul sur une feuille A5 ; A4 : une page par feuille
    const estA5 = Atelier.doc.format === "a5",
      nombrePages = Atelier.doc.pages.length,
      /** Un choix d'impression : un bouton radio, son titre et son détail. */
      choixHtml = (
        /** @type {string} */ valeur,
        /** @type {string} */ titre,
        /** @type {string} */ detail,
        /** @type {boolean} */ coche = false
      ) =>
        html`<label class="atelierChoix"><input type="radio" name="atMode" value="${valeur}"${coche ? html` checked` : ""}><span><b>${titre}</b><small>${detail}</small></span></label>`;
    const suite = choixHtml(
      "suite",
      "2 par feuille A4 paysage : les pages à la suite",
      "Pages 1 et 2 sur la première feuille, 3 et 4 sur la suivante…"
    );
    const modesA5 = html`${choixHtml(
      "double",
      "2 par feuille A4 paysage : la même fiche en double",
      "Un coup de massicot, deux fiches identiques : une feuille pour deux élèves.",
      true
    )}${nombrePages > 1 ? suite : ""}${choixHtml(
      "simple",
      "1 par feuille A5",
      "Pour une imprimante chargée en A5, ou un PDF au format A5."
    )}`;
    const modeA4 = choixHtml(
      "simple",
      "1 par feuille A4",
      "La fiche à taille réelle sur une feuille A4 portrait.",
      true
    );
    const pagesATirer = html`<label class="atelierChamp"><span>Pages</span><select id="atelierPortee"><option value="tout">les ${nombrePages} pages</option>\
<option value="page">la page ${Atelier.pageCourante + 1} seulement</option></select></label>`;
    // la fenêtre : mode d'impression, pages à tirer et rappel des réglages de l'imprimante
    Dialogue.ouvrir(
      html`<h3>Imprimer ou enregistrer en PDF</h3>
      ${estA5 ? modesA5 : modeA4}
      ${nombrePages > 1 ? pagesATirer : ""}
      <p class="small">Dans la fenêtre d'impression, gardez l'échelle à 100 % (pas d'ajustement à la page) et \
aucune marge : les carreaux et les figures gardent leur taille réelle. Pour un PDF, choisissez « Enregistrer \
au format PDF » comme imprimante (sur l'iPad : pincer l'aperçu, puis \
Partager › Enregistrer dans Fichiers).</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>\
<button class="btn" data-word title="La fiche à l'identique dans Word : textes et tableaux modifiables">${svg("word")} Word</button>\
<button class="btn actionPrincipale" data-ok>${svg("imprimer")} Imprimer · PDF</button></div>`,
      // Word ou Imprimer : la fenêtre se ferme avant de lancer l'export ou l'impression
      (/** @type {HTMLElement} */ dialogue, /** @type {(valeur: null) => void} */ fermer) => {
        dialogue.classList.add("atelierDialogueImprimer");
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-word]", dialogue).onclick = () => {
          fermer(null);
          Atelier.enregistrerWord();
        };
        elementExige("[data-ok]", dialogue).onclick = () => {
          const mode = /** @type {HTMLInputElement} */ ($("input[name=atMode]:checked", dialogue)).value,
            portee = /** @type {?HTMLInputElement} */ ($("#atelierPortee", dialogue))?.value || "tout";
          fermer(null);
          Atelier.imprimer(mode, portee);
        };
      }
    );
  },
};
Atelier.declarerPartie(PARTIE_IMPRESSION_DE_L_ATELIER);
/** Les membres de l'impression (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_IMPRESSION_DE_L_ATELIER} MembresDeLImpression */
