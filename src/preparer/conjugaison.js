/* PRÉPARER › CONJUGAISON : moteur de conjugaison + fiches et corrigés
   Temps : présent, imparfait, futur, passé composé, passé simple,
   plus-que-parfait, conditionnel présent, impératif présent.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), fiche par A4 (commun-a4.js).
   Données : lit et écrit reglages/preferences.json, section « prep », clé « conjug » (par A4).
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import {
  choixDuModele,
  groupeDeVerbesHtml,
  personnesHtml,
  personnesPourLeTemps,
  pronomDuTableau,
  verbesPourLeTemps,
} from "./conjugaison-choix.js";
import { CJ_COMPL, CJ_GROUPES, CJ_SUJETS, CJ_TEMPS } from "./conjugaison-donnees.js";
import { pagesDeLaFiche } from "./conjugaison-fiche.js";
import { Conjug } from "./conjugaison-moteur.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";
import { Preparer } from "./preparer.js";

/** @typedef {{personne: number, genre: string, texte: string}} SujetDePhrase le sujet d'une phrase */
/** @typedef {{verbe: string, temps: string, sujet?: SujetDePhrase}} QuestionDeConjugaison */
/** @typedef {{verbe: string, tempsDepart: string, tempsArrivee: string, sujet: SujetDePhrase, secondSujet?: SujetDePhrase}} PhraseATransformer */
/** @typedef {{completer: QuestionDeConjugaison[], tableau: QuestionDeConjugaison[], transformer: PhraseATransformer[],
 *    identifier: QuestionDeConjugaison[]}} Tirage les questions tirées, gardées pour que l'aperçu et l'impression soient identiques */
/** @typedef {{verbes: string[], temps: string[], personnes: number[], exercices: Object<string, number>, sujets: string,
 *    marqueurs: boolean, police: string, tirage: Tirage|null}} ModeleDeConjugaison les réglages d'une fiche de conjugaison */
/** @typedef {{mot: string, alt?: string}} FormeConjuguee */
/** @typedef {typeof GenConjug} Generateur le générateur, tel que la fiche l'emploie (conjugaison-fiche.js) */

