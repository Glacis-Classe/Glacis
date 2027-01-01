/* Numération, manipulation avec plusieurs nombres : à quel nombre appartient chaque élément posé, ce que chaque nombre vaut
   d'après eux, et ce que devient un élément qu'on donne à un autre nombre : il en prend la couleur (et la représentation).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire) : le champ « nombre » d'un
     élément est la place de son nombre (absent : le premier) ; « provenance », celle de chacun des dix éléments d'un paquet
     qui en mêle plusieurs (provenance-des-elements.js).
   Accroches : aucune.
   Pourquoi ainsi : les nombres du tableau sont toujours ce que valent leurs éléments, séparés en couloirs ou sur le même
     fond. On change un élément de nombre en le glissant dans un couloir (manipulation-couloirs.js) ou en le déposant sur
     une ligne du tableau (manipulation-lignes.js) ; « Additionner » en donne plusieurs d'un coup au troisième
     (manipulation-additionner.js). Membres ajoutés à Manip par declarerPartie. */
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { Manip } from "./manipulation.js";
import { provenanceValide, sansLeNombre, valeurPourLeNombre } from "./provenance-des-elements.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { RANGS, Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").DescriptionDeCouleurs} DescriptionDeCouleurs */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").ElementDeplace} ElementDeplace */
/** @typedef {import("./collection-en-mots.js").CompteDuRang} CompteDuRang */
/** @typedef {import("./provenance-des-elements.js").Provenance} Provenance */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    placeDuNombre: (bloc: ElementManip) => number, provenanceDe: (bloc: ElementManip, combien?: number) => Provenance,
 *    elementsDuNombre: (place: number) => ElementManip[],
 *    partsDuNombre: (place: number) => ElementManip[],
 *    retirerLesElementsDuNombre: (place: number) => void,
 *    totalDuNombre: (place: number, elements?: ElementManip[]) => number,
 *    comptes: (elements?: ElementManip[]) => CompteDuRang[],
 *    auNombre: (bloc: ElementManip, place: number, elements?: ElementManip[]) => ElementManip,
 *    prendreLAspect: (deplace: ElementDeplace, place: number | null, zone: HTMLElement) => void,
 *    poserLesElements: (elements: ElementManip[]) => boolean}} MembresDesNombresPoses */

/** Les couleurs gardées d'un élément qui change de nombre : une couleur donnée au nom de l'ancien nombre (ou avec « Colorier »)
 *  s'oublie ; le rang d'une unité dans son groupe de dix (5 + 5) reste.
 *  @param {DescriptionDeCouleurs | undefined} couleurs @returns {DescriptionDeCouleurs} */
