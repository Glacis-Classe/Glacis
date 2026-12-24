/* Résultats · la fenêtre « Réglages des résultats » (le rouage en haut à droite de l'onglet).
   - Notation : sigle, libellé, couleur et valeur de chaque code (NA, PA, A, D, Abs), à partir d'un modèle ou à la main.
   - Niveau de l'élève : les seuils de réussite qui donnent le positionnement du livret.
   - Coefficients, note (aucune, sur 10, sur 20) et périodes du livret (découpage et dates, d'après le calendrier).
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (dialogues, messages, page,
     icônes) et appreciations.js (découpages du livret ; datesCal pour les dates proposées d'après le calendrier).
   Données : lit et écrit, dans resultats/resultats.json (Resultats.d et Resultats.ecrire), les réglages de la notation
     (reglages) et le découpage du livret (lsu) ; aucune autre donnée.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; le rouage de l'onglet appelle reglerResultats.
   Pourquoi ainsi : la fenêtre est coupée en gabarit (une méthode par partie), lecture, exemples et gestes ; l'état qui
     change pendant qu'elle est ouverte (découpage, note, dates) tient dans un objet passé aux méthodes. */

import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { LSU_DECOUPE } from "./appreciations.js";
import { COULEURS_CODES_RESULTAT } from "./resultats-couleurs.js";
import { RES_LIB, RES_MODELES, Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").ReglagesDeNotation} ReglagesDeNotation */
/** @typedef {import("./resultats.js").LivretLsu} LivretLsu */
/** @typedef {import("./resultats.js").ModeleDeNotation} ModeleDeNotation */
/** Les dates de chaque période du livret. @typedef {Array<{debut?: string, fin?: string}>} DatesDesPeriodes */
/** Une case où la page écrit un nombre : le navigateur le change en texte. @typedef {{value: number|string}} SaisieDeNombre */
/** Ce qui change pendant que la fenêtre est ouverte : découpage du livret, dates des périodes, note.
 *  @typedef {{nombrePeriodes: number, dates: DatesDesPeriodes, note: number}} EtatDesReglages */
/** Ce que la fenêtre rend à sa fermeture : les réglages, la note, le découpage et les dates.
 *  @typedef {ReglagesDeNotation & {note: number, nombrePeriodes: number, dates: DatesDesPeriodes}} ReponseDesReglages */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    reglerResultats: () => Promise<void>,
 *    datesPour: (n: number) => Array<{debut: string, fin: string}>,
 *    periodesHtml: (n: number, dates?: DatesDesPeriodes) => string,
 *    chipX: (code: string, x: ReglagesDeNotation) => string,
 *    gabaritReglages: (reglagesAvant: ReglagesDeNotation, codes: string[], etat: EtatDesReglages) => string,
 *    reglagesNotationHtml: (reglagesAvant: ReglagesDeNotation, codes: string[]) => string,
 *    ligneDeCodeHtml: (code: string, reglagesAvant: ReglagesDeNotation) => string,
 *    reglagesNiveauHtml: (reglagesAvant: ReglagesDeNotation) => string,
 *    reglagesCoefficientsHtml: (reglagesAvant: ReglagesDeNotation) => string,
 *    reglagesNoteHtml: (etat: EtatDesReglages) => string,
 *    reglagesPeriodesHtml: (reglagesAvant: ReglagesDeNotation, etat: EtatDesReglages) => string,
 *    lireReglages: (boite: ElementDePage, codes: string[]) => ReglagesDeNotation,
 *    erreurReglages: (boite: ElementDePage, codes: string[], x: ReglagesDeNotation) => string,
 *    exemplesReglages: (boite: ElementDePage, codes: string[], etat: EtatDesReglages) => void,
 *    brancherReglages: (boite: ElementDePage, fermer: (reponse: ReponseDesReglages | null) => void, codes: string[],
 *      etat: EtatDesReglages) => void}} MembresDesReglages */

/** Un champ d'une ligne de code (sigle, libellé, couleur, valeur, aperçu) dans la fenêtre des réglages.
 *  @param {ElementDePage} boite @param {string} code @param {string} classeCss @returns {HTMLInputElement} */
const rgChamp = (boite, code, classeCss) =>
  /** @type {HTMLInputElement} */ ($(`tr[data-code-reglage="${code}"] .${classeCss}`, boite));
