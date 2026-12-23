/* Tableaux : blanc · lignes d'écriture (Seyès) · maths · opérations
   Un calque de dessin (stylo, gomme) sur chaque tableau ; les réglages
   (taille des lignes, bande numérique, colonnes…) sont mémorisés.
   Couche : fonctions (tableaux/) ; lit le cours double (eleves/).
   Données : lit et écrit les réglages des tableaux (prefs.tableau, par Tableau.regler, seul point d'écriture de cette
     section), la section « numeration » (ecrireNumeration) et les tableaux masqués (section « tableauxMasques »).
   Accroches : s'inscrit auprès des documents (Docs.declarerTableaux : ouvrir un tableau enregistré) ; émet
     « tableau:rendu » après chaque rendu ; écoute « ecriture:chargee » (la cursive arrive) ; s'inscrit comme vue «
     tab » ; les types déclarés ailleurs (Lecture, Opérations, Géométrie) passent par declarerType et
     declarerOnglet, les profils du cours double par declarerProfils (rituels/profils-niveaux.js ).
   Pourquoi ainsi : Tableau est écrit en plusieurs fichiers (declarerPartie) : le dock et ses actions (actions.js), les
     éléments posés, bulles et flèches du tableau blanc (blanc-*.js), le modèle des lignages (lignes-modele.js), le
     calque de dessin (tableaux-dessin.js) et l'impression (tableaux-impression.js). fond() et
     options() sont coupés en une fonction par tableau ; les profils du cours double s'inscrivent (declarerProfils) au
     lieu d'être importés de journee/. */
import { AideBulles } from "../coeur/aide-bulles.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html, imageIntegree } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { Docs } from "../documents/documents.js";
import { bullesTableau } from "./aide.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";

/* ----- Les formes de données des tableaux (décrites ici, leur module propriétaire) -----
   Les membres de Tableau sont écrits en plusieurs fichiers (declarerPartie) : chacun décrit les siens ; ce module décrit
   les membres d'ici (MembresDuTableau) et, des parties qui ne sont pas encore typées, ce que ce module et les autres
   emploient (MembresDesAutresParties). TableauEntier les réunit : c'est Tableau tel que tout le monde le voit, et le
   « this » de chaque partie typée. */
/** Le modèle écrit sur les lignes (tableaux/lignes-modele.js) : le texte de chaque ligne (par son numéro), la marge, les
 *  lettres en gris à repasser, la lettre montrée (pas, null : tout le modèle) ; texte : l'ancienne forme, une seule ligne.
 *  @typedef {{lignes?: Object<string, string>, marge?: Object<string, string>, texte?: string, gris?: boolean,
 *    pas?: number|null}} ModeleDesLignes */
/** Les réglages du tableau avec lignages : taille des lignes (rem, sans feuille), marge, feuille (« », A5, A4), réglure
 *  (clé de LIGNAGES), côté de la page d'un cahier ouvert, bulles d'aide, modèle écrit ; puis ce que rangent ses outils
 *  (tableaux/outils-lignes.js) : marques du Surligneur et de la Règle, interlignes remplis, lignes colorées des anciennes
 *  versions, passages de gomme, couleur de chaque outil, hauteur des bandes et du remplissage.
 *  @typedef {{taille: number, marge: boolean, feuille: string, lignage: string, cote: string, aide: boolean,
 *    modele?: ModeleDesLignes, bande?: string, remplirPar?: string, coulOutils?: Object<string, string>,
 *    marques?: import("./outils-lignes.js").Marque[], remplis?: Object<string, string>,
 *    couleursL?: Object<string, string>,
 *    effacements?: Object<string, import("./outils-lignes.js").Effacement[]>}} ReglagesDesLignes */
/** Les réglages de la Numération : bande numérique (debut, fin, pas), affichages, nombre posé rang par rang (unites, diz,
 *  cent, mill), nombre caché aux élèves ; puis ceux de la manipulation (éléments posés, zoom, formes de tracé, retour au
 *  déplacement, couleurs), l'aspect des éléments (dizaines.js) et l'encre.
 *  @typedef {{debut: number, fin: number, pas: number, centaines: boolean, quad: boolean, numeration: boolean,
 *    bande: boolean, boites: boolean, diz: number, unites: number, cent: number, mill: number, cacheNombre?: boolean,
 *    manip?: import("./manipulation.js").EtatManip, zoom?: number | string,
 *    selForme?: import("./manipulation.js").FormeDeTrace, paquetForme?: string,
 *    retourOutils?: Record<string, boolean>, garderCouleurs?: boolean, pinceau?: string,
 *    boitesStyle?: PreferencesLues<import("./dizaines.js").StyleBoites>, encre?: TraitEncre[]}} ReglagesDesMaths */
