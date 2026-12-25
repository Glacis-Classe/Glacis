/* Cours double ou triple : le relais de l'enseignant d'un niveau à l'autre. Dans l'en-tête de la carte « En ce moment » :
   « Relais vers les CE1 dans 6 min », puis « C'est l'heure du relais vers les CE1 », ou « Les CE1 sont prêts » quand ils ont
   fini leur travail seul. Un clic coche les étapes finies : l'enseignant est alors avec l'autre niveau.
   Couche : fonctions (journee/). Emploie les colonnes des niveaux (colonne-d-un-niveau.js), la séance suivie, ce qu'on note
     des étapes, le déroulé et le socle ; rendu.js et colonnes-du-moment.js la posent dans la carte.
   Données : aucune en propre ; un clic passe par Deroule.modifier (section « deroule » du fichier du jour : les coches).
   Accroches : aucune.
   Pourquoi ainsi : le relais se lit dans les étapes de chaque niveau, à l'endroit où il en est vraiment. Sans étapes, rien
     ne se coche : l'annonce suit alors l'horaire, et ne se clique pas. */
import { svg } from "../coeur/icones.js";
import { el, html } from "../coeur/page.js";
import { etatDeLaVoie, poserLeMorceau } from "./colonne-d-un-niveau.js";
import { Deroule } from "./deroule.js";
import { cocherLesEtapes, etapesCochees } from "./etapes-cochees.js";
import { morceauxDeLaSeance, rangDuMorceauEnCours } from "./seance-suivie.js";

/** @typedef {import("./colonne-d-un-niveau.js").VoieDuNiveau} VoieDuNiveau */
/** @typedef {import("./deroule.js").SuiviDuJour} SuiviDuJour */
/** Un morceau du créneau d'un niveau (une étape, ou un moment) : son rang dans l'activité, où ses coches sont gardées
 *  (absent : il n'a pas d'étape à cocher). @typedef {import("./seance-suivie.js").MorceauDeSeance & {rang: number, cle?: string}}
 *  MorceauDuNiveau */
/** Où en est un niveau au travail : tous les morceaux de son créneau, et le rang de celui qu'il fait ; suitLHorloge : aucune
 *  étape n'est cochée, il en est là où l'horaire le dit.
 *  @typedef {{niveau: string, morceaux: MorceauDuNiveau[], rangEnCours: number, ecoule: number, depuis: number, suitLHorloge: boolean}}
 *  OuEnEstLeNiveau */
/** Le prochain relais : vers quel niveau, dans combien de minutes (0 ou moins : c'est l'heure) ; pret : il a fini avant
 *  l'heure son travail en autonomie. @typedef {{niveau: string, dans: number, pret: boolean}} Relais */

/** L'annonce reste tant de minutes quand personne ne coche : les étapes suivent alors l'horloge. */
const MINUTES_D_ANNONCE = 3;
/** À partir de tant de minutes, le relais approche. */
const BIENTOT = 3;

/** Où en est un niveau ; null : il attend, il a fini, ou rien n'est réglé pour lui. @param {VoieDuNiveau} voie
 *  @returns {?OuEnEstLeNiveau} */
function ouEnEst(voie) {
  const { niveau, activites, enCours, temps, place } = voie;
  if (!temps || !place.depuis || !["avec", "auto"].includes(etatDeLaVoie(voie))) return null;
  const parActivite = activites.map(({ seance, decalage }) =>
      morceauxDeLaSeance(seance).map(({ commence, finit, avec, cochee }, rang) => ({
        commence: commence + decalage,
        finit: finit + decalage,
        avec,
        cochee,
        rang,
        ...(seance.etapes.length ? { cle: seance.cle } : {}),
      }))
    ),
    { seance } = activites[enCours],
    avant = parActivite.slice(0, enCours).flat().length,
    rang = rangDuMorceauEnCours(seance),
    dernier = Math.max(0, parActivite[enCours].length - 1);
  return {
    niveau,
    morceaux: parActivite.flat(),
    rangEnCours: avant + (rang < 0 ? dernier : rang),
    ecoule: temps.ecoule,
    depuis: place.depuis.getTime() / 60000,
    suitLHorloge: activites.every(autre => !etapesCochees(Deroule.etat(), autre.seance.cle).length),
  };
}

/** Les niveaux au travail entre qui l'enseignant se partage ; aucun quand il n'y a pas de relais à prévoir.
 *  @param {VoieDuNiveau[]} voies @returns {OuEnEstLeNiveau[]} */
function niveauxEnRelais(voies) {
  const lieux = voies.flatMap(voie => ouEnEst(voie) ?? []),
    morceaux = lieux.flatMap(lieu => lieu.morceaux),
    partage = morceaux.some(({ avec }) => avec) && morceaux.some(({ avec }) => avec === false);
  return lieux.length > 1 && partage ? lieux : [];
}

/** Le niveau que l'enseignant doit rejoindre maintenant : il a commencé une étape avec lui, après celle d'un autre niveau.
 *  @param {OuEnEstLeNiveau[]} lieux @returns {?Relais} */