/** Le bouton qui remplit les dates des périodes d'après le calendrier de l'appli. */
const BOUTON_DATES_DU_CALENDRIER = html`<button class="btn mini" id="livretDatesCalendrier">Dates d'après le calendrier</button>`;
/** Le pied de la fenêtre des réglages : valeurs par défaut, annuler, enregistrer. */
const BOUTONS_DES_REGLAGES = html`<div class="boutonsDialogue"><button class="btn" data-def
  title="Le modèle « Livret scolaire (LSU) »">Valeurs par défaut</button><span style="flex:1"></span><button class="btn"
  data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`;
/** Ce qui ne va pas dans des réglages de notation : un sigle vide ou en double, des seuils ou des valeurs qui ne montent
 *  pas (le « dépassé » seulement s'il est utilisé).
 *  @param {{sigles: Object<string, string>, seuils: Record<string, number>, valeurs: Record<string, number>, avecD: boolean}} reglages
 *  @param {string[]} codes les codes réglables (NA, PA, A, D ; « Abs » s'y ajoute pour les sigles)
 *  @param {boolean} unSigleEstVide vrai si l'un des champs de sigle est laissé vide
 *  @returns {string} le message à montrer, vide quand tout est cohérent */
function erreurDesReglages(reglages, codes, unSigleEstVide) {
  const sigles = [...codes, "Abs"]
    .filter(code => code !== "D" || reglages.avecD)
    .map(code => (reglages.sigles[code] || code).toUpperCase());
  if (unSigleEstVide || new Set(sigles).size !== sigles.length)
    return "Chaque code doit avoir un sigle, différent des autres.";
  const seuils = reglages.seuils;
  if (!(seuils.PA > 0 && seuils.PA < seuils.A && (!reglages.avecD || seuils.A < seuils.D)))
    return "Les seuils doivent monter : PA, puis A" + (reglages.avecD ? ", puis D." : ".");
  const valeurs = reglages.valeurs;
  if (!(valeurs.NA <= valeurs.PA && valeurs.PA <= valeurs.A && (!reglages.avecD || valeurs.A <= valeurs.D)))
    return "Les valeurs doivent monter : NA, PA, A" + (reglages.avecD ? ", D." : ".");
  return "";
}
/** La réussite moyenne d'une suite de codes d'après la valeur de chaque code (l'exemple de calcul des réglages).
 *  @param {string[]} combinaison des codes, par exemple ["A", "PA"] @param {Object<string, number>} valeurs en pourcentage par code
 *  @returns {number} de 0 à 1 */
const moyenneDesCodes = (combinaison, valeurs) =>
  combinaison.reduce((cumul, code) => cumul + valeurs[code], 0) / combinaison.length / 100;
