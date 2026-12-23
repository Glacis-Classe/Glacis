/* Appel, historique du mois : la grille et les statistiques, la correction d'une case, l'export en tableau.
   Couche : fonctions (eleves/), partie d'Appel (voir appel.js). Emploie coeur/ (panneaux, stockage, code de
     protection), calendrier/ et eleves-et-appel.js.
   Données : relit les fichiers des jours (suivi/AAAA-MM-JJ.json, section « appel ») ; corrige un jour passé par
     ecrireAppel (code demandé s'il est défini) ; rien d'autre.
   Accroches : ajoute ses membres à Appel (declarerPartie) ; ecrireAppel redessine l'historique ouvert (Appel.rendreHist).
   Pourquoi ainsi : l'historique est sorti d'appel.js pour que chaque partie tienne dans son module ; il reste une partie
     d'Appel, qui garde son état (mois affiché, vue choisie). */
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { dateTexte, maintenant, majuscule, MOIS, texteDeLaDate } from "../coeur/temps.js";
import {
  AIDE_GRILLE,
  AIDE_STATISTIQUES,
  apAppelDeLaDemi,
  apAppelValide,
  apChiffresDuMois,
  apCompte,
  apDemisACompter,
  apEntete,
  apJourCourt,
  apLigneCorrection,
  apLigneStatsClasse,
  apLigneStatsEleve,
  apPct,
  apTableauNiveaux,
  LEGENDE_GRILLE,
} from "./appel-statistiques.js";
import { apOptionsMotif, DEMI } from "./appel-vues.js";
import { Appel, appelDe, ecrireAppel } from "./appel.js";
import {
  appelCorrige,
  choixDeLaDemi,
  coursDouble,
  eleves,
  elevesEntre,
  inscription,
  inscritLe,
  niveauDe,
  rentree,
} from "./eleves-et-appel.js";

/** @typedef {import("./appel.js").AppelComplet} AppelComplet */
/** @typedef {import("./eleves-et-appel.js").AppelDuJour} AppelDuJour */
/** @typedef {import("./eleves-et-appel.js").NomDeDemi} NomDeDemi */
/** @typedef {import("./appel-statistiques.js").JourDeRegistre} JourDeRegistre */
/** @typedef {import("./appel-statistiques.js").BilanDuMois} BilanDuMois */
/** @typedef {import("./appel-statistiques.js").TotauxDAbsence} TotauxDAbsence */
/** Les membres que cette partie ajoute à Appel (l'historique du mois).
 *  @typedef {{mois: ?Date, vueH: string, conteneurHistorique?: ?HTMLElement, _renduHist?: number,
 *    historique: () => void, motivee: (motif?: string) => boolean,
 *    charger: (y: number, mois: number, futur?: boolean) => Promise<JourDeRegistre[]>,
 *    etat: (donneesJour: JourDeRegistre, eleve: string, demiJournee: string) => string,
 *    compterDemiJournee: (donneesJour: JourDeRegistre, demiJournee: string, noms: string[],
 *      par: Object<string, TotauxDAbsence>, totaux: TotauxDAbsence) => void,
 *    stats: (jours: JourDeRegistre[], debut: string, fin: string) => BilanDuMois, rendreHist: () => Promise<void>,
 *    boutonVueHist: (vue: string, nomDuBouton: string) => string,
 *    corpsStats: (bilan: BilanDuMois, jours: JourDeRegistre[], debut: string, fin: string, auj: Date) => string,
 *    corpsGrille: (bilan: BilanDuMois, jours: JourDeRegistre[], auj: Date) => string,
 *    ligneGrille: (eleve: string, bilan: BilanDuMois, jours: JourDeRegistre[]) => string,
 *    caseGrille: (donneesJour: JourDeRegistre, eleve: string) => string,
 *    brancherHist: (conteneur: HTMLElement, y: number, mois: number, bilan: BilanDuMois, jours: JourDeRegistre[]) => void,
 *    exporterCsv: (y: number, mois: number, bilan: BilanDuMois, jours: JourDeRegistre[]) => void,
 *    lignesCsvStats: (bilan: BilanDuMois) => string[],
 *    lignesCsvGrille: (bilan: BilanDuMois, jours: JourDeRegistre[]) => string[],
 *    editer: (k: string, nom: string) => Promise<void>}} MembresDeLHistorique */

