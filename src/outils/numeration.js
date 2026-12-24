/* Tableau de numération : fenêtre, réglages et mode Chiffres (GS → CM2).
   Couche : fonctions (outils/). Emploie aussi eleves/ (niveauxClasse et NIVEAUX : niveau de départ et boutons de
     niveau) et tableaux/ (ecrireNumeration, propriétaire de la section « numération »).
   Données : lit la section « numération » des préférences ; son écriture passe par ecrireNumeration
     (tableaux/tableaux.js, propriétaire de la section).
   Accroches : s'inscrit dans OUTILS (id « numeration ») ; le mode Matériel est écrit dans numeration-materiel.js
     (declarerPartie), les aides dans numeration-aides.js, les noms dans numeration-noms.js.
   Pourquoi ainsi (demandes et décisions d'origine) :
   · Chiffres : un ou plusieurs nombres écrits chiffre par chiffre ; aides révélées
     à la demande (lecture, unités de numération, décompositions, « combien de… ? »)
   · Matériel : cubes, barres, plaques et gros cubes dans chaque colonne ; on peut
     dépasser 9 (ex. 2 centaines, 27 dizaines, 14 unités) puis grouper 10 → 1 ou casser 1 → 10
     (animés : les 10 blocs filent à leur place dans le bloc du rang supérieur, voir « animation des échanges »)
   · Matériel « vivant » (outils « vivants », 17 novembre 2026 ; mouvements communs : coeur/physique.js) : une réserve
     de blocs (cube, barre, plaque, gros cube) d'où l'on glisse un bloc dans une colonne (Manipuler.glisser) ; il tombe à sa
     place avec un petit rebond et la colonne l'accueille ; un bloc lâché dans la mauvaise colonne est refusé (la colonne se
     secoue, un message dit pourquoi, le bloc revient) ; un bloc glissé dans la colonne juste à sa droite se casse en 10 blocs
     du rang inférieur (animation « 1 font 10 ») ; un bloc du tableau glissé hors du tableau, ou rendu à la réserve, est retiré ;
     le 10ᵉ bloc d'une colonne la signale et propose « 10 font 1 » (jamais de groupement automatique : c'est l'élève qui groupe). */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { NUM_CLASSES, NUM_DEC, NUM_LETTRE, NUM_NIV, NUM_RANGS } from "./numeration-noms.js";
import { declarerOutils } from "./outils.js";
import { ecrireNumeration } from "../tableaux/tableaux.js";

/** Une colonne du tableau : son rang (0 : les unités, −1 : les dixièmes), sa lettre (« u », « d », « c » ; « x » après la
 *  virgule) et, avant la virgule, le numéro de sa classe (0 : unités simples, 1 : mille…).
 *  @typedef {{rang: number, k: string, numeroClasse?: number}} ColonneDeNumeration */
/** Un en-tête de classe : la classe (« dec » : la partie décimale) et le nombre de colonnes qu'il couvre.
 *  @typedef {{classe: number | "dec", n: number}} GroupeDeColonnes */
/** La section « numeration » des préférences, pour cet outil (par niveau : colonnes avant et après la virgule, classes) ;
 *  les réglages du tableau des dizaines (tableaux/) y vivent aussi et sont repris tels quels.
 *  @typedef {{niveau: string, mode: string, couleurs: boolean, ent: Record<string, number>, dec: Record<string, number>,
 *    classes: Record<string, boolean>} & Partial<ReglagesDesDizaines>} PreferencesDeNumeration */
/** @typedef {import("../tableaux/tableaux.js").ReglagesNumeration} ReglagesDesDizaines */
/** La fenêtre, les réglages et les colonnes : les membres écrits dans ce module.
 *  @typedef {{declarerPartie: (partie: PartieDObjet<TableauDeNumeration>) => void, corps: ElementDePage,
 *    partiesFenetre: ?{fenetre: HTMLElement, modes: import("../coeur/panneaux.js").ModesDePanneau,
 *      tiroir: import("../coeur/panneaux.js").TiroirDePanneau},
 *    lignes: ?string[][], act: number, colonneSurlignee: ?number, aides: Set<string>, cle: string, compteurs: ?number[],
 *    voir: boolean, prefs: () => PreferencesDeNumeration,
 *    regler: (modification: (reglages: PreferencesDeNumeration) => unknown) => void, niveau: () => string,
 *    ent: () => number, dec: () => number, classes: () => boolean, materielPossible: () => boolean, mode: () => string,
 *    ouvrir: () => void, racine: () => HTMLElement, monterEnTete: (fenetre: HTMLElement) => void,
 *    bulles: () => {sur: string, texte: string}[], dessinerTiroir: (zone: HTMLElement) => void,
 *    colonnes: () => ColonneDeNumeration[], teteHtml: (colonnes: ColonneDeNumeration[]) => MorceauHtml,
 *    construire: () => void, rendreZone: () => void, surligner: (colonne: number) => void}} MembresDeNumeration */
