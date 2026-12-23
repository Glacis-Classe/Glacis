/* Atelier, mise en forme : ce que font les boutons du ruban sur le texte choisi, sur une case ou sur toute une ligne ou
   colonne d'un tableau ou d'une opération : gras, couleur, alignement, fond, interligne.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, texte-riche.js et
     atelier-couleurs.js.
   Données : rien ne s'enregistre ici : la mise en forme change l'élément (Atelier.doc) ; atelier-fiches.js garde la fiche.
   Accroches : ajoute ses membres à Atelier (declarerPartie).
   Pourquoi ainsi : une mise en forme vaut pour les lettres choisies, sinon pour le mot du curseur, sinon pour tout le texte ;
     dans un tableau, elle vaut pour la case, sa ligne ou sa colonne selon la portée choisie. */

import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { $ } from "../coeur/page.js";

/** Ce qu'une mise en forme donne : une couleur, un nom de police, une taille, vrai ou faux (gras…), ou rien (null :
 *  la forme d'origine ; undefined : on bascule).
 *  @typedef {string | number | boolean | null | undefined} ValeurDeForme */
/** @typedef {keyof import("./texte-riche.js").FormeDeTexte} CleDeForme */

/** Les fonds ou alignements des cases ({ "rangée,colonne": valeur }) après l'ajout (plus) ou le retrait de la ligne
 *  (axe 0) ou de la colonne (axe 1) n° i : les numéros suivants se décalent ; rien s'il ne reste aucune case.
 *  @param {?Record<string, string> | undefined} table @param {number} axe @param {number} i @param {boolean} plus */
function casesDecalees(table, axe, i, plus) {
  if (!table) return table;
  /** @type {Record<string, string>} */
  const resultat = {};
  for (const [k, valeur] of Object.entries(table)) {
    const x = k.split(",").map(Number);
    if (!plus && x[axe] === i) continue;
    if (x[axe] >= i) x[axe] += plus ? 1 : -1;
    resultat[x.join()] = valeur;
  }
  return Object.keys(resultat).length ? resultat : undefined;
}

