/* Texte mis en forme de l'Atelier : une partie du mot en gras, en couleur, d'une autre taille….
   Couche : fonctions (atelier/). Emploie coeur/journal-erreurs.js et atelier-couleurs.js. Fonctions pures, sauf lire, positions et placer, qui
     lisent le texte de la page ou posent la sélection du navigateur.
   Données : un texte garde son texte brut (e.texte, lu partout ailleurs) et, s'il le faut, ses MORCEAUX mis en forme
     (e.morceaux : liste de {texte, gras, italique, souligne, couleur, surlignage, taille, police}). Une clé absente
     reprend le réglage de même nom de tout le texte (e.gras, e.italique, e.souligne, e.couleur, e.taille en points,
     e.police : lecture, cursive, capitales) ; le surlignage n'existe que par morceaux. Les boutons du ruban
     (atelier-ruban.js, data-commande-ruban) portent ces mêmes noms.
   Accroches : aucune.
   Pourquoi ainsi : e.morceaux n'est lu que s'il redonne exactement e.texte : un texte changé ailleurs (banque, ancienne
     fiche) reste lisible. */
import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";

/** La forme d'un morceau de texte : une clé absente reprend le réglage de tout le texte.
 *  @typedef {{ gras?: boolean, italique?: boolean, souligne?: boolean, couleur?: string, surlignage?: string,
 *    taille?: number, police?: string }} FormeDeTexte */
/** Un morceau de texte et sa forme. @typedef {{ texte: string } & FormeDeTexte} MorceauDeTexte */
/** Un texte de fiche : son texte brut, sa forme d'ensemble et ses morceaux mis en forme.
 *  @typedef {FormeDeTexte & { texte: string, morceaux?: MorceauDeTexte[] }} TexteMisEnForme */
/** La valeur d'une forme : oui ou non, un nom (couleur, police), une taille, ou rien.
 *  @typedef {import("./atelier-mise-en-forme.js").ValeurDeForme} ValeurDeForme */

/* les opérations sur un texte mis en forme : morceaux, formes, sélection (fonctions pures, sauf lire, positions, placer) */
/** Le texte mis en forme : découper un texte en morceaux, poser une forme entre deux positions, relire la page et placer la
 *  sélection ; les formes admises sont filtrées (`forme`) avant de passer dans la page. */
