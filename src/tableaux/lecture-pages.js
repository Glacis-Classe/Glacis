/* Tableau « Lecture », la navigation dans un long document : une page à la fois ou tout le texte, barre de pages, sommaire,
   page retenue pour reprendre là où on s'est arrêté, touches de changement de page.
   Couche : fonctions (tableaux/) ; emploie le tableau (Tableau) ; reçoit l'objet Lecture (tableaux/lecture.js)
     en premier argument, qui lui donne la fluence (lecture.fluence()) : il porte la page affichée (pageAct), le sommaire (som) et le document en cours (docCle).
   Données : lit et écrit la position de lecture de chaque document (prefs.tableau.lecture.positions, par lecture.regler).
   Accroches : annonce « lecture:sommaire » (il vient de s'ouvrir ou de se fermer) ; lecture.js lui passe sa page, ses
     touches et son fond.
   Pourquoi ainsi : sorti de lecture.js (fichier sous 400 lignes) ; des fonctions libres qui reçoivent Lecture. */

import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, esc, html } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").OptionsDePage} OptionsDePage */

/** Les pages (sections) du texte affiché. @returns {HTMLElement[]} */
function sectionsDeLaPage() {
  return [.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("#surfaceDuTableau .lectureSection"))];
}

/** Vrai quand le texte a plusieurs pages et qu'une seule est affichée à la fois. @param {Lecture} lecture @returns {boolean} */
function unePageALaFois(lecture) {
  return lecture.reglages().vue !== "tout" && sectionsDeLaPage().length > 1;
}

/** Le nom du document lu, sans son extension (« Texte tapé » pour un texte saisi). @param {Lecture} lecture @returns {string} */
function nomDuDocument(lecture) {
  const source = lecture.reglages().source;
  if (!source) return "";
  if (source.type === "texte") return "Texte tapé";
  return String(source.nom || "").replace(/\.[^.]+$/, "");
}

/** Le début d'un paragraphe, coupé à la fin d'un mot, pour le sommaire.
 *  @param {HTMLElement | undefined} paragraphe @param {number} [n] le nombre de lettres au plus @returns {string} */
function extraitDuParagraphe(paragraphe, n = 60) {
  const texte = paragraphe ? String(paragraphe.textContent).replace(/\s+/g, " ").trim() : "";
  return texte.length > n ? texte.slice(0, n).replace(/\s+\S*$/, "") + "…" : texte;
}

/** Retient la position de lecture pour la reprendre plus tard. @param {Lecture} lecture @param {number} i la page */
function retenirLaPosition(lecture, i) {
  const cle = lecture.cle(lecture.reglages().source);
  if (!cle || cle === "texte") return;
  if ((lecture.reglages().positions || {})[cle] === i) return;
  lecture.regler(x => {
    x.positions = { ...(x.positions || {}), [cle]: i };
  });
}

/** Affiche la page i ; option.haut : revenir en haut · option.curseur : en suivi, le surligneur passe au 1er mot.
 *  @param {Lecture} lecture @param {number} i @param {OptionsDePage} [option] */
function montrerPage(lecture, i, option = {}) {
  const sections = sectionsDeLaPage();
  if (!sections.length) return;
  i = Math.max(0, Math.min(sections.length - 1, i));
  lecture.pageAct = i;
  const parPageListe = unePageALaFois(lecture),
    fond = /** @type {HTMLElement} */ ($("#surfaceDuTableau"));
  $("#surfaceDuTableau .lectureFeuille")?.classList.toggle("parPage", parPageListe);
  sections.forEach((section, indice) => section.classList.toggle("elementCourant", indice === i));
  if (option.haut !== false) {
    if (parPageListe) fond.scrollTop = 0;
    else fond.scrollTo({ top: Math.max(0, sections[i].offsetTop - 12), behavior: option.doux ? "smooth" : "auto" });
  }
  if (option.curseur && lecture.suivi) {
    const mot = sections[i].querySelector(".lectureMot");
    if (mot) lecture.allerMot(+(/** @type {string} */ (/** @type {HTMLElement} */ (mot).dataset.rangMot)), false);
  }
  if (option.memo !== false) retenirLaPosition(lecture, i);
  majNavigation(lecture);
}