/** Le tableau de numération entier, avec ses parties : le mode Matériel (son dessin, son glisser, ses échanges) et le
 *  mode Chiffres.
 *  @typedef {MembresDeNumeration & import("./numeration-materiel.js").MembresDuMateriel
 *    & import("./numeration-materiel-glisser.js").MembresDuGlisser
 *    & import("./numeration-materiel-animation.js").MembresDesEchanges
 *    & import("./numeration-chiffres.js").MembresDesChiffres} TableauDeNumeration */

/** Les deux modes de l'outil, en icônes dans l'en-tête. */
const MODES_NUM = [
  { id: "chiffres", icone: "nombres", nom: "Chiffres" },
  { id: "materiel", icone: "representation", nom: "Matériel" },
];
/** l'en-tête d'une classe de colonnes : « partie décimale », « classe des mille »… (le nom seul si elle a moins de trois
   colonnes)
 * @param {GroupeDeColonnes} groupe
 */
function enTeteDeClasse(groupe) {
  const estDecimale = groupe.classe === "dec",
    numeroDeClasse = /** @type {number} */ (groupe.classe); // sans emploi pour la partie décimale
  let nomDeLaClasse = "classe des " + NUM_CLASSES[numeroDeClasse];
  if (groupe.n < 3 && numeroDeClasse > 0) nomDeLaClasse = NUM_CLASSES[numeroDeClasse];
  if (estDecimale) nomDeLaClasse = "partie décimale";
  // une classe sur deux est teintée, pour distinguer les mille des unités
  let classe = numeroDeClasse % 2 ? "numerationClasseImpaire" : "";
  if (estDecimale) classe = "numerationClasseDecimale";
  return html`<th colspan="${groupe.n}" class="${classe}">${nomDeLaClasse}</th>`;
}
/** un exemple de nombre entier à placer, à la taille du tableau
 *  @param {number} nombreEntieres */
const exempleEntier = nombreEntieres => (nombreEntieres > 3 ? "4 507" : "35");
/** combien de chiffres avant la virgule : 2 en GS, sinon toutes les colonnes, parfois une de moins au-delà de trois
 *  @param {string} niveau
 *  @param {number} nombreEntieres */
