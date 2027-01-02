/* Édition « Remplaçant » : la même page que la classe, sans données de classe (EDITION, coeur/edition.js) : pas d'appel, pas de
   cantine, ni Préparer ni Résultats ; une journée simplifiée (programme du jour) ; et le choix « Je suis remplaçant·e » de l'accueil.
   Couche : fonctions (remplacant/). Emploie le socle (Edition, Dialogue, Store, Crochets, démarrage), eleves/ (classe, tirage,
     métiers), journee/edt-modele.js (le programme du jour), entete/rappels.js (remise à zéro) et mode-remplacant.js.
   Données : écrit les prénoms (Classe.enregistrer), le programme du jour (EdtDonnees.enregistrerCj et enregistrerEdt), le tirage,
     les métiers et les rappels (« Nouvelle classe » les remet à leur valeur de départ) ; garde « accueil déjà montré » pour
     la session (sessionStorage « mcrAccueil »). La journée type du remplaçant (EditionRemp.EDT) est la valeur de départ de l'emploi
     du temps de cette édition (changerDefaut).
   Accroches : Crochets.sur « journee:rendu » (message de fin de journée) ; quand l'édition est active, ce module change la page à son
     chargement (classe `editionRemp`, titre, boutons « Programme du jour », « Nouvelle classe » et « Prénoms », visites de
     l'appel, du message, de Préparer et des Résultats retirées). Appelé par demarrage/ (EditionRemp.choisir, EditionRemp.actif)
     et accompagnement/reglages.js.
   Pourquoi ainsi : depuis le 12 novembre 2026, ce n'est plus un fichier à part : la page est la même, l'édition se décide au
     démarrage (coeur/edition.js). Depuis le 22 novembre 2026, l'édition Remplaçant est mise de côté pour la 6.0
     (REMPLACANT_DISPONIBLE à faux) : « Je suis remplaçant·e » ouvre alors le mode remplaçant de la classe (mode-remplacant.js). */
import { AppliBureau } from "../coeur/appli-bureau.js";
import { demarre, toutRafraichir } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Edition, EDITION, REMPLACANT_DISPONIBLE } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { changerDefaut, DEFAUTS, Store } from "../coeur/stockage.js";
import { retirerVisite } from "../coeur/visites.js";
import { Classe } from "../eleves/classe.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { Metiers } from "../eleves/metiers.js";
import { Tirage } from "../eleves/tirage.js";
import { Rappels } from "../entete/rappels.js";
import { EdtDonnees } from "../journee/edt-modele.js";
import { HISTOIRE_GEOGRAPHIE, SCIENCES } from "../journee/matieres-des-programmes.js";
import { Remplacant } from "./mode-remplacant.js";

/* l'accueil de l'édition Remplaçant : aucune donnée de classe dans cette page */
const SANS_DONNEES_DE_CLASSE =
  "elle ne contient aucune donnée de classe. Tout ce que vous tapez reste sur cet ordinateur (ou dans le dossier " +
  "« Données » de la clé, si vous le choisissez dans Réglages).";
/* les deux choix de « Je suis remplaçant·e » sur une page sans classe */
const CHOIX_MODE_DE_LA_CLASSE = "Mode remplaçant de la classe : la journée, la notice et les outils de l'enseignant·e.";
const CHOIX_VERSION_REMPLACANT =
  "Version remplaçant, sans données de classe : vos prénoms, programmes et réglages restent à part, sur cet " +
  "ordinateur ou dans le dossier de votre choix.";
/** L'édition « Remplaçant » : `EditionRemp.actif` dit si la page est cette édition ; `choisir()` traite le bouton «
 *  Je suis remplaçant·e » ; `accueil()` demande les prénoms ; `nouvelleClasse()` remet la classe à zéro ; `EDT` est
 *  la journée type du remplaçant. */