/** Les réglages de départ d'un exercice de conjugaison. @returns {ModeleDeConjugaison} */
const CJG_DEF = () => ({
  verbes: ["être", "avoir", "aller", "chanter", "jouer", "manger"],
  temps: ["present"],
  personnes: [0, 1, 2, 3, 4, 5],
  exercices: { completer: 8, tableau: 2, transformer: 0, identifier: 0 },
  sujets: "mixte",
  marqueurs: true,
  police: "script",
  tirage: null,
});
/** Préparer › Conjugaison : les fiches de verbes à conjuguer. */
const GenConjug = {
  zone: /** @type {ElementDePage} */ (/** @type {unknown} */ (null)),
  /** Les réglages courants. @returns {ModeleDeConjugaison} */
  modele() {
    return A4.lire("conjug", CJG_DEF);
  },
  /** Modifie les réglages, puis redessine (et refait le tirage si besoin).
   *  @param {(modele: ModeleDeConjugaison) => void} action @param {boolean} [form] @param {boolean} [tirer] */
  regler(action, form = true, tirer = true) {
    const modele = this.modele();
    action(modele);
    if (tirer || !modele.tirage) modele.tirage = this.tirer(modele);
    A4.ecrire("conjug", modele);
    if (form) this.formulaire();
    this.apercu();
  },
  /** Choisit le sujet de la phrase selon la personne. @param {ModeleDeConjugaison} modele @param {number} personne @returns {SujetDePhrase} */
  sujet(modele, personne) {
    const sujets = [...CJ_SUJETS.pronoms, ...(modele.sujets !== "pronoms" ? CJ_SUJETS.noms : [])].filter(
        ligne => ligne[0] === personne
      ),
      x = sujets[A4.hasard(sujets.length)];
    return { personne: personne, genre: /** @type {string} */ (x[1]), texte: /** @type {string} */ (x[2]) };
  },
  /** @param {string} sujet @returns {string} */
  cap(sujet) {
    return sujet.charAt(0).toUpperCase() + sujet.slice(1);
  },
  /** une phrase à transformer : à un autre temps si deux temps (hors impératif) sont choisis, sinon avec un autre sujet
   *  @param {ModeleDeConjugaison} modele @param {string[]} verbesChoisis @param {string[]} tempsChoisis @param {number[]} personnesChoisies
   *  @param {<T>(liste: T[]) => T} pick @returns {PhraseATransformer} */
  phraseATransformer(modele, verbesChoisis, tempsChoisis, personnesChoisies, pick) {
    const tempsSansImperatif = tempsChoisis.filter(temps => temps !== "imperatif"),
      tempsA = tempsSansImperatif.length ? pick(tempsSansImperatif) : "present",
      tempsB = tempsSansImperatif.length > 1 ? pick(tempsSansImperatif.filter(temps => temps !== tempsA)) : null;
    const verbe = pick(verbesChoisis),
      personne = pick(personnesChoisies.length ? personnesChoisies : [2]),
      sujet = this.sujet(modele, personne);
    if (tempsB) return { verbe: verbe, tempsDepart: tempsA, tempsArrivee: tempsB, sujet: sujet };
    return {
      verbe: verbe,
      tempsDepart: tempsA,
      tempsArrivee: tempsA,
      sujet: sujet,
      secondSujet: this.sujet(modele, pick([0, 1, 2, 3, 4, 5].filter(autre => autre !== personne))),
    };
  },
  /** le sujet d'une question : tiré au sort, sauf à l'impératif (texteImperatif, sans genre)
   *  @param {ModeleDeConjugaison} modele @param {string} temps @param {number} personne @param {string} texteImperatif @returns {SujetDePhrase} */
  sujetDeLaQuestion(modele, temps, personne, texteImperatif) {
    if (temps === "imperatif") return { personne: personne, genre: "?", texte: texteImperatif };
    return this.sujet(modele, personne);
  },
  /** tirage : la liste des questions, gardée pour que l'aperçu et l'impression soient identiques
   *  @param {ModeleDeConjugaison} modele @returns {Tirage} */
  tirer(modele) {
    const { verbesChoisis, tempsChoisis, personnesChoisies } = choixDuModele(modele);
    const pick = /** @type {<T>(liste: T[]) => T} */ (liste => liste[A4.hasard(liste.length)]),
      /** @type {Tirage} */
      out = { completer: [], tableau: [], transformer: [], identifier: [] };
    /** Choisit les personnes selon le temps (l'impératif n'a que trois personnes). */
    const persPour = (/** @type {string} */ temps) => personnesPourLeTemps(temps, personnesChoisies);
    const verbesPour = (/** @type {string} */ temps) => verbesPourLeTemps(temps, verbesChoisis);
    for (let i = 0; i < (modele.exercices.completer || 0); i++) {
      const temps = tempsChoisis[i % tempsChoisis.length],
        verbes = verbesPour(temps),
        verbe = verbes[A4.hasard(verbes.length)] || "chanter",
        personne = pick(persPour(temps));
      out.completer.push({
        verbe: verbe,
        temps: temps,
        sujet: this.sujetDeLaQuestion(modele, temps, personne, ["", "tu", "", "nous", "vous"][personne]),
      });
    }
    const paires = A4.melanger(
      verbesChoisis.flatMap((/** @type {string} */ verbe) =>
        tempsChoisis.map((/** @type {string} */ temps) => [verbe, temps])
      )
    ).filter(
      (/** @type {string[]} */ [verbe, temps]) => !(temps === "imperatif" && ["pouvoir", "devoir"].includes(verbe))
    );
    for (let i = 0; i < (modele.exercices.tableau || 0); i++) {
      const [verbe, temps] = paires[i % Math.max(1, paires.length)] || ["être", "present"];
      out.tableau.push({ verbe: verbe, temps: temps });
    }
    for (let i = 0; i < (modele.exercices.transformer || 0); i++)
      out.transformer.push(this.phraseATransformer(modele, verbesChoisis, tempsChoisis, personnesChoisies, pick));
    for (let i = 0; i < (modele.exercices.identifier || 0); i++) {
      const temps = pick(tempsChoisis),
        verbe = pick(verbesPour(temps).length ? verbesPour(temps) : ["être"]),
        personne = pick(persPour(temps));
      out.identifier.push({
        verbe: verbe,
        temps: temps,
        sujet: this.sujetDeLaQuestion(modele, temps, personne, ""),
      });
    }
    return out;
  },
  /** phrase complète au temps t @param {ModeleDeConjugaison} modele @param {string} verbe @param {string} temps @param {SujetDePhrase} sujet @returns {string} */
  phrase(modele, verbe, temps, sujet) {
    const forme = Conjug.forme(verbe, temps, sujet);
    if (!forme) return "";
    const complement = CJ_COMPL[verbe] ? " " + CJ_COMPL[verbe] : "",
      marqueur = modele.marqueurs && CJ_TEMPS[temps].marqueur;
    if (temps === "imperatif") return this.cap(forme.mot) + complement + " !";
    const corps = Conjug.avec(sujet.texte, forme.mot) + complement + ".";
    return marqueur ? `${marqueur} ${corps}` : this.cap(corps);
  },
  /** une réponse du corrigé : la forme, et sa variante entre parenthèses (« ou … ») ; un tiret s'il n'y en a pas
   *  @param {FormeConjuguee|null|undefined} forme @returns {string} */
  reponse(forme) {
    if (!forme) return "—";
    return esc(forme.mot) + (forme.alt ? ` <span class="conjugaisonAutreForme">(ou ${esc(forme.alt)})</span>` : "");
  },
  /** @param {string} temps @returns {string} */
  tag(temps) {
    return `<span class="conjugaisonEtiquetteTemps" style="--c:${CJ_TEMPS[temps].couleur}">${esc(CJ_TEMPS[temps].nom)}</span>`;
  },
  /** le tableau de conjugaison d'un verbe (q : verbe et temps ; cor : corrigé) @param {QuestionDeConjugaison} question @param {boolean} cor @returns {string} */
  tableauVerbe(question, cor) {
    const personnes = question.temps === "imperatif" ? [1, 3, 4] : [0, 1, 2, 3, 4, 5];
    return `<div class="conjugaisonTableauVerbe"><div class="conjugaisonTableauTete"><b>${esc(question.verbe)}</b>${this.tag(question.temps)}</div>${personnes
      .map(personne => {
        const sujet = {
            personne: personne,
            genre: [2, 5].includes(personne) ? "m" : "?",
            texte: question.temps === "imperatif" ? "" : ["je", "tu", "il", "nous", "vous", "ils"][personne],
          },
          forme = Conjug.forme(question.verbe, question.temps, sujet);
        const pro = pronomDuTableau(question.temps, personne, forme);
        const reponseHtml = cor
          ? `<b class="conjugaisonReponse">${this.reponse(forme)}</b>`
          : `<span class="conjugaisonLigne"></span>`;
        return `<div class="conjugaisonTableauLigne"><span class="conjugaisonPronom">${pro}</span>${reponseHtml}</div>`;
      })
      .join("")}</div>`;
  },
  /** Construit les pages (exercices, corrigé). @param {ModeleDeConjugaison} modele @param {boolean} cor @returns {string[]} */
  pages(modele, cor) {
    return pagesDeLaFiche(this, modele, cor);
  },
  CSS:
    `.cgC{display:flex;flex-direction:column;gap:1.2mm;font-size:13.5pt}.cgC.cursive{font-family:Marelle,Glacis Lecture,sans-serif;font-size:16pt}
.cgC h2{font-size:13pt;font-family:Glacis Lecture,sans-serif;margin:3mm 0 1mm;display:flex;align-items:center;gap:2mm}` +
    `.cgC h2 b{display:inline-block;width:6.5mm;height:6.5mm;border-radius:50%;background:${COULEURS_PREPARER.encre};color:${COULEURS_PREPARER.texteSurFonce}\
;text-align:center;line-height:6.5mm;font-size:11pt}
.conjugaisonQuestion{display:flex;align-items:baseline;gap:2.5mm;min-height:8.5mm}\
.conjugaisonQuestion i,.conjugaisonTransformation i{color:${COULEURS_PREPARER.texteDiscret};font-style:normal;font-size:.85em}
.conjugaisonEtiquetteTemps{font-family:Glacis Lecture,sans-serif;font-size:8.5pt;font-weight:700;color:var(--c);border:1.2px \
solid var(--c);border-radius:1.5mm;padding:0 1.4mm;white-space:nowrap;flex:0 0 auto}
.conjugaisonLigne{display:inline-block;width:34mm;border-bottom:1.3px dotted ${COULEURS_PREPARER.encre};height:1em;vertical-align:baseline}
.conjugaisonReponse{color:${COULEURS_PREPARER.corrige}}.conjugaisonAutreForme{font-weight:400;font-size:.85em}
.conjugaisonTableauxEnPaire{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin:1mm 0 2mm}
.conjugaisonTableauVerbe{border:1.3px solid ${COULEURS_PREPARER.filet};border-radius:2.5mm;padding:2mm 3mm}
.conjugaisonTableauTete{display:flex;align-items:center;gap:2.5mm;margin-bottom:1mm}.conjugaisonTableauTete b{font-size:14pt}
.conjugaisonTableauLigne{display:flex;align-items:baseline;gap:2mm;height:7.3mm}.conjugaisonPronom{width:24mm;color:${COULEURS_PREPARER.encreArdoise}}.conjugaisonTableauLigne .conjugaisonLigne{flex:1}
.conjugaisonTransformation{margin:1mm 0 2.5mm}.conjugaisonTransformationBas{margin-top:2mm;display:flex;align-items:baseline;gap:2mm}.conjugaisonLigneLarge{flex:1;width:auto}
.conjugaisonIdentification{display:flex;align-items:baseline;gap:6mm;min-height:8.5mm}.conjugaisonVerbeAffiche{min-width:42mm}`,
  /** Dessine l'écran dans la zone donnée. @param {ElementDePage} zone */
  rendre(zone) {
    this.zone = zone;
    const sortiesHtml =
      BarreSortie.de("cgTir", "Nouveau tirage") +
      BarreSortie.corrige({ voir: "cgVoirC", imprimer: "cgImpC" }, "Conjugaison") +
      BarreSortie.imprimer("cgImp", "Imprimer la fiche", "Conjugaison");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="conjugaisonFormulaire"></div>\
<div class="card editeurApercu"><div class="editeurApercuEntete"><b id="conjugaisonInformation">\
</b><span style="flex:1"></span>
      ${html.brut(sortiesHtml)}</div><div class="modeleZoneDeTravail a4Zone" id="conjugaisonZone"></div></div></div>`;
    elementExige("#cgTir", zone).onclick = () => this.regler(() => {}, false, true);
    elementExige("#cgImp", zone).onclick = () =>
      A4.imprimer("Conjugaison", this.pages(this.modele(), false), { css: this.CSS });
    elementExige("#cgImpC", zone).onclick = () =>
      A4.imprimer("Conjugaison - corrigé", this.pages(this.modele(), true), { css: this.CSS });
    elementExige("#cgVoirC", zone).onchange = () => this.apercu();
    if (!this.modele().tirage) this.regler(() => {}, false, true);
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const forme = $("#conjugaisonFormulaire", this.zone);
    if (!forme) return;
    const modele = this.modele(),
      verbesChoisis = new Set(modele.verbes);
    forme.innerHTML = html`${this.htmlFormulaire(modele, verbesChoisis)}`;
    this.brancherVerbes(forme);
    this.brancherExercice(forme);
  },
  /** le formulaire : les verbes, les temps, les personnes, l'exercice @param {ModeleDeConjugaison} modele @param {Set<string>} verbesChoisis @returns {string} */
  htmlFormulaire(modele, verbesChoisis) {
    // les quatre types d'exercices, avec leur nom dans le formulaire
    const exemples = {
      completer: "Compléter (verbe entre parenthèses)",
      tableau: "Tableaux à remplir",
      transformer: "Phrases à transformer",
      identifier: "Trouver l'infinitif et le temps",
    };
    // le formulaire en quatre étapes : verbes, temps, personnes et phrases, exercices
    const groupes = CJ_GROUPES.map(([groupe, verbes]) => groupeDeVerbesHtml(groupe, verbes, verbesChoisis));
    const temps = Object.entries(CJ_TEMPS).map(
      ([cle, unTemps]) =>
        html`<label class="pastilleChoix${modele.temps.includes(cle) ? " on" : ""}" style="--c:${unTemps.couleur}"><input type="checkbox" \
data-temps="${cle}"${modele.temps.includes(cle) ? html` checked` : ""}>${unTemps.nom}</label>`
    );
    const sujetsHtml = A4.seg("sujets", modele.sujets, [
      ["mixte", "Pronoms et noms"],
      ["pronoms", "Pronoms"],
      ["pronoms-seuls", "Pronom + verbe seul"],
    ]);
    const policeHtml = A4.seg("police", modele.police, [
      ["script", "Script"],
      ["cursive", "Cursive"],
    ]);
    const exercices = Object.entries(exemples).map(
      ([
        cle,
        nom,
      ]) => html`<div class="editeurLigne"><span style="width:auto;flex:1">${nom}</span><div class="boutonsSegmentes"><button class="btn" data-exercice="${cle}" \
data-variation="-1">${svg("moins")}</button><b class="modeleNombreLignes">${modele.exercices[cle] || 0}</b><button class="btn" data-exercice="${cle}" \
data-variation="1">${svg("ajouter")}</button></div></div>`
    );
    return html`<h3>1. Les verbes <span class="small">(${modele.verbes.length})</span></h3>
      <div class="editeurLigne"><button class="btn mini" data-pre="cp">Sélection CP</button><button class="btn mini" data-pre="prog">Verbes du cycle 2</button><button class="btn mini" \
data-pre="rien">Tout décocher</button></div>
      <div class="conjugaisonGroupes">${groupes}</div>
      <h3>2. Les temps</h3>
      <div class="conjugaisonPastilles">${temps}</div>
      <h3>3. Les personnes et les phrases</h3>
      <div class="editeurLigne"><span>Personnes</span><div class="conjugaisonPastilles">${personnesHtml(modele)}</div></div>
      <div class="editeurLigne"><span>Sujets</span>${html.brut(sujetsHtml)}</div>
      <div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" \
id="conjugaisonMarqueurs"${modele.marqueurs ? html` checked` : ""}> Indicateur de temps (Hier, Demain…)</label></div>
      <div class="editeurLigne"><span>Écriture</span>${html.brut(policeHtml)}</div>
      <h3>4. Les exercices</h3>
      ${exercices}`;
  },
  /** les verbes, les groupes, les temps, les personnes @param {ElementDePage} forme */
  brancherVerbes(forme) {
    forme.addEventListener("keydown", evenement => evenement.stopPropagation());
    const maj = (/** @type {(modele: ModeleDeConjugaison) => void} */ action) => this.regler(action);
    // un verbe coché ou décoché (sans doublon dans la liste)
    forme.querySelectorAll("[data-verbe]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            x.verbes = caseCochee.checked
              ? [...new Set([...x.verbes, /** @type {string} */ (caseCochee.dataset.verbe)])]
              : x.verbes.filter(verbe => verbe !== caseCochee.dataset.verbe);
          }))
    );
    // un groupe de verbes coché ou décoché d'un coup
    forme.querySelectorAll("[data-groupe]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            const verbes = /** @type {[string, string[]]} */ (
              CJ_GROUPES.find(groupe => groupe[0] === caseCochee.dataset.groupe)
            )[1];
            x.verbes = caseCochee.checked
              ? [...new Set([...x.verbes, ...verbes])]
              : x.verbes.filter(verbe => !verbes.includes(verbe));
          }))
    );
    // temps : la liste reste dans l'ordre habituel des temps (celui de CJ_TEMPS)
    forme.querySelectorAll("[data-temps]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            x.temps = caseCochee.checked
              ? Object.keys(CJ_TEMPS).filter(temps => x.temps.includes(temps) || temps === caseCochee.dataset.temps)
              : x.temps.filter(temps => temps !== caseCochee.dataset.temps);
          }))
    );
    // personnes (0 = je … 5 = ils / elles), toujours dans l'ordre
    forme.querySelectorAll("[data-personne]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            const personne = +(/** @type {string} */ (caseCochee.dataset.personne));
            x.personnes = caseCochee.checked
              ? [...new Set([...x.personnes, personne])].sort((premiere, seconde) => premiere - seconde)
              : x.personnes.filter(per => per !== personne);
          }))
    );
  },
  /** les listes toutes prêtes, l'exercice et ses réglages @param {ElementDePage} forme */
  brancherExercice(forme) {
    const maj = (/** @type {(modele: ModeleDeConjugaison) => void} */ action) => this.regler(action);
    // listes de verbes toutes faites : sélection CP (au présent), verbes du cycle 2, ou aucun
    forme.querySelectorAll("[data-pre]").forEach(
      bouton =>
        (bouton.onclick = () =>
          maj(x => {
            if (bouton.dataset.pre === "cp") {
              x.verbes = ["être", "avoir", "aller", "chanter", "jouer", "aimer", "regarder", "danser", "manger"];
              x.temps = ["present"];
            } else if (bouton.dataset.pre === "prog")
              x.verbes = [
                "être",
                "avoir",
                ...CJ_GROUPES[1][1],
                ...CJ_GROUPES[7][1],
                "aller",
                "dire",
                "faire",
                "pouvoir",
                "prendre",
                "venir",
                "voir",
                "vouloir",
              ];
            else x.verbes = [];
          }))
    );
    // réglages à choix (sujets, écriture) : data-cle-reglage nomme le réglage, data-valeur-reglage sa valeur
    forme.querySelectorAll("[data-cle-reglage]").forEach(
      bouton =>
        (bouton.onclick = () =>
          maj(x => {
            /** @type {Record<string, unknown>} */ (x)[/** @type {string} */ (bouton.dataset.cleReglage)] =
              bouton.dataset.valeurReglage;
          }))
    );
    elementExige("#conjugaisonMarqueurs", forme).onchange = evenement =>
      maj(x => {
        x.marqueurs = /** @type {HTMLInputElement} */ (evenement.target).checked;
      });
    // nombre de questions par type d'exercice : 0 à 20 (8 au plus pour les tableaux)
    forme.querySelectorAll("[data-exercice]").forEach(
      bouton =>
        (bouton.onclick = () =>
          maj(x => {
            const k = /** @type {string} */ (bouton.dataset.exercice);
            x.exercices[k] = Math.max(
              0,
              Math.min(
                k === "tableau" ? 8 : 20,
                (x.exercices[k] || 0) + +(/** @type {string} */ (bouton.dataset.variation))
              )
            );
          }))
    );
  },
  /** Dessine l'aperçu des exercices. */
  apercu() {
    const zone = $("#conjugaisonZone", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele, /** @type {boolean} */ ($("#cgVoirC", this.zone)?.checked));
    A4.apercu(zone, pages, { css: this.CSS });
    const nombreQuestions = Object.values(modele.exercices).reduce((somme, nombre) => somme + (nombre || 0), 0);
    if (!modele.verbes.length || !modele.temps.length)
      elementExige("#conjugaisonInformation", this.zone).innerHTML =
        html`<span class="modeleTexteTropLong">Choisissez au moins un verbe et un temps.</span>`;
    else
      elementExige("#conjugaisonInformation", this.zone).innerHTML =
        html`${modele.verbes.length} verbe${modele.verbes.length > 1 ? "s" : ""} · ${modele.temps.length} temps · \
${nombreQuestions} question${nombreQuestions > 1 ? "s" : ""} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
  },
};
Preparer.declarerOutil("conjugaison", {
  rang: 40,
  nom: "Conjugaison",
  icone: "conjug",
  aide: "Fiches de conjugaison et leur corrigé : verbes, temps, personnes et exercices au choix.",
  rendre: /** @param {ElementDePage} zone */ zone => GenConjug.rendre(zone),
});

export { GenConjug };
