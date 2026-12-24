/* PROBLÈMES · « MANIPULER » (demande du 14 novembre 2026) : les objets de l'illustration deviennent des
   éléments à déplacer sur un tapis, avec les gestes et les outils du tableau Numération (tableaux/manipulation.js) :
   · un clic court sur un objet le sélectionne (Maj ou Ctrl : l'ajoute ou le retire) ; maintenir le clic dans le vide
   trace une sélection de zone (forme choisie dans les Réglages de la Numération) ; maintenir le clic sur un objet le
   déplace, avec toute la sélection ; Suppr retire la sélection ; Échap la vide ;
   · « Faire un paquet » : 10 éléments identiques (sélectionnés, ou entourés avec l'outil) deviennent 1 élément du rang
   supérieur : 10 objets → 1 barquette de 10 (la dizaine), 10 barquettes → 1 plateau de 100 (la centaine) ; avec la
   monnaie : 10 pièces de 1 € → 1 billet de 10 €, 10 billets de 10 € → 1 billet de 100 € ;
   · « Casser » : une barquette (un plateau, un billet) redevient 10 éléments du rang inférieur (double-clic aussi).
   Au départ, les quantités données par l'énoncé (pas la quantité cherchée), chacune dans la couleur de sa barre du
   schéma ; au-delà de 20, déjà en barquettes de 10. Dessins : Probleme.element (rituels/problemes.js), communs avec
   l'illustration. Réutilisés du tableau Numération : Manip.contour, Manip.dedans, Manip.forme, Manip.retour,
   Manip.attention (panneau « Attention ») et les styles .manipulationTapis, .pieceManipulable, .manipulationCadre, .calqueLasso.
   État : en mémoire seulement, pour le problème affiché (un nouveau problème repart de ses quantités).
   Couche : fonctions (rituels/).
   Données : rien d'écrit : l'état (éléments posés, sélection) reste en mémoire pour le problème affiché.
   Accroches : aucune.
   Pourquoi ainsi : Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Probleme } from "./problemes.js";
import { COULEURS_DES_PARTIES, COULEURS_DES_SCHEMAS } from "./rituels-couleurs.js";
import { Manip } from "../tableaux/manipulation.js";
import { RANGS } from "../tableaux/tableaux.js";

/** @typedef {import("./problemes.js").ProblemeAffiche} ProblemeAffiche */
/** @typedef {import("./problemes-dessins.js").SchemaDeProbleme} SchemaDeProbleme */
/** @typedef {import("./problemes-dessins.js").PartieDeSchema} PartieDeSchema */
/** @typedef {import("./problemes-manipuler-gestes.js").EtatDuTapis} EtatDuTapis */
/** @typedef {import("./problemes-manipuler-gestes.js").PieceDuTapis} PieceDuTapis */
/** Un groupe d'objets du tapis : sa valeur, la couleur de sa barre du schéma et son nom.
 *  @typedef {{valeur: number, couleur: string, nom: string}} GroupeDuTapis */
/** Un bloc d'objets rangés : sa taille en cases et ses objets (rang, groupe, position en cases).
 *  @typedef {{w: number, h: number, items: Array<{rang: string, numeroGroupe: number, x: number, y: number}>}} BlocDuTapis */
/** Les membres de « Manipuler » ; ceux que les gestes et les paquets ajoutent par declarerPartie y sont
 *  déclarés aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, etat: ?EtatDuTapis, choisis: Set<string>,
 *    mode: ?string, zone: ?HTMLElement, essais?: number, NEUTRE: string,
 *    nom: (rang: string, n: number, e: string) => string, cle: (probleme: ProblemeAffiche) => string,
 *    groupes: (probleme: ?ProblemeAffiche) => GroupeDuTapis[], bloc: (valeur: number, e: string, indexGroupe: number, paquets?: boolean) => BlocDuTapis,
 *    depart: (probleme: ProblemeAffiche, largeur: number, hauteur: number) => EtatDuTapis, id: () => string,
 *    couleurDuGroupe: (indexGroupe: number) => string, monter: (boite: ?HTMLElement, probleme: ProblemeAffiche) => void,
 *    choisir: (outil: string) => void, apresOutil: (outil: string) => void, rendre: () => void, compter: () => void,
 *    marquer: (id: string, actif: boolean) => void, viderSel: () => void, retirerSel: () => boolean}
 *    & import("./problemes-manipuler-gestes.js").MembresDesGestes} MembresDeManip */

