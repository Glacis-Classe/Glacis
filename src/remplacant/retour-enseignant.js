/* « Pendant votre absence » : ce que l'enseignant trouve à son retour. Pour chaque jour de remplacement : ce qui est à
   reprendre (avec « Reporter »), ce qui n'a pas été noté, le message, l'appel, le programme changé.
   Couche : fonctions (remplacant/). Emploie le socle, le travail du remplaçant, le compte rendu, le cahier journal et le
     bilan de Préparer (Apres : lire un jour, reporter) ; employé par mode-remplacant.js.
   Données : lit les fichiers des jours de remplacement ; range un programme gardé dans le cahier journal (CahierJournal),
     et note que tout est vu (coeur/travail-remplacant.js).
   Accroches : le panneau « retour ».
   Pourquoi ainsi : avant, le message n'apparaissait que dans le bilan de la journée, où rien n'invitait à aller le lire.
     Rien n'est jamais effacé ici : « Tout est vu » retire seulement l'annonce, le bilan et le rapport gardent tout. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { toutRafraichir } from "../coeur/application.js";
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, majuscule } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { nomAvecNiveau } from "../journee/bilan-par-niveau.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { EdtDonnees, edtType, jourPrepare } from "../journee/edt-modele.js";
import { compteCommeFait, estAReprendre, signeDuStatut, statutDuBilan } from "../journee/statuts-du-bilan.js";
import { Apres } from "../preparer/apres-classe.js";
import { avecRetours } from "./arrivee.js";
import { activitesTenues, changementsDuProgramme } from "./compte-rendu.js";

/** @typedef {import("./compte-rendu.js").ActiviteTenue} ActiviteTenue */
/** @typedef {import("../eleves/eleves-et-appel.js").FichierDuJour} FichierDuJour */

/** Le bouton « Reporter » d'une activité, ou le jour où elle est déjà reportée. @param {ActiviteTenue} activite
 *  @param {string} [titre] le titre de l'activité, quand le bouton est seul à la nommer */
function reportHtml({ rang, entree }, titre) {
  if (!entree?.reporte) return html`<button class="btn" data-reporter="${rang}">${titre || "Reporter"}</button>`;
  const debut = titre ? `${titre}, reportée` : "Reportée";
  return html`<span class="retourReporte">${svg("coche")} ${debut} au ${dateTexte(dateDuTexte(entree.reporte.date))}</span>`;
}
/** Une activité à reprendre : son signe, son statut, la note du remplaçant et « Reporter ». @param {ActiviteTenue} activite */
function aReprendreHtml(activite) {
  const { creneau, entree } = activite,
    statut = statutDuBilan(entree?.statut),
    note = entree?.noteRemplacant ? ` : ${entree.noteRemplacant}` : "";
  return html`<li class="${statut?.cls}"><i>${signeDuStatut(entree?.statut)}</i><div><b>${nomAvecNiveau(creneau)}</b>
    <span>${statut?.nom}${note}</span></div>${reportHtml(activite)}</li>`;
}
/** Les notes laissées sur les autres activités ; rien s'il n'y en a pas. @param {ActiviteTenue[]} activites */
function notesHtml(activites) {
  if (!activites.length) return "";
  const lignes = activites.map(
    ({ creneau, entree }) => html`<li><b>${nomAvecNiveau(creneau)}</b> : ${entree?.noteRemplacant}</li>`
  );
  return html`<h3>Autres notes</h3><ul>${lignes}</ul>`;
}
/** Les activités sans statut, chacune avec son report ; rien s'il n'y en a pas. @param {ActiviteTenue[]} activites */
function videsHtml(activites) {
  if (!activites.length) return "";
  const boutons = activites.map(activite => reportHtml(activite, nomAvecNiveau(activite.creneau)));
  return html`<h3>Non notées</h3><p class="small">Le remplaçant n'a rien indiqué. Touchez celles à reporter.</p>
    <div class="retourVides">${boutons}</div>`;
}
/** Ce qui est à reprendre, les autres notes, et ce qui n'a pas été noté. @param {ActiviteTenue[]} activites */
function bilanHtml(activites) {
  const reprises = activites.filter(({ entree }) => estAReprendre(entree?.statut)),
    vides = activites.filter(({ entree }) => !entree?.statut),
    notes = activites.filter(({ entree }) => entree?.noteRemplacant && !estAReprendre(entree.statut)),
    faites = activites.filter(({ entree }) => compteCommeFait(entree?.statut)).length;
  const pluriel = faites > 1 ? "s" : "",
    aucune = html`<p class="small">Rien de signalé.</p>`;
  return html`<p class="retourCompte"><b>${faites}</b> activité${pluriel} faite${pluriel} sur ${activites.length}</p>
    <h3>À reprendre</h3>${reprises.length ? html`<ul class="retourListe">${reprises.map(aReprendreHtml)}</ul>` : aucune}
    ${notesHtml(notes)}${videsHtml(vides)}`;
}
/** Le message, sous enveloppe : un prénom peut y être écrit, il ne s'affiche donc que sur un geste.
 *  @param {string} [message] @param {boolean} [ouvert] */
