/* Résultats ↔ classeur Excel : la fenêtre « Résultats et Excel ». Elle dit où en est le classeur lié et propose de le
   créer, le relire, le réécrire, en exporter une copie ou en importer un autre ; elle montre les saisies d'Excel à vérifier.
   Couche : fonctions (resultats/), partie de `ResultatsExcel` (resultats-excel.js, `declarerPartie`). Emploie coeur/
     (dialogues, icônes, messages, stockage) et resultats.js (redessiner l'onglet).
   Données : aucune à elle : resultats-excel.js écrit et lit le classeur.
   Accroches : ajoute ses membres à ResultatsExcel ; le bouton Excel de l'onglet ouvre `fenetre`.
   Pourquoi ainsi : ce que l'enseignant voit et choisit est à part de ce qui garde le classeur à jour. */
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { tableauAVerifierHtml } from "./resultats-excel-a-verifier.js";
import { phrasesDeLImport } from "./resultats-excel-phrases.js";
import { RES_XLSX, ResultatsExcel } from "./resultats-excel.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats-excel.js").ResultatsExcelComplet} ResultatsExcelComplet */
/** Ce qui a été choisi dans la fenêtre, et le classeur à importer. @typedef {{action: string, fichier?: File}} ChoixDeLaFenetre */
/** @typedef {import("./resultats-excel-a-verifier.js").SaisieAVerifier} SaisieAVerifier */
/** Ce que ces membres ajoutent à ResultatsExcel. @typedef {{fenetre: () => Promise<void>,
 *    faireLeChoix: (reponse: ChoixDeLaFenetre) => Promise<void>, relireMaintenant: () => Promise<boolean>, reecrire: () => Promise<void>,
 *    importerALaMain: (fichier: File) => Promise<void>}} MembresDeLaFenetre */

/** Le nombre de saisies non reprises montrées après un import ; au-delà, le classeur choisi les garde toutes. */
const LIGNES_MONTREES = 200;

/** Branche les boutons : « Importer » ouvre le sélecteur de fichiers caché, les autres ferment la fenêtre en rendant leur choix.
 *  @param {HTMLElement} boite @param {(reponse: ChoixDeLaFenetre | null) => void} fermer */
function brancherLaFenetre(boite, fermer) {
  const choisir = /** @type {HTMLInputElement} */ (elementExige("#resultatsExcelImport", boite));
  for (const bouton of /** @type {NodeListOf<HTMLElement>} */ (boite.querySelectorAll("[data-action-classeur]"))) {
    const action = /** @type {string} */ (bouton.dataset.actionClasseur);
    bouton.onclick = () => (action === "importer" ? choisir.click() : fermer({ action }));
  }
  choisir.onchange = () => {
    const fichier = choisir.files?.[0];
    if (fichier) fermer({ action: "fichier", fichier });
  };
  elementExige("[data-annuler]", boite).onclick = () => fermer(null);
}
/** Le texte de la fenêtre « Excel » selon l'état : pas de dossier, classeur lié (et sa date), ou classeur à créer.
 *  @param {File|null} fichier le classeur lié, s'il existe */
function etatDuClasseurHtml(fichier) {
  if (!Store.dir)
    return html`<p class="small">Glacis n'est pas relié au dossier de la classe : le classeur ne peut pas être suivi automatiquement.
      Vous pouvez exporter une copie ou importer un classeur.</p>`;
  if (!fichier)
    return html`<p class="small">Créez le classeur : une feuille par discipline (élèves × compétences), une feuille pour les appréciations,
      mise à jour à chaque saisie, et relue quand vous le modifiez dans Excel, OnlyOffice ou LibreOffice.</p>`;
  const quand = new Date(fichier.lastModified).toLocaleString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  return html`<p class="resultatsInformationsCompletes"><b>Classeur lié</b> · « Glacis/resultats/${RES_XLSX} » · modifié ${quand}</p>
    <p class="small">Chaque saisie dans Glacis met le classeur à jour ; ce que vous écrivez dans Excel (puis enregistrez) revient dans
      Glacis quand vous y revenez. Fermez le classeur avant de saisir dans l'appli. Une case vidée dans Excel n'efface pas la note :
      pour l'effacer, faites-le dans Glacis.</p>`;
}
/** Ce qui ne va pas avec le classeur lié : il ne se lit pas, ou des saisies d'Excel restent à vérifier.
 *  @param {string} illisible la cause et le geste, ou « » @param {SaisieAVerifier[]} aVerifier */
function alertesDuClasseurHtml(illisible, aVerifier) {
  const lecture = illisible
    ? html`<p class="resultatsExcelAlerte"><b>Ce classeur ne se lit pas :</b> ${illisible} Glacis n'écrit rien dessus et garde vos
        saisies.</p>`
    : "";
  if (!aVerifier.length) return lecture;
  return html`${lecture}<h4>Saisies d'Excel à vérifier (${aVerifier.length})</h4>
    <p class="small">Glacis n'a pas gardé ces saisies telles quelles. Reportez dans la grille ce qui doit changer, puis cliquez sur « Tout est
      vérifié ». Une ligne s'en va toute seule quand Glacis dit la même chose. Cette liste est aussi dans la feuille « À vérifier » du classeur.</p>
    ${tableauAVerifierHtml(aVerifier)}`;
}
/** Un bouton de la fenêtre. @param {string} action @param {string | MorceauHtml} texte @param {boolean} [principal] */
const boutonDuClasseurHtml = (action, texte, principal = false) =>
  html`<button class="btn${principal ? " actionPrincipale" : ""}" data-action-classeur="${action}">${texte}</button>`;
