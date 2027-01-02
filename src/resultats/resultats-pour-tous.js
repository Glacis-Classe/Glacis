/* Résultats, saisie : la ligne « A pour tous » de la grille « Évaluer ». Sous chaque titre de colonne, un bouton met A dans les
   cases vides de cette seule compétence ; il devient ensuite une flèche de retour, qui retire ce qu'il vient de poser.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (accroches, code, icônes, page) et
     eleves/ (la liste de la classe).
   Données : change les évaluations de resultats/resultats.json (par remplirComp, Resultats.donnees et Resultats.ecrire). Le
     dernier geste de chaque colonne n'est gardé qu'en mémoire.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; écoute « vue:changee ».
   Pourquoi ainsi : aucune question n'est posée avant le clic, parce que le geste s'annule. Il ne touche que des cases vides, et
     l'annulation ne retire que les notes restées telles quelles : une case changée depuis, ici, sur un autre poste ou dans
     Excel, n'est plus à lui. Le bouton est redessiné sur place, pour que le curseur et le défilement de la grille restent. */
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { declarerIcones, svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { retirerLaNote } from "./evaluations.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").Evaluation} Evaluation */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    suivreLEcranPourTous: () => void,
 *    lignePourTousHtml: (competences: Competence[], note: number) => MorceauHtml,
 *    legendePourTousHtml: () => MorceauHtml,
 *    casesVides: (idCompetence: string, listeEleves: string[]) => string[],
 *    notesARetirer: (idCompetence: string) => string[],
 *    majPourTous: (zone: ElementDePage, listeEleves: string[], competences: Competence[]) => void,
 *    montrerLesPromises: (zone: ElementDePage, bouton: ElementDePage) => void,
 *    brancherPourTous: (zone: ElementDePage, listeEleves: string[], competences: Competence[], maj: () => void) => void,
 *    jouerPourTous: (bouton: ElementDePage, listeEleves: string[]) => boolean}} MembresDePourTous */

/** Le code que la ligne pose ; son signe à l'écran suit la notation choisie (Resultats.sig). */
const CODE_POUR_TOUS = "A";

/** Pour chaque compétence, les notes que le dernier geste y a posées et qui sont encore à lui. @type {Map<string, Map<string, Evaluation>>} */
const gestesAAnnuler = new Map();
/** L'écran où ces gestes ont été faits : vue, mode, discipline, période. */
let ecranDesGestes = "";
/** Une case, ou toute la colonne sans « eleve », vient d'être changée autrement : elle n'est plus à annuler.
 *  @param {string} idCompetence @param {string} [eleve] */
function oublierPourTous(idCompetence, eleve) {
  if (eleve === undefined) gestesAAnnuler.delete(idCompetence);
  else gestesAAnnuler.get(idCompetence)?.delete(eleve);
}

declarerIcones({ remplirDessous: '<path d="M12 4v16M5.5 13.5 12 20l6.5-6.5"/>' });

/** « à la case vide », « aux 9 cases vides ». @param {number} nombre */
const auxCasesVides = nombre => (nombre > 1 ? `aux ${nombre} cases vides` : "à la case vide");

/** « Annuler : retirer les 9 A qui viennent d'être posés ». @param {number} nombre @param {string} signe */
const nomDuRetour = (nombre, signe) =>
  nombre > 1
    ? `Annuler : retirer les ${nombre} ${signe} qui viennent d'être posés`
    : `Annuler : retirer le ${signe} qui vient d'être posé`;

