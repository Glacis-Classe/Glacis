/* Effacer un élève : la question, avec tout ce qui va disparaître, puis l'effacement, et ce qui reste à regarder.
   Couche : fonctions (eleves/). Emploie effacement.js (les données), recherche-d-un-prenom.js (ce qui reste) et coeur/ ;
     employé par classe.js, qui lui confie la liste des élèves.
   Données : aucune à lui ; classe.js écrit la liste des élèves.
   Accroches : annonce « eleve:efface » (le prénom), une fois l'élève effacé partout, et l'écoute en dernier : la vue affichée se
     redessine.
   Pourquoi ainsi : un effacement ne se défait pas. L'enseignant lit donc d'abord ce qui part, et la fenêtre reste ouverte
     jusqu'à la fin : c'est là que se dit un échec, avec de quoi recommencer. Un écran resté tel quel montrerait encore l'élève,
     et l'enregistrerait de nouveau : les fenêtres se ferment toutes et la vue affichée se redessine, sans que ce module ait à
     les connaître. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { autreFenetreOuverte } from "../coeur/autres-fenetres.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { DroitsAcces } from "../coeur/droits-acces.js";
import { EcransProteges } from "../coeur/ecrans-proteges.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { rendreVueActuelle } from "../coeur/vues.js";
import { donneesDuPrenom, effacerLesDonnees } from "./effacement.js";
import { inscription } from "./eleves-et-appel.js";
import { RechercheDUnPrenom } from "./recherche-d-un-prenom.js";

/** @typedef {import("./effacement.js").DonneesDUnEleve} DonneesDUnEleve */
/** @typedef {import("./effacement.js").JourneeTrouvee} JourneeTrouvee */
/** Ce que classe.js confie : enregistrer la liste des élèves, attendre la fin d'un prénom en train de changer, redessiner.
 *  @typedef {{enregistrerLaListe: (donnees: import("./eleves-et-appel.js").DonneesDesEleves) => void,
 *    aSonTour: (travail: () => Promise<void>) => Promise<void>, redessiner: () => void}} GestesDeLaClasse */

/** Le temps, en millisecondes, pendant lequel « Effacer pour toujours » reste éteint : le second clic d'un double-clic sur « Effacer… »
 *  répondrait à une question que personne n'a lue. */
const TEMPS_DE_LIRE = 700;
/** Une date AAAA-MM-JJ en toutes lettres. @param {string} date */
const dateEnLettres = date => dateTexte(dateDuTexte(date));
/** Des journées, comptées et situées : « 41 journées, du lundi 7 septembre 2026 au… ». @param {JourneeTrouvee[]} journees */
function journeesEnMots(journees) {
  const premiere = dateEnLettres(journees[0].date),
    derniere = dateEnLettres(/** @type {JourneeTrouvee} */ (journees.at(-1)).date);
  return journees.length === 1
    ? `1 journée, le ${premiere}`
    : `${journees.length} journées, du ${premiere} au ${derniere}`;
}
/** Ce qui empêche d'écrire en ce moment, ou « ». */
function empechement() {
  if (Store.lectureSeule) return "Ce dossier vient d'une version plus récente de Glacis : rien ne peut y être effacé.";
  if (Dossier.enAttente()) return "Le dossier de la classe n'est pas accessible en ce moment : rien n'a été effacé.";
  return "";
}

const AUTRE_FENETRE = "Glacis est aussi ouvert dans une autre fenêtre de cet ordinateur : fermez-la d'abord.";
/** Ce qu'il faut fermer avant d'effacer : Glacis sur un autre ordinateur, ou dans une autre fenêtre de celui-ci. @param {boolean} fenetre */
function aFermerDAbord(fenetre) {
  const autrePoste = Dossier.autrePoste();
  if (fenetre) return html`<p class="reglagesAlerte">${AUTRE_FENETRE}</p>`;
  return autrePoste
    ? html`<p class="reglagesAlerte">Glacis est ouvert sur « ${autrePoste.poste} » : fermez-le d'abord.</p>`
    : "";
}

/** La question. @param {string} prenom @param {DonneesDUnEleve} donnees @param {string} entree sa date d'entrée, AAAA-MM-JJ ; « » pour
 *  un prénom qui n'est plus dans la liste des élèves @param {boolean} autreFenetre Glacis est ouvert deux fois sur cet ordinateur
 *  @returns {string} HTML */
function questionHtml(prenom, { lieux, journees }, entree, autreFenetre) {
  const siennes = journees.filter(({ date }) => date >= entree),
    dAvant = journees.filter(({ date }) => date < entree),
    lieuxDesJours = [...new Set(siennes.flatMap(journee => journee.lieux))];
  const resultats = lieux.includes("Résultats")
    ? html`<li>Le classeur Excel des résultats est réécrit sans cet élève : fermez-le s'il est ouvert.</li>`
    : "";
  const avantLEntree = dAvant.length
    ? html`<p><label><input type="checkbox" id="effacerAvantLEntree"> Effacer aussi ${journeesEnMots(dAvant)}, avant son entrée
        (${dateEnLettres(entree)}). Laissez vide si un autre élève portait déjà ce prénom.</label></p>`
    : "";
  return html`<h3>Effacer « ${prenom} » partout ?</h3>
    <p>Glacis va effacer pour toujours, sans pouvoir y revenir :</p>
    <ul>
      ${entree ? html`<li>son prénom, ses dates et son niveau dans « Élèves de la classe »</li>` : ""}
      ${lieux.length ? html`<li>${lieux.join(", ")}</li>` : ""}
      ${siennes.length ? html`<li>${journeesEnMots(siennes)} (${lieuxDesJours.join(", ")})</li>` : ""}
      ${resultats}
    </ul>
    ${avantLEntree}
    <p class="small">Ses absences ne compteront plus dans les statistiques du registre. Vos phrases ne changent pas : Glacis vous
      montrera ensuite celles qui citent ce prénom, et les sauvegardes qui le contiennent encore. Les autres fenêtres de Glacis
      se ferment avant l'effacement.</p>
    ${aFermerDAbord(autreFenetre)}
    <p id="effacementEtat" role="status"></p>
    <div class="boutonsDialogue effacementBoutons"><button class="btn" data-annuler>Annuler</button><button class="btn danger" data-ok disabled>Effacer pour toujours</button></div>`;
}