function messageHtml(message, ouvert) {
  if (!message) return html`<section class="retourBloc"><h3>Message</h3><p>Aucun message.</p></section>`;
  if (ouvert)
    return html`<section class="retourBloc retourLettre"><h3>${svg("message")} Message</h3><p>${avecRetours(message)}</p></section>`;
  return html`<button class="retourBloc retourEnveloppe" data-lettre>${svg("message")}<b>Un message pour vous</b><small>Ouvrir l'enveloppe</small></button>`;
}
/** Les absents du jour. @param {FichierDuJour} donnees */
function appelHtml({ appel, absents }) {
  const noms = [...new Set([...(appel?.matin?.absents || absents || []), ...(appel?.apm?.absents || [])])];
  /** @type {MorceauHtml|string} */
  let texte = appel?.matin?.valide ? "Aucun absent." : "L'appel n'a pas été validé.";
  if (noms.length)
    texte = html`Absent${noms.length > 1 ? "s" : ""} : <b>${noms.join(", ")}</b>. Le motif reste à noter.`;
  return html`<section class="retourBloc"><h3>Appel</h3><p>${texte}</p></section>`;
}
/** Le programme changé par le remplaçant, à garder ou à défaire ; rien s'il n'y a pas touché. @param {string} jour AAAA-MM-JJ */
function programmeHtml(jour) {
  if (!TravailRemplacant.programme(jour)) return "";
  const prevu = Store.get("cj").jours?.[jour]?.plan || edtType(dateDuTexte(jour)) || [],
    { ajoutees, retirees, changees } = changementsDuProgramme(prevu, jourPrepare(jour)?.plan || []),
    ligne = (/** @type {string} */ nom, /** @type {string[]} */ titres) =>
      titres.length ? html`<p>${nom} : ${titres.map(titre => `« ${titre} »`).join(", ")}.</p>` : "";
  return html`<section class="retourBloc"><h3>Programme modifié</h3>${ligne("Ajouté", ajoutees)}${ligne("Retiré", retirees)}${ligne("Changé", changees)}
    <div class="retourGestes"><button class="btn" data-programme="garder">Garder la trace</button><button class="btn" data-programme="revenir">Revenir à mon programme</button></div></section>`;
}

const PENDANT_VOTRE_ABSENCE = declarerEcranProtege("Pendant votre absence", { fenetres: ["retour"] });

