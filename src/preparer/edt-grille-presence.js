/* Grille horaire de Préparer, le panneau d'une activité : « Avec l'enseignant ». Une frise par niveau, à l'échelle du temps.
   Dans l'emploi du temps, des moments : toucher une part la passe de « Enseignant » à « Autonomie », glisser un repère déplace
   l'heure du relais. Un jour préparé, les étapes de la séance : toucher une étape l'écrit dans la séance. Dessous, où est
   l'enseignant, minute par minute.
   Couche : fonctions (preparer/). Fonctions libres : la grille (EdtGrille) et le contexte du panneau (edt-grille-panneau.js)
     sont les arguments ; emploie la présence de l'enseignant et la lecture d'une séance (journee/).
   Données : écrit par la colonne de l'activité (contexte.maj) : les moments (enseignant), ou le texte de la séance (contenu).
   Accroches : aucune.
   Pourquoi ainsi : le même panneau sert à l'emploi du temps, à La semaine et au Jour : un seul endroit à connaître. Le jour a
     le dernier mot ; ce qu'il ne dit pas suit l'emploi du temps. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { heureTexte, minutesDepuisMinuit } from "../coeur/temps.js";
import { coursDouble, marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { rangPourUnGeste } from "../journee/activite-affichee.js";
import { planDuJour } from "../journee/edt-modele.js";
import { avecQuiDansLEtape, lireSeance } from "../journee/lecture-seance.js";
import {
  activitesDuNiveauDansLePlan,
  avecLEnseignantA,
  dureeDe,
  enMemeTempsQue,
  etapesPlacees,
  momentsAEcrire,
  momentsDansLaJournee,
  momentsDuNiveau,
  PAS_DES_RELAIS,
  passagesDeLEnseignant,
  phraseDesPassages,
} from "../journee/presence-enseignant.js";
import {
  ajouterUnRelais,
  basculerLeMoment,
  deplacerLeRelais,
  momentsEnFace,
} from "../journee/reglages-de-la-presence.js";
import { aDesPhases, sansSeance } from "../journee/seance-preparee.js";
import { telleQueConnue } from "./edt-grille-ecriture.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").ColonneDeGrille} ColonneDeGrille */
/** @typedef {import("./edt-grille-panneau.js").ContextePanneau} ContextePanneau */
/** @typedef {import("../journee/presence-enseignant.js").Moment} Moment */
/** @typedef {import("../journee/presence-enseignant.js").MomentPlace} MomentPlace */
/** @typedef {import("../journee/presence-enseignant.js").EtapePlacee} EtapePlacee */
/** @typedef {import("../journee/presence-enseignant.js").Passage} Passage */
/** Une activité d'un niveau dans le panneau (celle qu'on modifie, ou celle qu'un autre niveau fait au même moment), vue par
 *  lui ; decalage : elle commence tant de minutes après celle du panneau ; ses moments (regle : quelque chose est réglé) ; ses
 *  étapes, un jour préparé (aucune : ses moments se règlent, comme dans l'emploi du temps) ; propre : ce jour ne suit pas
 *  l'emploi du temps. @typedef {{niveau: string, creneau: Creneau, autre: boolean, decalage: number, moments: MomentPlace[],
 *    regle: boolean, etapes: EtapePlacee[], propre: boolean}} RangeeDeNiveau */
/** Un geste sur une rangée : ce qu'il écrit dans l'activité. @typedef {(creneau: Creneau, rangee: RangeeDeNiveau) => void} Geste */

/** @param {boolean|undefined} avec */
const nomDeLaPresence = avec => (avec === false ? "autonomie" : "avec l'enseignant");

/** La même activité, dans une autre copie du plan. @param {Creneau[]} plan @param {Creneau} creneau */
const retrouver = (plan, creneau) =>
  plan.find(({ id, debut, titre }) =>
    creneau.id ? id === creneau.id : debut === creneau.debut && titre === creneau.titre
  );

/** La date d'un jour préparé, d'après sa colonne ; null dans l'emploi du temps. @param {ColonneDeGrille} colonne */
function dateDeLaColonne({ cle }) {
  const [texte] = cle.match(/\d{4}-\d{2}-\d{2}$/) || [];
  return texte ? dateDuTexte(texte) : null;
}

/** Le plan que montre une colonne ; dans l'emploi du temps, sans séance : seuls les moments s'y règlent.
 *  @param {ColonneDeGrille} colonne @returns {Creneau[]} */