/** Au-delà de ce nombre d'objets, le tapis serait illisible et la page trop lourde. */
const OBJETS_AU_PLUS = 10000;
/** Un groupe d'objets du tapis : sa valeur, la couleur de sa barre du schéma et son nom. */
const faireGroupe = (/** @type {number} */ valeur, /** @type {string} */ couleurPiece, nom = "") => ({
  valeur: valeur,
  couleur: couleurPiece,
  nom,
});

/** Les quantités de départ d'un schéma de comparaison : les deux quantités connues, ou la plus petite et l'écart « de plus ».
 *  @param {SchemaDeProbleme} schema @returns {GroupeDuTapis[]} */
function groupesDeComparaison(schema) {
  const [premier, second] = schema.comparees,
    conn = schema.comparees
      .map((terme, i) => (terme.inconnue ? null : faireGroupe(terme.valeur, COULEURS_DES_PARTIES[i], terme.n)))
      .filter(/** @type {(groupe: ?GroupeDuTapis) => groupe is GroupeDuTapis} */ (/** @type {unknown} */ (Boolean)));
  if (schema.ecart.inconnue) return conn;
  const plus = faireGroupe(schema.ecart.valeur, COULEURS_DES_SCHEMAS.ecart, "de plus");
  if (!premier.inconnue && !second.inconnue) return [conn[0], plus]; // « … en a 3 de plus » : on construit la 2ᵉ quantité
  const inconnu = premier.inconnue ? premier : second,
    connu = premier.inconnue ? second : premier;
  return inconnu.valeur > connu.valeur ? [...conn, plus] : conn;
}

/** Les quantités de départ d'un schéma : celles que donne l'énoncé, pas celle que l'on cherche.
 *  @param {SchemaDeProbleme} schema @param {boolean} enDeuxEtapes @returns {GroupeDuTapis[]} */
function groupesDuSchema(schema, enDeuxEtapes) {
  if (schema.k === "pt") {
    /* le tout est donné (« il y a 12 billes… ») : on part de lui ; sinon (ou problème en deux étapes) : des parties */
    if (!schema.tout.inconnue && !enDeuxEtapes)
      return [faireGroupe(schema.tout.valeur, COULEURS_DES_SCHEMAS.neutre, schema.tout.etiquette || "")];
    return schema.parties
      .map((partie, i) =>
        partie.inconnue ? null : faireGroupe(partie.valeur, COULEURS_DES_PARTIES[i % 3], partie.etiquette || "")
      )
      .filter(/** @type {(groupe: ?GroupeDuTapis) => groupe is GroupeDuTapis} */ (/** @type {unknown} */ (Boolean)));
  }
  if (schema.k === "comp") return groupesDeComparaison(schema);
  if (!schema.part.inconnue && !schema.nombreInconnu)
    return Array.from({ length: schema.n }, () =>
      faireGroupe(schema.part.valeur, COULEURS_DES_SCHEMAS.groupesEgaux, "")
    );
  return [faireGroupe(schema.tout.valeur, COULEURS_DES_SCHEMAS.groupesEgaux, "")];
}

