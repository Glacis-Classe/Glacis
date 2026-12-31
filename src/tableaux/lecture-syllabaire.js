/* Syllabaire (Tableau › Lecture, affichage « Syllabaire ») : un classeur à syllabes à l'écran, à la manière de Syllabux.
   Des volets (consonne, voyelle, consonne finale) tournent chacun comme les pages d'un classeur ; le dé tire une
   syllabe lisible ; le défilé en montre une toutes les 1 à 5 secondes ; « Une minute » compte les syllabes lues par un
   élève (tableaux/lecture-syllabaire-minute.js).
   Couche : fonctions (tableaux/). Emploie le tableau (Tableau), la liste des graphèmes étudiés
     (lecture/graphemes-etudies.js), les listes et règles du syllabaire (lecture/syllabaire-donnees.js) et le comptage.
   Données : lit et écrit ses réglages dans ceux du tableau Lecture (prefs.tableau.lecture.syllabaire, par Tableau.regler) ;
     lit et écrit la liste des graphèmes étudiés par lecture/graphemes-etudies.js (son seul point d'écriture).
   Accroches : aucune ; tableaux/lecture.js lui passe son fond, ses options, ses actions et ses touches quand l'affichage
     « Syllabaire » est choisi.
   Pourquoi ainsi : (1) une seule fonction dessine les volets (dessinerClasseur) ; tourner un volet, tirer au hasard ou
     faire défiler ne changent que les positions, puis animent la page qui change ; (2) le hasard ne tire jamais une
     syllabe qui ne se lit pas comme on l'a apprise, le classeur l'affiche mais le dit en dessous. */
import { Mouv } from "../coeur/animations.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { GraphemesEtudies } from "../lecture/graphemes-etudies.js";
import {
  ATTAQUES,
  FINALES,
  GROUPES,
  raisonDIllisibilite,
  syllabeAEviter,
  VOYELLES,
} from "../lecture/syllabaire-donnees.js";
import { choisirLesGraphemes } from "./lecture-syllabaire-graphemes.js";
import { Minute } from "./lecture-syllabaire-minute.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").ActionDeLecture} ActionDeLecture */
/** Les réglages du syllabaire : forme des syllabes, façon de faire, écriture, couleurs, pont, rythme du défilé (en secondes).
 *  @typedef {{forme: string, mode: string, police: string, couleurs: boolean, pont: boolean, tempo: number}} ReglagesDuSyllabaire */
/** Une syllabe coupée en ses graphèmes. @typedef {{attaque?: string, voyelle?: string, finale?: string}} SyllabeDeGraphemes */
/** Les membres du syllabaire (chacun est décrit plus bas, à sa place).
 *  @typedef {{positions: number[], minuterie: ReturnType<typeof setInterval> | null, compteur: number, occupe: boolean,
 *    reglages: () => ReglagesDuSyllabaire, regler: (modifier: (reglages: ReglagesDuSyllabaire) => void) => void,
 *    graphemesDuVolet: (sorte: string) => string[], sortes: () => string[], graphemesAffiches: () => string[],
 *    enSyllabes: (morceaux: string[]) => SyllabeDeGraphemes[], raison: (morceaux: string[]) => string,
 *    combinaisonsLisibles: () => number[][],
 *    tirerListe: (nombre: number) => {graphe: string, voyelle: boolean}[][], classesAffichage: () => string,
 *    rendreFond: (fond: HTMLElement) => void, rendreVide: (fond: HTMLElement) => void,
 *    voletHtml: (sorte: string, rang: number, graphe: string) => string, dessinerClasseur: () => void,
 *    tournerPage: (rang: number, position: number, sens: number, duree?: number) => Promise<void>,
 *    tournerVolet: (rang: number, sens: number) => void, brancherClasseur: (classeur: HTMLElement) => void,
 *    tirer: (rapide?: boolean) => Promise<void>, defilerJusqua: (rang: number, position: number, tours: number) => Promise<void>,
 *    basculerDefile: () => void, arreterDefile: () => void, remettreLeCompteurAZero: () => void,
 *    options: (conteneur: HTMLElement) => void, brancherOptions: (conteneur: HTMLElement) => void,
 *    actions: () => ActionDeLecture[], touche: (evenement: KeyboardEvent) => boolean,
 *    choisirGraphemes: () => Promise<void>}} MembresDuSyllabaire */

