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
   Manip.attention (panneau « Attention ») et les styles .manipulationTapis, .pieceManipulable, .mnpCadre, .calqueLasso.
   État : en mémoire seulement, pour le problème affiché (un nouveau problème repart de ses quantités).
   Couche : fonctions (rituels/).
   Données : rien d'écrit : l'état (éléments posés, sélection) reste en mémoire pour le problème affiché.
   Accroches : aucune.
   Pourquoi ainsi : Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Probleme } from "./problemes.js";
import { Manip, MANIP_INF, MANIP_SUP } from "../tableaux/manipulation.js";
import { RANGS } from "../tableaux/tableaux.js";

const COUL = ["#2f6fd6", "#d9601f", "#2a8f51"];
/** Un groupe d'objets du tapis : sa valeur, la couleur de sa barre du schéma et son nom. */
const faireGroupe = (valeur, couleurPiece, nom = "") => ({ valeur: valeur, coul: couleurPiece, nom });

/** Les quantités de départ d'un schéma de comparaison : les deux quantités connues, ou la plus petite et l'écart « de plus ».
 *  @param {object} schema @returns {object[]} */
function groupesDeComparaison(schema) {
  const [premier, second] = schema.comparees,
    conn = schema.comparees
      .map((terme, i) => (terme.inconnue ? null : faireGroupe(terme.valeur, COUL[i], terme.n)))
      .filter(Boolean);
  if (schema.ecart.inconnue) return conn;
  const plus = faireGroupe(schema.ecart.valeur, "#b07a14", "de plus");
  if (!premier.inconnue && !second.inconnue) return [conn[0], plus]; // « … en a 3 de plus » : on construit la 2ᵉ quantité
  const inconnu = premier.inconnue ? premier : second,
    connu = premier.inconnue ? second : premier;
  return inconnu.valeur > connu.valeur ? [...conn, plus] : conn;
}

