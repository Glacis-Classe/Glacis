/* Numération, plusieurs nombres dans le même tableau (trois au plus) : leur liste, celui qu'on règle (le nombre actif), en
   ajouter un, en retirer un, et ce qu'on fait d'eux. Ils partagent d'abord le même fond, chacun à sa couleur : on peut les
   réunir pour les additionner. « Comparer » les sépare en couloirs. La réponse est cachée, puis montrée.
   Avec un seul nombre, rien ne change : ni l'écran, ni ce qui est enregistré.
   Couche : fonctions (tableaux/).
   Données : lit et écrit, par Tableau.regler, prefs.tableau.maths : unites, diz, cent et mill (le premier nombre),
     nombresEnPlus (les suivants), nombreActif, actionDesNombres, reponseMontree.
   Accroches : aucune.
   Pourquoi ainsi : le premier nombre garde ses quatre champs d'origine : une séance déjà enregistrée s'ouvre telle quelle, et
     une ancienne version de Glacis relit encore le premier nombre. Tout ce qui agit sur « le nombre » (bande, clavier,
     boutons, saisie) agit sur le nombre actif. Membres ajoutés à Tableau par declarerPartie. */
import { AspectBoites } from "./dizaines.js";
import { Manip } from "./manipulation.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./tableaux.js").ReglagesDesMaths} ReglagesDesMaths */
/** Ce qu'on fait des nombres posés : rien encore (côte à côte sur le même fond), les réunir, ou les comparer.
 *  @typedef {"" | "comparer" | "reunir"} ActionDesNombres */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{nombres: () => number[], nombreActif: () => number, plusieursNombres: () => boolean,
 *    enCouloirs: () => boolean, surFondCommun: () => boolean, nombresReunis: () => boolean,
 *    sommeDesNombres: () => number, actionDesNombres: () => ActionDesNombres,
 *    reponseMontree: () => boolean, enregistrerLesNombres: (nombres: number[]) => void,
 *    poserNombres: (nombres: number[]) => void, bornerLesNombres: () => void, choisirNombre: (place: number) => void,
 *    ajouterNombre: (valeur?: number) => void, retirerNombre: (place: number) => void,
 *    changerLesNombres: (nombres: number[], actif: number) => void,
 *    choisirActionDesNombres: (action: ActionDesNombres) => void, reunirLesNombres: () => void,
 *    montrerLaReponse: () => void}} MembresDesNombres */

/** Trois nombres au plus : autant que de lignes dans le tableau de numération. */
const NOMBRES_AU_PLUS = 3;

/** Un nombre lu dans les réglages (ou un fichier reçu), entier, entre zéro et le plus grand du niveau.
 *  @param {unknown} valeur @param {number} max @returns {number} */
const nombreBorne = (valeur, max) => Math.max(0, Math.min(max, Math.floor(Number(valeur)) || 0));

/** Oublie ce qui ne sert qu'à plusieurs nombres : avec un seul, les réglages sont ceux de toujours.
 *  @param {ReglagesDesMaths} maths */
function oublierLesAutresNombres(maths) {
  delete maths.nombresEnPlus;
  delete maths.nombreActif;
  delete maths.actionDesNombres;
}