const planDeLaColonne = colonne => (dateDeLaColonne(colonne) ? colonne.lire() : colonne.lire().map(sansSeance));

/* ---------- ce qui est réglé ---------- */

/** La séance d'une activité n'appartient qu'à ce niveau : c'est son activité à part, il a son propre texte, ou tous les
 *  autres ont le leur. @param {Creneau} vue l'activité vue par le niveau @param {string} niveau */
function seancePropre({ niveau: sonNiveau, variantesParNiveau }, niveau) {
  const aSonTexte = (/** @type {string} */ qui) => !!variantesParNiveau?.[qui]?.contenu;
  return !!sonNiveau || aSonTexte(niveau) || niveauxClasse().every(autre => autre === niveau || aSonTexte(autre));
}

/** Les étapes à régler une par une : un jour préparé, quand le texte de la séance n'appartient qu'à ce niveau (écrire dans un
 *  texte commun réglerait aussi les autres), ou qu'il dit déjà avec qui elles se font. Les phases d'une fiche suivent les
 *  moments : une fiche sert à plusieurs jours.
 *  @param {Creneau} vue l'activité vue par le niveau @param {string} niveau @param {?Date} date @returns {EtapePlacee[]} */
function etapesARegler(vue, niveau, date) {
  if (!date || aDesPhases(vue)) return [];
  const ditAvecQui = lireSeance(vue.contenu).etapes.some(({ avec }) => avec !== undefined);
  return seancePropre(vue, niveau) || ditAvecQui ? etapesPlacees(vue, niveau) : [];
}

/** Ce jour préparé dit lui-même avec qui est ce niveau. @param {Creneau} vue @param {string} niveau
 *  @param {EtapePlacee[]} etapes @param {?Date} date */
function estPropreAuJour(vue, niveau, etapes, date) {
  const ecrit = date && retrouver(/** @type {Creneau[]} */ (planDuJour(date)?.plan || []), vue);
  return !!ecrit?.enseignant?.[niveau] || etapes.some(({ avec, prevu }) => avec !== prevu);
}

/** Une rangée par niveau, et par activité qu'il fait pendant celle du panneau. @param {ContextePanneau} contexte
 *  @returns {RangeeDeNiveau[]} */
function rangeesDesNiveaux({ colonne, creneau, niveaux }) {
  if (creneau.type === "pause" || creneau.parallele) return [];
  const plan = planDeLaColonne(colonne),
    date = dateDeLaColonne(colonne);
  return niveaux.flatMap(niveau =>
    activitesDuNiveauDansLePlan(plan, niveau)
      .filter(vue => vue.type !== "pause" && enMemeTempsQue(vue, creneau))
      .map(vue => {
        const reglages = momentsDuNiveau(vue, niveau),
          etapes = etapesARegler(vue, niveau, date);
        return {
          niveau,
          creneau: vue,
          autre: vue.id !== creneau.id,
          decalage: minutesDepuisMinuit(vue.debut) - minutesDepuisMinuit(creneau.debut),
          moments: reglages.length ? reglages : [{ commence: 0, finit: dureeDe(vue), avec: true }],
          regle: !!reglages.length || etapes.some(({ avec }) => avec !== undefined),
          etapes,
          propre: estPropreAuJour(vue, niveau, etapes, date),
        };
      })
  );
}

/** La durée que montre la frise. Des étapes plus longues que l'activité l'allongent : aucune ne doit être hors de portée.
 *  @param {Creneau} creneau @param {RangeeDeNiveau[]} rangees */
const dureeDeLaFrise = (creneau, rangees) =>
  Math.max(
    dureeDe(creneau),
    ...rangees.flatMap(({ autre, etapes }) => (autre ? [] : etapes.map(({ finit }) => finit)))
  );

/* ---------- le dessin ---------- */

/** Où se dessine un morceau de frise, coupé aux bords de l'activité du panneau ; null : il est en dehors.
 *  @param {{commence: number, finit: number}} morceau en minutes depuis son début @param {number} duree */
function placeHtml({ commence, finit }, duree) {
  const gauche = Math.max(0, commence),
    droite = Math.min(duree, finit);
  if (droite <= gauche) return null;
  return `left:${((gauche / duree) * 100).toFixed(3)}%;width:${(((droite - gauche) / duree) * 100).toFixed(3)}%`;
}

