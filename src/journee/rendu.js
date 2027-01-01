/* L'Accueil : la barre de menus (date, heure, présents : rendreEntete) et la journée (« En ce moment », « Ensuite », le
   widget Journée : rendreJournee).
   Couche : fonctions (journee/), l'écran de la journée. Emploie les pièces des cartes (carte-moment.js), les activités
     du même moment (activites-du-moment.js), le temps de l'activité (progression-activite.js), le calage sur les lignes
     (lignage.js), le déroulé (deroule.js), le plan du jour (edt-modele.js), les colonnes d'un cours double
     (colonnes-du-moment.js), la pastille (moment-hors-de-l-accueil.js), les pièces jointes (pieces-jointes.js), l'appel et
     la cantine (eleves/) et le calendrier.
   Données : lit le jour de l'élève ; n'écrit rien.
   Accroches : émet « journee:rendu » (fin de rendreJournee : e = etatJournee()) ; écoute « edt:change » et « vue:affichee »
     (la pastille) ; déclare la vue « journee » (declarerVue), l'écran de la journée auprès du déroulé (EcranJournee.declarer) et un geste du socle
     (Application.declarer : entete).
   Pourquoi ainsi : l'appel et le calendrier demandent la barre de menus au socle (coeur/application.js) plutôt qu'à ce module, qu'ils importaient alors qu'il les importe ; dessinerJournee
     est coupée en étapes, dans le même ordre d'écriture dans la page. Le dessin des lignes du widget Journée et la carte
     en cours restent ici avec lieuTexte, que Préparer emploie : un module voisin qui l'emploierait formerait une boucle
     avec celui-ci. */
import { Calendrier } from "../calendrier/calendrier.js";
import { Application } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { dateCourte, dateTexte, JOURS, maintenant, majuscule, MOIS, plage, texteDeLaDate } from "../coeur/temps.js";
import { declarerVue, vue } from "../coeur/vues.js";
import { appelDe } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { absents, demiCourante, inscritLe, inscritsAuj, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { lieuTexte } from "./activites-du-moment.js";
import { activiteDuMoment } from "./avance-par-niveau.js";
import {
  activitesEnRetard,
  boutonMinuteur,
  boutonPrincipal,
  boutonsSecondaires,
  boutonToutValider,
  dessinerHorsClasse,
  etiquetteDuMoment,
  htmlEnMemeTemps,
  indicationHoraire,
  rendreCarte,
  rendreMaterielDuMoment,
  rendreSeanceDuMoment,
  seanceAMontrer,
  viderEnCeMoment,
} from "./carte-moment.js";
import {
  avancerLeTemps,
  colonnesDuMoment,
  etatDesColonnes,
  suivreLEnseignant,
  voiesDecalees,
  voiesDuMoment,
} from "./colonnes-du-moment.js";
import { Deroule, EcranJournee, etatJournee, indexHoraire } from "./deroule.js";
import { enMemeTemps } from "./edt-modele.js";
import { avancerLaPhase } from "./feuille-de-route.js";
import { dessinerLaJournee } from "./journee-affichee.js";
import { Lignage } from "./lignage.js";
import { rendrePastille } from "./moment-hors-de-l-accueil.js";
import { aValider, majProgression } from "./progression-activite.js";
import { annonceDuRelais, etatDuRelais, poserLeRelais } from "./relais.js";
import { avecLEnseignantMaintenant, rangDeLEtapeEnCours } from "./seance-suivie.js";
import { rendreSuiteDuMoment } from "./suite-du-moment.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").EntreeDuJournal} EntreeDuJournal */
/** @typedef {import("./colonne-d-un-niveau.js").VoieDuNiveau} VoieDuNiveau */
/** @typedef {import("./carte-moment.js").ZonesDuMoment} ZonesDuMoment */
/** @typedef {import("./carte-moment.js").ListeDuJour} ListeDuJour */
/** @typedef {import("../eleves/eleves-et-appel.js").AppelDuJour} AppelDuJour */

/** l'appel est attendu un jour d'école, pendant la classe (8 h 20 – 16 h 30), hors pause méridienne
 *  @param {Date} date @returns {boolean} */
