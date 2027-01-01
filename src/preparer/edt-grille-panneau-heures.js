/* Grille horaire de Préparer, le panneau d'une activité ou d'une pause : quand ses deux heures, Début et Fin, s'enregistrent,
   et ce que devient une heure refusée.
   Couche : fonctions (preparer/). Une fonction libre, employée par edt-grille-panneau-actions.js et edt-grille-bandes.js, qui
     donnent de quoi enregistrer ; prévient edt-grille-panneau-curseur.js, qui retient les dessins.
   Données : aucune en propre.
   Accroches : aucune ; écoute dans toute la page le prochain champ ou bouton choisi, tant qu'une heure refusée est affichée.
   Pourquoi ainsi : au clavier, le navigateur annonce « change » dès que l'heure est complète (08:04 après le 4), et
     l'enregistrement, qui redessine le panneau, couperait la saisie. Et reculer une activité passe souvent par un début plus
     tard que la fin : remis trop tôt à sa valeur, il laisserait la fin choisie ensuite s'enregistrer avec l'ancien début. */
import { toast } from "../coeur/messages.js";
import { elementExige } from "../coeur/page.js";
import { minutesDepuisMinuit } from "../coeur/temps.js";
import { noterLHeureEnregistree, noterLHeureRefusee } from "./edt-grille-panneau-curseur.js";

/** Ce que le panneau sait faire de ses deux heures : les enregistrer (jamais une fin avant le début), ou dire celles qui le sont.
 *  @typedef {{debut: string, fin: string}} DeuxHeures
 *  @typedef {{enregistrer: (tapees: DeuxHeures) => void, connues: () => DeuxHeures}} GestesDesHeures */

/** Les heures s'enregistrent en quittant les deux champs, ou par Entrée, qui garde le curseur (la suite de la frappe partirait
 *  en raccourcis) ; choisies à la souris ou dans la roue de l'iPad (champ qui n'a plus la main), tout de suite. Une heure
 *  refusée reste affichée, et le dit, jusqu'au prochain champ ou bouton choisi : l'heure enregistrée revient alors.
 *  @param {HTMLElement} panneau @param {GestesDesHeures} gestes */
function brancherLesHeures(panneau, { enregistrer, connues }) {
  const boite = /** @type {HTMLElement} */ (elementExige(".grilleChampHeures", panneau)),
    debut = /** @type {HTMLInputElement} */ (elementExige("#grilleDebut", boite)),
    fin = /** @type {HTMLInputElement} */ (elementExige("#grilleFin", boite));
  let attente = false,
    refusDejaDit = "";
  /** @param {boolean} ailleurs on a choisi un autre champ ou un autre bouton */
  const essayer = ailleurs => {
    const tapees = { debut: debut.value, fin: fin.value },
      completes = !!tapees.debut && !!tapees.fin,
      justes = completes && minutesDepuisMinuit(tapees.fin) > minutesDepuisMinuit(tapees.debut),
      heures = `${tapees.debut} ${tapees.fin}`;
    if (completes && !justes && heures !== refusDejaDit)
      toast("L'heure de fin doit être après l'heure de début.", "warn");
    refusDejaDit = ailleurs ? "" : heures;
    attente = !justes && !ailleurs;
    if (justes) enregistrer(tapees);
    else if (ailleurs) ({ debut: debut.value, fin: fin.value } = connues());
    noterLHeureRefusee(attente ? boite : null);
  };
  /* Chrome lâche un instant la main en passant des heures aux minutes (au moment même de « change ») : on regarde où elle
     est juste après */
  const ensuite = () =>
    setTimeout(() => {
      const { activeElement: choisi, body } = document;
      if (!attente || !boite.isConnected || boite.contains(choisi)) return;
      // le bouton « OK » du message qui vient de refuser l'heure : l'autre heure reste à choisir
      if (!choisi?.closest("#toasts")) essayer(!!choisi && choisi !== body);
      if (!attente) return;
      document.addEventListener("focusin", ensuite, { once: true });
      document.addEventListener("click", avantUnBouton, true);
    }, 0);
  /* dans Safari, un bouton touché ne prend pas la main : l'heure enregistrée revient avant que le bouton agisse */
  const avantUnBouton = (/** @type {MouseEvent} */ { target: touche }) => {
    if (!attente || !boite.isConnected) return document.removeEventListener("click", avantUnBouton, true);
    const bouton = touche instanceof Element && touche.closest("button, label, a");
    if (bouton && !bouton.closest("#toasts") && !boite.contains(bouton)) essayer(true);
  };
  boite.addEventListener("change", () => {
    attente = true;
    ensuite();
  });
  boite.addEventListener("focusout", ensuite);
  boite.addEventListener("keydown", evenement => {
    const champ = [debut, fin].find(heure => heure === evenement.target);
    if (evenement.key !== "Enter" || !champ) return;
    evenement.preventDefault();
    noterLHeureEnregistree(champ);
    essayer(false);
  });
}

export { brancherLesHeures };