/** Plusieurs nombres dans la Numération (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesNombres & ThisType<TableauEntier>} */ ({
    /** Tous les nombres posés, dans l'ordre des lignes du tableau. */
    nombres() {
      const maths = this.prefs().maths,
        premier = (maths.mill || 0) * 1000 + (maths.cent || 0) * 100 + (maths.diz || 0) * 10 + (maths.unites || 0),
        autres = Array.isArray(maths.nombresEnPlus) ? maths.nombresEnPlus.slice(0, NOMBRES_AU_PLUS - 1) : [];
      return [premier, ...autres.map(valeur => nombreBorne(valeur, this.maxNombre()))];
    },
    /** La place (0, 1 ou 2) du nombre que règlent la bande, le clavier et les boutons. */
    nombreActif() {
      return nombreBorne(this.prefs().maths.nombreActif, this.nombres().length - 1);
    },
    plusieursNombres() {
      return this.nombres().length > 1;
    },
    /** Vrai si chaque nombre a son couloir : pour les comparer. */
    enCouloirs() {
      return this.actionDesNombres() === "comparer";
    },
    /** Vrai si plusieurs nombres partagent le même fond, réunis ou non : pour les additionner. */
    surFondCommun() {
      return this.plusieursNombres() && !this.enCouloirs();
    },
    /** Vrai si « Réunir » a mis les dizaines avec les dizaines et les unités avec les unités. */
    nombresReunis() {
      return this.actionDesNombres() === "reunir";
    },
    sommeDesNombres() {
      return this.nombres().reduce((somme, nombre) => somme + nombre, 0);
    },
    actionDesNombres() {
      const action = this.prefs().maths.actionDesNombres;
      return this.plusieursNombres() && (action === "comparer" || action === "reunir") ? action : "";
    },
    reponseMontree() {
      return !!this.prefs().maths.reponseMontree && this.plusieursNombres();
    },
    /** Enregistre les nombres ; s'ils changent, la réponse déjà montrée (signe, somme) se cache : elle ne vaut plus. */
    enregistrerLesNombres(nombres) {
      const [premier, ...autres] = nombres.slice(0, NOMBRES_AU_PLUS),
        parRang = this.chiffres(premier),
        inchanges = nombres.join() === this.nombres().join();
      this.regler(reglages => {
        const maths = reglages.maths;
        maths.unites = parRang.u;
        maths.diz = parRang.d;
        maths.cent = parRang.c;
        maths.mill = parRang.m;
        if (autres.length) maths.nombresEnPlus = autres.map(valeur => nombreBorne(valeur, this.maxNombre()));
        else oublierLesAutresNombres(maths);
        if (!inchanges) delete maths.reponseMontree;
      });
    },
    /** Pose tous les nombres et met l'écran à jour (leur nombre ne change pas : voir changerLesNombres). */
    poserNombres(nombres) {
      this.enregistrerLesNombres(nombres);
      this.majNombre();
    },
    /** Le niveau a changé : chaque nombre y tient de nouveau, et les éléments se rangent. */
    bornerLesNombres() {
      if (this.plusieursNombres()) Manip.rangerAuProchainRendu();
      const max = this.maxNombre();
      this.poserNombres(this.nombres().map(nombre => Math.min(nombre, max)));
    },
    /** Le nombre actif change : les repères le suivent, sans redessiner les éléments (on vient peut-être d'en prendre un). */
    choisirNombre(place) {
      if (place === this.nombreActif() || place >= this.nombres().length) return;
      this.regler(reglages => {
        reglages.maths.nombreActif = place;
      });
      Manip.marquerLeCouloirActif();
      this.majReperes();
      AspectBoites.rendre(); // « Formes et couleurs », si le panneau est ouvert, règle ce nombre-là
    },
    /** Ajoute un nombre, qui devient le nombre actif. */
    ajouterNombre(valeur = 0) {
      const nombres = this.nombres();
      if (nombres.length < NOMBRES_AU_PLUS) this.changerLesNombres([...nombres, valeur], nombres.length);
    },
    /** Retire un nombre ; les suivants remontent d'une ligne. */
    retirerNombre(place) {
      const nombres = this.nombres();
      if (nombres.length < 2) return;
      this.changerLesNombres(
        nombres.filter((_, i) => i !== place),
        Math.max(0, place - 1)
      );
    },
    /** Un nombre de plus ou de moins : la place de chacun change, les éléments se rangent, le tableau se redessine. */
    changerLesNombres(nombres, actif) {
      Manip.rangerAuProchainRendu();
      this.enregistrerLesNombres(nombres);
      if (nombres.length > 1)
        this.regler(reglages => {
          reglages.maths.nombreActif = actif;
        });
      this.rendre();
      AspectBoites.rendre();
    },
    /** Comparer ou réunir ; un second clic sur la même action rend à chaque nombre ses éléments, sur le fond commun. */
    choisirActionDesNombres(action) {
      const avant = this.actionDesNombres(),
        nouvelle = avant === action ? "" : action,
        autreQuestion = avant === "comparer" || nouvelle === "comparer";
      Manip.viderSelection();
      Manip.rangerAuProchainRendu();
      this.regler(reglages => {
        if (nouvelle) reglages.maths.actionDesNombres = nouvelle;
        else delete reglages.maths.actionDesNombres;
        if (autreQuestion) delete reglages.maths.reponseMontree; // le signe et la somme ne se répondent pas
      });
      this.rendre();
      AspectBoites.rendre();
    },
    /** « Réunir » : seulement les éléments sélectionnés (deux au moins) ; sans sélection, tous. */
    reunirLesNombres() {
      const choisis = Manip.choisis.size,
        tous = choisis === Manip.etat().items.length;
      if (this.surFondCommun() && choisis > 1 && (!tous || this.nombresReunis())) Manip.reunirLaSelection();
      else this.choisirActionDesNombres("reunir");
    },
    /** Montre ou cache la réponse : le signe, l'ordre ou la somme. */
    montrerLaReponse() {
      const montrer = !this.reponseMontree();
      this.regler(reglages => {
        if (montrer) reglages.maths.reponseMontree = true;
        else delete reglages.maths.reponseMontree;
      });
      this.majReperes();
    },
  })
);

export { NOMBRES_AU_PLUS };
