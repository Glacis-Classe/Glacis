/* Résultats, saisie : choisir ses compétences (depuis la banque des programmes ou libres), les organiser et les évaluer.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (temps, icônes, messages, dialogues),
     eleves/ (liste de la classe) et les banques programme-cp.js et programmes-niveaux.js.
   Données : lit et écrit les compétences et les évaluations de resultats/resultats.json (par Resultats.d et Resultats.ecrire) ;
     le choix des niveaux de la banque s'y range aussi (section « niveaux »).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; Resultats.rendre appelle rendreSaisie ; « + Depuis le programme »
     et « + Compétence libre » ouvrent banque et nouvelleLibre ; aucun événement.
   Pourquoi ainsi : sorti de resultats.js (plus de 1 000 lignes) ; chaque fenêtre est coupée en gabarit
     (le HTML), gestes (brancher…) et action, pour que chaque fonction tienne sur un écran. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, esc, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { PROG_TOUT, RES_NIV, RES_NIV_NOM } from "./programmes-niveaux.js";
import { Resultats } from "./resultats.js";

/* texte sans accents ni casse : pour chercher dans la banque des attendus */
const rsNorm = texte => texte.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** Les deux boutons d'ajout à droite de la barre de la saisie : depuis les programmes, ou une compétence libre. */
const TITRE_DE_LA_BANQUE = "Les attendus des programmes officiels, de la petite section au CM2";
const BOUTONS_AJOUTER_COMPETENCE = html`<button class="btn actionPrincipale" id="rsBanque"
  title="${TITRE_DE_LA_BANQUE}">+ Depuis le programme</button><button class="btn" id="rsLibre">+ Compétence libre</button>`;