/** Les heures au-dessus des frises, quatre au plus. @param {Creneau} creneau @param {number} duree celle de la frise */
function heuresHtml(creneau, duree) {
  const debut = minutesDepuisMinuit(creneau.debut),
    pas = [5, 10, 15, 20, 30, 60].find(minutes => duree / minutes <= 3) ?? 120,
    reperes = Array.from({ length: Math.floor(duree / pas) + 1 }, (_, rang) => rang * pas);
  return html`<div class="heuresDePresence" aria-hidden="true">${reperes.map(
    minute => html`<i style="left:${((minute / duree) * 100).toFixed(3)}%">${heureTexte(debut + minute)}</i>`
  )}</div>`;
}

/** Les moments d'une rangée : une part par moment, un repère à chaque relais. @param {RangeeDeNiveau} rangee
 *  @param {number} numero celui de la rangée @param {number} duree */
function momentsHtml({ niveau, creneau, decalage, moments, regle }, numero, duree) {
  const debut = minutesDepuisMinuit(creneau.debut);
  return html`${moments.map(({ commence, finit, avec }, rang) => {
    const place = placeHtml({ commence: commence + decalage, finit: finit + decalage }, duree),
      dernier = rang === moments.length - 1 || finit + decalage >= duree || finit + decalage <= 0,
      classes = `partDePresence${avec ? " avecLEnseignant" : ""}${regle ? "" : " parDefaut"}`;
    const part =
        place &&
        html`<button type="button" class="${classes}" data-moment="${numero}|${rang}" style="${place}" \
aria-label="${niveau}, de ${heureTexte(debut + commence)} à ${heureTexte(debut + finit)} : ${nomDeLaPresence(avec)}. Toucher pour changer">\
${avec ? svg("personne") : ""}<span>${avec ? "Enseignant" : "Autonomie"}</span></button>`,
      repere =
        !dernier &&
        html`<span class="repereDeRelais" data-relais="${numero}|${rang}" tabindex="0" role="slider" \
aria-label="${niveau}, heure du relais" aria-valuemin="${PAS_DES_RELAIS}" aria-valuemax="${dureeDe(creneau) - PAS_DES_RELAIS}" \
aria-valuenow="${finit}" aria-valuetext="${heureTexte(debut + finit)}" style="left:${(((finit + decalage) / duree) * 100).toFixed(3)}%">\
<em>${heureTexte(debut + finit)}</em></span>`;
    return html`${part}${repere}`;
  })}`;
}

/** Les étapes d'une rangée, un jour préparé : une part par étape, à sa place dans le temps ; un contour quand ce jour ne suit
 *  pas l'emploi du temps. @param {RangeeDeNiveau} rangee @param {number} numero @param {number} duree */
function etapesHtml({ niveau, decalage, etapes }, numero, duree) {
  return html`${etapes.map(({ titre, commence, finit, avec, prevu }, rang) => {
    const place = placeHtml({ commence: commence + decalage, finit: finit + decalage }, duree),
      genre = avec === undefined ? " parDefaut" : "",
      classes = `partDePresence${avec === false ? "" : " avecLEnseignant"}${genre}${avec === prevu ? "" : " propreAuJour"}`,
      quoi = `${titre} : ${avec === undefined ? "rien de réglé" : nomDeLaPresence(avec)}`;
    return (
      place &&
      html`<button type="button" class="${classes}" data-etape-presence="${numero}|${rang}" style="${place}" title="${quoi}" \
aria-label="${niveau}, étape ${rang + 1}, ${quoi}. Toucher pour changer"><b>${rang + 1}</b><span>${titre}</span></button>`
    );
  })}`;
}

/** Une rangée : le niveau, sa frise et, au bout, ses boutons : ajouter un relais, revenir à l'emploi du temps.
 *  @param {RangeeDeNiveau} rangee @param {number} numero @param {{duree: number, date: ?Date}} cadre */