/** « Manipuler » : les objets de l'illustration d'un problème deviennent des éléments à déplacer, grouper en paquets et casser, sur un tapis. */
const PbManip = /** @type {MembresDeManip & ThisType<MembresDeManip>} */ ({
  /** Les gestes et les paquets (problemes-manipuler-gestes.js) ajoutent leurs membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`PbManip.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  etat: null,
  choisis: new Set(),
  mode: null,
  zone: null,
  NEUTRE: COULEURS_DES_SCHEMAS.neutre,
  /** Le nom d'un rang (objets ou monnaie). @param {string} rang @param {number} n @param {string} e @returns {string} */
  nom(rang, n, e) {
    if (e === "€")
      return rang === "u"
        ? `${n} pièce${n > 1 ? "s" : ""} de 1 €`
        : `${n} billet${n > 1 ? "s" : ""} de ${rang === "d" ? 10 : 100} €`;
    return `${n} ${n > 1 ? RANGS[rang].nom : RANGS[rang].singulier}`;
  },
  /** Ce qui reconnaît le problème affiché : son texte et ses schémas. @param {ProblemeAffiche} probleme @returns {string} */
  cle(probleme) {
    return JSON.stringify([probleme.texte, probleme.schemas]);
  },
  /** Les quantités de départ, ou aucune quand il y aurait trop d'objets à poser (« Manipuler » n'est alors pas proposé).
   *  @param {?ProblemeAffiche} probleme @returns {GroupeDuTapis[]} */
  groupes(probleme) {
    const schema = /** @type {SchemaDeProbleme|undefined} */ (probleme?.schemas?.[0]);
    if (!schema || !Probleme.illu(probleme)) return [];
    const groupes = groupesDuSchema(schema, !!probleme?.suite);
    const nombreObjets = groupes.reduce((somme, groupe) => somme + groupe.valeur, 0);
    return nombreObjets > OBJETS_AU_PLUS ? [] : groupes;
  },
  /** Un groupe rangé en bloc (en cases) : des rangées de 5 ; en paquets (dès qu'une quantité dépasse 20) : plateaux,
   *  barquettes, puis objets. @param {number} valeur @param {string} e @param {number} indexGroupe @param {boolean} [paquets]
   *  @returns {BlocDuTapis} */
  bloc(valeur, e, indexGroupe, paquets = valeur > 20) {
    const elementDe = (/** @type {string} */ rang) => Probleme.element(rang, e),
      objet = elementDe("u"),
      elements = [],
      pas = objet.w + 0.3;
    let y = 0,
      larg = 0;
    const enPaquets = paquets && valeur >= 10,
      plateaux = enPaquets ? Math.floor(valeur / 100) : 0,
      barquettes = enPaquets ? Math.floor((valeur % 100) / 10) : 0,
      objets = enPaquets ? valeur % 10 : valeur;
    if (plateaux) {
      const plateau = elementDe("c");
      for (let k = 0; k < plateaux; k++)
        elements.push({ rang: "c", numeroGroupe: indexGroupe, x: k * (plateau.w + 0.4), y: 0 });
      larg = plateaux * (plateau.w + 0.4) - 0.4;
      y += plateau.h + 0.4;
    }
    if (barquettes) {
      const barquette = elementDe("d");
      for (let k = 0; k < barquettes; k++) {
        elements.push({ rang: "d", numeroGroupe: indexGroupe, x: 0, y });
        y += barquette.h + 0.3;
      }
      larg = Math.max(larg, barquette.w);
    }
    for (let i = 0; i < objets; i++)
      elements.push({
        rang: "u",
        numeroGroupe: indexGroupe,
        x: (i % 5) * pas,
        y: y + Math.floor(i / 5) * (objet.h + 0.3),
      });
    if (objets) {
      larg = Math.max(larg, Math.min(objets, 5) * pas - 0.3);
      y += Math.ceil(objets / 5) * (objet.h + 0.3) - 0.3;
    }
    return { w: larg, h: y, items: elements };
  },
  /** La disposition de départ : les blocs côte à côte, la plus grande case qui tient dans le tapis.
   *  @param {ProblemeAffiche} probleme @param {number} largeur @param {number} hauteur @returns {EtatDuTapis} */
  depart(probleme, largeur, hauteur) {
    const e = Probleme.illu(probleme),
      groupes = this.groupes(probleme),
      enPaquets = groupes.some(groupe => groupe.valeur > 20),
      blocs = groupes.map((groupe, i) => this.bloc(groupe.valeur, e, i, enPaquets));
    /** Essaie de ranger les blocs en lignes à une taille de case donnée ; rend leurs positions et la place prise. */
    const placer = (/** @type {number} */ taille) => {
      const position = [];
      let x = 0,
        y = 0,
        hauteurLigne = 0,
        largeurDesBlocs = 0;
      for (const bloc of blocs) {
        const w = bloc.w * taille,
          h = bloc.h * taille;
        if (x > 0 && x + w > largeur - 24) {
          x = 0;
          y += hauteurLigne + taille * 1.4;
          hauteurLigne = 0;
        }
        position.push([x, y]);
        x += w + taille * 1.6;
        hauteurLigne = Math.max(hauteurLigne, h);
        largeurDesBlocs = Math.max(largeurDesBlocs, x - taille * 1.6);
      }
      return { positions: position, largeur: largeurDesBlocs, haut: y + hauteurLigne };
    };
    let petite = 4,
      grande = 64;
    for (let k = 0; k < 18; k++) {
      const milieu = (petite + grande) / 2,
        essai = placer(milieu);
      if (essai.haut <= hauteur - 24 && essai.largeur <= largeur - 24) petite = milieu;
      else grande = milieu;
    }
    const mesure = placer(petite),
      departX = (largeur - mesure.largeur) / 2,
      departY = (hauteur - mesure.haut) / 2,
      items = /** @type {PieceDuTapis[]} */ ([]);
    blocs.forEach((bloc, i) =>
      bloc.items.forEach(element =>
        items.push({
          id: this.id(),
          rang: element.rang,
          numeroGroupe: element.numeroGroupe,
          x: (departX + mesure.positions[i][0] + element.x * petite) / largeur,
          y: (departY + mesure.positions[i][1] + element.y * petite) / hauteur,
        })
      )
    );
    return { cle: this.cle(probleme), pictogramme: e, groupes, coefficientTaille: petite / largeur, items };
  },
  /** Un identifiant d'objet du tapis, tiré au hasard. */
  id: () => "m" + Math.random().toString(36).slice(2, 8),
  /** La couleur du groupe d'un objet (neutre sans groupe). @param {number} indexGroupe @returns {string} */
  couleurDuGroupe(indexGroupe) {
    return indexGroupe >= 0 ? this.etat?.groupes[indexGroupe]?.couleur || this.NEUTRE : this.NEUTRE;
  },
  /** Le tapis, sous le schéma ; reprend le problème affiché (positions gardées tant que c'est le même).
   *  @param {?HTMLElement} boite @param {ProblemeAffiche} probleme */
  monter(boite, probleme) {
    if (!boite) return;
    const e = Probleme.illu(probleme),
      groupes = this.groupes(probleme);
    const avecNom = groupes.filter(groupe => groupe.nom),
      nomsDistincts = [
        ...new Map(
          avecNom.map(groupe => /** @type {[string, GroupeDuTapis]} */ ([groupe.nom + groupe.couleur, groupe]))
        ).values(),
      ];
    boite.innerHTML = html`<div class="manipulationBarre">
        <button class="btn" id="manipulationPaquet"
          title="Faire un paquet : 10 éléments identiques deviennent 1 élément du rang supérieur (sélectionnés, ou entourés)">${svg("paquet", "iconeSvg iconeDansTexte")}Faire un paquet</button>
        <button class="btn" id="manipulationCasser"
          title="Casser : une barquette de 10 (un plateau, un billet) redevient 10 éléments (double-clic aussi)">${svg("casser", "iconeSvg iconeDansTexte")}Casser</button>
        <button class="btn" id="manipulationRetirer" title="Retirer les éléments sélectionnés (Suppr)">${svg("corbeille", "iconeSvg iconeDansTexte")}Retirer</button>
        <button class="btn" id="manipulationRemise" title="Remettre les objets de départ">${svg("annuler", "iconeSvg iconeDansTexte")}Remettre</button>
        <span class="manipulationCompte" id="compteurManipulation" aria-live="polite"></span><span class="manipulationLegende">${nomsDistincts.map(groupe => html`<span class="manipulationLegendeEntree"><i style="background:${groupe.couleur}"></i>${groupe.nom}</span>`)}</span></div>
      <div class="manipulationPlateau" id="zoneDeManipulation"
        title="Clic : choisir un objet · maintenir dans le vide : choisir une zone · maintenir sur un objet : le déplacer · double-clic : casser"></div>`;
    const tapis = /** @type {HTMLElement} */ ($("#zoneDeManipulation", boite));
    this.zone = tapis;
    /* tapis pas encore mesurable (vue cachée) : on attend qu'il le soit */
    if (tapis.clientWidth < 40 || tapis.clientHeight < 40) {
      if ((this.essais = (this.essais || 0) + 1) < 30)
        requestAnimationFrame(() => boite.isConnected && this.monter(boite, probleme));
      return;
    }
    this.essais = 0;
    if (this.etat?.cle !== this.cle(probleme) || this.etat.pictogramme !== e) {
      this.etat = this.depart(probleme, tapis.clientWidth, tapis.clientHeight);
      this.choisis.clear();
      this.mode = null;
    }
    elementExige("#manipulationPaquet", boite).onclick = () => this.choisir("paquet");
    elementExige("#manipulationCasser", boite).onclick = () => this.choisir("casser");
    elementExige("#manipulationRetirer", boite).onclick = () => {
      if (!this.retirerSel())
        toast("Sélectionnez d'abord des objets : un clic, ou maintenir le clic dans le vide pour entourer une zone.");
    };
    elementExige("#manipulationRemise", boite).onclick = () => {
      this.etat = this.depart(probleme, tapis.clientWidth, tapis.clientHeight);
      this.choisis.clear();
      this.mode = null;
      this.rendre();
    };
    this.brancherCadre(tapis);
    this.rendre();
  },
  /** Un clic sur l'outil allumé l'éteint ; avec des éléments sélectionnés, « Faire un paquet » et « Casser » agissent sur eux.
   *  @param {string} outil */
  choisir(outil) {
    if (this.mode !== outil && this.choisis.size && this.surSelection(outil)) return;
    this.mode = this.mode === outil ? null : outil;
    this.choisis.clear();
    this.rendre();
    if (this.mode === "casser") toast("Cliquez sur une barquette de 10 (un plateau, un billet) pour la casser en 10.");
    if (this.mode === "paquet") toast("Entourez 10 éléments identiques.");
  },
  /** Après un outil : le quitte si besoin, puis redessine le tapis. @param {string} outil */
  apresOutil(outil) {
    if (Manip.retour(outil)) {
      this.mode = null;
      this.choisis.clear();
    }
    this.rendre();
  },
  /** Redessine tous les objets du tapis et remet à jour les boutons et le compte. */
  rendre() {
    const tapis = this.zone;
    if (!tapis?.isConnected || !this.etat) return;
    const largeur = tapis.clientWidth,
      taille = this.etat.coefficientTaille * largeur,
      e = this.etat.pictogramme,
      ids = new Set(this.etat.items.map(i => i.id));
    [...this.choisis].forEach(id => {
      if (!ids.has(id)) this.choisis.delete(id);
    });
    tapis.innerHTML = html`<div class="manipulationTapis${this.mode ? " m-" + this.mode : ""}${this.mode === "paquet" ? " lasso" : ""}"></div>`;
    const surface = /** @type {HTMLElement} */ ($(".manipulationTapis", tapis));
    // une pastille déplaçable par élément du tapis ; l'unité (hors euros) reçoit un halo de la couleur de son groupe
    for (const piece of this.etat.items) {
      const element = Probleme.element(piece.rang, e, this.couleurDuGroupe(piece.numeroGroupe)),
        elementHtml = element.svg,
        haloHtml =
          e !== "€" && piece.rang === "u"
            ? html`<circle cx="5" cy="5" r="4.7" fill="${this.couleurDuGroupe(piece.numeroGroupe)}" fill-opacity=".16" stroke="${this.couleurDuGroupe(piece.numeroGroupe)}" stroke-opacity=".6" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`
            : "";
      const pastille = el(
        "div",
        {
          class: `pieceManipulable${this.choisis.has(piece.id) ? " elementChoisi" : ""}`,
          "data-rang-piece": piece.rang,
        },
        html`<svg viewBox="0 0 ${element.w * 10} ${element.h * 10}" aria-hidden="true">${html.brut(haloHtml)}${html.brut(elementHtml)}</svg>`
      );
      Object.assign(pastille.style, {
        left: piece.x * 100 + "%",
        top: piece.y * 100 + "%",
        width: element.w * taille + "px",
        height: element.h * taille + "px",
      });
      pastille.dataset.id = piece.id;
      surface.append(pastille);
      this.brancherItem(pastille, piece);
    }
    this.brancherLasso(surface);
    const barre = tapis.parentElement;
    barre?.querySelector("#manipulationPaquet")?.classList.toggle("on", this.mode === "paquet");
    barre?.querySelector("#manipulationCasser")?.classList.toggle("on", this.mode === "casser");
    this.compter();
  },
  /** Ce que vaut la sélection (aide au comptage). */
  compter() {
    const k = this.zone?.parentElement?.querySelector("#compteurManipulation");
    if (!k) return;
    const selection = /** @type {EtatDuTapis} */ (this.etat).items.filter(i => this.choisis.has(i.id)),
      total = selection.reduce((cumul, i) => cumul + RANGS[i.rang].valeur, 0);
    k.textContent = selection.length
      ? `Sélection : ${total}${/** @type {EtatDuTapis} */ (this.etat).pictogramme === "€" ? " €" : ""}`
      : "";
  },
  /** Ajoute ou retire un objet de la sélection (sans tout redessiner). @param {string} id @param {boolean} actif */
  marquer(id, actif) {
    if (actif) this.choisis.add(id);
    else this.choisis.delete(id);
    this.zone?.querySelector(`.pieceManipulable[data-id="${id}"]`)?.classList.toggle("elementChoisi", actif);
    this.compter();
  },
  /** Vide la sélection. */
  viderSel() {
    this.choisis.clear();
    this.zone
      ?.querySelectorAll(".pieceManipulable.elementChoisi")
      .forEach(element => element.classList.remove("elementChoisi"));
    this.compter();
  },
  /** Retire du tapis les objets sélectionnés ; dit s'il y en avait. */
  retirerSel() {
    if (!this.choisis.size) return false;
    const ids = new Set(this.choisis);
    this.choisis.clear();
    /** @type {EtatDuTapis} */ (this.etat).items = /** @type {EtatDuTapis} */ (this.etat).items.filter(
      i => !ids.has(i.id)
    );
    this.rendre();
    return true;
  },
});
/* Suppr retire la sélection, Échap la vide (le tapis est affiché et l'on n'écrit pas dans un champ) */
addEventListener(
  "keydown",
  evenement => {
    const tapis = PbManip.zone;
    if (
      !tapis?.isConnected ||
      !PbManip.choisis.size ||
      /** @type {Partial<Element>} */ (evenement.target).matches?.("input,textarea,select,[contenteditable]")
    )
      return;
    if (evenement.key === "Delete" || evenement.key === "Backspace") {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      PbManip.retirerSel();
    } else if (evenement.key === "Escape") {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      PbManip.viderSel();
    }
  },
  true
);

export { PbManip };