/** Les boutons possibles, selon qu'il y a un classeur lié et des saisies à vérifier. @param {File|null} fichier @param {boolean} aVerifier */
function boutonsDuClasseurHtml(fichier, aVerifier) {
  return html`<div class="resultatsExcelBoutons">
    ${Store.dir && !fichier ? boutonDuClasseurHtml("creer", "Créer le classeur lié", true) : ""}
    ${fichier ? boutonDuClasseurHtml("relire", "Relire maintenant", true) : ""}
    ${fichier ? boutonDuClasseurHtml("ecrire", "Réécrire depuis Glacis") : ""}
    ${aVerifier ? boutonDuClasseurHtml("verifie", "Tout est vérifié : vider la liste") : ""}
    ${boutonDuClasseurHtml("exporter", html`${svg("exporter", "iconeSvg iconeDansTexte")}Exporter une copie (.xlsx)`)}
    ${boutonDuClasseurHtml("importer", "Importer un classeur…")}
    <input type="file" accept=".xlsx" class="hidden" id="resultatsExcelImport"></div>`;
}

/** @type {MembresDeLaFenetre & ThisType<ResultatsExcelComplet>} */
const membresDeLaFenetre = {
  /** Ouvre la fenêtre, puis fait ce qui y a été choisi. */
  async fenetre() {
    /** @type {File | null} */
    let fichier = null;
    try {
      fichier = (await (await this.handle())?.getFile()) || null;
    } catch (erreur) {
      this.signalerPanne(erreur);
    }
    const reponse = await DialogueProtege.ouvrir(
      html`<h3>Résultats et Excel</h3>
      ${etatDuClasseurHtml(fichier)}
      ${alertesDuClasseurHtml(this.illisible, this.aVerifier)}
      ${boutonsDuClasseurHtml(fichier, !!this.aVerifier.length)}
      <p class="small">Le classeur contient les noms des élèves : il reste dans le dossier de la classe et ne se diffuse pas.</p>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Fermer</button></div>`,
      brancherLaFenetre
    );
    // faire ce qui a été choisi après la fermeture, puis redessiner les Résultats
    if (!reponse) return;
    await this.faireLeChoix(reponse);
    Resultats.rendre();
  },
  /** Fait ce qui a été choisi dans la fenêtre « Excel ». */
  async faireLeChoix({ action, fichier }) {
    if (["creer", "relire", "ecrire"].includes(action) && !this.peutEcrire())
      toast("Glacis ne peut rien enregistrer dans le dossier de la classe pour le moment : rien n'a changé.", "warn");
    else if (action === "creer") {
      if (await this.ecrire(true))
        toast(
          `Classeur créé : « Glacis/resultats/${RES_XLSX} ». Ouvrez-le avec Excel ou OnlyOffice : Glacis suivra vos modifications.`
        );
    } else if (action === "relire") await this.relireMaintenant();
    else if (action === "ecrire") await this.reecrire();
    else if (action === "exporter") this.telecharger();
    else if (action === "verifie") this.viderAVerifier();
    else if (fichier) await this.importerALaMain(fichier);
  },
  /** « Relire maintenant » : même si le classeur ne semble pas avoir changé, et en redisant ce qui ne va pas. */
  relireMaintenant() {
    return this.aSonTour(() => {
      Object.assign(this, { _lu: false, illisible: "" });
      return this.passer();
    });
  },
  /** « Réécrire depuis Glacis » : ce qui a été changé dans Excel est repris d'abord ; un classeur qui ne se lit pas n'est remplacé
   *  qu'après une question. */
  async reecrire() {
    let ecrit = await this.ecrire();
    if (!ecrit && this.illisible)
      ecrit =
        (await DialogueProtege.confirmer(
          html`Le classeur actuel ne se lit pas : ${this.illisible}<br>Le remplacer par un classeur neuf, fait avec ce que Glacis contient ?
            <span class="small">Ce que vous aviez écrit dans Excel et que Glacis n'a pas encore lu sera perdu.</span>`,
          { ok: "Remplacer", danger: true }
        )) && (await this.repartirDeZero());
    if (ecrit) toast("Classeur réécrit depuis Glacis.");
  },
  /** « Importer un classeur » : la même règle que pour le classeur lié, et le compte rendu de ce qui a été pris ou non. */
  async importerALaMain(fichier) {
    const bilan = await ResultatsExcel.importer(fichier, false);
    if (!bilan) return;
    this.planifier();
    const montrees = bilan.refusees.slice(0, LIGNES_MONTREES),
      autres = bilan.refusees.length - montrees.length;
    await DialogueProtege.ouvrir(
      html`<h3>Classeur importé</h3>
        ${phrasesDeLImport(bilan).map(phrase => html`<p>${phrase}</p>`)}
        ${montrees.length ? tableauAVerifierHtml(montrees) : ""}
        ${autres ? html`<p class="small">Et ${autres} autres, dans le classeur que vous avez choisi : il n'a pas été modifié.</p>` : ""}
        <div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>Fermer</button></div>`,
      (boite, fermer) => (elementExige("[data-ok]", boite).onclick = () => fermer(null))
    );
  },
};

ResultatsExcel.declarerPartie(membresDeLaFenetre);
