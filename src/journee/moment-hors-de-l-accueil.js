/* L'activité en cours vue d'ailleurs que de l'Accueil : la pastille « en ce moment → ensuite » de la barre de menus, la
   sonde de l'emploi du temps pour l'assistant, et l'activité en cours que le minuteur et l'appel demandent au socle.
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js), l'avance de chaque niveau (avance-par-niveau.js), le plan
     du jour (edt-modele.js), le temps de l'activité (progression-activite.js), les widgets et le socle.
   Données : aucune ; lit la journée par le déroulé.
   Accroches : aucune ; déclare l'activité en cours au socle (Application.declarer : activite). rendu.js redessine la pastille.
   Pourquoi ainsi : ces trois lectures répondent à la même question, « quelle activité maintenant, et laquelle ensuite ? » ;
     quand les niveaux d'un cours double sont décalés, elles parlent toutes du moins avancé (activiteDuMoment). */
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Application } from "../coeur/application.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { maintenant, minutesDepuisMinuit, plage, texteDeLaDate } from "../coeur/temps.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { activiteDuMoment, activiteQuiSuit } from "./avance-par-niveau.js";
import { etatJournee, tempsActivite } from "./deroule.js";
import { matiereDe, periodesDu, semaineAB } from "./edt-modele.js";
import { aValider, finProche } from "./progression-activite.js";
import { Widgets } from "./widgets.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./progression-activite.js").TempsDeLActivite} TempsDeLActivite */

/** LA PASTILLE « en ce moment → ensuite », dans la barre de menus, avant les accès rapides (coeur/acces-rapides.css).
   Elle remplace la barre du bas (11 novembre 2026) : pendant la classe, sur tous les écrans, sauf l'Accueil
   quand il montre déjà le widget « En ce moment » ; masquée en dehors des heures de classe et en plein écran
   de travail (body.focus). Un clic ramène à l'Accueil.
 *  @param {EtatDeLaJournee} e */
function rendrePastille(e) {
  let pastille = $("#pastilleJour");
  if (!pastille) {
    pastille = el("button", { type: "button", id: "pastilleJour", class: "hidden" });
    pastille.onclick = () => afficherVue("journee");
    elementExige("#chipRemp").before(pastille);
    AccesRapides.suivre(pastille);
  }
  if (e.type !== "cours" || (vue === "journee" && Widgets.present("maintenant"))) {
    pastille.classList.add("hidden");
    return;
  }
  const creneau = activiteDuMoment(e),
    n = activiteQuiSuit(e),
    temps = e.debut ? tempsActivite(creneau, e.debut) : null;
  pastille.classList.toggle("bientot", !!temps && finProche(e, temps));
  const pastilleHtml = htmlPastille(e, creneau, n, temps);
  if (pastille._html !== String(pastilleHtml)) {
    pastille._html = String(pastilleHtml);
    pastille.innerHTML = html`${pastilleHtml}`;
    const texte = `${e.debut ? "Maintenant" : "À suivre"} : ${creneau.titre} (prévu ${plage(creneau)})${n ? ` · Ensuite : ${n.titre}` : ""}`;
    pastille.title = `${texte}. Un clic : retour à l'Accueil.`;
    pastille.setAttribute("aria-label", texte);
  }
  pastille.classList.remove("hidden");
}
/** Le contenu de la pastille : aperçu, activité en cours (ou à suivre), la suivante, la barre de temps.
 *  @param {EtatDeLaJournee} e @param {ActiviteDuJour} creneau l'activité en cours @param {ActiviteDuJour | undefined} n la suivante (aucune en fin de journée)
 *  @param {?TempsDeLActivite} temps null avant le début de l'activité */
function htmlPastille(e, creneau, n, temps) {
  const apercu = e.apercu ? html`<b class="pastilleApercu">${svg("oeil")}Aperçu</b>` : "",
    aSuivre = e.debut ? "" : html`<span>À suivre :</span>`,
    fleche = html`<span class="pastilleFleche">${svg("suivant")}</span>`,
    suite = n && html`${fleche}<span class="pastilleJourSuite">${n.titre}</span>`;
  return html`${apercu}${aSuivre}<b class="pastilleJourActivite">${creneau.titre}</b>${suite}${temps ? barrePastille(temps) : ""}`;
}
/** La petite barre de temps de la pastille, rouge quand le temps prévu est dépassé. @param {TempsDeLActivite} temps */
function barrePastille(temps) {
  const largeur = Math.min(100, (temps.ecoule / temps.prevu) * 100).toFixed(1);
  return html`<i class="pastilleJourBarre${temps.reste < 0 ? " depasse" : ""}"><i style="width:${largeur}%"></i></i>`;
}
/** SONDE DE L'EMPLOI DU TEMPS : point d'entrée pour l'assistant et les outils qui veulent savoir où en est la
   journée : activité en cours et suivante (titre, matière, niveau, lieu, intervenant, horaires), temps restant, avance
   ou retard sur l'horaire (en activités et en minutes), périodes particulières du jour, semaine A ou B, niveaux.
 *  @param {Date} [date] */
function sondeEmploiDuTemps(date) {
  const e = /** @type {EtatDeLaJournee} */ (etatJournee(date)),
    j = e.jour || maintenant(),
    resultat = {
      type: e.type,
      jour: texteDeLaDate(j),
      niveaux: niveauxClasse(),
      semaine: semaineAB(j),
      periodes: periodesDu(j).map(periode => periode.nom),
    };
  if (e.type !== "cours") return resultat;
  const creneau = activiteDuMoment(e),
    n = activiteQuiSuit(e),
    temps = tempsActivite(creneau, e.debut),
    /** Écrit la fiche de l'activité. @param {ActiviteDuJour|undefined} x */
    fiche = (/** @type {ActiviteDuJour|undefined} */ x) =>
      x && {
        titre: x.titre,
        matiere: matiereDe(x),
        type: x.type,
        niveau: x.niveau || null,
        lieu: x.lieu || null,
        intervenant: x.intervenant || null,
        debut: x.debut,
        fin: x.fin,
        periode: x.variante || null,
      };
  const minutes = (date || maintenant()).getHours() * 60 + (date || maintenant()).getMinutes();
  return {
    ...resultat,
    activite: fiche(creneau),
    ensuite: fiche(n) || null,
    commencee: !!e.debut,
    reste: Math.round(temps.reste),
    force: e.force,
    avance: e.i - e.rangHoraire,
    aValider: aValider(e),
    retard: e.debut
      ? Math.max(0, Math.round(minutes - minutesDepuisMinuit(creneau.fin)))
      : Math.max(0, Math.round(minutes - minutesDepuisMinuit(creneau.debut))),
  };
}
/** L'activité en cours, la suivante et le temps qui reste, ou null hors d'une activité. @returns {{creneau: object, suivant: object|undefined, reste: number}|null} */
function creneauCourant() {
  const e = etatJournee();
  if (e.type !== "cours") return null;
  const creneau = activiteDuMoment(e);
  return { creneau, suivant: activiteQuiSuit(e), reste: tempsActivite(creneau, e.debut).reste };
}

Application.declarer({ activite: creneauCourant });

export { rendrePastille, sondeEmploiDuTemps, creneauCourant };