const EditionRemp = {
  actif: EDITION === "remplacant",
  EDT: (() => {
    /** @param {string} debut @param {string} fin @param {string} titre @param {string} type @param {string} detail */
    const creneau = (debut, fin, titre, type, detail) => ({ debut, fin, titre, type, detail });
    /** La journée type de l'édition Remplaçant : treize créneaux de 8 h 30 à 16 h 30, les mêmes chaque jour, sauf l'un.
     *  @param {import("../journee/edt-modele.js").CreneauDuPlan} decouverte celui de 14 h 10 : les sciences un jour, l'histoire et la géographie le suivant */
    const journeeType = decouverte => [
      creneau("08:30", "08:50", "Accueil et rituels", "rituel", "Date, calendrier, mot du jour"),
      creneau("08:50", "09:50", "Lecture", "francais", "Code, déchiffrage, lecture"),
      creneau("09:50", "10:10", "Écriture", "francais", "Geste d'écriture, copie"),
      creneau("10:10", "10:30", "Récréation", "pause", ""),
      creneau("10:30", "11:20", "Mathématiques", "maths", "Nombres, calcul, problèmes"),
      creneau("11:20", "11:45", "Dictée et vocabulaire", "francais", "Dictée sur ardoise, mots du jour"),
      creneau("11:45", "13:45", "Pause de midi", "pause", ""),
      creneau("13:45", "14:10", "Lecture d'album", "francais", "Compréhension, lecture offerte"),
      decouverte,
      creneau("14:55", "15:30", "Arts et musique", "arts", "Arts plastiques, chant"),
      creneau("15:30", "15:45", "Récréation", "pause", ""),
      creneau("15:45", "16:20", "EPS", "eps", "Jeux collectifs, motricité"),
      creneau("16:20", "16:30", "Bilan de la journée", "rituel", "Rangement, cahier de liaison"),
    ];
    const sciences = () => journeeType(creneau("14:10", "14:55", "Sciences", SCIENCES, "Vivant, matière, objets")),
      histoire = () =>
        journeeType(
          creneau("14:10", "14:55", "Espace et temps", HISTOIRE_GEOGRAPHIE, "Calendrier, frise, plan, carte")
        );
    return { jours: { lundi: sciences(), mardi: histoire(), jeudi: sciences(), vendredi: histoire() } };
  })(),
  /** Le dialogue de bienvenue de l'édition Remplaçant : il demande les prénoms des élèves (facultatif) et les
   *  enregistre. Une fois par session, sauf si « force » est vrai. */
  /** @param {boolean} [force] */
  async accueil(force) {
    if (!force && (eleves().length || sessionStorage.getItem("mcrAccueil"))) return;
    try {
      sessionStorage.setItem("mcrAccueil", "1");
    } catch {
      // stockage de session refusé (navigation privée stricte) : l'accueil reviendra simplement à la prochaine page
    }
    const reponse = await Dialogue.ouvrir(
      html`<h3>Bienvenue !</h3>
      <p>Cette version de <b>Glacis</b> est faite pour les <b>remplacements</b> : ${SANS_DONNEES_DE_CLASSE}</p>
      <label><b>Prénoms des élèves</b> (facultatif : pour le tirage au sort et les groupes)<br><textarea
        id="champPrenomsRemplacant" rows="7" style="width:100%" placeholder="Un prénom par ligne, ou séparés par des virgules">${eleves().join("\n")}</textarea></label>
      <p class="small">Le programme de la journée : onglet Accueil, bouton « Programme du jour ». Un cahier journal Word (.docx) peut y être importé.</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Plus tard</button><button class="btn actionPrincipale" data-ok>Commencer</button></div>`,
      /** @param {HTMLElement} dialogue @param {import("../coeur/dialogues.js").FermetureDeDialogue<string>} fermer */
      (dialogue, fermer) => {
        dialogue.addEventListener("keydown", /** @param {Event} evenement */ evenement => evenement.stopPropagation());
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () =>
          fermer(elementExige("#champPrenomsRemplacant", dialogue).value);
      }
    );
    if (reponse == null) return;
    const liste = [
      ...new Set(
        reponse
          .split(/[\n,;]+/)
          .map(/** @param {string} prenom */ prenom => prenom.trim())
          .filter(Boolean)
      ),
    ];
    const classe = structuredClone(Store.get("eleves"));
    classe.liste = liste;
    classe.horsTirage = (classe.horsTirage || []).filter(
      /** @param {string} prenom */ prenom => liste.includes(prenom)
    );
    Classe.enregistrer(classe);
    toutRafraichir();
    if (liste.length) toast(`${liste.length} élève${liste.length > 1 ? "s" : ""} dans la classe.`);
  },
  /* « Je suis remplaçant·e », sur l'accueil. Avec une classe dans la page : le mode remplaçant de cette classe
     (remplacant/mode-remplacant.js). Sans classe (page neuve, ou copie du remplaçant) : on demande, car la même page
     sert aussi aux remplaçants pour leurs propres remplacements (édition remplaçant, données à part). */
  async choisir() {
    if (this.actif || !REMPLACANT_DISPONIBLE || AppliBureau.actif || eleves().length || Store.dir)
      return Remplacant.demarrer(); // édition Remplaçant hors 6.0 : le mode remplaçant de la classe seulement
    const reponse = await Dialogue.ouvrir(
      html`<h3>Je suis remplaçant·e</h3>
      <p>Cette page ne contient pas encore de classe.</p>
      <div class="editionChoix">
        <button class="btn" data-choix-fonctionnement="classe"><b>Je remplace dans cette classe</b><span
          >${CHOIX_MODE_DE_LA_CLASSE}</span></button>
        <button class="btn" data-choix-fonctionnement="remp"><b>J'utilise cette page pour mes remplacements</b><span
          >${CHOIX_VERSION_REMPLACANT}</span></button>
      </div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
      /** @param {HTMLElement} dialogue @param {import("../coeur/dialogues.js").FermetureDeDialogue<string>} fermer */
      (dialogue, fermer) => {
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        dialogue
          .querySelectorAll("[data-choix-fonctionnement]")
          .forEach(
            /** @param {HTMLElement} bouton */ bouton =>
              (bouton.onclick = () => fermer(bouton.dataset.choixFonctionnement))
          );
      }
    );
    if (reponse === "classe") Remplacant.demarrer();
    else if (reponse === "remp") Edition.changer("remplacant");
  },
  /** Efface la classe en cours (prénoms, programmes, tirages, métiers, rappels) après confirmation, pour un autre
   *  remplacement. */
  async nouvelleClasse() {
    if (
      !(await Dialogue.confirmer(
        "Nouvelle classe : effacer les prénoms, les programmes du jour, les tirages, les métiers et les rappels ? (Les documents et le thème sont gardés.)",
        { ok: "Nouvelle classe", danger: true }
      ))
    )
      return;
    Classe.enregistrer({ liste: [], horsTirage: [] });
    EdtDonnees.enregistrerCj(structuredClone(DEFAUTS.cj));
    Tirage.enregistrer(structuredClone(DEFAUTS.tirage));
    if (DEFAUTS.metiers) Metiers.enregistrer(structuredClone(DEFAUTS.metiers));
    if (DEFAUTS.rappels) Rappels.enregistrer(structuredClone(DEFAUTS.rappels));
    toutRafraichir();
    this.accueil(true);
  },
};
if (EditionRemp.actif) {
  document.body.classList.add("editionRemp");
  /* textes de la page pour le remplaçant (autrefois réécrits par la construction du fichier à part) */
  document.title = "Glacis – Remplaçant";
  {
    const titre = $("#start h1");
    if (titre && !titre.querySelector(".mentionRemplacant"))
      (titre.querySelector("small") || titre).insertAdjacentHTML(
        "beforeend",
        html` <span class="mentionRemplacant">remplaçant</span>`
      );
    const boutonDossier = $("#btnStartDossier");
    if (boutonDossier) boutonDossier.textContent = "Choisir le dossier « Données »";
  }
  changerDefaut("edt", EditionRemp.EDT);
  {
    const emploiDuTemps = Store.get("edt");
    if (!emploiDuTemps.remp && emploiDuTemps.source !== "xlsx")
      EdtDonnees.enregistrerEdt({ ...structuredClone(EditionRemp.EDT), remp: true });
  }
  for (const visite of ["appel", "message", "preparer", "resultats"]) retirerVisite(visite);
  /* journée simplifiée : on peut changer le programme du jour */
  {
    const boutonProgramme = $("#btnPlan");
    if (boutonProgramme) {
      boutonProgramme.classList.remove("hidden");
      boutonProgramme.innerHTML = html`${svg("crayonEdit", "iconeSvg iconeDansTexte")}Programme du jour`;
      boutonProgramme.title =
        "Écrire le programme de la journée (horaires, activités), ou importer un cahier journal Word";
    }
    const barre = $("#friseJournee .friseBas");
    if (barre) {
      const boutonClasse = el(
        "button",
        { class: "btn", id: "btnNvClasse", title: "Effacer les prénoms et le programme : pour une autre classe" },
        html`${svg("balai", "iconeSvg iconeDansTexte")}Nouvelle classe`
      );
      boutonClasse.onclick = () => EditionRemp.nouvelleClasse();
      barre.append(boutonClasse);
      const boutonPrenoms = el(
        "button",
        { class: "btn", id: "btnPrenoms", title: "Taper ou coller les prénoms des élèves" },
        html`Prénoms`
      );
      boutonPrenoms.onclick = () => EditionRemp.accueil(true);
      barre.append(boutonPrenoms);
    }
  }
  Crochets.sur(
    "journee:rendu",
    /** @param {{type: string, apercu?: boolean}} etat */ etat => {
      if (etat.type === "apres" && !etat.apercu)
        elementExige("#nowHint").innerHTML =
          html`<span class="small">Bonne fin de journée ! « ◀ Revenir à la dernière activité » si besoin.</span>`;
    }
  );
  /* au démarrage : l'accueil (prénoms) une fois par session */
  {
    const attente = setInterval(() => {
      if (typeof demarre !== "undefined" && demarre) {
        clearInterval(attente);
        setTimeout(() => EditionRemp.accueil(), 700);
      }
    }, 300);
  }
}

export { EditionRemp };