/** Les réglages des opérations : colonnes (2 à 4), signe, taille des cases (rem) et nombre d'opérations de l'ancien
 *  tableau ; puis ceux des opérations posées d'aujourd'hui (operations.js) et l'encre.
 *  @typedef {{colonnes: number, signe: string, nombre: number, encre?: TraitEncre[]}
 *    & import("./operations.js").OpsEnregistres & {taille: number}} ReglagesDesOps */
/** Un trait d'encre (coeur/encre-traits.js). @typedef {import("../coeur/encre-traits.js").TraitEncre} TraitEncre */
/** Les éléments posés d'un tableau (tableaux/blanc-elements.js). @typedef {import("./blanc-elements.js").ElementsPoses} ElementsPoses */
/** Les réglages des tableaux (prefs.tableau), valeurs par défaut ajoutées : le tableau affiché (type), les réglages de
 *  chacun, les éléments posés du tableau blanc (blanc) et du tableau avec lignages (lignesEl), la Lecture, la Géométrie,
 *  et l'ancienne place des réglages de Manipuler (voir oublierManipuler).
 *  @typedef {{type: string, lignes: ReglagesDesLignes, maths: ReglagesDesMaths, ops: ReglagesDesOps, couleursNum: string,
 *    blanc?: ElementsPoses, lignesEl?: ElementsPoses,
 *    lecture: import("./lecture.js").ReglagesDeLecture & {encre?: TraitEncre[]},
 *    geometrie: import("./geometrie.js").ReglagesGeometrie, manipuler?: object}} ReglagesDuTableau */
/** Les réglages de numération (section « numeration » des préférences) : rang le plus haut (u, d, c, m) et le rang que
 *  changent les chiffres tapés, les flèches ↑ ↓ et ← →.
 *  @typedef {{rang: string, chiffres: string, flechesHautBas: string, flechesGaucheDroite: string}} ReglagesNumeration */
/** Une action de la barre du haut (tableaux/actions.js). @typedef {import("./actions.js").ActionDuTableau} ActionDuTableau */
/** Un tableau déclaré ailleurs (Lecture, Opérations, Géométrie) : ce qui lui est propre. prefs : ses réglages, lus dans
 *  les préférences ; fond, options : son fond et sa barre d'options ; actions : ses boutons du haut ; touche : vrai si la
 *  touche est traitée.
 *  @typedef {{prefs?: (preferences: import("../coeur/preferences.js").PreferencesDeLaClasse) => object,
 *    fond?: (fond: HTMLElement, reglages: ReglagesDuTableau) => void,
 *    options?: (conteneur: HTMLElement, reglages: ReglagesDuTableau) => void,
 *    actions?: (reglages: ReglagesDuTableau) => ActionDuTableau[],
 *    touche?: (evenement: KeyboardEvent) => boolean}} TypeDeTableau */
/** Les profils de niveau du cours double (journee/cours-double.js) : le sélecteur de profil, son branchement, les
 *  réglages de numération d'un niveau.
 *  @typedef {{html: () => string, brancher: (conteneur: HTMLElement) => void,
 *    numeration: (niveau: string) => ?ReglagesNumeration}} ProfilsDuCoursDouble */
/** ↶ ↷ des tableaux (tableaux/historique.js) : ce que ce module en emploie.
 *  @typedef {{signaler: (type?: string) => void, avantTrait: (type: string) => void,
 *    marquerDessin: (type: string) => void}} HistoriqueDesTableaux */
/** Les mesures des lignes d'écriture (tableaux/lignes-modele.js) : hauteur d'une ligne, interligne (I), taille des
 *  lettres (F), décalage du haut, départ et largeur d'une ligne (W), nombre de lignes, base de la ligne i.
 *  @typedef {{hauteurLigne: number, I: number, F: number, off: number, departX: number, W: number, n: number,
 *    base: (i: number) => number}} GeometrieDesLignes */