function sansCouleurPropre(couleurs) {
  if (typeof couleurs === "number") return couleurs;
  if (!Array.isArray(couleurs)) return null;
  const restes = couleurs.map(sansCouleurPropre);
  return restes.every(reste => reste === null) ? null : restes;
}

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDesNombresPoses & ThisType<ManipComplet>} */
const membresDesNombresPoses = {
  /** La place (0, 1 ou 2) du nombre d'un élément ; le premier si la sienne n'existe plus. */
  placeDuNombre(bloc) {
    const place = provenanceValide(bloc.nombre, Tableau.nombres().length);
    return Array.isArray(place) ? 0 : place;
  },
  /** De quel nombre vient un élément, ou chacun des dix éléments d'un paquet qui en mêle plusieurs.
   *  combien : combien de nombres sont posés */
  provenanceDe(bloc, combien = Tableau.nombres().length) {
    return provenanceValide(bloc.provenance ?? bloc.nombre, combien);
  },
  /** Les éléments qui sont entièrement à un nombre. */
  elementsDuNombre(place) {
    const combien = Tableau.nombres().length;
    return this.etat().items.filter(bloc => this.provenanceDe(bloc, combien) === place);
  },
  /** Les éléments d'un nombre, sa part des paquets mêlés comprise, comme s'ils étaient défaits. */
  partsDuNombre(place) {
    return this.etat()
      .items.flatMap(bloc => this.partsDuPaquet(bloc))
      .filter(part => this.placeDuNombre(part) === place);
  },
  /** Un nombre s'en va avec ses éléments ; ceux des nombres suivants remontent d'une place. Un paquet qu'il partageait est
   *  défait : les autres nombres gardent leur part. */
  retirerLesElementsDuNombre(place) {
    const restants = this.etat().items.flatMap(bloc => {
      const partage = valeurPourLeNombre(this.provenanceDe(bloc), place, 1000) > 0;
      return (partage ? this.partsDuPaquet(bloc) : [bloc]).filter(part => this.provenanceDe(part) !== place);
    });
    const remontes = restants.map(bloc => {
      const sansPlace = { ...bloc };
      delete sansPlace.nombre;
      delete sansPlace.provenance;
      return { ...sansPlace, ...this.aQui(sansLeNombre(this.provenanceDe(bloc), place)) };
    });
    this.ecrire(etat => {
      etat.items = remontes;
    });
  },
  /** Ce que vaut un nombre d'après les éléments posés (par défaut), sa part des paquets mêlés comprise. */
  totalDuNombre(place, elements) {
    const combien = Tableau.nombres().length;
    return (elements || this.etat().items).reduce(
      (total, bloc) => total + valeurPourLeNombre(this.provenanceDe(bloc, combien), place, RANGS[bloc.rang].valeur),
      0
    );
  },
  /** Combien d'éléments de chaque rang, du plus haut aux unités (par défaut : tous ceux qui sont posés). */
  comptes(elements) {
    const comptes = elements || this.etat().items;
    return ["m", "c", "d", "u"].map(rang => ({ rang, combien: comptes.filter(bloc => bloc.rang === rang).length }));
  },
  /** Le même élément, donné à un autre nombre : il en prend la couleur ; une unité y reçoit le rang le moins pris du
   *  5 + 5 ; un paquet qui mêlait plusieurs nombres devient une dizaine (une centaine…) ordinaire. elements : ceux qui sont posés, quand plusieurs changent de nombre ensemble. */
  auNombre(bloc, place, elements) {
    if (this.provenanceDe(bloc) === place) return bloc;
    const rattache = /** @type {ElementManip} */ ({ ...bloc, nombre: place }),
      voisins = (elements || this.etat().items).filter(element => this.placeDuNombre(element) === place),
      gardees = bloc.provenance ? null : sansCouleurPropre(bloc.couleurs),
      styles = stylesDesNombres();
    delete rattache.couleur;
    delete rattache.provenance;
    if (gardees === null) delete rattache.couleurs;
    else rattache.couleurs = gardees;
    if (styles[place].repr !== styles[this.placeDuNombre(bloc)].repr) delete rattache.sens;
    if (!place) delete rattache.nombre;
    if (bloc.rang === "u") rattache.numero = this.rangLibre(voisins);
    return rattache;
  },
  /** Pendant le glisser : l'élément prend l'aspect du nombre à qui on le donnerait en le lâchant là (place), ou retrouve le
   *  sien. */
  prendreLAspect(deplace, place, zone) {
    const bloc = this.etat().items.find(element => element.id === deplace.x.dataset.id),
      cote = this.caseZ(zone);
    if (!bloc) return;
    const visee = place === this.provenanceDe(bloc) ? null : place;
    if (visee === (deplace.place ?? null)) return;
    deplace.place = visee;
    const dessin = this.dessinItem(visee === null ? bloc : this.auNombre(bloc, visee)),
      dessinHtml = dessin.svg; // un dessin fabriqué par le code (dizaines-dessins.js)
    deplace.x.innerHTML = html`${html.brut(dessinHtml)}`;
    Object.assign(deplace.x.style, { width: dessin.w * cote + "px", height: dessin.h * cote + "px" });
  },
  /** Enregistre les éléments après un geste qui en change un de nombre : les nombres suivent. Un nombre qui dépasserait le
   *  plus grand du niveau refuse tout : chacun revient à sa place. @returns {boolean} faux si c'est refusé */
  poserLesElements(elements) {
    if (Tableau.nombres().some((_, place) => this.totalDuNombre(place, elements) > Tableau.maxNombre())) {
      toast("Ce nombre deviendrait trop grand pour ce niveau.", "warn");
      Tableau.majNombre();
      return false;
    }
    this.ecrire(etat => {
      etat.items = elements;
    });
    this.majTotal();
    return true;
  },
};
Manip.declarerPartie(membresDesNombresPoses);
