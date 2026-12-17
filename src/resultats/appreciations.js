/* Résultats · appréciations et informations du livret (LSU).
   - Appréciations : la générale (1 500 caractères au plus) et une par discipline (600 au plus), pour chaque élève et
     chaque période du livret. Deux façons d'écrire : élève par élève, ou discipline par discipline pour toute la
     classe. Le positionnement de chaque discipline est calculé d'après la grille (NA, PA, A, D) et peut être corrigé.
   - Informations du livret : école (UAI), classe, directeur ou directrice, enseignant ou enseignante, découpage et
     dates des périodes, INE et accompagnements (PAP, PPRE…) des élèves. Ce sont les informations qu'attend un import
     dans le LSU (notice « LSUN import bilan » V1.22) ; l'export du fichier d'import viendra plus tard.
   Un bilan est complet pour le livret avec une appréciation générale et au moins trois disciplines positionnées.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (dialogues, actions,
     stockage), calendrier/ (les périodes), eleves/ (la liste de la classe) et propositions.js.
   Données : lit et écrit, dans resultats/resultats.json (Resultats.d et Resultats.ecrire), les appréciations (appr),
     les informations du livret (lsu) et les réglages de la notation (reglages) ; lit « cal » pour les dates des
     périodes ; ne lit que la classe des Réglages.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; déclare l'action « Fin de période » de l'assistant
     (Actions.declarer : dans les cinq derniers jours avant des vacances).
   Pourquoi ainsi : les gros gabarits (écran d'un élève, fenêtre du livret) sont coupés en petites méthodes qui rendent
     chacune un morceau de HTML ; la fenêtre « Réglages des résultats » vit à part, dans reglages-resultats.js. */
