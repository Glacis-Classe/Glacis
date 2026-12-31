/* L'écran des consignes en autonomie (Autonomie : la vue « auto »), en grand, pour toute la classe ou pour un niveau d'un
   cours double. Les colonnes par niveau de la carte « En ce moment » sont dans colonnes-du-moment.js.
   Couche : fonctions (journee/). Emploie le déroulé et l'endroit où en est chaque niveau (deroule.js), la séance suivie
     (seance-suivie.js : la phase montrée est la même que dans « En ce moment »), les fiches liées (seance-preparee.js), les
     niveaux de la classe (eleves/), les consignes (documents/consignes.js) et le socle.
   Données : écrit la section « consignes » des fichiers du jour (par ecrireJour : les consignes du jour, par activité
     et par niveau, consignes-du-jour.js).
   Accroches : déclare la vue « auto » (declarerVue).
   Pourquoi ainsi : les profils de niveau (Profils, PROFIL_DEFAUT) sont dans rituels/profils-niveaux.js et les consignes
     (étapes, pictogrammes) dans documents/consignes.js : les rituels et la fenêtre des documents les
     emploient, et ce module emploie les rituels et les documents. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { heureTexte, minutesDepuisMinuit, plage, typographieFrancaise } from "../coeur/temps.js";
import { afficherVue, declarerVue, montrerJournee, vue } from "../coeur/vues.js";
import { etapesConsigne, pictoConsigne } from "../documents/consignes.js";
import { coursDouble, ecrireJour, jour, marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { cleDesEtapesDe } from "./bilan-par-niveau.js";
import { avecLaConsigne, consigneEcrite, consignesDeLaSeance } from "./consignes-du-jour.js";
import { couleur, Deroule, etatJournee, tempsActivite } from "./deroule.js";
import { pictogrammeDuCreneau } from "./pictogramme-du-creneau.js";
import { FichesLiees, texteDeLaSeance } from "./seance-preparee.js";
import { choisirLEtape, rangDeLEtapeMontree, seanceSuivie } from "./seance-suivie.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./seance-suivie.js").SeanceSuivie} SeanceSuivie */
/** L'activité montrée en autonomie : son titre, sa matière, son pictogramme.
 *  @typedef {{titre: string, type?: string, icone?: string, modifType?: boolean}} ActiviteEnAutonomie */
/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */
/** Ce que l'écran montre (Autonomie.situation) ; prevu : ce que ce niveau, ou la classe, fait en ce moment, et ses horaires.
 *  @typedef {{e: EtatDeLaJournee, prevu: {debut: string, fin: string}, temps: ?{reste: number},
 *    choisie: ActiviteEnAutonomie, seance: SeanceSuivie, suite?: ActiviteEnAutonomie}} SituationMontree */
/** La phase montrée d'une fiche de préparation : la fiche (id), la séance qui la suit (cle), son nom et sa modalité (nom), ses
 *  consignes, son rang parmi nombre phases.
 *  @typedef {{id: string, cle: string, nom: string, consignes: string[], rang: number, nombre: number}} PhaseMontree */

/** Les tailles essayées pour les consignes, en rem ; à la plus petite, on les lit encore du fond de la classe. */
const TAILLES_DES_CONSIGNES = ["2.5", "2.3", "2.1", "1.9", "1.8", "1.7", "1.6", "1.5"];

/** Une activité du plan, telle que l'écran la montre. @param {ActiviteDuJour} activite @returns {ActiviteEnAutonomie} */
const enAutonomie = ({ titre, type, icone, modifType }) => ({ titre, type, icone, modifType });

/** L'activité qu'un niveau fait en ce moment : de celles qu'il enchaîne pendant son créneau, la dernière commencée.
 *  @param {CreneauDeNiveau} creneau @param {number} ecoule minutes depuis le début du créneau */
function activiteDuNiveau({ activites, debut }, ecoule) {
  const commencees = activites.filter(
    activite => minutesDepuisMinuit(activite.debut) - minutesDepuisMinuit(debut) <= ecoule
  );
  return commencees.at(-1) || activites[0];
}

