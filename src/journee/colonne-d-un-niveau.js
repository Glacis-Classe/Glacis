/* Cours double ou triple : la colonne d'un niveau dans la carte « En ce moment ». Qui est avec lui, son temps, la séance de
   ses activités, et ses boutons : revenir, « Valider CP », noter autrement. En avance, il attend les autres devant une
   récréation ou une activité commune ; sa colonne le dit, et montre ce qui vient.
   Couche : fonctions (journee/). Emploie l'avance de chaque niveau (avance-par-niveau.js), le bilan par niveau, les gestes
     du déroulé, la feuille de route, l'écran d'autonomie (cours-double.js) et le socle ; colonnes-du-moment.js la pose.
   Données : aucune en propre (le déroulé écrit : gestes-par-niveau.js ; les étapes cochées : feuille-de-route.js).
   Accroches : aucune.
   Pourquoi ainsi : la carte assemble les colonnes et choisit laquelle montrer ; tout ce qui n'appartient qu'à un niveau est
     ici. Le temps et sa frise se remplacent seuls chaque minute (poserLeTemps), sans redessiner la séance. */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { heureTexte, minutesDepuisMinuit, plage, typographieFrancaise } from "../coeur/temps.js";
import { marqueDuNiveau } from "../eleves/eleves-et-appel.js";
import { enumerer } from "./avance-par-niveau.js";
import { activitesDuNiveau, cleDesEtapesDe, statutPourLeNiveau } from "./bilan-par-niveau.js";
import { boutonDeLaFiche, boutonDeValidation, boutonPrecedente, rendreMaterielDuMoment } from "./carte-moment.js";
import { Autonomie } from "./cours-double.js";
import { couleur, Deroule, EcranJournee, tempsActivite } from "./deroule.js";
import { avancerLaPhase, feuilleDeRoute } from "./feuille-de-route.js";
import { pictogrammeDuCreneau } from "./pictogramme-du-creneau.js";
import { attendSaValidation, decoupeDuTemps, segmentsHtml, texteDuTempsQuiReste } from "./progression-activite.js";
import { estPreparee, texteDeLaSeance } from "./seance-preparee.js";
import { avecLEnseignantMaintenant, rangDeLEtapeEnCours, seanceSuivie } from "./seance-suivie.js";
import { signeDuStatut } from "./statuts-du-bilan.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./avance-par-niveau.js").PlaceDUnNiveau} PlaceDUnNiveau */
/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */
/** @typedef {import("./progression-activite.js").TempsDeLActivite} TempsDeLActivite */
/** Une activité dans la colonne d'un niveau, et sa séance ; decalage : elle commence tant de minutes après le créneau.
 *  @typedef {{creneau: ActiviteDuJour, seance: import("./seance-suivie.js").SeanceSuivie, decalage: number}} ActiviteDeVoie */
/** La colonne d'un niveau : où il en est ; ses activités pendant ce créneau (aucune : sa journée est finie), celle qui est
 *  en cours et celle qui est ouverte ; avec l'enseignant, en autonomie (faux) ou rien de réglé ; le temps du créneau (null :
 *  pas commencé) ; horairePropre : son créneau n'a pas les horaires de celui de la classe ; agit : ses boutons servent (ni
 *  avant la classe, ni en aperçu).
 *  @typedef {{niveau: string, place: PlaceDUnNiveau, activites: ActiviteDeVoie[], enCours: number, ouverte: number,
 *    avec?: boolean, temps: ?TempsDeLActivite, horairePropre: boolean, agit: boolean}} VoieDuNiveau */

/** Deroule vu avec ses gestes (gestes-du-deroule.js, ajoutés par Deroule.declarerPartie) : le même objet. */
const DerouleEtGestes = /** @type {import("./gestes-du-deroule.js").DerouleAvecGestes} */ (Deroule);

/** L'activité ouverte d'un clic dans une colonne, par clé de séance de la première. @type {Map<string, number>} */
const activitesOuvertes = new Map();

/** L'activité qu'un niveau fait, de celles qu'il enchaîne pendant son créneau : la dernière commencée, ou la suivante quand
 *  toutes ses étapes sont cochées. @param {ActiviteDeVoie[]} activites @returns {number} */