/** Les chiffres d'un nombre, rang par rang. @typedef {{u: number, d: number, c: number, m: number, [rang: string]: number}} ChiffresParRang */
/** Un fichier de tableau (séance enregistrée, .tableau.json), une fois accepté par refusFichier : le tableau, ses
 *  réglages, son dessin (image intégrée), les cases écrites et les cases allumées de la bande numérique.
 *  @typedef {{type: string, prefs?: Object<string, unknown>, dessin?: string, cases?: (string|number)[],
 *    bande?: number[]}} FichierDeTableau */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{choisirOutilBlanc: (outil: string|null) => void, viderSelectionBlanc: () => void,
 *    selectionnerBlanc: (id: string) => void, retablir: (etat: Partial<TableauEntier>) => void,
 *    declarerPartie: (partie: object) => void, profils: ProfilsDuCoursDouble|null,
 *    declarerProfils: (profils: ProfilsDuCoursDouble) => void, historique: HistoriqueDesTableaux|null,
 *    declarerHistorique: (historique: HistoriqueDesTableaux) => void, outil: string, couleur: string,
 *    epaisseur: number, calques: Object<string, HTMLCanvasElement>, TYPES: Object<string, TypeDeTableau>,
 *    declarerType: (type: string, defaut: TypeDeTableau) => void,
 *    declarerOnglet: (type: string, nom: string, defaut?: object) => void, prefs: () => ReglagesDuTableau,
 *    oublierManipuler: () => void, regler: (modifier: (reglages: ReglagesDuTableau) => void) => void,
 *    reglerSeance: (seance: FichierDeTableau) => void,
 *    toucheDizaines: (evenement: KeyboardEvent) => boolean, ouvrir: (type?: string) => void,
 *    choisirTableaux: () => Promise<void>, TEXTES_LIBRES: Set<string>, refusFichier: (data: unknown) => string,
 *    rendre: () => void, rendreVue: () => void, _rsF?: ReturnType<typeof setTimeout>, retirerBarreLecture: () => void,
 *    fond: (reglages: ReglagesDuTableau) => void, options: (reglages: ReglagesDuTableau) => void}} MembresDuTableau */
/** Ce que d'autres modules posent sur Tableau sans que ce soit une partie déclarée : le souvenir de Manipuler
 *  (outils/manipuler.js, par retablir).
 *  @typedef {{_manipInterne?: boolean}} MembresDesAutresParties */
/** Un élément posé (tableaux/blanc-elements.js). @typedef {import("./blanc-elements.js").ElementPose} ElementPose */
/** Tout Tableau, tel que les autres modules le voient : ses membres d'ici, ceux des parties typées (feuille, anciennes
 *  opérations, séances, actions, dock et ses gestes, aides des opérations, éléments posés et leur geste) et ce qui est employé des autres parties.
 *  @typedef {MembresDuTableau & import("./tableaux-feuille.js").MembresDeLaFeuille
 *    & import("./tableaux-anciennes-operations.js").MembresDesAnciennesOperations
 *    & import("./tableaux-seances.js").MembresDesSeances & import("./actions.js").MembresDesActions
 *    & import("./actions-dock.js").MembresDuDock & import("./actions-dock-gestes.js").MembresDesGestesDuDock
 *    & import("./actions-operations.js").MembresDesOperations
 *    & import("./blanc-elements.js").MembresDesElements
 *    & import("./blanc-elements-gestes.js").MembresDesGestesDesElements
 *    & import("./tableaux-impression.js").MembresDeLImpression
 *    & import("./lignes-modele.js").MembresDuModeleDesLignes
 *    & import("./tableau-numeration.js").MembresDeLaNumeration
 *    & import("./tableaux-dessin.js").MembresDuDessinDuTableau
 *    & import("./blanc-bulles.js").MembresDesBulles
 *    & import("./blanc-fleches.js").MembresDesFleches & MembresDesAutresParties} TableauEntier */

/** Les réglages par défaut de chaque tableau (un tableau déclaré ailleurs y ajoute les siens : declarerOnglet ; la
 *  Géométrie complète les siens par declarerType). */
const TAB_DEFAUT = /** @type {ReglagesDuTableau} */ ({
  type: "blanc",
  lignes: { taille: 6, marge: true, feuille: "", lignage: "seyes2", cote: "droite", aide: true },
  maths: {
    debut: 0,
    fin: 20,
    pas: 1,
    centaines: false,
    quad: false,
    numeration: true,
    bande: true,
    boites: true,
    diz: 2,
    unites: 0,
    cent: 0,
    mill: 0,
  },
  ops: { colonnes: 2, signe: "+", taille: 5.5, nombre: 2 },
  couleursNum: "classique",
});
/** Les cases d'un fichier de tableau : une liste de textes ou de nombres, pas trop longue. @param {unknown} cases */
const casesValides = cases =>
  Array.isArray(cases) && cases.length <= 5000 && cases.every(valeur => ["string", "number"].includes(typeof valeur));
/** La bande numérique d'un fichier de tableau : une liste de nombres entiers, pas trop longue. @param {unknown} bande */
const bandeValide = bande => Array.isArray(bande) && bande.length <= 5000 && bande.every(i => Number.isInteger(i));
/* un texte d'un fichier de tableau : une image doit être intégrée, un texte écrit peut tout contenir (il sera échappé),
   un réglage ne doit rien contenir qui sorte d'un attribut ; rend la raison du refus, ou "" */
/** @param {string} valeur @param {string[]} cles le chemin du réglage (« prefs », puis ses clés)
 *  @param {Set<string>} textesLibres @param {RegExp} mauvais @returns {string} */
