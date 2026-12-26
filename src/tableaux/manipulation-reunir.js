/* Numération, manipulation sur le fond commun : plusieurs nombres partagent le même fond blanc, chacun à sa couleur.
   · « Réunir » met les dizaines avec les dizaines et les unités avec les unités, chacun sous les autres de son rang, sans
     rien échanger ; avec des éléments sélectionnés, il ne rapproche que ceux-là, à la place libre la plus proche ;
   · un élément déposé sur la ligne d'un nombre, dans le tableau de numération, est donné à ce nombre : il en prend la
     couleur au-dessus de la ligne, et les deux nombres suivent quand on le lâche ; posé ailleurs, il reste au sien.
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : sur un même fond, la place d'un élément ne dit plus à qui il est, sa couleur le dit ; il faut donc un geste
     exprès pour la changer. « Réunir » garde les paquets déjà faits et les dizaines cassées : on avance dans le calcul sans
     rien perdre. Membres ajoutés à Manip par declarerPartie. */
import { $ } from "../coeur/page.js";
import { ECART_DES_ELEMENTS, ECART_DES_RANGS } from "./couloirs-numeration.js";
import { Manip } from "./manipulation.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").ElementDeplace} ElementDeplace */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** @typedef {import("./manipulation-paquets-casse.js").FormeDuGroupe} FormeDuGroupe */
/** Un groupe d'éléments rapprochés : sa forme et le coin où il se pose (px), avec ce qui le gêne là (la surface des autres
 *  qu'il recouvre, et celle qui sortirait du fond).
 *  @typedef {{forme: FormeDuGroupe, x: number, y: number, gene: number}} GroupePose */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    groupesDeMemeForme: (elements: ElementManip[]) => {places: Set<number>, elements: ElementManip[]}[],
 *    placesReunies: (elements: ElementManip[], rang: Rang, zone: HTMLElement) => Map<string, {x: number, y: number}>,
 *    reunis: (elements: ElementManip[], zone: HTMLElement) => ElementManip[],
 *    dansLOrdreDesNombres: (elements: ElementManip[]) => ElementManip[],
 *    formeDuGroupe: (elements: ElementManip[], parLigne: {unites: number, autres: number}) => FormeDuGroupe,
 *    placeDuGroupe: (choisis: ElementManip[], autres: ElementManip[], zone: HTMLElement) => GroupePose,
 *    reunirLaSelection: () => void,
 *    suivreLesLignes: (deplaces: ElementDeplace[], evenement: PointerEvent, zone: HTMLElement) => number | null,
 *    lacherSurUneLigne: (deplaces: ElementDeplace[], place: number, zone: HTMLElement) => void}} MembresDuFondCommun */

/** Les rangs, du plus haut aux unités : l'ordre des colonnes du tableau. */
const DU_PLUS_HAUT = /** @type {Rang[]} */ (["m", "c", "d", "u"]);
/** Les formes à essayer pour un groupe, en éléments par ligne : la première qui trouve une place libre. Des unités par cinq
 *  se comptent d'un regard (deux lignes font dix) ; elles ne vont par dix que faute de place. */
const FORMES_DU_GROUPE = [
  { unites: 5, autres: 5 },
  { unites: 5, autres: 2 },
  { unites: 5, autres: 10 },
  { unites: 5, autres: 3 },
  { unites: 5, autres: 1 },
  { unites: 10, autres: 5 },
  { unites: 10, autres: 10 },
];

/** Un élément sans son sens propre (celui d'un paquet formé) : rangé avec les autres, il est tourné comme eux.
 *  @param {ElementManip} bloc @returns {ElementManip} */
