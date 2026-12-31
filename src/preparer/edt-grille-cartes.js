/* Grille horaire de Préparer, les cartes : la carte d'une activité (icône, titre, horaire, pastilles de rituel, de documents,
   de lieu, de semaine A ou B, poignée de durée ; un trait quand l'enseignant est avec le niveau) et la carte pâle d'une activité de l'année sous une période particulière.
   Couche : fonctions (preparer/). Fonctions libres : « quoi » (« type », « semaine » ou « jour ») est un argument, la
     grille n'est pas lue. Emploie le rituel (EdtSemaine.puce), les élèves (niveauxClasse), la journée (lieuTexte, couleur).
   Données : lit l'emploi du temps (Store « edt » : alternance des semaines A et B) ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille.js pour tenir le plafond de taille de ce fichier ; chaque morceau rend un petit
     gabarit HTML pour que les fonctions se lisent sans faire défiler une longue ligne. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { heureTexte, minutesDepuisMinuit } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { lieuTexte } from "../journee/activites-du-moment.js";
import { couleur } from "../journee/deroule.js";
import { pictogrammeDuCreneau } from "../journee/pictogramme-du-creneau.js";
import { momentsDansLaJournee, vueAvecSaVariante } from "../journee/presence-enseignant.js";
import { sansSeance } from "../journee/seance-preparee.js";
import { EdtSemaine } from "./edt-semaine.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").Bloc} Bloc */
/** @typedef {import("./edt-grille.js").Ressource} Ressource */
/** @typedef {import("./edt-grille.js").ActiviteDeLaSemaineB} ActiviteDeLaSemaineB */
/** @typedef {import("./edt-grille.js").DetailDeCarte} DetailDeCarte */

/** Une carte basse a moins de place : « carteSurUneLigne » (une ligne), « carteSurDeuxLignes » (deux lignes).
 *  @param {number} h la hauteur de la carte (px) @returns {string} */
function tailleDeCarte(h) {
  if (h < 52) return " carteSurUneLigne";
  if (h < 62) return " carteSurDeuxLignes";
  return "";
}

/** Les marques d'une carte : pause, chevauchement, séance écrite, en même temps, période particulière.
 *  @param {Creneau} item @param {Bloc} bloc @returns {string} */
function marquesDeCarte(item, bloc) {
  return [
    item.type === "pause" ? " creneauPause" : "",
    bloc.conflit ? " conflit" : "",
    item.contenu ? " ok" : "",
    item.parallele ? " enParallele" : "",
    item.variante ? " var" : "",
  ].join("");
}

/** La place d'une carte dans son jour (hauteur, part de la largeur) et sa couleur.
 *  @param {Bloc} bloc @param {number} top @param {number} h @returns {string} */
function styleCarte(bloc, top, h) {
  const gauche = (bloc.x0 * 100).toFixed(3),
    largeur = ((bloc.x1 - bloc.x0) * 100).toFixed(3);
  const place = `left:calc(${gauche}% + var(--egG0, 2px));width:calc(${largeur}% - var(--egGw, 4px))`;
  return `top:${top}px;height:${h}px;${place};--c:${couleur(bloc.creneau.type)}`;
}

/** La bulle d'une carte : le titre (celui de chaque niveau dans un cours double), l'horaire, la période particulière,
 *  le chevauchement. @param {Creneau} item @param {Bloc} bloc @param {string} plage
 *  @param {string[]} titres un titre par niveau (vide : le titre de l'activité) @returns {string} */
function bulleDeCarte(item, bloc, plage, titres) {
  const periode = item.variante ? ` · période particulière « ${item.variante} »` : "",
    conflit = bloc.conflit ? " · chevauche une autre activité" : "";
  return `${titres.join(" · ") || item.titre} · ${plage}${periode}${conflit}`;
}

/** Le titre d'une activité pour un niveau : le premier niveau a le titre de l'activité, les autres le leur s'il existe.
 *  @param {Creneau} item @param {string} niveau @param {string[]} niveaux @returns {string} */
function titreDuNiveau(item, niveau, niveaux) {
  if (niveau === niveaux[0]) return item.titre;
  return item.variantesParNiveau?.[niveau]?.titre || item.titre;
}

/** Le trombone d'une carte qui a des documents joints, avec leur nombre en bulle.
 *  @param {Ressource[]|undefined} documents @returns {string} */
function pastilleDocuments(documents) {
  if (!documents?.length) return "";
  const pluriel = documents.length > 1 ? "s" : "";
  return html`<span class="grilleCarteRessources" title="${documents.length} document${pluriel} joint${pluriel}">${svg("trombone")}</span>`;
}