function refusDUnTexte(valeur, cles, textesLibres, mauvais) {
  const k = cles.at(-1);
  if (k === "src" || k === "dessin") return valeur && !imageIntegree(valeur) ? "image non valide" : "";
  if (cles.some(cle => textesLibres.has(cle))) return valeur.length > 200000 ? "texte trop long" : "";
  return mauvais.test(valeur) ? `valeur non valide (${cles.slice(1).join(" › ")})` : "";
}
/** Un nom de réglage qui toucherait aux objets du navigateur, ou qui sortirait d'un attribut.
 *  @param {string} k @param {RegExp} mauvais */
const nomDeReglageInterdit = (k, mauvais) =>
  k === "__proto__" || k === "constructor" || k === "prototype" || mauvais.test(k);
/** Couleurs des rangs (u, d, c, m) du tableau de numération : classiques ou Montessori.
 *  @type {Object<string, {u: string, d: string, c: string, m: string, nom: string}>} */
const COULEURS_NUM = {
  classique: {
    u: COULEURS_TABLEAUX.bleu,
    d: COULEURS_TABLEAUX.rouge,
    c: COULEURS_TABLEAUX.vert,
    m: COULEURS_TABLEAUX.violet,
    nom: "U bleu · D rouge · C vert · M violet",
  },
  montessori: {
    u: COULEURS_TABLEAUX.vert,
    d: COULEURS_TABLEAUX.bleu,
    c: COULEURS_TABLEAUX.rouge,
    m: "#1f7a43",
    nom: "U vert · D bleu · C rouge · M vert foncé",
  },
};
/** rangs du tableau Numération (réglage : jusqu'aux dizaines, centaines ou milliers) et touches associées
 *  @type {Object<string, {nom: string, singulier: string, valeur: number}>} */
const RANGS = {
  u: { nom: "unités", singulier: "unité", valeur: 1 },
  d: { nom: "dizaines", singulier: "dizaine", valeur: 10 },
  c: { nom: "centaines", singulier: "centaine", valeur: 100 },
  m: { nom: "milliers", singulier: "millier", valeur: 1000 },
};
/** Les rangs dans l'ordre, des unités aux milliers. */
const ORDRE_R = ["u", "d", "c", "m"];
/** Réglages de numération par défaut : jusqu'aux dizaines (CP), chaque touche agit sur les dizaines ou les unités.
 *  @type {ReglagesNumeration} */
const NUM_DEFAUT = { rang: "d", chiffres: "d", flechesHautBas: "d", flechesGaucheDroite: "u" };
/** Les réglages de numération (rang le plus haut, touches des chiffres, des flèches), bornés au rang choisi.
 *  @returns {ReglagesNumeration} */
function reglagesNumeration() {
  /** @type {ReglagesNumeration & Object<string, string>} */
  const reglages = { ...NUM_DEFAUT, ...(Prefs.lire().numeration || {}) },
    iMax = ORDRE_R.indexOf(reglages.rang);
  for (const k of ["chiffres", "flechesHautBas", "flechesGaucheDroite"])
    if (ORDRE_R.indexOf(reglages[k]) > iMax) reglages[k] = reglages.rang;
  return reglages;
}
/** Les réglages de numération (tableau des dizaines, outil Numération, profils du cours double) : seul point d'écriture
 *  de la section « numeration » des préférences. @param {Partial<ReglagesNumeration>} reglages
 *  la section entière, avec ce que l'outil Numération y garde */
function ecrireNumeration(reglages) {
  Prefs.ecrire({ numeration: reglages });
}
/** Les rangs montrés au niveau choisi (CP : u, d ; CE1 : jusqu'aux centaines ; CE2 : jusqu'aux milliers). @returns {string[]} */
const rangsActifs = () => ORDRE_R.slice(0, ORDRE_R.indexOf(reglagesNumeration().rang) + 1);
/** degrés du zoom des tableaux (Numération : taille des éléments ; Géométrie : la vue), commandes − 100 % + du dock */
const ZOOMS_TAB = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
/** Supports du tableau avec lignages : cahier A5, feuille A4 (dimensions en mm).
 *  @type {Object<string, {nom: string, w: number, h: number}>} */
const FEUILLES = { A5: { nom: "Cahier A5", w: 148, h: 210 }, A4: { nom: "Feuille A4", w: 210, h: 297 } };
/** Les tableaux et leur nom d'onglet (les types déclarés ailleurs s'y ajoutent par Tableau.declarerOnglet).
 *  @type {Object<string, string>} */
const TYPES_TAB = {
  blanc: "Tableau blanc",
  lignes: "Tableau avec lignages",
  maths: "Numération",
  ops: "Opérations",
  geometrie: "Géométrie",
};