/** La barre de navigation, en bas du tableau. @param {Lecture} lecture */
function majNavigation(lecture) {
  const zone = $("#tableauZone");
  if (!zone) return;
  let barre = zone.querySelector(".lectureNavigation");
  const sections = sectionsDeLaPage();
  if (!sections.length) {
    barre?.remove();
    return;
  }
  barre ??= zone.appendChild(el("div", { class: "lectureNavigation" }));
  const i = lecture.pageAct,
    vue = lecture.reglages().vue === "tout" ? "tout" : "page";
  barre.innerHTML = html`<button class="btn${lecture.som ? " on" : ""}" id="lectureSommaire" title="Sommaire : pages, titres, paragraphes (S)">${svg("liste")} Sommaire</button>
      <button class="lectureNavigationDocument" id="lectureChangerDocument" title="Changer de document">${svg("fichier")} ${nomDuDocument(lecture)}</button>
      ${html.brut(paginationHtml(sections, i, vue))}`;
  elementExige("#lectureSommaire", barre).onclick = () => basculerSommaire(lecture);
  elementExige("#lectureChangerDocument", barre).onclick = () => lecture.choisir();
  /** Le geste d'une page voisine. @param {number} ecart */
  const pageVoisine = ecart => () => montrerPage(lecture, lecture.pageAct + ecart, { curseur: true, doux: true });
  $("#lecturePagePrecedente", barre)?.addEventListener("click", pageVoisine(-1));
  $("#lecturePageSuivante", barre)?.addEventListener("click", pageVoisine(1));
  /** @type {NodeListOf<HTMLElement>} */ (barre.querySelectorAll("[data-lecture-vue]")).forEach(
    bouton =>
      (bouton.onclick = () => {
        lecture.regler(x => (x.vue = /** @type {string} */ (bouton.dataset.lectureVue)));
        montrerPage(lecture, lecture.pageAct, { memo: false });
      })
  );
  /** @type {NodeListOf<HTMLElement>} */ (
    zone.querySelectorAll(".lectureSommaireListe [data-lecture-sommaire-cle]")
  ).forEach(bouton =>
    bouton.classList.toggle("on", +(/** @type {string} */ (bouton.dataset.lectureSommaireCle)) === i)
  );
}

/** Les boutons de page (précédente, numéro, suivante) et le choix « Une page / Tout », s'il y a plusieurs pages.
 *  @param {HTMLElement[]} sections @param {number} i la page affichée @param {string} vue « page » ou « tout » @returns {string} */
function paginationHtml(sections, i, vue) {
  const nombre = sections.length;
  if (nombre <= 1) return "";
  const precedenteInactiveHtml = i ? "" : " disabled",
    suivanteInactiveHtml = i < nombre - 1 ? "" : " disabled";
  const numeroHtml = `page <b>${esc(sections[i].dataset.lecturePage)}</b> / ${esc(sections[nombre - 1].dataset.lecturePage)}`;
  return (
    `<span class="lecturePagination">` +
    `<button class="btn" id="lecturePagePrecedente" title="Page précédente (flèche gauche)"${precedenteInactiveHtml}>${svg("precedent")}</button>` +
    `<span class="lecturePageNumero">${numeroHtml}</span>` +
    `<button class="btn" id="lecturePageSuivante" title="Page suivante (flèche droite)"${suivanteInactiveHtml}>${svg("suivant")}</button></span>
        <span class="boutonsSegmentes">` +
    `<button class="btn${vue === "page" ? " on" : ""}" data-lecture-vue="page" title="Afficher une seule page à la fois">Une page</button>` +
    `<button class="btn${vue === "tout" ? " on" : ""}" data-lecture-vue="tout" title="Afficher tout le document, à faire défiler">Tout</button></span>`
  );
}

/** Affiche ou masque le sommaire des pages. @param {Lecture} lecture */
function basculerSommaire(lecture) {
  lecture.som = !lecture.som;
  majSommaire(lecture);
  majNavigation(lecture);
}