/** Le bouton du défilé : « Pause » pendant le défilé, « Reprendre » après une pause, sinon « Lancer ».
 *  @param {ReturnType<typeof setInterval> | null} minuterie @param {number} compteur @returns {string} */
function libelleDuDefile(minuterie, compteur) {
  if (minuterie) return "Pause";
  if (compteur) return "Reprendre";
  return "Lancer";
}
/** Les volets de chaque forme de syllabe, de gauche à droite ; « CVCV » est un mot inventé de deux syllabes.
 *  @type {Record<string, string[]>} */
const FORMES_DE_SYLLABE = {
  CV: ["attaque", "voyelle"],
  VC: ["voyelle", "finale"],
  CVC: ["attaque", "voyelle", "finale"],
  CCV: ["groupe", "voyelle"],
  CVCV: ["attaque", "voyelle", "attaque", "voyelle"],
};

/** Ce qui est écrit au-dessus de chaque volet (pour l'adulte). */
/** @type {Record<string, string>} */
const NOMS_DES_VOLETS = {
  attaque: "consonne",
  groupe: "deux consonnes",
  voyelle: "voyelle",
  finale: "consonne finale",
};

/** Combien de fois une syllabe se retire quand elle ne peut pas suivre la précédente (deux syllabes cochées : jamais de blocage). */
const ESSAIS_PAR_SYLLABE = 40;

/** Les réglages du syllabaire tant que l'enseignant n'a rien choisi. */
/** @type {ReglagesDuSyllabaire} */
const SYLLABAIRE_DEFAUT = { forme: "CV", mode: "classeur", police: "script", couleurs: true, pont: true, tempo: 2 };

/** Les quatre façons de faire, avec leur pictogramme et leur explication (au survol). */
const MODES = [
  ["classeur", "livre", "Classeur : on tourne les volets soi-même (haut d'un volet : revenir, bas : avancer)"],
  ["hasard", "de", "Au hasard : le dé tire une syllabe lisible (Espace)"],
  ["defile", "lectureMedia", "Défilé : une syllabe toutes les 1 à 5 secondes (Espace : pause)"],
  ["minute", "chrono", "Une minute : un élève lit une grille de syllabes, chronométré, résultat dans la fluence"],
];

/** Le syllabaire du tableau Lecture : réglages, classeur, hasard, défilé, et la fenêtre des graphèmes étudiés.
 *  @type {MembresDuSyllabaire & ThisType<MembresDuSyllabaire>} */