/** La séance suivie d'une activité, telle que la suit aussi la carte « En ce moment ». @param {ActiviteDuJour} activite
 *  @param {number} rang celui de son créneau dans la journée @param {string} niveau
 *  @param {number|undefined} ecoule minutes depuis son début ; absent : elle n'a pas commencé */
const seanceEnAutonomie = (activite, rang, niveau, ecoule) =>
  seanceSuivie(activite, {
    texte: texteDeLaSeance(activite),
    cle: cleDesEtapesDe(activite, rang),
    ecoule: ecoule ?? 0,
    commencee: ecoule !== undefined,
    niveau,
  });

/** La phase à montrer d'une séance écrite dans une fiche : celle que montre « En ce moment » ; toutes cochées, la dernière.
 *  null : la séance n'est pas dans une fiche, ou la fiche n'a pas de phases. @param {SeanceSuivie} seance @returns {?PhaseMontree} */
function phaseAMontrer(seance) {
  const { fiche, etapes, cle } = seance,
    nombre = fiche?.etapes.length ?? 0;
  if (!fiche || !nombre) return null;
  const montree = rangDeLEtapeMontree(seance),
    rang = montree < 0 ? nombre - 1 : montree,
    { titre, modalite, consigne } = etapes[rang];
  return {
    id: fiche.id,
    cle,
    nom: [titre, modalite].filter(Boolean).join(" · "),
    consignes: etapesConsigne(consigne),
    rang,
    nombre,
  };
}

/** la pastille du niveau affiché (rien : les consignes de toute la classe) @param {?string} niveau */
function pastilleDuNiveauHtml(niveau) {
  if (!niveau) return "";
  return html`<span class="pastilleNiveau grand${marqueDuNiveau(niveau)}">${niveau}</span>`;
}

/** le temps qui reste à l'activité, ou son horaire prévu quand elle n'a pas encore commencé
 *  @param {?{reste: number}} temps @param {?number} reste (minutes, arrondi) @param {{debut: string, fin: string}} creneau */
function tempsAutonomieTexte(temps, reste, creneau) {
  if (!temps) return `Prévu : ${plage(creneau)}`;
  if (temps.reste < 0) return "Temps écoulé";
  return /** @type {number} */ (reste) >= 60
    ? `Encore ${heureTexte(/** @type {number} */ (reste))}`
    : `Encore ${reste} min`;
}

/** le nom de la phase montrée, sous le titre, quand une fiche de préparation est liée @param {?PhaseMontree} phase */
function nomDeLaPhaseHtml(phase) {
  return phase ? html`<small class="autonomiePhase">${phase.nom}</small>` : "";
}

/** l'activité suivante, en bas de l'écran @param {ActiviteEnAutonomie|undefined} suite */
function ensuiteHtml(suite) {
  return suite ? html`<b>Ensuite :</b> ${suite.titre}` : "";
}

/** les consignes, une par ligne avec son pictogramme ; sans consigne, comment en écrire
 *  @param {string[]} etapes @param {?PhaseMontree} phase */
function etapesHtml(etapes, phase) {
  if (!etapes.length)
    return html`<li class="vide">${phase ? "Pas de consigne écrite pour cette phase" : "Pas encore de consignes"} \
: cliquez sur « ✎ Consignes » pour les écrire (une par ligne).</li>`;
  return etapes.map(
    etape =>
      html`<li><span class="pictoEtapeAutonomie">${svg(pictoConsigne(etape))}</span><span>${typographieFrancaise(etape)}</span></li>`
  );
}

/** Rapetisse les consignes, si besoin, jusqu'à ce qu'elles tiennent toutes à l'écran : les élèves ne font pas défiler.
 *  @param {HTMLElement} liste */
function faireTenirLesConsignes(liste) {
  for (const taille of TAILLES_DES_CONSIGNES) {
    liste.style.setProperty("--taille-consigne", taille);
    if (liste.scrollHeight <= liste.clientHeight + 1) return;
  }
}

/** en cours double, un bouton par niveau pour passer de l'un à l'autre @param {?string} niveauAffiche */
function boutonsDesNiveauxHtml(niveauAffiche) {
  if (!coursDouble()) return "";
  return niveauxClasse().map(
    niveau =>
      html`<button class="btn${(niveauAffiche || niveauxClasse()[0]) === niveau ? " on" : ""}" data-niveau-autonomie="${niveau}">${niveau}</button>`
  );
}

