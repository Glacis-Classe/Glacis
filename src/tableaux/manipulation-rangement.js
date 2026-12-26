/* Numération, manipulation : où se rangent les éléments. Un nombre posé autrement qu'à la main (bande, clavier, saisie) range les
   siens ; « + » et « − » en ajoutent ou en retirent un, sans échange (plus de 9 unités possibles).
   · un seul nombre : en lignes, des milliers aux unités, sur toute la zone ;
   · plusieurs nombres : l'un sous l'autre, chacun dans sa bande (découpage : couloirs-numeration.js), les dizaines sous les
     dizaines ; la bande se voit, en couloir, quand on compare ; elle ne se voit pas sur le fond commun, où l'on peut
     poser les éléments partout, et où « Réunir » les met ensemble (manipulation-reunir.js).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : la taille des cases dépend du niveau et du nombre de bandes, le moins possible des nombres : ajouter
     une dizaine ne fait pas bouger les autres éléments. Sorti de manipulation.js ; membres ajoutés à Manip par
     declarerPartie. */
import { toast } from "../coeur/messages.js";
import { $ } from "../coeur/page.js";
import { decouperLesCouloirs, ECART_DES_ELEMENTS } from "./couloirs-numeration.js";
import { Manip, MANIP_SUP, tailleCaseNiveau } from "./manipulation.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { RANGS, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./couloirs-numeration.js").CadreDuNombre} CadreDuNombre */
/** Un élément à ranger, sans sa place. @typedef {{rang: Rang, numero?: number, nombre?: number}} ElementARanger */
/** @typedef {import("./couloirs-numeration.js").DecoupageDesCouloirs} DecoupageDesCouloirs */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    caseZ: (zone: HTMLElement) => number, cadreDuNombre: (zone: HTMLElement, place?: number) => CadreDuNombre,
 *    bandeDuNombre: (zone: HTMLElement, place?: number) => CadreDuNombre,
 *    largeurDeLaLegende: (zone: HTMLElement) => number, decoupageDesCouloirs: (zone: HTMLElement) => DecoupageDesCouloirs,
 *    elementsDuNombreSeul: (n: number, place?: number) => ElementARanger[],
 *    ranger: (n: number, zone: HTMLElement) => ElementManip[],
 *    rangerDansSaBande: (place: number, zone: HTMLElement) => ElementManip[],
 *    placeDansSaBande: (zone: HTMLElement, place: number, rang: Rang, indice: number) => {x: number, y: number},
 *    elementsAReunir: (zone: HTMLElement) => ElementManip[], aRanger: boolean, rangerAuProchainRendu: () => void,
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
   *  fond commun, les chiffres des nombres, qu'un paquet ne change pas. */
  decoupageDesCouloirs(zone) {
    const styles = stylesDesNombres(),
      rangs = /** @type {Rang[]} */ ([...rangsActifs()].reverse()),
      cadre = this.bandeDuNombre(zone),
      zoom = this.zoom(),
      poses = Tableau.nombres().map((nombre, place) => {
        const siens = Tableau.enCouloirs() ? this.elementsDuNombre(place) : this.elementsDuNombreSeul(nombre);
        return rangs.map(rang => siens.filter(bloc => bloc.rang === rang).length);
      }),
      prevus = rangs.map((_, i) => (rangs.length > 2 && poses.every(comptes => comptes[i] <= 5) ? 5 : 10)),
      aspects = styles.map(style => [style.repr, style.sens]),
      cle = JSON.stringify([aspects, rangs, cadre, zoom, prevus, zoom > 1 ? poses : null]);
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
      couloirs((place, i) => Math.max(1, poses[place][i])),
      cadre,
      zoom
    );
    dernierDecoupage = { cle, decoupage };
    return decoupage;
  },
  /** Les éléments d'un nombre, du rang le plus haut aux unités. place : la sienne, s'il y en a plusieurs */
  elementsDuNombreSeul(n, place = 0) {
    const parRang = Tableau.chiffres(n);
    return /** @type {Rang[]} */ (["m", "c", "d", "u"]).flatMap(rang =>
      Array.from({ length: parRang[rang] }, (_, k) => ({
        rang,
        ...(rang === "u" ? { numero: k % 10 } : {}),
        ...(place ? { nombre: place } : {}),
      }))
    );
  },
  /* disposition rangée d'un nombre seul : milliers, centaines, dizaines puis unités, de gauche à droite, chaque rang à la
     ligne */
  ranger(n, zone) {
    const elements = this.elementsDuNombreSeul(n),
      teinte = this.caseZ(zone),
      style = stylesDesNombres()[0],
      cadre = this.cadreDuNombre(zone);
    let x = 8,
      y = 8,
      hauteurLigne = 0,
      rangPrecedent = elements[0]?.rang;
    return elements.map(element => {
      const tailleBloc = this.dessin(element.rang, style),
        w = tailleBloc.w * teinte,
        h = tailleBloc.h * teinte,
        nouveauRang = element.rang !== rangPrecedent;
      if (nouveauRang || (x + w > cadre.w - 8 && x > 8)) {
        x = 8;
        y += hauteurLigne + teinte * (nouveauRang ? 0.8 : 0.5);
        hauteurLigne = 0;
      }
      const pose = {
        id: this.id(),
        ...element,
        x: x / cadre.w,
        y: Math.min(y, cadre.h - h) / Math.max(1, zone.clientHeight),
      };
      x += w + teinte * 0.5;
      hauteurLigne = Math.max(hauteurLigne, h);
      rangPrecedent = element.rang;
      return pose;
    });
  },
  /** La place du énième élément d'un rang dans la bande d'un nombre, en pixels dans la zone. */
  placeDansSaBande(zone, place, rang, indice) {
    const { cote, couloirs } = this.decoupageDesCouloirs(zone),
      bande = this.bandeDuNombre(zone, place),
      { marge, blocs } = couloirs[place],
      bloc = blocs[rang],
      x = bande.x + (bloc.depart + (indice % bloc.parLigne) * (bloc.w + ECART_DES_ELEMENTS)) * cote,
      y = bande.y + (marge + Math.floor(indice / bloc.parLigne) * (bloc.h + ECART_DES_ELEMENTS)) * cote;
    return {
      x: Math.max(bande.x, Math.min(x, bande.x + bande.w - bloc.w * cote)),
      y: Math.max(bande.y, Math.min(y, bande.y + bande.h - bloc.h * cote)),
    };
  },
  /** Les éléments d'un nombre, rangés dans sa bande : un bloc par rang. */
  rangerDansSaBande(place, zone) {
    const poses = /** @type {Map<Rang, number>} */ (new Map()); // combien de chaque rang sont déjà placés
    return this.elementsDuNombreSeul(Tableau.nombres()[place], place).map(element => {
      const dejaPoses = poses.get(element.rang) || 0,
        { x, y } = this.placeDansSaBande(zone, place, element.rang, dejaPoses);
      poses.set(element.rang, dejaPoses + 1);
      return { id: this.id(), ...element, x: x / zone.clientWidth, y: y / Math.max(1, zone.clientHeight) };
    });
  },
  /** Les éléments que « Réunir » rapproche : ceux qui sont posés, paquets et dizaines cassées compris ; ceux des nombres,
   *  s'ils ne vont plus ensemble (un nombre posé autrement qu'à la main). */
  elementsAReunir(zone) {
    const nombres = Tableau.nombres();
    return nombres.every((nombre, place) => this.totalDuNombre(place) === nombre)
      ? this.etat().items
      : nombres.flatMap((_, place) => this.rangerDansSaBande(place, zone));
  },
  /** Tout se rangera au prochain rendu : un nombre de plus ou de moins, « Réunir ». */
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
    if (!Tableau.plusieursNombres()) return this.ranger(Tableau.nombre(), zone);
    return Tableau.nombres().flatMap((_, place) => this.rangerDansSaBande(place, zone));
  },
  /** Range tous les nombres de nouveau ; chaque élément garde son identifiant : on le suit des yeux jusqu'à sa nouvelle
   *  place (animerLesPlaces). */
  rangerTout(zone) {
    const avant = [...this.etat().items],
      decoupage = Tableau.enCouloirs() && this.decoupageDesCouloirs(zone),
      ranges = Tableau.nombresReunis() ? this.reunis(this.elementsAReunir(zone), zone) : this.rangementDesNombres(zone);
    for (const element of ranges) {
      const meme = avant.findIndex(ancien => ancien.id === element.id),
        place =
          meme >= 0
            ? meme
            : avant.findIndex(ancien => ancien.rang === element.rang && (ancien.nombre || 0) === (element.nombre || 0));
      if (place >= 0) element.id = avant.splice(place, 1)[0].id;
    }
    this.choisis.clear();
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
    for (const place of changes) {
      const ranges = this.rangerDansSaBande(place, zone);
      this.ecrire(etat => {
        etat.items = [...etat.items.filter(bloc => this.placeDuNombre(bloc) !== place), ...ranges];
      });
    }
  },
  /** Accorde les éléments aux nombres avant de les dessiner ; tout se range quand un nombre s'ajoute ou s'en va, quand on
   *  les réunit ou les compare, et quand la place change. */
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
  /** Où poser un élément qui rejoint les siens (ou tous ceux de son rang, si on a réuni les nombres) : à leur suite, ou à la
   *  place libre la plus proche si on y a déjà posé autre chose. */
  placeSuivante(bloc, elements, zone) {
    const place = this.placeDuNombre(bloc),
      reunis = Tableau.nombresReunis(),
      memes = elements.filter(autre => autre.rang === bloc.rang && (reunis || this.provenanceDe(autre) === place)),
      { w, h } = this.dessinItem(bloc),
      voulue = reunis
        ? this.placesReunies([...memes, bloc], bloc.rang, zone).get(bloc.id)
        : this.placeDansSaBande(zone, place, bloc.rang, memes.length),
      [x, y] = this.placeLibre(
        elements,
        zone,
        this.cadreDuNombre(zone, place),
        { pts: [], w, h },
        voulue || { x: 0, y: 0 }
      );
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