/** Le panneau « Pendant votre absence ». */
const RetourDeLEnseignant = {
  /** Le jour montré (AAAA-MM-JJ). */
  jour: "",
  lettreOuverte: false,
  /** @type {?HTMLElement} */
  corps: null,
  /** Ouvre le panneau sur le premier jour à revoir ; rien s'il n'y en a pas. Le remplaçant écrit à l'enseignant : ses notes
   *  et son message demandent le code. */
  async ouvrir() {
    const jours = TravailRemplacant.aRevoir();
    if (!jours.length || !(await Code.exiger(PENDANT_VOTRE_ABSENCE))) return;
    this.jour = jours[0];
    this.lettreOuverte = false;
    const fenetre = $("#panneau-retour");
    if (fenetre) {
      Panneaux.devant(fenetre);
      return this.rendre();
    }
    Panneaux.ouvrir(
      "retour",
      { titre: "Pendant votre absence", icone: "message", largeur: 72, h: 46 },
      (/** @type {HTMLElement} */ corps) => {
        this.corps = corps;
        this.rendre();
      }
    );
  },
  /** Dessine le jour montré : son bilan à gauche ; son message, son appel et son programme à droite. */
  async rendre() {
    const corps = this.corps,
      jours = TravailRemplacant.aRevoir();
    if (!corps?.isConnected) return;
    if (!jours.includes(this.jour)) this.jour = jours[0] || this.jour;
    const date = dateDuTexte(this.jour),
      donnees = await Apres.donneesJour(date),
      { relais } = TravailRemplacant.lire(),
      choix =
        jours.length > 1
          ? html`<div class="boutonsSegmentes" role="group" aria-label="Jours de remplacement">${jours.map(
              jour =>
                html`<button data-jour="${jour}" class="${jour === this.jour ? "on" : ""}" aria-pressed="${jour === this.jour}">${dateTexte(dateDuTexte(jour))}</button>`
            )}</div>`
          : "";
    corps.innerHTML = html`<div class="retourEnseignant">
      <header><h2>${majuscule(dateTexte(date))}</h2>${choix}</header>
      <div class="retourColonnes"><div>${bilanHtml(activitesTenues(date, donnees))}</div>
        <div>${messageHtml(donnees.messageRemplacant, this.lettreOuverte)}${appelHtml(donnees)}${programmeHtml(this.jour)}
          ${relais ? html`<section class="retourBloc"><h3>Mot laissé au prochain remplaçant</h3><p>${avecRetours(relais.texte)}</p></section>` : ""}</div></div>
      <div class="retourGestes"><button class="btn" data-bilan>${svg("crayon")} Compléter le bilan</button><button
        class="btn actionPrincipale" data-tout-est-vu>${svg("coche")} Tout est vu</button></div></div>`;
    this.brancher(corps, date);
  },
  /** @param {HTMLElement} corps @param {Date} date le jour montré */
  brancher(corps, date) {
    /** @param {string} selecteur @param {(bouton: HTMLElement) => unknown} faire */
    const surClic = (selecteur, faire) =>
      corps
        .querySelectorAll(selecteur)
        .forEach(/** @param {HTMLElement} bouton */ bouton => (bouton.onclick = () => faire(bouton)));
    surClic("[data-reporter]", async bouton => {
      await Apres.reporter(date, Number(bouton.dataset.reporter));
      this.rendre();
    });
    surClic("[data-lettre]", () => {
      this.lettreOuverte = true;
      this.rendre();
    });
    surClic("[data-jour]", bouton => {
      this.jour = bouton.dataset.jour || this.jour;
      this.lettreOuverte = false;
      this.rendre();
    });
    surClic("[data-programme]", bouton => {
      if (bouton.dataset.programme === "garder") this.garderLeProgramme();
      else this.revenirAuProgramme();
      this.rendre();
    });
    elementExige("[data-bilan]", corps).onclick = () => {
      Panneaux.fermer("retour");
      Apres.ouvrirBilan(date);
    };
    elementExige("[data-tout-est-vu]", corps).onclick = () => {
      Panneaux.fermer("retour");
      TravailRemplacant.toutEstVu();
      toutRafraichir();
    };
  },
  /** La journée changée devient celle du cahier journal : le bilan garde la trace de ce qui s'est passé. */
  garderLeProgramme() {
    const { plan = [], source = "" } = jourPrepare(this.jour) || {};
    CahierJournal.enregistrerJours({ [this.jour]: { plan, complet: true } }, source);
  },
  /** La journée prévue par l'enseignant reprend sa place. */
  revenirAuProgramme() {
    TravailRemplacant.ecrireProgramme(this.jour);
    EdtDonnees.annoncer({ jours: [this.jour] });
  },
};

export { RetourDeLEnseignant };
