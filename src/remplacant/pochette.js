/* La pochette du remplaçant, à imprimer : ce qu'il lui faut quand l'ordinateur ne s'ouvre pas. Quatre pages A4 : les trois
   repères et le mot de l'enseignant, les élèves avec des cases à cocher, la semaine type, un compte rendu à remplir.
   Couche : fonctions (remplacant/). Emploie le socle, les repères de l'arrivée (arrivee.js), les élèves, l'emploi du temps
     et les outils des fiches A4 (documents/fiche-a4.js, export-pdf.js) ; employé par reglages-remplacant.js.
   Données : lit l'emploi du temps (Store « edt »), les élèves et les préférences du remplaçant ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : la notice Word s'imprime à part, avec Word. La pochette reprend les textes que le remplaçant lit à son
     arrivée dans Glacis : ils ne s'écrivent qu'une fois, dans les Réglages. */
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { svg } from "../coeur/icones.js";
import { elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { heureTexte, majuscule, minutesDepuisMinuit } from "../coeur/temps.js";
import { ExportPdf } from "../documents/export-pdf.js";
import { A4 } from "../documents/fiche-a4.js";
import { badgeDuNiveau, coursDouble, nomClasse } from "../eleves/eleves-et-appel.js";
import { OrdreDesPrenoms } from "../eleves/ordre-des-prenoms.js";
import { avecRetours, reperes } from "./arrivee.js";

/** @typedef {import("../journee/edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** Un jour de la semaine type : son nom et ses activités dans l'ordre. @typedef {[string, CreneauDuPlan[]]} JourType */

const JOURS_DE_LA_SEMAINE = Object.freeze(["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"]);
const CASES_DES_ELEVES = Object.freeze(["Appel matin", "Appel après-midi", "Cantine", "Sortie", "Remarque"]);
/** Les lignes à remplir du compte rendu. */
const LIGNES_DU_COMPTE_RENDU = 12;

const CSS_DE_LA_POCHETTE = `
.pochette h2{font-size:14pt;margin:5mm 0 2mm}
.pochette p{margin:0 0 2mm;line-height:1.35}
.pochette ol{margin:0;padding-left:7mm}.pochette ol li{margin-bottom:3mm}
.pochette table{width:100%;border-collapse:collapse}
.pochette th,.pochette td{border:1px solid var(--rf-trait-fort);padding:1mm 2mm;text-align:left;vertical-align:middle;font-size:11pt}
.pochette th{font-size:10pt;background:var(--rf-surface-douce)}
.pochetteEleves td:first-child{width:8mm;text-align:right}.pochetteEleves td:nth-child(2){width:44mm;font-weight:700}
.pochetteSemaine td{vertical-align:top;font-size:9.5pt}.pochetteSemaine p{margin:0 0 1.6mm;line-height:1.2}
.pochetteSemaine span{display:block;font-size:8.5pt}
.pochetteCadre{border:1px solid var(--rf-trait-fort);border-radius:3mm;padding:3mm 4mm;margin-bottom:3mm}
.pochetteMessage{height:58mm}.pochetteAbsents{height:26mm}
.pochetteCase{display:inline-block;width:4mm;height:4mm;border:1px solid var(--rf-texte);border-radius:1mm;vertical-align:-.6mm}`;

/** Une page de la pochette, avec son titre et le rappel de la ranger. @param {string} titre @param {unknown} contenu */
const page = (titre, contenu) =>
  A4.page(
    String(html`<div class="ficheA4EnTete"><h1>${titre}<small>${nomClasse()} · Pochette du remplaçant</small></h1></div>
      <div class="pochette">${contenu}</div><div class="a4Pied">À ranger avec les PAI, à détruire en fin d'année.</div>`)
  );

/** La semaine type : chaque jour de classe et ses activités. @returns {JourType[]} */
function semaineType() {
  const { jours = {} } = Store.get("edt");
  return JOURS_DE_LA_SEMAINE.filter(nom => jours[nom]?.length).map(nom => [nom, jours[nom]]);
}
/** « 8 h 30 à 16 h 30 » @param {CreneauDuPlan[]} plan */
function horairesDuJour(plan) {
  const debut = Math.min(...plan.map(creneau => minutesDepuisMinuit(creneau.debut))),
    fin = Math.max(...plan.map(creneau => minutesDepuisMinuit(creneau.fin)));
  return `${heureTexte(debut)} à ${heureTexte(fin)}`;
}
/** Page 1 : les repères, le mot de l'enseignant, les horaires, ce qu'il faut joindre. */
function pageDesReperes() {
  const mot = Prefs.lire().infosRemplacant,
    lignes = reperes(false).map(({ titre, detail }) => html`<li><b>${titre}</b><br>${avecRetours(detail)}</li>`),
    horaires = semaineType().map(([nom, plan]) => html`<li>${majuscule(nom)} : ${horairesDuJour(plan)}</li>`);
  return page(
    "Pour commencer",
    html`<div class="pochetteCadre"><ol>${lignes}</ol></div>
      ${mot ? html`<h2>Le mot de l'enseignant</h2><p>${avecRetours(mot)}</p>` : ""}
      ${horaires.length ? html`<h2>Horaires</h2><ul>${horaires}</ul>` : ""}
      <h2>À joindre à cette page</h2><p><span class="pochetteCase"></span> La notice de la classe, imprimée depuis Word</p>
      <p><span class="pochetteCase"></span> Les PAI et l'emplacement des trousses</p>
      <p><span class="pochetteCase"></span> Le plan d'évacuation et le numéro de la direction</p>`
  );
}
/** Page 2 : les élèves, numérotés, et des cases à cocher. La hauteur des lignes suit l'effectif : tout tient sur une page. */
function pageDesEleves() {
  const liste = OrdreDesPrenoms.eleves("appel"),
    hauteur = Math.min(10, 235 / (liste.length + 2)).toFixed(1),
    titres = CASES_DES_ELEVES.map(titre => html`<th>${titre}</th>`),
    cases = CASES_DES_ELEVES.map(() => html`<td></td>`),
    lignes = liste.map(
      (eleve, rang) =>
        html`<tr style="height:${hauteur}mm"><td>${rang + 1}</td><td>${eleve}${coursDouble() ? badgeDuNiveau(eleve) : ""}</td>${cases}</tr>`
    );
  return page(
    "Les élèves",
    html`<table class="pochetteEleves"><thead><tr><th></th><th>Prénom</th>${titres}</tr></thead><tbody>${lignes}</tbody></table>`
  );
}
/** Une activité de la semaine type. @param {CreneauDuPlan} creneau */
const activiteHtml = ({ debut, titre, niveau, detail }) =>
  html`<p><b>${heureTexte(minutesDepuisMinuit(debut))}</b> ${titre}${niveau ? ` (${niveau})` : ""}${detail ? html`<span>${detail}</span>` : ""}</p>`;
/** Page 3 : la semaine type, un jour par colonne ; rien sans emploi du temps. @returns {string[]} */
function pageDeLaSemaine() {
  const jours = semaineType();
  if (!jours.length) return [];
  const titres = jours.map(([nom]) => html`<th>${majuscule(nom)}</th>`),
    colonnes = jours.map(([, plan]) => html`<td>${plan.map(activiteHtml)}</td>`);
  return [
    page(
      "La semaine type",
      html`<table class="pochetteSemaine"><thead><tr>${titres}</tr></thead><tbody><tr>${colonnes}</tr></tbody></table>`
    ),
  ];
}
/** Page 4 : le compte rendu, à remplir à la main. */
function pageDuCompteRendu() {
  const titres = ["Activité", "Faite", "En partie", "Pas faite", "Où nous en sommes"].map(
      titre => html`<th>${titre}</th>`
    ),
    ligne = html`<tr style="height:9mm"><td style="width:58mm"></td><td></td><td></td><td></td><td style="width:62mm"></td></tr>`;
  return page(
    "Compte rendu",
    html`<p>Date : ……………………………………  Remplaçant·e : ……………………………………………………</p>
      <table><thead><tr>${titres}</tr></thead><tbody>${Array.from({ length: LIGNES_DU_COMPTE_RENDU }, () => ligne)}</tbody></table>
      <h2>Absents et retards</h2><div class="pochetteCadre pochetteAbsents"></div>
      <h2>Message à l'enseignant</h2><div class="pochetteCadre pochetteMessage"></div>`
  );
}

/** La pochette du remplaçant : ouvrir (la fenêtre), imprimer. */
const Pochette = {
  /** Les pages, dans l'ordre. @returns {string[]} */
  pages() {
    return [pageDesReperes(), pageDesEleves(), ...pageDeLaSemaine(), pageDuCompteRendu()];
  },
  imprimer() {
    A4.imprimer("Pochette du remplaçant", this.pages(), { css: CSS_DE_LA_POCHETTE });
  },
  /** La fenêtre : ce que contient la pochette, où la ranger, Imprimer ou PDF. */
  ouvrir() {
    DialogueProtege.ouvrir(
      html`<h3>Pochette du remplaçant</h3>
        <p>Quatre pages A4, utiles sans ordinateur et sans code : les trois repères et votre mot, les élèves avec des cases à
        cocher, la semaine type, un compte rendu à remplir.</p>
        <p class="small">Elle contient les prénoms de vos élèves : rangez-la avec les PAI et détruisez-la en fin d'année.</p>
        <div class="boutonsDialogue"><button class="btn" data-annuler>Fermer</button><span style="flex:1"></span>\
<button class="btn" data-pdf>${svg("pdf")} PDF</button>\
<button class="btn actionPrincipale" data-imp>${svg("imprimer")} Imprimer</button></div>`,
      (dialogue, fermer) => {
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        const imprimer = elementExige("[data-imp]", dialogue);
        imprimer.onclick = () => this.imprimer();
        elementExige("[data-pdf]", dialogue).onclick = () => ExportPdf.enregistrer(imprimer, "Pochette du remplaçant");
      }
    );
  },
};

export { Pochette };