Resultats.declarerPartie({
  /* ---------- SAISIE : choisir ses compétences, les organiser, les évaluer ----------
     « Évaluer » : la grille élèves × compétences ; un clic sur un titre de colonne ouvre la compétence.
     « Organiser » : la liste des compétences (libellés, domaines, périodes, lien au programme, ordre). */
  rendreSaisie(sousBarre, zone, discs) {
    const donnees = this.donnees(),
      org = this.mode === "org",
      listeEleves = eleves(),
      nombreCompetences = k => donnees.competences.filter(competence => competence.disc === k).length;
    if (!org && (this.disc === "tout" || !discs.some(discipline => discipline.k === this.disc)))
      this.disc = discs[0]?.k || (this.disc === "tout" ? "francais" : this.disc);
    const disciplines = RES_DISC.filter(discipline => discipline.k === this.disc || nombreCompetences(discipline.k));
    sousBarre.innerHTML = this.htmlBarreSaisie(org, disciplines, nombreCompetences, donnees);
    this.brancherBarreSaisie(sousBarre);
    if (!donnees.competences.length)
      return this.vide(
        zone,
        "Que voulez-vous évaluer ?",
        "Ajoutez vos compétences depuis les programmes officiels (de la petite section au CM2) ou librement, avec vos" +
          " mots. Elles deviennent les colonnes de la grille : il ne reste plus qu'à évaluer, d'un clic par élève."
      );
    if (org) return this.rendreOrg(zone);
    const competences = this.comps(this.disc),
      discipline = this.discInfo(this.disc);
    if (!listeEleves.length)
      return (zone.innerHTML = html`<div class="card rsVide"><p>La liste de la classe est vide : ajoutez les élèves dans « Élèves ».</p></div>`);
    if (!competences.length)
      return this.vide(
        zone,
        "",
        `Aucune compétence de ${discipline.n} pour ${this.per ? "la " + this.perNomLong() : "cette sélection"}.`
      );
    zone.innerHTML = this.htmlGrille(competences, discipline, listeEleves, donnees.note);
    this.brancherGrille(zone, listeEleves, competences);
  },
  /* la barre de la saisie : mode, disciplines, périodes, ajout */
  htmlBarreSaisie(org, disciplines, nombreCompetences, donnees) {
    return html`<div class="ppSeg rsMode">${[
      ["eval", "coche", "Évaluer", "La grille : un clic par élève et par compétence"],
      [
        "org",
        "crayonEdit",
        "Organiser",
        "La liste des compétences : libellés, domaines, périodes, lien au programme, ordre",
      ],
    ].map(([cle, i, libelle, infobulle]) => {
      const actif = (org ? "org" : "eval") === cle;
      return html`<button class="${actif ? "on" : ""}" data-mode="${cle}" title="${infobulle}">${html.brut(svg(i))}${libelle}</button>`;
    })}</div>
      <div class="ppSeg rsDiscs">${this.boutonsDisciplinesHtml(org, disciplines, nombreCompetences, donnees)}</div>${this.segPer()}
      <span style="flex:1"></span>${BOUTONS_AJOUTER_COMPETENCE}`;
  },
  /** Les boutons des disciplines de la saisie (et « Toutes », pour organiser, avec le nombre de compétences). */
  boutonsDisciplinesHtml(org, disciplines, nombreCompetences, donnees) {
    const classeToutes = this.disc === "tout" ? "on" : "";
    const toutes = org
      ? html`<button class="${classeToutes}" data-disc="tout">Toutes <small>${donnees.competences.length || ""}</small></button>`
      : "";
    const bouton = discipline => {
      const nombre = org ? html` <small>${nombreCompetences(discipline.k) || ""}</small>` : "";
      return html`<button class="${this.disc === discipline.k ? "on" : ""}" data-disc="${discipline.k}"><i style="background:${discipline.couleur}"></i>${discipline.n}${nombre}</button>`;
    };
    return html`${toutes}${disciplines.map(bouton)}`;
  },
  /* gestes de la barre : mode, discipline, période, ajout d'une compétence */
  brancherBarreSaisie(barre) {
    barre.querySelectorAll("[data-mode]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.mode = bouton.dataset.mode;
          this.rendre();
        })
    );
    barre.querySelectorAll("[data-disc]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.disc = bouton.dataset.disc;
          this.rendre();
        })
    );
    this.lierPer(barre);
    $("#rsBanque", barre).onclick = () => this.banque();
    $("#rsLibre", barre).onclick = () => this.nouvelleLibre();
  },
  /* la grille élèves × compétences d'une discipline, avec sa légende ; les totaux sont remplis par majGrille */
  htmlGrille(competences, discipline, listeEleves, note) {
    const synthese = html`<th class="resultatsColonneSynthese">Réussite</th><th class="resultatsColonneSynthese">Niveau</th>`,
      plus = html`<th class="rsHPlus"><button class="rsPlus" id="rsPlusC" title="Ajouter une compétence">${html.brut(svg("ajouter"))}</button></th>`,
      titres = competences.map((competence, j) => this.titreDeColonneHtml(competence, j));
    const totaux = html`${competences.map(
      (competence, j) => html`<td class="resultatsTotalCompetence" data-total-competence="${j}"></td>`
    )}<td class="resultatsCelluleSeparation"></td><td class="resultatsColonneSynthese" id="resultatsTotalClasse"></td><td
      class="resultatsColonneSynthese"></td>${note ? html`<td class="resultatsColonneSynthese"></td>` : ""}`;
    return html`<div class="card rsGrilleC"><div class="rsGrille"><table class="resultatsGrille" style="--dc:${discipline.couleur}">
      <thead><tr><th class="resultatsEnteteEleve">Élève</th>${titres}${plus}${synthese}${note ? html`<th class="resultatsColonneSynthese">Note</th>` : ""}</tr></thead>
      <tbody>${listeEleves.map((eleve, i) => this.ligneDeLaGrilleHtml(eleve, i, competences, note))}</tbody>
      <tfoot><tr><th class="resultatsEnteteEleve">Classe</th>${totaux}</tr></tfoot></table></div>
      <div class="rsLeg">${this.cycle().map(
        code => html`<span>${this.chip(code)} ${this.lib(code)}</span>`
      )}<span class="small">Un clic : ${this.cycle()
        .map(code => this.sig(code))
        .join(
          " → "
        )} → vide · clavier : ${this.legendeTouches()}, Suppr · clic sur un titre de colonne : modifier la compétence.</span>
        <span class="small rsLegN">${this.aideNotation()}</span></div></div>`;
  },
  /** Le titre d'une colonne de la grille : la compétence, son lien au programme et son coefficient. */
  titreDeColonneHtml(competence, j) {
    const programme = competence.prog ? "\n— Programme : " + (PROG_PAR_ID[competence.prog]?.titre || "") : "",
      infobulle = competence.lib + programme + "\n(clic : modifier, remplir, déplacer)",
      lien = competence.prog ? html`<em>${html.brut(svg("lien", "iconeSvg iconeDansTexte"))}</em>` : "",
      coefficient =
        this.reg().coef && +competence.coef && +competence.coef !== 1
          ? html`<em class="resultatsCoefficient">×${String(+competence.coef).replace(".", ",")}</em>`
          : "";
    return html`<th class="resultatsEnteteCompetence" data-col="${j}" title="${infobulle}"><div><span>${competence.lib}</span></div>${lien}${coefficient}</th>`;
  },
  /** La ligne d'un élève dans la grille : une case par compétence, puis les cases de synthèse (remplies plus tard). */
  ligneDeLaGrilleHtml(eleve, i, competences, note) {
    const cases = competences.map((competence, j) => {
      const code = this.val(competence.id, eleve);
      return html`<td class="resultatsCellule${code ? " v-" + code : ""}" tabindex="0" data-r="${i}" data-c="${j}" data-v="${code}">${code ? this.sig(code) : ""}</td>`;
    });
    const synthese = html`<td class="resultatsCelluleSeparation"></td><td class="resultatsColonneSynthese"
      data-reussite-synthese="${i}"></td><td class="resultatsColonneSynthese" data-note-synthese="${i}"></td>${
        note ? html`<td class="resultatsColonneSynthese" data-synthese-niveau="${i}"></td>` : ""
      }`;
    return html`<tr data-row="${i}"><th class="resultatsEnteteEleve">${eleve}</th>${cases}${synthese}</tr>`;
  },
  /* les touches du clavier pour chaque code, dans la légende de la grille */
  legendeTouches() {
    const table = this.touches();
    return this.cycle()
      .map(
        code =>
          Object.keys(table)
            .filter(cle => table[cle] === code)
            .map(cle => cle.toUpperCase())
            .join(" ou ") +
          " " +
          this.sig(code)
      )
      .join(", ");
  },
  /* réussite par élève, par compétence et pour la classe : refaite après chaque case */
  majGrille(zone, listeEleves, competences) {
    listeEleves.forEach((eleve, i) => {
      const bilan = this.bilanDe(eleve, competences),
        caseReussite = $(`[data-reussite-synthese="${i}"]`, zone),
        n = $(`[data-note-synthese="${i}"]`, zone),
        caseNiveau = $(`[data-synthese-niveau="${i}"]`, zone);
      caseReussite.textContent = bilan ? this.pct(bilan.pct) : "";
      caseReussite.style.cssText = bilan ? this.teinte(bilan.pct) : "";
      n.innerHTML = bilan ? this.chip(bilan.pos) : "";
      if (caseNiveau) caseNiveau.textContent = this.noteTxt(bilan);
    });
    competences.forEach((competence, j) => {
      const taux = this.tauxComp(competence),
        x = $(`[data-total-competence="${j}"]`, zone);
      x.textContent = taux ? this.pct(taux.pct) : "";
      x.style.cssText = taux ? this.teinte(taux.pct) : "";
    });
    const tous = listeEleves.map(eleve => this.bilanDe(eleve, competences)).filter(Boolean),
      caseTotal = $("#resultatsTotalClasse", zone);
    caseTotal.textContent = tous.length
      ? this.pct(tous.reduce((cumul, bilan) => cumul + bilan.pct, 0) / tous.length)
      : "";
  },
  /* gestes de la grille : clic et clavier sur les cases, titre de colonne, « + » */
  brancherGrille(zone, listeEleves, competences) {
    const maj = () => this.majGrille(zone, listeEleves, competences);
    maj();
    /** Fixe un code dans une case de la grille, l'enregistre et met à jour les réussites. */
    const fixer = (cellule, code) => {
      const e = listeEleves[+cellule.dataset.r],
        competence = competences[+cellule.dataset.c];
      this.poser(competence.id, e, code);
      cellule.className = "resultatsCellule" + (code ? " v-" + code : "");
      cellule.dataset.v = code;
      cellule.textContent = code ? this.sig(code) : "";
      maj();
    };
    zone.querySelectorAll(".resultatsCellule").forEach(cellule => {
      cellule.onclick = () => {
        const code = cellule.dataset.v,
          cycle = this.cycle(),
          k = cycle.indexOf(code);
        fixer(cellule, k < 0 ? cycle[0] : cycle[k + 1] || "");
      };
      cellule.onkeydown = evenement => this.clavierGrille(evenement, cellule, zone, fixer);
    });
    zone
      .querySelectorAll("[data-col]")
      .forEach(entete => (entete.onclick = () => this.editerComp(competences[+entete.dataset.col])));
    $("#rsPlusC", zone).onclick = () => this.ajouter();
  },
  /* une touche sur une case de la grille : code, effacement, déplacement */
  clavierGrille(evenement, cellule, zone, fixer) {
    const ligne = +cellule.dataset.r,
      colonne = +cellule.dataset.c,
      /** Déplace le focus vers la case voisine, si elle existe. */
      aller = (ligneCible, colonneCible) => {
        const cible = $(`.resultatsCellule[data-r="${ligneCible}"][data-c="${colonneCible}"]`, zone);
        if (cible) {
          evenement.preventDefault();
          cible.focus();
        }
      };
    const k = evenement.key.toLowerCase();
    const table = this.touches();
    if (table[k]) {
      evenement.preventDefault();
      evenement.stopPropagation();
      fixer(cellule, table[k]);
      return aller(ligne + 1, colonne);
    }
    if (k === "delete" || k === "backspace") {
      evenement.preventDefault();
      evenement.stopPropagation();
      fixer(cellule, "");
      return;
    }
    if (k === " " || k === "enter") {
      evenement.preventDefault();
      evenement.stopPropagation();
      return cellule.click();
    }
    if (k === "arrowdown") return aller(ligne + 1, colonne);
    if (k === "arrowup") return aller(ligne - 1, colonne);
    if (k === "arrowright") return aller(ligne, colonne + 1);
    if (k === "arrowleft") return aller(ligne, colonne - 1);
  },
  /* « + » de la grille : depuis le programme ou libre */
  async ajouter() {
    const reponse = await Dialogue.ouvrir(
      html`<h3>Ajouter une compétence en ${this.discInfo(this.disc).n}</h3>
      <div class="rsAjout"><button class="btn actionPrincipale" data-a="banque"><b>Depuis le programme</b><small>les attendus officiels, de la petite section au CM2</small></button>
      <button class="btn" data-a="libre"><b>Compétence libre</b><small>avec vos mots ; vous pourrez la lier au programme ensuite</small></button></div>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button></div>`,
      (boite, fermer) => {
        boite.querySelectorAll("[data-a]").forEach(bouton => (bouton.onclick = () => fermer(bouton.dataset.a)));
        $("[data-annuler]", boite).onclick = () => fermer(null);
      }
    );
    if (reponse === "banque") return this.banque();
    if (reponse === "libre") return this.nouvelleLibre();
  },
  court: texte => texte.replace(/\s*\([^)]*\)\.?$/, "").replace(/\.$/, ""),
  /** Ouvre la fenêtre d'une nouvelle compétence libre. */
  nouvelleLibre() {
    return this.editerComp(
      {
        id: this.id(),
        disc: this.disc === "tout" ? "francais" : this.disc,
        dom: "",
        lib: "",
        prog: "",
        per: [...(this.per ? this.perApp() : this.pers()[this.perCourante() - 1].periodes)],
      },
      true
    );
  },
  /* une compétence : libellé, discipline, domaine, périodes, lien au programme, remplissage, ordre, suppression */
  async editerComp(competence, nouveau = false) {
    const donnees = this.donnees();
    for (;;) {
      const n = Object.keys(donnees.evals[competence.id] || {}).length;
      const reponse = await Dialogue.ouvrir(this.gabaritComp(competence, nouveau, n), (boite, fermer) =>
        this.brancherComp(boite, fermer, competence)
      );
      if (!reponse) return false;
      if (await this.appliquerComp(competence, nouveau, reponse, n)) return true;
    }
  },
  /* le contenu de la fenêtre d'une compétence */
  gabaritComp(competence, nouveau, n) {
    const programme = competence.prog && PROG_PAR_ID[competence.prog],
      doms = [
        ...new Set(
          this.donnees()
            .competences.filter(autreCompetence => autreCompetence.disc === competence.disc && autreCompetence.dom)
            .map(competence => competence.dom)
        ),
      ];
    const coefficient = this.reg().coef
      ? html`<label class="resultatsChamp rsCoefF"><span>Coefficient <small>poids dans la réussite (1 par défaut)</small></span><input
        id="resultatsCompetenceCoefficient" type="number" min="0.5" max="10" step="0.5" value="${+competence.coef || 1}"></label>`
      : "";
    const valider = html`<button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-a="ok">${nouveau ? "Ajouter" : "Enregistrer"}</button>`;
    return html`<h3>${nouveau ? "Nouvelle compétence" : "La compétence"}</h3>
        ${this.champLibelleHtml(competence)}
        <div class="resultatsChampsDeuxColonnes">${this.champDisciplineHtml(competence)}
          ${this.champDomaineHtml(competence, doms)}</div>
        <div class="resultatsChamp"><span>Périodes où elle est travaillée <small>aucune : toute l'année</small></span><div class="rsPerC">${this.boutonsPer(competence)}</div></div>
        ${coefficient}
        ${this.champProgrammeHtml(programme)}
        ${nouveau ? "" : this.champEvaluationsHtml(n)}
        <div class="boutonsDialogue">${nouveau ? "" : this.boutonsCompetenceExistanteHtml()}<span style="flex:1"></span>${valider}</div>`;
  },
  /** Le champ du libellé de la compétence. */
  champLibelleHtml(competence) {
    return html`<label class="resultatsChamp"><span>Libellé <small>affiché dans la grille, le bilan et le classeur</small></span><input
      id="resultatsCompetenceLibelle" value="${competence.lib}" placeholder="Ex. : Je lis les sons ou, on, an" maxlength="300"></label>`;
  },
  /** La liste des disciplines, celle de la compétence choisie. */
  champDisciplineHtml(competence) {
    const options = RES_DISC.map(
      discipline =>
        html`<option value="${discipline.k}"${discipline.k === competence.disc ? html` selected` : ""}>${discipline.n}</option>`
    );
    return html`<label class="resultatsChamp"><span>Discipline</span><select id="resultatsCompetenceDiscipline">${options}</select></label>`;
  },
  /** Le domaine de la compétence, avec les domaines déjà employés dans la discipline en propositions. */
  champDomaineHtml(competence, doms) {
    const propositions = doms.map(dom => html`<option value="${dom}">`);
    return html`<label class="resultatsChamp"><span>Domaine <small>facultatif</small></span><input id="resultatsCompetenceDomaine"
      value="${competence.dom || ""}" list="ecDoms" placeholder="Ex. : Lecture"><datalist id="ecDoms">${propositions}</datalist></label>`;
  },
  /** Le lien au programme : l'attendu lié (ou « pas de lien »), puis les boutons pour lier, changer ou retirer. */
  champProgrammeHtml(programme) {
    const lien = programme
      ? html`<p class="rsProg">${this.badgeNiv(programme.n)}${programme.dom} : ${programme.titre}</p>`
      : html`<p class="small">Pas de lien : la compétence reste libre.</p>`;
    const lier = programme ? "Changer le lien" : html`${html.brut(svg("lien"))} Lier au programme`;
    const boutons = html`<button class="btn" data-a="lier">${lier}</button>${
      programme ? html`<button class="btn" data-a="delier">Retirer le lien</button>` : ""
    }`;
    return html`<div class="resultatsChamp"><span>Lien au programme</span>${lien}
          <div class="rsRemp">${boutons}</div></div>`;
  },
  /** Les évaluations déjà saisies d'une compétence, et les boutons qui remplissent les cases vides ou vident la colonne. */
  champEvaluationsHtml(n) {
    const pluriel = n > 1 ? "s" : "",
      combien = n ? `${n} élève${pluriel} évalué${pluriel}` : "aucune pour l'instant";
    const remplir = this.cycle().map(
      code =>
        html`<button class="btn" data-f="${code}" title="Remplir les cases vides : ${this.lib(code)}">${this.chip(code)} aux autres</button>`
    );
    const vider = n ? html`<button class="btn" data-a="vider">Effacer la colonne</button>` : "";
    return html`<div class="resultatsChamp"><span>Évaluations <small>${combien} · remplir les cases encore vides :</small></span><div class="rsRemp">${remplir}${vider}</div></div>`;
  },
  /** Supprimer la compétence, la déplacer à gauche ou à droite (seulement pour une compétence déjà créée). */
  boutonsCompetenceExistanteHtml() {
    return html`<button class="btn danger" data-a="sup">${html.brut(svg("corbeille", "iconeSvg iconeDansTexte"))}Supprimer</button><button
      class="btn" data-a="g" title="Déplacer vers la gauche">${html.brut(svg("precedent"))}</button><button
      class="btn" data-a="dr" title="Déplacer vers la droite">${html.brut(svg("suivant"))}</button>`;
  },
  /* gestes de la fenêtre d'une compétence : périodes, boutons d'action, validation au clavier */
  brancherComp(boite, fermer, competence) {
    boite.classList.add("resultatsFenetreCompetence");
    const per = new Set(competence.per || []);
    boite
      .querySelectorAll("[data-p]")
      .forEach(
        bouton => (bouton.onclick = () => bouton.classList.toggle("on", this.basculerPer(per, +bouton.dataset.p)))
      );
    /** Lit les champs de la fenêtre d'une compétence (libellé, discipline, domaine, périodes, coefficient). */
    const lireChamps = () => ({
      lib: $("#resultatsCompetenceLibelle", boite).value.trim(),
      disc: $("#resultatsCompetenceDiscipline", boite).value,
      dom: $("#resultatsCompetenceDomaine", boite).value.trim(),
      per: [...per].sort(),
      ...($("#resultatsCompetenceCoefficient", boite)
        ? { coef: Math.min(10, Math.max(0.5, +$("#resultatsCompetenceCoefficient", boite).value || 1)) }
        : {}),
    });
    boite
      .querySelectorAll("[data-a]")
      .forEach(bouton => (bouton.onclick = () => fermer({ action: bouton.dataset.a, champs: lireChamps() })));
    boite
      .querySelectorAll("[data-f]")
      .forEach(
        bouton => (bouton.onclick = () => fermer({ action: "remplir", code: bouton.dataset.f, champs: lireChamps() }))
      );
    $("[data-annuler]", boite).onclick = () => fermer(null);
    boite.addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter" && evenement.target.matches("input")) {
        evenement.preventDefault();
        fermer({ action: "ok", champs: lireChamps() });
      }
    });
    setTimeout(() => {
      const i = $("#resultatsCompetenceLibelle", boite);
      i.focus();
      i.select();
    }, 30);
  },
  /* ce que fait le bouton choisi dans la fenêtre d'une compétence ; vrai quand la fenêtre n'a plus lieu de revenir */
  async appliquerComp(competence, nouveau, reponse, n) {
    const donnees = this.donnees();
    // supprimer : rien d'autre à enregistrer
    if (reponse.action === "sup") return this.supprimerComp(competence, n);
    // recopier les champs de la fenêtre dans la compétence (un libellé vidé garde l'ancien)
    this.recopierLesChamps(competence, reponse.champs);
    // lier ou délier le programme : la fenêtre revient (« faux ») ; rien à enregistrer pour une compétence nouvelle
    if (reponse.action === "lier" || reponse.action === "delier") {
      await this.changerLeLien(competence, reponse.action);
      if (!nouveau) {
        this.ecrire(true);
        this.rendre();
      }
      return false;
    }
    // déplacer d'un cran vers la gauche ou la droite, parmi les compétences de la même discipline
    if (reponse.action === "g" || reponse.action === "dr") {
      this.echangerComp(competence, reponse.action === "g" ? -1 : 1);
      this.ecrire(true);
      this.rendre();
      return false;
    }
    // remplir ou vider les évaluations de toute la compétence ; vider demande une confirmation
    if (
      (reponse.action === "remplir" || reponse.action === "vider") &&
      !(await this.remplirOuVider(competence, reponse))
    )
      return false;
    // une compétence nouvelle n'entre dans la liste qu'avec un libellé
    if (nouveau && !this.ajouterLaNouvelle(competence, donnees)) return false;
    this.ecrire(true);
    this.rendre();
    return true;
  },
  /** Recopie dans la compétence les champs de sa fenêtre (un libellé vidé garde l'ancien, un coefficient vide aussi). */
  recopierLesChamps(competence, champs) {
    Object.assign(competence, {
      lib: champs.lib || competence.lib,
      disc: champs.disc,
      dom: champs.dom,
      per: champs.per,
    });
    if (champs.coef) competence.coef = champs.coef;
  },
  /** Ajoute une compétence nouvelle à la liste, si elle a un libellé (sinon le demande) ; dit si elle est ajoutée. */
  ajouterLaNouvelle(competence, donnees) {
    if (!competence.lib) {
      toast("Écrivez d'abord le libellé de la compétence.", "warn");
      return false;
    }
    donnees.competences.push(competence);
    if (this.mode !== "org") this.disc = competence.disc;
    return true;
  },
  /** Remplit les cases vides de la compétence, ou les vide toutes après confirmation ; faux si l'on y renonce. */
  async remplirOuVider(competence, reponse) {
    if (
      reponse.action === "vider" &&
      !(await Dialogue.confirmer(`Effacer toutes les évaluations de « ${esc(competence.lib)} » ?`, {
        ok: "Effacer",
        danger: true,
      }))
    )
      return false;
    this.remplirComp(competence, reponse);
    return true;
  },
  /** Lie la compétence à un attendu du programme choisi dans la banque (son libellé en vient s'il est vide), ou retire
   *  le lien. */
  async changerLeLien(competence, action) {
    if (action === "delier") return this.retirerLien(competence);
    const attendusChoisis = await this.choisirProg({ un: true, disc: competence.disc });
    if (!attendusChoisis?.length) return;
    const attendu = PROG_PAR_ID[attendusChoisis[0]];
    this.lierProg(competence, attendu);
    if (!competence.lib) competence.lib = this.court(attendu.titre);
  },
  /* supprime une compétence et ses évaluations, après confirmation s'il y en a ; faux quand on y renonce */
  async supprimerComp(competence, n) {
    if (
      n &&
      !(await Dialogue.confirmer(`Supprimer « ${esc(competence.lib)} » et ses ${n} évaluations ?`, {
        ok: "Supprimer",
        danger: true,
      }))
    )
      return false;
    const donnees = this.donnees();
    donnees.competences = donnees.competences.filter(autreCompetence => autreCompetence !== competence);
    delete donnees.evals[competence.id];
    this.ecrire(true);
    this.rendre();
    return true;
  },
  /* échange une compétence avec sa voisine de la même discipline (sens -1 ou 1) ; faux si elle est déjà au bout */
  echangerComp(competence, sens) {
    const liste = this.donnees().competences,
      i = liste.indexOf(competence),
      memes = liste.filter(autreCompetence => autreCompetence.disc === competence.disc),
      k = memes.indexOf(competence) + sens;
    if (k < 0 || k >= memes.length) return false;
    const j = liste.indexOf(memes[k]);
    [liste[i], liste[j]] = [liste[j], liste[i]];
    return true;
  },
  /* rattache une compétence à un attendu du programme (la discipline, le niveau et le domaine suivent) */
  lierProg(competence, attendu) {
    competence.prog = attendu.id;
    competence.disc = attendu.discipline;
    competence.niv = attendu.n;
    if (!competence.dom) competence.dom = attendu.dom;
  },
  /* détache une compétence du programme : elle reste libre */
  retirerLien(competence) {
    competence.prog = "";
    delete competence.niv;
  },
  /* remplit les cases encore vides d'une colonne (un code), ou l'efface tout entière */
  remplirComp(competence, reponse) {
    const donnees = this.donnees();
    donnees.evals[competence.id] ||= {};
    eleves().forEach(eleve => {
      if (reponse.action === "vider") delete donnees.evals[competence.id][eleve];
      else if (!this.val(competence.id, eleve))
        donnees.evals[competence.id][eleve] = { code: reponse.code, date: texteDeLaDate(maintenant()) };
    });
  },
  /* ---------- SAISIE · ORGANISER : la liste des compétences ---------- */
  rendreOrg(zone) {
    const donnees = this.donnees(),
      competences = this.comps(this.disc === "tout" ? null : this.disc),
      coef = this.reg().coef;
    zone.innerHTML = this.htmlOrg(donnees, competences, coef);
    this.brancherOrg(zone, donnees);
  },
  /* la liste des compétences, discipline par discipline */
  htmlOrg(donnees, competences, coef) {
    if (!competences.length) return html`<div class="card resultatsCompetencesCarte">${this.listeVideHtml()}</div>`;
    const titres = html`<th></th><th>Libellé (affiché dans la grille et le bilan)</th><th>Discipline · domaine</th><th>Périodes</th>${
      coef ? html`<th>Coef.</th>` : ""
    }<th>Lien au programme</th><th>Évaluées</th><th></th>`;
    return html`<div class="card resultatsCompetencesCarte"><table class="resultatsCompetencesTableau"><thead><tr>${titres}</tr></thead><tbody>
      ${competences.map(competence => this.ligneOrg(competence, donnees, coef))}</tbody></table></div>`;
  },
  /** La liste des compétences quand elle est vide pour la discipline et la période choisies. */
  listeVideHtml() {
    const precision =
      (this.disc === "tout" ? "" : " dans cette discipline") + (this.per ? " pour la " + this.perNomLong() : "");
    const aide =
      "« + Depuis le programme » propose les attendus officiels, de la petite section au CM2 ; vous choisissez ensuite le libellé.";
    return html`<div class="rsVide"><p>Aucune compétence${precision}. ${aide}</p></div>`;
  },
  /* une ligne de la liste : déplacer, libellé, discipline et domaine, périodes, coefficient, lien, évaluations, suppression */
  ligneOrg(competence, donnees, coef) {
    const programme = competence.prog && PROG_PAR_ID[competence.prog],
      discipline = this.discInfo(competence.disc),
      n = Object.keys(donnees.evals[competence.id] || {}).length;
    const deplacer = html`<button class="btn mini" data-m="-1" title="Monter (plus à gauche dans la grille)">${html.brut(svg("haut"))}</button><button
      class="btn mini" data-m="1" title="Descendre (plus à droite dans la grille)">${html.brut(svg("bas"))}</button>`;
    const disciplines = RES_DISC.map(
      autre => html`<option value="${autre.k}"${autre.k === competence.disc ? html` selected` : ""}>${autre.n}</option>`
    );
    const domaine = html`<input class="rsDom" data-k="d-${competence.id}" value="${competence.dom || ""}" placeholder="Domaine (facultatif)" style="border-left:4px solid ${discipline.couleur}">`;
    const coefficient = coef
      ? html`<td><input class="rsCoef" type="number" min="0.5" max="10" step="0.5" value="${+competence.coef || 1}" title="Coefficient"></td>`
      : "";
    const evaluees = n
      ? html`<button class="btn mini" data-ev title="Voir la colonne dans la grille">${n} ${html.brut(svg("coche", "iconeSvg iconeDansTexte"))}</button>`
      : html`<span class="small">—</span>`;
    return html`<tr data-id="${competence.id}"><td class="resultatsDeplacer">${deplacer}</td>
        <td><input class="rsLib" data-k="l-${competence.id}" value="${competence.lib}"></td>
        <td><select data-discipline-saisie>${disciplines}</select>${domaine}</td>
        <td class="rsPerC">${this.boutonsPer(competence)}</td>${coefficient}
        <td class="rsLien">${this.lienDeLaLigneHtml(programme)}</td>
        <td class="rsNbE">${evaluees}</td>
        <td><button class="btn mini" data-x title="Supprimer${n ? ` (et ses ${n} évaluations)` : ""}">${html.brut(svg("corbeille"))}</button></td></tr>`;
  },
  /** Le lien au programme dans une ligne de la liste : l'attendu lié, puis « Lier » ou « Changer » et « Retirer ». */
  lienDeLaLigneHtml(programme) {
    const attendu = programme
      ? html`<span title="${programme.n + " · " + programme.dom + " : " + programme.titre}">${this.badgeNiv(programme.n)}${html.brut(svg("lien", "iconeSvg iconeDansTexte"))}${programme.titre}</span>`
      : html`<span class="small">—</span>`;
    const retirer = programme
      ? html`<button class="btn mini" data-delier title="Retirer le lien">${html.brut(svg("fermer"))}</button>`
      : "";
    return html`${attendu}<button class="btn mini" data-lier>${programme ? "Changer" : "Lier"}</button>${retirer}`;
  },
  /* gestes de la liste : saisie au clavier sans raccourcis de l'appli, puis une ligne après l'autre */
  brancherOrg(zone, donnees) {
    zone.onkeydown = evenement => {
      if (evenement.target.matches("input,select,textarea")) evenement.stopPropagation();
    };
    const trouve = id => donnees.competences.find(competence => competence.id === id);
    zone
      .querySelectorAll("tr[data-id]")
      .forEach(ligne => this.brancherLigneOrg(ligne, trouve(ligne.dataset.id), donnees));
  },
  /* gestes d'une ligne de la liste (c : sa compétence, d : les résultats) */
  brancherLigneOrg(ligne, competence, donnees) {
    // libellé, domaine : enregistrés dès que le champ change (un libellé vidé garde l'ancien)
    $(".rsLib", ligne).onchange = evenement => {
      competence.lib = evenement.target.value.trim() || competence.lib;
      this.ecrire(true);
    };
    $(".rsDom", ligne).onchange = evenement => {
      competence.dom = evenement.target.value.trim();
      this.ecrire(true);
    };
    // changer de discipline : la compétence passe dans un autre groupe de la liste, donc on redessine
    $("[data-discipline-saisie]", ligne).onchange = evenement => {
      competence.disc = evenement.target.value;
      this.ecrire(true);
      this.rendre();
    };
    // périodes : un bouton par période, allumé ou éteint
    ligne.querySelectorAll("[data-p]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const per = new Set(competence.per || []);
          bouton.classList.toggle("on", this.basculerPer(per, +bouton.dataset.p));
          competence.per = [...per].sort();
          this.ecrire(true);
        })
    );
    // coefficient (colonne absente selon les réglages) : entre 0,5 et 10, remis à 1 s'il est illisible
    $(".rsCoef", ligne)?.addEventListener("change", evenement => {
      competence.coef = Math.min(10, Math.max(0.5, +evenement.target.value || 1));
      evenement.target.value = competence.coef;
      this.ecrire(true);
    });
    ligne.querySelectorAll("[data-m]").forEach(
      bouton =>
        (bouton.onclick = () => {
          if (!this.echangerComp(competence, +bouton.dataset.m)) return;
          this.ecrire(true);
          this.rendre();
        })
    );
    // lien au programme : choisir un attendu, ou retirer le lien
    $("[data-lier]", ligne).onclick = async () => {
      const attendusChoisis = await this.choisirProg({ un: true, disc: competence.disc });
      if (!attendusChoisis?.length) return;
      this.lierProg(competence, PROG_PAR_ID[attendusChoisis[0]]);
      this.ecrire(true);
      this.rendre();
    };
    $("[data-delier]", ligne)?.addEventListener("click", () => {
      this.retirerLien(competence);
      this.ecrire(true);
      this.rendre();
    });
    $("[data-ev]", ligne)?.addEventListener("click", () => {
      this.mode = "eval";
      this.disc = competence.disc;
      this.rendre();
    });
    // supprimer : la confirmation n'est demandée que s'il y a des évaluations
    $("[data-x]", ligne).onclick = () =>
      this.supprimerComp(competence, Object.keys(donnees.evals[competence.id] || {}).length);
  },
  /** Ajoute des compétences choisies dans la banque des attendus du programme. */
  async banque() {
    const attendusChoisis = await this.choisirProg({ disc: this.disc === "tout" ? "francais" : this.disc });
    if (!attendusChoisis?.length) return;
    const donnees = this.donnees(),
      k = this.per || this.perCourante(),
      per = this.pers()[k - 1].periodes;
    attendusChoisis.forEach(id => {
      const attendu = PROG_PAR_ID[id];
      donnees.competences.push({
        id: this.id(),
        disc: attendu.discipline,
        dom: attendu.dom,
        niv: attendu.n,
        lib: this.court(attendu.titre),
        prog: attendu.id,
        per: [...per],
      });
    });
    if (this.mode !== "org") this.disc = PROG_PAR_ID[attendusChoisis[0]].discipline;
    this.ecrire(true);
    const ajoutees = attendusChoisis.length > 1 ? "s ajoutées" : " ajoutée";
    toast(
      `${attendusChoisis.length} compétence${ajoutees} (${this.pers()[k - 1].n}). Un clic sur un titre de colonne pour` +
        ` raccourcir le libellé ; « Organiser » pour tout revoir.`
    );
    this.rendre();
  },
  /* choisir des attendus dans la banque : plusieurs (ajout) ou un seul (lien) ; un ou plusieurs niveaux */
  choisirProg({ un: unSeul = false, disc = "francais" } = {}) {
    const deja = new Set(
      this.donnees()
        .competences.map(competence => competence.prog)
        .filter(Boolean)
    );
    const etat = { nivs: [...this.niveaux()], discipline: disc, recherche: "", choisis: new Set() };
    return Dialogue.ouvrir(this.gabaritProg(unSeul), (boite, fermer) =>
      this.brancherProg(boite, fermer, unSeul, etat, deja)
    );
  },
  /* le contenu de la fenêtre du choix dans la banque (un = un seul attendu, pour le lien) */
  gabaritProg(unSeul) {
    const phraseDeConsigne = unSeul
      ? "Choisissez l'attendu auquel se rattache votre compétence."
      : "Choisissez le ou les niveaux, puis cochez ce que vous allez évaluer ; vous pourrez ensuite changer chaque libellé.";
    const recherche = html`<div class="ppSeg" id="resultatsBanqueDisciplines"></div><input type="search" id="resultatsBanqueChampRecherche"
      placeholder="Chercher (ex. CGP, dizaine, fractions, saisons…)">`;
    const boutons = html`<span class="small" id="resultatsBanqueNombreChoisis"></span><span style="flex:1"></span><button class="btn"
      data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${unSeul ? "Lier" : "Ajouter"}</button>`;
    return html`<h3>${unSeul ? "Lier au programme" : "Ajouter depuis le programme"}</h3><p class="small">Attendus des programmes officiels, de la petite section au CM2. ${phraseDeConsigne}</p>
      <div class="rsBqN"><span class="small">Niveaux</span><div class="ppSeg" id="resultatsBanqueNiveaux"></div><span class="small" id="resultatsBanqueNiveauxAide"></span></div>
      <div class="resultatsBanqueRecherche">${recherche}</div><div class="rsBqL" id="resultatsBanqueListe"></div>
      <div class="boutonsDialogue">${boutons}</div>`;
  },
  /* gestes de la fenêtre : liste, recherche, validation (etat : niveaux, discipline, recherche et choix en cours) */
  brancherProg(boite, fermer, unSeul, etat, deja) {
    boite.classList.add("rsDlg");
    this.listeProg(boite, unSeul, etat, deja);
    $("#resultatsBanqueChampRecherche", boite).oninput = evenement => {
      etat.recherche = evenement.target.value;
      this.listeProg(boite, unSeul, etat, deja);
    };
    $("#resultatsBanqueChampRecherche", boite).onkeydown = evenement => evenement.stopPropagation();
    $("[data-annuler]", boite).onclick = () => fermer(null);
    $("[data-ok]", boite).onclick = () => fermer([...etat.choisis]);
  },
  /* redessine les niveaux, les disciplines et la liste des attendus après chaque geste */
  listeProg(boite, unSeul, etat, deja) {
    const relancer = () => this.listeProg(boite, unSeul, etat, deja);
    this.niveauxProg(boite, etat, relancer);
    const base = PROG_TOUT.filter(attendu => etat.nivs.includes(attendu.n));
    this.disciplinesProg(boite, etat, base, relancer);
    this.attendusProg(boite, unSeul, etat, base, deja);
  },
  /* les niveaux à cocher (plusieurs : classe à double niveau) ; le choix est gardé dans les résultats */
  niveauxProg(boite, etat, liste) {
    $("#resultatsBanqueNiveaux", boite).innerHTML = html`${RES_NIV.map(
      niveau =>
        html`<button class="${etat.nivs.includes(niveau) ? "on" : ""}" data-niveau-filtre="${niveau}" title="${RES_NIV_NOM[niveau]}">${niveau}</button>`
    )}`;
    $("#resultatsBanqueNiveauxAide", boite).textContent =
      etat.nivs.length > 1 ? "plusieurs niveaux : classe à double niveau, élèves en avance ou en difficulté" : "";
    boite.querySelectorAll("[data-niveau-filtre]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const n = bouton.dataset.niveauFiltre;
          // un niveau coché se décoche, sauf le dernier ; un niveau ajouté garde l'ordre des niveaux
          if (!etat.nivs.includes(n)) etat.nivs = RES_NIV.filter(niveau => niveau === n || etat.nivs.includes(niveau));
          else if (etat.nivs.length > 1) etat.nivs = etat.nivs.filter(niveau => niveau !== n);
          const donnees = this.donnees();
          donnees.niveaux = etat.nivs;
          this.ecrire();
          liste();
        })
    );
  },
  /* les disciplines qui ont des attendus aux niveaux choisis */
  disciplinesProg(boite, etat, base, liste) {
    const discs = RES_DISC.filter(discipline => base.some(attendu => attendu.discipline === discipline.k));
    if (!discs.some(discipline => discipline.k === etat.discipline)) etat.discipline = discs[0]?.k || "francais";
    $("#resultatsBanqueDisciplines", boite).innerHTML = html`${discs.map(
      discipline =>
        html`<button class="${etat.discipline === discipline.k ? "on" : ""}" data-b="${discipline.k}"><i style="background:${discipline.couleur}"></i>${discipline.n}</button>`
    )}`;
    boite.querySelectorAll("[data-b]").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.discipline = bouton.dataset.b;
          liste();
        })
    );
  },
  /* la liste des attendus (recherche dans toutes les disciplines) et le compte des choix */
  attendusProg(boite, unSeul, etat, base, deja) {
    const recherche = rsNorm(etat.recherche.trim()),
      plus = etat.nivs.length > 1;
    const attendus = base.filter(
      attendu =>
        (recherche ? true : attendu.discipline === etat.discipline) &&
        (!recherche || rsNorm(attendu.titre + " " + attendu.dom + " " + attendu.n).includes(recherche))
    );
    const tete = attendu =>
        (plus ? attendu.n + " · " : "") + (recherche ? this.discInfo(attendu.discipline).n + " · " : "") + attendu.dom,
      doms = [...new Set(attendus.map(tete))];
    // une case à cocher par attendu, signalée s'il est déjà parmi les compétences
    const caseAttendu = attendu => {
      const dejaPris = deja.has(attendu.id),
        coche = html`<input type="${unSeul ? "radio" : "checkbox"}" name="bq" value="${attendu.id}"${etat.choisis.has(attendu.id) ? html` checked` : ""}>`;
      return html`<label class="rsBqI${dejaPris ? " deja" : ""}">${coche}<span>${attendu.titre}${dejaPris ? html` <em>déjà dans vos compétences</em>` : ""}</span></label>`;
    };
    const groupe = titre =>
      html`<h4>${titre}</h4>${attendus.filter(attendu => tete(attendu) === titre).map(caseAttendu)}`;
    $("#resultatsBanqueListe", boite).innerHTML = doms.length
      ? html`${doms.map(groupe)}`
      : html`<p class="small">Rien ne correspond.</p>`;
    boite.querySelectorAll("[name=bq]").forEach(
      i =>
        (i.onchange = () => {
          if (unSeul) etat.choisis.clear();
          if (i.checked) etat.choisis.add(i.value);
          else etat.choisis.delete(i.value);
          const nombre = etat.choisis.size,
            pluriel = nombre > 1 ? "s" : "";
          $("#resultatsBanqueNombreChoisis", boite).textContent = nombre ? `${nombre} choisi${pluriel}` : "";
        })
    );
    if (!recherche) $("#resultatsBanqueListe", boite).scrollTop = 0;
  },
});
