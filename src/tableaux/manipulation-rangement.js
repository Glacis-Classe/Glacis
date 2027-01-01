/* Numération, manipulation : où se rangent les éléments. Un nombre posé autrement qu'à la main (bande, clavier, saisie) refait
   les siens d'après ses chiffres ; sinon ceux qui sont posés se rangent tels quels : douze unités restent douze unités tant
   qu'on n'en a pas fait un paquet. « + » et « − » en ajoutent ou en retirent un, sans échange (plus de 9 unités possibles).
   · un seul nombre : en lignes, des milliers aux unités, sur toute la zone ;
   · plusieurs nombres : l'un sous l'autre, chacun dans sa bande (découpage : couloirs-numeration.js), les dizaines sous les
     dizaines ; la bande se voit, en couloir, avec « Séparer » ; elle ne se voit pas sur le fond commun, où l'on peut
     poser les éléments partout.
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : la taille des cases dépend du niveau et du nombre de bandes, le moins possible des nombres : ajouter
     une dizaine ne fait pas bouger les autres éléments. Échanger dix unités est le geste de l'élève : ranger ne le fait
     jamais à sa place. Sorti de manipulation.js ; membres ajoutés à Manip par
     declarerPartie. */
import { toast } from "../coeur/messages.js";
import { $ } from "../coeur/page.js";
import { decouperLesCouloirs, ECART_DES_ELEMENTS, grilleDuBloc } from "./couloirs-numeration.js";
import { Manip, MANIP_SUP, tailleCaseNiveau } from "./manipulation.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { RANGS, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./couloirs-numeration.js").CadreDuNombre} CadreDuNombre */
/** Un élément à ranger, sans sa place ; il a déjà un identifiant s'il est posé.
 *  @typedef {Omit<ElementManip, "id" | "x" | "y"> & {id?: string}} ElementARanger */
/** @typedef {import("./couloirs-numeration.js").DecoupageDesCouloirs} DecoupageDesCouloirs */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    caseZ: (zone: HTMLElement) => number, cadreDuNombre: (zone: HTMLElement, place?: number) => CadreDuNombre,
 *    bandeDuNombre: (zone: HTMLElement, place?: number) => CadreDuNombre,
 *    largeurDeLaLegende: (zone: HTMLElement) => number, decoupageDesCouloirs: (zone: HTMLElement) => DecoupageDesCouloirs,
 *    elementsDuNombreSeul: (n: number, place?: number) => ElementARanger[],
 *    elementsARanger: (place: number) => ElementARanger[],
 *    ranger: (zone: HTMLElement) => ElementManip[],
 *    rangerDansSaBande: (place: number, zone: HTMLElement) => ElementManip[],
 *    rangerUneBande: (place: number, zone: HTMLElement) => void,
 *    poserLesComptes: (place: number, comptes: Partial<import("./tableaux.js").ChiffresParRang>) => void,
 *    placeDansSaBande: (zone: HTMLElement, place: number, rang: Rang, indice: number, combien: number) =>
 *      {x: number, y: number}, aRanger: boolean, rangerAuProchainRendu: () => void,
 *    elementsDeplaces: () => boolean, noterLeRangement: () => void,
 *    rangementDesNombres: (zone: HTMLElement) => ElementManip[], rangerTout: (zone: HTMLElement) => void, rangerCeuxQuiChangent: (zone: HTMLElement) => void, accorder: (zone: HTMLElement) => void,
 *    rangementRendu: string, placesRangees: string, aSaPlace: (zone: HTMLElement) => boolean,
 *    oublierLeDecoupage: () => void,
 *    placeDUnDePlus: (rang: Rang, memes: ElementManip[], zone: HTMLElement) => {x: number, y: number},
 *    placeSuivante: (bloc: ElementManip, elements: ElementManip[], zone: HTMLElement) => {x: number, y: number},
 *    pas: (rang: Rang, sens: number) => unknown, unDePlus: (rang: Rang, zone: HTMLElement) => unknown,
 *    unDeMoins: (rang: Rang) => unknown}} MembresDuRangement */

/** La hauteur gardée en bas de la zone pour le total, avec un seul nombre (px). */
const HAUTEUR_DU_TOTAL = 70;

