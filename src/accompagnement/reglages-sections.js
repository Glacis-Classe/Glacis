/* Les Réglages, le HTML des sections : affichage, dossier, code, sauvegardes, remplaçant, à propos, réglages de la classe et du poste.
   Couche : haut (accompagnement/). Emploie le socle (préférences, stockage, version) et les écrans qu'il décrit ; employé par reglages.js.
   Données : aucune : ne fait que fabriquer du HTML (html`…`) d'après les préférences.
   Accroches : aucune.
   Pourquoi ainsi : sorti de reglages.js pour tenir sous 400 lignes de code ; le branchement des sections reste dans reglages.js. */

import { Raccourcis } from "./raccourcis.js";
import { htmlContact } from "./reglages.js";
import { ANNEE_CAL, ANNEE_CAL_CONNUE, Calendrier, CALENDRIERS } from "../calendrier/calendrier.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { Code } from "../coeur/code-protection.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { ModeLeger } from "../coeur/mode-leger.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { html } from "../coeur/page.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { VERSION_APPLI, VERSION_DATE } from "../coeur/version.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { EditionRemp } from "../remplacant/edition-remplacant.js";
import { Themes } from "../themes/themes-importes.js";

/** @typedef {import("../coeur/preferences.js").PreferencesDeLaClasse} PreferencesDeLaClasse */
/** La notice Word de la classe : son nom et sa date d'import. @typedef {{nom: string, date: string}} Notice */

