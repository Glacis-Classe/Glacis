/* Numération, plusieurs nombres dans le même tableau (trois au plus) : leur liste, celui qu'on règle (le nombre actif), en
   ajouter un, en retirer un, et la façon de les voir : tous sur le même fond, chacun à sa couleur, ou séparés, une bande
   chacun (« Séparer »). Le troisième nombre est celui de la somme : « Additionner » y met les éléments des deux premiers
   (manipulation-additionner.js). Chacun s'écrit tel qu'il est posé, « 3 | 12 », tant que dix unités n'ont pas été échangées.
   Avec un seul nombre, rien ne change : ni l'écran, ni ce qui est enregistré.
   Couche : fonctions (tableaux/).
   Données : lit et écrit, par Tableau.regler, prefs.tableau.maths : unites, diz, cent et mill (le premier nombre),
     nombresEnPlus (les suivants), nombreActif, actionDesNombres (« comparer » : séparés ; toute autre valeur : le même fond).
   Accroches : aucune.
   Pourquoi ainsi : le premier nombre garde ses quatre champs d'origine : une séance déjà enregistrée s'ouvre telle quelle, et
     une ancienne version de Glacis relit encore le premier nombre. Tout ce qui agit sur « le nombre » (bande, clavier,
     boutons, saisie) agit sur le nombre actif. Écrire 42 pendant que 12 unités attendent leur paquet donnerait la réponse
     avant l'échange. Membres ajoutés à Tableau par declarerPartie. */
import { suivreLeNombreActif } from "./dizaines-aspect-nombres.js";
import { AspectBoites } from "./dizaines.js";
import { Manip } from "./manipulation.js";
import { NOMBRES_AU_PLUS, PLACE_DE_LA_SOMME } from "./styles-des-nombres.js";
import { RANGS, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./tableaux.js").ReglagesDesMaths} ReglagesDesMaths */
/** @typedef {import("./tableaux.js").ChiffresParRang} ChiffresParRang */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{nombres: () => number[], nombreActif: () => number, plusieursNombres: () => boolean,
 *    enCouloirs: () => boolean, surFondCommun: () => boolean,
 *    chiffresEcrits: (place: number) => ChiffresParRang, echangeAFaire: (place: number) => boolean,
 *    enregistrerLesNombres: (nombres: number[]) => void,
 *    poserNombres: (nombres: number[]) => void, bornerLesNombres: () => void, choisirNombre: (place: number) => void,
 *    ajouterNombre: (valeur?: number) => void, retirerNombre: (place: number) => void,
 *    changerLesNombres: (nombres: number[], actif: number) => void,
 *    separerLesNombres: () => void, ouvrirLaSomme: () => boolean}} MembresDesNombres */

/** La valeur d'actionDesNombres quand chaque nombre a sa bande. Son nom vient des premières séances enregistrées. */
const SEPARES = "comparer";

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
    /** Vrai si chaque nombre a sa bande (« Séparer »). */
    enCouloirs() {
      return this.plusieursNombres() && this.prefs().maths.actionDesNombres === SEPARES;
    },
    /** Vrai si plusieurs nombres partagent le même fond. */
    surFondCommun() {
      return this.plusieursNombres() && !this.enCouloirs();
    },
    /** Ce que le tableau écrit pour un nombre, rang par rang : ses chiffres. Avec plusieurs nombres, qu'on mêle à la main ou
     *  avec « Additionner », ce qui est posé (3 dizaines et 12 unités). Un rang sans colonne compte dans la plus haute : un
     *  millier formé au CE1 s'y écrit dix centaines. */
    chiffresEcrits(place) {
      const nombre = this.nombres()[place],
        poses = this.plusieursNombres() ? Manip.partsDuNombre(place) : [];
      if (!poses.length || Manip.total(poses) !== nombre) return this.chiffres(nombre);
      const rangs = rangsActifs(),
        plusHaut = /** @type {string} */ (rangs.at(-1)),
        ecrits = this.chiffres(0);
      for (const { rang } of poses)
        if (rangs.includes(rang)) ecrits[rang]++;
        else ecrits[plusHaut] += RANGS[rang].valeur / RANGS[plusHaut].valeur;
      return ecrits;
    },
    /** Vrai si ce nombre attend encore un paquet : ce qui est posé ne s'écrit pas encore comme un nombre. */
    echangeAFaire(place) {
      const ecrits = this.chiffresEcrits(place),
        chiffres = this.chiffres(this.nombres()[place]);
      return rangsActifs().some(rang => ecrits[rang] !== chiffres[rang]);
    },
    /** Enregistre les nombres, sans toucher à l'écran. */
    enregistrerLesNombres(nombres) {
      const [premier, ...autres] = nombres.slice(0, NOMBRES_AU_PLUS),
        parRang = this.chiffres(premier);
      this.regler(reglages => {
        const maths = reglages.maths;
        maths.unites = parRang.u;
        maths.diz = parRang.d;
        maths.cent = parRang.c;
        maths.mill = parRang.m;
        if (autres.length) maths.nombresEnPlus = autres.map(valeur => nombreBorne(valeur, this.maxNombre()));
        else oublierLesAutresNombres(maths);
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
      suivreLeNombreActif();
    },
    /** Ajoute un nombre, qui devient le nombre actif. */
    ajouterNombre(valeur = 0) {
      const nombres = this.nombres();
      if (nombres.length < NOMBRES_AU_PLUS) this.changerLesNombres([...nombres, valeur], nombres.length);
    },
    /** Retire un nombre et ses éléments ; les suivants remontent d'une ligne. */
    retirerNombre(place) {
      const nombres = this.nombres();
      if (nombres.length < 2) return;
      Manip.retirerLesElementsDuNombre(place);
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
      suivreLeNombreActif();
    },
    /** « Séparer » : une bande par nombre, en face de sa ligne ; un second clic rend le fond commun. */
    separerLesNombres() {
      const separer = !this.enCouloirs();
      this.regler(({ maths }) => {
        if (separer) maths.actionDesNombres = SEPARES;
        else delete maths.actionDesNombres;
      });
      Manip.viderSelection();
      Manip.rangerAuProchainRendu();
      this.rendre();
      AspectBoites.rendre();
    },
    /** Fait la place de la somme, sans rien dessiner : le troisième nombre, à zéro s'il n'y est pas encore, devient celui qu'on
     *  règle, et chaque nombre a sa bande. @returns {boolean} vrai si le tableau est à redessiner */
    ouvrirLaSomme() {
      const nombres = this.nombres(),
        aRedessiner = !this.enCouloirs() || nombres.length <= PLACE_DE_LA_SOMME;
      this.enregistrerLesNombres([...nombres, 0]); // au-delà de trois, il ne change rien
      this.regler(({ maths }) => {
        maths.actionDesNombres = SEPARES;
        maths.nombreActif = PLACE_DE_LA_SOMME;
      });
      return aRedessiner;
    },
  })
);