/** @type {MembresDePourTous & ThisType<ResultatsComplet>} */
const membresDePourTous = {
  /** Appelée à chaque dessin : sur un autre écran que celui du geste, il n'y a plus rien à annuler. */
  suivreLEcranPourTous() {
    const ecran = JSON.stringify([this.vue, this.mode, this.disc, this.per, Code.permet()]);
    if (ecran !== ecranDesGestes) gestesAAnnuler.clear();
    ecranDesGestes = ecran;
  },
  /** Les élèves affichés, encore dans la classe, qui n'ont rien pour cette compétence. */
  casesVides(idCompetence, listeEleves) {
    const presents = new Set(eleves());
    return listeEleves.filter(eleve => presents.has(eleve) && !this.codeDe(idCompetence, eleve));
  },
  /** Les élèves dont la note posée par le dernier geste est restée telle quelle. */
  notesARetirer(idCompetence) {
    const notes = this.donnees().evals[idCompetence] || {};
    return [...(gestesAAnnuler.get(idCompetence) || [])]
      .filter(([eleve, posee]) => notes[eleve]?.code === posee.code && notes[eleve]?.date === posee.date)
      .map(([eleve]) => eleve);
  },
  /** La ligne de l'en-tête, sous les titres : son nom, puis un bouton par compétence (rempli par majPourTous). */
  lignePourTousHtml(competences, note) {
    const boutons = competences.map((competence, j) =>
      this.modeDe(competence) !== "note"
        ? html`<td></td>`
        : html`<td><button class="boutonPourTous" data-pour-tous="${competence.id}" data-colonne="${j}"><span></span></button></td>`
    );
    return html`<tr class="resultatsPourTous"><th class="resultatsEnteteEleve" scope="row">${this.sig(CODE_POUR_TOUS)} pour tous</th>${boutons}<td
      colspan="${note ? 4 : 3}"></td></tr>`;
  },
  /** Ce que fait le bouton, dans la légende sous la grille. */
  legendePourTousHtml() {
    const signe = this.sig(CODE_POUR_TOUS);
    return html`<span><b class="resultatsLegendePourTous">${signe}${svg("remplirDessous")}</b> ${signe} dans les cases vides, ${svg("annuler", "iconeSvg iconeDansTexte")} annule</span>`;
  },
  /** Ce que chaque bouton propose maintenant : remplir, annuler, ou rien (il disparaît). */
  majPourTous(zone, listeEleves, competences) {
    const signe = this.sig(CODE_POUR_TOUS);
    zone.querySelectorAll("[data-pour-tous]").forEach(bouton => {
      const competence = competences[+(/** @type {string} */ (bouton.dataset.colonne))],
        aRetirer = this.notesARetirer(competence.id).length,
        vides = this.casesVides(competence.id, listeEleves).length,
        nom = aRetirer ? nomDuRetour(aRetirer, signe) : `Mettre ${signe} ${auxCasesVides(vides)}`;
      bouton.hidden = !aRetirer && !vides;
      bouton.dataset.geste = aRetirer ? "annuler" : "remplir";
      bouton.title = nom;
      bouton.setAttribute("aria-label", `${nom} : ${competence.lib}`);
      /** @type {HTMLElement} */ (bouton.firstElementChild).innerHTML = aRetirer
        ? html`${svg("annuler")}`
        : html`${signe}${svg("remplirDessous")}`;
      this.montrerLesPromises(zone, bouton);
    });
  },
  /** Tant que ce bouton est survolé ou a le curseur du clavier, les cases qu'il va remplir s'annoncent. */
  montrerLesPromises(zone, bouton) {
    const annoncer = bouton.dataset.geste === "remplir" && bouton.matches(":hover, :focus-visible"),
      signe = this.sig(CODE_POUR_TOUS);
    zone.querySelectorAll(`.resultatsCellule[data-rang-competence="${bouton.dataset.colonne}"]`).forEach(cellule => {
      if (annoncer && !cellule.dataset.codeResultat) cellule.dataset.promis = signe;
      else delete cellule.dataset.promis;
    });
  },
  /** Les gestes de la ligne : annonce au survol et au clavier, clic ; « maj » refait les réussites et les boutons. */
  brancherPourTous(zone, listeEleves, competences, maj) {
    zone.querySelectorAll("[data-pour-tous]").forEach(bouton => {
      const annoncer = () => this.montrerLesPromises(zone, bouton);
      bouton.onpointerenter = annoncer;
      bouton.onpointerleave = annoncer;
      bouton.onfocus = annoncer;
      bouton.onblur = annoncer;
      bouton.onclick = evenement => {
        if (evenement.detail > 1) return; // un double clic ne défait pas aussitôt ce qu'il vient de faire
        if (!this.jouerPourTous(bouton, listeEleves)) return;
        const { id } = competences[+(/** @type {string} */ (bouton.dataset.colonne))];
        zone
          .querySelectorAll(`.resultatsCellule[data-rang-competence="${bouton.dataset.colonne}"]`)
          .forEach(cellule => {
            const code = this.codeDe(id, listeEleves[+(/** @type {string} */ (cellule.dataset.rangEleve))]);
            cellule.dataset.codeResultat = code;
            cellule.textContent = code ? this.sig(code) : "";
          });
        maj();
      };
    });
  },
  /** Fait ce que le bouton affiche, et l'enregistre ; faux si la compétence n'existe plus (l'écran vient d'être redessiné). */
  jouerPourTous(bouton, listeEleves) {
    const competence = this.competence(/** @type {string} */ (bouton.dataset.pourTous));
    if (!competence) {
      this.rendre();
      return false;
    }
    const { id } = competence;
    if (bouton.dataset.geste === "annuler") {
      const notes = this.donnees().evals[id] || {};
      this.notesARetirer(id).forEach(eleve => retirerLaNote(notes, eleve));
      oublierPourTous(id);
    } else {
      const remplis = this.casesVides(id, listeEleves);
      this.remplirComp(competence, CODE_POUR_TOUS, remplis);
      const notes = this.donnees().evals[id];
      gestesAAnnuler.set(id, new Map(remplis.map(eleve => [eleve, { ...notes[eleve] }])));
    }
    this.ecrire();
    return true;
  },
};
Resultats.declarerPartie(membresDePourTous);

/* quitter les Résultats pour un autre écran : plus rien à annuler en y revenant */
Crochets.sur("vue:changee", () => gestesAAnnuler.clear());

export { oublierPourTous };