function appelAttenduA(date) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const enClasse = minutes >= 8 * 60 + 20 && minutes <= 16 * 60 + 30,
    pauseMidi = minutes > 11 * 60 + 45 && minutes < 13 * 60 + 40;
  return Calendrier.estEcole(date) && enClasse && !pauseMidi;
}
/** « 3 absents », « 1 absent » @param {number} nombreAbsents */
const absentsTexte = nombreAbsents => `${nombreAbsents} absent${nombreAbsents > 1 ? "s" : ""}`;
/** le bouton des présents dans la barre de menus : présents, absents, un point si l'appel reste à valider
 *  @param {number} presents @param {number} nombreAbsents @param {boolean} resteAValider */
function htmlPuceAppel(presents, nombreAbsents, resteAValider) {
  const absentsHtml = nombreAbsents ? html` <span class="absentsDuJour">· ${absentsTexte(nombreAbsents)}</span>` : "",
    point = resteAValider ? html`<i class="pointAValider" title="Appel pas encore validé"></i>` : "";
  return html`${svg("presents")}<b>${presents}</b><span class="barreTexte"> présents</span>${absentsHtml}${point}`;
}
/** la bulle du bouton des présents @param {number} presents @param {number} nombreAbsents @param {boolean} resteAValider */
function bullePuceAppel(presents, nombreAbsents, resteAValider) {
  const absents = nombreAbsents ? `, ${absentsTexte(nombreAbsents)}` : "",
    aValider = resteAValider ? " · appel pas encore validé" : "";
  return `L'appel : ${presents} présent${presents > 1 ? "s" : ""}${absents}${aValider}`;
}
/** Redessine la barre de menus : date, heure, présents et absents (appel validé ou non), cantine. */
function rendreEntete() {
  const date = maintenant();
  /* barre de menus : la date courte (« Jeu. 5 nov. »), la date entière dans l'infobulle */
  const temps = dateTexte(date),
    courteHtml = dateCourte(date),
    champDate = /** @type {ElementDePage} */ ($("#date"));
  if (champDate._html !== courteHtml) {
    champDate._html = courteHtml;
    champDate.innerHTML = html`${html.brut(courteHtml)}`;
    Crochets.annoncer("zone:redessinee", "date");
    champDate.title = `${majuscule(temps)} · ouvrir les activités autour de la date`;
    champDate.setAttribute("aria-label", champDate.title);
  }
  elementExige("#dateTags").innerHTML = html`${Calendrier.tags(date).map(tag => Calendrier.tagHtml(tag))}`;
  elementExige("#horlogeBandeau").textContent = `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
  const n = inscritsAuj().length,
    nombreAbsents = absents().filter(absent => inscritLe(absent, texteDeLaDate(date))).length;
  const appel = /** @type {AppelDuJour} */ (appelDe(jour())),
    demiJournee = demiCourante(),
    valide = demiJournee === "apm" ? appel.apm?.valide : appel.matin.valide;
  const attendu = appelAttenduA(date),
    resteAValider = attendu && !valide;
  elementExige("#chipPresents").classList.toggle("todo", resteAValider);
  const puce = /** @type {ElementDePage} */ ($("#chipPresents")),
    presents = n - nombreAbsents,
    puceHtml = htmlPuceAppel(presents, nombreAbsents, resteAValider);
  if (puce._html !== String(puceHtml)) {
    puce._html = String(puceHtml);
    puce.innerHTML = html`${puceHtml}`;
    puce.title = bullePuceAppel(presents, nombreAbsents, resteAValider);
    puce.setAttribute("aria-label", puce.title);
  }
  Cantine.rendreChip();
}

let _sigJournee = "";
/** Fait redessiner la journée en entier au prochain rendu, même si rien ne semble avoir changé.
 *  Les autres modules appellent cette fonction au lieu d'écrire _sigJournee : un module ne peut pas modifier une
 *  variable qu'il importe (modules standard). */
function oublierDessinJournee() {
  _sigJournee = "";
}
/** la journée : seulement l'affichage, pendant et après la classe (le bilan et la préparation sont dans l'onglet Préparer) ;
   ensuite l'accroche « journee:rendu » (cases faites, aperçu, ressources, édition remplaçant)
 *  @param {boolean} [force] */
function rendreJournee(force) {
  const ecran = /** @type {ElementDePage} */ ($("#vueJournee"));
  if (ecran.classList.contains("modeApres")) {
    ecran.classList.remove("modeApres");
    force = true;
  }
  dessinerJournee(force);
  const e = etatJournee();
  if (e.type === "apres" && !e.apercu) {
    elementExige("#friseTitre").innerHTML = html`La journée du <span>${JOURS[maintenant().getDay()]}</span> est finie`;
    elementExige("#nowHint").innerHTML =
      html`<span class="small">Le bilan du jour et la préparation de demain se font dans l'onglet « Préparer ».</span>`;
  }
  Crochets.annoncer("journee:rendu", e);
  Lignage.caler($("#now"));
}
/** la journée sur l'Accueil : la carte « En ce moment » et ses boutons, « Ensuite », puis la liste des activités (widget
   Journée). Coupée en étapes : même ordre des écritures dans la page.
 *  @param {boolean} [force] */
