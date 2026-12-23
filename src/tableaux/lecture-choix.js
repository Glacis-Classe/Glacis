/* Tableau « Lecture », le choix du texte : la fenêtre « choisir un document » (documents du dossier de la classe rangés par
   sous-dossier, récents en tête, recherche), l'ouverture d'un document ou d'un fichier de l'ordinateur, le texte tapé.
   Couche : fonctions (tableaux/) ; emploie le tableau (Tableau) ; reçoit l'objet Lecture
     (tableaux/lecture.js) en premier argument, qui lui donne aussi le suivi (lecture.fluence()) : il porte l'état (source, cache, curseur) que ces fonctions remettent à zéro.
   Données : lit le dossier « documents » du dossier de la classe (par lecture.lister) ; écrit les réglages du tableau Lecture
     (source ouverte, documents récents, texte tapé : prefs.tableau.lecture, par Tableau.regler).
   Accroches : aucune.
   Pourquoi ainsi : ces gestes sont sortis de lecture.js (fichier sous 400 lignes) ; ce sont des fonctions libres qui
     reçoivent Lecture plutôt qu'un module qui l'importerait (lecture.js importe celui-ci : pas de boucle de plus). */

import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { $, elementExige, esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").DocumentLisible} DocumentLisible */
/** @typedef {import("./lecture.js").SourceDeLecture} SourceDeLecture */
/** Un document de la liste de choix : sa place dans la liste, et vrai s'il est montré parmi les récents.
 *  @typedef {DocumentLisible & {i: number, rec?: boolean}} DocumentDeLaListe */

/** La fermeture de la fenêtre de choix : un document du dossier, ou un fichier pris sur l'ordinateur.
 *  @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<{doc?: DocumentLisible, fichier?: File}>} FermetureDuChoix */
/** L'icône d'un type de document (PDF, Word, LibreOffice ou texte). @param {string} nom @returns {string} */
function iconeDuFormatHtml(nom) {
  if (/\.pdf$/i.test(nom)) return `<i class="lectureFormat pdf">PDF</i>`;
  if (/\.docx$/i.test(nom)) return `<i class="lectureFormat badgeWord">W</i>`;
  if (/\.odt$/i.test(nom)) return `<i class="lectureFormat badgeOpenDocument">ODT</i>`;
  return `<i class="lectureFormat">TXT</i>`;
}

/** Le bouton d'un document dans la fenêtre de choix (avec son dossier quand il est parmi les récents).
 *  @param {DocumentDeLaListe} element @returns {string} */
function fichierDuChoixHtml(element) {
  const motsCherches = texteDeRecherche([...element.chemin, element.nom].join(" "));
  const dossierHtml =
    element.rec && element.chemin.length ? `<span class="small">${esc(element.chemin.join(" › "))}</span>` : "";
  return (
    `<button class="lectureFichier${element.rec ? " lectureRecente" : ""}" data-indice-document="${element.i}"` +
    ` data-lecture-recherche="${esc(motsCherches)}">` +
    `${iconeDuFormatHtml(element.nom)}${esc(element.nom.replace(/\.[^.]+$/, ""))}${dossierHtml}</button>`
  );
}

/** Ouvre la fenêtre pour choisir le texte à lire. @param {Lecture} lecture */
async function choisirUnDocument(lecture) {
  const liste = Store.dir ? await lecture.lister() : [];
  const reponse = await Dialogue.ouvrir(
    htmlDuChoix(lecture, liste),
    (/** @type {HTMLElement} */ dialogue, /** @type {FermetureDuChoix} */ fermer) =>
      brancherLeChoix(lecture, dialogue, fermer, liste)
  );
  if (!reponse) return;
  if (reponse.doc) ouvrirUnDocument(lecture, reponse.doc.chemin, reponse.doc.nom);
  else if (reponse.fichier) {
    lecture.ouvrirFichierLibre(reponse.fichier);
    ouvrirLaSource(lecture, { type: "fichier", nom: reponse.fichier.name });
  }
}

/** La fenêtre de choix : documents du dossier « documents », rangés par sous-dossier, récents en tête, recherche.
 *  @param {Lecture} lecture @param {DocumentLisible[]} liste @returns {string} */
function htmlDuChoix(lecture, liste) {
  /** @type {Record<string, DocumentDeLaListe[]>} */
  const groupes = {};
  /** La clé d'un document (son chemin et son nom). @param {DocumentLisible} x @returns {string} */
  const cleD = x => [...x.chemin, x.nom].join("/");
  const rec = (lecture.reglages().recents || [])
    .map(recent => liste.findIndex(document => cleD(document) === cleD(recent)))
    .filter(i => i >= 0)
    .slice(0, 5);
  if (rec.length && liste.length > 6) groupes["⏱ Récemment ouverts"] = rec.map(i => ({ ...liste[i], i, rec: true }));
  liste.forEach((document, i) => (groupes[document.chemin.join(" › ") || "documents"] ||= []).push({ ...document, i }));
  const groupesHtml = Object.entries(groupes)
    .map(
      ([groupe, elements]) =>
        `<div class="lectureGroupe${elements[0]?.rec ? " lectureRecente" : ""}">${esc(groupe)}</div>` +
        elements.map(fichierDuChoixHtml).join("")
    )
    .join("");
  // trois cas : pas de dossier, dossier sans document, liste des documents (avec recherche au-delà de 6)
  let listeHtml;
  if (!Store.dir)
    listeHtml = `<p class="small">Le dossier « ${DOSSIER_NOM} » n'est pas connecté : ouvrez un fichier depuis l'ordinateur (il ne sera pas mémorisé).</p>`;
  else if (!liste.length)
    listeHtml =
      `<p class="small">Aucun document Word, LibreOffice, ` +
      `PDF ou texte dans le dossier « documents » de « Glacis ». Déposez-y vos fichiers (sous-dossiers acceptés), ` +
      `ou ouvrez-en un depuis l'ordinateur.</p>`;
  else {
    const rechercheHtml =
      liste.length > 6
        ? `<input type="search" id="lectureChercher" class="lectureRecherche" placeholder="🔍 Chercher un document (nom ou dossier)…" autocomplete="off">`
        : "";
    listeHtml = `${rechercheHtml}<div class="lectureListe">${groupesHtml}<p class="small lectureRien hidden">Aucun document ne correspond.</p></div>`;
  }
  return `<h3>Lecture en couleur : choisir un document</h3>
      ${listeHtml}
      <input type="file" id="lectureChoisirFichier" class="hidden" accept=".docx,.odt,.pdf,.txt,.md">
      <div class="boutonsDialogue"><button class="btn" id="lectureDepuisOrdinateur">Depuis l'ordinateur…</button><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button></div>`;
}

/** Branche la fenêtre de choix du document. @param {Lecture} lecture @param {HTMLElement} dialogue @param {FermetureDuChoix} fermer
 *  @param {DocumentLisible[]} liste */
function brancherLeChoix(lecture, dialogue, fermer, liste) {
  dialogue.classList.add("dialogueLarge");
  /** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll("[data-indice-document]")).forEach(
    bouton => (bouton.onclick = () => fermer({ doc: liste[+(/** @type {string} */ (bouton.dataset.indiceDocument))] }))
  );
  const recherche = /** @type {HTMLInputElement | null} */ ($("#lectureChercher", dialogue));
  if (recherche) {
    setTimeout(() => recherche.focus(), 50);
    recherche.oninput = () => filtrerLeChoix(dialogue, recherche);
    recherche.onkeydown = evenement => {
      if (evenement.key === "Enter") {
        const premierVisible = /** @type {HTMLElement | null} */ (
          dialogue.querySelector(".lectureFichier:not(.hidden)")
        );
        if (premierVisible) premierVisible.click();
      }
    };
  }
  elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
  elementExige("#lectureDepuisOrdinateur", dialogue).onclick = () =>
    elementExige("#lectureChoisirFichier", dialogue).click();
  elementExige("#lectureChoisirFichier", dialogue).onchange = evenement => {
    const fichier = /** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)[0];
    if (fichier) fermer({ fichier });
  };
}

/** La recherche : chaque mot cherché doit se trouver dans le nom ou le dossier ; les récents se cachent pendant ce temps.
 *  @param {HTMLElement} dialogue @param {HTMLInputElement} recherche */
function filtrerLeChoix(dialogue, recherche) {
  const mots = texteDeRecherche(recherche.value).split(/\s+/).filter(Boolean);
  let n = 0;
  /** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll(".lectureFichier")).forEach(ligneDoc => {
    const visible =
      (!mots.length || !ligneDoc.classList.contains("lectureRecente")) &&
      mots.every(mot => String(ligneDoc.dataset.lectureRecherche).includes(mot));
    ligneDoc.classList.toggle("hidden", !visible);
    if (visible) n++;
  });
  dialogue.querySelectorAll(".lectureGroupe").forEach(groupe => {
    let frere = groupe.nextElementSibling,
      vis = false;
    while (frere && frere.classList.contains("lectureFichier")) {
      if (!frere.classList.contains("hidden")) vis = true;
      frere = frere.nextElementSibling;
    }
    groupe.classList.toggle("hidden", !vis);
  });
  elementExige(".lectureRien", dialogue).classList.toggle("hidden", n > 0);
}

/** Ouvre un document du dossier et le garde parmi les récents.
 *  @param {Lecture} lecture @param {string[] | undefined} chemin @param {string} nom */
function ouvrirUnDocument(lecture, chemin, nom) {
  lecture.retablir({ cache: { cle: null, paras: null } });
  lecture.regler(x => {
    const k = [...(chemin || []), nom].join("/");
    x.recents = [
      { chemin: /** @type {string[]} */ (chemin), nom },
      ...(x.recents || []).filter(recent => [...(recent.chemin || []), recent.nom].join("/") !== k),
    ].slice(0, 8);
  });
  ouvrirLaSource(lecture, { type: "doc", chemin, nom });
}

/** Ouvre la source choisie (texte tapé, fichier ou document). @param {Lecture} lecture @param {SourceDeLecture} src */
function ouvrirLaSource(lecture, src) {
  // nouveau document : sa page retenue sera reprise (pageAct, docCle), le suivi et le curseur repartent du début
  lecture.retablir({ docCle: undefined, pageAct: 0 });
  const fluence = lecture.fluence();
  if (fluence.actif) {
    fluence.retablir({ actif: false });
    clearInterval(/** @type {number | undefined} */ (fluence.minut));
  }
  lecture.retablir({ suivi: false, curseur: -1 });
  Tableau.regler(etat => {
    etat.type = "lecture";
    /** @type {import("./lecture.js").ReglagesDeLecture} */ (etat.lecture).source = src;
  });
  if (vue === "tab") Tableau.rendre();
  else afficherVue("tab");
  const fond = $("#surfaceDuTableau");
  if (fond) fond.scrollTop = 0;
}

/** Demande un texte à lire et l'affiche. @param {Lecture} lecture */
async function saisirUnTexte(lecture) {
  const reglages = lecture.reglages();
  const texte = await Dialogue.saisir({
    titre: "Texte à lire",
    multi: true,
    valeur: reglages.texte || "",
    ok: "Afficher",
    placeholder: "Ex. : Léo a vu la lune. Elle brille dans le ciel.",
    aide: "Tapez ou collez le texte. Il est gardé : « ✎ Texte… » le rouvre pour le modifier. Ctrl + Entrée pour valider.",
  });
  if (texte == null) return;
  lecture.regler(x => (x.texte = texte));
  ouvrirLaSource(lecture, { type: "texte" });
}

export { choisirUnDocument, ouvrirUnDocument, ouvrirLaSource, saisirUnTexte };