function rangDeLActiviteEnCours(activites) {
  const commencees = activites.filter(({ seance }) => seance.ecoule >= 0).length,
    rang = Math.max(0, commencees - 1),
    { seance } = activites[rang],
    finie = seance.etapes.length > 0 && rangDeLEtapeEnCours(seance) < 0;
  return finie ? Math.min(rang + 1, activites.length - 1) : rang;
}

/** Les activités qu'un niveau enchaîne pendant son créneau, avec leur séance. @param {CreneauDeNiveau} creneau
 *  @param {EtatDeLaJournee} e @param {?TempsDeLActivite} temps @returns {ActiviteDeVoie[]} */
function activitesDeLaVoie(creneau, e, temps) {
  // un ancien fichier Excel ne dit avec qui est l'enseignant que sur l'activité de la classe
  const ancien = e.plan[creneau.rang]?.avec;
  return creneau.activites.map(activite => {
    const decalage = minutesDepuisMinuit(activite.debut) - minutesDepuisMinuit(creneau.debut),
      suivi = {
        texte: texteDeLaSeance(activite),
        cle: cleDesEtapesDe(activite, creneau.rang),
        // une activité qui commence plus tard dans le créneau compte son temps à partir de son propre début
        ecoule: (temps?.ecoule ?? 0) - decalage,
        commencee: !!temps && !e.apercu,
        niveau: creneau.niveau,
      };
    return {
      creneau: activite,
      seance: seanceSuivie({ ...activite, avec: activite.avec ?? ancien }, suivi),
      decalage,
    };
  });
}

/** La colonne d'un niveau, d'après l'endroit où il en est. @param {PlaceDUnNiveau} place @param {EtatDeLaJournee} e
 *  @returns {VoieDuNiveau} */
function voieDuNiveau(place, e) {
  const { niveau, creneau, depuis } = place,
    agit = !e.avant && !e.apercu,
    classe = e.plan[e.i];
  if (!creneau) return { niveau, place, activites: [], enCours: 0, ouverte: 0, temps: null, horairePropre: true, agit };
  const temps = depuis ? tempsActivite(creneau, depuis) : null,
    activites = activitesDeLaVoie(creneau, e, temps),
    enCours = rangDeLActiviteEnCours(activites);
  return {
    niveau,
    place,
    activites,
    enCours,
    ouverte: activitesOuvertes.get(activites[0].seance.cle) ?? enCours,
    avec: avecLEnseignantMaintenant(activites[enCours].seance),
    temps,
    horairePropre: creneau.rang !== e.i || creneau.debut !== classe.debut || creneau.fin !== classe.fin,
    agit,
  };
}

/** Qui est avec la voie : l'enseignant (« avec »), personne (« auto » : en autonomie), ou rien de dit ; un niveau qui a fini,
 *  ou qui attend, « attente ». @param {VoieDuNiveau} voie @returns {string} */
function etatDeLaVoie({ avec, place }) {
  if (!place.creneau || place.attend.length) return "attente";
  if (avec === undefined || place.creneau.type === "pause") return "";
  return avec ? "avec" : "auto";
}

/* ---------- l'en-tête, le temps ---------- */

/** Au bout de l'en-tête : « avec l'enseignant », ou le bouton qui affiche ses consignes en grand (autonomie).
 *  @param {VoieDuNiveau} voie */
function avecQuiHtml(voie) {
  const etat = etatDeLaVoie(voie);
  if (etat === "avec")
    return html`<span class="voieAvecEnseignant" title="Avec l'enseignant">${svg("personne", "iconeSvg iconeDansTexte")}\
<span>avec l'enseignant</span></span>`;
  if (etat === "auto")
    return html`<button type="button" class="btn mini voieEnAutonomie" data-autonomie-du-niveau="${voie.niveau}" title="Afficher \
les consignes de ce niveau en grand" aria-label="Autonomie : afficher les consignes de ce niveau en grand">\
${svg("presenter", "iconeSvg iconeDansTexte")}<span>Autonomie</span></button>`;
  return "";
}

/** L'activité que le niveau vient de noter, avec son signe : il l'a finie, il attend. @param {VoieDuNiveau} voie */
function derniereNoteeHtml({ place: { piste, k } }) {
  const derniere = piste[k - 1],
    statut = derniere && statutPourLeNiveau(Deroule.etat().journal, derniere);
  if (!statut) return "";
  return html`<span class="activiteNotee" data-statut="${statut}"><i>${signeDuStatut(statut)}</i><span>${derniere.titre}</span></span>`;
}