import { anneeScolaire, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { RES_DISC } from "./programme-cp.js";
import { Propositions } from "./propositions.js";
import { LSU_LIM, Resultats } from "./resultats.js";

const LSU_ACC = [
  ["PAP", "Plan d'accompagnement personnalisé"],
  ["PAI", "Projet d'accueil individualisé"],
  ["PPRE", "Programme personnalisé de réussite éducative"],
  ["PPS", "Projet personnalisé de scolarisation"],
  ["ULIS", "Unité localisée pour l'inclusion scolaire"],
  ["UPE2A", "Unité pédagogique pour élèves allophones arrivants"],
  ["RASED", "Aide du réseau d'aides spécialisées (RASED)"],
];
/** Les découpages de l'année dans le livret (5 périodes, 3 trimestres, 2 semestres) et les périodes de l'appli (P1 à P5) qui composent chacun. */
const LSU_DECOUPE = {
  5: { lettre: "P", n: "5 périodes", periodes: [[1], [2], [3], [4], [5]] },
  3: { lettre: "T", n: "3 trimestres", periodes: [[1, 2], [3], [4, 5]] },
  2: {
    lettre: "S",
    n: "2 semestres",
    periodes: [
      [1, 2, 3],
      [4, 5],
    ],
  },
};
const LSU_POS = {
  NA: "1 · objectifs non atteints",
  PA: "2 · partiellement atteints",
  A: "3 · atteints",
  D: "4 · dépassés",
  NE: "non évalué",
};
/* amorces et propositions : propositions.js */
/** La pastille du compteur de bilans complets, dans la barre de l'onglet. */
function compteurDuLivretHtml(compteurLivret) {
  const complet = compteurLivret.ok === compteurLivret.n && compteurLivret.n;
  const infoBulle =
    "Pastille verte : bilan complet (appréciation générale et au moins trois disciplines positionnées). Orange : marqué « à finir ». Vide : pas fini.";
  return html`<span class="rsCpl${complet ? " ok" : ""}" title="${infoBulle}">${compteurLivret.txt}</span>`;
}
/** Le bouton « Livret (LSU) » : orangé, avec la liste de ce qui manque, tant que les informations sont incomplètes. */
function boutonDuLivretHtml(manque) {
  const infoBulle = manque.length ? "À compléter : " + manque.join(", ") : "Les informations du livret sont complètes";
  return html`<button class="btn${manque.length ? " rsLsuA" : ""}" id="resultatsInfosLivret" title="${infoBulle}">${html.brut(svg("livre"))} Livret (LSU)</button>`;
}
/** Ce qu'attend le livret, en tête de sa fenêtre d'informations. */
const PRESENTATION_DU_LIVRET =
  "Ce qu'attend le livret scolaire unique pour recevoir les bilans de la classe. " +
  "L'UAI, l'identifiant de la classe et les INE se trouvent dans ONDE : demandez-les à la direction. " +
  "Ces données restent dans le dossier de la classe.";
/** L'aide de la partie « Élèves » de la fenêtre du livret. */
const AIDE_DES_ELEVES_DU_LIVRET =
  "INE : 11 caractères (sur la fiche de l'élève dans ONDE). Accompagnements : ils figurent dans le livret.";
/** Une personne de la fenêtre du livret (direction, enseignant) : civilité, nom, prénom (ids : les trois champs). */
function personneLsuHtml([idCivilite, idNom, idPrenom], personne) {
  const option = (valeur, affiche) =>
    html`<option value="${valeur}"${personne.civ === valeur ? html` selected` : ""}>${affiche}</option>`;
  const civilite = html`<select id="${idCivilite}">${option("MME", "Mme")}${option("M", "M.")}</select>`;
  const champNom = html`<input id="${idNom}" value="${personne.nom || ""}" placeholder="Nom">`,
    champPrenom = html`<input id="${idPrenom}" value="${personne.prenom || ""}" placeholder="Prénom">`;
  return html`<div class="resultatsChampsTroisColonnes">${civilite}${champNom}${champPrenom}</div>`;
}
/** Une ligne d'élève de la fenêtre du livret : son INE et ses accompagnements (boutons à bascule). */
function eleveLsuHtml(eleve, indice, livret) {
  const infos = livret.eleves[eleve] || {};
  const accompagnement = ([code, libelle]) =>
    html`<button class="btn mini${infos.acc?.includes(code) ? " on" : ""}" data-acc="${code}" title="${libelle}">${code}</button>`;
  const ine = html`<input class="lsIne" value="${infos.ine || ""}" maxlength="11" placeholder="INE" style="text-transform:uppercase">`;
  return html`<tr data-k="${indice}"><th>${eleve}</th><td>${ine}</td>
          <td class="rsAccB">${LSU_ACC.map(accompagnement)}</td></tr>`;
}
/** Ce que la suppression des remarques laisse en place, rappelé dans la confirmation. */
const GARDES_A_LA_SUPPRESSION =
  "Les positionnements et les marques « à finir » sont gardés. Cette suppression ne peut pas être annulée.";
/** Le panneau d'une proposition : son texte, ses raisons et les boutons pour s'en servir (aDuTexte : le champ est déjà rempli). */
function propositionHtml(proposition, aDuTexte) {
  const raisons = proposition.raisons.map(raison => html`<li>${raison}</li>`);
  const utiliser = html`<button class="btn mini actionPrincipale" data-action-proposition="mettre">${aDuTexte ? "Remplacer mon texte" : "Utiliser"}</button>`;
  const ajouter = aDuTexte
    ? html`<button class="btn mini" data-action-proposition="ajout">Ajouter à la suite</button>`
    : "";
  const autre = html`<button class="btn mini" data-action-proposition="autre">${html.brut(svg("actualiser"))} Autre formulation</button>`;
  const fermer = html`<button class="btn mini" data-action-proposition="x" title="Fermer">${html.brut(svg("fermer"))}</button>`;
  return html`<div class="rsPropH">${html.brut(svg("ampoule"))}<b>Proposition d'après les résultats</b><span style="flex:1"></span>${fermer}</div>
        <p class="rsPropT">${proposition.texte}</p><ul class="rsPropR">${raisons}</ul>
        <div class="rsPropB">${utiliser}${ajouter}${autre}<span class="small">À relire et à personnaliser.</span></div>`;
}
/** Le panneau qui remplace la proposition quand l'élève n'a encore aucun résultat (k : "g" pour l'appréciation générale). */
function sansPropositionHtml(k) {
  const precision = k === "g" ? "pour cette période" : "dans cette discipline pour cette période";
  const fermer = html`<button class="btn mini" data-action-proposition="x">${html.brut(svg("fermer"))}</button>`;
  const conseil = "Évaluez d'abord dans « Saisie » : la proposition s'appuie sur la grille.";
  return html`<div class="rsPropH"><b>Pas encore de résultats ${precision}</b><span style="flex:1"></span>${fermer}</div><p class="small">${conseil}</p>`;
}
/** Les deux boutons « pour toute la page » de l'écran par discipline : proposer un brouillon partout, tout supprimer. */
function boutonsTousPageHtml() {
  const proposer = "Écrire un brouillon pour chaque élève dont le champ est encore vide, d'après ses résultats";
  const supprimer = "Supprimer les remarques de tous les élèves sur cette page (une confirmation est demandée)";
  return boutonsTousHtml(proposer, supprimer);
}
/** Les deux boutons « pour tout l'élève » : proposer un brouillon partout, tout supprimer. */
function boutonsTousEleveHtml() {
  const proposer = "Écrire un brouillon dans chaque champ encore vide de cet élève, d'après ses résultats";
  const supprimer = "Supprimer toutes les remarques de cet élève pour cette période (une confirmation est demandée)";
  return boutonsTousHtml(proposer, supprimer);
}
/** Les deux boutons « pour tous » (proposer un brouillon dans les champs vides, tout supprimer), avec leurs info-bulles. */
function boutonsTousHtml(proposer, supprimer) {
  const boutonProposer = html`<button class="btn mini rsPropTous" data-proposer-tous title="${proposer}">${html.brut(svg("ampoule"))} Proposer pour les champs vides</button>`;
  return html`${boutonProposer}<button class="btn mini rsSupTous" data-supprimer-tous title="${supprimer}">${html.brut(svg("corbeille"))} Tout supprimer</button>`;
}

/** Une personne du livret (direction, enseignant), lue dans la fenêtre des informations : civilité, nom, prénom. */
function personneDuLivret(fenetre, champCivilite, champNom, champPrenom) {
  return {
    civ: $(champCivilite, fenetre).value,
    nom: $(champNom, fenetre).value.trim(),
    prenom: $(champPrenom, fenetre).value.trim(),
  };
}
Resultats.declarerPartie({
  /* ---------- données du livret ---------- */
  lsu() {
    const donnees = this.donnees();
    donnees.lsu ||= {};
    const livret = donnees.lsu;
    if (!LSU_DECOUPE[livret.nombrePeriodes]) livret.nombrePeriodes = 5;
    livret.direction ||= {};
    livret.enseignant ||= {};
    livret.eleves ||= {};
    livret.dates ||= [];
    return livret;
  },
  decoupe() {
    return LSU_DECOUPE[this.lsu().nombrePeriodes];
  },
  perNom(i) {
    return this.decoupe().lettre + i;
  },
  /* période du livret qui contient la période p de l'appli */
  perLsuDe(periode) {
    return this.decoupe().periodes.findIndex(groupe => groupe.includes(periode)) + 1;
  },
  /** Cherche l'appréciation d'un élève pour une période du livret ; `creer` la crée si elle n'existe pas. */
  appr(i, e, creer) {
    const donnees = this.donnees();
    if (!creer) return donnees.appr?.[i]?.[e] || null;
    donnees.appr ||= {};
    donnees.appr[i] ||= {};
    return (donnees.appr[i][e] ||= { generale: "", disciplines: {}, positionnements: {} });
  },
  /** Les compétences d'une discipline qui comptent pour la période du livret (celles sans période comptent
   *  toujours). */
  compsLsu(disc, i) {
    const periodes = this.decoupe().periodes[i - 1] || [];
    return this.donnees().competences.filter(
      competence =>
        competence.disc === disc &&
        (!competence.per?.length || competence.per.some(periode => periodes.includes(periode)))
    );
  },
  posAuto(e, disc, i) {
    return this.bilanDe(e, this.compsLsu(disc, i))?.pos || "";
  },
  posDe(e, disc, i) {
    return this.appr(i, e)?.positionnements?.[disc] || this.posAuto(e, disc, i);
  },
  /* disciplines du livret pour une période : celles qui ont des compétences, ou déjà une appréciation */
  discsLsu(i) {
    const appreciations = Object.values(this.donnees().appr?.[i] || {});
    return RES_DISC.filter(
      discipline =>
        this.compsLsu(discipline.k, i).length ||
        appreciations.some(
          appreciation =>
            appreciation.disciplines?.[discipline.k]?.trim() || appreciation.positionnements?.[discipline.k]
        )
    );
  },
  /* pastille d'un élève : vide = pas fini ; orange = marqué « à finir » par l'enseignant (avec un rappel) ; vert = bilan complet */
  etatEleve(e, i, discs) {
    const appreciation = this.appr(i, e),
      etatComplet = this.complet(e, i, discs);
    if (appreciation?.rappel != null)
      return { k: "mi", titre: `À finir${appreciation.rappel ? " : " + appreciation.rappel : ""}` };
    if (etatComplet.ok)
      return { k: "ok", titre: "Bilan complet : appréciation générale et au moins trois disciplines positionnées" };
    const pluriel = etatComplet.n > 1 ? "s" : "",
      generale = etatComplet.generale ? "écrite" : "à écrire";
    return {
      k: "",
      titre: `Pas fini · appréciation générale : ${generale} · ${etatComplet.n} discipline${pluriel} positionnée${pluriel} (3 au moins)`,
    };
  },
  pastille(e, i, discs) {
    const etat = this.etatEleve(e, i, discs);
    return html`<i class="resultatsEtatAppreciation${etat.k ? " " + etat.k : ""}" title="${etat.titre}"></i>`;
  },
  /** Compte les bilans complets (« ok ») et à finir (« mi ») d'une période. */
  compteur(i, discs) {
    const listeEleves = eleves(),
      etats = listeEleves.map(eleve => this.etatEleve(eleve, i, discs).k),
      nombreOk = etats.filter(etat => etat === "ok").length,
      nombreAFinir = etats.filter(etat => etat === "mi").length;
    return {
      ok: nombreOk,
      aFinir: nombreAFinir,
      n: listeEleves.length,
      txt: `${nombreOk} / ${listeEleves.length} bilans complets${nombreAFinir ? ` · ${nombreAFinir} à finir` : ""}`,
    };
  },
  /** Dit si le bilan d'un élève est complet : appréciation générale écrite et au moins trois disciplines
   *  positionnées. */
  complet(e, i, discs = this.discsLsu(i)) {
    const appreciation = this.appr(i, e),
      generale = !!appreciation?.generale?.trim(),
      n = discs.filter(discipline => {
        const position = this.posDe(e, discipline.k, i);
        return position && position !== "NE";
      }).length;
    return { generale, n, ok: generale && n >= 3 };
  },
  /* dates des périodes d'après le calendrier de l'appli (rentrée, vacances, fin d'année) */
  datesCal() {
    let calendrier;
    try {
      calendrier = Calendrier.data();
    } catch {
      calendrier = Store.get("cal");
    }
    /** Ajoute n jours à une date (AAAA-MM-JJ). */
    const j = (dateDepart, n) => {
      const date = new Date(dateDepart + "T12:00:00");
      date.setDate(date.getDate() + n);
      return date.toISOString().slice(0, 10);
    };
    const vacances = (calendrier.vacances || [])
      .filter(periode => !/pont|été/i.test(periode.nom))
      .sort((premier, second) => (premier.debut < second.debut ? -1 : 1));
    // une période commence le lendemain des vacances qui la précèdent (la première : à la rentrée)
    const debutDePeriode = numero => {
      if (!numero) return calendrier.debut || "";
      return vacances[numero - 1] ? j(vacances[numero - 1].fin, 1) : "";
    };
    const periodesCal = [0, 1, 2, 3, 4].map(numero => ({
      debut: debutDePeriode(numero),
      fin: vacances[numero] ? j(vacances[numero].debut, -1) : calendrier.fin || "",
    }));
    return this.decoupe().periodes.map(groupe => ({
      debut: periodesCal[groupe[0] - 1].debut,
      fin: periodesCal[groupe.at(-1) - 1].fin,
    }));
  },
  /* ce qui manque pour un import dans le livret */
  lsuManque() {
    const livret = this.lsu(),
      listeEleves = eleves(),
      manques = [];
    if (!/^\d{7}[A-Z]$/.test(livret.uai || "")) manques.push("l'UAI de l'école");
    if (!/^\d+$/.test(String(livret.idBe || ""))) manques.push("l'identifiant de la classe (ONDE)");
    if (!livret.direction.nom || !livret.direction.prenom) manques.push("le directeur ou la directrice");
    if (!livret.enseignant.nom || !livret.enseignant.prenom) manques.push("l'enseignant ou l'enseignante");
    if (this.decoupe().periodes.some((_, indice) => !livret.dates[indice]?.debut || !livret.dates[indice]?.fin))
      manques.push("les dates des périodes");
    const sansIne = listeEleves.filter(eleve => !/^[0-9A-Z]{11}$/.test(livret.eleves[eleve]?.ine || "")).length;
    if (sansIne) manques.push(`l'INE de ${sansIne} élève${sansIne > 1 ? "s" : ""}`);
    return manques;
  },

  /* ---------- APPRÉCIATIONS ---------- */
  rendreAppr(sousBarre, zone) {
    const listeEleves = eleves(),
      decoupage = this.decoupe(),
      nombrePeriodes = decoupage.periodes.length;
    // période du livret : à défaut (ou si le découpage a changé), la période en cours
    if (!this.perA || this.perA > nombrePeriodes) this.perA = this.perLsuDe(this.periodeActuelle()) || 1;
    const i = this.perA,
      discs = this.discsLsu(i),
      compteurLivret = this.compteur(i, discs),
      manque = this.lsuManque();
    // la barre du haut : périodes, « par élève / par discipline », compteur de bilans complets, bouton du livret
    const periode = (_, indice) => {
      const infoBulle = `${decoupage.n} : périodes P${decoupage.periodes[indice].join(", P")} de l'appli`;
      return html`<button class="${i === indice + 1 ? "on" : ""}" data-periode-appreciation="${indice + 1}" title="${infoBulle}">${this.perNom(indice + 1)}</button>`;
    };
    sousBarre.innerHTML = html`<div class="ppSeg">${decoupage.periodes.map(periode)}</div>
      <div class="ppSeg">${[
        ["eleve", "Par élève"],
        ["disc", "Par discipline"],
      ].map(
        ([cle, libelle]) =>
          html`<button class="${this.modeAppreciations === cle ? "on" : ""}" data-mode-appreciation="${cle}">${libelle}</button>`
      )}</div>
      ${compteurDuLivretHtml(compteurLivret)}
      <span style="flex:1"></span>${boutonDuLivretHtml(manque)}`;
    // brancher la barre : chaque choix redessine l'onglet
    sousBarre.querySelectorAll("[data-periode-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.perA = +bouton.dataset.periodeAppreciation;
          this.rendre();
        })
    );
    sousBarre.querySelectorAll("[data-mode-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.modeAppreciations = bouton.dataset.modeAppreciation;
          this.rendre();
        })
    );
    $("#resultatsInfosLivret", sousBarre).onclick = () => this.reglerLsu();
    // sans élèves, il n'y a rien à apprécier
    if (!listeEleves.length)
      return (zone.innerHTML = html`<div class="card rsVide"><p>La liste de la classe est vide : ajoutez les élèves dans « Élèves ».</p></div>`);
    // en écrivant dans un champ, les touches ne remontent pas aux raccourcis de la page
    zone.onkeydown = evenement => {
      if (evenement.target.matches("input,select,textarea")) evenement.stopPropagation();
    };
    // dessiner l'écran choisi, puis brancher ses champs de texte
    if (this.modeAppreciations === "disc") this.apprParDisc(zone, i, discs);
    else this.apprParEleve(zone, i, discs);
    this.lierChamps(zone, i, discs);
  },
  /* une zone de texte avec son compteur et ses amorces */
  champ({ e, k, i, val: valeur = "", titreHtml = "", indication: aide = "" }) {
    const max = k === "g" ? LSU_LIM.generale : LSU_LIM.discipline;
    const proposer = html`<button class="btn mini rsProp"
        title="Écrire un brouillon d'après les résultats de l'élève (réussites, points à consolider, évolution)">${html.brut(svg("ampoule"))} Proposer</button>`,
      amorces = html`<select class="resultatsAmorceChoix" title="Insérer une amorce, à reprendre avec vos mots"><option value="">Amorces…</option>${this.amorcesHtml(k, e, i)}</select>`,
      compteur = html`<span class="rsCpt${valeur.length > max * 0.9 ? " haut" : ""}">${valeur.length} / ${max}</span>`,
      supprimer = html`<button class="btn mini rsSup" title="Supprimer cette remarque (Ctrl+Z dans la case la remet)" aria-label="Supprimer cette remarque">${html.brut(svg("corbeille"))}</button>`;
    return html`<div class="rsApC${valeur.trim() ? "" : " vide"}" data-e="${e}" data-k="${k}">${titreHtml ? html`<div class="rsApT">${html.brut(titreHtml)}</div>` : ""}
      <textarea maxlength="${max}" rows="${k === "g" ? 4 : 2}" placeholder="${aide}">${valeur}</textarea>
      <div class="rsApO">${proposer}${amorces}<span style="flex:1"></span>${compteur}${supprimer}</div></div>`;
  },
  /** Le sélecteur de positionnement d'une discipline (calculé ou choisi) pour un élève. */
  selPos(e, x, i) {
    const auto = this.posAuto(e, x.k, i),
      man = this.appr(i, e)?.positionnements?.[x.k] || "";
    return html`<label class="rsPos" data-e="${e}" data-k="${x.k}"><select title="Positionnement dans le livret : calculé d'après la grille, ou choisi">
      <option value="">${auto ? `calculé : ${this.sig(auto)}` : "calculé : —"}</option>${Object.entries(LSU_POS).map(
        ([code, libelle]) =>
          html`<option value="${code}"${man === code ? html` selected` : ""}>${code === "NE" ? "" : this.sig(code) + " — "}${libelle}</option>`
      )}</select>${this.chipPos(e, x.k, i)}</label>`;
  },
  chipPos(e, k, i) {
    const position = this.posDe(e, k, i);
    return html`<span class="rsPosC">${position === "NE" ? html`<b class="resultatsPastille v-Abs">NE</b>` : this.chip(position)}</span>`;
  },
  /** L'écran « Par élève » : la liste des élèves et les champs d'appréciation de l'élève choisi. */
  apprParEleve(zone, i, discs) {
    const listeEleves = eleves();
    // garder l'élève affiché s'il est toujours dans la classe, sinon prendre le premier
    if (!this.eleve || !listeEleves.includes(this.eleve)) this.eleve = listeEleves[0];
    const e = this.eleve,
      appreciation = this.appr(i, e) || { generale: "", disciplines: {}, positionnements: {} },
      n = listeEleves.indexOf(e),
      acc = this.lsu().eleves[e]?.acc || [];
    // à gauche la liste des élèves (avec pastille d'avancement), à droite l'appréciation générale puis une section par discipline
    const liste = listeEleves.map(
      eleve =>
        html`<button class="${eleve === e ? "on" : ""}" data-eleve-appreciation="${eleve}"><span>${eleve}</span>${this.pastille(eleve, i, discs)}</button>`
    );
    const generale = this.champ({
      e,
      k: "g",
      i,
      val: appreciation.generale,
      titreHtml: html`<b>Appréciation générale</b>`,
      indication: "Progrès, attitude, réussites, conseils pour la suite…",
    });
    const sections = discs.length
      ? discs.map(discipline => this.sectionDisciplineHtml(e, discipline, i, appreciation))
      : html`<p class="small">Aucune compétence pour cette période : ajoutez-en dans « Saisie ».</p>`;
    zone.innerHTML = html`<div class="resultatsAppreciations"><nav class="card rsApL">${liste}</nav>
      <div class="card rsApE">${this.teteEleveHtml(listeEleves, n, i, appreciation, acc)}
        ${generale}
        ${sections}
      </div></div>`;
    // choisir un élève dans la liste
    zone.querySelectorAll("[data-eleve-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.eleve = bouton.dataset.eleveAppreciation;
          this.rendre();
        })
    );
    // boutons de l'élève : brouillons pour les champs vides, tout supprimer, marque « à finir » et son rappel
    $("[data-proposer-tous]", zone).onclick = () =>
      this.proposerVides([["g", e], ...discs.map(discipline => [discipline.k, e])], i);
    $("[data-supprimer-tous]", zone).onclick = () =>
      this.supprimerRemarques([["g", e], ...discs.map(discipline => [discipline.k, e])], i, `de ${e}`);
    $("[data-fin]", zone).onclick = () => this.aFinir(e, i, appreciation.rappel == null);
    $("[data-rap]", zone)?.addEventListener("click", () => this.aFinir(e, i, true));
    // flèches : élève précédent ou suivant (rien aux extrémités de la liste)
    zone.querySelectorAll("[data-ev]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const x = listeEleves[n + +bouton.dataset.ev];
          if (x) {
            this.eleve = x;
            this.rendre();
          }
        })
    );
  },
  /** La tête de l'écran d'un élève : flèches, nom, marque « à finir » et son rappel, accompagnements, période, et les
   *  boutons qui proposent ou suppriment toutes ses remarques. */
  teteEleveHtml(listeEleves, n, i, appreciation, acc) {
    const e = listeEleves[n],
      aFinir = appreciation.rappel != null;
    const fleches = [
      html`<button class="btn" data-ev="-1"${n <= 0 ? html` disabled` : ""}>${html.brut(svg("precedent"))}</button><h2>${e}</h2>`,
      html`<button class="btn" data-ev="1"${n >= listeEleves.length - 1 ? html` disabled` : ""}>${html.brut(svg("suivant"))}</button>`,
    ];
    const titreFin = aFinir
      ? "Retirer la marque : la pastille redevient verte (bilan complet) ou vide"
      : "Marquer cet élève « à finir » : la pastille passe à l'orange, avec un rappel";
    const libelleFin = aFinir ? html`${html.brut(svg("coche"))} Retirer « à finir »` : "Marquer « à finir »";
    const marque = html`<button class="btn mini rsFin${aFinir ? " on" : ""}" data-fin title="${titreFin}">${libelleFin}</button>`,
      rappel = aFinir
        ? html`<button class="rsRappel" data-rap title="Modifier le rappel">${appreciation.rappel || "À finir"}</button>`
        : "";
    const accompagnements = acc.map(
      code => html`<b title="${LSU_ACC.find(ligneLsu => ligneLsu[0] === code)?.[1] || code}">${code}</b>`
    );
    const periode = html`<span class="small">${this.perNom(i)} · d'après la grille (P${this.decoupe().periodes[i - 1].join(", P")})</span>`;
    return html`<div class="rsApH">${fleches}
        ${marque}
        ${rappel}
        <span class="rsAcc">${accompagnements}</span><span style="flex:1"></span>${periode}${boutonsTousEleveHtml()}</div>`;
  },
  /** Une discipline dans l'écran d'un élève : sa réussite, son positionnement et son appréciation. */
  sectionDisciplineHtml(e, discipline, i, appreciation) {
    const bilan = this.bilanDe(e, this.compsLsu(discipline.k, i)),
      pluriel = bilan?.n > 1 ? "s" : "";
    const reussite = bilan ? `${bilan.n} évaluation${pluriel} · réussite ${this.pct(bilan.pct)}` : "pas encore évalué";
    const champ = this.champ({
      e,
      k: discipline.k,
      i,
      val: appreciation.disciplines?.[discipline.k] || "",
      indication: `Appréciation en ${discipline.n.toLowerCase()} (facultative)`,
    });
    const entete = html`<b>${discipline.n}</b><span class="small">${reussite}</span><span style="flex:1"></span>${this.selPos(e, discipline, i)}`;
    return html`<section class="rsApD" style="--dc:${discipline.couleur}"><div class="rsApT">${entete}</div>
            ${champ}</section>`;
  },
  /** Une ligne de l'écran « Par discipline » : l'élève, sa pastille, son positionnement et son champ. */
  ligneParDisciplineHtml(eleve, k, x, i, discs) {
    const appreciation = this.appr(i, eleve),
      generale = k === "g";
    const pastille = html`<button class="rsEtB" data-fe="${eleve}" title="Clic : marquer ou retirer « à finir »">${this.pastille(eleve, i, discs)}</button>`;
    const entete = html`<span>${eleve}</span>${pastille}${x ? this.selPos(eleve, x, i) : ""}`;
    const champ = this.champ({
      e: eleve,
      k,
      i,
      val: generale ? appreciation?.generale || "" : appreciation?.disciplines?.[k] || "",
      indication: generale ? "Appréciation générale" : `Appréciation en ${x.n.toLowerCase()}`,
    });
    return html`<tr><th>${entete}</th><td>${champ}</td></tr>`;
  },
  /** L'écran « Par discipline » : une discipline à la fois, tous les élèves. */
  apprParDisc(zone, i, discs) {
    const listeEleves = eleves();
    if (this.discA !== "g" && !discs.some(discipline => discipline.k === this.discA)) this.discA = "g";
    const k = this.discA,
      x = k === "g" ? null : this.discInfo(k);
    // dessiner : un onglet par discipline, la barre de la page, une ligne par élève
    const ongletDiscipline = discipline =>
      html`<button class="${k === discipline.k ? "on" : ""}" data-discipline-appreciation="${discipline.k}"><i style="background:${discipline.couleur}"></i>${discipline.n}</button>`;
    const onglets = html`<button class="${k === "g" ? "on" : ""}" data-discipline-appreciation="g">Appréciation générale</button>${discs.map(ongletDiscipline)}`;
    const titrePage = k === "g" ? "Appréciation générale" : x.n;
    zone.innerHTML = html`<div class="card rsApK"><div class="ppSeg rsDiscs">${onglets}</div>
      <div class="rsApBar"><span class="small">${titrePage} · ${this.perNom(i)}</span><span style="flex:1"></span>${boutonsTousPageHtml()}</div>
      <table class="rsApTab"${x ? html` style="--dc:${x.couleur}"` : ""}><tbody>${listeEleves.map(eleve =>
        this.ligneParDisciplineHtml(eleve, k, x, i, discs)
      )}</tbody></table></div>`;
    // brancher : changer de discipline, proposer ou supprimer pour toute la page, marquer « à finir »
    zone.querySelectorAll("[data-discipline-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.discA = bouton.dataset.disciplineAppreciation;
          this.rendre();
        })
    );
    $("[data-proposer-tous]", zone).onclick = () =>
      this.proposerVides(
        listeEleves.map(eleve => [k, eleve]),
        i
      );
    $("[data-supprimer-tous]", zone).onclick = () =>
      this.supprimerRemarques(
        listeEleves.map(eleve => [k, eleve]),
        i,
        k === "g" ? "d'appréciation générale de la classe" : `de ${x.n.toLowerCase()} de la classe`
      );
    zone
      .querySelectorAll("[data-fe]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            this.aFinir(bouton.dataset.fe, i, this.appr(i, bouton.dataset.fe)?.rappel == null, false))
      );
  },
  /* enregistrement au fil de la frappe ; pastilles d'avancement à jour */
  lierChamps(zone, i, discs) {
    /** Met à jour la pastille d'avancement de l'élève et le compteur de bilans complets. */
    const etat = e => {
      zone
        .querySelectorAll(
          `[data-eleve-appreciation="${CSS.escape(e)}"] .resultatsEtatAppreciation, [data-fe="${CSS.escape(e)}"] .resultatsEtatAppreciation`
        )
        .forEach(pastille => (pastille.outerHTML = this.pastille(e, i, discs)));
      const compteur = this.compteur(i, discs),
        zoneCompteur = $(".rsCpl");
      if (zoneCompteur) {
        zoneCompteur.textContent = compteur.txt;
        zoneCompteur.classList.toggle("ok", compteur.ok === compteur.n && compteur.n > 0);
      }
    };
    const taille = zoneTexte => {
      zoneTexte.style.height = "auto";
      zoneTexte.style.height = Math.min(zoneTexte.scrollHeight + 3, 360) + "px";
    }; // la zone grandit avec le texte
    zone.querySelectorAll(".rsApC").forEach(zoneChamp => {
      const e = zoneChamp.dataset.e,
        k = zoneChamp.dataset.k,
        zoneTexte = /** @type {HTMLTextAreaElement} */ ($("textarea", zoneChamp)),
        compteur = $(".rsCpt", zoneChamp),
        max = +zoneTexte.maxLength;
      if (zoneTexte.value) requestAnimationFrame(() => taille(zoneTexte));
      zoneTexte.oninput = () => {
        taille(zoneTexte);
        const appreciation = this.appr(i, e, true);
        if (k === "g") appreciation.generale = zoneTexte.value;
        else appreciation.disciplines[k] = zoneTexte.value;
        compteur.textContent = `${zoneTexte.value.length} / ${max}`;
        compteur.classList.toggle("haut", zoneTexte.value.length > max * 0.9);
        zoneChamp.classList.toggle("vide", !zoneTexte.value.trim());
        this.ecrire();
        if (k === "g") etat(e);
      };
      /* supprimer une remarque : tout de suite, par l'annulation du navigateur, sans message : Ctrl+Z dans la case la remet */
      $(".rsSup", zoneChamp).onclick = () => {
        if (!zoneTexte.value) return;
        zoneTexte.focus();
        zoneTexte.select();
        if (!document.execCommand("delete")) {
          zoneTexte.value = "";
          zoneTexte.oninput?.(new InputEvent("input"));
        }
      };
      $(".resultatsAmorceChoix", zoneChamp).onchange = evenement => {
        const amorce = evenement.target.value;
        evenement.target.value = "";
        if (!amorce) return;
        const curseur = zoneTexte.selectionStart ?? zoneTexte.value.length,
          avant = zoneTexte.value.slice(0, curseur),
          apres = zoneTexte.value.slice(curseur),
          sep = avant && !/\s$/.test(avant) ? " " : "";
        zoneTexte.value = (avant + sep + amorce + (apres && !/^\s/.test(apres) ? " " : "") + apres).slice(0, max);
        zoneTexte.focus();
        zoneTexte.oninput?.(new InputEvent("input"));
      };
      $(".rsProp", zoneChamp).onclick = () => this.panneauProposition(zoneChamp, e, k, i);
    });
    zone.querySelectorAll(".rsPos").forEach(etiquette => {
      const e = etiquette.dataset.e,
        k = etiquette.dataset.k;
      $("select", etiquette).onchange = evenement => {
        const appreciation = this.appr(i, e, true);
        if (evenement.target.value) appreciation.positionnements[k] = evenement.target.value;
        else delete appreciation.positionnements[k];
        this.ecrire();
        $(".rsPosC", etiquette).outerHTML = this.chipPos(e, k, i);
        etat(e);
        zone
          .querySelectorAll(`.rsApC[data-e="${CSS.escape(e)}"][data-k="${k}"] .resultatsAmorceChoix`)
          .forEach(menu => (menu.innerHTML = html`<option value="">Amorces…</option>${this.amorcesHtml(k, e, i)}`));
      };
    });
  },

  dateFr: date =>
    date
      ? new Date(date + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
      : "?",
  /* marquer un élève « à finir » (pastille orange, avec un rappel facultatif) ou retirer la marque */
  async aFinir(e, i, marquer, demander = true) {
    const appreciation = this.appr(i, e, true);
    if (marquer) {
      let rappel = "";
      if (demander) {
        rappel = await Dialogue.saisir({
          titre: `${e} : à finir`,
          aide: "Un rappel pour plus tard (facultatif). La pastille reste orange jusqu'à ce que vous retiriez la marque.",
          valeur: appreciation.rappel || "",
          placeholder: "Ex. : revoir l'appréciation de mathématiques",
          ok: "Marquer « à finir »",
        });
        if (rappel == null) return;
      }
      appreciation.rappel = rappel.trim();
    } else delete appreciation.rappel;
    this.ecrire(true);
    this.rendre();
  },
  /* un brouillon d'après les résultats, avec ce sur quoi il s'appuie ; rien n'est écrit sans clic */
  panneauProposition(zoneChamp, e, k, i) {
    zoneChamp.querySelector(".rsPropP")?.remove();
    this._essai ||= {};
    const cle = `${e}|${k}|${i}`,
      zoneTexte = /** @type {HTMLTextAreaElement} */ ($("textarea", zoneChamp)),
      max = +zoneTexte.maxLength;
    /** Affiche (ou met à jour) la proposition de brouillon sous le champ. */
    const montrer = () => {
      const proposition = Propositions.proposer(e, k, i, this._essai[cle] || 0);
      zoneChamp.querySelector(".rsPropP")?.remove();
      const panneau = el(
        "div",
        { class: "rsPropP" },
        proposition ? propositionHtml(proposition, !!zoneTexte.value.trim()) : sansPropositionHtml(k)
      );
      $(".rsApO", zoneChamp).before(panneau);
      panneau.querySelectorAll("[data-action-proposition]").forEach(
        element =>
          (element.onclick = () => {
            const action = element.dataset.actionProposition;
            if (action === "x") return panneau.remove();
            if (action === "autre") {
              this._essai[cle] = (this._essai[cle] || 0) + 1;
              return montrer();
            }
            zoneTexte.value = (
              action === "ajout" ? zoneTexte.value.trimEnd() + " " + proposition.texte : proposition.texte
            ).slice(0, max);
            zoneTexte.oninput?.(new InputEvent("input"));
            panneau.remove();
            zoneTexte.focus();
          })
      );
    };
    montrer();
  },
  /** Les champs [discipline ou « g », élève] de la liste qui ont une remarque (`avecRemarque`) ou qui n'en ont pas.
   *  @param {Array} liste @param {number} i la période @param {boolean} avecRemarque */
  champsSelonRemarque(liste, i, avecRemarque) {
    const texteDuChamp = (cle, appreciation) =>
      cle === "g" ? appreciation?.generale : appreciation?.disciplines?.[cle];
    return liste.filter(([cle, entree]) => Boolean(texteDuChamp(cle, this.appr(i, entree))?.trim()) === avecRemarque);
  },
  /* supprimer toutes les remarques de la page (liste [discipline ou "g", élève]), après confirmation ; positionnements et marques gardés */
  async supprimerRemarques(liste, i, quoi) {
    const pleins = this.champsSelonRemarque(liste, i, true);
    if (!pleins.length) return toast("Il n'y a aucune remarque à supprimer sur cette page.");
    const combien = pleins.length > 1 ? `les ${pleins.length} remarques` : "la remarque";
    if (
      !(await Dialogue.confirmer(
        html`Supprimer ${combien} ${quoi} (${this.perNom(i)}) ?<br><span class="small">${GARDES_A_LA_SUPPRESSION}</span>`,
        { ok: "Supprimer", danger: true }
      ))
    )
      return;
    pleins.forEach(([cle, entree]) => {
      const appreciation = this.appr(i, entree, true);
      if (cle === "g") appreciation.generale = "";
      else delete appreciation.disciplines[cle];
    });
    this.ecrire(true);
    this.rendre();
    toast(`${pleins.length} remarque${pleins.length > 1 ? "s" : ""} supprimée${pleins.length > 1 ? "s" : ""}.`);
  },
  /* brouillons pour tous les champs encore vides d'une liste [discipline ou "g", élève] */
  async proposerVides(liste, i) {
    const vides = this.champsSelonRemarque(liste, i, false);
    if (!vides.length) return toast("Tous les champs sont déjà remplis.");
    const pluriel = vides.length > 1 ? "s" : "",
      rassurer = "Les textes déjà écrits ne sont pas touchés. Relisez et personnalisez chaque proposition.";
    if (
      !(await Dialogue.confirmer(
        html`Écrire un brouillon dans ${vides.length} champ${pluriel} encore vide${pluriel}, d'après les résultats ?<br><span class="small">${rassurer}</span>`,
        { ok: "Proposer" }
      ))
    )
      return;
    let n = 0;
    vides.forEach(([cle, entree]) => {
      const proposition = Propositions.proposer(entree, cle, i);
      if (!proposition) return;
      const appreciation = this.appr(i, entree, true);
      if (cle === "g") appreciation.generale = proposition.texte;
      else appreciation.disciplines[cle] = proposition.texte;
      n++;
    });
    this.ecrire(true);
    this.rendre();
    if (!n) return toast("Pas encore de résultats pour proposer une appréciation.", "warn", 7000);
    const plurielEcrits = n > 1 ? "s" : "",
      sansResultats = n < vides.length ? ` (${vides.length - n} sans résultats)` : "";
    toast(
      `${n} brouillon${plurielEcrits} écrit${plurielEcrits} d'après les résultats${sansResultats} : relisez-les et personnalisez-les.`,
      undefined,
      7000
    );
  },

  /* ---------- INFORMATIONS DU LIVRET ---------- */
  async reglerLsu() {
    // la classe vient du livret ; à défaut, des préférences
    const livret = this.lsu(),
      listeEleves = eleves(),
      classe = livret.classe || Prefs.lire().classe || "";
    const reponse = await Dialogue.ouvrir(this.fenetreLsuHtml(livret, listeEleves, classe), (d, fermer) => {
      d.classList.add("rsDlg", "rsLsuD");
      // les touches tapées dans la fenêtre ne remontent pas aux raccourcis de la page, sauf Échap qui la ferme
      d.addEventListener("keydown", evenement => {
        if (evenement.key !== "Escape") evenement.stopPropagation();
      });
      d.querySelectorAll("[data-acc]").forEach(bouton => (bouton.onclick = () => bouton.classList.toggle("on")));
      $("[data-annuler]", d).onclick = () => fermer(null);
      $("[data-ok]", d).onclick = () => fermer(this.lireLsu(d, listeEleves));
    });
    if (!reponse) return;
    // fusionner : un élève qui n'est plus dans la liste garde ses informations
    Object.assign(livret, reponse, { eleves: { ...livret.eleves, ...reponse.eleves } });
    if (!livret.idBe) delete livret.idBe;
    // enregistrer, puis dire ce qui reste à compléter
    this.ecrire(true);
    const manques = this.lsuManque();
    if (manques.length)
      toast(`Informations du livret enregistrées. Reste à compléter : ${esc(manques.join(", "))}.`, "warn", 7000);
    else toast("Informations du livret complètes.", undefined, 7000);
    this.rendre();
  },
  /* Enregistrer : relire tous les champs de la fenêtre du livret (UAI et INE en majuscules) */
  lireLsu(fenetre, listeEleves) {
    // un élève : son INE et ses accompagnements, relus sur sa ligne
    const eleveLu = (eleve, indice) => {
      const ligne = $(`tr[data-k="${indice}"]`, fenetre);
      return [
        eleve,
        {
          ine: $(".lsIne", ligne).value.trim().toUpperCase(),
          acc: [...ligne.querySelectorAll("[data-acc].on")].map(bouton => bouton.dataset.acc),
        },
      ];
    };
    return {
      ecole: $("#livretEcoleNom", fenetre).value.trim(),
      uai: $("#livretUai", fenetre).value.trim().toUpperCase(),
      classe: $("#livretClasseNom", fenetre).value.trim(),
      idBe: $("#livretIdentifiantClasse", fenetre).value.trim(),
      direction: personneDuLivret(fenetre, "#lsDc", "#lsDn", "#lsDp"),
      enseignant: personneDuLivret(fenetre, "#lsEc2", "#lsEn", "#lsEp"),
      eleves: Object.fromEntries(listeEleves.map(eleveLu)),
    };
  },
  /* la fenêtre du livret : ce qui manque, école et classe, direction, enseignant, périodes (en lecture seule), élèves */
  fenetreLsuHtml(livret, listeEleves, classe) {
    const manque = this.lsuManque();
    const etat = manque.length
      ? html`<p class="rsLsuM">À compléter : ${manque.join(", ")}.</p>`
      : html`<p class="rsXlOk">Informations complètes</p>`;
    return html`<h3>${html.brut(svg("livre"))} Livret scolaire (LSU) : informations</h3>
      <p class="small">${PRESENTATION_DU_LIVRET}</p>
      ${etat}
      ${this.lsuEcoleHtml(livret, classe)}
      <fieldset class="resultatsGroupeChamps"><legend>Directeur ou directrice</legend>${personneLsuHtml(["lsDc", "lsDn", "lsDp"], livret.direction)}</fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Enseignant ou enseignante</legend>${personneLsuHtml(["lsEc2", "lsEn", "lsEp"], livret.enseignant)}</fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Périodes du livret</legend><p class="small">${this.periodesLsuTexte(livret)}</p></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Élèves</legend><p class="small">${AIDE_DES_ELEVES_DU_LIVRET}</p>
        <table class="rsLsuE"><tbody>${listeEleves.map((eleve, indice) => eleveLsuHtml(eleve, indice, livret))}</tbody></table></fieldset>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`;
  },
  /* fenêtre du livret, partie « École et classe » : école, UAI, classe, identifiant de la classe */
  lsuEcoleHtml(livret, classe) {
    const champ = (libelleHtml, champHtml) =>
      html`<label class="resultatsChamp"><span>${libelleHtml}</span>${champHtml}</label>`;
    const majuscules = html` style="text-transform:uppercase"`,
      identifiant = String(livret.idBe || "");
    return html`<fieldset class="resultatsGroupeChamps"><legend>École et classe</legend><div class="resultatsChampsDeuxColonnes">
        ${champ("École", html`<input id="livretEcoleNom" value="${livret.ecole || ""}" placeholder="Nom de l'école">`)}
        ${champ(html`UAI (RNE) <small>7 chiffres et une lettre</small>`, html`<input id="livretUai" value="${livret.uai || ""}" maxlength="8" placeholder="0570000A"${majuscules}>`)}
        ${champ("Classe", html`<input id="livretClasseNom" value="${classe}" placeholder="CP">`)}
        ${champ(html`Identifiant de la classe <small>dans ONDE</small>`, html`<input id="livretIdentifiantClasse" value="${identifiant}" inputmode="numeric" placeholder="123456">`)}</div></fieldset>`;
  },
  /* fenêtre du livret : le découpage et, s'il y en a, les dates de la première à la dernière période */
  periodesLsuTexte(livret) {
    const dates = livret.dates.length
      ? ` · du ${this.dateFr(livret.dates[0].debut)} au ${this.dateFr(livret.dates.at(-1).fin)}`
      : " · dates à régler";
    return html`${this.decoupe().n}${dates}. Le découpage et les dates se règlent dans les <b>Réglages des résultats</b> (le rouage, en haut à droite).`;
  },
});