/** « Manipuler » : les objets de l'illustration d'un problème deviennent des éléments à déplacer, grouper en paquets et casser, sur un tapis. */
const PbManip = {
  etat: null,
  choisis: new Set(),
  mode: null,
  zone: null,
  NEUTRE: "#56687b",
  /* nom d'un rang (objets ou monnaie) */
  nom(rang, n, e) {
    if (e === "€")
      return rang === "u"
        ? `${n} pièce${n > 1 ? "s" : ""} de 1 €`
        : `${n} billet${n > 1 ? "s" : ""} de ${rang === "d" ? 10 : 100} €`;
    return `${n} ${n > 1 ? RANGS[rang].nom : RANGS[rang].sg}`;
  },
  cle(probleme) {
    return JSON.stringify([probleme.texte, probleme.schemas]);
  },
  /* les quantités de départ : celles que donne l'énoncé, pas celle que l'on cherche */
  groupes(probleme) {
    const schema = probleme?.schemas?.[0];
    if (!schema || !Probleme.illu(probleme)) return [];
    if (schema.k === "pt") {
      const parts = schema.parties
        .map((partie, i) => (partie.inconnue ? null : faireGroupe(partie.valeur, COUL[i % 3], partie.etiquette || "")))
        .filter(Boolean);
      /* le tout est donné (« il y a 12 billes… ») : on part de lui ; sinon (ou problème en deux étapes) : des parties */
      return !schema.tout.inconnue && !probleme.suite
        ? [faireGroupe(schema.tout.valeur, this.NEUTRE, schema.tout.etiquette || "")]
        : parts;
    }
    if (schema.k === "comp") return groupesDeComparaison(schema);
    if (!schema.part.inconnue && !schema.nombreInconnu)
      return Array.from({ length: schema.n }, () => faireGroupe(schema.part.valeur, "#7048c2", ""));
    return [faireGroupe(schema.tout.valeur, "#7048c2", "")];
  },
  /* un groupe rangé en bloc (en cases) : des rangées de 5 ; en paquets (dès qu'une quantité dépasse 20) : plateaux,
     barquettes, puis objets */
  bloc(valeur, e, indexGroupe, paquets = valeur > 20) {
    const elementDe = rang => Probleme.element(rang, e),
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
  /* disposition de départ : les blocs côte à côte, la plus grande case qui tient dans le tapis */
  depart(probleme, largeur, hauteur) {
    const e = Probleme.illu(probleme),
      groupes = this.groupes(probleme),
      enPaquets = groupes.some(groupe => groupe.valeur > 20),
      blocs = groupes.map((groupe, i) => this.bloc(groupe.valeur, e, i, enPaquets));
    /** Essaie de ranger les blocs en lignes à une taille de case donnée ; rend leurs positions et la place prise. */
    const placer = taille => {
      const position = [];
      let x = 0,
        y = 0,
        hauteurLigne = 0,
        larg = 0;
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
        larg = Math.max(larg, x - taille * 1.6);
      }
      return { pos: position, larg, haut: y + hauteurLigne };
    };
    let petite = 4,
      grande = 64;
    for (let k = 0; k < 18; k++) {
      const milieu = (petite + grande) / 2,
        essai = placer(milieu);
      if (essai.haut <= hauteur - 24 && essai.larg <= largeur - 24) petite = milieu;
      else grande = milieu;
    }
    const mesure = placer(petite),
      departX = (largeur - mesure.larg) / 2,
      departY = (hauteur - mesure.haut) / 2,
      items = [];
    blocs.forEach((bloc, i) =>
      bloc.items.forEach(element =>
        items.push({
          id: this.id(),
          rang: element.rang,
          numeroGroupe: element.numeroGroupe,
          x: (departX + mesure.pos[i][0] + element.x * petite) / largeur,
          y: (departY + mesure.pos[i][1] + element.y * petite) / hauteur,
        })
      )
    );
    return { cle: this.cle(probleme), pictogramme: e, groupes, coefficientTaille: petite / largeur, items };
  },
  id: () => "m" + Math.random().toString(36).slice(2, 8),
  coul(indexGroupe) {
    return indexGroupe >= 0 ? this.etat?.groupes[indexGroupe]?.coul || this.NEUTRE : this.NEUTRE;
  },
  /* le tapis, sous le schéma ; reprend le problème affiché (positions gardées tant que c'est le même) */
  monter(boite, probleme) {
    if (!boite) return;
    const e = Probleme.illu(probleme),
      groupes = this.groupes(probleme);
    const avecNom = groupes.filter(groupe => groupe.nom),
      nomsDistincts = [...new Map(avecNom.map(groupe => [groupe.nom + groupe.coul, groupe])).values()];
    boite.innerHTML = html`<div class="pbMpBar">
        <button class="btn" id="pbMpPaquet"
          title="Faire un paquet : 10 éléments identiques deviennent 1 élément du rang supérieur (sélectionnés, ou entourés)">${html.brut(svg("paquet", "iconeSvg iconeDansTexte"))}Faire un paquet</button>
        <button class="btn" id="pbMpCasser"
          title="Casser : une barquette de 10 (un plateau, un billet) redevient 10 éléments (double-clic aussi)">${html.brut(svg("casser", "iconeSvg iconeDansTexte"))}Casser</button>
        <button class="btn" id="pbMpRetirer" title="Retirer les éléments sélectionnés (Suppr)">${html.brut(svg("corbeille", "iconeSvg iconeDansTexte"))}Retirer</button>
        <button class="btn" id="pbMpRaz" title="Remettre les objets de départ">${html.brut(svg("annuler", "iconeSvg iconeDansTexte"))}Remettre</button>
        <span class="pbMpCompte" id="pbMpCompte" aria-live="polite"></span><span class="pbMpLeg">${nomsDistincts.map(groupe => html`<span class="pbMpL"><i style="background:${groupe.coul}"></i>${groupe.nom}</span>`)}</span></div>
      <div class="pbMpZone" id="pbMpZone" title="Clic : choisir un objet · maintenir dans le vide : choisir une zone · maintenir sur un objet : le déplacer · double-clic : casser"></div>`;
    const tapis = $("#pbMpZone", boite);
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
    $("#pbMpPaquet", boite).onclick = () => this.choisir("paquet");
    $("#pbMpCasser", boite).onclick = () => this.choisir("casser");
    $("#pbMpRetirer", boite).onclick = () => {
      if (!this.retirerSel())
        toast("Sélectionnez d'abord des objets : un clic, ou maintenir le clic dans le vide pour entourer une zone.");
    };
    $("#pbMpRaz", boite).onclick = () => {
      this.etat = this.depart(probleme, tapis.clientWidth, tapis.clientHeight);
      this.choisis.clear();
      this.mode = null;
      this.rendre();
    };
    this.brancherCadre(tapis);
    this.rendre();
  },
  /* un clic sur l'outil allumé l'éteint ; avec des éléments sélectionnés, « Faire un paquet » et « Casser » agissent sur eux */
  choisir(outil) {
    if (this.mode !== outil && this.choisis.size && this.surSelection(outil)) return;
    this.mode = this.mode === outil ? null : outil;
    this.choisis.clear();
    this.rendre();
    if (this.mode === "casser") toast("Cliquez sur une barquette de 10 (un plateau, un billet) pour la casser en 10.");
    if (this.mode === "paquet") toast("Entourez 10 éléments identiques.");
  },
  /** Après un outil : le quitte si besoin, puis redessine le tapis. */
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
    const surface = $(".manipulationTapis", tapis);
    // une pastille déplaçable par élément du tapis ; l'unité (hors euros) reçoit un halo de la couleur de son groupe
    for (const piece of this.etat.items) {
      const element = Probleme.element(piece.rang, e, this.coul(piece.numeroGroupe)),
        elementHtml = element.svg,
        haloHtml =
          e !== "€" && piece.rang === "u"
            ? html`<circle cx="5" cy="5" r="4.7" fill="${this.coul(piece.numeroGroupe)}" fill-opacity=".16" stroke="${this.coul(piece.numeroGroupe)}" stroke-opacity=".6" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`
            : "";
      const pastille = el(
        "div",
        { class: `pieceManipulable r-${piece.rang}${this.choisis.has(piece.id) ? " elementChoisi" : ""}` },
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
    barre?.querySelector("#pbMpPaquet")?.classList.toggle("on", this.mode === "paquet");
    barre?.querySelector("#pbMpCasser")?.classList.toggle("on", this.mode === "casser");
    this.compter();
  },
  /* ce que vaut la sélection (aide au comptage) */
  compter() {
    const k = this.zone?.parentElement?.querySelector("#pbMpCompte");
    if (!k) return;
    const selection = this.etat.items.filter(i => this.choisis.has(i.id)),
      total = selection.reduce((cumul, i) => cumul + RANGS[i.rang].v, 0);
    k.textContent = selection.length ? `Sélection : ${total}${this.etat.pictogramme === "€" ? " €" : ""}` : "";
  },
  /** Ajoute ou retire un objet de la sélection (sans tout redessiner). */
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
    this.etat.items = this.etat.items.filter(i => !ids.has(i.id));
    this.rendre();
    return true;
  },
  /** Branche sur un objet le clic, le glisser-déposer et le double-clic (casser). */
  brancherItem(pastille, piece) {
    let dep = null;
    pastille.addEventListener("pointerdown", evenement => {
      if (this.mode === "paquet" || evenement.button > 0) return;
      evenement.preventDefault();
      evenement.stopPropagation();
      pastille.setPointerCapture?.(evenement.pointerId);
      const etaitSel = this.choisis.has(piece.id),
        ajout = evenement.shiftKey || evenement.ctrlKey || evenement.metaKey;
      if (this.mode !== "casser" && !etaitSel) {
        if (!ajout) this.viderSel();
        this.marquer(piece.id, true);
      }
      const groupe =
        this.mode === "casser" ? [pastille] : [...this.zone.querySelectorAll(".pieceManipulable.elementChoisi")];
      dep = {
        x: evenement.clientX,
        y: evenement.clientY,
        bouge: false,
        etaitSel,
        ajout,
        els: groupe.map(piece => ({ x: piece, gauche: piece.offsetLeft, haut: piece.offsetTop })),
      };
      groupe.forEach(piece => piece.classList.add("prise"));
    });
    pastille.addEventListener("pointermove", evenement => {
      if (!dep) return;
      if (evenement.buttons === 0) return lacher();
      const dx = evenement.clientX - dep.x,
        dy = evenement.clientY - dep.y;
      if (Math.hypot(dx, dy) > 4) dep.bouge = true;
      if (this.mode === "casser" || !dep.bouge) return;
      dep.els.forEach(pris => {
        pris.x.style.left = pris.gauche + dx + "px";
        pris.x.style.top = pris.haut + dy + "px";
      });
    });
    /** Fin du geste : un clic simple (sélection) ou un objet déposé à son nouvel endroit. */
    const lacher = () => {
      if (!dep) return;
      const prise = dep;
      dep = null;
      prise.els.forEach(pris => pris.x.classList.remove("prise"));
      if (this.mode === "casser") {
        if (!prise.bouge) this.casser(piece);
        return;
      }
      if (!prise.bouge) {
        if (prise.etaitSel && prise.ajout) this.marquer(piece.id, false);
        else if (prise.etaitSel) {
          this.viderSel();
          this.marquer(piece.id, true);
        }
        return;
      }
      const largeur = this.zone.clientWidth,
        hauteur = this.zone.clientHeight;
      for (const pris of prise.els) {
        const k = this.etat.items.findIndex(i => i.id === pris.x.dataset.id);
        if (k < 0) continue;
        const i = this.etat.items[k];
        i.x = Math.max(-0.02, Math.min(0.98, pris.x.offsetLeft / largeur));
        i.y = Math.max(-0.02, Math.min(0.95, pris.x.offsetTop / hauteur));
        this.etat.items.push(this.etat.items.splice(k, 1)[0]);
      } // l'élément déplacé passe devant
      this.rendre();
    };
    pastille.addEventListener("pointerup", lacher);
    pastille.addEventListener("pointercancel", lacher);
    pastille.addEventListener("dblclick", evenement => {
      evenement.stopPropagation();
      if (this.mode !== "casser") this.casser(piece);
    });
  },
  /* casser : 10 éléments du rang inférieur, en éventail (deux rangées de 5) ; ils gardent la couleur de leur groupe */
  eclater(piece) {
    const inf = MANIP_INF[piece.rang];
    if (!inf || inf === "m") return false;
    const tapis = this.zone,
      largeur = tapis.clientWidth,
      hauteur = tapis.clientHeight,
      taille = this.etat.coefficientTaille * largeur,
      modele = Probleme.element(inf, this.etat.pictogramme);
    const k = this.etat.items.findIndex(i => i.id === piece.id);
    if (k < 0) return false;
    this.etat.items.splice(k, 1);
    for (let i = 0; i < 10; i++) {
      const colonne = i % 5,
        row = Math.floor(i / 5);
      this.etat.items.push({
        id: this.id(),
        rang: inf,
        numeroGroupe: piece.numeroGroupe,
        x: Math.min(0.97, piece.x + (colonne * (modele.w * taille + taille * 0.3)) / largeur),
        y: Math.min(0.93, piece.y + (row * (modele.h * taille + taille * 0.3)) / hauteur),
      });
    }
    return true;
  },
  /** Casse un objet de rang supérieur en 10 éléments du rang inférieur. */
  casser(piece) {
    if (!MANIP_INF[piece.rang]) return toast(`Un objet seul ne se casse pas : c'est le plus petit élément.`, "warn");
    this.eclater(piece);
    this.choisis.delete(piece.id);
    this.apresOutil("casser");
  },
  /** Applique l'outil choisi aux objets déjà sélectionnés ; dit si c'est fait. */
  surSelection(outil) {
    const selection = this.etat.items.filter(i => this.choisis.has(i.id));
    if (!selection.length) return false;
    if (outil === "casser") {
      const cassables = selection.filter(i => MANIP_INF[i.rang]);
      if (!cassables.length) return false;
      cassables.forEach(i => this.eclater(i));
      this.choisis.clear();
      this.rendre();
      return true;
    }
    if (selection.length < 2) return false;
    this.paquetDe(selection, true);
    return true;
  },
  /* « Faire un paquet » : exactement 10 éléments identiques ; sinon, le panneau « Attention » du tableau de numération */
  paquetDe(selection, dejaSel) {
    const tapis = this.zone,
      e = this.etat.pictogramme,
      /** @type {Record<string, number>} */
      comptes = {};
    selection.forEach(i => (comptes[i.rang] = (comptes[i.rang] || 0) + 1));
    const rangs = Object.keys(comptes),
      rang = rangs[0],
      /** Termine l'outil « Faire un paquet » : vide la sélection ou quitte l'outil. */
      fin = () => {
        if (dejaSel) {
          this.choisis.clear();
          this.rendre();
        } else this.apresOutil("paquet");
      };
    if (!selection.length) return;
    if (rangs.length === 1 && comptes[rang] === 10 && rang !== "c") {
      const sup = MANIP_SUP[rang],
        centreX = selection.reduce((cumul, i) => cumul + i.x, 0) / 10,
        centreY = selection.reduce((cumul, i) => cumul + i.y, 0) / 10,
        ids = new Set(selection.map(i => i.id)),
        groupesPris = new Set(selection.map(i => i.numeroGroupe));
      tapis.querySelectorAll(".pieceManipulable").forEach(element => {
        if (ids.has(element.dataset.id)) element.classList.add("fond");
      });
      setTimeout(() => {
        this.etat.items = this.etat.items.filter(i => !ids.has(i.id));
        this.etat.items.push({
          id: this.id(),
          rang: sup,
          numeroGroupe: groupesPris.size === 1 ? [...groupesPris][0] : -1,
          x: Math.max(0, Math.min(0.8, centreX)),
          y: Math.max(0, Math.min(0.85, centreY)),
        });
        fin();
        toast(`Bravo : ${this.nom(rang, 10, e)} font ${this.nom(sup, 1, e)} !`);
      }, 380);
      return;
    }
    fin();
    Manip.attention(tapis, this.pourquoiPasDePaquet(comptes, e));
  },
  /** Ce que l'enseignant lit quand le tracé n'est pas un paquet de 10 éléments identiques : un mélange de rangs, une centaine
   *  (pas de paquet de 100), ou un nombre d'éléments qui n'est pas 10.
   *  @param {Record<string, number>} comptes le nombre d'éléments tracés par rang @param {string} e le pictogramme
   *  @returns {string} un morceau html */
  pourquoiPasDePaquet(comptes, e) {
    const [rang, ...autresRangs] = Object.keys(comptes);
    if (autresRangs.length) {
      const decrit = ["c", "d", "u"].filter(cle => comptes[cle]).map(cle => this.nom(cle, comptes[cle], e));
      return html`Un paquet se fait avec 10 éléments <b>identiques</b>. Ici, il y a ${decrit.join(" et ")}.`;
    }
    if (rang === "c") return html`On ne fait pas de paquet de ${e === "€" ? "billets de 100 €" : "centaines"} ici.`;
    return html`Il faut exactement <b>${this.nom(rang, 10, e)}</b> pour faire ${this.nom(MANIP_SUP[rang], 1, e)}. Ici, il y en a ${comptes[rang]}.`;
  },
  /* outil « Faire un paquet » : un tracé autour des éléments (forme du tableau de numération : libre, rectangle, ovale) */
  brancherLasso(surface) {
    if (this.mode !== "paquet") return;
    let pts = null,
      trace = null,
      forme = "libre";
    const contour = () => (forme === "libre" ? pts : Manip.contour(forme, ...pts[0], ...pts.at(-1)));
    // début du tracé : bouton principal seulement ; la forme (libre, rectangle, ovale) est celle du tableau de numération
    surface.addEventListener("pointerdown", evenement => {
      if (evenement.button > 0) return;
      evenement.preventDefault();
      surface.setPointerCapture?.(evenement.pointerId);
      const limites = surface.getBoundingClientRect();
      pts = [[evenement.clientX - limites.left, evenement.clientY - limites.top]];
      forme = Manip.forme("paquet");
      trace = el(
        "div",
        { class: "calqueLasso" },
        html`<svg width="100%" height="100%"><path d="" fill="rgba(242,183,5,.15)" stroke="#e0761e" stroke-width="4" stroke-dasharray="10 7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      );
      surface.append(trace);
    });
    // pendant le geste, le contour est redessiné à chaque mouvement
    surface.addEventListener("pointermove", evenement => {
      if (!pts) return;
      const limites = surface.getBoundingClientRect();
      pts.push([evenement.clientX - limites.left, evenement.clientY - limites.top]);
      $("path", trace).setAttribute(
        "d",
        "M" +
          contour()
            .map(point => point.map(coordonnee => coordonnee.toFixed(1)).join(" "))
            .join("L") +
          (forme === "libre" ? "" : "Z")
      );
    });
    // fin du geste : un tracé trop petit est ignoré ; sinon les pièces dont le centre est dans le contour forment un paquet
    surface.addEventListener("pointerup", () => {
      if (!pts) return;
      const points = contour(),
        n = pts.length;
      pts = null;
      setTimeout(() => trace?.remove(), 300);
      const abscisses = points.map(point => point[0]),
        ordonnees = points.map(point => point[1]),
        grand =
          Math.max(...abscisses) - Math.min(...abscisses) > 6 && Math.max(...ordonnees) - Math.min(...ordonnees) > 6;
      if (!(forme === "libre" ? n > 6 : grand)) return;
      const pris = new Set(
        [...surface.querySelectorAll(".pieceManipulable")]
          .filter(piece =>
            Manip.dedans([piece.offsetLeft + piece.offsetWidth / 2, piece.offsetTop + piece.offsetHeight / 2], points)
          )
          .map(piece => piece.dataset.id)
      );
      this.paquetDe(this.etat.items.filter(i => pris.has(i.id)));
    });
  },
  /* sélection de zone : maintenir le clic dans le vide du tapis (rectangle, ovale ou forme libre, comme le tableau de numération) */
  brancherCadre(tapis) {
    tapis.addEventListener("pointerdown", evenement => {
      if (this.mode || evenement.button > 0 || evenement.target.closest(".pieceManipulable")) return;
      evenement.preventDefault();
      const departX = evenement.clientX,
        departY = evenement.clientY,
        forme = Manip.formeSel(),
        pts = [[departX, departY]];
      const cadre =
        forme === "libre"
          ? el("div", { class: "mnpLibre" }, html`<svg width="100%" height="100%"><path d=""/></svg>`)
          : el("div", { class: "mnpCadre" + (forme === "ovale" ? " ovale" : "") });
      document.body.append(cadre);
      if (!(evenement.shiftKey || evenement.ctrlKey || evenement.metaKey)) this.viderSel();
      /** Met à jour le cadre de sélection pendant que la souris bouge. */
      const poser = e => {
        if (forme === "libre") {
          pts.push([e.clientX, e.clientY]);
          $("path", cadre).setAttribute(
            "d",
            "M" + pts.map(point => point.map(coordonnee => coordonnee.toFixed(1)).join(" ")).join("L") + "Z"
          );
        } else
          Object.assign(cadre.style, {
            left: Math.min(departX, e.clientX) + "px",
            top: Math.min(departY, e.clientY) + "px",
            width: Math.abs(e.clientX - departX) + "px",
            height: Math.abs(e.clientY - departY) + "px",
          });
      };
      const bouger = e => {
        if (e.buttons === 0) return fin();
        poser(e);
      };
      /** Fin du geste : trouve les objets entourés et les ajoute à la sélection. */
      const fin = () => {
        removeEventListener("pointermove", bouger, true);
        removeEventListener("pointerup", fin, true);
        removeEventListener("pointercancel", fin, true);
        let dedans; // « dedans » dit si un point est dans la zone ; une zone minuscule est un simple clic
        if (forme === "libre") {
          cadre.remove();
          const abscisses = pts.map(point => point[0]),
            ordonnees = pts.map(point => point[1]);
          if (
            pts.length < 4 ||
            (Math.max(...abscisses) - Math.min(...abscisses) < 3 && Math.max(...ordonnees) - Math.min(...ordonnees) < 3)
          )
            return;
          dedans = (positionX, positionY) => Manip.dedans([positionX, positionY], pts);
        } else {
          const limites = cadre.getBoundingClientRect();
          cadre.remove();
          if (limites.width < 3 && limites.height < 3) return;
          const rayonX = limites.width / 2,
            rayonY = limites.height / 2;
          dedans =
            forme === "ovale"
              ? (positionX, positionY) =>
                  rayonX > 0 &&
                  rayonY > 0 &&
                  ((positionX - limites.left - rayonX) / rayonX) ** 2 +
                    ((positionY - limites.top - rayonY) / rayonY) ** 2 <=
                    1
              : (positionX, positionY) =>
                  positionX >= limites.left &&
                  positionX <= limites.right &&
                  positionY >= limites.top &&
                  positionY <= limites.bottom;
        }
        tapis.querySelectorAll(".pieceManipulable").forEach(element => {
          const rect = element.getBoundingClientRect();
          if (dedans(rect.left + rect.width / 2, rect.top + rect.height / 2)) this.marquer(element.dataset.id, true);
        });
      };
      addEventListener("pointermove", bouger, true);
      addEventListener("pointerup", fin, true);
      addEventListener("pointercancel", fin, true);
    });
  },
};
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
