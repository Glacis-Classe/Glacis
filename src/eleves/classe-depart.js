/* Le départ d'un élève : la fenêtre « Retirer de la classe » et la date qu'elle propose, son dernier jour de présence.
   Couche : fonctions (eleves/), partie du panneau de classe.js. Emploie coeur/ (stockage, dialogues), calendrier/,
     eleves-et-appel.js (jours de classe d'un élève) et appel.js (appelDe : l'appel d'un jour).
   Données : n'écrit rien ; lit les fichiers des jours (suivi/AAAA-MM-JJ.json, section « appel »).
   Accroches : aucune.
   Pourquoi ainsi : la date de sortie compte dans les statistiques du registre. On retire souvent un élève quelques jours
     après son départ, noté absent entre-temps : l'appel dit mieux que la date du jour quand il est venu pour la
     dernière fois. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { appelDe } from "./appel.js";
import { inscription, joursDeClasseDeLEleve } from "./eleves-et-appel.js";

/** @typedef {import("./eleves-et-appel.js").FichierDuJour} FichierDuJour */

/** Vrai si l'appel de ce jour, validé, dit l'élève présent au moins une demi-journée. Un jour illisible ne le dit pas.
 *  @param {string} nom @param {string} cle « jour:AAAA-MM-JJ » */
async function presentCeJour(nom, cle) {
  try {
    const jourLu = /** @type {?FichierDuJour} */ (await Store.regarderCle(cle)),
      { matin, apm } = appelDe(/** @type {FichierDuJour} */ (jourLu));
    return [matin, apm].some(demi => !!demi?.valide && !demi.absents.includes(nom));
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "date de sortie : " + cle);
    return false;
  }
}

/** Le dernier jour où l'élève est venu d'après l'appel ; sans appel, le dernier jour de classe.
 *  @param {string} nom @returns {Promise<{date: string, selonLAppel: boolean}>} */
async function dernierJourDePresence(nom) {
  const aujourdhui = texteDeLaDate(maintenant()),
    jours = joursDeClasseDeLEleve(nom, inscription(nom).entree, aujourdhui).reverse(),
    enregistres = new Set(await Store.clesDesJours().catch(() => []));
  for (const date of jours)
    if (enregistres.has("jour:" + date) && (await presentCeJour(nom, "jour:" + date)))
      return { date, selonLAppel: true };
  return { date: jours[0] || aujourdhui, selonLAppel: false };
}

/** Demande le dernier jour de l'élève dans la classe. @param {string} nom
 *  @returns {Promise<?string>} AAAA-MM-JJ, ou null si l'on renonce */
async function demanderLeDernierJour(nom) {
  const { date, selonLAppel } = await dernierJourDePresence(nom),
    jour = dateTexte(dateDuTexte(date));
  const origine = selonLAppel
    ? `D'après l'appel, ${nom} est venu·e pour la dernière fois le ${jour}.`
    : `L'appel ne dit pas quand ${nom} est venu·e pour la dernière fois : Glacis propose le dernier jour de classe.`;
  return DialogueProtege.ouvrir(
    html`<h3>Retirer ${nom} de la classe</h3>
      <p class="small">Son historique (appel, métiers, cantine, rapports) est conservé ; ${nom} apparaît dans « Anciens élèves ».</p>
      <p><label>Dernier jour dans la classe <input type="date" id="dernierJourDeLEleve" value="${date}"></label></p>
      <p class="small">${origine}</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Retirer</button></div>`,
    (fenetre, fermer) => {
      const champ = /** @type {HTMLInputElement} */ (elementExige("#dernierJourDeLEleve", fenetre)),
        retirer = /** @type {HTMLButtonElement} */ (elementExige("[data-ok]", fenetre));
      champ.oninput = () => (retirer.disabled = !champ.value); // une date effacée ou incomplète
      elementExige("[data-annuler]", fenetre).onclick = () => fermer(null);
      retirer.onclick = () => fermer(champ.value);
      retirer.focus();
    }
  );
}

export { dernierJourDePresence, demanderLeDernierJour };