function dessinerJournee(force) {
  const e = /** @type {EtatDeLaJournee} */ (etatJournee());
  const date = maintenant();
  const voies = voiesDuMoment(e),
    sig = signatureJournee(e, date, voies);
  if (!force && sig === _sigJournee) {
    majProgression(e);
    avancerLeTemps(voies);
    if (e.type === "cours") avancerLaPhase($("#nowDetail"), seanceAMontrer(e.plan[e.i], e));
    poserLeRelais($("#now .relaisDuMoment"), voies);
    rendrePastille(e);
    return;
  } // seule la barre de temps bouge
  _sigJournee = sig;
  const zones = viderEnCeMoment();
  const journee =
    e.type === "off" || e.type === "apres"
      ? dessinerHorsClasse(e, date, zones)
      : dessinerEnCours(e, date, zones, voies);
  elementExige("#friseTitre").innerHTML = html`${journee.titreFrise}`;
  dessinerLaJournee(e, journee);
  rendrePastille(e);
}
/** l'étape en cours de la séance de la classe, avec qui elle se fait, et sa fiche telle qu'elle est écrite
 *  @param {import("./seance-suivie.js").SeanceSuivie} seance */
const etatDeLaSeance = seance => [
  rangDeLEtapeEnCours(seance),
  avecLEnseignantMaintenant(seance),
  seance.fiche && [seance.fiche.id, seance.fiche.version],
];
/** ce qui change l'image de la journée (sinon, seule la barre de temps avance) @param {EtatDeLaJournee} e @param {Date} date
 *  @param {VoieDuNiveau[]} voies les colonnes des niveaux */
function signatureJournee(e, date, voies) {
  return JSON.stringify([
    e.type,
    e.i,
    e.rangHoraire,
    e.debut,
    e.avant,
    texteDeLaDate(date),
    e.plan?.length,
    e.jour && texteDeLaDate(e.jour),
    indexHoraire(e.plan || []),
    Deroule.etat().journal,
    aValider(e),
    Deroule.etat().etapes,
    Deroule.etat().presences,
    e.type === "cours" && [etatDeLaSeance(seanceAMontrer(e.plan[e.i], e)), etatDesColonnes(voies), etatDuRelais(voies)],
  ]);
}
/** pendant la classe : l'activité en cours, la suivante, les boutons, l'indication de l'horaire
 *  @param {EtatDeLaJournee} e @param {Date} date @param {ZonesDuMoment} zones @param {VoieDuNiveau[]} voies les colonnes
 *  des niveaux @returns {ListeDuJour} */
function dessinerEnCours(e, date, zones, voies) {
  const liste = e.plan;
  const journee = {
    liste,
    dListe: e.jour || date,
    titreFrise: html`<span>${majuscule(JOURS[date.getDay()])}</span> ${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]}`,
  };
  const creneau = liste[e.i],
    n = liste[e.i + 1];
  carteEnCeMoment(e, date, zones, voies);
  rendreSuiteDuMoment(e);
  if (voies.some(voie => voie.agit)) boutonsAuDessusDesColonnes(e, zones, voies);
  else {
    const aVal = !e.apercu && aValider(e);
    boutonsSecondaires(e, zones, liste);
    boutonPrincipal(e, zones, creneau, n, aVal);
    indicationHoraire(e, zones, liste, aVal);
  }
  majProgression(e);
  return journee;
}
/** en colonnes, chaque niveau a ses boutons (« Valider CP ») et son temps ; la carte garde le relais, le minuteur, « Tout valider »
   quand les niveaux sont ensemble, et « Tout est fait jusqu'ici » quand la classe a plus d'une activité de retard
 *  @param {EtatDeLaJournee} e @param {ZonesDuMoment} zones @param {VoieDuNiveau[]} voies */