/** Le pictogramme d'une activité, sur sa couleur. @param {ActiviteDuJour} creneau */
const pictogrammeHtml = creneau =>
  html`<span class="iconeDeVoie" style="background-color:${couleur(creneau.type)}">${svg(pictogrammeDuCreneau(creneau))}</span>`;

/** Le titre d'une activité d'une colonne : un bouton qui l'ouvre quand le niveau en enchaîne plusieurs.
 *  @param {VoieDuNiveau} voie @param {number} rang */
function titreDeLActiviteHtml({ activites, ouverte }, rang) {
  const { creneau } = activites[rang],
    plusieurs = activites.length > 1,
    sousTitre = [plusieurs ? plage(creneau) : "", estPreparee(creneau) ? creneau.detail : ""]
      .filter(Boolean)
      .join(" · "),
    texte = html`${pictogrammeHtml(creneau)}<span><b>${typographieFrancaise(creneau.titre)}</b><small>${typographieFrancaise(sousTitre)}</small></span>`;
  return plusieurs
    ? html`<button type="button" class="titreDeVoie" data-ouvrir-activite="${rang}" aria-expanded="${rang === ouverte}">${texte}</button>`
    : html`<div class="titreDeVoie">${texte}</div>`;
}

/** Le temps d'un niveau : ses horaires (ou son avance, s'il a commencé avant l'heure prévue) et ce qui lui reste.
 *  @param {VoieDuNiveau} voie */
function tempsHtml({ place: { creneau, depuis }, temps }) {
  if (!creneau) return "";
  const avance = depuis ? minutesDepuisMinuit(creneau.debut) - (depuis.getHours() * 60 + depuis.getMinutes()) : 0,
    dureeDeLAvance = avance < 60 ? `${avance} min` : heureTexte(avance),
    prevue = `Prévue de ${heureTexte(minutesDepuisMinuit(creneau.debut))} à ${heureTexte(minutesDepuisMinuit(creneau.fin))}`,
    quand =
      avance > 0
        ? html`<span class="avanceDeVoie" title="${prevue}">${dureeDeLAvance} d'avance</span>`
        : html`<span>${plage(creneau)}</span>`,
    reste = temps && html`<b class="${temps.reste < 0 ? "depasse" : ""}">${texteDuTempsQuiReste(temps)}</b>`;
  return html`${quand}${reste}`;
}

/** La frise du temps, coupée selon les étapes de chaque activité. @param {VoieDuNiveau} voie */
const friseHtml = ({ activites, temps }) =>
  html`${segmentsHtml(
    activites.flatMap(({ creneau }) => decoupeDuTemps(creneau, tempsActivite(creneau).prevu)),
    temps?.ecoule ?? 0
  )}`;

/** Le temps d'un niveau en quelques mots, pour son onglet. @param {VoieDuNiveau} voie @returns {string} */
function tempsDeLOnglet({ place, temps }) {
  if (!temps || place.attend.length) return "";
  return texteDuTempsQuiReste(temps).toLowerCase();
}

/** Remplace un morceau de page seulement s'il a changé. @param {?ElementDePage} zone @param {MorceauHtml|string} contenu */
function poserLeMorceau(zone, contenu) {
  if (!zone || zone._html === String(contenu)) return;
  zone._html = String(contenu);
  zone.innerHTML = html`${contenu}`;
}

/** Le temps qui passe dans une colonne déjà dessinée. @param {HTMLElement} colonne @param {VoieDuNiveau} voie */
function poserLeTemps(colonne, voie) {
  poserLeMorceau($(".tempsDeVoie", colonne), tempsHtml(voie));
  const frise = $(".friseDeVoie", colonne);
  frise?.classList.toggle("depasse", (voie.temps?.reste ?? 0) < 0);
  if (frise) poserLeMorceau($(".barre", frise), friseHtml(voie));
  if (voie.activites.length) avancerLaPhase(colonne, voie.activites[voie.ouverte].seance);
}

/* ---------- le corps ---------- */

/** Un niveau en avance : ce qui vient, et qui il attend. @param {CreneauDeNiveau} creneau @param {VoieDuNiveau} voie
 *  @param {PlaceDUnNiveau[]} places tous les niveaux */