function relaisAttendu(lieux) {
  const debutDuMorceau = (/** @type {OuEnEstLeNiveau} */ { depuis, morceaux, rangEnCours }) =>
      depuis + morceaux[rangEnCours].commence,
    avecLui = lieux
      .filter(({ morceaux, rangEnCours }) => morceaux[rangEnCours].avec)
      .sort((premier, second) => debutDuMorceau(second) - debutDuMorceau(premier)),
    [arrive, dejaLa] = avecLui;
  if (dejaLa && debutDuMorceau(arrive) !== debutDuMorceau(dejaLa))
    return { niveau: arrive.niveau, dans: 0, pret: true };
  // personne ne coche : l'horloge vient de le faire passer « avec l'enseignant »
  const { suitLHorloge, morceaux, rangEnCours, ecoule } = arrive ?? {};
  if (
    arrive &&
    suitLHorloge &&
    rangEnCours > 0 &&
    morceaux[rangEnCours - 1].avec === false &&
    ecoule - morceaux[rangEnCours].commence < MINUTES_D_ANNONCE
  )
    return { niveau: arrive.niveau, dans: 0, pret: false };
  return null;
}

/** Le prochain relais ; null : aucun. @param {VoieDuNiveau[]} voies @returns {?Relais} */
function prochainRelais(voies) {
  const lieux = niveauxEnRelais(voies),
    attendu = relaisAttendu(lieux);
  if (attendu) return attendu;
  const aVenir = lieux.flatMap(({ niveau, morceaux, rangEnCours, ecoule }) => {
    const suite = !morceaux[rangEnCours].avec && morceaux.slice(rangEnCours + 1).find(({ avec }) => avec);
    return suite ? [{ niveau, dans: Math.ceil(suite.commence - ecoule), pret: false }] : [];
  });
  return aVenir.sort((premier, second) => premier.dans - second.dans)[0] ?? null;
}

/** Les étapes finies quand l'enseignant passe à un niveau : chacun avance jusqu'à sa prochaine étape avec lui (le niveau
 *  rejoint), ou en autonomie (celui qu'il quitte) ; un niveau que l'horloge vient d'y mettre y reste, et un autre, déjà en
 *  autonomie, n'est pas touché. @param {OuEnEstLeNiveau} lieu @param {string} vers @returns {MorceauDuNiveau[]} */
function etapesFinies({ niveau, morceaux, rangEnCours }, vers) {
  const voulu = niveau === vers;
  if (morceaux[rangEnCours].avec === voulu)
    return rangEnCours > 0 && morceaux[rangEnCours - 1].avec !== voulu ? morceaux.slice(0, rangEnCours) : [];
  const suite = morceaux.findIndex(({ avec }, rang) => rang > rangEnCours && avec === voulu);
  return morceaux.slice(0, suite < 0 ? rangEnCours + 1 : suite);
}

/** Passe le relais : coche les étapes finies de chaque niveau. @param {SuiviDuJour} suivi le déroulé du jour, modifié
 *  @param {VoieDuNiveau[]} voies @param {string} vers le niveau rejoint */
function passerLeRelais(suivi, voies, vers) {
  for (const lieu of niveauxEnRelais(voies))
    for (const { cle, rang } of etapesFinies(lieu, vers)) if (cle) cocherLesEtapes(suivi, cle, [rang]);
}

/* ---------- l'annonce, dans l'en-tête de la carte ---------- */

/** Ce que dit l'annonce ; les mots en plus se cachent quand la carte est étroite. @param {Relais} relais */
function annonceHtml({ niveau, dans, pret }) {
  const icone = svg("personne", "iconeSvg iconeDansTexte");
  if (pret) return html`${icone}<span><i>Les </i>${niveau} sont prêts<i> : relais</i></span>`;
  if (dans <= 0) return html`${icone}<span><i>C'est l'heure du </i>relais vers les ${niveau}</span>`;
  return html`${icone}<span>Relais <i>vers les </i>${niveau} dans ${dans} min</span>`;
}

/** Ce qui change l'image de l'annonce, à part les minutes. @param {VoieDuNiveau[]} voies */
function etatDuRelais(voies) {
  const relais = prochainRelais(voies);
  return relais && [relais.niveau, relais.pret, relais.dans <= 0, relais.dans <= BIENTOT];
}

/** L'annonce du relais ; un bouton quand il y a des étapes à cocher. null : aucun relais à venir.
 *  @param {VoieDuNiveau[]} voies @param {() => void} apres après le clic : la carte montre le niveau rejoint
 *  @returns {?HTMLElement} */
function annonceDuRelais(voies, apres) {
  const relais = prochainRelais(voies);
  if (!relais) return null;
  const { niveau, dans } = relais,
    aCocher = niveauxEnRelais(voies).some(lieu => etapesFinies(lieu, niveau).some(({ cle, cochee }) => cle && !cochee)),
    urgence = dans <= 0 ? " maintenant" : "",
    classe = `relaisDuMoment${dans <= BIENTOT ? " bientot" : ""}${urgence}`;
  if (!aCocher) return el("span", { class: classe }, annonceHtml(relais));
  return el(
    "button",
    {
      type: "button",
      class: classe,
      title: "Passer le relais maintenant : les étapes finies se cochent",
      onclick: () => {
        apres();
        Deroule.modifier(suivi => passerLeRelais(suivi, voies, niveau));
      },
    },
    annonceHtml(relais)
  );
}

/** Les minutes qui passent dans l'annonce déjà dessinée. @param {?HTMLElement} annonce @param {VoieDuNiveau[]} voies */
function poserLeRelais(annonce, voies) {
  const relais = prochainRelais(voies);
  if (relais) poserLeMorceau(annonce, annonceHtml(relais));
}

export { prochainRelais, passerLeRelais, etatDuRelais, annonceDuRelais, poserLeRelais };
