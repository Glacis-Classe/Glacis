/* Atelier, écriture sur la page : écrire un texte, une ligne ou une case de tableau directement sur la fiche, et valider ce
   qui est écrit.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, texte-riche.js et coeur/page.js.
   Données : rien ne s'enregistre ici : l'écriture change l'élément (Atelier.doc) puis la fiche est gardée par atelier-fiches.js.
   Accroches : ajoute ses membres à Atelier (declarerPartie).
   Pourquoi ainsi : l'écriture a son propre état (Atelier.edition : sélection, case touchée) ; les gestes de la souris et du
     doigt, plus nombreux, restent dans atelier-gestes.js. */

import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { $ } from "../coeur/page.js";

const PARTIE_DE_L_ECRITURE_SUR_LA_PAGE = {
  /* écrire un texte sur la page (texte brut : le navigateur n'y met pas sa propre mise en forme) ; chaque frappe est
     gardée tout de suite dans la fiche (un réglage changé pendant l'écriture ne doit pas remettre l'ancien texte) */
  /** @returns {?{ debut: number, fin: number }} */
  positionDEdition: () => {
    const zoneTexte =
      Atelier.edition &&
      $(
        `.atelierElement[data-id="${Atelier.edition.id}"] .texteElementAtelier`,
        Atelier.dansAtelier("#atelierPageEnCours")
      );
    return zoneTexte ? TexteRiche.positions(zoneTexte) : null;
  },

  /** Ouvre l'écriture dans un élément de texte. */
  ecrire(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {?number} */ debut = null,
    /** @type {?number} */ fin = null
  ) {
    const elementVu = $(`.atelierElement[data-id="${e.id}"]`, Atelier.dansAtelier("#atelierPageEnCours")),
      zoneTexte = elementVu && $(".texteElementAtelier", elementVu);
    if (!zoneTexte) return;
    try {
      elementVu.contentEditable = "plaintext-only";
    } catch (erreur) {
      elementVu.contentEditable = "true";
    }
    if (!elementVu.isContentEditable) elementVu.contentEditable = "true";
    Atelier.edition = { id: e.id, debut: debut ?? 0, fin: fin ?? e.texte.length };
    elementVu.focus({ preventScroll: true });
    TexteRiche.placer(zoneTexte, Atelier.edition.debut, Atelier.edition.fin);
    elementVu.oninput = () => {
      TexteRiche.ranger(e, TexteRiche.lire(zoneTexte));
      const positionEdition = Atelier.positionDEdition();
      if (positionEdition)
        Object.assign(/** @type {{ debut: number, fin: number }} */ (Atelier.edition), positionEdition);
      Atelier.garder();
      Atelier.majEtat();
      Atelier.majRuban();
    };
    /* les touches restent dans le texte (pas de raccourci de Glacis) ; Ctrl ou Cmd + B, I, U : gras, italique, souligné ;
       Ctrl + Z, Ctrl + Y : annuler, rétablir (un mot à la fois) ; Échap termine */
    elementVu.onkeydown = evenement => {
      evenement.stopPropagation();
      if (Atelier.toucheHisto(evenement)) return;
      if (evenement.key === " " || evenement.key === "Enter") Atelier.couperHisto();
      if (evenement.key === "Escape") {
        evenement.preventDefault();
        Atelier.validerTexte();
        Atelier.dessiner();
        return;
      }
      const raccourci =
        (evenement.ctrlKey || evenement.metaKey) &&
        !evenement.altKey &&
        new Map([
          ["b", "gras"],
          ["i", "italique"],
          ["u", "souligne"],
        ]).get(evenement.key.toLowerCase());
      if (raccourci) {
        evenement.preventDefault();
        Atelier.formater(raccourci);
      }
    };
  },

  /** Valide le texte en cours d'écriture. */
  validerTexte() {
    const elementVu =
      Atelier.monte &&
      Atelier.tousLes(".atelierTexte", Atelier.dansAtelier("#atelierPageEnCours")).find(
        (/** @type {HTMLElement} */ zoneTexte) => zoneTexte.isContentEditable
      );
    Atelier.edition = null;
    if (!elementVu) return;
    const e = Atelier.element(elementVu.dataset.id),
      zoneTexte = $(".texteElementAtelier", elementVu);
    if (e && zoneTexte) {
      const morceaux = TexteRiche.lire(zoneTexte);
      while (morceaux.length && /\n$/.test(morceaux[morceaux.length - 1].texte)) {
        morceaux[morceaux.length - 1].texte = morceaux[morceaux.length - 1].texte.replace(/\n+$/, "");
        if (!morceaux[morceaux.length - 1].texte) morceaux.pop();
        else break;
      }
      TexteRiche.ranger(e, morceaux);
      if (!e.texte) {
        e.texte = "Texte";
        delete e.morceaux;
      }
    }
    elementVu.contentEditable = "false";
  },

  /* un lignage se remplit comme sur les tableaux : on touche une ligne et on écrit dessus en cursive */
  ecrireLigne(/** @type {import('./atelier.js').ElementAtelier} */ e, /** @type {number} */ k) {
    Atelier.validerLigne();
    k = Math.max(0, Math.min(Atelier.nombreDeLignes(e) - 1, k));
    const pasLigne = e.pas,
      champ = document.createElement("input");
    champ.className = "atelierSaisieLibre champBrut";
    champ.value = /** @type {import('./atelier.js').ElementLignage} */ (e).lignes?.[k]?.texte || "";
    champ.dataset.id = e.id;
    champ.dataset.ligneNumero = String(k);
    champ.setAttribute("autocapitalize", "off");
    champ.setAttribute("autocorrect", "off");
    champ.spellcheck = false;
    champ.setAttribute("aria-label", "Ligne " + (k + 1));
    champ.style.cssText = `left:${e.x}mm;top:${e.y + 4 * k * pasLigne}mm;width:${e.w}mm;height:${4 * pasLigne}mm;font-size:${pasLigne / Atelier.ratioX}mm;padding:0 0 0 ${4 * pasLigne + 1}mm`;
    champ.onkeydown = evenement => {
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        const aSuivante = k + 1 < Atelier.nombreDeLignes(e);
        Atelier.validerLigne();
        Atelier.dessiner();
        if (aSuivante) Atelier.ecrireLigne(e, k + 1);
      }
      if (evenement.key === "Escape") champ.remove();
      evenement.stopPropagation();
    };
    champ.onblur = () =>
      setTimeout(() => {
        if (champ.isConnected) {
          Atelier.validerLigne();
          Atelier.dessiner();
        }
      }, 0);
    Atelier.dansAtelier("#atelierPageEnCours").append(champ);
    champ.focus();
  },

  /** Valide la ligne d'écriture en cours. */
  validerLigne() {
    const champ = /** @type {HTMLInputElement | null | false} */ (
      Atelier.monte && $(".atelierSaisieLibre", Atelier.dansAtelier("#atelierPageEnCours"))
    );
    if (!champ) return;
    const e = Atelier.element(champ.dataset.id);
    if (e) {
      if (champ.dataset.rangee !== undefined)
        Atelier.ecrireDans(
          /** @type {import('./atelier.js').ElementTableau} */ (e),
          +champ.dataset.rangee,
          +(/** @type {string} */ (champ.dataset.colonne)),
          champ.value
        );
      else
        Atelier.ligne(
          /** @type {import('./atelier.js').ElementLignage} */ (e),
          +(/** @type {string} */ (champ.dataset.ligneNumero))
        ).texte = champ.value;
    }
    champ.remove();
  },

  /* un tableau se remplit sur la page : on touche une case et on écrit ; Entrée ou Tab passe à la case suivante */
  ecrireDans: (
    /** @type {import('./atelier.js').ElementTableau} */ e,
    /** @type {number} */ rangee,
    /** @type {number} */ colonne,
    /** @type {string} */ valeur
  ) => {
    e.cases ||= [];
    while (e.cases.length <= rangee) e.cases.push([]);
    const ligne = /** @type {string[]} */ (e.cases[rangee]);
    while (ligne.length <= colonne) ligne.push("");
    ligne[colonne] = valeur;
  },

  /** Ouvre l'écriture dans une case du tableau. */
  ecrireCase(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {number} */ rangee,
    /** @type {number} */ colonne
  ) {
    // ce qui s'écrivait ailleurs est validé d'abord ; la case visée est ramenée dans le tableau
    Atelier.validerLigne();
    rangee = Atelier.bornes(rangee, 0, /** @type {number} */ (e.lignes) - 1);
    colonne = Atelier.bornes(colonne, 0, e.colonnes - 1);
    const bordsGauches = Atelier.colonnesDuTableau(e),
      hauteurLigne = e.h / /** @type {number} */ (e.lignes),
      champ = document.createElement("input");
    Atelier.caseAct = { id: e.id, rangee: rangee, colonne: colonne };
    Atelier.majRuban();
    // la zone de saisie se pose sur la page, à la place exacte de la case, avec sa police, son fond et son alignement
    champ.className = "atelierSaisieLibre atelierSaisieCases champBrut";
    champ.value = /** @type {import('./atelier.js').ElementTableau} */ (e).cases?.[rangee]?.[colonne] || "";
    champ.dataset.id = e.id;
    champ.dataset.rangee = String(rangee);
    champ.dataset.colonne = String(colonne);
    champ.spellcheck = false;
    champ.setAttribute("aria-label", `Case ligne ${rangee + 1}, colonne ${colonne + 1}`);
    champ.style.cssText =
      `left:${e.x + bordsGauches[colonne]}mm;top:${e.y + rangee * hauteurLigne}mm;` +
      `width:${bordsGauches[colonne + 1] - bordsGauches[colonne]}mm;height:${hauteurLigne}mm;font-size:${+e.taille || 12}pt;padding:0 ` +
      `1mm;text-align:${Atelier.alignCase(e, rangee, colonne)};background:${TexteRiche.couleur(e.fonds?.[rangee + "," + colonne]) || "white"}`;
    // Entrée ou Tab passe à la case suivante (Maj : la précédente) dans l'ordre de lecture ; Échap abandonne la saisie
    champ.onkeydown = evenement => {
      if (evenement.key === "Enter" || evenement.key === "Tab") {
        evenement.preventDefault();
        const n = rangee * e.colonnes + colonne + (evenement.shiftKey ? -1 : 1),
          aSuivante = n >= 0 && n < /** @type {number} */ (e.lignes) * e.colonnes;
        Atelier.validerLigne();
        Atelier.dessiner();
        if (aSuivante) Atelier.ecrireCase(e, Math.floor(n / e.colonnes), n % e.colonnes);
      }
      if (evenement.key === "Escape") champ.remove();
      evenement.stopPropagation();
    };
    // quitter la case valide la saisie, sauf si le champ a déjà été retiré
    champ.onblur = () =>
      setTimeout(() => {
        if (champ.isConnected) {
          Atelier.validerLigne();
          Atelier.dessiner();
        }
      }, 0);
    // le texte de la case est sélectionné : écrire le remplace d'un coup
    Atelier.dansAtelier("#atelierPageEnCours").append(champ);
    champ.focus();
    champ.select();
  },
};
Atelier.declarerPartie(PARTIE_DE_L_ECRITURE_SUR_LA_PAGE);
/** Les membres de l'écriture sur la page (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DE_L_ECRITURE_SUR_LA_PAGE} MembresDeLEcriture */
