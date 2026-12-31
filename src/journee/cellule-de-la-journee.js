/* Une cellule du widget Journée : l'activité de toute la classe, ou ce qu'un niveau enchaîne pendant ce temps. Ce module dit
   ce qu'elle montre (son statut, si elle est en cours ou passée, l'étape en cours, le matériel à sortir, le trait de
   l'enseignant, ses pièces jointes, si une note est écrite), puis la dessine.
   Couche : fonctions (journee/). Emploie le déroulé, le bilan par niveau, la séance suivie, la colonne d'un niveau, le plan
     du jour et le socle ; employé par la liste, le bandeau et l'activité dépliée.
   Données : aucune en propre ; lit le plan et le déroulé du jour.
   Accroches : aucune.
   Pourquoi ainsi : la liste et le bandeau montrent les mêmes cellules, dans deux mises en page ; ce que dit une cellule est
     calculé une seule fois, ici. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { minutesDepuisMinuit, plage, typographieFrancaise } from "../coeur/temps.js";
import { marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { aUneNote, horaireDifferent, lieuTexte, piecesDeLaLigne } from "./activites-du-moment.js";
import { entreeBilan } from "./bilan-du-jour.js";
import { activitesDuNiveau, cleDesEtapesDe, statutDuCreneau, statutPourLeNiveau } from "./bilan-par-niveau.js";
import { voieDuNiveau } from "./colonne-d-un-niveau.js";
import { couleur, Deroule } from "./deroule.js";
import { enMemeTemps } from "./edt-modele.js";
import { lireMateriel } from "./lecture-seance.js";
import { pictogrammeDuCreneau } from "./pictogramme-du-creneau.js";
import { materielDeLActivite, texteDeLaSeance } from "./seance-preparee.js";
import { morceauxDeLaSeance, rangDeLEtapeEnCours, seanceSuivie } from "./seance-suivie.js";
import { signeDuStatut, statutDuBilan } from "./statuts-du-bilan.js";

/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */
/** @typedef {import("./avance-par-niveau.js").PlaceDUnNiveau} PlaceDUnNiveau */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./pieces-jointes.js").PieceJointe} PieceJointe */
/** Le jour montré : sa date, son plan, où en est la journée (etatJournee) et chaque niveau (aucun hors de la classe) ; seNote : c'est
 *  aujourd'hui, ses activités se notent ; rangSuivant : la prochaine activité à préparer (-1 : aucune).
 *  @typedef {{date: Date, plan: ActiviteDuJour[], etat: EtatDeLaJournee, places: PlaceDUnNiveau[], seNote: boolean, rangSuivant: number}} JourMontre */
/** Un morceau du trait de l'enseignant : sa durée, et s'il est alors avec ce niveau. @typedef {{duree: number, avec: boolean}} MorceauDeTrait */
/** Ce que montre une cellule. commune : toute la classe fait la même chose ; cle : ce qui la désigne d'un dessin à l'autre ;
 *  precision : la ligne sous le titre ; paralleles : ce qui a lieu en même temps (∥).
 *  @typedef {{creneau: CreneauDeNiveau, commune: boolean, cle: string, statut?: string, enCours: boolean, passee: boolean,
 *    precision: string, trait: MorceauDeTrait[], paralleles: ActiviteDuJour[], pieces: PieceJointe[], noteEcrite: boolean}} Cellule */

/** Le jour montré, d'après l'état de la journée. @param {EtatDeLaJournee} etat @param {Date} date le jour de la liste
 *  @param {ActiviteDuJour[]} plan @returns {JourMontre} */
function jourMontre(etat, date, plan) {
  const places = etat.type === "cours" ? Deroule.places(etat) : [],
    // avant la classe, la première activité reste à préparer ; ensuite, celle qui suit le niveau le plus avancé
    plusLoin = etat.avant ? etat.i - 1 : Math.max(-1, ...places.map(({ rang }) => rang));
  return {
    date,
    plan,
    etat,
    places,
    seNote: !etat.apercu && ["cours", "apres"].includes(etat.type),
    rangSuivant: places.length ? plan.findIndex(({ type }, rang) => rang > plusLoin && type !== "pause") : -1,
  };
}

/** Ce qui a lieu en même temps que ces activités (∥), dit une fois : au niveau concerné, sinon au premier.
 *  @param {CreneauDeNiveau} creneau @param {boolean} commune @param {Date} date @returns {ActiviteDuJour[]} */
function parallelesDe({ activites, niveau, type }, commune, date) {
  if (type === "pause") return [];
  const toutes = activites.flatMap(activite => enMemeTemps(date, activite)),
    premier = niveauxClasse()[0];
  return [...new Set(toutes)].filter(autre => commune || (autre.niveau || premier) === niveau);
}

/** La séance d'une activité, telle qu'on la suit aujourd'hui. @param {ActiviteDuJour} activite @param {CreneauDeNiveau} creneau
 *  @param {JourMontre} jour */