/* Réglages › Affichage : projection contrastée, mode léger, mode TBI (les deux derniers pour ce poste seulement) */
function sectionAffichageHtml(/** @type {PreferencesDeLaClasse} */ preferences) {
  return html`<section data-tour="reglages.affichage"><h3>Affichage</h3>
          <label class="reglageProjection"><input type="checkbox" id="reglagesProjection"${preferences.projectionContrastee ? html` checked` : ""}> Projection contrastée</label>
          <p class="small">Renforce les textes et les contours et rend les fonds des fenêtres plus opaques pour le vidéoprojecteur. Le thème choisi est conservé.</p>
          <label class="reglageModeLeger"><input type="checkbox" id="reglagesLeger"${ModeLeger.actif() ? html` checked` : ""}> Mode léger (sur ce poste)</label>
          <p class="small">Pour un PC ancien ou peu puissant : sans flou ni reflets, ombres simplifiées, \
sans animations. \
Ce réglage ne concerne que cet ordinateur.${ModeLeger.modeste() ? html` <b>Conseillé ici</b> : ce PC semble peu puissant.` : ""}</p>
          <label class="reglageModeTableauInteractif"><input type="checkbox" id="reglagesModeTableauInteractif"${ModeTBI.actif() ? html` checked` : ""}> Mode TBI / ENI (sur ce poste)</label>
          <p class="small">Pour un tableau blanc interactif ou un écran numérique interactif : « Écrire » et « Effacer » au début du dock des Tableaux (l'écriture est gardée avec le tableau, \
comme ses éléments), et une pastille en bas à gauche pour écrire par-dessus les autres écrans (Rituels, \
applis, documents…). \
Ce réglage ne concerne que cet ordinateur.${ModeTBI.tactile() && !ModeTBI.actif() ? html` <b>Écran tactile détecté</b> sur ce poste.` : ""}</p>
        </section>`;
}
/* l'aide sous le dossier : quel dossier choisir (remplaçant ou classe), ou pourquoi ce navigateur ne le peut pas */
function aideDuDossierTexte() {
  if (!Dossier.supporte)
    return (
      "Ce navigateur ne permet pas d'enregistrer dans un dossier. " +
      "Utilisez Microsoft Edge, ou dans Brave activez « native file system API » dans brave://flags puis redémarrez."
    );
  if (EditionRemp.actif)
    return (
      "Choisissez un dossier pour vos documents et réglages, par exemple « Données » sur votre clé USB. " +
      "Ils y sont rangés, et seulement là."
    );
  return (
    "Choisissez le dossier « Glacis » qui contient ce logiciel, par exemple synchronisé par Nuage ou sur une clé USB. " +
    "Les données de la classe y sont rangées, et seulement là : le navigateur n'en garde pas de copie."
  );
}
/* Réglages › Dossier : l'état du dossier de la classe, le choisir ou le recharger */
function sectionDossierHtml() {
  return html`<section><h3>Dossier « Glacis »</h3>
          <div class="ligne"><span class="etatDossier${Store.dir ? " ok" : ""}">${Store.dir ? html`Connecté : ${Dossier.nom}` : "Non connecté"}</span>
            <button class="btn" id="reglagesDossier">${svg("dossier")} ${Store.dir ? "Changer de dossier" : "Choisir le dossier"}</button>
            ${Store.dir ? html`<button class="btn" id="reglagesRecharger">Recharger depuis le dossier</button>` : ""}</div>
          <p class="small">${aideDuDossierTexte()}</p>
        </section>`;
}
/* Réglages › Code de protection : ce qu'il protège, et comment le retirer en cas d'oubli */
function sectionCodeHtml() {
  const aideDuCode = Code.defini()
    ? "Un code protège les réglages, les notes, les rapports et la modification du calendrier. " +
      "Il se reverrouille après 30 minutes sans activité. Notez quelque part ce qui suit, au cas où vous l'oublieriez : " +
      "le code se retire depuis l'ordinateur, en ouvrant le fichier « " +
      DOSSIER_NOM +
      "/reglages/preferences.json » et en effaçant la ligne « codeHash »."
    : "Aucun code : tout le monde peut ouvrir les réglages, les notes et les rapports.";
  const boutonsDuCodeHtml = Code.defini()
    ? html`<button class="btn" id="reglagesCodeSupprimer">Supprimer le code</button>\
<button class="btn" id="reglagesVerrou">${svg("verrou", "iconeSvg iconeDansTexte")}Verrouiller maintenant</button>`
    : "";
  return html`<section><h3>Code de protection</h3>
          <p class="small" style="margin-top:0">${aideDuCode}</p>
          <div class="ligne"><button class="btn" id="reglagesCode">${Code.defini() ? "Changer le code" : "Définir un code"}</button>${boutonsDuCodeHtml}</div>
        </section>`;
}
/* les sauvegardes, dossier relié : la dernière, les documents inclus ou non, sauvegarder ou restaurer */
function sauvegardesDuDossierHtml(/** @type {PreferencesDeLaClasse} */ preferences) {
  const derniereHtml = preferences.derniereSauvegarde
    ? ` Dernière : ${dateTexte(new Date(preferences.derniereSauvegarde))}.`
    : "";
  return html`<p class="small" style="margin-top:0">Copie automatique de vos données chaque vendredi \
(et au moins une fois par semaine) dans « sauvegardes ». Les 8 dernières sont gardées.${derniereHtml}</p>
            ${htmlDocumentsSauvegardes()}
            <div class="ligne"><button class="btn" id="reglagesSauvegarde">Sauvegarder maintenant</button>\
<select id="reglagesListe"><option value="">Restaurer une sauvegarde…</option></select>\
<button class="btn" id="reglagesSauvegardeImporter" title="Une sauvegarde rangée ailleurs : clé USB, copie du dossier, autre \
ordinateur">${svg("importer")} Importer une sauvegarde…</button>\
<input type="file" id="reglagesSauvegardeDossier" class="hidden" webkitdirectory multiple></div>`;
}
/* Réglages › Sauvegardes : la dernière, les documents inclus ou non, sauvegarder ou restaurer (avec un dossier) */
function sectionSauvegardesHtml(/** @type {PreferencesDeLaClasse} */ preferences) {
  return html`<section><h3>Sauvegardes</h3>
          ${Store.dir ? sauvegardesDuDossierHtml(preferences) : html`<p class="small">Connectez le dossier « ${DOSSIER_NOM} » pour activer les sauvegardes.</p>`}
        </section>`;
}
/* Réglages › Pour le remplaçant : le mot de l'enseignant et la notice Word de la classe */
function sectionRemplacantHtml(/** @type {PreferencesDeLaClasse} */ preferences, /** @type {?Notice} */ notice) {
  const laNoticeHtml = notice
    ? html`Notice : ${notice.nom} (${dateTexte(new Date(notice.date))})`
    : "Votre notice Word, affichée dans l'onglet « Notice de la classe ».";
  return html`<section><h3>Pour le remplaçant</h3>
          <p class="small" style="margin-top:0">Affiché quand quelqu'un choisit « Je suis remplaçant·e » au démarrage : habitudes de la classe, élèves à besoins particuliers, contacts utiles…</p>
          <textarea id="reglagesMotRemplacant" rows="4" placeholder="Le mot de l'enseignant (court) : affiché en premier." \
style="width:100%;font-size:1rem;padding:.4rem .6rem;border:2px solid var(--line);border-radius:var(--rf-r-s)">${preferences.infosRemplacant || ""}</textarea>
          <div class="ligne" style="margin-top:.5rem">\
            <button class="btn" id="reglagesNotice">${svg("fichier")} ${notice ? "Remplacer la notice (.docx)…" : "Importer la notice (.docx)…"}</button>
            <span class="small">${laNoticeHtml}</span>
            ${notice ? html`<button class="btn" id="reglagesNoticeApercu">Aperçu</button>` : ""}<input type="file" id="reglagesNoticeEntree" accept=".docx" class="hidden"></div>
        </section>`;
}
/* l'édition de la page (hors application Windows) : en version remplaçant, de quoi l'utiliser pour sa classe */
function editionHtml() {
  if (AppliBureau.actif) return "";
  if (EditionRemp.actif)
    return html`<div class="ligne"><span class="small">Cette page est en <b>version remplaçant</b> : sans données de classe, \
vos réglages restent à part.</span><button class="btn" id="reglagesEdition" data-edition="classe">Utiliser pour ma propre classe</button></div>`;
  return html`<div class="ligne"><span class="small">La même page sert aussi aux remplaçants : « Je suis remplaçant·e », sur l'accueil.</span></div>`;
}
/* Réglages › À propos : auteur, licence, marque, version, calendrier, édition, crédits des composants */
function sectionAProposHtml() {
  const creditsDeLAppli = AppliBureau.creditsHtml();
  const numeroHtml = MiseAJour.libelle(VERSION_APPLI) !== VERSION_APPLI ? html` (n° ${VERSION_APPLI})` : "";
  const calendrierAVenirHtml = ANNEE_CAL_CONNUE
    ? ""
    : html` (le calendrier ${ANNEE_CAL} n'est pas encore intégré : une mise à jour l'apportera)`;
  return html`<section><h3>À propos</h3>
          <p style="margin:.2rem 0;font-size:1.1rem"><b>Glacis™ – Ma classe</b> a été conçu et créé par <b>Franck VARAULT</b>.</p>
          <p class="small">© 2026 Franck VARAULT. \
Logiciel libre sous licence <b>GNU GPL version 3 ou ultérieure</b> : chacun peut l'utiliser, l'étudier, \
le modifier et le redistribuer, \
à condition de garder le nom de l'auteur et de partager ses modifications sous la même licence. \
Fourni sans aucune garantie. Documentation et contenus : licence CC BY-SA 4.0.</p>
          <p class="small"><b>Glacis™</b> est une marque déposée de Franck VARAULT (INPI, n° 5323435). \
La licence ne donne aucun droit sur ce nom ni sur l'icône de Glacis : une version modifiée porte un autre nom et une autre icône, \
et garde ici la mention de l'auteur (termes additionnels de l'article 7 de la licence, \
fichier MARQUE.md du code source).</p>
          <p class="small">Version ${MiseAJour.libelle(VERSION_APPLI)}${numeroHtml} (${VERSION_DATE}) · \
calendrier ${Calendrier.data().annee || ""} zone B, jours fériés d'Alsace-Moselle inclus${calendrierAVenirHtml} \
; années connues : ${Object.keys(CALENDRIERS).join(", ")}.</p>
          ${editionHtml()}
          <p class="small">Police cursive Marelle © Ministère de l'Éducation nationale, L. Bourcellier, J. \
Fabreguettes et R. Wagner, sous licence SIL Open Font License 1.1. \
Police de lecture Glacis Lecture : version réduite et renommée de la police Andika © SIL International (SIL Open Font License 1.1). \
Lecteur PDF : pdf.js (Mozilla, licence Apache 2.0). Cartes : Natural Earth (domaine public), world-atlas, \
d3-geo, d3-array et topojson-client (Mike Bostock, ISC), datamaps (Mark DiMarco, \
MIT) ; contient des informations issues de world-countries, \
disponibles sous la licence Open Database License (ODbL) 1.0. Banque d'images : OpenMoji (CC BY-SA 4.0). \
Chiffres des pièces et billets : tracés de la police Glacis Lecture (OFL 1.1).${creditsDeLAppli}</p>
          <details id="reglagesLicences">\
<summary class="small">Licences des composants (textes complets)</summary>\
<pre class="small" style="white-space:pre-wrap;max-height:24rem;overflow:auto;margin:.4rem 0 0"></pre>\
</details></section>`;
}
/** Le contenu des Réglages, en deux morceaux mis bout à bout : la classe (thème, affichage, dossier, configuration, élèves,
   emploi du temps, code, sauvegardes), puis le poste et l'aide (sites, remplaçant, ce poste, visites, raccourcis, mises à
   jour, erreurs, à propos). */