function attenteHtml(creneau, { place }, places) {
  // ceux qui travaillent encore : un autre niveau peut attendre lui aussi
  const attendus = places.filter(autre => place.attend.includes(autre.niveau) && !autre.attend.length),
    niveaux = enumerer(attendus.map(({ niveau }) => niveau)),
    activites = attendus.flatMap(autre => autre.creneau?.activites ?? []),
    titres = enumerer([...new Set(activites.map(({ titre }) => titre))]),
    suite = creneau.type === "pause" ? "Ensuite" : "Ensuite, avec toute la classe";
  return html`<div class="suiteCommune">${pictogrammeHtml(creneau.activites[0])}<div><small>${suite}</small><b>${typographieFrancaise(creneau.titre)}</b>\
<small>à ${heureTexte(minutesDepuisMinuit(creneau.debut))}</small></div></div>\
<p class="patienceDeVoie">Les ${niveaux} terminent ${titres}.</p>`;
}

/** Les activités du créneau : la séance de celle qui est ouverte, le titre des autres. @param {VoieDuNiveau} voie
 *  @returns {HTMLElement[]} */
function blocsDesActivites(voie) {
  const plusieurs = voie.activites.length > 1;
  return voie.activites.map(({ creneau, seance }, rang) => {
    const bloc = el("div", { class: "activiteDeVoie" }, plusieurs ? titreDeLActiviteHtml(voie, rang) : undefined);
    if (rang === voie.ouverte) {
      const materiel = el("div", { class: "materielDuMoment" });
      rendreMaterielDuMoment(creneau, materiel);
      bloc.append(feuilleDeRoute(seance), materiel);
    }
    return bloc;
  });
}

/* ---------- le pied : les gestes de ce niveau ---------- */

/** Après un geste, le clavier reste dans la colonne redessinée. @param {string} niveau */
const garderLeFocus = niveau =>
  $(`[data-voie-du-niveau="${CSS.escape(niveau)}"] .piedDeVoie .btn:last-of-type`)?.focus({ preventScroll: true });

/** « Commencer sans attendre » : ce niveau commence l'activité commune avant les autres. @param {string} niveau */
const boutonSansAttendre = niveau =>
  el(
    "button",
    {
      class: "btn sansAttendre",
      title: `Les ${niveau} commencent tout de suite ; les autres les rejoindront`,
      onclick: () => {
        DerouleEtGestes.commencerSansAttendre(niveau);
        garderLeFocus(niveau);
      },
    },
    html`Commencer sans attendre`
  );

/** « Valider CP » et sa flèche ; pendant une pause, « Suivante ». @param {VoieDuNiveau} voie @param {CreneauDeNiveau} creneau */
function boutonValider({ niveau, place: { piste, k }, temps }, creneau) {
  const suivant = piste[k + 1],
    suite = suivant ? `passer à « ${suivant.titre} »` : "finir la journée",
    enPause = creneau.type === "pause";
  /** @param {string} [statut] */
  const noter = statut => {
    DerouleEtGestes.validerNiveau(niveau, statut);
    garderLeFocus(niveau);
  };
  return boutonDeValidation(
    {
      texte: enPause
        ? html`${svg("suivant")}<span>Suivante</span>`
        : html`${svg("coche")}<span><span class="motValider">Valider </span>${niveau}</span>`,
      titre: enPause
        ? `Suivante, pour les ${niveau} : ${suite} sans attendre la fin de la pause`
        : `Valider ${niveau} : « ${creneau.titre} » est faite, ${suite} ; les autres niveaux continuent`,
      geste: () => noter(),
      attendue: !enPause && !!temps && attendSaValidation(temps),
    },
    enPause
      ? undefined
      : {
          titre: creneau.titre,
          niveau,
          activites: activitesDuNiveau(creneau),
          statut: statutPourLeNiveau(Deroule.etat().journal, creneau),
          noter,
        }
  );
}

