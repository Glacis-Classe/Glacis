/* Résultats, saisie : la banque des attendus des programmes (de la petite section au CM2) : choisir des niveaux,
   une discipline, chercher, cocher des attendus, puis les ajouter comme compétences.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (dialogues, messages, page)
     et les banques programme-cp.js et programmes-niveaux.js.
   Données : ajoute des compétences à resultats/resultats.json ; le choix des niveaux s'y range (section « niveaux »).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; « + Depuis le programme » appelle banque ;
     choisirProg sert aussi à lier une compétence à un attendu (resultats-competence.js).
   Pourquoi ainsi : sortie de resultats-saisie.js (plus de 400 lignes de code). */
import { Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { anneeDeRentree, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { PROG_TOUT, rentreeDesAttendus, RES_NIV, RES_NIV_NOM } from "./programmes-niveaux.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./programme-cp.js").Attendu} Attendu */
/** @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<string[]>} FermetureDeLaBanque */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    banque: () => Promise<void>,
 *    choisirProg: (options?: {un?: boolean, disc?: string}) => Promise<string[] | null>,
 *    gabaritProg: (unSeul: boolean) => string,
 *    brancherProg: (boite: ElementDePage, fermer: (choix: string[] | null) => void, unSeul: boolean, etat: EtatDeLaBanque, deja: Set<string>) => void,
 *    listeProg: (boite: ElementDePage, unSeul: boolean, etat: EtatDeLaBanque, deja: Set<string>) => void,
 *    niveauxProg: (boite: ElementDePage, etat: EtatDeLaBanque, liste: () => void) => void,
 *    disciplinesProg: (boite: ElementDePage, etat: EtatDeLaBanque, base: Attendu[], liste: () => void) => void,
 *    attendusProg: (boite: ElementDePage, unSeul: boolean, etat: EtatDeLaBanque, base: Attendu[], deja: Set<string>) => void}} MembresDeLaBanque */

/* texte sans accents ni casse : pour chercher dans la banque des attendus */
/** @param {string} texte */
const rsNorm = texte => texte.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** Le choix en cours dans la banque des attendus : niveaux, discipline, recherche et attendus cochés.
 *  @typedef {{niveaux: string[], discipline: string, recherche: string, choisis: Set<string>}} EtatDeLaBanque */