function rangeeHtml(rangee, numero, { duree, date }) {
  const { niveau, creneau, autre, etapes, propre } = rangee,
    pastille = coursDouble() && html`<span class="pastilleNiveau${marqueDuNiveau(niveau)}">${niveau}</span>`,
    ajouter =
      !etapes.length &&
      html`<button type="button" class="btn mini" data-ajouter-relais="${numero}" title="Ajouter un relais" \
aria-label="${niveau} : ajouter un relais">${svg("ajouter")}</button>`,
    revenir =
      date &&
      propre &&
      html`<button type="button" class="btn mini" data-comme-prevu="${numero}" title="Comme l'emploi du temps" \
aria-label="${niveau} : comme l'emploi du temps">${svg("annuler")}</button>`,
    frise = etapes.length ? etapesHtml(rangee, numero, duree) : momentsHtml(rangee, numero, duree);
  return html`<div class="rangeeDePresence">${autre && html`<small class="nomDePresence">${creneau.titre}</small>`}${pastille}\
<div class="friseDePresence">${frise}</div><span class="boutonsDePresence">${ajouter}${revenir}</span></div>`;
}

/** Une bande qui dit avec quel niveau est l'enseignant, minute par minute. @param {Passage[]} passages @param {Creneau} creneau
 *  @param {number} duree */
function bandeDeLEnseignantHtml(passages, creneau, duree) {
  const debut = minutesDepuisMinuit(creneau.debut);
  return html`<div class="rangeeDePresence bandeDeLEnseignant" aria-hidden="true">${svg("personne", "iconeSvg iconeDeLEnseignant")}\
<div class="friseDePresence">${passages.map(({ niveaux, commence, finit }) => {
    const [seul, autre] = niveaux,
      marque = seul && !autre ? marqueDuNiveau(seul) : "";
    return html`<span class="passage${marque}${seul ? "" : " libre"}" style="${placeHtml({ commence: commence - debut, finit: finit - debut }, duree)}">\
<b>${niveaux.join(" + ") || "libre"}</b></span>`;
  })}</div></div>`;
}

/** « Avec l'enseignant ou en autonomie », dans le panneau d'une activité ; rien pour une pause ni pour une activité en même
 *  temps. @param {ContextePanneau} contexte @returns {string} */
function presenceHtml(contexte) {
  const { colonne, creneau, niveaux } = contexte,
    rangees = rangeesDesNiveaux(contexte);
  if (!rangees.length) return "";
  const date = dateDeLaColonne(colonne),
    duree = dureeDeLaFrise(creneau, rangees),
    regle = rangees.some(rangee => rangee.regle),
    passages = coursDouble() && regle ? passagesDeLEnseignant(planDeLaColonne(colonne), niveaux, creneau) : [],
    ensemble = passages.some(passage => passage.niveaux.length > 1),
    oublier =
      !date && regle && html`<button type="button" class="btn mini" data-sans-presence="">Ne rien régler</button>`;
  return html`<div class="grilleChamp presenceDeLEnseignant">Avec l'enseignant ou en autonomie
    <div class="tableDePresence">${heuresHtml(creneau, duree)}${rangees.map((rangee, numero) => rangeeHtml(rangee, numero, { duree, date }))}
    ${passages.length ? bandeDeLEnseignantHtml(passages, creneau, duree) : ""}</div>
    <p class="small">${regle ? phraseDesPassages(passages) : "Rien de réglé : rien ne s'affiche en classe. Toucher la frise pour choisir."}\
${ensemble ? html` <b>Deux niveaux en même temps.</b>` : ""}</p>${oublier}</div>`;
}

/* ---------- les gestes ---------- */

/** Écrit les moments d'un niveau dans une activité. @param {Creneau|undefined} creneau @param {string} niveau
 *  @param {Moment[]} moments */
function ecrireLesMoments(creneau, niveau, moments) {
  if (creneau) creneau.enseignant = { ...creneau.enseignant, [niveau]: moments };
}

/** Un geste sur une rangée. Le premier réglage répond aussi pour les autres : l'enseignant laisse un niveau pour rejoindre
 *  l'autre ; chacun se règle ensuite seul. Dans l'emploi du temps, le réglage d'un ancien fichier Excel (avec) devient des
 *  moments ; un jour préparé n'écrit que ce qui lui est propre.
 *  @param {Creneau[]} plan la copie du plan, modifiée
 *  @param {{rangees: RangeeDeNiveau[], choisie: RangeeDeNiveau, unJour: boolean}} cadre @param {Geste} geste */