function htmlReglagesClasse(/** @type {PreferencesDeLaClasse} */ preferences) {
  const themesHtml = Themes.html(preferences);
  return html`<div class="contenuDeReglages">
        ${themesHtml}
        ${sectionAffichageHtml(preferences)}
        ${sectionDossierHtml()}
        <section><h3>Configuration de la classe</h3><div id="reglagesConfiguration"></div></section>
        <section><h3>Élèves de la classe</h3>
          <div class="ligne">\
<button class="btn" id="reglagesClasse">${svg("eleves")} Modifier la liste des élèves…</button>\
<span class="small">${eleves().length} élèves : ajouter, renommer, changer l'ordre, retirer, \
tirage au sort et métiers.</span></div>
        </section>
        <section><h3>Emploi du temps et Excel</h3><div id="reglagesEmploiDuTemps"></div></section>
        ${sectionCodeHtml()}
        ${sectionSauvegardesHtml(preferences)}
        `;
}
/* La case « Inclure les documents » des sauvegardes : décochée au départ, car les documents (PDF, Word, images,
   classeurs) pèsent bien plus lourd que les données et huit sauvegardes sont gardées. */
function htmlDocumentsSauvegardes() {
  const inclus = Sauvegarde.documentsInclus();
  const reste = inclus
    ? "Les documents de l'enseignant y sont aussi copiés."
    : `Pour garder aussi les documents, cochez la case ou copiez le dossier « ${DOSSIER_NOM} ».`;
  return html`<p class="small">Les résultats, les préparations et les tableaux enregistrés sont toujours inclus. ${reste}</p>
            <label class="reglageSauvegardeDocuments">\
<input type="checkbox" id="reglagesSauvegardeDocuments"${inclus ? html` checked` : ""}> Inclure les documents (PDF, Word, images, \
classeurs Excel) : sauvegardes bien plus lourdes</label>`;
}
/** Le second morceau des Réglages : sites, remplaçant, ce poste, aide, mises à jour, erreurs, à propos. */
function htmlReglagesPoste(/** @type {PreferencesDeLaClasse} */ preferences) {
  const notice = preferences.notice;
  return html`<section><h3>Sites internet</h3><div id="reglagesSitesInternet"></div></section>
        ${sectionRemplacantHtml(preferences, notice)}
        <section><h3>Ce poste</h3>
          <div class="ligne"><input type="text" id="reglagesPoste" value="${Dossier.poste()}">\
<span class="small">Nom de cet ordinateur. \
Si « Glacis » est ouvert en même temps sur un autre ordinateur avec le même dossier, \
celui-ci prévient : « Glacis est peut-être ouvert sur … » (pour éviter les doublons dans le dossier synchronisé).</span>\
</div>
        </section>
        <section><h3>Visites guidées</h3>
          <div class="ligne">\
<button class="btn" id="reglagesTour">${svg("lectureMedia", "iconeSvg iconeDansTexte")}Voir les visites guidées</button>\
<span class="small">Les mêmes que dans le mode remplaçant : un pointeur animé présente chaque fonction.</span>\
</div>
        </section>
        <section><h3>Télécommande de présentation</h3>
          <p class="small" style="margin-top:0">Touche « suivant » : passer à l'activité suivante, \
tourner la page d'un PDF, carte suivante en Flash Maths, tirage au sort (panneau Élèves ouvert). \
Touche « précédent » : revenir en arrière.</p>
        </section>
        <section><h3>Raccourcis clavier</h3>
          ${Raccourcis.aide()}
        </section>
        <section><h3>Mises à jour</h3><div id="reglagesMisesAJour"></div></section>
        <section><h3>Journal des erreurs</h3><div id="reglagesErreurs"></div></section>
        ${sectionAProposHtml()}
        ${htmlContact()}</div>`;
}

export { htmlReglagesClasse, htmlReglagesPoste };