/** Le dernier découpage des bandes : il sert à chaque élément dessiné, et ne change qu'avec la zone, le niveau, les
 *  représentations, le zoom ou les nombres (la clé). @type {{cle: string, decoupage: DecoupageDesCouloirs} | null} */
let dernierDecoupage = null;

/** Les places de ces éléments, pour savoir si on y a touché. @param {ElementManip[]} elements */
const placesEcrites = elements => JSON.stringify(elements.map(({ id, x, y }) => [id, x, y]));

/** Les rangs, du plus haut aux unités : l'ordre des colonnes du tableau. */
const DU_PLUS_HAUT = /** @type {Rang[]} */ (["m", "c", "d", "u"]);

/** Un élément sans son sens propre (celui d'un paquet formé) : rangé avec les autres, il est tourné comme eux.
 *  @param {ElementManip} bloc @returns {ElementManip} */
function sansSensPropre(bloc) {
  const range = { ...bloc };
  delete range.sens;
  return range;
}

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDuRangement & ThisType<ManipComplet>} */
const membresDuRangement = {
  aRanger: false,
  rangementRendu: "",
  placesRangees: "",
  /** La taille d'une case (px) : selon le niveau, pour que dix éléments du rang le plus haut tiennent dans la zone ; selon
   *  la bande de chacun avec plusieurs nombres. */
  caseZ(zone) {
    return Tableau.plusieursNombres() ? this.decoupageDesCouloirs(zone).cote : tailleCaseNiveau(zone);
  },
  /** La place de la légende d'un couloir (« 47 = 4 dizaines et 7 unités »), à droite ; aucune si elle est masquée, ni sur le
   *  fond commun : les éléments y sont plus grands. */
  largeurDeLaLegende(zone) {
    return Tableau.enCouloirs() && stylesDesNombres()[0].total ? Math.min(zone.clientWidth * 0.2, 190) : 0;
  },
  /** Là où peuvent aller les éléments d'un nombre : toute la zone (moins le total, avec un seul nombre), ou son couloir. */
  cadreDuNombre(zone, place = 0) {
    if (Tableau.enCouloirs()) return this.bandeDuNombre(zone, place);
    const total = Tableau.plusieursNombres() ? 0 : HAUTEUR_DU_TOTAL;
    return { x: 0, y: 0, w: zone.clientWidth, h: zone.clientHeight - total };
  },
  /** La bande où se rangent les éléments d'un nombre, quand il y en a plusieurs : son couloir, qu'on le voie ou non. */
  bandeDuNombre(zone, place = 0) {
    const hauteur = zone.clientHeight / Tableau.nombres().length;
    return {
      x: 16,
      y: place * hauteur + 9,
      w: zone.clientWidth - 24 - this.largeurDeLaLegende(zone),
      h: hauteur - 18,
    };
  },
  /** Le découpage commun aux bandes, prévu pour dix éléments de chaque rang : le même quels que soient les nombres. Avec des
   *  centaines, la place manque : cinq suffisent si aucun nombre n'en a plus. Les couloirs comptent les éléments posés ; le
   *  fond commun, les chiffres des nombres, qu'un paquet ne change pas, sauf un rang plus rempli que prévu (dix-sept dizaines). */
  decoupageDesCouloirs(zone) {
    const styles = stylesDesNombres(),
      actifs = rangsActifs(),
      posesIci = new Set(this.etat().items.map(bloc => bloc.rang)),
      // les rangs du niveau, et la centaine qu'on a formée au CP
      rangs = DU_PLUS_HAUT.filter(rang => actifs.includes(rang) || posesIci.has(rang)),
      cadre = this.bandeDuNombre(zone),
      zoom = this.zoom(),
      poses = Tableau.nombres().map((nombre, place) => {
        const siens = Tableau.enCouloirs() ? this.elementsDuNombre(place) : this.elementsDuNombreSeul(nombre);
        return rangs.map(rang => siens.filter(bloc => bloc.rang === rang).length);
      }),
      prevus = rangs.map((_, i) => (rangs.length > 2 && poses.every(comptes => comptes[i] <= 5) ? 5 : 10)),
      aspects = styles.map(style => [style.repr, style.sens]),
      presents = poses.map((comptes, place) =>
        comptes.map((combien, i) => {
          const surLeTapis = this.etat().items.filter(
            bloc => bloc.rang === rangs[i] && this.placeDuNombre(bloc) === place
          ).length;
          return surLeTapis > prevus[i] && rangs[i] !== "u" ? surLeTapis : combien;
        })
      ),
      enTrop = presents.map(comptes => comptes.map((combien, i) => Math.max(combien, prevus[i]))),
      cle = JSON.stringify([aspects, rangs, cadre, zoom, prevus, zoom > 1 ? presents : enTrop]);
    if (dernierDecoupage?.cle === cle) return dernierDecoupage.decoupage;
    /** @param {(place: number, i: number) => number} combien */
    const couloirs = combien =>
      styles.map((style, place) =>
        rangs.map((rang, i) => {
          const { w, h } = this.dessin(rang, style);
          return { rang, w, h, combien: combien(place, i) };
        })
      );
    const decoupage = decouperLesCouloirs(
      couloirs((_, i) => prevus[i]),
      couloirs((place, i) => Math.max(1, presents[place][i])),
      cadre,
      zoom
    );
    dernierDecoupage = { cle, decoupage };
    return decoupage;
  },
  /** Les éléments d'un nombre, du rang le plus haut aux unités. place : la sienne, s'il y en a plusieurs */
  elementsDuNombreSeul(n, place = 0) {
    const parRang = Tableau.chiffres(n);
    return DU_PLUS_HAUT.flatMap(rang =>
      Array.from({ length: parRang[rang] }, (_, k) => ({
        rang,
        ...(rang === "u" ? { numero: k % 10 } : {}),
        ...(place ? { nombre: place } : {}),
      }))
    );
  },
  /** Les éléments d'un nombre, à ranger : ceux qui sont posés, tant qu'ils font ce nombre ; sinon, d'autres, d'après ses
   *  chiffres (nombre posé par la bande, le clavier, la saisie). Un paquet fait d'éléments de plusieurs nombres reste entier
   *  sur le fond commun ; une fois les nombres séparés, chacun reprend sa part. */
  elementsARanger(place) {
    const nombres = Tableau.nombres(),
      poses = this.etat().items,
      accordes = nombres.every((nombre, autre) => this.totalDuNombre(autre) === nombre),
      entiers = accordes && !Tableau.enCouloirs() ? poses : poses.flatMap(bloc => this.partsDuPaquet(bloc)),
      siens = entiers.filter(bloc => this.placeDuNombre(bloc) === place);
    if (!accordes && this.total(siens) !== nombres[place]) return this.elementsDuNombreSeul(nombres[place], place);
    return DU_PLUS_HAUT.flatMap(rang =>
      siens
        .filter(bloc => bloc.rang === rang)
        // l'unité reprend le rang de sa nouvelle place : le 5 + 5 suit les lignes
        .map((bloc, i) => ({ ...sansSensPropre(bloc), ...(rang === "u" ? { numero: i % 10 } : {}) }))
    );
  },
  /* disposition rangée d'un nombre seul : milliers, centaines, dizaines puis unités, de gauche à droite, chaque rang à la
     ligne ; s'il y en a trop pour la hauteur, les lignes se serrent */
  ranger(zone) {
    const elements = this.elementsARanger(0),
      teinte = this.caseZ(zone),
      style = stylesDesNombres()[0],
      cadre = this.cadreDuNombre(zone);
    let x = 8,
      y = 8,
      hauteurLigne = 0,
      rangPrecedent = elements[0]?.rang;
    const poses = elements.map(element => {
      const tailleBloc = this.dessin(element.rang, style),
        w = tailleBloc.w * teinte,
        h = tailleBloc.h * teinte,
        nouveauRang = element.rang !== rangPrecedent;
      if (nouveauRang || (x + w > cadre.w - 8 && x > 8)) {
        x = 8;
        y += hauteurLigne + teinte * (nouveauRang ? 0.8 : 0.5);
        hauteurLigne = 0;
      }
      const pose = { id: this.id(), ...element, x: x / cadre.w, y };
      x += w + teinte * 0.5;
      hauteurLigne = Math.max(hauteurLigne, h);
      rangPrecedent = element.rang;
      return pose;
    });
    const serre = y > 8 ? Math.max(0, Math.min(1, (cadre.h - hauteurLigne - 8) / (y - 8))) : 1;
    return poses.map(pose => ({ ...pose, y: (8 + (pose.y - 8) * serre) / Math.max(1, zone.clientHeight) }));
  },
  /** La place du énième élément d'un rang dans la bande d'un nombre, en pixels dans la zone. combien : tous ceux de ce rang */
  placeDansSaBande(zone, place, rang, indice, combien) {
    const { cote, couloirs } = this.decoupageDesCouloirs(zone),
      bande = this.bandeDuNombre(zone, place),
      { marge, blocs } = couloirs[place],
      bloc = blocs[rang],
      grille = grilleDuBloc(bloc, combien, marge, bande.h / cote),
      x = bande.x + (bloc.depart + (indice % grille.parLigne) * (bloc.w + ECART_DES_ELEMENTS)) * cote,
      y = bande.y + (grille.haut + Math.floor(indice / grille.parLigne) * grille.pas) * cote;
    return {
      x: Math.max(bande.x, Math.min(x, bande.x + bande.w - bloc.w * cote)),
      y: Math.max(bande.y, Math.min(y, bande.y + bande.h - bloc.h * cote)),
    };
  },
  /** Les éléments d'un nombre, rangés dans sa bande : un bloc par rang. */
  rangerDansSaBande(place, zone) {
    const elements = this.elementsARanger(place),
      places = /** @type {Map<Rang, number>} */ (new Map()); // combien de chaque rang sont déjà placés
    return elements.map(element => {
      const dejaPlaces = places.get(element.rang) || 0,
        combien = elements.filter(autre => autre.rang === element.rang).length,
        { x, y } = this.placeDansSaBande(zone, place, element.rang, dejaPlaces, combien);
      places.set(element.rang, dejaPlaces + 1);
      return { id: this.id(), ...element, x: x / zone.clientWidth, y: y / Math.max(1, zone.clientHeight) };
    });
  },
  /** Range de nouveau la bande d'un seul nombre ; les autres ne bougent pas. */
  rangerUneBande(place, zone) {
    const ranges = this.rangerDansSaBande(place, zone);
    this.ecrire(etat => {
      etat.items = [...etat.items.filter(bloc => this.placeDuNombre(bloc) !== place), ...ranges];
    });
  },
  /** Pose tant d'éléments d'un ou plusieurs rangs pour un nombre, sans rien échanger : ceux qui sont posés restent, il n'en
   *  vient ou n'en part que la différence. Sa part d'un paquet mêlé en sort. comptes : les rangs qui changent, comme le
   *  tableau les écrit (un millier formé au CE1 est dans les centaines). */
  poserLesComptes(place, comptes) {
    const zone = $("#surfaceDuTableau .tableauNumerationZone"),
      plusHaut = /** @type {Rang} */ (rangsActifs().at(-1)),
      poses = this.etat().items.flatMap(bloc => this.partsDuPaquet(bloc)),
      siens = poses.filter(bloc => this.placeDuNombre(bloc) === place),
      voulus = DU_PLUS_HAUT.flatMap(rang => {
        const duRang = siens.filter(bloc => bloc.rang === rang),
          // un rang sans colonne (un millier au CE1) s'en va quand on récrit la plus haute, où il était compté
          efface = !rangsActifs().includes(rang) && comptes[plusHaut] !== undefined,
          combien = efface ? 0 : (comptes[rang] ?? duRang.length);
        return Array.from(
          { length: combien },
          (_, i) => duRang[i] || { id: this.id(), rang, x: 0, y: 0, ...(place ? { nombre: place } : {}) }
        );
      });
    if (!zone || this.total(voulus) > Tableau.maxNombre())
      return toast("C'est le plus grand nombre de ce niveau.", "warn");
    this.ecrire(etat => {
      etat.items = [...poses.filter(bloc => this.placeDuNombre(bloc) !== place), ...voulus];
    });
    Tableau.enregistrerLesNombres(Tableau.nombres().map((_, autre) => this.totalDuNombre(autre)));
    if (Tableau.enCouloirs()) this.rangerUneBande(place, zone);
    else this.rangerTout(zone);
    Tableau.majNombre();
  },
  /** Tout se rangera au prochain rendu : un nombre de plus ou de moins, « Séparer ». */
  rangerAuProchainRendu() {
    this.aRanger = true;
    this.noterLesPlaces();
  },
  /** Vrai si l'on a déplacé, ajouté ou échangé des éléments depuis leur dernier rangement. */
  elementsDeplaces() {
    return this.placesRangees !== placesEcrites(this.etat().items);
  },
  /** Les éléments posés sont là où le programme les a rangés. */
  noterLeRangement() {
    this.placesRangees = placesEcrites(this.etat().items);
  },
  /** Les éléments de tous les nombres, chacun à la place qui lui revient, nombre après nombre. */
  rangementDesNombres(zone) {
    if (!Tableau.plusieursNombres()) return this.ranger(zone);
    return Tableau.nombres().flatMap((_, place) => this.rangerDansSaBande(place, zone));
  },
  /** Range tous les nombres de nouveau ; chaque élément garde son identifiant : on le suit des yeux jusqu'à sa nouvelle
   *  place (animerLesPlaces). La sélection reste, sauf si des éléments ont été refaits. */
  rangerTout(zone) {
    const avant = [...this.etat().items],
      decoupage = Tableau.plusieursNombres() && this.decoupageDesCouloirs(zone),
      ranges = this.rangementDesNombres(zone);
    if (ranges.some(element => !avant.some(ancien => ancien.id === element.id))) this.choisis.clear();
    const restes = new Set(ranges.map(element => element.id)),
      partis = avant.filter(ancien => !restes.has(ancien.id)), // un identifiant encore porté ne se donne pas deux fois
      connus = new Set(avant.map(ancien => ancien.id));
    for (const element of ranges) {
      if (connus.has(element.id)) continue;
      const place = partis.findIndex(
        ancien => ancien.rang === element.rang && (ancien.nombre || 0) === (element.nombre || 0)
      );
      if (place >= 0) element.id = partis.splice(place, 1)[0].id;
    }
    this.ecrire(etat => {
      etat.items = ranges;
    });
    this.noterLeRangement();
    /* les éléments qu'on vient de poser peuvent demander un autre découpage : ils se placent alors d'après lui */
    if (decoupage && this.decoupageDesCouloirs(zone) !== decoupage) this.rangerTout(zone);
  },
  /** Range de nouveau les éléments d'un nombre posé autrement qu'à la main (bande, clavier…). Dans les couloirs, les autres
   *  nombres ne bougent pas ; sur le fond commun, où l'on a pu les mêler, tout se range. */
  rangerCeuxQuiChangent(zone) {
    const changes = Tableau.nombres().flatMap((nombre, place) => (this.totalDuNombre(place) === nombre ? [] : [place]));
    if (!changes.length) return;
    if (!Tableau.enCouloirs()) return this.rangerTout(zone);
    for (const place of changes) this.rangerUneBande(place, zone);
  },
  /** Accorde les éléments aux nombres avant de les dessiner ; tout se range quand un nombre s'ajoute ou s'en va, quand on
   *  les sépare ou les remet ensemble, et quand la place change. */
  accorder(zone) {
    if (!zone.clientWidth) return; // tableau caché : ses éléments se rangeront quand on le verra
    if (this.aRanger) this.rangerTout(zone);
    else if (!Tableau._manipInterne) this.rangerCeuxQuiChangent(zone);
    if (!this.aSaPlace(zone) && !this.aRanger) {
      this.noterLesPlaces();
      this.rangerTout(zone);
    }
    this.aRanger = false;
  },
  /** Faux si la place des éléments a changé depuis le rendu précédent (fenêtre, bande, dock épinglé, plus de cinq
   *  centaines…) : placés en fractions de la zone, des éléments d'une autre taille se chevaucheraient. Sur le fond commun,
   *  ceux qu'on a déplacés à la main restent où on les a mis. */
  aSaPlace(zone) {
    const cadre = Tableau.surFondCommun() ? this.bandeDuNombre(zone) : null,
      rangement = Tableau.enCouloirs() ? JSON.stringify(this.decoupageDesCouloirs(zone)) : JSON.stringify(cadre),
      avant = this.rangementRendu;
    this.rangementRendu = Tableau.plusieursNombres() ? rangement : "";
    if (!this.rangementRendu || !avant || rangement === avant) return true;
    return Tableau.surFondCommun() && this.elementsDeplaces();
  },
  /** Les éléments viennent d'ailleurs, déjà placés (séance ouverte, ↶) : le prochain rendu les laisse où ils sont. */
  oublierLeDecoupage() {
    this.rangementRendu = "";
  },
  /* + / − d'un rang : on ajoute ou on retire un élément du nombre actif, sans échange (plus de 9 unités possibles) */
  pas(rang, sens) {
    const zone = $("#surfaceDuTableau .tableauNumerationZone");
    if (!zone) return;
    if (sens > 0) this.unDePlus(rang, zone);
    else this.unDeMoins(rang);
  },
  /** Un élément de plus au nombre qu'on règle, sauf s'il dépasse le plus grand du niveau. */
  unDePlus(rang, zone) {
    const place = Tableau.nombreActif(),
      siens = this.elementsDuNombre(place);
    if (this.totalDuNombre(place) + RANGS[rang].valeur > Tableau.maxNombre())
      return toast("C'est le plus grand nombre de ce niveau.", "warn");
    const memes = siens.filter(bloc => bloc.rang === rang),
      nouveau = /** @type {ElementManip} */ ({
        id: this.id(),
        rang,
        x: 0,
        y: 0,
        ...(rang === "u" ? { numero: this.rangLibre(siens) } : {}),
        ...(place ? { nombre: place } : {}),
      }),
      libre = Tableau.plusieursNombres()
        ? this.placeSuivante(nouveau, this.etat().items, zone)
        : this.placeDUnDePlus(rang, memes, zone);
    this.ecrire(etat => etat.items.push({ ...nouveau, ...libre }));
    this.majTotal();
  },
  /** À la suite du dernier élément de ce rang, ou à la ligne. */
  placeDUnDePlus(rang, memes, zone) {
    const teinte = this.caseZ(zone),
      tailleBloc = this.dessin(rang),
      dernier = memes.at(-1);
    let x = dernier ? dernier.x + (tailleBloc.w * teinte + teinte * 0.5) / zone.clientWidth : 0.02,
      y = dernier ? dernier.y : 0.05 + 0.2 * ["m", "c", "d", "u"].indexOf(rang);
    if (x * zone.clientWidth + tailleBloc.w * teinte > zone.clientWidth) {
      x = 0.02;
      y = Math.min(0.8, y + (tailleBloc.h * teinte + teinte * 0.5) / zone.clientHeight);
    }
    return { x, y };
  },
  /** Où poser un élément qui rejoint les siens : à leur suite, ou à la place libre la plus proche si on y a déjà posé autre
   *  chose. */
  placeSuivante(bloc, elements, zone) {
    const place = this.placeDuNombre(bloc),
      memes = elements.filter(autre => autre.rang === bloc.rang && this.provenanceDe(autre) === place).length,
      { w, h } = this.dessinItem(bloc),
      voulue = this.placeDansSaBande(zone, place, bloc.rang, memes, memes + 1),
      [x, y] = this.placeLibre(elements, zone, this.cadreDuNombre(zone, place), { pts: [], w, h }, voulue);
    return { x: x / zone.clientWidth, y: y / Math.max(1, zone.clientHeight) };
  },
  /** Un élément de moins au nombre qu'on règle ; s'il n'y en a plus de ce rang, on conseille de casser un paquet. */
  unDeMoins(rang) {
    const place = Tableau.nombreActif(),
      dernier = this.elementsDuNombre(place)
        .filter(bloc => bloc.rang === rang)
        .at(-1);
    if (!dernier) {
      const sup = MANIP_SUP[rang],
        conseil = sup ? ` : cassez une ${RANGS[sup].singulier} (outil « Casser » du dock)` : "";
      return toast(`Plus de ${RANGS[rang].nom} à enlever${conseil}.`, "warn");
    }
    this.ecrire(etat => {
      etat.items = etat.items.filter(bloc => bloc.id !== dernier.id);
    });
    this.majTotal();
  },
};
Manip.declarerPartie(membresDuRangement);

export { DU_PLUS_HAUT, sansSensPropre };
