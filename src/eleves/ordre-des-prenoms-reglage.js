/* Le réglage de l'ordre des prénoms : la partie « Ordre des prénoms » d'un tiroir ⚙ ou d'une fenêtre, avec « Mon ordre » (glisser
   un prénom, ou les flèches) et, là où les prénoms sont des boutons côte à côte, leur disposition.
   Couche : fonctions (eleves/). Emploie coeur/ (page, icônes, dialogues, accroches) et ordre-des-prenoms.js ; employé par les
     fenêtres de l'appel, de la cantine, des élèves, des résultats, et par les tableaux (fluence, minute des syllabes).
   Données : aucune directement ; lit et écrit par les deux fonctions reçues (par défaut, OrdreDesPrenoms : aussitôt).
   Accroches : se redessine à « rafraichir » (la classe a changé, un autre poste a enregistré), sauf pendant un glisser.
   Pourquoi ainsi : un geste donne un prénom et son nouveau voisin, pas un rang : si la classe a changé depuis le dessin, le
     prénom va tout de même au bon endroit. */
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { el, elementExige, html } from "../coeur/page.js";
import { eleves } from "./eleves-et-appel.js";
import {
  elevesConnus,
  OrdreDesPrenoms,
  rangerLesPrenoms,
  sectionAvecChoix,
  sectionAvecDeplacement,
} from "./ordre-des-prenoms.js";

/** @typedef {import("./ordre-des-prenoms.js").Fonctionnalite} Fonctionnalite */
/** @typedef {import("./ordre-des-prenoms.js").SectionDOrdre} SectionDOrdre */
/** @typedef {import("./ordre-des-prenoms.js").ChoixDOrdre} ChoixDOrdre */
/** Ce que le réglage reçoit : sa fonctionnalité, comment la dire (« la cantine »), s'il propose la disposition, et où lire et
 *  écrire quand ce n'est pas aussitôt (une fenêtre avec « Enregistrer »).
 *  « avecTitre » faux : la fenêtre donne déjà le titre.
 *  @typedef {{fonctionnalite: Fonctionnalite, pour: string, avecTitre?: boolean, avecDisposition?: boolean, lire?: () => SectionDOrdre,
 *    ecrire?: (section: SectionDOrdre) => void}} ReglageDOrdre */
/** Le déplacement d'un prénom : le voisin près duquel il se pose, et de quel côté.
 *  @typedef {(prenom: string, voisin: string, cote: "avant"|"apres") => void} Deplacer */

const ORDRES = [
  { valeur: "alphabetique", nom: "Alphabétique", detail: "De A à Z" },
  { valeur: "reglages", nom: "Celui des réglages", detail: "La liste « Élèves de la classe »" },
  { valeur: "defini", nom: "Mon ordre", detail: "Vous placez chaque prénom" },
];
const DISPOSITIONS = [
  { valeur: "lignes", nom: "En lignes", detail: "Les prénoms se suivent" },
  { valeur: "colonnes", nom: "En colonnes", detail: "Leur nombre suit la largeur de la fenêtre" },
];

/** Des choix dont un seul est coché. @param {string} groupe le nom du groupe de boutons ronds
 *  @param {{valeur: string, nom: string, detail: string}[]} choix @param {string} courant */
const choixHtml = (groupe, choix, courant) =>
  html`${choix.map(
    ({ valeur, nom, detail }) =>
      html`<label class="ordreChoix"><input type="radio" name="${groupe}" value="${valeur}"${valeur === courant ? html` checked` : ""}><span><b>${nom}</b><small>${detail}</small></span></label>`
  )}`;

/** Une ligne de « Mon ordre » : sa poignée, son prénom, ses deux flèches. @param {string} prenom @param {number} rang
 *  @param {string[]} prenoms */
const ligneHtml = (prenom, rang, prenoms) =>
  html`<li class="ordreLigne" data-prenom-range="${prenom}"><span class="ordrePoignee" aria-hidden="true">⠿</span><span class="ordrePrenom">${prenom}</span>\
<button type="button" class="boutonPictogramme" data-sens="haut" title="Monter" aria-label="Monter ${prenom}"${rang ? "" : html` disabled`}>${svg("haut")}</button>\
<button type="button" class="boutonPictogramme" data-sens="bas" title="Descendre" aria-label="Descendre ${prenom}"${rang < prenoms.length - 1 ? "" : html` disabled`}>${svg("bas")}</button></li>`;

