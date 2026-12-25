/* Le compte rendu d'une journée de remplacement : où en est chaque activité, avec les notes laissées par le remplaçant.
   Couche : fonctions (remplacant/). Emploie le bilan par niveau et les statuts ; employé par le message
     du remplaçant (ce qui est déjà noté) et par « Pendant votre absence » (ce que l'enseignant trouve à son retour).
   Données : lit la section « deroule » du fichier du jour ; n'écrit rien.
   Accroches : aucune. */
import { html } from "../coeur/page.js";
import { bilanEnOrdre } from "../journee/bilan-par-niveau.js";
import { compterLesStatuts, signeDuStatut, STATUTS } from "../journee/statuts-du-bilan.js";

/** Une activité du jour, son rang parmi les activités à noter (activitesANoter : celui que « Reporter » attend) et ce que le
 *  bilan en dit. En cours double, une activité propre à un niveau le nomme (creneau.niveau).
 *  @typedef {{creneau: import("../journee/edt-modele.js").CreneauDuPlan, rang: number,
 *    entree: ?import("../journee/bilan-du-jour.js").EntreeDuJournal}} ActiviteTenue */

/** Les activités du jour (sans les récréations), à tous les niveaux, avec leur entrée du bilan. @param {Date} date
 *  @param {?import("../eleves/eleves-et-appel.js").FichierDuJour} [donnees] le fichier de ce jour @returns {ActiviteTenue[]} */
function activitesTenues(date, donnees) {
  return bilanEnOrdre(donnees?.deroule?.journal, date).map(({ creneau, numero, entree }) => ({
    creneau,
    rang: numero,
    entree,
  }));
}

/** Une pastille par statut employé : « 5 faites », « 1 en partie »… @param {ActiviteTenue[]} activites */
function pastillesDesStatuts(activites) {
  const compte = compterLesStatuts(activites.map(activite => activite.entree?.statut));
  return Object.entries(STATUTS)
    .filter(([cle]) => compte[cle])
    .map(
      ([cle, statut]) =>
        html`<span class="remplacantStatut ${statut.cls}"><i>${signeDuStatut(cle)}</i>${statut.decompte(compte[cle])}</span>`
    );
}

/** Ce que le remplaçant a changé au programme d'un jour : les titres ajoutés, retirés, et ceux dont l'heure ou le contenu
 *  diffère. Une activité se reconnaît à son identifiant, sinon à son titre.
 *  @param {import("../journee/edt-modele.js").CreneauDuPlan[]} avant le programme de l'enseignant
 *  @param {import("../journee/edt-modele.js").CreneauDuPlan[]} apres celui du remplaçant */
function changementsDuProgramme(avant, apres) {
  const contenu = (/** @type {object} */ creneau) => JSON.stringify({ ...creneau, id: undefined }),
    reste = [...avant],
    /** @type {{ajoutees: string[], retirees: string[], changees: string[]}} */
    changements = { ajoutees: [], retirees: [], changees: [] };
  for (const creneau of apres) {
    const rang = reste.findIndex(prevu =>
      creneau.id && prevu.id ? prevu.id === creneau.id : prevu.titre === creneau.titre
    );
    if (rang < 0) changements.ajoutees.push(creneau.titre);
    else if (contenu(reste.splice(rang, 1)[0]) !== contenu(creneau)) changements.changees.push(creneau.titre);
  }
  changements.retirees = reste.map(creneau => creneau.titre);
  return changements;
}

export { activitesTenues, pastillesDesStatuts, changementsDuProgramme };