/** @type {MembresDeLHistorique & ThisType<AppelComplet>} */
const membresDeLHistorique = {
  mois: null,
  /** Ouvre la fenêtre de l'historique mensuel de l'appel. */
  historique() {
    Panneaux.basculer(
      "historiqueAppel",
      { titre: "Historique de l'appel", icone: "eleves", largeur: 90, h: 50, agrandir: true },
      conteneur => {
        this.conteneurHistorique = conteneur;
        this.rendreHist();
      }
    );
  },
  vueH: "grille",
  /* une absence est « motivée » si un motif réel est indiqué */
  motivee: motif => !!motif && motif !== "Non précisé" && motif !== "Sans nouvelles",
  /** Charge les jours de classe du mois (fichier du jour, appel, demi-journées à compter) ; avec « futur », jusqu'à
   *  la fin du mois. */
  async charger(y, mois, futur = false) {
    const auj = maintenant(),
      hmA = auj.getHours() * 60 + auj.getMinutes(),
      /** @type {JourDeRegistre[]} */
      jours = [];
    for (
      let date = new Date(y, mois, 1);
      date.getMonth() === mois && (futur || texteDeLaDate(date) <= texteDeLaDate(auj));
      date = ajouterJours(date, 1)
    ) {
      if (!Calendrier.estEcole(date)) continue;
      const j = await Store.lireCle("jour:" + texteDeLaDate(date));
      const prevu = texteDeLaDate(date) > texteDeLaDate(auj),
        demis = apDemisACompter(date, auj, hmA);
      jours.push({
        date: date,
        j,
        prevu,
        appel: j ? appelDe(j) : null,
        fait: !!(j?.appel || j?.absents?.length),
        demis,
      });
    }
    return jours;
  },
  /** L'état d'un élève pour une demi-journée : « abs », « prevue », « ret », « ok », ou « » si l'appel n'a pas été
   *  fait. */
  etat(donneesJour, eleve, demiJournee) {
    if (!donneesJour.appel) return "";
    const demiAppel = apAppelDeLaDemi(donneesJour, demiJournee);
    if (!demiAppel) return "";
    if (demiAppel.absents.includes(eleve)) return donneesJour.prevu ? "prevue" : "abs";
    if (donneesJour.prevu) return "";
    return donneesJour.appel.retards[/** @type {NomDeDemi} */ (demiJournee)].includes(eleve) ? "ret" : "ok";
  },
  /** Compte une demi-journée pour chaque élève inscrit ce jour-là (dans son total « par » et dans ceux de la classe) :
   *  présence possible, absence motivée ou non (sansMotif), retard. */
  compterDemiJournee(donneesJour, demiJournee, noms, par, totaux) {
    for (const eleve of noms) {
      // un élève n'est compté que les jours où il est inscrit (entrée ou sortie en cours de période)
      if (!inscritLe(eleve, texteDeLaDate(donneesJour.date))) continue;
      const statsEleve = (par[eleve] ||= { possibles: 0, abs: 0, mot: 0, sansMotif: 0, ret: 0 });
      const compter = (/** @type {keyof TotauxDAbsence} */ cle) => {
        statsEleve[cle]++;
        totaux[cle]++;
      };
      compter("possibles");
      const e = this.etat(donneesJour, eleve, demiJournee);
      // une absence est motivée ou non d'après son motif
      if (e === "abs") compter("abs");
      if (e === "abs")
        compter(
          this.motivee(/** @type {AppelDuJour} */ (donneesJour.appel).motifs[eleve]?.motif) ? "mot" : "sansMotif"
        );
      if (e === "ret") compter("ret");
    }
  },
  /* statistiques du registre d'appel (en demi-journées) */
  stats(jours, debut, fin) {
    // les élèves de la période, avec un total par élève (par) et des totaux pour la classe
    const noms = elevesEntre(debut, fin),
      par = /** @type {Object<string, TotauxDAbsence>} */ ({}),
      totaux = { possibles: 0, abs: 0, mot: 0, sansMotif: 0, ret: 0 };
    let sansAppel = 0;
    // les demi-journées de classe déjà commencées ; celles dont l'appel n'est pas fait sont comptées à part (sansAppel)
    for (const donneesJour of jours)
      for (const demiJournee of donneesJour.demis) {
        if (
          !donneesJour.fait ||
          (demiJournee === "apm" && !(/** @type {AppelDuJour} */ (donneesJour.appel).apm) && donneesJour.j?.appel)
        )
          sansAppel++;
        this.compterDemiJournee(donneesJour, demiJournee, noms, par, totaux);
      }
    // les effectifs au début et à la fin de la période
    const inscritsAu = (/** @type {string} */ k) => noms.filter(eleve => inscritLe(eleve, k)).length;
    return {
      noms,
      par,
      ...totaux,
      sansAppel,
      demis: jours.reduce((somme, donneesJour) => somme + donneesJour.demis.length, 0),
      debutMois: inscritsAu(debut),
      finMois: inscritsAu(jours.length ? texteDeLaDate(/** @type {JourDeRegistre} */ (jours.at(-1)).date) : fin),
      // les arrivées ne comptent pas l'entrée de la rentrée elle-même
      arrivees: noms.filter(
        eleve =>
          inscription(eleve).entree >= debut &&
          inscription(eleve).entree <= fin &&
          inscription(eleve).entree > rentree()
      ).length,
      departs: noms.filter(
        eleve =>
          inscription(eleve).sortie &&
          /** @type {string} */ (inscription(eleve).sortie) >= debut &&
          /** @type {string} */ (inscription(eleve).sortie) <= fin
      ).length,
    };
  },
  /** Dessine l'historique du mois (grille ou statistiques) ; un rendu plus récent annule celui qui attend le
   *  chargement. */
  async rendreHist() {
    const conteneur = this.conteneurHistorique;
    if (!conteneur?.isConnected) return;
    const auj = maintenant(),
      rendu = (this._renduHist = (this._renduHist || 0) + 1);
    if (!this.mois) this.mois = new Date(auj.getFullYear(), auj.getMonth(), 1);
    const y = this.mois.getFullYear(),
      mois = this.mois.getMonth(),
      debut = texteDeLaDate(new Date(y, mois, 1)),
      fin = texteDeLaDate(new Date(y, mois + 1, 0));
    const nav = html`<div class="enTeteNavigation"><button class="btn" data-decalage-mois="-1">‹</button><b>${majuscule(MOIS[mois])} ${y}</b><button class="btn" data-decalage-mois="1">›</button>
      <div class="groupeTroisBoutons">${this.boutonVueHist("grille", "Grille du mois")}${this.boutonVueHist("stats", "Statistiques du mois")}</div>`;
    conteneur.innerHTML = html`${nav}<span class="small">Chargement…</span></div>`;
    const jours = await this.charger(y, mois, this.vueH === "grille");
    if (!conteneur.isConnected || rendu !== this._renduHist) return;
    const bilan = this.stats(jours, debut, fin);
    const corps =
      this.vueH === "stats" ? this.corpsStats(bilan, jours, debut, fin, auj) : this.corpsGrille(bilan, jours, auj);
    const legendeHtml = this.vueH === "grille" ? LEGENDE_GRILLE : "";
    conteneur.innerHTML = html`<div class="appelHistoriqueContenu">${nav}<span style="flex:1"></span>
        ${legendeHtml}
        <button class="btn" id="appelHistoriqueTelecharger">Télécharger (.csv)</button></div>${corps}</div>`;
    this.brancherHist(conteneur, y, mois, bilan, jours);
  },
  /* le bouton d'une vue de l'historique (grille ou statistiques), allumé si c'est la vue affichée */
  boutonVueHist(vue, nomDuBouton) {
    return html`<button class="btn${this.vueH === vue ? " on" : ""}" data-vue-historique="${vue}">${nomDuBouton}</button>`;
  },
  /* statistiques du mois : indicateurs, tableau par niveau (cours double) et tableau par élève */
  corpsStats(bilan, jours, debut, fin, auj) {
    const entete = apEntete([
      "Élève",
      "Inscrit·e",
      "Présences possibles",
      "Absences motivées",
      "Absences sans motif",
      "Total absences",
      "Présence effective",
      "Retards",
    ]);
    const lignes = bilan.noms.map(eleve => apLigneStatsEleve(bilan, eleve, debut, fin)),
      moisEnCours = texteDeLaDate(auj) <= fin ? " Mois en cours : compté jusqu'à aujourd'hui." : "";
    return html`<div class="appelStatistiques">
        ${apChiffresDuMois(bilan, jours)}
        ${coursDouble() ? apTableauNiveaux(bilan) : ""}
        <table class="tableauRegistre appelStatistiquesTableau"><thead>${entete}</thead><tbody>
        ${lignes}
        ${apLigneStatsClasse(bilan)}
        </tbody></table>
        <p class="small">${AIDE_STATISTIQUES}${moisEnCours}</p></div>`;
  },
  /* grille du mois : une case par élève et par jour (matin à gauche, après-midi à droite) */
  corpsGrille(bilan, jours, auj) {
    const joursHtml = jours.map(donneesJour => {
      const classe = texteDeLaDate(donneesJour.date) === texteDeLaDate(auj) ? "auj" : "";
      return html`<th class="${classe}">${apJourCourt(donneesJour.date)}</th>`;
    });
    const comptes = html`<th title="Demi-journées d'absence motivées">Mot.</th><th title="Demi-journées d'absence sans motif">S.m.</th><th title="Retards">Ret.</th>`;
    const lignes = bilan.noms.map(eleve => this.ligneGrille(eleve, bilan, jours)),
      validees = jours.map(donneesJour => html`<td class="small">${apAppelValide(donneesJour.appel)}</td>`);
    return html`<div class="appelHistoriqueDefilement"><table class="appelHistoriqueTableau"><thead><tr><th>Élève</th>${joursHtml}${comptes}</tr></thead><tbody>
        ${lignes}
        <tr class="appelHistoriqueLigneValidee"><td class="small">Appel validé</td>${validees}<td></td><td></td><td></td></tr>
        </tbody></table></div>
      <p class="small">${AIDE_GRILLE}</p>`;
  },
  /* une ligne de la grille du mois : l'élève, une case par jour, puis ses absences et retards du mois */
  ligneGrille(eleve, bilan, jours) {
    const statsEleve = bilan.par[eleve] || /** @type {Partial<TotauxDAbsence>} */ ({});
    const cases = jours.map(donneesJour => this.caseGrille(donneesJour, eleve)),
      comptes = html`${apCompte(statsEleve.mot)}${apCompte(statsEleve.sansMotif, " sm")}${apCompte(statsEleve.ret)}`;
    return html`<tr class="${eleves().includes(eleve) ? "" : "ancien"}"><td><b>${eleve}</b></td>${cases}
          ${comptes}</tr>`;
  },
  /* la case d'un élève pour un jour : matin à gauche, après-midi à droite ; un clic ouvre sa correction */
  caseGrille(donneesJour, eleve) {
    const k = texteDeLaDate(donneesJour.date);
    if (!inscritLe(eleve, k)) {
      const vide = html`<i data-etat-demi="pasInscrit"></i><i data-etat-demi="pasInscrit"></i>`;
      return html`<td><span class="appelHistoriqueCase appelPasInscrit" title="Pas encore (ou plus) inscrit·e">${vide}</span></td>`;
    }
    const motifJour = donneesJour.appel?.motifs[eleve]?.motif,
      infobulle = `${eleve} · ${majuscule(dateTexte(donneesJour.date))}${motifJour ? " · " + motifJour : ""}`;
    // une demi-journée sans appel fait reste grise
    const demis = ["matin", "apm"].map(demiJournee => {
      const etat = (donneesJour.fait && this.etat(donneesJour, eleve, demiJournee)) || "sansAppel";
      return html`<i data-etat-demi="${etat}"></i>`;
    });
    return html`<td><button class="appelHistoriqueCase" data-date-jour="${k}" data-eleve="${eleve}" title="${infobulle}">${demis}</button></td>`;
  },
  /* gestes de l'historique : mois précédent ou suivant, grille ou statistiques, correction d'une case, export .csv */
  brancherHist(conteneur, y, mois, bilan, jours) {
    conteneur.querySelectorAll("[data-decalage-mois]").forEach(
      element =>
        (element.onclick = () => {
          this.mois = new Date(y, mois + +(/** @type {string} */ (element.dataset.decalageMois)), 1);
          this.rendreHist();
        })
    );
    conteneur.querySelectorAll("[data-vue-historique]").forEach(
      element =>
        (element.onclick = () => {
          this.vueH = /** @type {string} */ (element.dataset.vueHistorique);
          this.rendreHist();
        })
    );
    conteneur
      .querySelectorAll("button.appelHistoriqueCase")
      .forEach(
        element => (element.onclick = () => this.editer(element.dataset.dateJour ?? "", element.dataset.eleve ?? ""))
      );
    elementExige("#appelHistoriqueTelecharger", conteneur).onclick = () => this.exporterCsv(y, mois, bilan, jours);
  },
  /* télécharge le mois affiché en .csv (statistiques ou grille, selon la vue) */
  exporterCsv(y, mois, bilan, jours) {
    const moisTexte = String(mois + 1).padStart(2, "0"),
      lignes = this.vueH === "stats" ? this.lignesCsvStats(bilan) : this.lignesCsvGrille(bilan, jours);
    telechargerFichier(
      new Blob(["﻿" + lignes.join("\n")], { type: "text/csv" }),
      `appel-${this.vueH === "stats" ? "statistiques-" : ""}${y}-${moisTexte}.csv`
    );
  },
  /* lignes du .csv des statistiques : un élève par ligne, puis la classe et les totaux du mois */
  lignesCsvStats(bilan) {
    return [
      [
        "Élève",
        "Niveau",
        "Entrée",
        "Sortie",
        "Présences possibles",
        "Absences motivées",
        "Absences sans motif",
        "Total absences",
        "Présence effective",
        "Retards",
      ].join(";"),
      ...bilan.noms.map(eleve => {
        const statsEleve = bilan.par[eleve] || { possibles: 0, abs: 0, mot: 0, sansMotif: 0, ret: 0 },
          x = inscription(eleve);
        return [
          eleve,
          niveauDe(eleve),
          x.entree,
          x.sortie || "",
          statsEleve.possibles,
          statsEleve.mot,
          statsEleve.sansMotif,
          statsEleve.abs,
          apPct(statsEleve.possibles - statsEleve.abs, statsEleve.possibles),
          statsEleve.ret,
        ].join(";");
      }),
      [
        "Classe",
        "",
        "",
        "",
        bilan.possibles,
        bilan.mot,
        bilan.sansMotif,
        bilan.abs,
        apPct(bilan.possibles - bilan.abs, bilan.possibles),
        bilan.ret,
      ].join(";"),
      "",
      `Élèves inscrits au mois;${bilan.noms.length}`,
      `Demi-journées de classe;${bilan.demis}`,
      `Présences possibles;${bilan.possibles}`,
      `Absences (demi-journées);${bilan.abs}`,
      `Absence effective;${apPct(bilan.abs, bilan.possibles)}`,
      `Présence effective;${apPct(bilan.possibles - bilan.abs, bilan.possibles)}`,
    ];
  },
  /* lignes du .csv de la grille : un élève par ligne, matin et après-midi de chaque jour */
  lignesCsvGrille(bilan, jours) {
    /** La case d'un élève pour un jour et une demi-journée dans le .csv de la grille : « Absent », « Retard »… */
    const valeur = (/** @type {JourDeRegistre} */ x, /** @type {string} */ n, /** @type {string} */ demiJournee) => {
      if (!inscritLe(n, texteDeLaDate(x.date))) return "non inscrit";
      const e = this.etat(x, n, demiJournee);
      if (e === "ret") return "Retard";
      if (e !== "abs" && e !== "prevue") return "";
      const motifDuJour = /** @type {AppelDuJour} */ (x.appel).motifs[n]?.motif,
        precision = motifDuJour && motifDuJour !== "Non précisé" ? ` (${motifDuJour})` : "";
      return (e === "prevue" ? "Absence prévue" : "Absent") + precision;
    };
    const lignes = [
      [
        "Élève",
        ...jours.flatMap(donneesJour => [
          `${texteDeLaDate(donneesJour.date)} matin`,
          `${texteDeLaDate(donneesJour.date)} après-midi`,
        ]),
        "Absences motivées",
        "Absences sans motif",
        "Retards",
      ].join(";"),
    ];
    bilan.noms.forEach(eleve => {
      const statsEleve = bilan.par[eleve] || /** @type {Partial<TotauxDAbsence>} */ ({});
      lignes.push(
        [
          eleve,
          ...jours.flatMap(donneesJour => [valeur(donneesJour, eleve, "matin"), valeur(donneesJour, eleve, "apm")]),
          statsEleve.mot || 0,
          statsEleve.sansMotif || 0,
          statsEleve.ret || 0,
        ].join(";")
      );
    });
    return lignes;
  },
  /* corriger un élève pour un jour donné */
  async editer(k, nom) {
    if (!(await Code.exiger("Corriger l'historique de l'appel"))) return;
    const date = dateDuTexte(k),
      j = structuredClone((await Store.lireCle("jour:" + k)) || { date: k, absents: [] }),
      appelJour = appelDe(j);
    if (!appelJour.apm && texteDeLaDate(date) !== texteDeLaDate(maintenant()))
      appelJour.apm = { absents: [...appelJour.matin.absents], valide: null };
    // ce qui est choisi au départ pour une demi-journée : absent, en retard ou présent
    const valeur = (/** @type {NomDeDemi} */ demiJournee) => choixDeLaDemi(appelJour, nom, demiJournee);
    Panneaux.fermer("apEd");
    Panneaux.ouvrir(
      "apEd",
      { titre: `${nom} · ${majuscule(dateTexte(date))}`, icone: "eleves", largeur: 46, h: 30 },
      conteneur => {
        const choix = { matin: valeur("matin"), apm: valeur("apm") },
          futur = k > texteDeLaDate(maintenant());
        let motif = appelJour.motifs[nom]?.motif || "Non précisé",
          note = appelJour.motifs[nom]?.note || "";
        /** Dessine la fenêtre de correction d'un élève : présent, absent ou en retard, matin et après-midi, motif et
         *  note. */
        const rendre = () => {
          // une ligne par demi-journée (présent, absent, en retard), puis le motif et la note ; pour un jour à venir, il n'y a pas de retard et les mots deviennent « absence prévue »
          const lignes = Object.entries(DEMI).map(([demiJournee, nomDeLaDemi]) =>
            apLigneCorrection(demiJournee, nomDeLaDemi, choix[/** @type {NomDeDemi} */ (demiJournee)], futur)
          );
          conteneur.innerHTML = html`<div class="appelEditionJour">${lignes}
          <div class="ligne"><b style="width:7rem">Motif</b><select id="appelEditionMotif">${apOptionsMotif(motif)}</select></div>
          <div class="ligne"><b style="width:7rem">Note</b><input type="text" id="appelEditionNote" value="${note}" placeholder="Ex. : certificat médical reçu" style="flex:1"></div>
          <div class="boutonsDialogue"><button class="btn" id="appelEditionAnnuler">Annuler</button><button class="btn actionPrincipale" id="appelEditionEnregistrer">Enregistrer</button></div></div>`;
          // un clic change le choix, mais garde d'abord le motif et la note déjà tapés : la fenêtre est redessinée
          conteneur.querySelectorAll("[data-demi-journee]").forEach(
            element =>
              (element.onclick = () => {
                motif = /** @type {HTMLInputElement} */ ($("#appelEditionMotif", conteneur)).value;
                note = /** @type {HTMLInputElement} */ ($("#appelEditionNote", conteneur)).value;
                choix[/** @type {NomDeDemi} */ (element.dataset.demiJournee)] = /** @type {"ok"|"abs"|"ret"} */ (
                  element.dataset.valeurChoisie
                );
                rendre();
              })
          );
          elementExige("#appelEditionAnnuler", conteneur).onclick = () => Panneaux.fermer("apEd");
          // Enregistrer : l'élève est retiré des listes d'absents et de retards, puis remis selon ce qui est choisi
          elementExige("#appelEditionEnregistrer", conteneur).onclick = () => {
            const corrige = appelCorrige(appelJour, nom, choix, {
              futur,
              motif: /** @type {HTMLInputElement} */ ($("#appelEditionMotif", conteneur)).value,
              note: /** @type {HTMLInputElement} */ ($("#appelEditionNote", conteneur)).value.trim(),
            });
            // on écrit le jour, on ferme la fenêtre et on redessine l'historique
            ecrireAppel(date, corrige);
            Panneaux.fermer("apEd");
            toast(futur ? "Absence prévue corrigée." : "Appel corrigé.");
            this.rendreHist();
          };
        };
        rendre();
      }
    );
  },
};
Appel.declarerPartie(membresDeLHistorique);