/** Met à jour le sommaire. @param {Lecture} lecture */
function majSommaire(lecture) {
  const zone = $("#tableauZone");
  if (!zone) return;
  zone.querySelector(".lectureSommaireListe")?.remove();
  const sections = sectionsDeLaPage(),
    etaitOuvert = zone.classList.contains("sommaireOuvert"),
    ouvert = lecture.som && !!sections.length;
  zone.classList.toggle("sommaireOuvert", ouvert);
  if (ouvert !== etaitOuvert) Crochets.annoncer("lecture:sommaire");
  if (!ouvert) return;
  /** @type {MorceauHtml[]} */
  const lignesDuSommaire = [];
  let nombreL = 0;
  sections.forEach((section, indice) => {
    const paragraphes = [
        .../** @type {NodeListOf<HTMLElement>} */ (section.querySelectorAll(".lectureParagraphe")),
      ].filter(paragraphe => String(paragraphe.textContent).trim()),
      tis = paragraphes.filter(paragraphe => paragraphe.dataset.lectureTitre != null);
    if (sections.length > 1) {
      const prem = paragraphes.find(paragraphe => paragraphe.dataset.lectureTitre == null) || paragraphes[0];
      lignesDuSommaire.push(
        html`<button class="lectureSommairePage${indice === lecture.pageAct ? " on" : ""}"
          data-lecture-sommaire-cle="${indice}"><b>Page ${section.dataset.lecturePage}</b>${prem ? html`<span>${extraitDuParagraphe(prem, 70)}</span>` : ""}</button>`
      );
    }
    /* une seule page sans titre : on liste les débuts de paragraphes */
    /** @type {HTMLElement[]} */
    let entrees = [];
    if (tis.length) entrees = tis;
    else if (sections.length === 1) entrees = paragraphes;
    entrees.forEach(paragraphe => {
      if (nombreL++ < 300)
        lignesDuSommaire.push(
          html`<button class="boutonSommaire${paragraphe.dataset.lectureTitre != null ? " ti" : ""}" data-indice-paragraphe="${indice}"
            data-lecture-paragraphe="${paragraphe.dataset.lectureParagraphe}">${extraitDuParagraphe(paragraphe, 70)}</button>`
        );
    });
  });
  const barre = el(
    "div",
    { class: "lectureSommaireListe" },
    html`<div class="lectureSommaireEntete"><b>Sommaire</b><span class="small">${nomDuDocument(lecture)}</span><button class="btn mini" id="lectureFermerSommaire"
      title="Fermer le sommaire">${svg("fermer")}</button></div><div
      class="lectureSommaireLignes">${lignesDuSommaire.length ? lignesDuSommaire : html`<p class="small">Pas de titre repéré dans ce document.</p>`}</div>`
  );
  zone.append(barre);
  elementExige("#lectureFermerSommaire", barre).onclick = () => basculerSommaire(lecture);
  /** @type {NodeListOf<HTMLElement>} */ (barre.querySelectorAll("[data-lecture-sommaire-cle]")).forEach(
    bouton =>
      (bouton.onclick = () =>
        montrerPage(lecture, +(/** @type {string} */ (bouton.dataset.lectureSommaireCle)), { curseur: true }))
  );
  /** @type {NodeListOf<HTMLElement>} */ (barre.querySelectorAll("[data-lecture-paragraphe]")).forEach(
    bouton =>
      (bouton.onclick = () =>
        allerAuParagraphe(
          lecture,
          +(/** @type {string} */ (bouton.dataset.indiceParagraphe)),
          bouton.dataset.lectureParagraphe
        ))
  );
  barre.querySelector(".lectureSommairePage.on")?.scrollIntoView({ block: "nearest" });
}

/** Va au paragraphe k de la page donnée. @param {Lecture} lecture @param {number} k @param {string | undefined} numeroParagraphe */
function allerAuParagraphe(lecture, k, numeroParagraphe) {
  montrerPage(lecture, k, { haut: false });
  const fond = $("#surfaceDuTableau"),
    paragraphe = /** @type {HTMLElement | null | undefined} */ (
      fond?.querySelector(`.lectureParagraphe[data-lecture-paragraphe="${numeroParagraphe}"]`)
    );
  if (!fond || !paragraphe) return;
  const haut = paragraphe.getBoundingClientRect().top - fond.getBoundingClientRect().top + fond.scrollTop;
  fond.scrollTo({ top: Math.max(0, haut - fond.clientHeight * 0.12), behavior: "smooth" });
  paragraphe.classList.remove("lectureParagrapheSignale");
  void paragraphe.offsetWidth;
  paragraphe.classList.add("lectureParagrapheSignale");
  if (lecture.suivi) {
    const mot = paragraphe.querySelector(".lectureMot");
    if (mot) lecture.allerMot(+(/** @type {string} */ (/** @type {HTMLElement} */ (mot).dataset.rangMot)), false);
  }
}