const Syllabaire = {
  positions: [0, 0, 0, 0],
  minuterie: null,
  compteur: 0,
  occupe: false,
  /** Les réglages du syllabaire, valeurs par défaut comprises. */
  reglages() {
    return { ...SYLLABAIRE_DEFAUT, ...(Tableau.prefs().lecture.syllabaire || {}) };
  },
  /** Change un réglage (geste annulable par ↶ ↷, comme tous les réglages du tableau). */
  regler(modifier) {
    const reglages = this.reglages();
    modifier(reglages);
    Tableau.regler(etat => {
      /** @type {import("./lecture.js").ReglagesDeLecture} */ (etat.lecture).syllabaire = reglages;
    });
  },
  /** Les graphèmes d'une sorte de volet, réduits à ceux que la classe a étudiés.
   *  @param {string} sorte « attaque », « groupe », « voyelle » ou « finale » @returns {string[]} */
  graphemesDuVolet(sorte) {
    const coches = GraphemesEtudies.coches();
    if (sorte === "attaque") return ATTAQUES.filter(graphe => coches.has(graphe));
    if (sorte === "voyelle") return VOYELLES.filter(graphe => coches.has(graphe));
    if (sorte === "finale") return FINALES.filter(graphe => coches.has(graphe));
    if (!coches.has("groupes")) return [];
    return GROUPES.filter(groupe => coches.has(groupe[0]) && coches.has(groupe[1]));
  },
  /** Les sortes de volets de la forme choisie. @returns {string[]} */
  sortes() {
    return FORMES_DE_SYLLABE[this.reglages().forme] || FORMES_DE_SYLLABE.CV;
  },
  /** Les graphèmes affichés en ce moment, volet par volet. @returns {string[]} */
  graphemesAffiches() {
    return this.sortes().map((sorte, rang) => {
      const liste = this.graphemesDuVolet(sorte);
      return liste.length ? liste[this.positions[rang] % liste.length] : "";
    });
  },
  /** Coupe des graphèmes en syllabes ({attaque, voyelle, finale}), pour les règles de lecture et les ponts.
   *  @param {string[]} morceaux @returns {{attaque?: string, voyelle?: string, finale?: string}[]} */
  enSyllabes(morceaux) {
    /** @type {SyllabeDeGraphemes[]} */
    const syllabes = [];
    this.sortes().forEach((sorte, rang) => {
      const courante = syllabes.at(-1);
      const nouvelle =
        sorte === "attaque" || sorte === "groupe" || (sorte === "voyelle" && (!courante || courante.voyelle));
      if (nouvelle) syllabes.push({});
      const syllabe = /** @type {SyllabeDeGraphemes} */ (syllabes.at(-1));
      if (sorte === "voyelle") syllabe.voyelle = morceaux[rang];
      else if (sorte === "finale") syllabe.finale = morceaux[rang];
      else syllabe.attaque = morceaux[rang];
    });
    return syllabes;
  },
  /** Pourquoi ces graphèmes ne se lisent pas comme on l'a appris (chaîne vide s'ils se lisent bien).
   *  @param {string[]} morceaux @returns {string} */
  raison(morceaux) {
    const coches = GraphemesEtudies.coches();
    for (const syllabe of this.enSyllabes(morceaux)) {
      const raison = raisonDIllisibilite(/** @type {Parameters<typeof raisonDIllisibilite>[0]} */ (syllabe), coches);
      if (raison) return raison;
    }
    return syllabeAEviter(morceaux) ? "syllabe de la liste à éviter" : "";
  },
  /** Toutes les syllabes (ou mots inventés) lisibles avec les graphèmes étudiés, sous forme de positions.
   *  @returns {number[][]} */
  combinaisonsLisibles() {
    const listes = this.sortes().map(sorte => this.graphemesDuVolet(sorte));
    if (listes.some(liste => !liste.length)) return [];
    /** @type {number[][]} */
    let combinaisons = [[]];
    for (const liste of listes)
      combinaisons = combinaisons.flatMap(debut => liste.map((_, position) => [...debut, position]));
    return combinaisons.filter(positions => !this.raison(positions.map((position, rang) => listes[rang][position])));
  },
  /** Des syllabes lisibles tirées au hasard (la grille du comptage en une minute) : deux voisines jamais pareilles, et qui
   *  ne forment pas ensemble un mot à éviter. Avec trop peu de graphèmes, la dernière tirée est gardée faute de mieux.
   *  @param {number} nombre @returns {{graphe: string, voyelle: boolean}[][]} chaque syllabe, graphème par graphème */
  tirerListe(nombre) {
    const listes = this.sortes().map(sorte => this.graphemesDuVolet(sorte));
    const possibles = this.combinaisonsLisibles();
    const auHasard = () => possibles[Math.floor(Math.random() * possibles.length)];
    const graphemes = (/** @type {number[]} */ positions) => positions.map((position, rang) => listes[rang][position]);
    /** Vrai si deux syllabes peuvent se suivre. */
    const seSuivent = (/** @type {number[]} */ avant, /** @type {number[]} */ apres) =>
      avant.join() !== apres.join() && !syllabeAEviter([...graphemes(avant), ...graphemes(apres)]);
    /** @type {number[][]} */
    const tirees = [];
    while (possibles.length && tirees.length < nombre) {
      const precedente = tirees.at(-1);
      let positions = auHasard();
      for (let essai = 0; precedente && essai < ESSAIS_PAR_SYLLABE && !seSuivent(precedente, positions); essai++)
        positions = auHasard();
      tirees.push(positions);
    }
    return tirees.map(positions =>
      positions.map((position, rang) => ({
        graphe: listes[rang][position],
        voyelle: this.sortes()[rang] === "voyelle",
      }))
    );
  },
  /** Les classes d'affichage communes au classeur et à la grille (écriture, couleurs, pont). @returns {string} */
  classesAffichage() {
    const reglages = this.reglages();
    return `pol-${reglages.police}${reglages.couleurs ? " syllabaireCouleurs" : ""}${reglages.pont ? " syPont" : ""}`;
  },
  /* ----- le fond : classeur, ou grille du comptage ----- */
  /** Dessine le syllabaire dans le fond du tableau. @param {HTMLElement} fond */
  rendreFond(fond) {
    const reglages = this.reglages();
    if (reglages.mode !== "defile") this.arreterDefile();
    fond.classList.add("syllabaireFond");
    if (!GraphemesEtudies.aDesCoches()) return this.rendreVide(fond);
    if (reglages.mode === "minute") return Minute.rendre(fond, this);
    const aide = "Toucher le haut d'un volet pour revenir, le bas pour avancer (ou la molette).";
    fond.innerHTML = html`<div class="syllabaireVue"><div class="syllabaireClasseur" id="syllabaireClasseur"></div>
      <p class="syllabaireAvertissement" id="syllabaireAvertissement" hidden></p>
      <p class="syllabaireAide small">${reglages.mode === "classeur" ? aide : ""}</p></div>`;
    this.dessinerClasseur();
    this.brancherClasseur(/** @type {HTMLElement} */ ($("#syllabaireClasseur", fond)));
  },
  /** Le fond tant qu'aucun graphème n'est coché : une invitation à les choisir. @param {HTMLElement} fond */
  rendreVide(fond) {
    fond.innerHTML = html`<div class="lectureVide"><b>Syllabaire</b><p>Cochez d'abord les graphèmes que la classe a déjà étudiés : le syllabaire ne proposera qu'eux.</p>
      <div class="lectureVueBoutons"><button class="btn actionPrincipale" id="syllabaireChoisir">${svg("abc", "iconeSvg iconeDansTexte")}Graphèmes étudiés…</button></div></div>`;
    elementExige("#syllabaireChoisir", fond).onclick = () => this.choisirGraphemes();
  },
  /** Le dessin d'un volet : son nom, la page (le graphème) et les onglets pour aller directement à un graphème.
   *  @param {string} sorte @param {number} rang sa place @param {string} graphe le graphème affiché @returns {string} */
  voletHtml(sorte, rang, graphe) {
    const nature = sorte === "voyelle" ? "syllabaireVoyelle" : "syllabaireConsonne";
    const onglets = this.graphemesDuVolet(sorte)
      .map(
        autre =>
          `<button type="button" class="syllabaireOnglet${autre === graphe ? " on" : ""}" data-rang="${rang}" data-graphe="${esc(autre)}" tabindex="-1">${esc(autre)}</button>`
      )
      .join("");
    const page = graphe
      ? `<span class="syllabaireGraphe ${nature}">${esc(graphe)}</span>`
      : `<span class="syllabaireRien small">aucun</span>`;
    return (
      `<div class="syllabaireVolet"><small class="syllabaireVoletNom">${NOMS_DES_VOLETS[sorte]}</small>
      <button type="button" class="syllabairePage" data-rang="${rang}" aria-label="${NOMS_DES_VOLETS[sorte]} : ${esc(graphe)} (flèches haut et bas pour tourner)">` +
      `<span class="syllabaireAnneaux"></span>${page}</button>
      <div class="syllabaireOnglets">${onglets}</div></div>`
    );
  },
  /** Dessine les volets à partir des positions, groupés par syllabe (le pont passe sous chaque groupe). */
  dessinerClasseur() {
    const classeur = $("#syllabaireClasseur");
    if (!classeur) return;
    const morceaux = this.graphemesAffiches(),
      sortes = this.sortes();
    let rang = 0;
    const groupes = this.enSyllabes(morceaux).map(syllabe => {
      const nombre = Object.keys(syllabe).length;
      const volets = sortes
        .slice(rang, rang + nombre)
        .map((sorte, decalage) => html.brut(this.voletHtml(sorte, rang + decalage, morceaux[rang + decalage])));
      rang += nombre;
      return html`<div class="syllabaireGroupe">${volets}</div>`;
    });
    classeur.innerHTML = html`${groupes}`;
    classeur.className = `syllabaireClasseur ${this.classesAffichage()}${sortes.length > 3 ? " syQuatre" : ""}`;
    const raison = this.reglages().mode === "classeur" ? this.raison(morceaux) : "";
    const avertissement = /** @type {HTMLElement} */ ($("#syllabaireAvertissement"));
    avertissement.hidden = !raison;
    avertissement.textContent = raison ? `Attention : ${raison} (pas encore étudié).` : "";
  },
  /** Fait tourner la page d'un volet : elle bascule vers le haut ou le bas, le graphème change à mi-course.
   *  @param {number} rang @param {number} position la page d'arrivée @param {number} sens 1 avancer, -1 revenir
   *  @param {number} [duree] en millisecondes */
  async tournerPage(rang, position, sens, duree = 220) {
    const ancienne = $(`#syllabaireClasseur .syllabairePage[data-rang="${rang}"] > :last-child`);
    if (ancienne && !Mouv.reduit())
      await ancienne.animate([{ transform: "rotateX(0)" }, { transform: `rotateX(${-90 * sens}deg)`, opacity: 0.3 }], {
        duration: duree / 2,
        easing: "ease-in",
      }).finished;
    this.positions[rang] = position;
    const focus = document.activeElement?.closest?.(".syllabairePage")?.dataset.rang;
    this.dessinerClasseur();
    if (focus != null) $(`#syllabaireClasseur .syllabairePage[data-rang="${focus}"]`)?.focus();
    const nouvelle = $(`#syllabaireClasseur .syllabairePage[data-rang="${rang}"] > :last-child`);
    if (nouvelle && !Mouv.reduit())
      await nouvelle.animate([{ transform: `rotateX(${90 * sens}deg)`, opacity: 0.3 }, { transform: "rotateX(0)" }], {
        duration: duree / 2,
        easing: Mouv.ressort,
      }).finished;
  },
  /** Avance ou recule d'une page sur un volet ; le classeur boucle (après le dernier graphème revient le premier).
   *  @param {number} rang @param {number} sens 1 ou -1 */
  tournerVolet(rang, sens) {
    const nombre = this.graphemesDuVolet(this.sortes()[rang]).length;
    if (nombre) this.tournerPage(rang, (this.positions[rang] + sens + nombre) % nombre, sens);
  },
  /** Branche les gestes du classeur : haut ou bas d'une page, molette, onglets. @param {HTMLElement} classeur */
  brancherClasseur(classeur) {
    classeur.addEventListener("click", evenement => {
      const cible = /** @type {HTMLElement} */ (evenement.target);
      const onglet = /** @type {HTMLElement | null} */ (cible.closest(".syllabaireOnglet")),
        page = /** @type {HTMLElement | null} */ (cible.closest(".syllabairePage"));
      if (Tableau.dessin) return;
      if (onglet) {
        const rang = +(/** @type {string} */ (onglet.dataset.rang));
        const position = this.graphemesDuVolet(this.sortes()[rang]).indexOf(
          /** @type {string} */ (onglet.dataset.graphe)
        );
        this.tournerPage(rang, position, position >= this.positions[rang] ? 1 : -1);
      } else if (page) {
        const cadre = page.getBoundingClientRect();
        this.tournerVolet(
          +(/** @type {string} */ (page.dataset.rang)),
          evenement.clientY < cadre.top + cadre.height / 2 ? -1 : 1
        );
      }
    });
    classeur.addEventListener("wheel", evenement => {
      const page = /** @type {HTMLElement | null} */ (
        /** @type {HTMLElement} */ (evenement.target).closest(".syllabairePage")
      );
      if (!page) return;
      evenement.preventDefault(); // la molette tourne les pages au lieu de faire défiler le tableau
      this.tournerVolet(+(/** @type {string} */ (page.dataset.rang)), evenement.deltaY > 0 ? 1 : -1);
    });
  },
  /* ----- hasard et défilé ----- */
  /** Tire une syllabe lisible, différente de celle affichée, et fait tourner les volets jusqu'à elle.
   *  @param {boolean} [rapide] pour le défilé : une seule bascule par volet */
  async tirer(rapide = false) {
    if (this.occupe || !$("#syllabaireClasseur")) return;
    const affichee = this.positions.slice(0, this.sortes().length).join();
    const possibles = this.combinaisonsLisibles().filter(positions => positions.join() !== affichee);
    if (!possibles.length) return;
    const choisie = possibles[Math.floor(Math.random() * possibles.length)];
    this.occupe = true;
    await Promise.all(choisie.map((position, rang) => this.defilerJusqua(rang, position, rapide ? 0 : 4 + rang * 2)));
    this.occupe = false;
  },
  /** Fait passer quelques pages au hasard sur un volet (l'effet de la machine à sous), puis s'arrête sur la bonne.
   *  @param {number} rang @param {number} position la page d'arrivée @param {number} tours les pages qui passent */
  async defilerJusqua(rang, position, tours) {
    const nombre = this.graphemesDuVolet(this.sortes()[rang]).length;
    for (let tour = 0; tour < (Mouv.reduit() ? 0 : tours); tour += 1)
      await this.tournerPage(rang, Math.floor(Math.random() * nombre), 1, 90);
    await this.tournerPage(rang, position, 1, 260);
  },
  /** Lance ou met en pause le défilé : une syllabe tirée toutes les « tempo » secondes, et le compteur. */
  basculerDefile() {
    if (this.minuterie) {
      clearInterval(/** @type {number | undefined} */ (this.minuterie));
      this.minuterie = null;
    } else {
      /* une syllabe de plus : tirée et comptée ; le défilé s'arrête seul si le syllabaire n'est plus affiché */
      const suivante = () => {
        if (!$("#syllabaireClasseur")) return this.arreterDefile();
        this.tirer(true);
        this.compteur += 1;
        Tableau.outils();
      };
      suivante();
      this.minuterie = setInterval(suivante, this.reglages().tempo * 1000);
    }
    Tableau.outils();
  },
  /** Arrête le défilé et remet le compteur à zéro. */
  arreterDefile() {
    clearInterval(/** @type {number | undefined} */ (this.minuterie));
    this.minuterie = null;
    this.compteur = 0;
  },
  /** Remet le compteur du défilé à zéro (le défilé continue s'il était lancé). */
  remettreLeCompteurAZero() {
    this.compteur = 0;
    Tableau.outils();
  },
  /* ----- ligne d'options, dock et clavier ----- */
  /** Ajoute les options du syllabaire à la ligne d'options du tableau Lecture. @param {HTMLElement} conteneur */
  options(conteneur) {
    const reglages = this.reglages();
    /** Le mot « selected » d'une option choisie. @param {boolean} vrai @returns {string} */
    const choisi = vrai => (vrai ? html` selected` : "");
    const formes = Object.keys(FORMES_DE_SYLLABE).map(
      forme =>
        html`<button class="btn${reglages.forme === forme ? " on" : ""}" data-syf="${forme}">${forme === "CVCV" ? "CV·CV" : forme}</button>`
    );
    const modes = MODES.map(
      ([mode, pictogramme, titre]) =>
        html`<button class="btn${reglages.mode === mode ? " on" : ""}" data-sym="${mode}" title="${titre}" aria-label="${titre.split(" :")[0]}">${svg(pictogramme, "iconeSvg")}</button>`
    );
    const polices = [
      ["script", "script"],
      ["cursive", "cursive"],
      ["capitales", "CAPITALES"],
    ].map(([cle, libelle]) => html`<option value="${cle}"${choisi(reglages.police === cle)}>${libelle}</option>`);
    const tempos = [1, 2, 3, 5].map(
      tempo => html`<option value="${tempo}"${choisi(reglages.tempo === tempo)}>${tempo} s</option>`
    );
    const tempo =
      reglages.mode === "defile"
        ? html`<label>Une syllabe toutes les <select id="syllabaireTempo">${tempos}</select></label>`
        : "";
    conteneur.insertAdjacentHTML(
      "beforeend",
      html`<span class="boutonsSegmentes" title="Forme des syllabes">${formes}</span><span class="boutonsSegmentes">${modes}</span>
      <label>Police <select id="syllabairePolice">${polices}</select></label>
      <label class="caseACocher"><input type="checkbox" id="syllabaireCouleurs"${reglages.couleurs ? html` checked` : ""}> couleurs</label>
      <label class="caseACocher"><input type="checkbox" id="syllabairePontCase"${reglages.pont ? html` checked` : ""}> pont</label>
      ${tempo}
      <button class="btn" id="syllabaireChoixGraphemes"
        title="Les graphèmes que la classe a étudiés (liste commune à toute la classe)">${svg("abc", "iconeSvg iconeDansTexte")}Graphèmes</button>`
    );
    this.brancherOptions(conteneur);
  },
  /** Branche les options : chaque changement est enregistré, puis le tableau est redessiné. @param {HTMLElement} conteneur */
  brancherOptions(conteneur) {
    /* un réglage changé : enregistré, volets remis au début, tableau redessiné */
    /** @param {(reglages: ReglagesDuSyllabaire) => void} modifier */
    const changer = modifier => {
      this.regler(modifier);
      this.positions = [0, 0, 0, 0];
      Tableau.rendre();
    };
    /** Le champ (liste, case) qui a reçu l'évènement. @param {Event} evenement @returns {HTMLInputElement} */
    const champDe = evenement => /** @type {HTMLInputElement} */ (evenement.target);
    /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-syf]")).forEach(
      bouton => (bouton.onclick = () => changer(x => (x.forme = /** @type {string} */ (bouton.dataset.syf))))
    );
    /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-sym]")).forEach(
      bouton => (bouton.onclick = () => changer(x => (x.mode = /** @type {string} */ (bouton.dataset.sym))))
    );
    elementExige("#syllabairePolice", conteneur).onchange = evenement =>
      changer(x => (x.police = champDe(evenement).value));
    elementExige("#syllabaireCouleurs", conteneur).onchange = evenement =>
      changer(x => (x.couleurs = champDe(evenement).checked));
    elementExige("#syllabairePontCase", conteneur).onchange = evenement =>
      changer(x => (x.pont = champDe(evenement).checked));
    const tempo = $("#syllabaireTempo", conteneur);
    if (tempo)
      tempo.onchange = evenement => {
        this.regler(x => (x.tempo = +champDe(evenement).value));
        if (!this.minuterie) return;
        this.basculerDefile(); // arrête, puis reprend au nouveau rythme
        this.basculerDefile();
      };
    elementExige("#syllabaireChoixGraphemes", conteneur).onclick = () => this.choisirGraphemes();
  },
  /** Les boutons du dock : l'action principale du mode (tirer, lancer le défilé, ou ceux du comptage). */
  actions() {
    const mode = this.reglages().mode;
    if (!GraphemesEtudies.aDesCoches() || mode === "classeur") return [];
    if (mode === "minute") return /** @type {ActionDeLecture[]} */ (Minute.actions());
    if (mode === "hasard")
      return [
        {
          id: "acSyTirer",
          contenu: html`${svg("de", "iconeSvg iconeDansTexte")}Tirer une syllabe`,
          title: "Tirer une syllabe lisible (Espace)",
          faire: () => this.tirer(),
        },
      ];
    const unite = this.reglages().forme === "CVCV" ? "mot" : "syllabe";
    return [
      {
        id: "acSyDefile",
        contenu: html`${svg(this.minuterie ? "pauseMedia" : "lectureMedia", "iconeSvg iconeDansTexte")}${libelleDuDefile(this.minuterie, this.compteur)}`,
        title: "Lancer ou mettre en pause le défilé (Espace)",
        faire: () => this.basculerDefile(),
        on: !!this.minuterie,
      },
      {
        id: "acSyCompte",
        contenu: `${this.compteur} ${unite}${this.compteur > 1 ? "s" : ""}`,
        title: "Remettre le compteur à zéro",
        faire: () => this.remettreLeCompteurAZero(),
      },
    ];
  },
  /** Les touches : flèches haut et bas sur un volet, Espace pour l'action principale. @param {KeyboardEvent} evenement
   *  @returns {boolean} vrai si la touche est traitée */
  touche(evenement) {
    const mode = this.reglages().mode;
    if (mode === "minute") return Minute.touche(evenement);
    const page = document.activeElement?.closest?.(".syllabairePage");
    if (page && (evenement.key === "ArrowUp" || evenement.key === "ArrowDown")) {
      this.tournerVolet(+(/** @type {string} */ (page.dataset.rang)), evenement.key === "ArrowDown" ? 1 : -1);
      return true;
    }
    if (evenement.key !== " " || mode === "classeur") return false;
    if (mode === "hasard") this.tirer();
    else this.basculerDefile();
    return true;
  },
  /* ----- la fenêtre des graphèmes étudiés ----- */
  /** Ouvre la fenêtre des graphèmes étudiés ; chaque puce coche ou décoche aussitôt, et le tableau suit
   *  (lecture-syllabaire-graphemes.js). */
  choisirGraphemes() {
    return choisirLesGraphemes(this);
  },
};

export { Syllabaire };