const TexteRiche = {
  CLES: /** @type {Array<keyof FormeDeTexte>} */ ([
    "gras",
    "italique",
    "souligne",
    "couleur",
    "surlignage",
    "taille",
    "police",
  ]),
  POLICES: ["lecture", "cursive", "capitales"],
  couleur: (/** @type {string | undefined} */ teinte) => (/^#[0-9a-f]{3,8}$/i.test(String(teinte || "")) ? teinte : ""),
  /* les seules formes admises (une fiche peut venir d'ailleurs : rien d'autre ne passe dans la page) */
  /** @returns {FormeDeTexte} */
  forme(/** @type {*} */ morceau) {
    // « * » : un morceau lu dans un fichier ou dans la page, pas encore contrôlé
    /** @type {Record<string, ValeurDeForme>} */
    const forme = {};
    for (const k of ["gras", "italique", "souligne"]) if (typeof morceau[k] === "boolean") forme[k] = morceau[k];
    for (const k of ["couleur", "surlignage"]) if (TexteRiche.couleur(morceau[k])) forme[k] = morceau[k];
    if (
      Number.isFinite(+morceau.taille) &&
      +morceau.taille >= 6 &&
      +morceau.taille <= 96 &&
      morceau.taille !== null &&
      morceau.taille !== ""
    )
      forme.taille = +morceau.taille;
    if (TexteRiche.POLICES.includes(morceau.police)) forme.police = morceau.police;
    return forme;
  },
  /** Donne la valeur de base d'un réglage du texte (gras, taille, couleur…). */
  base(/** @type {FormeDeTexte} */ e, /** @type {string} */ k) {
    if (k === "gras" || k === "italique" || k === "souligne") return !!e[k];
    if (k === "couleur") return TexteRiche.couleur(e.couleur) || COULEURS_ATELIER.encreNoire;
    if (k === "taille") return +(/** @type {number} */ (e.taille)) || 14;
    if (k !== "police") return "";
    return TexteRiche.POLICES.includes(/** @type {string} */ (e.police)) ? e.police : "lecture";
  },
  /** Change la valeur de base d'un réglage du texte. */
  poserBase(/** @type {FormeDeTexte} */ e, /** @type {string} */ k, /** @type {ValeurDeForme} */ valeur) {
    if (k === "gras") e.gras = !!valeur;
    else if (k === "italique") e.italique = !!valeur;
    else if (k === "souligne") e.souligne = !!valeur;
    else if (k === "couleur") e.couleur = /** @type {string} */ (valeur);
    else if (k === "taille") e.taille = /** @type {number} */ (valeur);
    else if (k === "police") {
      if (valeur === "lecture") delete e.police;
      else e.police = /** @type {string} */ (valeur);
    }
  },
  pareil: (/** @type {FormeDeTexte} */ premier, /** @type {FormeDeTexte} */ second) =>
    TexteRiche.CLES.every(cle => (premier[cle] ?? null) === (second[cle] ?? null)),
  /* les morceaux d'un texte : e.morceaux s'il correspond encore au texte, sinon un seul morceau */
  /** @returns {MorceauDeTexte[]} */
  morceaux(/** @type {TexteMisEnForme} */ e) {
    const texte = String(e.texte ?? "");
    if (Array.isArray(e.morceaux) && e.morceaux.map(morceau => String(morceau?.texte ?? "")).join("") === texte)
      return e.morceaux.map(morceau => ({
        texte: String(morceau.texte),
        ...TexteRiche.forme(morceau),
      }));
    return [{ texte: texte }];
  },
  /* morceaux voisins de même forme réunis, morceaux vides retirés, clés égales au réglage de tout le texte retirées */
  /** @returns {MorceauDeTexte[]} */
  nettoyer(/** @type {MorceauDeTexte[]} */ liste, /** @type {FormeDeTexte} */ e) {
    const propres = /** @type {MorceauDeTexte[]} */ ([]);
    for (const brut of liste) {
      if (!brut.texte) continue;
      /** @type {MorceauDeTexte} */
      const morceau = { texte: brut.texte, ...TexteRiche.forme(brut) };
      for (const k of TexteRiche.CLES)
        if (k !== "surlignage" && morceau[k] !== undefined && TexteRiche.base(e, k) === morceau[k]) delete morceau[k];
      const dernier = propres[propres.length - 1];
      if (dernier && TexteRiche.pareil(dernier, morceau)) dernier.texte += morceau.texte;
      else propres.push(morceau);
    }
    return propres;
  },
  /* range des morceaux dans le texte : une forme commune à tout le texte devient le réglage du texte */
  /** @returns {TexteMisEnForme} */
  ranger(/** @type {TexteMisEnForme} */ e, /** @type {MorceauDeTexte[]} */ liste) {
    liste = TexteRiche.nettoyer(liste, e);
    e.texte = liste.map(morceau => morceau.texte).join("");
    if (liste.length)
      for (const k of /** @type {Array<keyof FormeDeTexte>} */ ([
        "gras",
        "italique",
        "souligne",
        "couleur",
        "taille",
        "police",
      ])) {
        const valeurs = new Set(liste.map(morceau => morceau[k] ?? TexteRiche.base(e, k)));
        if (valeurs.size === 1) TexteRiche.poserBase(e, k, [...valeurs][0]);
      }
    liste = TexteRiche.nettoyer(liste, e);
    if (liste.some(morceau => Object.keys(morceau).length > 1)) e.morceaux = liste;
    else delete e.morceaux;
    return e;
  },
  /* coupe les morceaux aux positions a et b (dans le texte brut) */
  /** @returns {MorceauDeTexte[]} */
  couper(/** @type {MorceauDeTexte[]} */ liste, /** @type {number} */ debut, /** @type {number} */ fin) {
    const coupes = /** @type {MorceauDeTexte[]} */ ([]);
    let position = 0;
    for (const morceau of liste) {
      const finMorceau = position + morceau.texte.length,
        x = [debut, fin]
          .filter(borne => borne > position && borne < finMorceau)
          .sort((premier, second) => premier - second);
      let debutCoupe = position;
      for (const borne of [...x, finMorceau]) {
        coupes.push({ ...morceau, texte: morceau.texte.slice(debutCoupe - position, borne - position) });
        debutCoupe = borne;
      }
      position = finMorceau;
    }
    return coupes;
  },
  /* une forme (clé, valeur ; null : celle de tout le texte) posée entre a et b : les morceaux qui en résultent */
  /** @returns {MorceauDeTexte[]} */
  appliquer(
    /** @type {TexteMisEnForme} */ e,
    /** @type {number} */ debut,
    /** @type {number} */ fin,
    /** @type {string} */ k,
    /** @type {ValeurDeForme} */ valeur
  ) {
    const liste = TexteRiche.couper(TexteRiche.morceaux(e), debut, fin);
    let position = 0;
    for (const morceau of liste) {
      const finMorceau = position + morceau.texte.length;
      if (finMorceau > position && position >= debut && finMorceau <= fin) {
        const forme = /** @type {Record<string, ValeurDeForme>} */ (morceau);
        if (valeur === null || valeur === undefined || valeur === "") delete forme[k];
        else forme[k] = valeur;
      }
      position = finMorceau;
    }
    return liste;
  },
  /* la valeur d'une clé entre a et b (undefined si elle change) ; curseur seul : celle du caractère qui le précède */
  /** @returns {ValeurDeForme} */
  valeur(
    /** @type {TexteMisEnForme} */ e,
    /** @type {number} */ debut,
    /** @type {number} */ fin,
    /** @type {keyof FormeDeTexte} */ k
  ) {
    if (debut === fin) {
      debut = Math.max(0, debut - 1);
      fin = debut + 1;
    }
    let position = 0,
      valeur,
      dejaVu = false;
    for (const morceau of TexteRiche.morceaux(e)) {
      const finMorceau = position + morceau.texte.length;
      if (finMorceau > debut && position < fin) {
        const x = morceau[k] ?? TexteRiche.base(e, k);
        if (!dejaVu) {
          valeur = x;
          dejaVu = true;
        } else if (x !== valeur) return undefined;
      }
      position = finMorceau;
    }
    return dejaVu ? valeur : TexteRiche.base(e, k);
  },
  /* le mot autour d'une position (pour mettre en forme sans rien sélectionner, comme un traitement de texte) */
  /** @returns {[number, number]} */
  mot(/** @type {string} */ texte, /** @type {number} */ k) {
    const lettre = /[\p{L}\p{N}'’-]/u;
    let debut = k,
      fin = k;
    while (debut > 0 && lettre.test(texte[debut - 1])) debut--;
    while (fin < texte.length && lettre.test(texte[fin])) fin++;
    return [debut, fin];
  },
  /* (guillemets simples : le style est écrit dans un attribut entre guillemets doubles) */
  /** @returns {string} */
  police(/** @type {string | undefined} */ police) {
    if (police === "cursive") return "font-family:'Marelle',cursive;text-transform:none";
    const casse = police === "capitales" ? "uppercase" : "none";
    return `font-family:'Glacis Lecture',sans-serif;text-transform:${casse}`;
  },
  /* le style d'un réglage posé sur le morceau (oui ou non) ; rien s'il suit le bloc */
  styleSiPose: (
    /** @type {boolean | undefined} */ reglage,
    /** @type {string} */ siOui,
    /** @type {string} */ siNon
  ) => {
    if (reglage === undefined) return "";
    return reglage ? siOui : siNon;
  },
  /* le texte dans la page ; le soulignement se pose morceau par morceau (celui du bloc ne se retire pas dans un morceau) */
  /** @returns {string} */
  html(/** @type {TexteMisEnForme} */ e, /** @type {(texte: string) => string} */ esc) {
    const liste = TexteRiche.morceaux(e);
    if (!TexteRiche.avecMorceaux(e)) return esc(liste.map(morceau => morceau.texte).join(""));
    return liste
      .map(morceau => {
        const styles = [
          TexteRiche.styleSiPose(morceau.gras, "font-weight:700", "font-weight:400"),
          TexteRiche.styleSiPose(morceau.italique, "font-style:italic", "font-style:normal"),
          `text-decoration:${(morceau.souligne ?? !!e.souligne) ? "underline" : "none"}`,
          morceau.couleur ? `color:${morceau.couleur}` : "",
          morceau.surlignage ? `background-color:${morceau.surlignage}` : "",
          morceau.taille ? `font-size:${morceau.taille}pt` : "",
          morceau.police ? TexteRiche.police(morceau.police) : "",
        ]
          .filter(Boolean)
          .join(";");
        const forme = TexteRiche.forme(morceau);
        return `<span data-forme-du-morceau="${esc(JSON.stringify(forme))}" style="${styles}">${esc(morceau.texte)}</span>`;
      })
      .join("");
  },
  avecMorceaux: (/** @type {TexteMisEnForme} */ e) =>
    Array.isArray(e.morceaux) && TexteRiche.morceaux(e).some(morceau => Object.keys(morceau).length > 1),
  /* relit le texte écrit dans la page : ses morceaux et leur forme (un saut de ligne est un caractère) */
  /** @returns {MorceauDeTexte[]} */
  lire(/** @type {Node} */ racine) {
    const morceaux = /** @type {MorceauDeTexte[]} */ ([]);
    /** Lit la forme écrite dans un attribut (rien si elle est illisible). */
    const lireM = (/** @type {string} */ source) => {
      try {
        return TexteRiche.forme(JSON.parse(source));
      } catch (erreur) {
        JournalErreurs.rattrapee(erreur, "atelier : forme d'un morceau de texte");
        return {};
      }
    };
    /** La forme d'un nœud : celle de son attribut, puis gras, italique ou souligné selon sa balise. */
    const formeDuNoeud = (/** @type {HTMLElement} */ noeud, /** @type {FormeDeTexte} */ forme) => {
      let formeNoeud = noeud.dataset?.formeDuMorceau ? { ...forme, ...lireM(noeud.dataset.formeDuMorceau) } : forme;
      if (/^(B|STRONG)$/.test(noeud.tagName)) formeNoeud = { ...formeNoeud, gras: true };
      if (/^(I|EM)$/.test(noeud.tagName)) formeNoeud = { ...formeNoeud, italique: true };
      if (noeud.tagName === "U") formeNoeud = { ...formeNoeud, souligne: true };
      return formeNoeud;
    };
    /** Parcourt les nœuds et range leurs morceaux de texte avec leur forme. */
    const marche = (/** @type {Node} */ n, /** @type {FormeDeTexte} */ forme) => {
      // un enfant est un texte (data) ou un élément (tagName, dataset) : les membres lus selon nodeType
      for (const noeud of /** @type {NodeListOf<HTMLElement & { data: string }>} */ (n.childNodes)) {
        if (noeud.nodeType === 3) {
          if (noeud.data) morceaux.push({ texte: noeud.data, ...forme });
          continue;
        }
        if (noeud.nodeType !== 1 || noeud.classList?.contains("atelierNumero")) continue;
        if (noeud.tagName === "BR") {
          morceaux.push({ texte: "\n", ...forme });
          continue;
        }
        const formeNoeud = formeDuNoeud(noeud, forme);
        if (/^(DIV|P)$/.test(noeud.tagName) && morceaux.length && !morceaux[morceaux.length - 1].texte.endsWith("\n"))
          morceaux.push({ texte: "\n", ...forme });
        marche(noeud, formeNoeud);
      }
    };
    marche(racine, {});
    return morceaux;
  },
  longueur: (/** @type {Node} */ n) => TexteRiche.lire(n).reduce((somme, morceau) => somme + morceau.texte.length, 0),
  /* la sélection dans le texte, en positions du texte brut (null si elle est ailleurs) */
  /** @returns {?{ debut: number, fin: number }} */
  positions(/** @type {Node} */ racine) {
    const selection = getSelection();
    if (!selection?.rangeCount) return null;
    const zoneChoisie = selection.getRangeAt(0);
    if (!racine.contains(zoneChoisie.startContainer) || !racine.contains(zoneChoisie.endContainer)) return null;
    /** Compte les caractères avant un point de la sélection. */
    const position = (/** @type {Node} */ n, /** @type {number} */ decalage) => {
      const portion = document.createRange();
      portion.selectNodeContents(racine);
      portion.setEnd(n, decalage);
      return TexteRiche.longueur(portion.cloneContents());
    };
    const debut = position(zoneChoisie.startContainer, zoneChoisie.startOffset),
      fin = position(zoneChoisie.endContainer, zoneChoisie.endOffset);
    return { debut: Math.min(debut, fin), fin: Math.max(debut, fin) };
  },
  /** Trouve le nœud et le décalage d'une position dans le texte. */
  /** @returns {[Node, number]} */
  point(/** @type {Node} */ racine, /** @type {number} */ k) {
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    let position = 0,
      /** @type {?Text} */
      x,
      /** @type {?Text} */
      der = null;
    while ((x = /** @type {?Text} */ (w.nextNode()))) {
      if (k <= position + x.data.length) return [x, k - position];
      position += x.data.length;
      der = x;
    }
    return der ? [der, der.data.length] : [racine, racine.childNodes.length];
  },
  /** Place la sélection entre deux positions du texte. */
  placer(/** @type {Node} */ racine, /** @type {number} */ debut, /** @type {number} */ fin) {
    const selection = /** @type {Selection} */ (getSelection()),
      zoneChoisie = document.createRange(),
      [noeudDebut, decalageDebut] = TexteRiche.point(racine, debut),
      [noeudFin, decalageFin] = TexteRiche.point(racine, fin);
    zoneChoisie.setStart(noeudDebut, decalageDebut);
    zoneChoisie.setEnd(noeudFin, decalageFin);
    selection.removeAllRanges();
    selection.addRange(zoneChoisie);
  },
};

export { TexteRiche };