const PARTIE_MISE_EN_FORME_DE_L_ATELIER = {
  /* la zone mise en forme : la sélection du texte en cours d'écriture (le mot du curseur), sinon tout le texte */
  /** @returns {{ debut: number, fin: number, tout: boolean }} */
  zone(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    if (Atelier.edition?.id !== e.id) return { debut: 0, fin: e.texte.length, tout: true };
    const x = Atelier.positionDEdition();
    if (x) Object.assign(Atelier.edition, x);
    let { debut: debut, fin: fin } = Atelier.edition;
    if (debut === fin) [debut, fin] = TexteRiche.mot(e.texte, debut);
    return { debut: debut, fin: fin, tout: false };
  },

  /* une forme (gras, couleur, taille…) : bascule si aucune valeur n'est donnée ; null : la forme de tout le texte */
  /** @param {string} k @param {ValeurDeForme} [valeur] @returns {void} */
  formater(k, valeur) {
    const e = Atelier.element(Atelier.elementChoisi);
    if (!e) return;
    Atelier.fermerPalette();
    if (!Atelier.estTexte(e)) {
      if (!Atelier.formerSansTexte(e, k, valeur)) return;
      Atelier.ajuster(e);
      return Atelier.dessiner();
    }
    const zone = Atelier.zone(e);
    if (zone.debut === zone.fin && !zone.tout) return Atelier.majRuban();
    if (valeur === undefined) valeur = !TexteRiche.valeur(e, zone.debut, zone.fin, /** @type {CleDeForme} */ (k));
    if (!e.texte.length) TexteRiche.poserBase(e, k, valeur ?? TexteRiche.base({}, k));
    else Atelier.formerLaZone(e, zone, k, valeur);
    Atelier.ajuster(e);
    Atelier.dessiner();
  },
  /** Applique une forme à la zone d'un texte ; « null » sur tout le texte rend la couleur et la police d'origine. */
  formerLaZone(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {{ debut: number, fin: number, tout: boolean }} */ zone,
    /** @type {string} */ k,
    /** @type {ValeurDeForme} */ valeur
  ) {
    TexteRiche.ranger(e, TexteRiche.appliquer(e, zone.debut, zone.fin, k, valeur));
    if (zone.tout && valeur === null && k === "couleur") e.couleur = COULEURS_ATELIER.encreNoire;
    if (zone.tout && valeur === null && k === "police") delete e.police;
  },

  /** Met en forme un élément qui n'est pas un texte (tableau, étiquettes…) : couleur, taille, gras, italique,
   *  souligné ou police de tous ses mots. Rend faux si cette forme ne le concerne pas. @returns {boolean} */
  formerSansTexte(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {string} */ k,
    /** @type {ValeurDeForme} */ valeur
  ) {
    const cle = /** @type {Record<string, string>} */ ({ gras: "gras", italique: "italique", souligne: "souligne" })[k];
    if (k === "couleur" && (e.couleur !== undefined || Atelier.aMots(e)))
      e.couleur = /** @type {string} */ (valeur) || COULEURS_ATELIER.encreNoire;
    else if (k === "taille" && e.taille !== undefined) e.taille = /** @type {number} */ (valeur);
    else if (cle && Atelier.aMots(e))
      /** @type {Record<string, unknown>} */ (e)[cle] =
        valeur === undefined ? !(/** @type {Record<string, unknown>} */ (e)[cle]) : !!valeur;
    else if (k === "police" && Atelier.aMots(e)) {
      if (valeur && valeur !== "lecture") e.police = /** @type {string} */ (valeur);
      else delete e.police;
    } else return false;
    return true;
  },

  /** Aligne le texte choisi. */
  aligner(/** @type {string} */ alignement) {
    const e = Atelier.element(Atelier.elementChoisi);
    let ouverte = false;
    if (!e) return;
    if (Atelier.estTexte(e)) {
      if (alignement === "gauche") delete e.alignement;
      else e.alignement = alignement;
    } else if (e.type === "tableau") {
      const valeur = alignement === "justifie" ? "gauche" : alignement;
      if (Atelier.caseAct?.id === e.id) {
        ouverte = Atelier.saisieOuverte();
        Atelier.validerLigne();
        Atelier.pourCases(e, (/** @type {number} */ rangee, /** @type {number} */ colonne) => {
          e.als ||= {};
          e.als[rangee + "," + colonne] = valeur;
        });
      } else {
        e.aligne = valeur;
        delete e.als;
      }
    } else return;
    Atelier.dessiner();
    if (ouverte) Atelier.reprendreCase(e);
  },

  /* la case touchée, sa ligne ou sa colonne (selon le choix du menu « Fond ») */
  pourCases(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {(rangee: number, colonne: number) => void} */ fonction
  ) {
    const caseActive = /** @type {import('./atelier-gestes.js').CaseTouchee} */ (Atelier.caseAct),
      pose = e.type === "operation" ? Atelier.poseOp(e) : null,
      nombreRangees = pose ? pose.rangees : /** @type {number} */ (e.lignes),
      nombreColonnes = pose ? pose.colonnes : e.colonnes,
      premiereColonne = pose ? pose.de : 0;
    if (Atelier.portee === "ligne")
      for (let colonne = premiereColonne; colonne < nombreColonnes; colonne++) fonction(caseActive.rangee, colonne);
    else if (Atelier.portee === "colonne")
      for (let rangee = 0; rangee < nombreRangees; rangee++) fonction(rangee, caseActive.colonne);
    else fonction(caseActive.rangee, caseActive.colonne);
  },

  /** Remplit de couleur les cases choisies. */
  remplir(/** @type {?string} */ valeur) {
    const e = Atelier.element(Atelier.elementChoisi);
    Atelier.fermerPalette();
    if (!e || !["tableau", "operation"].includes(e.type)) return;
    if (Atelier.caseAct?.id !== e.id)
      Atelier.caseAct = { id: e.id, rangee: 0, colonne: e.type === "operation" ? Atelier.poseOp(e).de : 0 };
    const ouverte = Atelier.saisieOuverte();
    Atelier.validerLigne();
    e.fonds ||= {};
    Atelier.pourCases(e, (/** @type {number} */ rangee, /** @type {number} */ colonne) => {
      const fonds = /** @type {Record<string, string>} */ (e.fonds);
      if (valeur) fonds[rangee + "," + colonne] = valeur;
      else delete fonds[rangee + "," + colonne];
    });
    if (!Object.keys(e.fonds).length) delete e.fonds;
    Atelier.dessiner();
    if (ouverte) Atelier.reprendreCase(e);
  },

  /* après un réglage, l'écriture d'une case de tableau reprend là où elle était */
  /** @returns {boolean} */
  saisieOuverte: () => !!$(".atelierSaisieCases", Atelier.dansAtelier("#atelierPageEnCours")),
  reprendreCase: (/** @type {import('./atelier.js').ElementAtelier} */ e) => {
    if (e.type === "tableau" && Atelier.caseAct?.id === e.id)
      Atelier.ecrireCase(e, Atelier.caseAct.rangee, Atelier.caseAct.colonne);
  },

  /* les fonds de cases et les alignements suivent la ligne (axe 0) ou la colonne (axe 1) ajoutée ou retirée */
  decalerLesFonds(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {number} */ axe,
    /** @type {number} */ i,
    /** @type {boolean} */ plus
  ) {
    for (const cle of /** @type {const} */ (["fonds", "als"])) {
      const decalee = casesDecalees(e[cle], axe, i, plus);
      if (decalee) e[cle] = decalee;
      else delete e[cle];
    }
  },
  /* la rangée (ligne) ou la colonne de la case touchée du tableau */
  /** @returns {number} */
  positionTouchee(/** @type {boolean} */ ligne) {
    const caseTouchee = /** @type {import('./atelier-gestes.js').CaseTouchee} */ (Atelier.caseAct);
    return ligne ? caseTouchee.rangee : caseTouchee.colonne;
  },
  /* insérer ou supprimer une ligne ou une colonne d'un tableau, à la case touchée (sinon à la fin) */
  rangee(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {string} */ sens,
    /** @type {boolean} */ plus
  ) {
    if (e.type !== "tableau") return;
    Atelier.validerLigne();
    const ligne = sens === "l",
      nombre = ligne ? /** @type {number} */ (e.lignes) : e.colonnes,
      maximum = ligne ? 20 : 10;
    if (plus ? nombre >= maximum : nombre < 2) return; // de 1 à 20 lignes, de 1 à 10 colonnes
    const caseTouchee = Atelier.caseAct?.id === e.id,
      ici = caseTouchee ? Atelier.positionTouchee(ligne) : nombre - 1,
      i = plus ? ici + 1 : ici;
    e.cases ||= [];
    const tableau = /** @type {import('./atelier.js').ElementTableau} */ (e);
    if (ligne) Atelier.changerDeLignes(tableau, i, plus);
    else Atelier.changerDeColonnes(tableau, i, plus);
    Atelier.decalerLesFonds(e, ligne ? 0 : 1, i, plus);
    if (caseTouchee) Atelier.garderLaCaseTouchee(e, sens, i);
    Atelier.ajuster(e);
    Atelier.dessiner();
  },
  /** La taille de texte suivante (plus grande) ou précédente dans la liste des tailles, depuis celle de la zone
   *  choisie (texte) ou de l'élément. @returns {number} */
  tailleVoisine(/** @type {import('./atelier.js').ElementAtelier} */ e, /** @type {boolean} */ plusGrande) {
    let valeurAvant = +e.taille || 12;
    if (Atelier.estTexte(e)) {
      const zone = Atelier.zone(e);
      valeurAvant =
        /** @type {number | undefined} */ (TexteRiche.valeur(e, zone.debut, zone.fin, "taille")) ?? e.taille;
    }
    if (plusGrande) return Atelier.TAILLES.find((/** @type {number} */ taille) => taille > valeurAvant) ?? 96;
    return [...Atelier.TAILLES].reverse().find((/** @type {number} */ taille) => taille < valeurAvant) ?? 6;
  },
  /** La case touchée reste sur la ligne ou la colonne n° i, dans les bornes du tableau. */
  garderLaCaseTouchee(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {string} */ sens,
    /** @type {number} */ i
  ) {
    const caseTouchee = /** @type {import('./atelier-gestes.js').CaseTouchee} */ (Atelier.caseAct);
    if (sens === "l") caseTouchee.rangee = Atelier.bornes(i, 0, /** @type {number} */ (e.lignes) - 1);
    else caseTouchee.colonne = Atelier.bornes(i, 0, e.colonnes - 1);
  },
  /** Insère (plus) ou retire la ligne i d'un tableau ; sa hauteur suit, chaque ligne garde la sienne. */
  changerDeLignes(
    /** @type {import('./atelier.js').ElementTableau} */ e,
    /** @type {number} */ i,
    /** @type {boolean} */ plus
  ) {
    while (e.cases.length < i) e.cases.push([]);
    if (plus) e.cases.splice(i, 0, []);
    else e.cases.splice(i, 1);
    const hauteurLigne = e.h / e.lignes;
    e.lignes += plus ? 1 : -1;
    e.h = hauteurLigne * e.lignes;
  },
  /** Insère (plus) ou retire la colonne i d'un tableau. */
  changerDeColonnes(
    /** @type {import('./atelier.js').ElementTableau} */ e,
    /** @type {number} */ i,
    /** @type {boolean} */ plus
  ) {
    for (const ligne of e.cases) {
      if (!ligne) continue;
      while (ligne.length < i) ligne.push("");
      if (plus) ligne.splice(i, 0, "");
      else ligne.splice(i, 1);
    }
    e.colonnes += plus ? 1 : -1;
  },
};
Atelier.declarerPartie(PARTIE_MISE_EN_FORME_DE_L_ATELIER);
/** Les membres de la mise en forme (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_MISE_EN_FORME_DE_L_ATELIER} MembresDeLaMiseEnForme */