/** Un trait bleu, au bord de la voie de chaque niveau, quand l'enseignant est avec lui ; rien sur une carte basse, ni quand
 *  rien n'est réglé. @param {Bloc} bloc @param {string[]} niveaux @param {string|undefined} quoi @returns {string} */
function traitsDeLEnseignant({ creneau, groupe, w: voies }, niveaux, quoi) {
  const debut = minutesDepuisMinuit(creneau.debut),
    duree = minutesDepuisMinuit(creneau.fin) - debut;
  const traits = niveaux.slice(groupe, groupe + voies).flatMap((niveau, voie) => {
    const vue = vueAvecSaVariante(creneau, niveau);
    // les étapes ne comptent que dans un jour préparé
    return momentsDansLaJournee(quoi === "type" ? sansSeance(vue) : vue, niveau)
      .filter(({ avec }) => avec)
      .map(({ commence, finit }) => {
        const place = `top:${((commence - debut) / duree) * 100}%;height:${((finit - commence) / duree) * 100}%`;
        return html`<i class="traitDeLEnseignant" style="${place};--finDeLaVoie:${(voie + 1) / voies}"></i>`;
      });
  });
  return html`${traits}`;
}

/** Dessine la carte d'une activité : son en-tête, puis deux lignes (titre et pastilles, puis lieu et semaine).
 *  @param {Bloc} bloc @param {number} top @param {number} h @param {number} numeroColonne @param {DetailDeCarte} detail
 *  @param {string|undefined} quoi « type » (emploi du temps), « semaine » ou « jour » @returns {string} */
function dessinerCarte(bloc, top, h, numeroColonne, detail, quoi) {
  const item = bloc.creneau,
    taille = tailleDeCarte(h),
    niveaux = niveauxClasse(),
    plage = `${heureTexte(bloc.debut)} – ${heureTexte(bloc.fin)}`;
  const deux =
    item.variantesParNiveau &&
    bloc.w > 1 &&
    niveaux.slice(1).some(niveau => /** @type {Record<string, unknown>} */ (item.variantesParNiveau)[niveau]);
  const presents = deux ? niveaux.slice(bloc.groupe, bloc.groupe + bloc.w) : [],
    titres = presents.map(niveau => `${niveau} : ${titreDuNiveau(item, niveau, niveaux)}`);
  const corps = titreDeCarte(item, bloc, niveaux, deux, quoi),
    texteDetail = detail(item);
  const ouverture = html`<div class="grilleCarte${taille}${marquesDeCarte(item, bloc)}" data-col="${numeroColonne}" data-carte-rang="${bloc.i}" tabindex="0"
  style="${styleCarte(bloc, top, h)}" title="${bulleDeCarte(item, bloc, plage, titres)}">`;
  const icone = html`<span class="grilleIcone">${svg(pictogrammeDuCreneau(item))}</span>`,
    horaire = html`<span class="grilleCarteHoraire">${plage}</span>`,
    poignee = html`<span class="grillePoigneeDeDuree" title="Tirer pour changer la durée"></span>`;
  // le détail n'a pas de place sous les titres d'un cours double
  return html`${ouverture}
  ${icone}${corps}${horaire}${pastillesDuHaut(item, taille, deux ? "" : texteDetail, quoi)}
  ${pastillesDuBas(item, taille, quoi)}${taille ? "" : traitsDeLEnseignant(bloc, niveaux, quoi)}${poignee}</div>`;
}

/** Le titre d'une carte : un titre par niveau pour un cours double, sinon le titre (et celui de la semaine B).
 *  @param {Creneau} item @param {Bloc} bloc @param {string[]} niveaux @param {boolean|undefined} deux @param {string|undefined} quoi @returns {string} */
function titreDeCarte(item, bloc, niveaux, deux, quoi) {
  if (deux) {
    const titres = niveaux
      .slice(bloc.groupe, bloc.groupe + bloc.w)
      .map(niveau => html`<span><small>${niveau}</small>${titreDuNiveau(item, niveau, niveaux)}</span>`);
    return html`<span class="grilleParagrapheDeTitres">${titres}</span>`;
  }
  const semaineB = montreSemaineB(item, quoi)
    ? html` <i class="grilleCarteTitreSemaineSecondaire">/ ${/** @type {ActiviteDeLaSemaineB} */ (item.enSemaineB).titre}</i>`
    : "";
  return html`<span class="grilleCarteTitre">${item.titre}${semaineB}</span>`;
}

/** Une carte d'une ligne garde ses titres entiers : l'horaire (lisible sur l'axe) s'efface s'il manque de place, puis le nom
 *  des niveaux (écrit en tête de chaque jour). Les titres d'un cours double ou triple se mesurent un par un.
 *  @param {HTMLElement} corps le corps de la grille, déjà dessiné */
