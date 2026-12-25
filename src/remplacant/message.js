/* Le message du remplaçant : ce que la journée a déjà noté, le message pour l'enseignant, et un mot pour le prochain
   remplaçant.
   Couche : fonctions (remplacant/). Emploie le socle, les élèves (le jour, les prénoms cités) et le compte rendu ; employé par
     le panneau du remplaçant (onglet « Message pour l'enseignant »).
   Données : écrit la section « messageRemplacant » du fichier du jour et le mot de relais (coeur/travail-remplacant.js).
   Accroches : aucune.
   Pourquoi ainsi : l'enseignant lit le premier texte sous son code ; le second reste ouvert à qui remplace le lendemain.
     Un prénom écrit dans le second se signale donc tout de suite. Les deux s'enregistrent à mesure qu'on écrit : un
     panneau fermé ou un autre onglet ouvert en fin de journée ne perd pas ce qui était écrit. */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { ecrireJour, jour } from "../eleves/eleves-et-appel.js";
import { prenomsCites } from "../eleves/prenoms-cites.js";
import { etatJournee } from "../journee/deroule.js";
import { activitesTenues, pastillesDesStatuts } from "./compte-rendu.js";

const EXEMPLE = "Ex. : dictée non faite ; un élève a eu mal au ventre l'après-midi ; les parents de … ont appelé.",
  EXEMPLE_DE_RELAIS = "La page où reprendre, le matériel sorti…",
  RELAIS_SANS_PRENOM = "Lisible par tous, donc sans prénom.";

/** Ce que la page dit du mot de relais : le ou les prénoms écrits, sinon le rappel. @param {string} texte */
function avisDuRelais(texte) {
  const cites = prenomsCites(texte);
  if (!cites.length) return RELAIS_SANS_PRENOM;
  return `${cites.join(", ")} : ce mot reste lisible par tous. Un prénom a sa place dans le message à l'enseignant.`;
}

/** Enregistre ce qui a changé dans les deux textes. @param {string} message @param {string} relais */
function enregistrer(message, relais) {
  if (message !== (jour().messageRemplacant || "")) ecrireJour({ messageRemplacant: message });
  if (relais !== relaisEnregistre()) TravailRemplacant.ecrireRelais(relais);
}
/** Le mot de relais enregistré (vide sans mot). */
const relaisEnregistre = () => TravailRemplacant.lire().relais?.texte || "";

/** L'onglet « Message pour l'enseignant ». @param {string} message @param {string} relais */
function messageHtml(message, relais) {
  const notees = pastillesDesStatuts(activitesTenues(maintenant(), jour())),
    fini = etatJournee().type === "apres",
    merci = html`<div class="remplacantFinDeJournee">La journée est terminée : merci ! Quelques mots pour l'enseignant ?</div>`,
    lecture = Prefs.lire().codeHash
      ? "L'enseignant l'ouvre à son retour, avec son code."
      : "L'enseignant le trouve à son retour et dans son rapport.";
  return html`${fini ? merci : ""}
    <div class="remplacantBilan">${notees.length ? notees : html`<span class="small">Les activités validées s'ajoutent ici toutes seules.</span>`}</div>
    <label class="remplacantZone"><b>${svg("message")} Pour l'enseignant</b><textarea id="remplacantMessage" rows="5"
      placeholder="${EXEMPLE}">${message}</textarea><small id="remplacantEtat">${message ? "Message déjà enregistré : vous pouvez le compléter." : lecture}</small></label>
    <label class="remplacantZone"><b>${svg("personne")} Pour le prochain remplaçant <em>(facultatif)</em></b><textarea id="remplacantRelais" rows="2"
      placeholder="${EXEMPLE_DE_RELAIS}">${relais}</textarea><small id="remplacantAvis" aria-live="polite"></small></label>
    <div class="boutonsDialogue"><button class="btn actionPrincipale" id="boutonEnregistrerMessage">${svg("coche")} Enregistrer le message</button></div>`;
}

/** Dessine l'onglet et branche ses champs. @param {HTMLElement} contenu */
function montrerLeMessage(contenu) {
  contenu.innerHTML = html`${messageHtml(jour().messageRemplacant || "", relaisEnregistre())}`;
  const champ = /** @type {HTMLTextAreaElement} */ (elementExige("#remplacantMessage", contenu)),
    champRelais = /** @type {HTMLTextAreaElement} */ (elementExige("#remplacantRelais", contenu)),
    avis = elementExige("#remplacantAvis", contenu),
    relire = () => {
      avis.textContent = avisDuRelais(champRelais.value);
      avis.classList.toggle("alerte", avis.textContent !== RELAIS_SANS_PRENOM);
    },
    /** Après chaque frappe : enregistre les deux textes, relit le mot de relais et dit que c'est gardé. */
    noter = () => {
      enregistrer(champ.value.trim(), champRelais.value.trim());
      relire();
      elementExige("#remplacantEtat", contenu).textContent = "Enregistré à mesure que vous écrivez.";
    };
  relire();
  champ.oninput = noter;
  champRelais.oninput = noter;
  elementExige("#boutonEnregistrerMessage", contenu).onclick = () => {
    noter();
    Store.vider();
    toast("Message enregistré pour l'enseignant. Merci !");
    Panneaux.fermer("remp");
  };
  setTimeout(() => {
    if (!contenu.contains(document.activeElement)) champ.focus(); // déjà dans l'autre champ : on n'y touche pas
  }, 50);
}

export { montrerLeMessage };