/** une fiche en plusieurs phases : phase précédente, numéro de la phase, phase suivante @param {?PhaseMontree} phase */
function phasesHtml(phase) {
  if (!phase || phase.nombre < 2) return "";
  const { rang, nombre } = phase,
    precedent = rang ? "" : html` disabled`,
    suivant = rang < nombre - 1 ? "" : html` disabled`;
  return html`<span class="phasesDeLaSeance" role="group" aria-label="Phases de la séance">\
<button class="btn" data-montrer-phase="${rang - 1}" title="Phase précédente" aria-label="Phase précédente"${precedent}>${svg("precedent")}</button>\
<b>Phase ${rang + 1} sur ${nombre}</b>\
<button class="btn" data-montrer-phase="${rang + 1}" title="Phase suivante" aria-label="Phase suivante"${suivant}>${svg("suivant")}</button></span>`;
}

/** L'écran des consignes en autonomie (vue « auto ») : les consignes de l'activité en cours, en grand, pour un niveau (ouvrir(niv)). */
const Autonomie = {
  /** le niveau montré (null : toute la classe) @type {?string} */
  niveauMontre: null,
  /** la minuterie qui redessine l'écran @type {ReturnType<typeof setInterval>|undefined} */
  minut: /** @type {ReturnType<typeof setInterval>|undefined} */ (/** @type {unknown} */ (null)),
  /** @param {?string} [niveau] */
  ouvrir(niveau) {
    this.niveauMontre = niveau || null;
    afficherVue("auto");
  },
  /** Ce que l'écran montre : l'activité du niveau choisi, là où il en est (toute la classe sans niveau), la suivante et le
   *  temps ; e : la journée vue de là. @param {EtatDeLaJournee} etat @returns {SituationMontree} */
  situation(etat) {
    const place = Deroule.places(etat).find(({ niveau }) => niveau === this.niveauMontre);
    if (!place?.creneau) {
      const prevu = etat.plan[etat.i],
        suivante = etat.plan[etat.i + 1],
        temps = etat.debut ? tempsActivite(prevu, etat.debut) : null;
      return {
        e: etat,
        prevu,
        temps,
        choisie: enAutonomie(prevu),
        seance: seanceEnAutonomie(prevu, etat.i, niveauxClasse()[0], temps?.ecoule),
        suite: suivante && enAutonomie(suivante),
      };
    }
    const { creneau: prevu, piste, k, depuis } = place,
      temps = depuis ? tempsActivite(prevu, depuis) : null,
      activite = activiteDuNiveau(prevu, temps?.ecoule ?? 0),
      decalage = minutesDepuisMinuit(activite.debut) - minutesDepuisMinuit(prevu.debut),
      suivant = piste[k + 1];
    return {
      e: { ...etat, i: prevu.rang, debut: depuis },
      prevu,
      temps,
      choisie: enAutonomie(activite),
      seance: seanceEnAutonomie(activite, prevu.rang, prevu.niveau, temps ? temps.ecoule - decalage : undefined),
      suite: suivant && enAutonomie(activiteDuNiveau(suivant, 0)),
    };
  },
  /** Dessine la zone des autres niveaux. */
  rendre() {
    const ecran = /** @type {?ElementDePage} */ ($("#vueAutonomie"));
    if (!ecran || ecran.classList.contains("hidden")) return;
    clearInterval(this.minut);
    this.minut = setInterval(() => {
      if (vue === "auto") this.rendre();
      else clearInterval(this.minut);
    }, 15000);
    const etat = etatJournee();
    if (etat.type !== "cours") return this.rendreSansActivite(ecran);
    const { e, prevu, temps, choisie: activiteChoisie, seance, suite } = this.situation(etat),
      creneau = e.plan[e.i],
      cle = this.niveauMontre || "_";
    /* dans cet ordre : la consigne écrite à la main pour aujourd'hui ; celle de la fiche de préparation, pour la phase que
       montre « En ce moment » ; les étapes de la séance */
    const ecrites = etapesConsigne(consigneEcrite(jour().consignes, creneau, e.i, cle)),
      phase = ecrites.length ? null : phaseAMontrer(seance),
      etapes = ecrites.length ? ecrites : (phase?.consignes ?? consignesDeLaSeance(seance.lue));
    const reste = temps ? Math.ceil(temps.reste) : null,
      pictogramme = svg(pictogrammeDuCreneau(activiteChoisie));
    ecran.innerHTML = html`<div class="ecranAutonomie">
      <div class="autonomieEntete">${pastilleDuNiveauHtml(this.niveauMontre)}<span class="autonomieMention">${this.niveauMontre ? "En autonomie" : "Consignes"}</span><span style="flex:1"></span>
        <div class="tempsAutonomie${temps && temps.reste < 0 ? " dep" : ""}">${tempsAutonomieTexte(temps, reste, prevu)}</div></div>
      <div class="auTitre"><span class="autonomiePictogramme" style="background:${couleur(activiteChoisie.type)}">${pictogramme}</span>\
<span class="titreActiviteChoisie">${activiteChoisie.titre}${nomDeLaPhaseHtml(phase)}</span></div>
      <ol class="etapesAutonomie">${etapesHtml(etapes, phase)}</ol>
      <div class="auBas"><span>${ensuiteHtml(suite)}</span><span style="flex:1"></span>
        ${boutonsDesNiveauxHtml(this.niveauMontre)}
        ${phasesHtml(phase)}
        <button class="btn" id="boutonConsignesAutonomie">${svg("crayonEdit")} Consignes</button>\
<button class="btn actionPrincipale" id="boutonRetourJournee">${svg("fermer")} Retour à la journée</button></div></div>`;
    faireTenirLesConsignes(elementExige(".etapesAutonomie", ecran));
    elementExige("#boutonRetourJournee", ecran).onclick = () => montrerJournee();
    ecran.querySelectorAll("[data-niveau-autonomie]").forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => {
          this.niveauMontre = /** @type {string} */ (bouton.dataset.niveauAutonomie);
          this.rendre();
        })
    );
    ecran.querySelectorAll("[data-montrer-phase]").forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => {
          choisirLEtape(seance.cle, Number(bouton.dataset.montrerPhase));
          this.rendre();
        })
    );
    elementExige("#boutonConsignesAutonomie", ecran).onclick = () =>
      this.ecrireConsignes(phase, activiteChoisie, etapes, e, cle);
  },
  /** aucune activité en cours : seulement le retour à la journée @param {HTMLElement} ecran */
  rendreSansActivite(ecran) {
    ecran.innerHTML = html`<div class="ecranAutonomie"><div class="auTitre">Pas d'activité en cours</div>\
<div class="auBas"><span style="flex:1"></span><button class="btn" id="boutonRetourJournee">${svg("fermer")} Retour à la journée</button></div></div>`;
    elementExige("#boutonRetourJournee", ecran).onclick = () => montrerJournee();
  },
  /** « Consignes » : celle de la phase, réécrite dans la fiche de préparation ; sinon les consignes du jour (une par ligne)
   *  @param {?PhaseMontree} phase @param {ActiviteEnAutonomie} activiteChoisie @param {string[]} etapes
   *  @param {EtatDeLaJournee} e @param {string} cle le niveau montré (« _ » : toute la classe) */
  async ecrireConsignes(phase, activiteChoisie, etapes, e, cle) {
    if (phase) {
      if (await FichesLiees.ecrireLaConsigne(phase.id, phase.rang)) this.rendre();
      return;
    }
    const texteSaisi = await Dialogue.saisir({
      titre: `Consignes : ${activiteChoisie.titre}`,
      multi: true,
      valeur: etapes.join("\n"),
      ok: "Enregistrer",
      aide: "Une consigne par ligne, pour aujourd'hui seulement. Tout effacer fait revenir celles de la séance.",
    });
    if (texteSaisi == null) return;
    // l'activité de l'ouverture (e), même si la journée a avancé pendant qu'on écrivait
    ecrireJour({ consignes: avecLaConsigne(jour().consignes, e.plan[e.i], e.i, cle, texteSaisi.trim()) });
    this.rendre();
  },
};
declarerVue("auto", { rendre: () => Autonomie.rendre() });

export { Autonomie };