function boutonsAuDessusDesColonnes(e, zones, voies) {
  const relais = annonceDuRelais(voies, suivreLEnseignant);
  if (relais) zones.boutons.append(relais);
  boutonMinuteur(e, zones);
  if (!voiesDecalees(voies)) boutonToutValider(zones);
  if (activitesEnRetard(e) > 1) indicationHoraire(e, zones, e.plan, false);
}
/** la carte « En ce moment » : titre, horaire et lieu, contenu (ou une colonne par niveau), activités en même temps,
   matériel, documents liés, différenciation
 *  @param {EtatDeLaJournee} e @param {Date} date @param {ZonesDuMoment} zones @param {VoieDuNiveau[]} voies */
function carteEnCeMoment(e, date, zones, voies) {
  const detail = zones.detail,
    creneau = e.plan[e.i],
    lieu = lieuTexte(creneau) ? html`<span class="lieuMaintenant"> · ${lieuTexte(creneau)}</span>` : "", // le lieu ne se coupe pas
    colonnes = colonnesDuMoment(voies);
  rendreCarte("now", creneau, etiquetteDuMoment(e));
  elementExige("#nowHeure").innerHTML = html`${plage(creneau)}${lieu}`;
  elementExige("#now").classList.toggle("momentDouble", !!colonnes);
  elementExige("#now").classList.toggle("momentDecale", voiesDecalees(voies));
  if (colonnes) {
    // plusieurs niveaux côte à côte : chaque colonne dit son activité ; le titre (carte en petit) dit les niveaux, ou, quand
    // ils sont décalés, l'activité du moins avancé, dont on lit alors le temps
    detail.append(colonnes);
    elementExige("#nowTitre").textContent = voiesDecalees(voies)
      ? activiteDuMoment(e).titre
      : niveauxClasse().join(" · ");
    elementExige("#iconeMaintenant").innerHTML = html`${svg("groupe")}`;
    Crochets.annoncer("zone:redessinee", "nowIc");
    elementExige("#iconeMaintenant").style.backgroundColor = "var(--accent)";
  } else {
    rendreSeanceDuMoment(creneau, e, detail);
    rendreMaterielDuMoment(creneau, elementExige("#ressourcesMaintenant"));
  }
  const pll = enMemeTemps(e.jour || date, creneau);
  if (pll.length) detail.append(el("div", { class: "blocParallele" }, htmlEnMemeTemps(pll, creneau)));
}
/* l'emploi du temps ou un jour préparé a changé (EdtDonnees, edt-modele.js) : la Journée et le bilan de Préparer (Apres) se
   redessinent. L'Accueil caché (on est dans Préparer) attend qu'on y revienne : seule la pastille se voit ailleurs. Le
   rapport du jour, s'il est ouvert, se met à jour quand l'Accueil se dessine (journee-faites.js) : l'Accueil se dessine */
Crochets.sur("edt:change", () => {
  oublierDessinJournee();
  /** @type {function(): void} */ (EcranJournee.oublierBilan)();
  if (vue === "journee" || panneauOuvert("rapportjour")) rendreJournee(true);
  else rendrePastille(etatJournee());
});

/* un autre écran s'ouvre : la pastille y prend sa place tout de suite. Ajoutée au battement suivant, elle resserrait après
   coup les onglets de la barre, sous le doigt qui les visait */
Crochets.sur("vue:affichee", nomVue => {
  if (nomVue !== "journee") rendrePastille(etatJournee());
});

declarerVue("journee", { rendre: () => rendreJournee(true) });
/* le déroulé, l'aperçu et le cahier journal font redessiner la journée (journee/deroule.js : EcranJournee) ; la barre de
   menus (date, présents), que l'appel et le calendrier demandent, passe par le
   socle (coeur/application.js) : ces modules n'importent pas celui-ci */
EcranJournee.declarer({ rendre: rendreJournee, oublier: oublierDessinJournee });
Application.declarer({ entete: rendreEntete });

export { rendreEntete, oublierDessinJournee, rendreJournee, dessinerJournee };