function regler(plan, { rangees, choisie, unJour }, geste) {
  const { niveau, etapes } = choisie,
    premier = !rangees.some(({ regle }) => regle);
  for (const rangee of rangees) {
    const activite = retrouver(plan, rangee.creneau),
      dejaRegle = momentsDuNiveau(rangee.creneau, rangee.niveau).length > 0;
    if (rangee === choisie || (dejaRegle && !unJour))
      ecrireLesMoments(activite, rangee.niveau, momentsAEcrire(rangee.moments));
  }
  if (!unJour) for (const rangee of rangees) delete retrouver(plan, rangee.creneau)?.avec;
  const creneau = retrouver(plan, choisie.creneau);
  if (!creneau) return;
  geste(creneau, choisie);
  if (!premier) return;
  let vue = retrouver(activitesDuNiveauDansLePlan(plan, niveau), choisie.creneau);
  // sans étapes à régler une par une, ce sont les moments de la frise qui comptent
  if (vue && !etapes.length) vue = sansSeance(vue);
  const reglage = vue ? momentsDansLaJournee(vue, niveau) : [];
  for (const rangee of rangees)
    if (rangee !== choisie)
      ecrireLesMoments(
        retrouver(plan, rangee.creneau),
        rangee.niveau,
        momentsEnFace(rangee.creneau, reglage, rangee.niveau === niveau)
      );
}

/** Écrit dans la séance de ce niveau avec qui se fait une étape ; undefined : plus rien, elle suit les moments.
 *  @param {Creneau} creneau @param {string} niveau @param {number} rang @param {boolean|undefined} avec */
function ecrireDansLEtape(creneau, niveau, rang, avec) {
  const variante = creneau.variantesParNiveau?.[niveau],
    porteur = variante?.contenu ? variante : creneau;
  porteur.contenu = avecQuiDansLEtape(porteur.contenu || "", rang, avec);
}

/** Choisit avec qui se fait une étape ; comme le prévoient les moments : rien ne s'écrit dans la séance.
 *  @param {Creneau} creneau @param {RangeeDeNiveau} rangee @param {number} rang @param {boolean} avec */
function choisirPourLEtape(creneau, { niveau, moments, etapes }, rang, avec) {
  const { commence, finit } = etapes[rang],
    prevu = avecLEnseignantA(moments, (commence + finit) / 2);
  ecrireDansLEtape(creneau, niveau, rang, avec === prevu ? undefined : avec);
}

/** Un jour préparé revient à l'emploi du temps, pour un niveau. @type {Geste} */
function suivreLEmploiDuTemps(creneau, { niveau, etapes }) {
  etapes.forEach((_, rang) => ecrireDansLEtape(creneau, niveau, rang, undefined));
  if (creneau.enseignant) delete creneau.enseignant[niveau];
}

/** Glisser un repère : il suit le doigt, de cinq en cinq minutes, et l'heure s'écrit au-dessus ; rien n'est enregistré avant
 *  de le lâcher. @param {HTMLElement} repere @param {RangeeDeNiveau} rangee @param {number} rang
 *  @param {number} duree celle de la frise @param {(minute: number) => void} poser */
function glisserLeRepere(repere, { creneau, decalage, moments }, rang, duree, poser) {
  const debut = minutesDepuisMinuit(creneau.debut),
    cadre = /** @type {HTMLElement} */ (repere.parentElement).getBoundingClientRect();
  let minute = moments[rang].finit;
  /** @param {PointerEvent} evenement */
  const suivre = evenement => {
    const visee = ((evenement.clientX - cadre.left) / cadre.width) * duree - decalage;
    minute = deplacerLeRelais(moments, rang, visee)[rang]?.jusqua ?? minute;
    repere.style.left = `${((minute + decalage) / duree) * 100}%`;
    /** @type {HTMLElement} */ (repere.firstElementChild).textContent = heureTexte(debut + minute);
  };
  const lacher = () => {
    repere.removeEventListener("pointermove", suivre);
    if (minute !== moments[rang].finit) poser(minute);
  };
  repere.addEventListener("pointermove", suivre);
  repere.addEventListener("pointerup", lacher, { once: true });
  repere.addEventListener("pointercancel", lacher, { once: true });
}

/** Les touches d'un repère : les flèches déplacent le relais de cinq minutes. @param {string} touche @returns {number} */
function pasDeLaTouche(touche) {
  if (["ArrowRight", "ArrowUp"].includes(touche)) return PAS_DES_RELAIS;
  return ["ArrowLeft", "ArrowDown"].includes(touche) ? -PAS_DES_RELAIS : 0;
}