function sansSensPropre(bloc) {
  const range = { ...bloc };
  delete range.sens;
  return range;
}

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDuFondCommun & ThisType<ManipComplet>} */
const membresDuFondCommun = {
  /** Les éléments d'un rang, regroupés par forme ; un seul groupe quand tous les nombres ont la même. places : les nombres
   *  qui ont cette forme. */
  groupesDeMemeForme(elements) {
    const groupes = /** @type {Map<string, {places: Set<number>, elements: ElementManip[]}>} */ (new Map());
    stylesDesNombres().forEach(({ repr, sens }, place) => {
      const forme = `${repr} ${sens}`,
        groupe = groupes.get(forme) || { places: new Set(), elements: [] };
      groupe.places.add(place);
      groupes.set(forme, groupe);
    });
    const liste = [...groupes.values()];
    for (const bloc of elements) liste.find(({ places }) => places.has(this.placeDuNombre(bloc)))?.elements.push(bloc);
    return liste.filter(groupe => groupe.elements.length);
  },
  /** La place de chaque élément d'un rang une fois les nombres réunis, en pixels : leur bloc commence où commence celui du
   *  premier nombre, et descend ; des éléments d'une autre forme vont à la ligne. S'il y en a trop pour la hauteur, les
   *  lignes se serrent. */
  placesReunies(elements, rang, zone) {
    const { cote, couloirs } = this.decoupageDesCouloirs(zone),
      premier = this.bandeDuNombre(zone, 0),
      haut = premier.y + couloirs[0].marge * cote,
      poses = /** @type {{id: string, colonne: number, ligne: number}[]} */ ([]);
    let ligne = 0, // le haut de la prochaine ligne, en cases
      derniere = { ligne: 0, h: 0 };
    for (const { places, elements: siens } of this.groupesDeMemeForme(elements)) {
      const blocs = [...places].map(place => couloirs[place].blocs[rang]),
        parLigne = Math.max(...blocs.map(bloc => bloc.parLigne)),
        { w, h, depart } = blocs[0];
      siens.forEach(({ id }, i) => {
        derniere = { ligne: ligne + Math.floor(i / parLigne) * (h + ECART_DES_ELEMENTS), h };
        poses.push({ id, colonne: depart + (i % parLigne) * (w + ECART_DES_ELEMENTS), ligne: derniere.ligne });
      });
      ligne = derniere.ligne + h + ECART_DES_ELEMENTS;
    }
    const place = zone.clientHeight - premier.y - haut - derniere.h * cote,
      serre = derniere.ligne ? Math.min(1, place / (derniere.ligne * cote)) : 1;
    return new Map(
      poses.map(pose => [
        pose.id,
        { x: premier.x + pose.colonne * cote, y: haut + Math.max(0, pose.ligne * serre) * cote },
      ])
    );
  },
  /** Les éléments rangés ensemble, rang par rang. */
  reunis(elements, zone) {
    const largeur = Math.max(1, zone.clientWidth),
      hauteur = Math.max(1, zone.clientHeight);
    return DU_PLUS_HAUT.flatMap(rang => {
      const duRang = this.dansLOrdreDesNombres(elements.filter(bloc => bloc.rang === rang)),
        places = this.placesReunies(duRang, rang, zone);
      return duRang.map(bloc => {
        const { x, y } = /** @type {{x: number, y: number}} */ (places.get(bloc.id));
        return { ...sansSensPropre(bloc), x: x / largeur, y: y / hauteur };
      });
    });
  },
  /** Nombre après nombre ; les paquets qui en mêlent plusieurs à la fin. */
  dansLOrdreDesNombres(elements) {
    /** @param {ElementManip} bloc */
    const ordre = bloc => {
      const provenance = this.provenanceDe(bloc);
      return Array.isArray(provenance) ? Infinity : provenance;
    };
    return [0, 1, 2, Infinity].flatMap(place => elements.filter(bloc => ordre(bloc) === place));
  },
  /** La forme d'un groupe d'éléments rapprochés : les rangs côte à côte, comme les colonnes du tableau, chacun en lignes.
   *  Les places suivent l'ordre des éléments, déjà rangés par rang. */
  formeDuGroupe(elements, parLigne) {
    const forme = /** @type {FormeDuGroupe} */ ({ pts: [], w: 0, h: 0 });
    for (const rang of new Set(elements.map(bloc => bloc.rang))) {
      const tailles = elements.filter(bloc => bloc.rang === rang).map(bloc => this.dessinItem(bloc)),
        w = Math.max(...tailles.map(taille => taille.w)),
        h = Math.max(...tailles.map(taille => taille.h)),
        enLigne = Math.min(rang === "u" ? parLigne.unites : parLigne.autres, tailles.length),
        lignes = Math.ceil(tailles.length / enLigne),
        depart = forme.pts.length ? forme.w + ECART_DES_RANGS : 0;
      tailles.forEach((_, i) =>
        forme.pts.push([
          depart + (i % enLigne) * (w + ECART_DES_ELEMENTS),
          Math.floor(i / enLigne) * (h + ECART_DES_ELEMENTS),
        ])
      );
      forme.w = depart + enLigne * (w + ECART_DES_ELEMENTS) - ECART_DES_ELEMENTS;
      forme.h = Math.max(forme.h, lignes * (h + ECART_DES_ELEMENTS) - ECART_DES_ELEMENTS);
    }
    return forme;
  },
  /** Où poser le groupe : au milieu de ses éléments si la place est libre, sinon à la plus proche, avec la première forme
   *  qui ne gêne rien ; à défaut, celle qui gêne le moins. */
  placeDuGroupe(choisis, autres, zone) {
    const cote = this.caseZ(zone),
      cadre = this.cadreDuNombre(zone),
      centres = choisis.map(bloc => this.centreDe(bloc, zone)),
      milieuX = centres.reduce((somme, centre) => somme + centre.centreX, 0) / centres.length,
      milieuY = centres.reduce((somme, centre) => somme + centre.centreY, 0) / centres.length;
    /** @type {GroupePose | null} */
    let meilleur = null;
    for (const parLigne of FORMES_DU_GROUPE) {
      const forme = this.formeDuGroupe(choisis, parLigne),
        w = forme.w * cote,
        h = forme.h * cote,
        voulue = { x: milieuX - w / 2, y: milieuY - h / 2 },
        place = this.placeLibre(autres, zone, cadre, forme, voulue),
        gene = place[2] + Math.max(0, w - cadre.w) * h + Math.max(0, h - cadre.h) * w;
      if (!meilleur || gene < meilleur.gene) meilleur = { forme, x: place[0], y: place[1], gene };
      if (!gene) break;
    }
    return /** @type {GroupePose} */ (meilleur);
  },
  /** « Réunir » sur les éléments sélectionnés : ils se rapprochent, les autres ne bougent pas. Ils restent sélectionnés :
   *  avec dix unités, « Faire un paquet » suit aussitôt. */
  reunirLaSelection() {
    const zone = $("#surfaceDuTableau .tableauNumerationZone");
    if (!zone) return;
    const elements = this.etat().items,
      autres = elements.filter(bloc => !this.choisis.has(bloc.id)),
      choisis = DU_PLUS_HAUT.flatMap(rang =>
        this.dansLOrdreDesNombres(elements.filter(bloc => bloc.rang === rang && this.choisis.has(bloc.id)))
      ).map(sansSensPropre),
      cote = this.caseZ(zone),
      { forme, x, y } = this.placeDuGroupe(choisis, autres, zone);
    this.noterLesPlaces();
    this.ecrire(etat => {
      etat.items = [
        ...autres,
        ...choisis.map((bloc, i) => ({
          ...bloc,
          x: (x + forme.pts[i][0] * cote) / zone.clientWidth,
          y: (y + forme.pts[i][1] * cote) / Math.max(1, zone.clientHeight),
        })),
      ];
    });
    Tableau.majNombre();
  },
  /** Pendant le glisser : au-dessus de la ligne d'un nombre, elle se marque et les éléments pris en ont l'aspect.
   *  @returns {number | null} la place de ce nombre */
  suivreLesLignes(deplaces, evenement, zone) {
    const lignes = [...document.querySelectorAll("#surfaceDuTableau .tableauNumerationNombre")],
      visee = lignes.findIndex(ligne => {
        const cadre = ligne.getBoundingClientRect();
        return (
          evenement.clientX >= cadre.left &&
          evenement.clientX <= cadre.right &&
          evenement.clientY >= cadre.top &&
          evenement.clientY <= cadre.bottom
        );
      }),
      place = visee < 0 ? null : visee;
    lignes.forEach((ligne, rangee) => ligne.classList.toggle("ligneVisee", rangee === place));
    for (const deplace of deplaces) this.prendreLAspect(deplace, place, zone);
    return place;
  },
  /** Au lâcher sur la ligne d'un nombre : les éléments pris sont à lui, et le rejoignent sur le fond. Ceux qui l'étaient déjà
   *  reviennent d'où ils viennent. */
  lacherSurUneLigne(deplaces, place, zone) {
    const ids = new Set(deplaces.map(deplace => deplace.x.dataset.id)),
      elements = this.etat().items.filter(bloc => !ids.has(bloc.id));
    this.noterLesPlaces();
    for (const bloc of this.etat().items.filter(element => ids.has(element.id))) {
      const donne = this.auNombre(bloc, place, elements);
      elements.push(donne === bloc ? bloc : { ...donne, ...this.placeSuivante(donne, elements, zone) });
    }
    $("#surfaceDuTableau .ligneVisee")?.classList.remove("ligneVisee");
    if (this.poserLesElements(elements)) Tableau.choisirNombre(place);
  },
};
Manip.declarerPartie(membresDuFondCommun);

export { sansSensPropre };
