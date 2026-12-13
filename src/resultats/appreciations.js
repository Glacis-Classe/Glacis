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
   Pourquoi ainsi : la fenêtre des réglages (reglerResultats) est coupée en gabarit, lecture, exemples et gestes ;
     l'état qui change pendant qu'elle est ouverte (découpage, note, dates) tient dans un objet passé aux méthodes. */
import { $, el, esc } from "../coeur/page.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Actions } from "../coeur/actions.js";
import { Dialogue } from "../coeur/dialogues.js";
import { vue } from "../coeur/vues.js";
import { RES_DISC } from "./programme-cp.js";
import { anneeScolaire, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { LSU_LIM, RES_COUL, RES_LIB, RES_MODELES, Resultats } from "./resultats.js";
import { Propositions } from "./propositions.js";

const LSU_ACC = [
  ["PAP", "Plan d'accompagnement personnalisé"],
  ["PAI", "Projet d'accueil individualisé"],
  ["PPRE", "Programme personnalisé de réussite éducative"],
  ["PPS", "Projet personnalisé de scolarisation"],
  ["ULIS", "Unité localisée pour l'inclusion scolaire"],
  ["UPE2A", "Unité pédagogique pour élèves allophones arrivants"],
  ["RASED", "Aide du réseau d'aides spécialisées (RASED)"],
];
/* découpage de l'année dans le livret, et périodes de l'appli (P1 à P5) qui le composent */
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
/* un champ d'une ligne de code (sigle, libellé, couleur, valeur, aperçu) dans la fenêtre des réglages */
const rgChamp = (boite, code, classeCss) => $(`tr[data-v="${code}"] .${classeCss}`, boite);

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
    return {
      k: "",
      titre: `Pas fini · appréciation générale : ${etatComplet.generale ? "écrite" : "à écrire"} · ${etatComplet.n} discipline${etatComplet.n > 1 ? "s" : ""} positionnée${etatComplet.n > 1 ? "s" : ""} (3 au moins)`,
    };
  },
  pastille(e, i, discs) {
    const etat = this.etatEleve(e, i, discs);
    return `<i class="resultatsEtatAppreciation${etat.k ? " " + etat.k : ""}" title="${esc(etat.titre)}"></i>`;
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
    const periodesCal = [0, 1, 2, 3, 4].map(numero => ({
      debut: numero ? (vacances[numero - 1] ? j(vacances[numero - 1].fin, 1) : "") : calendrier.debut || "",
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
    sousBarre.innerHTML = `<div class="ppSeg">${decoupage.periodes.map((_, indice) => `<button class="${i === indice + 1 ? "on" : ""}" data-periode-appreciation="${indice + 1}" title="${decoupage.n} : périodes P${decoupage.periodes[indice].join(", P")} de l'appli">${this.perNom(indice + 1)}</button>`).join("")}</div>
      <div class="ppSeg">${[
        ["eleve", "Par élève"],
        ["disc", "Par discipline"],
      ]
        .map(
          ([cle, libelle]) =>
            `<button class="${this.modeAppreciations === cle ? "on" : ""}" data-mode-appreciation="${cle}">${esc(libelle)}</button>`
        )
        .join("")}</div>
      <span class="rsCpl${compteurLivret.ok === compteurLivret.n && compteurLivret.n ? " ok" : ""}" title="Pastille verte : bilan complet (appréciation générale et au moins trois disciplines positionnées). Orange : marqué « à finir ». Vide : pas fini.">${compteurLivret.txt}</span>
      <span style="flex:1"></span><button class="btn${manque.length ? " rsLsuA" : ""}" id="resultatsInfosLivret" title="${manque.length ? "À compléter : " + esc(manque.join(", ")) : "Les informations du livret sont complètes"}">${svg("livre")} Livret (LSU)</button>`;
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
      return (zone.innerHTML = `<div class="card rsVide"><p>La liste de la classe est vide : ajoutez les élèves dans « Élèves ».</p></div>`);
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
    return `<div class="rsApC${valeur.trim() ? "" : " vide"}" data-e="${esc(e)}" data-k="${k}">${titreHtml ? `<div class="rsApT">${titreHtml}</div>` : ""}
      <textarea maxlength="${max}" rows="${k === "g" ? 4 : 2}" placeholder="${esc(aide)}">${esc(valeur)}</textarea>
      <div class="rsApO"><button class="btn mini rsProp" title="Écrire un brouillon d'après les résultats de l'élève (réussites, points à consolider, évolution)">${svg("ampoule")} Proposer</button><select class="resultatsAmorceChoix" title="Insérer une amorce, à reprendre avec vos mots"><option value="">Amorces…</option>${this.amorcesHtml(k, e, i)}</select><span style="flex:1"></span><span class="rsCpt${valeur.length > max * 0.9 ? " haut" : ""}">${valeur.length} / ${max}</span><button class="btn mini rsSup" title="Supprimer cette remarque (Ctrl+Z dans la case la remet)" aria-label="Supprimer cette remarque">${svg("corbeille")}</button></div></div>`;
  },
  /** Le sélecteur de positionnement d'une discipline (calculé ou choisi) pour un élève. */
  selPos(e, x, i) {
    const auto = this.posAuto(e, x.k, i),
      man = this.appr(i, e)?.positionnements?.[x.k] || "";
    return `<label class="rsPos" data-e="${esc(e)}" data-k="${x.k}"><select title="Positionnement dans le livret : calculé d'après la grille, ou choisi">
      <option value="">${auto ? `calculé : ${esc(this.sig(auto))}` : "calculé : —"}</option>${Object.entries(LSU_POS)
        .map(
          ([code, libelle]) =>
            `<option value="${code}"${man === code ? " selected" : ""}>${code === "NE" ? "" : esc(this.sig(code)) + " — "}${esc(libelle)}</option>`
        )
        .join("")}</select>${this.chipPos(e, x.k, i)}</label>`;
  },
  chipPos(e, k, i) {
    const position = this.posDe(e, k, i);
    return `<span class="rsPosC">${position === "NE" ? `<b class="resultatsPastille v-Abs">NE</b>` : this.chip(position)}</span>`;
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
    zone.innerHTML = `<div class="resultatsAppreciations"><nav class="card rsApL">${listeEleves.map(eleve => `<button class="${eleve === e ? "on" : ""}" data-eleve-appreciation="${esc(eleve)}"><span>${esc(eleve)}</span>${this.pastille(eleve, i, discs)}</button>`).join("")}</nav>
      <div class="card rsApE"><div class="rsApH"><button class="btn" data-ev="-1"${n <= 0 ? " disabled" : ""}>${svg("precedent")}</button><h2>${esc(e)}</h2><button class="btn" data-ev="1"${n >= listeEleves.length - 1 ? " disabled" : ""}>${svg("suivant")}</button>
        <button class="btn mini rsFin${appreciation.rappel != null ? " on" : ""}" data-fin title="${appreciation.rappel != null ? "Retirer la marque : la pastille redevient verte (bilan complet) ou vide" : "Marquer cet élève « à finir » : la pastille passe à l'orange, avec un rappel"}">${appreciation.rappel != null ? `${svg("coche")} Retirer « à finir »` : "Marquer « à finir »"}</button>
        ${appreciation.rappel != null ? `<button class="rsRappel" data-rap title="Modifier le rappel">${esc(appreciation.rappel || "À finir")}</button>` : ""}
        <span class="rsAcc">${acc.map(code => `<b title="${esc(LSU_ACC.find(ligneLsu => ligneLsu[0] === code)?.[1] || code)}">${code}</b>`).join("")}</span><span style="flex:1"></span><span class="small">${this.perNom(i)} · d'après la grille (P${this.decoupe().periodes[i - 1].join(", P")})</span><button class="btn mini rsPropTous" data-proposer-tous title="Écrire un brouillon dans chaque champ encore vide de cet élève, d'après ses résultats">${svg("ampoule")} Proposer pour les champs vides</button><button class="btn mini rsSupTous" data-supprimer-tous title="Supprimer toutes les remarques de cet élève pour cette période (une confirmation est demandée)">${svg("corbeille")} Tout supprimer</button></div>
        ${this.champ({ e, k: "g", i, val: appreciation.generale, titreHtml: "<b>Appréciation générale</b>", indication: "Progrès, attitude, réussites, conseils pour la suite…" })}
        ${
          discs
            .map(discipline => {
              const bilan = this.bilanDe(e, this.compsLsu(discipline.k, i));
              return `<section class="rsApD" style="--dc:${discipline.couleur}"><div class="rsApT"><b>${esc(discipline.n)}</b><span class="small">${bilan ? `${bilan.n} évaluation${bilan.n > 1 ? "s" : ""} · réussite ${this.pct(bilan.pct)}` : "pas encore évalué"}</span><span style="flex:1"></span>${this.selPos(e, discipline, i)}</div>
            ${this.champ({ e, k: discipline.k, i, val: appreciation.disciplines?.[discipline.k] || "", indication: `Appréciation en ${discipline.n.toLowerCase()} (facultative)` })}</section>`;
            })
            .join("") || `<p class="small">Aucune compétence pour cette période : ajoutez-en dans « Saisie ».</p>`
        }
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
      this.supprimerRemarques([["g", e], ...discs.map(discipline => [discipline.k, e])], i, `de ${esc(e)}`);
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
  /** L'écran « Par discipline » : une discipline à la fois, tous les élèves. */
  apprParDisc(zone, i, discs) {
    const listeEleves = eleves();
    if (this.discA !== "g" && !discs.some(discipline => discipline.k === this.discA)) this.discA = "g";
    const k = this.discA,
      x = k === "g" ? null : this.discInfo(k);
    zone.innerHTML = `<div class="card rsApK"><div class="ppSeg rsDiscs"><button class="${k === "g" ? "on" : ""}" data-discipline-appreciation="g">Appréciation générale</button>${discs.map(discipline => `<button class="${k === discipline.k ? "on" : ""}" data-discipline-appreciation="${discipline.k}"><i style="background:${discipline.couleur}"></i>${esc(discipline.n)}</button>`).join("")}</div>
      <div class="rsApBar"><span class="small">${k === "g" ? "Appréciation générale" : esc(x.n)} · ${this.perNom(i)}</span><span style="flex:1"></span><button class="btn mini rsPropTous" data-proposer-tous title="Écrire un brouillon pour chaque élève dont le champ est encore vide, d'après ses résultats">${svg("ampoule")} Proposer pour les champs vides</button><button class="btn mini rsSupTous" data-supprimer-tous title="Supprimer les remarques de tous les élèves sur cette page (une confirmation est demandée)">${svg("corbeille")} Tout supprimer</button></div>
      <table class="rsApTab"${x ? ` style="--dc:${x.couleur}"` : ""}><tbody>${listeEleves
        .map(eleve => {
          const appreciation = this.appr(i, eleve);
          return `<tr><th><span>${esc(eleve)}</span><button class="rsEtB" data-fe="${esc(eleve)}" title="Clic : marquer ou retirer « à finir »">${this.pastille(eleve, i, discs)}</button>${x ? this.selPos(eleve, x, i) : ""}</th><td>${this.champ({ e: eleve, k, i, val: k === "g" ? appreciation?.generale || "" : appreciation?.disciplines?.[k] || "", indication: k === "g" ? "Appréciation générale" : `Appréciation en ${x.n.toLowerCase()}` })}</td></tr>`;
        })
        .join("")}</tbody></table></div>`;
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
        k === "g" ? "d'appréciation générale de la classe" : `de ${esc(x.n.toLowerCase())} de la classe`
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
        zoneTexte = $("textarea", zoneChamp),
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
          zoneTexte.oninput();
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
        zoneTexte.oninput();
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
          .forEach(menu => (menu.innerHTML = `<option value="">Amorces…</option>${this.amorcesHtml(k, e, i)}`));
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
      zoneTexte = $("textarea", zoneChamp),
      max = +zoneTexte.maxLength;
    /** Affiche (ou met à jour) la proposition de brouillon sous le champ. */
    const montrer = () => {
      const proposition = Propositions.proposer(e, k, i, this._essai[cle] || 0);
      zoneChamp.querySelector(".rsPropP")?.remove();
      const panneau = el(
        "div",
        { class: "rsPropP" },
        proposition
          ? `<div class="rsPropH">${svg("ampoule")}<b>Proposition d'après les résultats</b><span style="flex:1"></span><button class="btn mini" data-action-proposition="x" title="Fermer">${svg("fermer")}</button></div>
        <p class="rsPropT">${esc(proposition.texte)}</p><ul class="rsPropR">${proposition.raisons.map(raison => `<li>${esc(raison)}</li>`).join("")}</ul>
        <div class="rsPropB"><button class="btn mini actionPrincipale" data-action-proposition="mettre">${zoneTexte.value.trim() ? "Remplacer mon texte" : "Utiliser"}</button>${zoneTexte.value.trim() ? `<button class="btn mini" data-action-proposition="ajout">Ajouter à la suite</button>` : ""}<button class="btn mini" data-action-proposition="autre">${svg("actualiser")} Autre formulation</button><span class="small">À relire et à personnaliser.</span></div>`
          : `<div class="rsPropH"><b>Pas encore de résultats ${k === "g" ? "pour cette période" : "dans cette discipline pour cette période"}</b><span style="flex:1"></span><button class="btn mini" data-action-proposition="x">${svg("fermer")}</button></div><p class="small">Évaluez d'abord dans « Saisie » : la proposition s'appuie sur la grille.</p>`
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
            zoneTexte.oninput();
            panneau.remove();
            zoneTexte.focus();
          })
      );
    };
    montrer();
  },
  /* supprimer toutes les remarques de la page (liste [discipline ou "g", élève]), après confirmation ; positionnements et marques gardés */
  async supprimerRemarques(liste, i, quoi) {
    const pleins = liste.filter(([cle, entree]) => {
      const appreciation = this.appr(i, entree);
      return (cle === "g" ? appreciation?.generale : appreciation?.disciplines?.[cle])?.trim();
    });
    if (!pleins.length) return toast("Il n'y a aucune remarque à supprimer sur cette page.");
    if (
      !(await Dialogue.confirmer(
        `Supprimer ${pleins.length > 1 ? `les ${pleins.length} remarques` : "la remarque"} ${quoi} (${this.perNom(i)}) ?<br><span class="small">Les positionnements et les marques « à finir » sont gardés. Cette suppression ne peut pas être annulée.</span>`,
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
    const vides = liste.filter(([cle, entree]) => {
      const appreciation = this.appr(i, entree);
      return !(cle === "g" ? appreciation?.generale : appreciation?.disciplines?.[cle])?.trim();
    });
    if (!vides.length) return toast("Tous les champs sont déjà remplis.");
    if (
      !(await Dialogue.confirmer(
        `Écrire un brouillon dans ${vides.length} champ${vides.length > 1 ? "s" : ""} encore vide${vides.length > 1 ? "s" : ""}, d'après les résultats ?<br><span class="small">Les textes déjà écrits ne sont pas touchés. Relisez et personnalisez chaque proposition.</span>`,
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
    toast(
      n
        ? `${n} brouillon${n > 1 ? "s" : ""} écrit${n > 1 ? "s" : ""} d'après les résultats${n < vides.length ? ` (${vides.length - n} sans résultats)` : ""} : relisez-les et personnalisez-les.`
        : "Pas encore de résultats pour proposer une appréciation.",
      n ? undefined : "warn",
      7000
    );
  },

  /* ---------- ⚙ RÉGLAGES DES RÉSULTATS : notation, niveau, coefficients, note, périodes ---------- */
  async reglerResultats() {
    const donnees = this.donnees(),
      livret = this.lsu(),
      reglagesAvant = structuredClone(this.reg()),
      codes = ["NA", "PA", "A", "D"],
      etat = {
        nombrePeriodes: livret.nombrePeriodes,
        dates: livret.dates.length ? livret.dates.map(date => ({ ...date })) : this.datesCal(),
        note: donnees.note || 0,
      };
    const reponse = await Dialogue.ouvrir(this.gabaritReglages(reglagesAvant, codes, etat), (boite, fermer) =>
      this.brancherReglages(boite, fermer, codes, etat, livret)
    );
    if (!reponse) return;
    if (
      reponse.nombrePeriodes !== livret.nombrePeriodes &&
      Object.keys(donnees.appr || {}).length &&
      !(await Dialogue.confirmer(
        `Passer à ${LSU_DECOUPE[reponse.nombrePeriodes].n} ? Les appréciations déjà écrites restent rangées par numéro de période (la 1<sup>re</sup> reste la 1<sup>re</sup>).`,
        { ok: "Changer" }
      ))
    ) {
      reponse.nombrePeriodes = livret.nombrePeriodes;
      reponse.dates = livret.dates;
    }
    const { note: n, nombrePeriodes: nombrePeriodes, dates: datesPeriodes, ...reg } = reponse;
    donnees.reglages = reg;
    donnees.note = n;
    if (nombrePeriodes !== livret.nombrePeriodes || reg.calquer !== reglagesAvant.calquer) {
      this.per = 0;
      this.perA = 0;
    }
    livret.nombrePeriodes = nombrePeriodes;
    livret.dates = datesPeriodes;
    this.ecrire(true);
    toast("Réglages des résultats enregistrés.");
    this.rendre();
  },
  /* dates proposées par le calendrier pour un découpage en n périodes (le découpage enregistré n'est pas modifié) */
  datesPour(livret, n) {
    const ancienNb = livret.nombrePeriodes;
    livret.nombrePeriodes = n;
    const x = this.datesCal();
    livret.nombrePeriodes = ancienNb;
    return x;
  },
  /* une ligne de dates (début, fin) par période du découpage choisi */
  periodesHtml(n, dates) {
    return LSU_DECOUPE[n].periodes
      .map(
        (_, indice) =>
          `<label class="resultatsChamp"><span>${LSU_DECOUPE[n].lettre}${indice + 1} <small>P${LSU_DECOUPE[n].periodes[indice].join(", P")} de l'appli</small></span><span class="rsDates"><input type="date" data-decoupage-debut="${indice}" value="${dates?.[indice]?.debut || ""}"> au <input type="date" data-decoupage-fin="${indice}" value="${dates?.[indice]?.fin || ""}"></span></label>`
      )
      .join("");
  },
  /* la pastille d'un code (sigle, libellé et couleur d'après les réglages x) */
  chipX(code, x) {
    return `<b class="resultatsPastille" style="${this.styleCode(x.couleurs[code] || RES_COUL[code])}" title="${esc(x.libelles[code] || RES_LIB[code])}">${esc(x.sigles[code] || code)}</b>`;
  },
  /* le contenu de la fenêtre des réglages : notation, niveau, coefficients, note, périodes du livret */
  gabaritReglages(reglagesAvant, codes, etat) {
    return `<h3 class="rsRegH">${svg("rouage")} Réglages des résultats</h3>
      <fieldset class="resultatsGroupeChamps"><legend>Notation</legend>
        <div class="rsModeles"><span class="small">Partir d'un modèle :</span>${RES_MODELES.map((modele, indice) => `<button class="btn mini" data-mod="${indice}" title="${esc(modele.aide)}">${esc(modele.nom)}</button>`).join("")}</div>
        <p class="small">Chaque code a un sigle (ce qui s'affiche dans la grille), un libellé, une couleur et une valeur : la réussite d'un élève est la moyenne de ces valeurs.</p>
        <table class="rsRegT"><thead><tr><th>Aperçu</th><th>Sigle</th><th>Libellé</th><th>Couleur</th><th>Valeur</th><th></th></tr></thead><tbody>
        ${[...codes, "Abs"]
          .map(
            code => `<tr data-v="${code}"><td class="rgApe"></td><td><input class="rgSig" value="${esc(this.sig(code))}" maxlength="4"></td><td><input class="rgLib" value="${esc(this.lib(code))}" maxlength="40"></td>
          <td><input class="rgCoul" type="color" value="${reglagesAvant.couleurs[code] || RES_COUL[code]}"></td>
          <td>${code === "Abs" ? `<span class="small">non compté</span>` : `<input class="rgVal" type="number" min="0" max="100" step="1" value="${reglagesAvant.valeurs[code]}"> %`}</td>
          <td>${code === "D" ? `<label class="rsChk"><input type="checkbox" id="resultatsReglagesAvecD"${reglagesAvant.avecD ? " checked" : ""}> utilisé</label>` : ""}</td></tr>`
          )
          .join("")}</tbody></table>
        <p class="small">Clavier de la grille : 1 à 4, X (ou 0) pour absent, et l'initiale de chaque sigle quand elles sont toutes différentes.</p></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Niveau de l'élève</legend><p class="small">Le niveau (le positionnement du livret) découle de la réussite : il reste toujours cohérent avec le pourcentage affiché.</p>
        <div class="rsSeuils"><label><span data-code-validation="PA"></span> à partir de <input id="resultatsSeuilPA" type="number" min="1" max="99" value="${reglagesAvant.seuils.PA}"> %</label>
          <label><span data-code-validation="A"></span> à partir de <input id="resultatsSeuilA" type="number" min="1" max="99" value="${reglagesAvant.seuils.A}"> %</label>
          <label id="resultatsSeuilDEtiquette"><span data-code-validation="D"></span> à partir de <input id="resultatsSeuilD" type="number" min="1" max="100" value="${reglagesAvant.seuils.D}"> %</label></div>
        <div class="resultatsExemples" id="resultatsReglagesExemples"></div><p class="rsLsuM hidden" id="rgErr"></p></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Coefficients</legend><label class="rsChk"><input type="checkbox" id="resultatsReglagesCoefficients"${reglagesAvant.coef ? " checked" : ""}> Pondérer chaque compétence par un coefficient <span class="small">(1 par défaut ; il se règle dans la fenêtre de la compétence ou dans « Organiser »)</span></label></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Note</legend><div class="ppSeg" id="rgNote">${[
        [0, "aucune"],
        [10, "sur 10"],
        [20, "sur 20"],
      ]
        .map(
          ([code, libelle]) =>
            `<button class="${etat.note === code ? "on" : ""}" data-n="${code}">${esc(libelle)}</button>`
        )
        .join("")}</div>
        <p class="small">La réussite rapportée à 10 ou à 20 : un repère personnel ; le livret attend un positionnement.</p></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Périodes du livret</legend><p class="small">Le même découpage que celui choisi par l'école dans le LSU ; dates proposées d'après le calendrier de l'appli.</p>
        <div class="ppSeg" id="livretNombrePeriodes">${Object.entries(LSU_DECOUPE)
          .sort((premier, second) => second[0] - premier[0])
          .map(
            ([cle, decoupe]) =>
              `<button class="${+cle === etat.nombrePeriodes ? "on" : ""}" data-nombre-periodes="${cle}">${decoupe.n}</button>`
          )
          .join("")}</div>
        <div id="livretPeriodesListe" class="rsPerD">${this.periodesHtml(etat.nombrePeriodes, etat.dates)}</div><button class="btn mini" id="livretDatesCalendrier">Dates d'après le calendrier</button>
        <label class="rsChk" id="rgCalW"><input type="checkbox" id="resultatsReglagesCalquer"${reglagesAvant.calquer ? " checked" : ""}> Utiliser aussi ces périodes dans la Saisie et le Bilan <span class="small">(T1, T2… au lieu de P1 à P5)</span></label></fieldset>
      <div class="boutonsDialogue"><button class="btn" data-def title="Le modèle « Livret scolaire (LSU) »">Valeurs par défaut</button><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`;
  },
  /* valeurs lues dans la fenêtre : valeurs, seuils, options, libellés, sigles et couleurs différents des réglages d'origine */
  lireReglages(boite, codes) {
    const tous = [...codes, "Abs"];
    return {
      valeurs: Object.fromEntries(
        codes.map(code => [code, Math.min(100, Math.max(0, +rgChamp(boite, code, "rgVal").value || 0))])
      ),
      seuils: {
        PA: +$("#resultatsSeuilPA", boite).value,
        A: +$("#resultatsSeuilA", boite).value,
        D: +$("#resultatsSeuilD", boite).value,
      },
      avecD: $("#resultatsReglagesAvecD", boite).checked,
      coef: $("#resultatsReglagesCoefficients", boite).checked,
      calquer: $("#resultatsReglagesCalquer", boite).checked,
      libelles: Object.fromEntries(
        tous
          .map(code => [code, rgChamp(boite, code, "rgLib").value.trim()])
          .filter(([code, libelle]) => libelle && libelle !== RES_LIB[code])
      ),
      sigles: Object.fromEntries(
        tous
          .map(code => [code, rgChamp(boite, code, "rgSig").value.trim()])
          .filter(([code, libelle]) => libelle && libelle !== code)
      ),
      couleurs: Object.fromEntries(
        tous
          .map(code => [code, rgChamp(boite, code, "rgCoul").value])
          .filter(([code, competence]) => competence && competence.toLowerCase() !== RES_COUL[code].toLowerCase())
      ),
    };
  },
  /* message d'erreur des réglages saisis (sigles, seuils, valeurs) ; vide quand tout est cohérent */
  erreurReglages(boite, codes, x) {
    const tous = [...codes, "Abs"];
    const sigles = tous.filter(code => code !== "D" || x.avecD).map(code => (x.sigles[code] || code).toUpperCase());
    if (tous.some(code => !rgChamp(boite, code, "rgSig").value.trim()) || new Set(sigles).size !== sigles.length)
      return "Chaque code doit avoir un sigle, différent des autres.";
    const seuils = x.seuils;
    if (!(seuils.PA > 0 && seuils.PA < seuils.A && (!x.avecD || seuils.A < seuils.D)))
      return "Les seuils doivent monter : PA, puis A" + (x.avecD ? ", puis D." : ".");
    const valeurs = x.valeurs;
    if (!(valeurs.NA <= valeurs.PA && valeurs.PA <= valeurs.A && (!x.avecD || valeurs.A <= valeurs.D)))
      return "Les valeurs doivent monter : NA, PA, A" + (x.avecD ? ", D." : ".");
    return "";
  },
  /* aperçus, exemples de calcul et message d'erreur : refaits à chaque saisie dans la fenêtre */
  exemplesReglages(boite, codes, etat) {
    const tous = [...codes, "Abs"];
    const x = this.lireReglages(boite, codes),
      err = this.erreurReglages(boite, codes, x);
    $("#resultatsSeuilDEtiquette", boite).classList.toggle("off", !x.avecD);
    $(`tr[data-v="D"]`, boite).classList.toggle("off", !x.avecD);
    tous.forEach(code => (rgChamp(boite, code, "rgApe").innerHTML = this.chipX(code, x)));
    boite
      .querySelectorAll("[data-code-validation]")
      .forEach(puce => (puce.innerHTML = this.chipX(puce.dataset.codeValidation, x)));
    $("#rgCalW", boite).classList.toggle("off", etat.nombrePeriodes === 5);
    $("#resultatsReglagesCalquer", boite).disabled = etat.nombrePeriodes === 5;
    const combinaisons = [
      ["A"],
      ["A", "PA"],
      ["A", "A", "PA"],
      ["A", "NA"],
      ["PA", "PA", "NA"],
      ...(x.avecD
        ? [
            ["D", "A"],
            ["D", "D", "A"],
          ]
        : []),
    ];
    $("#resultatsReglagesExemples", boite).innerHTML =
      `<span class="small">Exemples :</span>` +
      combinaisons
        .map(combinaison => {
          const moyenne = combinaison.reduce((cumul, code) => cumul + x.valeurs[code], 0) / combinaison.length / 100;
          return `<span class="rsExI">${combinaison.map(code => this.chipX(code, x)).join("+")} → <b>${Math.round(moyenne * 100)} %</b> → ${this.chipX(this.niveau(moyenne, x), x)}</span>`;
        })
        .join("");
    $("#rgErr", boite).textContent = err;
    $("#rgErr", boite).classList.toggle("hidden", !err);
  },
  /* gestes de la fenêtre des réglages : aperçus, modèles, note, découpage en périodes, validation */
  brancherReglages(boite, fermer, codes, etat, livret) {
    boite.classList.add("rsDlg", "rsLsuD", "rsRegD");
    boite.addEventListener("keydown", evenement => {
      if (evenement.key !== "Escape") evenement.stopPropagation();
    });
    const tous = [...codes, "Abs"];
    const lire = () => this.lireReglages(boite, codes);
    const exemples = () => this.exemplesReglages(boite, codes, etat);
    boite.querySelectorAll("input").forEach(i => i.addEventListener("input", exemples));
    exemples();
    boite.querySelectorAll("[data-n]").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.note = +bouton.dataset.n;
          boite.querySelectorAll("[data-n]").forEach(element => element.classList.toggle("on", element === bouton));
        })
    );
    /** Relit les dates de période saisies dans la fenêtre des réglages. */
    const lireDates = () => {
      etat.dates = LSU_DECOUPE[etat.nombrePeriodes].periodes.map((_, indice) => ({
        debut: $(`[data-decoupage-debut="${indice}"]`, boite)?.value || "",
        fin: $(`[data-decoupage-fin="${indice}"]`, boite)?.value || "",
      }));
    };
    boite.querySelectorAll("[data-nombre-periodes]").forEach(
      bouton =>
        (bouton.onclick = () => {
          if (+bouton.dataset.nombrePeriodes === etat.nombrePeriodes) return;
          etat.nombrePeriodes = +bouton.dataset.nombrePeriodes;
          etat.dates = this.datesPour(livret, etat.nombrePeriodes);
          boite
            .querySelectorAll("[data-nombre-periodes]")
            .forEach(element => element.classList.toggle("on", element === bouton));
          $("#livretPeriodesListe", boite).innerHTML = this.periodesHtml(etat.nombrePeriodes, etat.dates);
          exemples();
        })
    );
    $("#livretDatesCalendrier", boite).onclick = () => {
      etat.dates = this.datesPour(livret, etat.nombrePeriodes);
      $("#livretPeriodesListe", boite).innerHTML = this.periodesHtml(etat.nombrePeriodes, etat.dates);
    };
    /** Applique un modèle de notation (sigles, libellés, couleurs, valeurs, seuils) aux champs de la fenêtre. */
    const modele = modele => {
      tous.forEach(code => {
        rgChamp(boite, code, "rgSig").value = modele.sigles[code] || code;
        rgChamp(boite, code, "rgLib").value = modele.libelles[code] || RES_LIB[code];
        rgChamp(boite, code, "rgCoul").value = modele.couleurs[code] || RES_COUL[code];
        if (code !== "Abs") rgChamp(boite, code, "rgVal").value = modele.valeurs[code];
      });
      $("#resultatsSeuilPA", boite).value = modele.seuils.PA;
      $("#resultatsSeuilA", boite).value = modele.seuils.A;
      $("#resultatsSeuilD", boite).value = modele.seuils.D;
      $("#resultatsReglagesAvecD", boite).checked = modele.avecD;
      exemples();
    };
    boite
      .querySelectorAll("[data-mod]")
      .forEach(bouton => (bouton.onclick = () => modele(RES_MODELES[+bouton.dataset.mod])));
    $("[data-def]", boite).onclick = () => modele(RES_MODELES[0]);
    $("[data-annuler]", boite).onclick = () => fermer(null);
    $("[data-ok]", boite).onclick = () => {
      const x = lire();
      if (this.erreurReglages(boite, codes, x)) return exemples();
      lireDates();
      fermer({ ...x, note: etat.note, nombrePeriodes: etat.nombrePeriodes, dates: etat.dates });
    };
  },

  /* ---------- INFORMATIONS DU LIVRET ---------- */
  async reglerLsu() {
    // la classe vient du livret ; à défaut, des préférences
    const livret = this.lsu(),
      listeEleves = eleves(),
      classe = livret.classe || Prefs.lire().classe || "";
    const civ = (id, valeur) =>
      `<select id="${id}"><option value="MME"${valeur === "MME" ? " selected" : ""}>Mme</option><option value="M"${valeur === "M" ? " selected" : ""}>M.</option></select>`;
    // la fenêtre : ce qui manque, école et classe, direction, enseignant, périodes (en lecture seule), élèves (INE et accompagnements)
    const manque = this.lsuManque();
    const reponse = await Dialogue.ouvrir(
      `<h3>${svg("livre")} Livret scolaire (LSU) : informations</h3>
      <p class="small">Ce qu'attend le livret scolaire unique pour recevoir les bilans de la classe. L'UAI, l'identifiant de la classe et les INE se trouvent dans ONDE : demandez-les à la direction. Ces données restent dans le dossier de la classe.</p>
      ${manque.length ? `<p class="rsLsuM">À compléter : ${esc(manque.join(", "))}.</p>` : `<p class="rsXlOk">Informations complètes</p>`}
      <fieldset class="resultatsGroupeChamps"><legend>École et classe</legend><div class="resultatsChampsDeuxColonnes">
        <label class="resultatsChamp"><span>École</span><input id="livretEcoleNom" value="${esc(livret.ecole || "")}" placeholder="Nom de l'école"></label>
        <label class="resultatsChamp"><span>UAI (RNE) <small>7 chiffres et une lettre</small></span><input id="livretUai" value="${esc(livret.uai || "")}" maxlength="8" placeholder="0570000A" style="text-transform:uppercase"></label>
        <label class="resultatsChamp"><span>Classe</span><input id="livretClasseNom" value="${esc(classe)}" placeholder="CP"></label>
        <label class="resultatsChamp"><span>Identifiant de la classe <small>dans ONDE</small></span><input id="livretIdentifiantClasse" value="${esc(String(livret.idBe || ""))}" inputmode="numeric" placeholder="123456"></label></div></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Directeur ou directrice</legend><div class="resultatsChampsTroisColonnes">${civ("lsDc", livret.direction.civ)}<input id="lsDn" value="${esc(livret.direction.nom || "")}" placeholder="Nom"><input id="lsDp" value="${esc(livret.direction.prenom || "")}" placeholder="Prénom"></div></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Enseignant ou enseignante</legend><div class="resultatsChampsTroisColonnes">${civ("lsEc2", livret.enseignant.civ)}<input id="lsEn" value="${esc(livret.enseignant.nom || "")}" placeholder="Nom"><input id="lsEp" value="${esc(livret.enseignant.prenom || "")}" placeholder="Prénom"></div></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Périodes du livret</legend><p class="small">${esc(this.decoupe().n)}${livret.dates.length ? ` · du ${esc(this.dateFr(livret.dates[0].debut))} au ${esc(this.dateFr(livret.dates.at(-1).fin))}` : " · dates à régler"}. Le découpage et les dates se règlent dans les <b>Réglages des résultats</b> (le rouage, en haut à droite).</p></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Élèves</legend><p class="small">INE : 11 caractères (sur la fiche de l'élève dans ONDE). Accompagnements : ils figurent dans le livret.</p>
        <table class="rsLsuE"><tbody>${listeEleves
          .map((eleve, indice) => {
            const x = livret.eleves[eleve] || {};
            return `<tr data-k="${indice}"><th>${esc(eleve)}</th><td><input class="lsIne" value="${esc(x.ine || "")}" maxlength="11" placeholder="INE" style="text-transform:uppercase"></td>
          <td class="rsAccB">${LSU_ACC.map(([code, libelle]) => `<button class="btn mini${x.acc?.includes(code) ? " on" : ""}" data-acc="${code}" title="${esc(libelle)}">${code}</button>`).join("")}</td></tr>`;
          })
          .join("")}</tbody></table></fieldset>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`,
      (d, fermer) => {
        d.classList.add("rsDlg", "rsLsuD");
        // les touches tapées dans la fenêtre ne remontent pas aux raccourcis de la page, sauf Échap qui la ferme
        d.addEventListener("keydown", evenement => {
          if (evenement.key !== "Escape") evenement.stopPropagation();
        });
        d.querySelectorAll("[data-acc]").forEach(bouton => (bouton.onclick = () => bouton.classList.toggle("on")));
        $("[data-annuler]", d).onclick = () => fermer(null);
        // Enregistrer : relire tous les champs (UAI et INE en majuscules) et les rendre à l'appelant
        $("[data-ok]", d).onclick = () => {
          fermer({
            ecole: $("#livretEcoleNom", d).value.trim(),
            uai: $("#livretUai", d).value.trim().toUpperCase(),
            classe: $("#livretClasseNom", d).value.trim(),
            idBe: $("#livretIdentifiantClasse", d).value.trim(),
            direction: personneDuLivret(d, "#lsDc", "#lsDn", "#lsDp"),
            enseignant: personneDuLivret(d, "#lsEc2", "#lsEn", "#lsEp"),
            eleves: Object.fromEntries(
              listeEleves.map((eleve, indice) => {
                const ligne = $(`tr[data-k="${indice}"]`, d);
                return [
                  eleve,
                  {
                    ine: $(".lsIne", ligne).value.trim().toUpperCase(),
                    acc: [...ligne.querySelectorAll("[data-acc].on")].map(bouton => bouton.dataset.acc),
                  },
                ];
              })
            ),
          });
        };
      }
    );
    if (!reponse) return;
    // fusionner : un élève qui n'est plus dans la liste garde ses informations
    Object.assign(livret, reponse, { eleves: { ...livret.eleves, ...reponse.eleves } });
    if (!livret.idBe) delete livret.idBe;
    // enregistrer, puis dire ce qui reste à compléter
    this.ecrire(true);
    const manques = this.lsuManque();
    toast(
      manques.length
        ? `Informations du livret enregistrées. Reste à compléter : ${esc(manques.join(", "))}.`
        : "Informations du livret complètes.",
      manques.length ? "warn" : undefined,
      7000
    );
    this.rendre();
  },
});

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
      livret = resultats.decoupe().periodes[i - 1]?.at(-1) === periode,
      lignes = [];
    if (livret) {
      const k = resultats.compteur(i, resultats.discsLsu(i));
      if (k.n && k.ok < k.n)
        lignes.push(
          `${k.ok} bilan${k.ok > 1 ? "s" : ""} du livret complet${k.ok > 1 ? "s" : ""} sur ${k.n} (${resultats.perNom(i)})${k.aFinir ? `, dont ${k.aFinir} marqué${k.aFinir > 1 ? "s" : ""} « à finir »` : ""}.`
        );
      const manques = resultats.lsuManque();
      if (manques.length) lignes.push(`Pour l’import dans le LSU, il manque : ${manques.join(", ")}.`);
    }
    const nombreSansEval = donnees.competences.filter(
      competence =>
        (!competence.per?.length || competence.per.includes(periode)) &&
        !Object.values(donnees.evals?.[competence.id] || {}).some(valeur => valeur?.code)
    ).length;
    if (nombreSansEval)
      lignes.push(
        `${nombreSansEval} compétence${nombreSansEval > 1 ? "s" : ""} de la période ${nombreSansEval > 1 ? "n’ont" : "n’a"} encore aucune évaluation.`
      );
    if (!lignes.length) return null;
    /** Ouvre l'onglet Résultats sur l'écran demandé. */
    const ouvrir = nomVue => async () => {
      await Resultats.ouvrir();
      if (vue === "res" && Resultats.vue !== nomVue) {
        Resultats.choisirVue(nomVue);
        Resultats.rendre();
      }
    };
    return {
      cle: `fin-periode:${anneeScolaire(maintenant())}:P${periode}`,
      titre: `Fin de la période ${periode} : ${avantVacances.n} jour${avantVacances.n > 1 ? "s" : ""} de classe avant les vacances`,
      raison:
        lignes.join(" ") +
        ` Les ${avantVacances.vac.nom.replace(/^Vacances/, "vacances")} commencent le ${dateTexte(dateDuTexte(avantVacances.vac.debut))}. Après, les rituels de maths proposeront d’eux-mêmes les objectifs de la période suivante.`,
      gestes: [
        ...(livret ? [{ nom: "Appréciations et livret", icone: "bulle", faire: ouvrir("appr") }] : []),
        ...(nombreSansEval ? [{ nom: "Saisir des évaluations", icone: "resultats", faire: ouvrir("saisie") }] : []),
      ],
    };
  },
});