/** Branche un repère : le glisser, ou les flèches. @param {HTMLElement} repere @param {RangeeDeNiveau} rangee
 *  @param {number} rang @param {number} duree @param {(minute: number) => void} poser */
function brancherLeRepere(repere, rangee, rang, duree, poser) {
  repere.addEventListener("pointerdown", evenement => {
    repere.setPointerCapture(evenement.pointerId);
    glisserLeRepere(repere, rangee, rang, duree, poser);
  });
  repere.addEventListener("keydown", evenement => {
    const pas = pasDeLaTouche(evenement.key),
      { finit } = rangee.moments[rang];
    if (!pas) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    poser(deplacerLeRelais(rangee.moments, rang, finit + pas)[rang]?.jusqua ?? finit);
  });
}

/** Branche les frises du panneau. @param {ContextePanneau} contexte */
function brancherPresence(contexte) {
  const { panneau, creneau, colonne, maj } = contexte,
    rangees = rangeesDesNiveaux(contexte),
    unJour = !!dateDeLaColonne(colonne);
  /** @param {string} selecteur @param {string} donnee le nom de son attribut data-
   *  @param {(rangee: RangeeDeNiveau, rang: number, bouton: HTMLElement) => void} brancher */
  const pourChaque = (selecteur, donnee, brancher) =>
    panneau.querySelectorAll(selecteur).forEach(bouton => {
      const [numero, rang] = String(bouton.dataset[donnee]).split("|").map(Number);
      brancher(rangees[numero], rang, bouton);
    });
  /** @param {RangeeDeNiveau} rangee @param {string} quoi @param {Geste} geste */
  const faire = (rangee, quoi, geste) =>
    maj(
      // les moments se comptent depuis le début de l'activité, celle d'un autre niveau n'étant pas celle du panneau
      (_, plan) =>
        rangPourUnGeste(plan, telleQueConnue(contexte, rangee.creneau)) >= 0 &&
        regler(plan, { rangees, choisie: rangee, unJour }, geste),
      html`« ${rangee.creneau.titre} », ${rangee.niveau} : ${quoi}`,
      { memePlace: true }
    );
  /** @param {RangeeDeNiveau} rangee @param {string} quoi @param {Moment[]} moments */
  const poserLesMoments = (rangee, quoi, moments) =>
    faire(rangee, quoi, actuel => ecrireLesMoments(actuel, rangee.niveau, moments));
  pourChaque("[data-moment]", "moment", (rangee, rang, bouton) => {
    const { moments } = rangee;
    bouton.onclick = () =>
      poserLesMoments(rangee, nomDeLaPresence(!moments[rang].avec), basculerLeMoment(moments, rang));
  });
  pourChaque("[data-ajouter-relais]", "ajouterRelais", (rangee, _, bouton) => {
    bouton.onclick = () => poserLesMoments(rangee, "un relais de plus", ajouterUnRelais(rangee.moments));
  });
  pourChaque("[data-relais]", "relais", (rangee, rang, repere) =>
    brancherLeRepere(repere, rangee, rang, dureeDeLaFrise(creneau, rangees), minute =>
      poserLesMoments(
        rangee,
        `relais à ${heureTexte(minutesDepuisMinuit(rangee.creneau.debut) + minute)}`,
        deplacerLeRelais(rangee.moments, rang, minute)
      )
    )
  );
  pourChaque("[data-etape-presence]", "etapePresence", (rangee, rang, bouton) => {
    const { titre, avec } = rangee.etapes[rang],
      choisi = avec === false;
    bouton.onclick = () =>
      faire(rangee, `${titre}, ${nomDeLaPresence(choisi)}`, actuel => choisirPourLEtape(actuel, rangee, rang, choisi));
  });
  pourChaque("[data-comme-prevu]", "commePrevu", (rangee, _, bouton) => {
    bouton.onclick = () => faire(rangee, "comme l'emploi du temps", suivreLEmploiDuTemps);
  });
  const oublier = panneau.querySelector("[data-sans-presence]");
  if (oublier)
    oublier.onclick = () =>
      maj(
        (_, plan) => {
          for (const rangee of rangees) {
            const activite = retrouver(plan, rangee.creneau);
            delete activite?.enseignant;
            delete activite?.avec;
          }
        },
        html`« ${creneau.titre} » : rien de réglé pour l'enseignant`
      );
}

export { presenceHtml, brancherPresence };