function chiffresAvantLaVirgule(niveau, nombreEntieres) {
  if (niveau === "GS") return 2;
  const unDeMoins = nombreEntieres > 3 && Math.random() < 0.35;
  return Math.max(1, nombreEntieres - (unDeMoins ? 1 : 0));
}
/** Le tableau de numération (GS → CM2) : fenêtre, réglages et mode Chiffres ; le mode Matériel s'y ajoute depuis numeration-materiel.js. `Numeration.ouvrir()` ouvre sa fenêtre. */
const Numeration = /** @type {TableauDeNumeration} */ (
  /** @satisfies {MembresDeNumeration & ThisType<TableauDeNumeration>} */ ({
    /** Le mode Matériel est écrit dans outils/numeration-materiel.js : il ajoute ses membres ici, sans en remplacer un. */
    declarerPartie(partie) {
      for (const k of Object.keys(partie)) {
        if (Object.hasOwn(this, k))
          throw new Error(`Numeration.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
          /** @type {Record<string, unknown>} */ (partie)[k];
      }
    },
    /** Le corps de la fenêtre, posé à son ouverture : rien ne se dessine avant. */
    corps: /** @type {ElementDePage} */ (/** @type {unknown} */ (null)),
    /** les commandes de l'en-tête de la fenêtre ouverte (modes, tiroir) ; null quand elle est fermée */
    partiesFenetre: null,
    /** Les lignes du tableau : un tableau de chiffres (texte) par ligne, une case par colonne (sinon null). */
    lignes: null,
    /** Numéro de la ligne active. */
    act: 0,
    /** Numéro de la colonne surlignée (sinon null). */
    colonneSurlignee: null,
    /** Les aides sous le tableau qui sont révélées (lecture, unités, décomposition…). */
    aides: new Set(),
    /** Clé du niveau et des colonnes affichés : elle change quand il faut vider le tableau. */
    cle: "",
    /** Le mode Matériel : le nombre de blocs de chaque colonne (sinon null). */
    compteurs: null,
    /** Vrai quand le tableau montre la valeur du nombre. */
    voir: false,
    /** Les réglages du tableau : niveau, mode, couleurs, colonnes et décimales par niveau, classes. */
    prefs() {
      return {
        niveau: niveauxClasse()[0] || "CP",
        mode: "chiffres",
        couleurs: true,
        ent: {},
        dec: {},
        classes: {},
        .../** @type {PreferencesLues<PreferencesDeNumeration>} */ (Prefs.lire().numeration || {}),
      };
    },
    /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre.
     */
    regler(modification) {
      const reglages = this.prefs();
      modification(reglages);
      ecrireNumeration(reglages); // la section est commune : ceux des dizaines repartent tels quels
    },
    niveau() {
      const n = this.prefs().niveau;
      return NUM_NIV[n] ? n : "CP";
    },
    /** Le nombre de colonnes avant la virgule (1 à 12), selon le niveau et le réglage. */
    ent() {
      const preferences = this.prefs(),
        n = this.niveau();
      return Math.max(1, Math.min(12, preferences.ent[n] ?? NUM_NIV[n].ent));
    },
    /** Le nombre de colonnes après la virgule (0 à 3), selon le niveau et le réglage. */
    dec() {
      const preferences = this.prefs(),
        n = this.niveau();
      return Math.max(0, Math.min(3, preferences.dec[n] ?? NUM_NIV[n].dec));
    },
    /** Vrai quand les colonnes sont groupées en classes (unités, mille, millions). */
    classes() {
      const preferences = this.prefs(),
        n = this.niveau();
      return preferences.classes[n] ?? this.ent() >= 7;
    },
    materielPossible() {
      return this.ent() <= 4 && this.dec() === 0;
    },
    mode() {
      return this.prefs().mode === "materiel" && this.materielPossible() ? "materiel" : "chiffres";
    },
    /** Ouvre (ou ferme) la fenêtre du tableau de numération. */
    ouvrir() {
      Panneaux.basculer(
        "numeration",
        { titre: "Tableau de numération", icone: "numer", largeur: 70, h: 44, agrandir: true },
        corps => {
          this.corps = corps;
          corps.classList.add("numerationCorps");
          this.monterEnTete(/** @type {HTMLElement} */ (corps.closest(".panel")));
          this.construire();
        }
      );
    },
    /** La fenêtre (pour la capsule, qui est hors du corps) : les commandes l'appellent fenêtre ouverte. */
    racine() {
      return /** @type {HTMLElement} */ (this.corps?.closest(".panel") || null);
    },
    /** L'en-tête (charte § 14) : Chiffres et Matériel en icônes, la corbeille (vider), l'écrou du tiroir (niveau,
     *  colonnes, décimales, classes, couleurs), le « ? ». Monté une fois, à l'ouverture. @param {HTMLElement} fenetre la fenêtre */
    monterEnTete(fenetre) {
      const modes = Panneaux.modes(fenetre, MODES_NUM, this.mode(), id => {
        this.regler(reglages => (reglages.mode = id));
        this.construire();
      });
      Panneaux.commandes(
        fenetre,
        `<button type="button" class="boutonPictogramme danger" id="numerationVider" title="Vider le tableau" aria-label="Vider le tableau">${svg("corbeille")}</button>`
      );
      elementExige("#numerationVider", fenetre).onclick = () => {
        this.lignes = null;
        this.compteurs = null;
        this.voir = false;
        this.rendreZone();
      };
      const tiroir = Panneaux.tiroir(fenetre, {
        nom: "Réglages du tableau",
        construire: zone => this.dessinerTiroir(zone),
      });
      tiroir.element.dataset.tour = "numeration.reglages";
      Panneaux.aide(fenetre, () => this.bulles());
      this.partiesFenetre = { fenetre: fenetre, modes, tiroir };
      fenetre.addEventListener("fermeture", () => (this.partiesFenetre = null));
    },
    /** Les bulles du « ? » : une phrase par commande visible (celles du mode affiché). */
    bulles() {
      const mat = this.mode() === "materiel";
      return [
        {
          sur: ".panneauModes",
          texte:
            "Chiffres : écrire des nombres chiffre par chiffre. Matériel : cubes, barres et plaques à grouper par dix.",
        },
        {
          sur: ".boutonReglagesPanneau",
          texte: "Réglages : niveau (GS à CM2), colonnes, décimales, classes, couleurs.",
        },
        { sur: "#numerationVider", texte: "Vider le tableau." },
        {
          sur: "thead",
          texte: mat
            ? "Clic sur un titre : surligner la colonne."
            : "Clic dans une case, puis un chiffre au clavier. Clic sur un titre : surligner la colonne.",
        },
        {
          sur: ".numerationReserve",
          texte:
            "Glissez un bloc de la réserve dans une colonne, ou un clic : un de plus. Un bloc du tableau se glisse hors du tableau pour le retirer.",
        },
        {
          sur: ".numerationBarreDesAides",
          texte: "Révéler sous le tableau : lecture, unités, décomposition, matériel, monnaie…",
        },
        { sur: "#numerationChampNombre", texte: "Écrire un nombre, puis Entrée ou « Placer »." },
        { sur: "#numerationHasard", texte: mat ? "Un nombre au hasard, bien rangé." : "Un nombre au hasard." },
        { sur: "#numerationAjouter", texte: "Une ligne de plus, pour comparer ou ranger des nombres." },
        { sur: "#nmVr", texte: "Une collection en vrac : plus de 9 dans certaines colonnes." },
        { sur: "#nmTg", texte: "Faire tous les groupes de dix, un par un." },
      ];
    },
    /** le tiroir ⚙ : les réglages qui étaient au-dessus du tableau (article 0 : tous gardés)
     */
    dessinerTiroir(zone) {
      const preferences = this.prefs(),
        niveau = this.niveau(),
        pas = (/** @type {"ent" | "dec"} */ k, /** @type {string} */ n) =>
          html`<span class="pasApas"><button type="button" class="boutonPictogramme" data-pas="${k},-1" aria-label="${n} : une de moins" title="Une de \
moins">${svg("moins")}</button><b>${k === "ent" ? this.ent() : this.dec()}</b><button type="button" class="boutonPictogramme" data-pas="${k},1" aria-label="${n} : une de plus" \
  title="Une de \
plus">${svg("ajouter")}</button></span>`;
      // le tiroir : niveau, nombre de colonnes, cases d'affichage
      zone.innerHTML = html`<div class="titreDeGroupe">Niveau</div><div class="boutonsSegmentes numerationNiveaux">${NIVEAUX.map(
        choixNiveau =>
          html`<button type="button" class="btn${choixNiveau === niveau ? " on" : ""}" data-niv="${choixNiveau}">${choixNiveau}</button>`
      )}</div>
      <div class="titreDeGroupe">Colonnes avant la virgule</div>${pas("ent", "Colonnes")}
      <div class="titreDeGroupe">Décimales (après la virgule)</div>${pas("dec", "Décimales")}
      <div class="titreDeGroupe">Afficher</div>
      <label class="caseACocher"><input type="checkbox" id="numerationCaseClasses"${this.classes() ? html` checked` : ""}> classes (unités, mille, millions)</label>
      <label class="caseACocher"><input type="checkbox" id="numerationCaseCouleurs"${preferences.couleurs ? html` checked` : ""}> couleurs des colonnes</label>`;
      // chaque réglage changé reconstruit le tableau
      zone.querySelectorAll("[data-niv]").forEach(
        element =>
          (element.onclick = () => {
            this.regler(reglages => (reglages.niveau = /** @type {string} */ (element.dataset.niv)));
            this.construire();
          })
      );
      zone.querySelectorAll("[data-pas]").forEach(
        element =>
          (element.onclick = () => {
            const [k, sens] = /** @type {["ent" | "dec", string]} */ (
              /** @type {string} */ (element.dataset.pas).split(",")
            );
            this.regler(reglages => {
              reglages[k] = { ...reglages[k], [niveau]: (k === "ent" ? this.ent() : this.dec()) + +sens };
            });
            this.construire();
          })
      );
      elementExige("#numerationCaseClasses", zone).onchange = evenement => {
        this.regler(
          reglages =>
            (reglages.classes = {
              ...reglages.classes,
              [niveau]: /** @type {HTMLInputElement} */ (evenement.target).checked,
            })
        );
        this.construire();
      };
      elementExige("#numerationCaseCouleurs", zone).onchange = evenement => {
        this.regler(reglages => (reglages.couleurs = /** @type {HTMLInputElement} */ (evenement.target).checked));
        $(".numerationCadre", this.corps)?.classList.toggle(
          "numerationCouleurs",
          /** @type {HTMLInputElement} */ (evenement.target).checked
        );
      };
    },
    /* ---------- l'en-tête du tableau ---------- */
    colonnes() {
      const nombreEntieres = this.ent(),
        nombreDecimales = this.dec(),
        out = [];
      for (let i = 0; i < nombreEntieres; i++) {
        const rang = nombreEntieres - 1 - i;
        out.push({ rang: rang, k: ["u", "d", "c"][rang % 3], numeroClasse: Math.floor(rang / 3) });
      }
      for (let j = 1; j <= nombreDecimales; j++) out.push({ rang: -j, k: "x" });
      return out;
    },
    /** L'en-tête du tableau : groupes de colonnes (classes, partie entière et décimale) et titre de chaque colonne.
     */
    teteHtml(colonnes) {
      const avecClasses = this.classes(),
        nombreEntieres = this.ent(),
        nombreDecimales = this.dec();
      let lignesClasses = "";
      if (avecClasses) {
        /** @type {GroupeDeColonnes[]} */
        const groupesColonnes = [];
        colonnes.forEach(colonne => {
          const groupe = colonne.rang < 0 ? "dec" : /** @type {number} */ (colonne.numeroClasse);
          if (groupesColonnes.at(-1)?.classe === groupe) /** @type {GroupeDeColonnes} */ (groupesColonnes.at(-1)).n++;
          else groupesColonnes.push({ classe: groupe, n: 1 });
        });
        lignesClasses = html`<tr class="numerationClasses">${groupesColonnes.map(enTeteDeClasse)}</tr>`;
      } else if (nombreDecimales)
        lignesClasses = html`<tr class="numerationClasses"><th colspan="${nombreEntieres}" class="numerationClasseEntiere">partie entière</th><th colspan="${nombreDecimales}"
        class="numerationClasseDecimale">partie décimale</th></tr>`;
      const lignesRangs = html`<tr class="numerationRangs">${colonnes.map((colonne, i) => {
        let gros, nom;
        if (colonne.rang < 0) {
          gros = ["d", "c", "m"][-colonne.rang - 1];
          nom = NUM_DEC[-colonne.rang - 1];
        } else if (avecClasses) {
          gros = colonne.k;
          nom = ["unités", "dizaines", "centaines"][colonne.rang % 3];
        } else {
          gros = NUM_LETTRE[colonne.rang] || "";
          nom = NUM_RANGS[colonne.rang];
        }
        return html`<th data-rang-colonne="${colonne.k}" \
          class="${this.colonneSurlignee === i ? "numerationSurligne" : ""}${colonne.rang === 0 && nombreDecimales ? " virgule" : ""}" data-col="${i}" title="Clic : surligner cette \
colonne">${gros ? html`<b>${gros}</b>` : ""}<span>${nom}</span></th>`;
      })}</tr>`;
      return html`${lignesClasses}${lignesRangs}`;
    },
    /** Dessine toute la fenêtre ; vide le tableau si le niveau ou les colonnes ont changé. */
    construire() {
      const corps = this.corps;
      if (!corps?.isConnected) return;
      const preferences = this.prefs(),
        niveau = this.niveau(),
        mode = this.mode();
      const cle = [niveau, this.ent(), this.dec()].join("|");
      if (cle !== this.cle) {
        this.cle = cle;
        this.lignes = null;
        this.compteurs = null;
        this.colonneSurlignee = null;
      }
      corps.innerHTML = html`<div class="numerationCadre${preferences.couleurs ? " numerationCouleurs" : ""}"><div class="numerationZone" id="zoneDeNumeration"></div></div>`;
      if (this.partiesFenetre) {
        const possible = this.materielPossible(),
          boutonMateriel = /** @type {ElementDePage} */ (
            $('.panneauModes [data-mode="materiel"]', this.partiesFenetre.fenetre)
          );
        this.partiesFenetre.modes.choisir(mode);
        boutonMateriel.disabled = !possible;
        boutonMateriel.title = possible ? "Matériel" : "Matériel : jusqu'à 4 colonnes, sans décimales (réglages)";
        this.partiesFenetre.tiroir.rendre();
      }
      this.rendreZone();
    },
    rendreZone() {
      return this.mode() === "materiel" ? this.rendreMateriel() : this.rendreChiffres();
    },
    surligner(i) {
      this.colonneSurlignee = this.colonneSurlignee === i ? null : i;
      this.rendreZone();
    },
  })
);
declarerOutils({
  id: "numeration",
  rang: 130,
  nom: "Tableau de numération",
  icone: "numer",
  desc: "De la GS au CM2 : chiffres ou matériel",
  ouvrir: () => Numeration.ouvrir(),
});

export { exempleEntier, chiffresAvantLaVirgule, Numeration };