/** « Mon ordre » : la liste des élèves de la classe, numérotée. @param {string} pour @param {SectionDOrdre} section */
function maListeHtml(pour, section) {
  if (section.choix !== "defini") return "";
  const lignes = rangerLesPrenoms(eleves(), section).map(ligneHtml);
  return html`<h3 class="titreDeGroupe">Mon ordre pour ${pour}</h3>
    <p class="small">Glissez un prénom, ou utilisez les flèches.</p><ol class="ordreListe">${lignes}</ol>`;
}

/** Le prénom d'une ligne. @param {Element|null|undefined} ligne */
const prenomDe = ligne => /** @type {?HTMLElement} */ (ligne)?.dataset.prenomRange;

/** Les flèches : un cran plus haut ou plus bas, et le curseur reste sur la flèche du même prénom.
 *  @param {HTMLElement} zone @param {Deplacer} deplacer */
function brancherLesFleches(zone, deplacer) {
  zone.querySelectorAll(/** @type {"button"} */ ("[data-sens]")).forEach(bouton => {
    bouton.onclick = () => {
      const ligne = bouton.closest(".ordreLigne"),
        prenom = prenomDe(ligne),
        monte = bouton.dataset.sens === "haut",
        voisin = prenomDe(monte ? ligne?.previousElementSibling : ligne?.nextElementSibling);
      if (!prenom || !voisin) return;
      deplacer(prenom, voisin, monte ? "avant" : "apres");
      const fleches = [
        .../** @type {NodeListOf<HTMLButtonElement>} */ (
          zone.querySelectorAll(`[data-prenom-range="${CSS.escape(prenom)}"] [data-sens]`)
        ),
      ];
      // arrivé au bout, la flèche s'éteint : le curseur passe sur l'autre
      (
        fleches.find(({ dataset, disabled }) => !disabled && dataset.sens === bouton.dataset.sens) ??
        fleches.find(({ disabled }) => !disabled)
      )?.focus();
    };
  });
}

/** Glisser un prénom : sa ligne suit le doigt ou la souris de voisin en voisin, et rien ne s'enregistre avant qu'on la lâche. Au
 *  doigt, seule la poignée la saisit : ailleurs, le doigt fait défiler la liste. @param {HTMLElement} liste
 *  @param {Deplacer} deplacer @param {() => void} redessiner */
function brancherLeGlisser(liste, deplacer, redessiner) {
  /** @type {?HTMLElement} */
  let ligne = null;
  let voisinDAvant = "",
    doigt = 0; // un second doigt posé sur la liste ne déplace rien
  liste.onpointerdown = evenement => {
    const touche = /** @type {HTMLElement} */ (evenement.target);
    if (ligne || evenement.button || touche.closest("button")) return;
    if (evenement.pointerType !== "mouse" && !touche.closest(".ordrePoignee")) return;
    ligne = /** @type {?HTMLElement} */ (touche.closest(".ordreLigne"));
    if (!ligne) return;
    voisinDAvant = prenomDe(ligne.previousElementSibling) ?? "";
    evenement.preventDefault(); // pas de texte choisi pendant le geste
    doigt = evenement.pointerId;
    liste.setPointerCapture(doigt);
    liste.classList.add("enDeplacement");
    ligne.classList.add("ligneSaisie");
  };
  liste.onpointermove = ({ clientY, pointerId }) => {
    if (!ligne || pointerId !== doigt) return;
    const milieu = (/** @type {Element} */ autre) => autre.getBoundingClientRect().top + autre.clientHeight / 2,
      autres = [...liste.children].filter(autre => autre !== ligne),
      suivante = autres.find(autre => clientY < milieu(autre)) ?? null;
    if (suivante === ligne.nextElementSibling) return;
    liste.insertBefore(ligne, suivante);
    ligne.scrollIntoView({ block: "nearest" });
  };
  liste.onpointerup = ({ pointerId }) => {
    if (!ligne || pointerId !== doigt) return; // un clic sur une flèche : rien n'est saisi
    const prenom = prenomDe(ligne),
      precedent = prenomDe(ligne.previousElementSibling),
      suivant = prenomDe(ligne.nextElementSibling);
    ligne = null;
    if (!prenom || (precedent ?? "") === voisinDAvant) return redessiner();
    if (precedent) deplacer(prenom, precedent, "apres");
    else if (suivant) deplacer(prenom, suivant, "avant");
  };
  liste.onpointercancel = ({ pointerId }) => {
    if (!ligne || pointerId !== doigt) return;
    redessiner();
    ligne = null;
  };
}

/** Comment redessiner chaque réglage affiché. @type {WeakMap<Element, () => void>} */
const dessins = new WeakMap();