const seanceDe = (activite, { rang, niveau }, { plan }) =>
  seanceSuivie(
    // un ancien fichier Excel ne dit avec qui est l'enseignant que sur l'activité de la classe
    { ...activite, avec: activite.avec ?? plan[rang]?.avec },
    {
      texte: texteDeLaSeance(activite),
      cle: cleDesEtapesDe(activite, rang),
      ecoule: 0,
      commencee: false,
      niveau,
    }
  );

/** Le trait de l'enseignant : quand il est avec ce niveau. Rien quand rien n'est réglé, ni quand il est avec toute la classe
 *  du début à la fin. Un moment dont rien n'est dit se passe avec lui quand toute la classe fait la même chose (une fiche ne
 *  dit que sa phase en autonomie). @param {CreneauDeNiveau} creneau @param {boolean} commune @param {JourMontre} jour
 *  @returns {MorceauDeTrait[]} */
function presenceDansLaCellule(creneau, commune, jour) {
  const morceaux = creneau.activites.flatMap(activite => morceauxDeLaSeance(seanceDe(activite, creneau, jour)));
  if (morceaux.every(({ avec }) => avec === undefined)) return [];
  if (commune && morceaux.every(({ avec }) => avec !== false)) return [];
  /** @type {MorceauDeTrait[]} */
  const trait = [];
  for (const { commence, finit, avec } of morceaux) {
    const dernier = trait.at(-1),
      present = avec ?? commune;
    if (dernier?.avec === present) dernier.duree += finit - commence;
    else trait.push({ duree: finit - commence, avec: present });
  }
  return trait;
}

/** L'étape en cours d'une activité : « Étape 3 : Fichier page 12 » ; rien sans étapes, ou quand le niveau en enchaîne
 *  plusieurs. @param {PlaceDUnNiveau} place @param {EtatDeLaJournee} etat @returns {string} */
function texteDeLEtapeEnCours(place, etat) {
  const { activites, enCours } = voieDuNiveau(place, etat);
  if (activites.length !== 1) return "";
  const { seance } = activites[enCours],
    rang = rangDeLEtapeEnCours(seance);
  return rang < 0 ? "" : `Étape ${rang + 1} : ${seance.etapes[rang].titre}`;
}

/** Le matériel à sortir pour ces activités : « À sortir : ardoises · dés ». @param {ActiviteDuJour[]} activites */
function texteDuMaterielASortir(activites) {
  const choses = [...new Set(activites.flatMap(activite => lireMateriel(materielDeLActivite(activite)).materiel))];
  return choses.length ? `À sortir : ${choses.join(" · ")}` : "";
}

/** Une note est-elle écrite dans le bilan pour cette cellule ? @param {CreneauDeNiveau} creneau @param {boolean} commune */
function aUneNoteEcrite(creneau, commune) {
  if (commune) return !!aUneNote(Deroule.entree(creneau.rang) ?? undefined);
  const { journal } = Deroule.etat();
  return activitesDuNiveau(creneau).some(({ creneau: activite, i }) => aUneNote(entreeBilan(journal, activite, i)));
}

/** Le statut d'une cellule : celui de toute la classe, ou celui de son niveau. @param {CreneauDeNiveau} creneau
 *  @param {boolean} commune @param {Date} date */
function statutDeLaCellule(creneau, commune, date) {
  const { journal } = Deroule.etat();
  return commune ? statutDuCreneau(journal, date, creneau.rang) : statutPourLeNiveau(journal, creneau);
}

/** Ce que montre une cellule. @param {CreneauDeNiveau} creneau @param {boolean} commune toute la classe fait la même chose
 *  @param {JourMontre} jour @returns {Cellule} */
function decrireLaCellule(creneau, commune, jour) {
  const { etat, places, seNote, date, rangSuivant } = jour,
    { rang, niveau, debut, activites } = creneau,
    lesSiens = commune ? places : places.filter(place => place.niveau === niveau),
    laPlace = lesSiens.find(
      place => place.creneau?.rang === rang && place.creneau.debut === debut && !place.attend.length
    ),
    paralleles = parallelesDe(creneau, commune, date),
    etape = laPlace && !etat.avant ? texteDeLEtapeEnCours(laPlace, etat) : "";
  return {
    creneau,
    commune,
    cle: `${commune ? "" : niveau}/${debut}`,
    statut: seNote ? statutDeLaCellule(creneau, commune, date) : undefined,
    enCours: !!laPlace,
    passee: lesSiens.length > 0 && lesSiens.every(place => place.rang > rang),
    precision: etape || (rang === rangSuivant ? texteDuMaterielASortir(activites) : ""),
    trait: presenceDansLaCellule(creneau, commune, jour),
    paralleles,
    pieces: activites.flatMap(activite => piecesDeLaLigne(activite, activite === activites[0] ? paralleles : [])),
    noteEcrite: seNote && aUneNoteEcrite(creneau, commune),
  };
}

/* ---------- le dessin ---------- */