/** @type {MembresDeLaBanque & ThisType<ResultatsComplet>} */
const membresDeLaBanque = {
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
    this.ecrire();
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
      /** @type {string[]} */ (
        this.donnees()
          .competences.map(competence => competence.prog)
          .filter(Boolean)
      )
    );
    /** @type {EtatDeLaBanque} */
    const etat = { niveaux: [...this.niveaux()], discipline: disc, recherche: "", choisis: new Set() };
    return DialogueProtege.ouvrir(
      this.gabaritProg(unSeul),
      (/** @type {ElementDePage} */ boite, /** @type {FermetureDeLaBanque} */ fermer) =>
        this.brancherProg(boite, fermer, unSeul, etat, deja)
    );
  },
  /* le contenu de la fenêtre du choix dans la banque (un = un seul attendu, pour le lien) */
  gabaritProg(unSeul) {
    const phraseDeConsigne = unSeul
      ? "Choisissez l'attendu auquel se rattache votre compétence."
      : "Choisissez le ou les niveaux, puis cochez ce que vous allez évaluer ; vous pourrez ensuite changer chaque libellé.";
    const recherche = html`<div class="segmentsDeBoutons" id="resultatsBanqueDisciplines"></div><input type="search" id="resultatsBanqueChampRecherche"
      placeholder="Chercher (ex. CGP, dizaine, fractions, saisons…)">`;
    const boutons = html`<span class="small" id="resultatsBanqueNombreChoisis"></span><span style="flex:1"></span><button class="btn"
      data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${unSeul ? "Lier" : "Ajouter"}</button>`;
    return html`<h3>${unSeul ? "Lier au programme" : "Ajouter depuis le programme"}</h3><p class="small">Attendus des programmes officiels, de la petite section au CM2. ${phraseDeConsigne}</p>
      <div class="resultatsBanqueFiltreNiveaux"><span class="small">Niveaux</span><div class="segmentsDeBoutons" \
        id="resultatsBanqueNiveaux"></div><span class="small" id="resultatsBanqueNiveauxAide"></span></div>
      <div class="resultatsBanqueRecherche">${recherche}</div><div class="resultatsBanqueLignes" id="resultatsBanqueListe"></div>
      <div class="boutonsDialogue">${boutons}</div>`;
  },
  /* gestes de la fenêtre : liste, recherche, validation (etat : niveaux, discipline, recherche et choix en cours) */
  brancherProg(boite, fermer, unSeul, etat, deja) {
    boite.classList.add("resultatsDialogue");
    this.listeProg(boite, unSeul, etat, deja);
    elementExige("#resultatsBanqueChampRecherche", boite).oninput = evenement => {
      etat.recherche = /** @type {HTMLInputElement} */ (evenement.target).value;
      this.listeProg(boite, unSeul, etat, deja);
    };
    elementExige("#resultatsBanqueChampRecherche", boite).onkeydown = evenement => evenement.stopPropagation();
    elementExige("[data-annuler]", boite).onclick = () => fermer(null);
    elementExige("[data-ok]", boite).onclick = () => fermer([...etat.choisis]);
  },
  /* redessine les niveaux, les disciplines et la liste des attendus après chaque geste */
  listeProg(boite, unSeul, etat, deja) {
    const relancer = () => this.listeProg(boite, unSeul, etat, deja);
    this.niveauxProg(boite, etat, relancer);
    const base = PROG_TOUT.filter(attendu => etat.niveaux.includes(/** @type {string} */ (attendu.n)));
    this.disciplinesProg(boite, etat, base, relancer);
    this.attendusProg(boite, unSeul, etat, base, deja);
  },
  /* les niveaux à cocher (plusieurs : classe à double niveau) ; le choix est gardé dans les résultats */
  niveauxProg(boite, etat, liste) {
    elementExige("#resultatsBanqueNiveaux", boite).innerHTML = html`${RES_NIV.map(
      niveau =>
        html`<button class="${etat.niveaux.includes(niveau) ? "on" : ""}" data-niveau-filtre="${niveau}" title="${RES_NIV_NOM[niveau]}">${niveau}</button>`
    )}`;
    elementExige("#resultatsBanqueNiveauxAide", boite).textContent =
      etat.niveaux.length > 1 ? "plusieurs niveaux : classe à double niveau, élèves en avance ou en difficulté" : "";
    boite.querySelectorAll("[data-niveau-filtre]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const n = /** @type {string} */ (bouton.dataset.niveauFiltre);
          // un niveau coché se décoche, sauf le dernier ; un niveau ajouté garde l'ordre des niveaux
          if (!etat.niveaux.includes(n))
            etat.niveaux = RES_NIV.filter(niveau => niveau === n || etat.niveaux.includes(niveau));
          else if (etat.niveaux.length > 1) etat.niveaux = etat.niveaux.filter(niveau => niveau !== n);
          const donnees = this.donnees();
          donnees.niveaux = etat.niveaux;
          this.ecrire();
          liste();
        })
    );
  },
  /* les disciplines qui ont des attendus aux niveaux choisis */
  disciplinesProg(boite, etat, base, liste) {
    const discs = RES_DISC.filter(discipline => base.some(attendu => attendu.discipline === discipline.k));
    if (!discs.some(discipline => discipline.k === etat.discipline)) etat.discipline = discs[0]?.k || "francais";
    elementExige("#resultatsBanqueDisciplines", boite).innerHTML = html`${discs.map(
      discipline =>
        html`<button class="${etat.discipline === discipline.k ? "on" : ""}" data-discipline="${discipline.k}"><i style="background:${discipline.couleur}"></i>${discipline.n}</button>`
    )}`;
    boite.querySelectorAll("[data-discipline]").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.discipline = /** @type {string} */ (bouton.dataset.discipline);
          liste();
        })
    );
  },
  /* la liste des attendus (recherche dans toutes les disciplines) et le compte des choix */
  attendusProg(boite, unSeul, etat, base, deja) {
    const recherche = rsNorm(etat.recherche.trim()),
      plus = etat.niveaux.length > 1;
    const attendus = base.filter(
      attendu =>
        (recherche ? true : attendu.discipline === etat.discipline) &&
        (!recherche || rsNorm(attendu.titre + " " + attendu.dom + " " + attendu.n).includes(recherche))
    );
    const tete = (/** @type {Attendu} */ attendu) =>
        (plus ? attendu.n + " · " : "") + (recherche ? this.discInfo(attendu.discipline).n + " · " : "") + attendu.dom,
      doms = [...new Set(attendus.map(tete))];
    // une case à cocher par attendu, signalée s'il est déjà parmi les compétences
    const caseAttendu = (/** @type {Attendu} */ attendu) => {
      const dejaPris = deja.has(attendu.id),
        coche = html`<input type="${unSeul ? "radio" : "checkbox"}" name="bq" value="${attendu.id}"${etat.choisis.has(attendu.id) ? html` checked` : ""}>`;
      return html`<label class="resultatsBanqueAttendu${dejaPris ? " deja" : ""}">${coche}<span>${attendu.titre}${dejaPris ? html` <em>déjà dans vos compétences</em>` : ""}</span></label>`;
    };
    const debut = dateDuTexte(Calendrier.data().debut || texteDeLaDate(maintenant())),
      rentree = rentreeDesAttendus(attendus, anneeDeRentree(debut)),
      avis = rentree ? html`<p class="small" data-avis-de-rentree>${rentree}</p>` : "";
    const groupe = (/** @type {string} */ titre) =>
      html`<h4>${titre}</h4>${attendus.filter(attendu => tete(attendu) === titre).map(caseAttendu)}`;
    elementExige("#resultatsBanqueListe", boite).innerHTML = doms.length
      ? html`${avis}${doms.map(groupe)}`
      : html`<p class="small">Rien ne correspond.</p>`;
    /** @type {NodeListOf<HTMLInputElement>} */ (boite.querySelectorAll("[name=bq]")).forEach(
      i =>
        (i.onchange = () => {
          if (unSeul) etat.choisis.clear();
          if (i.checked) etat.choisis.add(i.value);
          else etat.choisis.delete(i.value);
          const nombre = etat.choisis.size,
            pluriel = nombre > 1 ? "s" : "";
          elementExige("#resultatsBanqueNombreChoisis", boite).textContent = nombre ? `${nombre} choisi${pluriel}` : "";
        })
    );
    if (!recherche) elementExige("#resultatsBanqueListe", boite).scrollTop = 0;
  },
};

Resultats.declarerPartie(membresDeLaBanque);