function laisserLaPlaceAuxTitres(corps) {
  const estCoupe = /** @param {Element} bloc */ bloc => bloc.scrollWidth > bloc.clientWidth + 1;
  const cartes = [...corps.querySelectorAll(".grilleCarte.carteSurUneLigne:not(.carteDeFond)")];
  const manqueDePlace = /** @param {Element} carte */ carte =>
    [...carte.querySelectorAll(".grilleCarteTitre, .grilleParagrapheDeTitres > span, .grilleCarteHoraire")].some(
      estCoupe
    );
  // toutes les mesures d'un tour se font avant ses changements : la page n'est remise en place que deux fois
  for (const classe of ["grilleSansHoraire", "grilleSansNiveau"])
    cartes.filter(manqueDePlace).forEach(carte => carte.classList.add(classe));
}

/** La fin de la première ligne d'une carte : la puce du rituel (volume horaire), le détail, les documents joints.
 *  @param {Creneau} item @param {string} taille @param {string|undefined} texteDetail @param {string|undefined} quoi @returns {string} */
function pastillesDuHaut(item, taille, texteDetail, quoi) {
  const puce = quoi === "type" && item.type === "rituel" && taille !== " carteSurUneLigne" ? EdtSemaine.puce(item) : "";
  const ligneDetail = texteDetail ? html`<span class="grilleCarteDetail">${texteDetail}</span>` : "";
  return html`${puce}${ligneDetail}${pastilleDocuments(item.ressources)}`;
}

/** La seconde ligne d'une carte : la période particulière, le lieu et la pastille de la semaine A ou B.
 *  @param {Creneau} item @param {string} taille @param {string|undefined} quoi @returns {string} */
function pastillesDuBas(item, taille, quoi) {
  const montrePeriode = item.variante && taille !== " carteSurUneLigne" && quoi === "semaine";
  const periode = montrePeriode ? html`<span class="grilleVariante">${item.variante}</span>` : "";
  const montreLieu = (item.lieu || item.intervenant) && taille === "";
  const lieu = montreLieu ? html`<span class="grilleCarteLieu">${lieuTexte(item)}</span>` : "";
  return html`${periode}${lieu}${pastilleSemaine(item, quoi)}`;
}

/** La pastille de l'alternance : « A/B » si l'activité change la semaine B, « B » si elle n'a lieu qu'en semaine B.
 *  @param {Creneau} item @param {string|undefined} quoi @returns {string} */
function pastilleSemaine(item, quoi) {
  if (montreSemaineB(item, quoi)) {
    const bulle = `Semaine A : ${item.titre} · semaine B : ${/** @type {ActiviteDeLaSemaineB} */ (item.enSemaineB).titre}`;
    return html`<span class="grilleBadgeSemainesAlternees" title="${bulle}">A/B</span>`;
  }
  if (item.lettreSemaine === "B")
    return html`<span class="grilleBadgeSemainesAlternees" data-lettre-semaine="B" title="Semaine B">B</span>`;
  return "";
}

/** Vrai si la carte montre aussi l'activité de la semaine B (emploi du temps, alternance des semaines activée).
 *  @param {Creneau} item @param {string|undefined} quoi @returns {boolean} */
function montreSemaineB(item, quoi) {
  return Boolean(item.enSemaineB && quoi === "type" && Store.get("edt").alternance?.actif);
}

/** Une activité de l'année, en fond pâle sous une période particulière : un clic la reprend dans la période.
 *  @param {Bloc} bloc @param {number} top @param {number} h @param {number} numeroColonne @returns {string} */
function dessinerCarteDeFond(bloc, top, h, numeroColonne) {
  const item = bloc.creneau,
    plage = `${heureTexte(bloc.debut)} – ${heureTexte(bloc.fin)}`,
    estPause = item.type === "pause";
  const classes = `grilleCarte carteDeFond${h < 52 ? " carteSurUneLigne" : ""}${estPause ? " creneauPause" : ""}`,
    action = estPause ? "" : " : cliquer pour la remplacer pendant la période",
    bulle = `${item.titre} · ${plage} · emploi du temps de l'année${action}`;
  const contenuHtml = html`<span class="grilleIcone">${svg(pictogrammeDuCreneau(item))}</span><span class="grilleCarteTitre">${item.titre}</span>`;
  return html`<div class="${classes}" data-col="${numeroColonne}" data-bloc-indice="${bloc.i}" style="${styleCarte(bloc, top, h)}"
  title="${bulle}">${contenuHtml}<span class="grilleCarteHoraire">${plage}</span></div>`;
}

export { dessinerCarte, laisserLaPlaceAuxTitres, dessinerCarteDeFond };