/** Le pied d'une colonne. @param {VoieDuNiveau} voie @returns {HTMLElement} */
function piedDeColonne(voie) {
  const pied = el("div", { class: "piedDeVoie" }),
    { niveau } = voie,
    { creneau, piste, k, attend } = voie.place;
  if (piste.slice(0, Math.max(0, k)).some(autre => autre.type !== "pause"))
    pied.append(
      boutonPrecedente({
        nom: `Précédente, pour les ${niveau}`,
        titre: `Les ${niveau} reviennent à leur activité d'avant (ils n'ont pas fini) ; sa coche s'en va`,
        geste: () => {
          DerouleEtGestes.precedenteDuNiveau(niveau);
          garderLeFocus(niveau);
        },
      })
    );
  if (!creneau) return pied;
  if (attend.length) {
    if (creneau.type !== "pause") pied.append(boutonSansAttendre(niveau));
    return pied;
  }
  pied.append(...boutonDeLaFiche(voie.activites[voie.ouverte].creneau));
  const suivant = piste[k + 1];
  if (suivant)
    pied.append(
      el(
        "div",
        { class: "suiteDeVoie" },
        html`<small>Ensuite</small><span>${typographieFrancaise(suivant.titre)}</span>`
      )
    );
  pied.append(boutonValider(voie, creneau));
  return pied;
}

/* ---------- la colonne ---------- */

/** Au bout de l'en-tête et dans le corps, ce que la colonne montre selon l'état du niveau : fini, en attente, au travail.
 *  @param {VoieDuNiveau} voie @param {PlaceDUnNiveau[]} places
 *  @returns {{enTete: MorceauHtml|string, corps: HTMLElement[]}} */
function contenuDeLaColonne(voie, places) {
  const { creneau, attend } = voie.place;
  if (!creneau)
    return {
      enTete: derniereNoteeHtml(voie),
      corps: [el("p", { class: "finDeVoie" }, html`La journée est finie`)],
    };
  if (attend.length)
    return {
      enTete: derniereNoteeHtml(voie),
      corps: [el("div", { class: "attenteDeVoie" }, attenteHtml(creneau, voie, places))],
    };
  // une seule activité : son titre est dans l'en-tête, avec le niveau ; plusieurs à la suite : chacune porte le sien
  const titre = voie.activites.length > 1 ? "" : titreDeLActiviteHtml(voie, 0);
  return { enTete: html`${titre}${avecQuiHtml(voie)}`, corps: blocsDesActivites(voie) };
}

/** Les classes d'une colonne : son état, si elle reste seule quand la carte n'en montre qu'une, si le niveau enchaîne
 *  plusieurs activités, et si son temps n'est pas celui de la classe. @param {VoieDuNiveau} voie @param {boolean} montree */
const classesDeLaColonne = (voie, montree) =>
  [
    "voieDuMoment",
    etatDeLaVoie(voie),
    montree && "montree",
    voie.activites.length > 1 && "plusieurs",
    voie.horairePropre && "horairePropre",
  ]
    .filter(Boolean)
    .join(" ");

/** La colonne d'un niveau. @param {VoieDuNiveau} voie @param {PlaceDUnNiveau[]} places tous les niveaux
 *  @param {boolean} montree elle reste seule quand la carte n'en montre qu'une @returns {HTMLElement} */
function colonneDuNiveau(voie, places, montree) {
  const { niveau } = voie,
    { enTete, corps } = contenuDeLaColonne(voie, places),
    auTravail = etatDeLaVoie(voie) !== "attente",
    colonne = el(
      "section",
      { class: classesDeLaColonne(voie, montree), "aria-label": niveau, "data-voie-du-niveau": niveau },
      html`<div class="teteDeVoie"><span class="pastilleNiveau${marqueDuNiveau(niveau)}">${niveau}</span>${enTete}</div>\
${
  auTravail
    ? html`<div class="minutageDeVoie"><div class="tempsDeVoie"></div>\
<div class="progressionActivite friseDeVoie"><div class="barre"></div></div></div>`
    : ""
}`
    ),
    zone = el("div", { class: "corpsDeVoie" });
  zone.append(...corps);
  colonne.append(zone);
  if (voie.agit) colonne.append(piedDeColonne(voie));
  poserLeTemps(colonne, voie);
  colonne.addEventListener("click", evenement => {
    const bouton = /** @type {HTMLElement} */ (evenement.target).closest("button"),
      { autonomieDuNiveau, ouvrirActivite } = bouton?.dataset || /** @type {DOMStringMap} */ ({});
    if (autonomieDuNiveau) Autonomie.ouvrir(autonomieDuNiveau);
    if (!ouvrirActivite) return;
    activitesOuvertes.set(voie.activites[0].seance.cle, Number(ouvrirActivite));
    /** @type {function(boolean): void} */ (EcranJournee.rendre)(true);
  });
  return colonne;
}

export { voieDuNiveau, etatDeLaVoie, tempsDeLOnglet, poserLeMorceau, poserLeTemps, colonneDuNiveau };