/** Les tableaux : réglages, rendu de la vue, fond et options de chaque tableau, nombre de la Numération, fichiers de tableau.
 *  Vu de partout comme TableauEntier (avec ses parties) ; « satisfies » vérifie les membres écrits ici, et leur « this »
 *  est le tableau entier. */
const Tableau = /** @type {TableauEntier} */ (
  /** @satisfies {MembresDuTableau & ThisType<TableauEntier>} */ ({
    /** L'outil du tableau blanc (« fleche », null…). */
    choisirOutilBlanc(outil) {
      this.outilBlanc = outil;
    },
    /** Vide la sélection du tableau blanc. */
    viderSelectionBlanc() {
      this.blancSel.clear();
    },
    /** Ajoute un élément posé à la sélection du tableau blanc. */
    selectionnerBlanc(id) {
      this.blancSel.add(id);
    },
    /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
     *  lieu d'écrire dans l'objet (chacun chez soi). */
    retablir(etat) {
      Object.assign(this, etat);
    },
    /** Une partie de Tableau écrite dans un autre module (tableaux/actions.js) y ajoute ses membres ; elle ne peut pas en remplacer un
     *  (avant, ces modules faisaient Object.assign(Tableau, …)). Les membres sont copiés un par un, sans les décrire : chaque
     *  partie décrit les siens (TableauEntier). */
    declarerPartie(partie) {
      for (const k of Object.keys(partie)) {
        if (Object.hasOwn(this, k))
          throw new Error(`Tableau.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Object<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
          /** @type {Object<string, unknown>} */ (partie)[k];
      }
    },
    /* Le cours double (journee/cours-double.js) donne ses profils de niveau à la Numération : le sélecteur de profil des
     options et les réglages de numération de chaque niveau (avant, ce module importait journee/). */
    profils: null,
    /** Les profils du cours double s'inscrivent ici. */
    declarerProfils(profils) {
      this.profils = profils;
    },
    /* ↶ ↷ (tableaux/historique.js) s'inscrit ici : chaque réglage enregistré est un geste possible, une séance ouverte
     s'annule comme un geste (avant, ce module importait historique.js). */
    historique: null,
    /** L'historique des tableaux s'inscrit ici. */
    declarerHistorique(h) {
      this.historique = h;
    },
    outil: "main",
    couleur: COULEURS_TABLEAUX.encre,
    epaisseur: 6,
    calques: {},
    /* Types de tableau fournis par d'autres modules (lecture, opérations). Chacun déclare ce qui lui est
     propre au lieu de redéfinir les fonctions du tableau : prefs(p) → ses réglages, fond(zone, t), options(zone, t),
     actions(t) → ses boutons, touche(ev) → vrai si la touche est traitée. */
    TYPES: {},
    declarerType(type, defaut) {
      this.TYPES[type] = defaut;
    },
    /** Un type de tableau déclaré ailleurs (lecture, opérations) donne son nom d'onglet et ses réglages par défaut
     *  (avant, il écrivait dans TYPES_TAB et TAB_DEFAUT). */
    declarerOnglet(type, nom, defaut) {
      TYPES_TAB[type] = nom;
      if (defaut) /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (TAB_DEFAUT))[type] = defaut;
    },
    /** Les réglages du tableau, avec les valeurs par défaut ajoutées. */
    prefs() {
      const prefs = Prefs.lire();
      const reglages = { ...TAB_DEFAUT, ...(prefs.tableau || {}) };
      reglages.lignes = { ...TAB_DEFAUT.lignes, ...(prefs.tableau?.lignes || {}) };
      reglages.maths = { ...TAB_DEFAUT.maths, ...(prefs.tableau?.maths || {}) };
      reglages.ops = { ...TAB_DEFAUT.ops, ...(prefs.tableau?.ops || {}) };
      for (const [k, type] of Object.entries(this.TYPES))
        if (type.prefs)
          /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (reglages))[k] = type.prefs(prefs);
      if (!TYPES_TAB[reglages.type]) reglages.type = "blanc"; // un tableau retiré depuis (les Échecs, devenus une appli du Store le 11 novembre 2026)
      return reglages;
    },
    /** Les réglages de Manipuler étaient rangés dans ceux du tableau (prefs.tableau.manipuler) : retirés de là quand
     *  Manipuler enregistre les siens (outils/manipuler.js). Sans geste d'annulation (ce n'est pas un réglage du tableau). */
    oublierManipuler() {
      const reglages = Prefs.lire().tableau;
      if (!reglages?.manipuler) return;
      const reste = { ...reglages };
      delete reste.manipuler;
      Prefs.ecrire({ tableau: reste });
    },
    /** Les réglages d'une séance rouverte remplacent ceux du tableau (tableaux-seances.js) ; écrits ici, seul module qui
     *  écrit la section « tableau » des préférences. Sans signal à ↶ ↷ : la séance s'annule par son dessin. */
    reglerSeance(seance) {
      Prefs.ecrire({ tableau: { ...this.prefs(), ...seance.prefs, type: seance.type } });
    },
    /* chaque réglage enregistré est un geste possible pour ↶ ↷ (tableaux/historique.js) */
    regler(modifier) {
      const reglages = this.prefs();
      modifier(reglages);
      Prefs.ecrire({ tableau: reglages });
      this.historique?.signaler();
    },
    /* clavier, selon les réglages : chiffres → un rang ; ↑ ↓ → un rang ; ← → → un rang · 1 puis 0 rapidement = 10 (rang le plus haut) ·
     Suppr : retirer les éléments sélectionnés, sinon tout effacer */
    toucheDizaines(evenement) {
      const reglages = this.prefs(),
        type = this.TYPES[reglages.type];
      if (type?.touche) return type.touche(evenement);
      /* Tableau blanc : Échap vide la sélection (ou pose l'outil Flèches), Suppr ou ← efface retire les objets sélectionnés */
      if (reglages.type === "blanc") {
        if (evenement.key === "Escape" && (this.blancSel.size || this.outilBlanc)) {
          this.blancSel.clear();
          this.outilBlanc = null;
          this.fond(reglages);
          this.outils();
          return true;
        }
        if (["Delete", "Backspace"].includes(evenement.key) && this.blancSel.size) {
          this.retirerSelection();
          return true;
        }
        return false;
      }
      if (reglages.type !== "maths") return false;
      return this.toucheNumeration(evenement);
    },
    ouvrir(type) {
      if (type) this.regler(reglages => (reglages.type = type));
      afficherVue("tab");
    },
    /* ----- tableaux affichés, état des cases, restauration d'une page enregistrée ----- */
    async choisirTableaux() {
      const masques = Prefs.lire().tableauxMasques || [];
      const reponse = await Dialogue.ouvrir(
        `<h3>Tableaux affichés</h3><p class="small">Cochez les tableaux à montrer en haut de l'écran Tableau. Un tableau décoché reste disponible : il suffit de le recocher ici.</p>
      <div class="listeReglagesOutils">${Object.entries(TYPES_TAB)
        .map(
          ([cle, valeur]) =>
            `<label class="ligneOutil"><input type="checkbox" \
              data-tableau-masque="${cle}"${masques.includes(cle) ? "" : " checked"}><span class="texteReglageOutil"><b>${esc(valeur)}</b></span></label>`
        )
        .join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
        (/** @type {HTMLElement} */ dialogue, /** @type {(reponse: string[]|null) => void} */ fermer) => {
          elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
          elementExige("[data-ok]", dialogue).onclick = () =>
            fermer(
              [.../** @type {NodeListOf<HTMLInputElement>} */ (dialogue.querySelectorAll("[data-tableau-masque]"))]
                .filter(caseCochee => !caseCochee.checked)
                .map(caseCochee => /** @type {string} */ (caseCochee.dataset.tableauMasque))
            );
        }
      );
      if (!reponse) return;
      if (reponse.length >= Object.keys(TYPES_TAB).length) return toast("Gardez au moins un tableau affiché.", "warn");
      Prefs.ecrire({ tableauxMasques: reponse });
      if (reponse.includes(this.prefs().type))
        this.regler(x => (x.type = /** @type {string} */ (Object.keys(TYPES_TAB).find(cle => !reponse.includes(cle)))));
      this.rendre();
    },
    /* Un fichier de tableau (séance, .tableau.json d'Explorer ou des Documents) peut venir d'un collègue : avant de l'ouvrir,
     on refuse ce qui pourrait sortir d'un attribut ou d'une balise à l'affichage. Les textes écrits (bulles, étiquettes,
     modèle d'écriture, texte de la Lecture, noms, chemin du document lu) gardent tous leurs caractères : ils sont échappés
     à l'affichage. Les images doivent être intégrées (imageIntegree, coeur/temps.js). Tout autre texte (réglages,
     couleurs, identifiants) ne peut contenir ni < > " ` ni de quoi charger une adresse en CSS. Taille et profondeur
     bornées. Rend la raison du refus, ou "" si le fichier peut être ouvert. Test : tests/fichiers_pieges.py. */
    TEXTES_LIBRES: new Set(["txt", "texte", "nom", "modele", "source"]),
    /** Dit pourquoi un fichier de tableau est refusé (rien s'il est bon). */
    refusFichier(data) {
      /** Un objet ordinaire (ni liste, ni null). @param {unknown} valeur @returns {valeur is Object<string, unknown>} */
      const objet = valeur => !!valeur && typeof valeur === "object" && !Array.isArray(valeur);
      if (!objet(data)) return "ce n'est pas un tableau";
      if (!TYPES_TAB[/** @type {string} */ (data.type)]) return "type de tableau inconnu";
      if (data.prefs != null && !objet(data.prefs)) return "réglages illisibles";
      if (data.dessin != null && !imageIntegree(data.dessin)) return "dessin non valide";
      if (data.cases != null && !casesValides(data.cases)) return "cases non valides";
      if (data.bande != null && !bandeValide(data.bande)) return "bande non valide";
      const MAUVAIS = /[<>"`]|url\s*\(|image-set\s*\(|expression\s*\(|javascript\s*:/i;
      let n = 0;
      /** Vérifie une valeur du fichier : refuse les textes trop longs et les formes inattendues.
       *  @param {unknown} valeur @param {string[]} cles son chemin dans le fichier @returns {string} */
      const voir = (valeur, cles) => {
        if (++n > 200000 || cles.length > 16) return "fichier trop gros";
        if (valeur === null || typeof valeur === "boolean") return "";
        if (typeof valeur === "number") return Number.isFinite(valeur) ? "" : "nombre non valide";
        if (typeof valeur === "string") return refusDUnTexte(valeur, cles, this.TEXTES_LIBRES, MAUVAIS);
        if (typeof valeur !== "object") return "valeur non valide";
        for (const [k, reglage] of Object.entries(valeur)) {
          if (nomDeReglageInterdit(k, MAUVAIS)) return "nom de réglage non valide";
          const resultat = voir(reglage, [...cles, k]);
          if (resultat) return resultat;
        }
        return "";
      };
      return voir(data.prefs ?? {}, ["prefs"]);
    },
    rendre() {
      this.rendreVue();
      Crochets.annoncer("tableau:rendu");
    }, // barre des pages, onglets sur deux rangées
    rendreVue() {
      const boutonVue = /** @type {HTMLElement} */ ($("#vueDesTableaux"));
      if (boutonVue.classList.contains("hidden")) return;
      const reglages = this.prefs();
      const onglets = Object.entries(TYPES_TAB)
        .filter(([cle]) => cle === reglages.type || !(Prefs.lire().tableauxMasques || []).includes(cle))
        .map(
          ([cle, valeur]) =>
            html`<button class="btn${reglages.type === cle ? " on" : ""}" data-onglet-tableau="${cle}">${valeur}</button>`
        );
      boutonVue.innerHTML = html`<div class="barreDesTableaux">
        <div class="ongletsDeLaBarre">${onglets}<button class="btn rouageDesTableaux"
          id="boutonChoixDesTableaux" title="Choisir les tableaux affichés">${svg("rouage")}</button><button type="button" class="btn aideDesTableaux" id="boutonAideDuTableau"
            title="Aide : une bulle par commande"
          aria-label="Aide" aria-pressed="false"></button></div>
        <div class="optionsDuTableau" id="zoneOptionsDuTableau"></div>
      </div>
      <div class="tableauZone" id="tableauZone"><div class="fondDuTableau" id="surfaceDuTableau"></div></div>
      <div class="dockOutils dockDesTableaux" id="dockDesOutils" role="toolbar" aria-label="Outils du tableau"></div><button type="button" class="languetteDeDock" id="languetteDuDock"
        aria-controls="dockDesOutils"
        aria-expanded="false"
        aria-label="Afficher les outils du tableau" title="Les outils de ce tableau"></button>`;
      /* le dock et sa lèvre vivent hors de la vue (directement dans la page) : ils restent collés au bas de l'écran,
       même pendant l'animation d'apparition de la vue */
      document.querySelectorAll("body > #dockDesOutils, body > #languetteDuDock").forEach(element => element.remove());
      /* Au clavier, la lèvre ouvre le dock puis Tab entre dans ses outils. */
      document.body.append(
        /** @type {HTMLElement} */ ($("#languetteDuDock", boutonVue)),
        /** @type {HTMLElement} */ ($("#dockDesOutils", boutonVue))
      );
      /** @type {NodeListOf<HTMLElement>} */ (boutonVue.querySelectorAll("[data-onglet-tableau]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            this.regler(x => (x.type = /** @type {string} */ (bouton.dataset.ongletTableau)));
            this.rendre();
          })
      );
      elementExige("#boutonChoixDesTableaux", boutonVue).onclick = () => this.choisirTableaux();
      elementExige("#boutonAideDuTableau", boutonVue).onclick = () =>
        elementExige("#boutonAideDuTableau").setAttribute(
          "aria-pressed",
          String(AideBulles.basculer(boutonVue, bullesTableau(this.prefs().type)))
        );
      if (!boutonVue.dataset.aide) {
        boutonVue.dataset.aide = "1";
        boutonVue.addEventListener("aide:retiree", () =>
          $("#boutonAideDuTableau")?.setAttribute("aria-pressed", "false")
        );
      }
      this.fond(reglages);
      this.options(reglages);
      this.outils();
      this.calque(reglages.type);
    },
    /* la barre de lecture (page, sommaire) n'appartient qu'au tableau Lecture : son type la remet */
    retirerBarreLecture() {
      const zone = $("#tableauZone");
      zone?.querySelector(".lectureNavigation")?.remove();
      zone?.querySelector(".lectureSommaireListe")?.remove();
      zone?.classList.remove("sommaireOuvert");
    },
    /* ----- fonds ----- */
    fond(reglages) {
      this.retirerBarreLecture();
      const fond = /** @type {HTMLElement} */ ($("#surfaceDuTableau"));
      fond.className = "fondDuTableau";
      fond.dataset.typeTableau = reglages.type; // les feuilles le lisent : [data-type-tableau="lignes"]
      fond.replaceChildren();
      if (reglages.type !== "lignes") {
        fond.removeAttribute("style");
        $("#tableauZone")?.classList.remove("avecFeuille");
      }
      /* couleurs des rangs (en-têtes et chiffres du tableau de numération) : posées APRÈS le nettoyage du style,
       sinon le tableau s'affiche en noir et blanc, sans titres de colonnes */
      const couleurs = COULEURS_NUM[reglages.couleursNum] || COULEURS_NUM.classique;
      for (const rang of /** @type {const} */ (["u", "d", "c", "m"]))
        fond.style.setProperty("--c" + rang, couleurs[rang]);
      if (reglages.type === "lignes") this.fondLignes(reglages, fond);
      if (reglages.type === "maths") this.fondMaths(reglages, fond);
      if (reglages.type === "ops") this.fondOps(reglages, fond);
      /** @type {NodeListOf<HTMLInputElement>} */ (fond.querySelectorAll("input.celluleNombre")).forEach(i =>
        i.addEventListener("focus", () => i.select())
      );
      /* éléments posés, lignages, cache et pointeur (tableaux/actions.js) */
      this.flashCache = false;
      if (reglages.type === "blanc" || reglages.type === "lignes") this.rendreElements(reglages, fond);
      if (reglages.type === "lignes") {
        requestAnimationFrame(() => this.rendreModele(reglages, fond));
        fond.onclick = evenement => this.cliquerLignes(/** @type {EvenementSur<Element, PointerEvent>} */ (evenement));
      } else fond.onclick = null;
      this.majCache();
      this.majPointeur();
      this.majRideau();
      this.TYPES[reglages.type]?.fond?.(fond, reglages);
    },
    /** Remplit la barre d'options selon l'écran choisi. */
    options(reglages) {
      const conteneur = /** @type {HTMLElement} */ ($("#zoneOptionsDuTableau"));
      conteneur.replaceChildren();
      if (reglages.type === "blanc") this.optionsBlanc(conteneur, reglages);
      if (reglages.type === "lignes") this.optionsLignes(conteneur, reglages);
      if (reglages.type === "maths") this.optionsMaths(conteneur, reglages);
      if (reglages.type === "ops") this.optionsOps(conteneur, reglages);
      this.TYPES[reglages.type]?.options?.(conteneur, reglages);
    },
  })
);

/* la feuille de cahier suit la taille de la fenêtre */
addEventListener("resize", () => {
  clearTimeout(Tableau._rsF);
  Tableau._rsF = setTimeout(() => {
    const reglages = Tableau.prefs();
    if (vue === "tab" && reglages.type === "lignes" && reglages.lignes.feuille) Tableau.fond(reglages);
  }, 200);
});

declarerVue("tab", { rendre: () => Tableau.rendre(), suitLaLargeur: true });

/* la police cursive vient d'arriver (coeur/ecriture-cursive.js) : le tableau blanc ou à lignages se redessine avec elle */
Crochets.sur("ecriture:chargee", () => {
  if (
    vue === "tab" &&
    ["blanc", "lignes"].includes(Tableau.prefs().type) &&
    !document.querySelector(".tableauEdit,.tableauBulleSaisie")
  )
    Tableau.fond(Tableau.prefs());
});

/* un tableau enregistré (.tableau.json) ouvert depuis le panneau Documents : inscription */
Docs.declarerTableaux({ restaurer: data => Tableau.restaurer(data) });

export {
  COULEURS_NUM,
  RANGS,
  ORDRE_R,
  NUM_DEFAUT,
  reglagesNumeration,
  ecrireNumeration,
  rangsActifs,
  ZOOMS_TAB,
  FEUILLES,
  TYPES_TAB,
  Tableau,
};