/** Dessine le réglage dans une zone vide, et le tient à jour. @param {HTMLElement} zone @param {ReglageDOrdre} reglage */
function dessinerLeReglage(
  zone,
  {
    fonctionnalite,
    pour,
    avecTitre = true,
    avecDisposition = false,
    lire = () => OrdreDesPrenoms.reglage(fonctionnalite),
    ecrire = section => OrdreDesPrenoms.enregistrer(fonctionnalite, section),
  }
) {
  zone.classList.add("reglageDOrdre");
  /** Écrit un changement, puis montre le réglage tel qu'il est maintenant. @param {SectionDOrdre} section */
  const changer = section => {
    ecrire(section);
    dessiner();
  };
  /** @type {Deplacer} */
  const deplacer = (prenom, voisin, cote) =>
    changer(sectionAvecDeplacement(lire(), elevesConnus(), prenom, voisin, cote));
  /** Le geste d'un groupe de choix. @param {string} groupe @param {(valeur: string) => SectionDOrdre} suite */
  const brancherLesChoix = (groupe, suite) =>
    zone.querySelectorAll(/** @type {"input"} */ (`[name="${groupe}"]`)).forEach(bouton => {
      bouton.onchange = () => {
        changer(suite(bouton.value));
        elementExige(`[name="${groupe}"]:checked`, zone).focus();
      };
    });
  /** Dessine le réglage et branche ses gestes. */
  function dessiner() {
    const section = lire(),
      ordre = "ordreChoix-" + fonctionnalite,
      disposition = "ordreDisposition-" + fonctionnalite,
      courant = ORDRES.some(({ valeur }) => valeur === section.choix) ? String(section.choix) : "reglages",
      dispositionCourante = section.disposition === "colonnes" ? "colonnes" : "lignes",
      choixDeDisposition = choixHtml(disposition, DISPOSITIONS, dispositionCourante),
      dispositionHtml = avecDisposition ? html`<h3 class="titreDeGroupe">Disposition</h3>${choixDeDisposition}` : "";
    zone.innerHTML = html`${avecTitre ? html`<h3 class="titreDeGroupe">Ordre des prénoms</h3>` : ""}<p class="small">Pour ${pour} seulement.</p>
      ${choixHtml(ordre, ORDRES, courant)}${dispositionHtml}${maListeHtml(pour, section)}`;
    brancherLesChoix(ordre, choix => sectionAvecChoix(lire(), /** @type {ChoixDOrdre} */ (choix), elevesConnus()));
    brancherLesChoix(disposition, valeur => ({
      ...lire(),
      disposition: valeur === "colonnes" ? "colonnes" : "lignes",
    }));
    brancherLesFleches(zone, deplacer);
    const liste = /** @type {?HTMLElement} */ (zone.querySelector(".ordreListe"));
    if (liste) brancherLeGlisser(liste, deplacer, dessiner);
  }
  dessins.set(zone, dessiner);
  dessiner();
}

/** La bulle d'aide de l'écrou, quand il ne règle que l'ordre des prénoms. */
const BULLE_DE_L_ORDRE = {
  sur: ".boutonReglagesPanneau",
  texte: "L'ordre des prénoms : alphabétique, celui des réglages, ou le vôtre.",
};
/** Ce qu'il faut donner à Panneaux.tiroir pour un tiroir qui ne règle que l'ordre des prénoms. @param {ReglageDOrdre} reglage */
const tiroirDeLOrdre = reglage => ({
  nom: "Ordre des prénoms",
  sansEffet: ".tag",
  construire: (/** @type {HTMLElement} */ tiroir) => {
    const zone = el("div", {});
    tiroir.replaceChildren(zone);
    dessinerLeReglage(zone, reglage);
  },
});

/** Le même réglage dans une petite fenêtre, pour un écran qui n'a pas de tiroir. @param {ReglageDOrdre} reglage */
function ouvrirLOrdreDesPrenoms(reglage) {
  return Dialogue.ouvrir(
    html`<div class="ordreDialogue"><h3>Ordre des prénoms</h3><div></div><div class="ligne"><button class="btn actionPrincipale" data-ok>Fermer</button></div></div>`,
    (dialogue, fermer) => {
      dessinerLeReglage(elementExige(".ordreDialogue > div", dialogue), { ...reglage, avecTitre: false });
      elementExige("[data-ok]", dialogue).onclick = () => fermer(null);
    }
  );
}

Crochets.sur("rafraichir", () =>
  document.querySelectorAll(".reglageDOrdre").forEach(zone => {
    if (!zone.querySelector(".enDeplacement")) dessins.get(zone)?.();
  })
);

export { dessinerLeReglage, BULLE_DE_L_ORDRE, tiroirDeLOrdre, ouvrirLOrdreDesPrenoms };
