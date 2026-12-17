/* Cours double : les colonnes par niveau dans « En ce moment » (couloirs) et l'écran des consignes en autonomie
   (Autonomie : la vue « auto »).
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js), le plan du jour (autresNiveaux), les niveaux de la
     classe (eleves/), les consignes (documents/consignes.js) et le socle. Les fiches de préparation s'y inscrivent
     (Autonomie.declarerFiches, depuis preparer/fiches-preparation.js).
   Données : écrit la section « consignes » des fichiers du jour (par ecrireJour : les consignes du jour, par activité
     et par niveau).
   Accroches : déclare la vue « auto » (declarerVue).
   Pourquoi ainsi : les profils de niveau (Profils, PROFIL_DEFAUT) sont dans rituels/profils-niveaux.js et les consignes
     (étapes, pictogrammes) dans documents/consignes.js : les rituels et la fenêtre des documents les
     emploient, et ce module emploie les rituels et les documents. */
import { memeJour } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { heureTexte, maintenant, minutesDepuisMinuit, plage } from "../coeur/temps.js";
import { afficherVue, declarerVue, montrerJournee, vue } from "../coeur/vues.js";
import { etapesConsigne, pictoConsigne } from "../documents/consignes.js";
import { coursDouble, ecrireJour, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { couleur, etatJournee, tempsActivite } from "./deroule.js";
import { autresNiveaux } from "./edt-modele.js";

/* la voie d'un niveau à l'instant ref (minutes) : le créneau lui-même pour le premier niveau, le créneau de sa propre
   piste s'il en a une, sinon ce que le créneau prévoit pour lui (null : rien de prévu) */
function voieDuNiveau(creneau, niveau, indice, autres, ref) {
  // le premier niveau : le créneau lui-même
  if (indice === 0)
    return {
      v: niveau,
      titre: creneau.titre,
      detail: creneau.detail,
      avec: creneau.avec,
      type: creneau.type,
      icone: creneau.icone,
    };
  // un niveau qui a sa propre piste dans l'emploi du temps : son créneau de cet instant
  const autre = autres.find(autre => autre.v === niveau);
  if (autre) {
    const j = Math.max(
        0,
        autre.sl.findIndex(
          creneau => minutesDepuisMinuit(creneau.debut) <= ref && ref < minutesDepuisMinuit(creneau.fin)
        )
      ),
      x = autre.sl[j],
      suite = autre.sl[j + 1];
    return {
      v: niveau,
      titre: x.titre,
      detail: x.contenu || x.detail,
      avec: x.avec || creneau.avec,
      type: x.type,
      icone: x.icone,
      plage: x.debut !== creneau.debut || x.fin !== creneau.fin ? plage(x) : "",
      suite,
    };
  }
  // sinon, ce que le créneau prévoit pour ce niveau
  return creneau.variantesParNiveau?.[niveau]
    ? {
        v: niveau,
        type: creneau.type,
        icone: creneau.icone,
        ...creneau.variantesParNiveau[niveau],
        avec: creneau.avec,
      }
    : null;
}

/* qui est avec la voie : l'enseignant (« avec »), personne (« auto » : en autonomie), ou rien de dit */
function etatDeLaVoie(voie) {
  if (!voie.avec) return "";
  return voie.avec === "tous" || voie.avec === voie.v ? "avec" : "auto";
}

/* en tête de la voie : « avec l'enseignant », ou le bouton qui affiche ses consignes en grand (autonomie) */
function avecQuiHtml(voie) {
  const etat = etatDeLaVoie(voie);
  if (etat === "avec")
    return html`<i class="couloirAvecEnseignant">${html.brut(svg("personne", "iconeSvg iconeDansTexte"))}avec l'enseignant</i>`;
  if (etat === "auto")
    return html`<button class="btn mini" data-auto="${voie.v}" title="Afficher \
les consignes de ce niveau en grand">${html.brut(svg("ecran", "iconeSvg iconeDansTexte"))}Autonomie</button>`;
  return "";
}

/* sous le titre de la voie : son horaire s'il diffère, ce qui se fait, puis la suite */
function detailsDeLaVoieHtml(voie) {
  const horaire = voie.plage && html`<small class="couloirHoraire">${voie.plage}</small>`,
    detail = voie.detail && html`<span class="couloirDetail">${voie.detail}</span>`,
    suite =
      voie.suite &&
      html`<span class="couloirSuite">puis, à ${heureTexte(minutesDepuisMinuit(voie.suite.debut))} : ${voie.suite.titre}</span>`;
  return html`${horaire}${detail}${suite}`;
}

/** les couloirs de l'activité en cours : un par niveau. Un niveau peut avoir ses propres créneaux, avec
   d'autres horaires : on montre celui du moment (ou le premier), puis le suivant pendant ce créneau. */
function couloirs(creneau, jourD = maintenant()) {
  if (!coursDouble() || !creneau) return null;
  const niveaux = niveauxClasse(),
    premierNiveau = niveaux[0],
    autres = autresNiveaux(jourD, creneau.debut, creneau.fin),
    moment = maintenant(),
    minutesActuelles = memeJour(jourD, moment) ? moment.getHours() * 60 + moment.getMinutes() : -1;
  const ref =
    minutesActuelles >= minutesDepuisMinuit(creneau.debut) && minutesActuelles < minutesDepuisMinuit(creneau.fin)
      ? minutesActuelles
      : minutesDepuisMinuit(creneau.debut);
  const lanes = niveaux.map((niveau, indice) => voieDuNiveau(creneau, niveau, indice, autres, ref)).filter(Boolean);
  if (lanes.length < 2 && !creneau.avec) return null;
  /* plusieurs niveaux : une colonne par niveau, côte à côte — le
     niveau et qui est avec l'enseignant en tête, puis l'activité (pictogramme, titre en grand), son horaire s'il diffère,
     ce qui se fait, la suite */
  const bloc = el(
    "div",
    { class: `couloirs${lanes.length > 1 ? " couloirsEnColonnes" : ""}`, style: `--nl:${lanes.length}` },
    html`${lanes.map(
      voie =>
        html`<div class="couloirNiveau ${etatDeLaVoie(voie)}" style="--c:${couleur(voie.type)}">
      <div class="cl2Tete"><span class="pastilleNiveau${voie.v !== premierNiveau ? " n2" : ""}">${voie.v}</span>${avecQuiHtml(voie)}</div>
      <div class="couloirTitre"><b><span class="cl2Ic" style="background:${couleur(voie.type)}">${html.brut(svg(voie.icone || "etoile"))}</span>\
${voie.titre}</b>${detailsDeLaVoieHtml(voie)}</div></div>`
    )}`
  );
  bloc
    .querySelectorAll("[data-auto]")
    .forEach(bouton => (bouton.onclick = () => Autonomie.ouvrir(bouton.dataset.auto)));
  return bloc;
}
/* la pastille du niveau affiché (rien : les consignes de toute la classe) */
function pastilleDuNiveauHtml(niveau) {
  if (!niveau) return "";
  return html`<span class="pastilleNiveau grand${niveau !== niveauxClasse()[0] ? " n2" : ""}">${niveau}</span>`;
}

/* le temps qui reste à l'activité, ou son horaire prévu quand elle n'a pas encore commencé */
function tempsAutonomieTexte(temps, reste, creneau) {
  if (!temps) return `Prévu : ${plage(creneau)}`;
  if (temps.reste < 0) return "Temps écoulé";
  return reste >= 60 ? `Encore ${heureTexte(reste)}` : `Encore ${reste} min`;
}

/* le nom de la phase en cours, sous le titre, quand une fiche de préparation est liée */
function phaseDeLaFicheHtml(fiche) {
  return fiche ? html`<small class="autonomiePhase">${fiche.sous}</small>` : "";
}

/* l'activité suivante, en bas de l'écran */
function ensuiteHtml(suite) {
  return suite ? html`<b>Ensuite :</b> ${suite.titre}` : "";
}

/* les consignes, une par ligne avec son pictogramme ; sans consigne, comment en écrire */
function etapesHtml(etapes, fiche) {
  if (!etapes.length)
    return html`<li class="vide">${fiche ? "Pas de consigne écrite pour cette phase" : "Pas encore de consignes"} \
: cliquez sur « ✎ Consignes » pour les écrire (une par ligne).</li>`;
  return etapes.map(
    etape =>
      html`<li><span class="pictoEtapeAutonomie">${html.brut(svg(pictoConsigne(etape)))}</span><span>${etape}</span></li>`
  );
}

/* en cours double, un bouton par niveau pour passer de l'un à l'autre */
function boutonsDesNiveauxHtml(niveauAffiche) {
  if (!coursDouble()) return "";
  return niveauxClasse().map(
    niveau =>
      html`<button class="btn${(niveauAffiche || niveauxClasse()[0]) === niveau ? " on" : ""}" data-niveau-autonomie="${niveau}">${niveau}</button>`
  );
}

/* une fiche en plusieurs phases : phase précédente, numéro de la phase, phase suivante */
function phasesHtml(fiche) {
  if (!(fiche && fiche.n > 1)) return "";
  const precedent = fiche.k ? "" : html` disabled`,
    suivant = fiche.k < fiche.n - 1 ? "" : html` disabled`;
  return html`<span class="auPhN" role="group" aria-label="Phases de la séance">\
<button class="btn" data-aph="${fiche.k - 1}" title="Phase précédente" aria-label="Phase précédente"${precedent}>${html.brut(svg("precedent"))}</button>\
<b>Phase ${fiche.k + 1} sur ${fiche.n}</b>\
<button class="btn" data-aph="${fiche.k + 1}" title="Phase suivante" aria-label="Phase suivante"${suivant}>${html.brut(svg("suivant"))}</button></span>`;
}

/** L'écran des consignes en autonomie (vue « auto ») : les consignes de l'activité en cours, en grand, pour un niveau (ouvrir(niv)). */
const Autonomie = {
  /* les fiches de préparation (preparer/fiches-preparation.js) s'inscrivent ici : la consigne de la phase en cours, la
     phase suivante ou précédente, écrire une consigne (ce module n'importe pas Préparer) */
  fiches: null,
  /** Les fiches de préparation s'inscrivent. @param {*} fonction le module Fiches de préparation (consignes, allerPhase, ecrireConsigne) */
  declarerFiches(fonction) {
    this.fiches = fonction;
  },
  niv: null,
  minut: null,
  ouvrir(niveau) {
    this.niv = niveau || null;
    afficherVue("auto");
  },
  /** Choisit la fiche d'autonomie à proposer. */
  choisir(x) {
    if (!x) return null;
    const base = { titre: x.titre, detail: x.detail, type: x.type, icone: x.icone, ressources: x.ressources };
    if (!this.niv || this.niv === niveauxClasse()[0]) return base;
    const moment = maintenant(),
      minutes = moment.getHours() * 60 + moment.getMinutes(),
      piste = autresNiveaux(moment, x.debut, x.fin).find(groupe => groupe.v === this.niv);
    if (piste) {
      const y =
        piste.sl.find(
          creneau => minutesDepuisMinuit(creneau.debut) <= minutes && minutes < minutesDepuisMinuit(creneau.fin)
        ) || piste.sl[0];
      return { titre: y.titre, detail: y.contenu || y.detail, type: y.type, icone: y.icone, ressources: y.ressources };
    }
    return x.variantesParNiveau?.[this.niv] ? { ...base, ...x.variantesParNiveau[this.niv] } : base;
  },
  /** Dessine la zone des autres niveaux. */
  rendre() {
    const ecran = $("#vueAutonomie");
    if (!ecran || ecran.classList.contains("hidden")) return;
    clearInterval(this.minut);
    this.minut = setInterval(() => {
      if (vue === "auto") this.rendre();
      else clearInterval(this.minut);
    }, 15000);
    const e = etatJournee();
    if (e.type !== "cours") return this.rendreSansActivite(ecran);
    const creneau = e.sl[e.i],
      activiteChoisie = this.choisir(creneau),
      suite = this.choisir(e.sl[e.i + 1]),
      cle = this.niv || "_";
    const perso = jour().consignes?.[e.i]?.[cle];
    /* la fiche de préparation liée à l'activité (preparer/fiches-preparation.js) : la consigne de la phase en cours,
       la même fiche que « En ce moment » ; sans fiche, les consignes du jour ou la description de l'activité */
    const fiche = this.fiches.consignes(activiteChoisie, creneau, e);
    const etapes = fiche ? fiche.etapes : etapesConsigne(perso ?? activiteChoisie.detail);
    const temps = e.debut ? tempsActivite(creneau, e.debut) : null,
      reste = temps ? Math.ceil(temps.reste) : null;
    const pictogramme = html.brut(svg(activiteChoisie.icone || "etoile"));
    ecran.innerHTML = html`<div class="ecranAutonomie">
      <div class="autonomieEntete">${pastilleDuNiveauHtml(this.niv)}<span class="autonomieMention">${this.niv ? "En autonomie" : "Consignes"}</span><span style="flex:1"></span>
        <div class="tempsAutonomie${temps && temps.reste < 0 ? " dep" : ""}">${tempsAutonomieTexte(temps, reste, creneau)}</div></div>
      <div class="auTitre"><span class="autonomiePictogramme" style="background:${couleur(activiteChoisie.type)}">${pictogramme}</span>\
<span class="auTiT">${activiteChoisie.titre}${phaseDeLaFicheHtml(fiche)}</span></div>
      <ol class="etapesAutonomie">${etapesHtml(etapes, fiche)}</ol>
      <div class="auBas"><span>${ensuiteHtml(suite)}</span><span style="flex:1"></span>
        ${boutonsDesNiveauxHtml(this.niv)}
        ${phasesHtml(fiche)}
        <button class="btn" id="boutonConsignesAutonomie">${html.brut(svg("crayonEdit"))} Consignes</button>\
<button class="btn actionPrincipale" id="boutonRetourJournee">${html.brut(svg("fermer"))} Retour à la journée</button></div></div>`;
    $("#boutonRetourJournee", ecran).onclick = () => montrerJournee();
    ecran.querySelectorAll("[data-niveau-autonomie]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.niv = bouton.dataset.niveauAutonomie;
          this.rendre();
        })
    );
    ecran
      .querySelectorAll("[data-aph]")
      .forEach(
        bouton =>
          (bouton.onclick = () => this.fiches.allerPhase(fiche.fichePreparation, creneau, e, +bouton.dataset.aph))
      );
    $("#boutonConsignesAutonomie", ecran).onclick = () => this.ecrireConsignes(fiche, activiteChoisie, etapes, e, cle);
  },
  /* aucune activité en cours : seulement le retour à la journée */
  rendreSansActivite(ecran) {
    ecran.innerHTML = html`<div class="ecranAutonomie"><div class="auTitre">Pas d'activité en cours</div>\
<div class="auBas"><span style="flex:1"></span><button class="btn" id="boutonRetourJournee">${html.brut(svg("fermer"))} Retour à la journée</button></div></div>`;
    $("#boutonRetourJournee", ecran).onclick = () => montrerJournee();
  },
  /* « Consignes » : celle de la phase dans la fiche de préparation, sinon les consignes du jour (une par ligne) */
  async ecrireConsignes(fiche, activiteChoisie, etapes, e, cle) {
    if (fiche) {
      if (await this.fiches.ecrireConsigne(fiche, activiteChoisie)) this.rendre();
      return;
    }
    const texteSaisi = await Dialogue.saisir({
      titre: `Consignes : ${activiteChoisie.titre}`,
      multi: true,
      valeur: etapes.join("\n"),
      ok: "Enregistrer",
      aide: "Une consigne par ligne. Elles valent pour aujourd'hui ; pour les garder toutes les semaines, écrivez-les dans la colonne « Détail » du fichier Excel.",
    });
    if (texteSaisi == null) return;
    const copie = structuredClone(jour().consignes || {});
    copie[e.i] = { ...(copie[e.i] || {}), [cle]: texteSaisi.trim() };
    ecrireJour({ consignes: copie });
    this.rendre();
  },
};
declarerVue("auto", { rendre: () => Autonomie.rendre() });

export { couloirs, Autonomie };