/** Fin de période : les lignes sur le livret (bilans complets sur le nombre d'élèves, informations du LSU qui manquent). */
function lignesDuLivret(resultats, i) {
  const lignes = [],
    compte = resultats.compteur(i, resultats.discsLsu(i));
  if (compte.n && compte.ok < compte.n) {
    const pluriel = compte.ok > 1 ? "s" : "";
    let aFinir = "";
    if (compte.aFinir) aFinir = `, dont ${compte.aFinir} marqué${compte.aFinir > 1 ? "s" : ""} « à finir »`;
    lignes.push(
      `${compte.ok} bilan${pluriel} du livret complet${pluriel} sur ${compte.n} (${resultats.perNom(i)})${aFinir}.`
    );
  }
  const manques = resultats.lsuManque();
  if (manques.length) lignes.push(`Pour l’import dans le LSU, il manque : ${manques.join(", ")}.`);
  return lignes;
}
/** Fin de période : le nombre de compétences de la période qui n'ont encore aucune évaluation. */
function competencesSansEvaluation(donnees, periode) {
  return donnees.competences.filter(
    competence =>
      (!competence.per?.length || competence.per.includes(periode)) &&
      !Object.values(donnees.evals?.[competence.id] || {}).some(valeur => valeur?.code)
  ).length;
}
/** Fin de période : la phrase sur les compétences jamais évaluées. */
function ligneSansEvaluation(nombre) {
  const pluriel = nombre > 1 ? "s" : "",
    verbe = nombre > 1 ? "n’ont" : "n’a";
  return `${nombre} compétence${pluriel} de la période ${verbe} encore aucune évaluation.`;
}
/** Fin de période : la date des vacances, et ce que feront ensuite les rituels de maths. */
function phraseDesVacances(vacances) {
  const nomDesVacances = vacances.nom.replace(/^Vacances/, "vacances");
  return (
    `Les ${nomDesVacances} commencent le ${dateTexte(dateDuTexte(vacances.debut))}. ` +
    "Après, les rituels de maths proposeront d’eux-mêmes les objectifs de la période suivante."
  );
}
/** Les gestes de la carte « Fin de période » : vers les appréciations (période du livret), vers la saisie (compétences non évaluées). */
function gestesDeFinDePeriode(livret, nombreSansEval) {
  const gestes = [];
  if (livret) gestes.push({ nom: "Appréciations et livret", icone: "bulle", faire: ouvrirResultatsSur("appr") });
  if (nombreSansEval)
    gestes.push({ nom: "Saisir des évaluations", icone: "resultats", faire: ouvrirResultatsSur("saisie") });
  return gestes;
}
/** Un geste de la carte « Fin de période » : ouvre l'onglet Résultats sur l'écran demandé. */
const ouvrirResultatsSur = nomVue => async () => {
  await Resultats.ouvrir();
  if (vue === "res" && Resultats.vue !== nomVue) {
    Resultats.choisirVue(nomVue);
    Resultats.rendre();
  }
};