/** En mode « Tout », la page affichée suit le défilement. @param {Lecture} lecture @param {ElementDePage & {_lecDefil?: boolean}} fond */
function suivreLeDefilement(lecture, fond) {
  if (fond._lecDefil) return;
  fond._lecDefil = true;
  fond.addEventListener(
    "scroll",
    () => {
      if (unePageALaFois(lecture) || lecture._rafD) return;
      lecture._rafD = requestAnimationFrame(() => {
        lecture._rafD = 0;
        const sections = sectionsDeLaPage();
        if (!sections.length) return;
        const y = fond.scrollTop + fond.clientHeight * 0.3;
        let i = 0;
        sections.forEach((section, indice) => {
          if (section.offsetTop <= y) i = indice;
        });
        if (i !== lecture.pageAct) {
          lecture.pageAct = i;
          majNavigation(lecture);
          clearTimeout(lecture._memoD);
          lecture._memoD = setTimeout(() => retenirLaPosition(lecture, lecture.pageAct), 800);
        }
      });
    },
    { passive: true }
  );
}

/** Branche le défilement et les pages du texte. @param {Lecture} lecture @param {HTMLElement} fond */
function brancherLesPages(lecture, fond) {
  const page = $(".lectureFeuille", fond);
  if (!page || page.classList.contains("vide") || !page.querySelector(".lectureSection"))
    return Tableau.retirerBarreLecture();
  const cle = lecture.cle(lecture.reglages().source),
    sections = sectionsDeLaPage();
  let i = lecture.pageAct,
    retour = false;
  if (cle !== lecture.docCle) {
    lecture.docCle = cle;
    i = (lecture.reglages().positions || {})[/** @type {string} */ (cle)] ?? 0;
    retour = i > 0 && i < sections.length;
    if (!retour) i = 0;
  }
  suivreLeDefilement(lecture, fond);
  montrerPage(lecture, i, { memo: false, haut: Boolean(retour || unePageALaFois(lecture)) });
  if (retour)
    toast(
      `Reprise à la page ${sections[i].dataset.lecturePage}, là où vous vous étiez arrêté. (☰ Sommaire pour aller ailleurs)`
    );
  majSommaire(lecture);
}

/** Réagit aux touches de changement de page. @param {Lecture} lecture @param {KeyboardEvent} evenement @returns {boolean} */
function touchePages(lecture, evenement) {
  const k = evenement.key,
    sections = sectionsDeLaPage();
  if (sections.length && (k === "s" || k === "S")) {
    basculerSommaire(lecture);
    return true;
  }
  if (sections.length <= 1 || lecture.suivi || lecture.fluence().actif) return false;
  if (k === "ArrowRight") {
    montrerPage(lecture, lecture.pageAct + 1, { doux: true });
    return true;
  }
  if (k === "ArrowLeft") {
    montrerPage(lecture, lecture.pageAct - 1, { doux: true });
    return true;
  }
  return unePageALaFois(lecture) && toucheEnBasOuEnHaut(lecture, k, sections);
}

/** Vue « une page » : en bas de la page, ↓ ou Page suivante passe à la page suivante ; en haut, ↑ ou Page précédente revient.
 *  @param {Lecture} lecture @param {string} k la touche @param {HTMLElement[]} sections @returns {boolean} */
function toucheEnBasOuEnHaut(lecture, k, sections) {
  const descendre = k === "PageDown" || k === "ArrowDown",
    monter = k === "PageUp" || k === "ArrowUp";
  if (!descendre && !monter) return false;
  const fond = /** @type {HTMLElement} */ ($("#surfaceDuTableau")),
    bas = fond.scrollTop + fond.clientHeight >= fond.scrollHeight - 4,
    haut = fond.scrollTop <= 2;
  if (descendre && bas && lecture.pageAct < sections.length - 1) {
    montrerPage(lecture, lecture.pageAct + 1);
    return true;
  }
  if (monter && haut && lecture.pageAct > 0) {
    montrerPage(lecture, lecture.pageAct - 1, { haut: false });
    fond.scrollTop = fond.scrollHeight;
    return true;
  }
  return false;
}

export { sectionsDeLaPage, unePageALaFois, montrerPage, brancherLesPages, touchePages };