/** @type {MembresDesReglages & ThisType<ResultatsComplet>} */
const membresDesReglages = {
  /* ---------- ⚙ RÉGLAGES DES RÉSULTATS : notation, niveau, coefficients, note, périodes ---------- */
  async reglerResultats() {
    const livretAvant = this.lsu(),
      reglagesAvant = structuredClone(this.reg()),
      codes = ["NA", "PA", "A", "D"],
      etat = {
        nombrePeriodes: livretAvant.nombrePeriodes,
        dates: livretAvant.dates.length ? livretAvant.dates.map(date => ({ ...date })) : this.datesCal(),
        note: this.donnees().note || 0,
      };
    const reponse = await Dialogue.ouvrir(
      this.gabaritReglages(reglagesAvant, codes, etat),
      (/** @type {ElementDePage} */ boite, /** @type {(reponse: ReponseDesReglages | null) => void} */ fermer) =>
        this.brancherReglages(boite, fermer, codes, etat)
    );
    if (!reponse) return;
    if (
      reponse.nombrePeriodes !== this.lsu().nombrePeriodes &&
      Object.keys(this.donnees().appr || {}).length &&
      !(await Dialogue.confirmer(
        html`Passer à ${LSU_DECOUPE[reponse.nombrePeriodes].n} ? Les appréciations déjà écrites restent rangées par numéro de période (la 1<sup>re</sup> reste la 1<sup>re</sup>).`,
        { ok: "Changer" }
      ))
    ) {
      reponse.nombrePeriodes = this.lsu().nombrePeriodes;
      reponse.dates = this.lsu().dates;
    }
    const { note: n, nombrePeriodes: nombrePeriodes, dates: datesPeriodes, ...reg } = reponse;
    const donnees = this.donnees(), // après les fenêtres : les résultats ont pu changer pendant ce temps
      livret = this.lsu();
    donnees.reglages = reg;
    donnees.note = n;
    if (nombrePeriodes !== livret.nombrePeriodes || reg.calquer !== reglagesAvant.calquer) {
      this.per = 0;
      this.perA = 0;
    }
    livret.nombrePeriodes = nombrePeriodes;
    livret.dates = datesPeriodes;
    this.ecrire();
    toast("Réglages des résultats enregistrés.");
    this.rendre();
  },
  /* dates proposées par le calendrier pour un découpage en n périodes (le découpage enregistré n'est pas modifié) */
  datesPour(n) {
    const livret = this.lsu(),
      ancienNb = livret.nombrePeriodes;
    livret.nombrePeriodes = n;
    const x = this.datesCal();
    livret.nombrePeriodes = ancienNb;
    return x;
  },
  /* une ligne de dates (début, fin) par période du découpage choisi */
  periodesHtml(n, dates) {
    return html`${LSU_DECOUPE[n].periodes.map((/** @type {unknown} */ _, /** @type {number} */ indice) => {
      const nomHtml = html`${LSU_DECOUPE[n].lettre}${indice + 1} <small>P${LSU_DECOUPE[n].periodes[indice].join(", P")} de l'appli</small>`;
      const debut = html`<input type="date" data-decoupage-debut="${indice}" value="${dates?.[indice]?.debut || ""}">`,
        fin = html`<input type="date" data-decoupage-fin="${indice}" value="${dates?.[indice]?.fin || ""}">`;
      return html`<label class="resultatsChamp"><span>${nomHtml}</span><span class="resultatsDates">${debut} au ${fin}</span></label>`;
    })}`;
  },
  /* la pastille d'un code (sigle, libellé et couleur d'après les réglages x) */
  chipX(code, x) {
    return html`<b class="resultatsPastille" style="${this.styleCode(x.couleurs[code] || COULEURS_CODES_RESULTAT[code])}" title="${x.libelles[code] || RES_LIB[code]}">${x.sigles[code] || code}</b>`;
  },
  /* le contenu de la fenêtre des réglages : notation, niveau, coefficients, note, périodes du livret */
  gabaritReglages(reglagesAvant, codes, etat) {
    return html`<h3 class="resultatsReglagesTitre">${svg("rouage")} Réglages des résultats</h3>
      ${this.reglagesNotationHtml(reglagesAvant, codes)}
      ${this.reglagesNiveauHtml(reglagesAvant)}
      ${this.reglagesCoefficientsHtml(reglagesAvant)}
      ${this.reglagesNoteHtml(etat)}
      ${this.reglagesPeriodesHtml(reglagesAvant, etat)}
      ${BOUTONS_DES_REGLAGES}`;
  },
  /* réglages, partie « Notation » : modèles, puis une ligne par code (sigle, libellé, couleur, valeur) */
  reglagesNotationHtml(reglagesAvant, codes) {
    const modeles = RES_MODELES.map(
      (modele, indice) =>
        html`<button class="btn mini" data-mod="${indice}" title="${modele.aide}">${modele.nom}</button>`
    );
    const explication =
      "Chaque code a un sigle (ce qui s'affiche dans la grille), un libellé, une couleur et une valeur : la réussite d'un élève est la moyenne de ces valeurs.";
    const clavier =
      "Clavier de la grille : 1 à 4, X (ou 0) pour absent, et l'initiale de chaque sigle quand elles sont toutes différentes.";
    return html`<fieldset class="resultatsGroupeChamps"><legend>Notation</legend>
        <div class="resultatsModeles"><span class="small">Partir d'un modèle :</span>${modeles}</div>
        <p class="small">${explication}</p>
        <table class="resultatsReglagesTableau"><thead><tr><th>Aperçu</th><th>Sigle</th><th>Libellé</th><th>Couleur</th><th>Valeur</th><th></th></tr></thead><tbody>
        ${[...codes, "Abs"].map(code => this.ligneDeCodeHtml(code, reglagesAvant))}</tbody></table>
        <p class="small">${clavier}</p></fieldset>`;
  },
  /* une ligne du tableau de notation : aperçu, sigle, libellé, couleur, valeur (« Abs » n'en a pas), case « utilisé » pour D */
  ligneDeCodeHtml(code, reglagesAvant) {
    const champDuSigle = html`<input class="reglageSigle" value="${this.sig(code)}" maxlength="4">`,
      champDuLibelle = html`<input class="reglageLibelle" value="${this.lib(code)}" maxlength="40">`;
    const valeur =
      code === "Abs"
        ? html`<span class="small">non compté</span>`
        : html`<input class="reglageValeur" type="number" min="0" max="100" step="1" value="${reglagesAvant.valeurs[code]}"> %`;
    const caseD = html`<input type="checkbox" id="resultatsReglagesAvecDepasse"${reglagesAvant.avecD ? html` checked` : ""}>`;
    return html`<tr data-code-reglage="${code}"><td class="reglageApercu"></td><td>${champDuSigle}</td><td>${champDuLibelle}</td>
          <td><input class="reglageCouleur" type="color" value="${reglagesAvant.couleurs[code] || COULEURS_CODES_RESULTAT[code]}"></td>
          <td>${valeur}</td>
          <td>${code === "D" ? html`<label class="resultatsChampCoche">${caseD} utilisé</label>` : ""}</td></tr>`;
  },
  /* réglages, partie « Niveau de l'élève » : un seuil de réussite par positionnement */
  reglagesNiveauHtml(reglagesAvant) {
    const seuil = (/** @type {string} */ code, /** @type {number} */ max) =>
      html`<span data-code-validation="${code}"></span> à partir de <input id="resultatsSeuil${code}" type="number" min="1" max="${max}" value="${reglagesAvant.seuils[code]}"> %`;
    const explication =
      "Le niveau (le positionnement du livret) découle de la réussite : il reste toujours cohérent avec le pourcentage affiché.";
    return html`<fieldset class="resultatsGroupeChamps"><legend>Niveau de l'élève</legend><p class="small">${explication}</p>
        <div class="resultatsSeuils"><label>${seuil("PA", 99)}</label>
          <label>${seuil("A", 99)}</label>
          <label id="resultatsSeuilDEtiquette">${seuil("D", 100)}</label></div>
        <div class="resultatsExemples" id="resultatsReglagesExemples"></div><p class="resultatsLivretManque hidden" id="resultatsReglagesErreur"></p></fieldset>`;
  },
  /* réglages, partie « Coefficients » : une seule case à cocher */
  reglagesCoefficientsHtml(reglagesAvant) {
    const caseCoefficients = html`<input type="checkbox" id="resultatsReglagesCoefficients"${reglagesAvant.coef ? html` checked` : ""}>`;
    const precision = "(1 par défaut ; il se règle dans la fenêtre de la compétence ou dans « Organiser »)";
    const libelleHtml = html`${caseCoefficients} Pondérer chaque compétence par un coefficient <span class="small">${precision}</span>`;
    return html`<fieldset class="resultatsGroupeChamps"><legend>Coefficients</legend><label class="resultatsChampCoche">${libelleHtml}</label></fieldset>`;
  },
  /* réglages, partie « Note » : aucune, sur 10 ou sur 20 */
  reglagesNoteHtml(etat) {
    return html`<fieldset class="resultatsGroupeChamps"><legend>Note</legend><div class="segmentsDeBoutons" id="reglageNote">${[
      [0, "aucune"],
      [10, "sur 10"],
      [20, "sur 20"],
    ].map(
      ([code, libelle]) =>
        html`<button class="${etat.note === code ? "on" : ""}" data-note-reglage="${code}">${libelle}</button>`
    )}</div>
        <p class="small">La réussite rapportée à 10 ou à 20 : un repère personnel ; le livret attend un positionnement.</p></fieldset>`;
  },
  /* réglages, partie « Périodes du livret » : découpage, dates de chaque période, choix de s'en servir partout */
  reglagesPeriodesHtml(reglagesAvant, etat) {
    const explication =
      "Le même découpage que celui choisi par l'école dans le LSU ; dates proposées d'après le calendrier de l'appli.";
    const decoupages = Object.entries(LSU_DECOUPE)
      .sort((premier, second) => Number(second[0]) - Number(premier[0]))
      .map(
        ([cle, decoupe]) =>
          html`<button class="${+cle === etat.nombrePeriodes ? "on" : ""}" data-nombre-periodes="${cle}">${decoupe.n}</button>`
      );
    const caseCalquer = html`<input type="checkbox" id="resultatsReglagesCalquer"${reglagesAvant.calquer ? html` checked` : ""}>`;
    return html`<fieldset class="resultatsGroupeChamps"><legend>Périodes du livret</legend><p class="small">${explication}</p>
        <div class="segmentsDeBoutons" id="livretNombrePeriodes">${decoupages}</div>
        <div id="livretPeriodesListe" class="resultatsPeriodesDates">${this.periodesHtml(etat.nombrePeriodes, etat.dates)}</div>${BOUTON_DATES_DU_CALENDRIER}
        <label class="resultatsChampCoche"
          id="reglagePeriodesCalendrier">${caseCalquer} Utiliser aussi ces périodes dans la Saisie et le Bilan <span class="small">(T1, T2… au lieu de P1 à P5)</span></label></fieldset>`;
  },
  /* valeurs lues dans la fenêtre : valeurs, seuils, options, libellés, sigles et couleurs différents des réglages d'origine */
  lireReglages(boite, codes) {
    const tous = [...codes, "Abs"];
    return {
      valeurs: Object.fromEntries(
        codes.map(code => [code, Math.min(100, Math.max(0, +rgChamp(boite, code, "reglageValeur").value || 0))])
      ),
      seuils: {
        PA: +(/** @type {HTMLInputElement} */ ($("#resultatsSeuilPA", boite)).value),
        A: +(/** @type {HTMLInputElement} */ ($("#resultatsSeuilA", boite)).value),
        D: +(/** @type {HTMLInputElement} */ ($("#resultatsSeuilD", boite)).value),
      },
      avecD: /** @type {HTMLInputElement} */ ($("#resultatsReglagesAvecDepasse", boite)).checked,
      coef: /** @type {HTMLInputElement} */ ($("#resultatsReglagesCoefficients", boite)).checked,
      calquer: /** @type {HTMLInputElement} */ ($("#resultatsReglagesCalquer", boite)).checked,
      libelles: Object.fromEntries(
        tous
          .map(code => [code, rgChamp(boite, code, "reglageLibelle").value.trim()])
          .filter(([code, libelle]) => libelle && libelle !== RES_LIB[code])
      ),
      sigles: Object.fromEntries(
        tous
          .map(code => [code, rgChamp(boite, code, "reglageSigle").value.trim()])
          .filter(([code, libelle]) => libelle && libelle !== code)
      ),
      couleurs: Object.fromEntries(
        tous
          .map(code => [code, rgChamp(boite, code, "reglageCouleur").value])
          .filter(
            ([code, competence]) =>
              competence && competence.toLowerCase() !== COULEURS_CODES_RESULTAT[code].toLowerCase()
          )
      ),
    };
  },
  /* message d'erreur des réglages saisis (sigles, seuils, valeurs) ; vide quand tout est cohérent */
  erreurReglages(boite, codes, x) {
    return erreurDesReglages(
      x,
      codes,
      [...codes, "Abs"].some(code => !rgChamp(boite, code, "reglageSigle").value.trim())
    );
  },
  /* aperçus, exemples de calcul et message d'erreur : refaits à chaque saisie dans la fenêtre */
  exemplesReglages(boite, codes, etat) {
    const tous = [...codes, "Abs"];
    const x = this.lireReglages(boite, codes),
      err = this.erreurReglages(boite, codes, x);
    elementExige("#resultatsSeuilDEtiquette", boite).classList.toggle("off", !x.avecD);
    elementExige(`tr[data-code-reglage="D"]`, boite).classList.toggle("off", !x.avecD);
    tous.forEach(code => (rgChamp(boite, code, "reglageApercu").innerHTML = html`${this.chipX(code, x)}`));
    boite
      .querySelectorAll("[data-code-validation]")
      .forEach(puce => (puce.innerHTML = html`${this.chipX(/** @type {string} */ (puce.dataset.codeValidation), x)}`));
    elementExige("#reglagePeriodesCalendrier", boite).classList.toggle("off", etat.nombrePeriodes === 5);
    elementExige("#resultatsReglagesCalquer", boite).disabled = etat.nombrePeriodes === 5;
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
    // un exemple : les pastilles de la combinaison, la moyenne obtenue et le niveau qui en découle
    const exemple = (/** @type {string[]} */ combinaison) => {
      const moyenne = moyenneDesCodes(combinaison, x.valeurs);
      const pastilles = combinaison.map((/** @type {string} */ code, /** @type {number} */ rang) => [
        rang ? "+" : "",
        this.chipX(code, x),
      ]);
      return html`<span class="resultatsExemple">${pastilles} → <b>${Math.round(moyenne * 100)} %</b> → ${this.chipX(this.niveau(moyenne, x), x)}</span>`;
    };
    elementExige("#resultatsReglagesExemples", boite).innerHTML =
      html`<span class="small">Exemples :</span>${combinaisons.map(exemple)}`;
    elementExige("#resultatsReglagesErreur", boite).textContent = err;
    elementExige("#resultatsReglagesErreur", boite).classList.toggle("hidden", !err);
  },
  /* gestes de la fenêtre des réglages : aperçus, modèles, note, découpage en périodes, validation */
  brancherReglages(boite, fermer, codes, etat) {
    boite.classList.add("resultatsDialogue", "resultatsLivretDialogue", "resultatsReglagesDialogue");
    boite.addEventListener("keydown", evenement => {
      if (evenement.key !== "Escape") evenement.stopPropagation();
    });
    const tous = [...codes, "Abs"];
    const lire = () => this.lireReglages(boite, codes);
    const exemples = () => this.exemplesReglages(boite, codes, etat);
    boite.querySelectorAll("input").forEach(i => i.addEventListener("input", exemples));
    exemples();
    boite.querySelectorAll("[data-note-reglage]").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.note = +(/** @type {string} */ (bouton.dataset.noteReglage));
          boite
            .querySelectorAll("[data-note-reglage]")
            .forEach(element => element.classList.toggle("on", element === bouton));
        })
    );
    /** Relit les dates de période saisies dans la fenêtre des réglages. */
    const lireDates = () => {
      etat.dates = LSU_DECOUPE[etat.nombrePeriodes].periodes.map(
        (/** @type {unknown} */ _, /** @type {number} */ indice) => ({
          debut: $(`[data-decoupage-debut="${indice}"]`, boite)?.value || "",
          fin: $(`[data-decoupage-fin="${indice}"]`, boite)?.value || "",
        })
      );
    };
    boite.querySelectorAll("[data-nombre-periodes]").forEach(
      bouton =>
        (bouton.onclick = () => {
          if (+(/** @type {string} */ (bouton.dataset.nombrePeriodes)) === etat.nombrePeriodes) return;
          etat.nombrePeriodes = +(/** @type {string} */ (bouton.dataset.nombrePeriodes));
          etat.dates = this.datesPour(etat.nombrePeriodes);
          boite
            .querySelectorAll("[data-nombre-periodes]")
            .forEach(element => element.classList.toggle("on", element === bouton));
          elementExige("#livretPeriodesListe", boite).innerHTML =
            html`${this.periodesHtml(etat.nombrePeriodes, etat.dates)}`;
          exemples();
        })
    );
    elementExige("#livretDatesCalendrier", boite).onclick = () => {
      etat.dates = this.datesPour(etat.nombrePeriodes);
      elementExige("#livretPeriodesListe", boite).innerHTML =
        html`${this.periodesHtml(etat.nombrePeriodes, etat.dates)}`;
    };
    /** Applique un modèle de notation (sigles, libellés, couleurs, valeurs, seuils) aux champs de la fenêtre. */
    const modele = (/** @type {ModeleDeNotation} */ modele) => {
      tous.forEach(code => {
        rgChamp(boite, code, "reglageSigle").value = modele.sigles[code] || code;
        rgChamp(boite, code, "reglageLibelle").value = modele.libelles[code] || RES_LIB[code];
        rgChamp(boite, code, "reglageCouleur").value = modele.couleurs[code] || COULEURS_CODES_RESULTAT[code];
        if (code !== "Abs")
          /** @type {SaisieDeNombre} */ (rgChamp(boite, code, "reglageValeur")).value = modele.valeurs[code];
      });
      /** @type {SaisieDeNombre} */ ($("#resultatsSeuilPA", boite)).value = modele.seuils.PA;
      /** @type {SaisieDeNombre} */ ($("#resultatsSeuilA", boite)).value = modele.seuils.A;
      /** @type {SaisieDeNombre} */ ($("#resultatsSeuilD", boite)).value = modele.seuils.D;
      /** @type {HTMLInputElement} */ ($("#resultatsReglagesAvecDepasse", boite)).checked = modele.avecD;
      exemples();
    };
    boite
      .querySelectorAll("[data-mod]")
      .forEach(bouton => (bouton.onclick = () => modele(RES_MODELES[+(/** @type {string} */ (bouton.dataset.mod))])));
    elementExige("[data-def]", boite).onclick = () => modele(RES_MODELES[0]);
    elementExige("[data-annuler]", boite).onclick = () => fermer(null);
    elementExige("[data-ok]", boite).onclick = () => {
      const x = lire();
      if (this.erreurReglages(boite, codes, x)) return exemples();
      lireDates();
      fermer({ ...x, note: etat.note, nombrePeriodes: etat.nombrePeriodes, dates: etat.dates });
    };
  },
};
Resultats.declarerPartie(membresDesReglages);

export { erreurDesReglages, moyenneDesCodes };