/* ---------- Action de l'assistant (audit de l'assistant) : la fin de période ----------
   Un signal seulement (rien n'est écrit à la place de l'enseignant) : dans les cinq derniers jours de classe avant des
   vacances, ce qui reste pour le livret (bilans complets, informations du LSU) et les compétences de la période sans aucune
   évaluation. Seulement pour qui utilise Résultats ; aucun prénom dans la carte. Les rituels de maths, eux, passent seuls à
   la période suivante (RitProgression.periodeCalendrier). */
Actions.declarer({
  id: "fin-periode",
  rang: 120,
  nom: "Fin de période",
  icone: "bulle",
  priorite: 50,
  description:
    "Dans les cinq derniers jours de classe avant des vacances : rappelle les bilans du livret à finir, les informations du LSU qui manquent et les compétences de la période jamais évaluées.",
  /** Propose un rappel dans les cinq derniers jours de classe avant les vacances : bilans à finir et informations
   *  manquantes. */
  quand(situation) {
    if (!situation.dossier || situation.remp) return null;
    const resultats = Resultats,
      donnees = resultats.donnees();
    if (!donnees.competences?.length && !Object.keys(donnees.appr || {}).length) return null;
    const avantVacances = Calendrier.avantVacances(maintenant());
    if (!avantVacances || avantVacances.n < 1 || avantVacances.n > 5) return null;
    const periode = resultats.periodeActuelle(),
      i = resultats.perLsuDe(periode),
      livret = resultats.decoupe().periodes[i - 1]?.at(-1) === periode;
    // le livret n'est rappelé qu'à la dernière période de l'appli d'une période du livret
    const lignes = livret ? lignesDuLivret(resultats, i) : [];
    const nombreSansEval = competencesSansEvaluation(donnees, periode);
    if (nombreSansEval) lignes.push(ligneSansEvaluation(nombreSansEval));
    if (!lignes.length) return null;
    const pluriel = avantVacances.n > 1 ? "s" : "";
    return {
      cle: `fin-periode:${anneeScolaire(maintenant())}:P${periode}`,
      titre: `Fin de la période ${periode} : ${avantVacances.n} jour${pluriel} de classe avant les vacances`,
      raison: lignes.join(" ") + " " + phraseDesVacances(avantVacances.vac),
      gestes: gestesDeFinDePeriode(livret, nombreSansEval),
    };
  },
});

export { LSU_DECOUPE };
