/* Numération, manipulation : « Additionner ». On prend l'outil, on entoure des éléments des deux premiers nombres (forme libre,
   rectangle ou ovale), et ils rejoignent le troisième, en une fois ou en plusieurs. Des éléments déjà sélectionnés le
   rejoignent tout de suite. Chaque nombre a alors sa bande (« Séparer »).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire) ; le troisième nombre et les
     bandes, par Tableau.ouvrirLaSomme.
   Accroches : aucune ; le tracé est celui de « Faire un paquet » (manipulation-gestes.js).
   Pourquoi ainsi : additionner, c'est mettre ensemble. Les éléments se déplacent donc, sans laisser de trace derrière eux :
     une copie ferait croire qu'on en crée. Chacun emporte sa couleur, écrite dans l'élément comme le fait « Colorier » : on
     voit encore d'où il vient, jusque dans la dizaine que dix d'entre eux formeront. Membres ajoutés à Manip par
     declarerPartie. */
import { toast } from "../coeur/messages.js";
import { $ } from "../coeur/page.js";
import { AspectBoites } from "./dizaines.js";
import { DU_PLUS_HAUT } from "./manipulation-rangement.js";
import { Manip } from "./manipulation.js";
import { PLACE_DE_LA_SOMME, stylesDesNombres } from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").DescriptionDeCouleurs} DescriptionDeCouleurs */
/** @typedef {import("./manipulation-dessin.js").CouleursEmboitees} CouleursEmboitees */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    additionner: (choisis: ElementManip[]) => void, dansLaSomme: (bloc: ElementManip) => ElementManip,
 *    couleursEcrites: (teintes: CouleursEmboitees) => DescriptionDeCouleurs}} MembresDeLAddition */

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDeLAddition & ThisType<ManipComplet>} */
const membresDeLAddition = {
  /** Ces éléments rejoignent le troisième nombre, créé s'il n'y est pas encore ; ceux qui y sont déjà y restent. Tout ou
   *  rien : une somme plus grande que le niveau ne déplace aucun élément. */
  additionner(choisis) {
    const partants = DU_PLUS_HAUT.flatMap(rang =>
      choisis.filter(bloc => bloc.rang === rang && this.provenanceDe(bloc) !== PLACE_DE_LA_SOMME)
    ).sort((bloc, autre) => this.placeDuNombre(bloc) - this.placeDuNombre(autre));
    if (!Tableau.plusieursNombres() || !choisis.length) return;
    if (!partants.length) return toast("Ces éléments sont déjà dans le troisième nombre.", "warn");
    const ids = new Set(partants.map(bloc => bloc.id)),
      restants = this.etat().items.filter(bloc => !ids.has(bloc.id));
    if (this.totalDuNombre(PLACE_DE_LA_SOMME, restants) + this.total(partants) > Tableau.maxNombre()) {
      toast("Ce nombre deviendrait trop grand pour ce niveau.", "warn");
      return this.apresOutil("additionner");
    }
    const arrivants = partants.map(bloc => this.dansLaSomme(bloc)); // avec les couleurs d'avant le changement de vue
    this.noterLesPlaces();
    const aRedessiner = Tableau.ouvrirLaSomme();
    this.ecrire(etat => {
      etat.items = [...restants, ...arrivants];
    });
    Tableau.enregistrerLesNombres(Tableau.nombres().map((_, place) => this.totalDuNombre(place)));
    this.viderSelection();
    if (aRedessiner) {
      this.rangerAuProchainRendu();
      this.finirLOutil("additionner");
      Tableau.rendre();
      AspectBoites.rendre();
      return;
    }
    const zone = $("#surfaceDuTableau .tableauNumerationZone");
    if (zone) this.rangerUneBande(PLACE_DE_LA_SOMME, zone);
    this.apresOutil("additionner");
  },
  /** Le même élément, au troisième nombre, avec les couleurs qu'on lui voit. */
  dansLaSomme(bloc) {
    const styles = stylesDesNombres(),
      arrivant = { ...bloc, nombre: PLACE_DE_LA_SOMME };
    delete arrivant.provenance;
    if (bloc.rang === "u")
      arrivant.couleur = this.couleurValide(bloc.couleur) || this.couleurUnite(this.styleDe(bloc, styles), bloc.numero);
    else
      arrivant.couleurs = this.couleursEcrites(
        // sans couleurs gardées, un paquet mêlé se voit d'une seule couleur : celle du nombre qui y a le plus d'éléments
        this.teintesDe(
          bloc.rang,
          bloc.couleurs,
          bloc.couleurs == null ? this.placeDuNombre(bloc) : this.provenanceDe(bloc),
          styles
        )
      );
    return arrivant;
  },
  /** Les couleurs d'un élément, prêtes à être gardées : une seule quand elles sont toutes pareilles. */
  couleursEcrites(teintes) {
    return Array.isArray(teintes) ? this.normaliser(teintes.map(teinte => this.couleursEcrites(teinte))) : teintes;
  },
};
Manip.declarerPartie(membresDeLAddition);