/** La case d'une activité : un clic la note faite, un autre retire son statut. @param {Cellule} cellule */
function caseDuStatutHtml({ creneau: { titre, niveau }, commune, statut }) {
  const bulle = statutDuBilan(statut)?.bulle ?? "Cocher quand l'activité est faite",
    nom = `${titre}${commune ? "" : `, ${niveau}`} : activité faite`;
  return html`<label class="caseDeLigneFaite${statut ? ` ${statut}` : ""}" title="${bulle}"><input type="checkbox"\
${statut === "fait" ? html` checked` : ""} aria-label="${nom}"><i>${signeDuStatut(statut)}</i></label>`;
}

/** Le trait bleu au bas d'une cellule. @param {MorceauDeTrait[]} trait */
const traitHtml = trait =>
  trait.length
    ? html`<span class="presenceDansLaCellule" title="Trait plein : l'enseignant est avec ce groupe">${trait.map(
        ({ duree, avec }) => html`<i class="${avec ? "avec" : ""}" style="--duree:${duree}"></i>`
      )}</span>`
    : "";

/** Une activité qui a lieu en même temps, sous le titre : son nom, son lieu, son horaire s'il diffère.
 *  @param {ActiviteDuJour} autre @param {CreneauDeNiveau} creneau */
function paralleleHtml(autre, creneau) {
  const precisions = [
    lieuTexte(autre),
    horaireDifferent(autre, /** @type {ActiviteDuJour} */ (/** @type {unknown} */ (creneau))) ? plage(autre) : "",
  ].filter(Boolean);
  return html`<span class="activiteParallele"><i>∥</i> ${typographieFrancaise(autre.titre)}${precisions.length ? html` <small>${precisions.join(" · ")}</small>` : ""}</span>`;
}

/** Les titres d'une cellule ; plusieurs activités à la suite : l'un sous l'autre. @param {CreneauDeNiveau} creneau */
const titresHtml = ({ activites }) =>
  html`${activites.map(({ titre }) => html`<b class="titreDActivite">${typographieFrancaise(titre)}</b>`)}`;

/** Ce que dit une cellule sous son titre : le lieu, l'étape en cours ou le matériel, ce qui a lieu en même temps.
 *  @param {Cellule} cellule */
function sousLeTitreHtml({ creneau, precision, paralleles }) {
  const lieu = creneau.activites.length > 1 ? "" : lieuTexte(creneau.activites[0]);
  return html`${lieu && html`<span class="lieuActivite">${lieu}</span>`}\
${precision && html`<span class="precisionDActivite">${typographieFrancaise(precision)}</span>`}\
${paralleles.map(autre => paralleleHtml(autre, creneau))}`;
}

/** Les classes d'une cellule. @param {Cellule} cellule @param {boolean} ouverte */
const classesDeLaCellule = ({ creneau, enCours, passee, statut }, ouverte) =>
  [
    "celluleDeLaJournee",
    creneau.type === "pause" && "pause",
    creneau.activites.length > 1 && "plusieurs",
    enCours && "enCours",
    passee && "terminee",
    ouverte && "ouverte",
    statutDuBilan(statut)?.cls,
  ]
    .filter(Boolean)
    .join(" ");

/** Une cellule : sa case, puis ce qui l'ouvre (pictogramme, titre, précisions, durée), le trait de l'enseignant ; ses pièces
 *  jointes se posent au bout (journee-affichee.js). @param {Cellule} cellule
 *  @param {{ouverte: boolean, avecPastille: boolean, seNote: boolean}} options avecPastille : le niveau est écrit dans la cellule */
function celluleHtml(cellule, { ouverte, avecPastille, seNote }) {
  const { creneau, commune, cle, trait, noteEcrite } = cellule,
    { type, rang, niveau, activites } = creneau,
    duree = minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut),
    pastille =
      avecPastille && !commune ? html`<span class="pastilleNiveau${marqueDuNiveau(niveau)}">${niveau}</span>` : "",
    note = noteEcrite ? html`<span class="marqueNote" title="Une note est écrite">${svg("crayon")}</span>` : "";
  return html`<div class="${classesDeLaCellule(cellule, ouverte)}" data-cellule="${cle}" data-rang="${rang}"\
${commune ? "" : html` data-niveau="${niveau}"`} style="--c:${couleur(type)}">\
${seNote && type !== "pause" ? caseDuStatutHtml(cellule) : ""}\
<button type="button" class="ouvrirLaCellule" aria-expanded="${ouverte}" title="${plage(creneau)} · toucher pour ouvrir">\
<span class="pictoActivite">${svg(pictogrammeDuCreneau(activites[0]))}</span>\
<span class="texteDeLaCellule">${pastille}${titresHtml(creneau)}${sousLeTitreHtml(cellule)}</span>\
<span class="dureeDActivite">${duree} min</span></button>${note}${traitHtml(trait)}</div>`;
}

export { jourMontre, seanceDe, decrireLaCellule, caseDuStatutHtml, celluleHtml };