/** Glacis s'est verrouillé pendant l'effacement : la suite attend le code. Sans prénom : la classe peut lire. */
const EFFACE_MAIS_VERROUILLE =
  "L'élève est effacé. Donnez le code, puis cherchez son prénom dans « Élèves de la classe » : Glacis vous montrera où il " +
  "est encore écrit.";

/** Effacer un élève : `declarerLaClasse` reçoit la liste des élèves, `demander` pose la question. */
const EffacerUnEleve = {
  /** @type {GestesDeLaClasse|null} */
  classe: null,
  /** classe.js confie sa liste. @param {GestesDeLaClasse} gestes */
  declarerLaClasse(gestes) {
    this.classe = gestes;
  },
  /** Montre ce qui va disparaître et demande confirmation. @param {string} prenom */
  async demander(prenom) {
    if (!DroitsAcces.enregistrable("eleves")) return Store.refuser("eleves"); // mode remplaçant
    const raison = empechement();
    if (raison) return toast(raison, "warn", 9000);
    /** @type {DonneesDUnEleve} */
    let donnees;
    try {
      donnees = await donneesDuPrenom(prenom);
    } catch (erreur) {
      return toast(`${/** @type {Error} */ (erreur).message} Rien n'a été effacé.`, "warn", 9000);
    }
    const connu = !!Store.get("eleves").dates?.[prenom],
      entree = connu ? inscription(prenom).entree : ""; // un prénom sans élève n'a pas de date d'entrée
    const question = questionHtml(prenom, donnees, entree, await autreFenetreOuverte());
    await DialogueProtege.ouvrir(question, (fenetre, fermer) => {
      elementExige("[data-annuler]", fenetre).onclick = () => fermer(null);
      const effacer = /** @type {HTMLButtonElement} */ (elementExige("[data-ok]", fenetre));
      setTimeout(() => (effacer.disabled = false), TEMPS_DE_LIRE);
      effacer.onclick = async () => {
        const tout = /** @type {HTMLInputElement|null} */ (fenetre.querySelector("#effacerAvantLEntree"))?.checked;
        await this.effacer(prenom, tout ? "" : entree, fenetre, fermer);
      };
      setTimeout(() => elementExige("[data-annuler]", fenetre).focus(), 30); // la réponse sans risque
    });
  },
  /** Efface, en disant où l'on en est ; un échec se lit dans la fenêtre, d'où l'on recommence.
   *  @param {string} prenom @param {string} depuis @param {HTMLElement} fenetre @param {(reponse: ?boolean) => void} fermer */
  async effacer(prenom, depuis, fenetre, fermer) {
    const classe = /** @type {GestesDeLaClasse} */ (this.classe),
      etat = elementExige("#effacementEtat", fenetre),
      boutons = /** @type {HTMLButtonElement[]} */ ([...fenetre.querySelectorAll("button, input")]);
    for (const bouton of boutons) bouton.disabled = true;
    etat.classList.remove("reglagesAlerte");
    try {
      if (await autreFenetreOuverte()) throw new Error(`${AUTRE_FENETRE} Rien n'a été effacé.`);
      EcransProteges.fermerLesFenetres(["classe"]);
      await classe.aSonTour(() =>
        effacerLesDonnees(prenom, {
          depuis,
          enregistrerLaListe: classe.enregistrerLaListe,
          suivre: etape => (etat.textContent = etape),
        })
      );
      Crochets.annoncer("eleve:efface", prenom);
      fermer(true);
      classe.redessiner();
      if (!Code.permet()) return toast(EFFACE_MAIS_VERROUILLE, "warn", 12000);
      RechercheDUnPrenom.ouvrir(prenom, { effacer: nom => this.demander(nom), effaceDepuis: depuis });
    } catch (erreur) {
      const message = /** @type {Error} */ (erreur).message;
      if (!fenetre.isConnected) toast(message, "warn", 12000); // la fenêtre a été fermée entre-temps
      etat.classList.add("reglagesAlerte");
      etat.textContent = message;
      for (const bouton of boutons) bouton.disabled = false;
      elementExige("[data-ok]", fenetre).textContent = "Recommencer";
      classe.redessiner();
    }
  },
};

/* en dernier, quand chaque module a oublié ce prénom ; les vues cachées se redessinent quand on y revient */
Crochets.sur("eleve:efface", () => rendreVueActuelle(), { ordre: 20 });

export { EffacerUnEleve };
