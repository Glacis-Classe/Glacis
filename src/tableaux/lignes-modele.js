/* Tableau avec lignages, modèle d'écriture : un modèle en cursive, ligne par ligne (et dans la marge), sur la réglure
   choisie ; écrit en gris ou lettre après lettre ; un clic sur une ligne pour y écrire. On écrit comme dans un
   traitement de texte : Entrée passe à la ligne du dessous, une ligne pleine envoie ses derniers mots sur la ligne du
   dessous, le retour arrière en début de ligne remonte ; Échap annule, ↑ ↓ changent de ligne.
   Couche : fonctions (tableaux/).
   Données : lit et écrit le modèle (prefs.tableau.lignes.modele, par Tableau.regler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de actions.js ; editerLigne() laisse la pose de sa bande de saisie à bandeLigne() et les
     touches à toucheLigne(). Les lignes écrites sont rangées par numéro de ligne de la page : passer à la ligne fait
     descendre d'un cran les lignes écrites qui suivent, jusqu'à la première ligne vide, sans bousculer un paragraphe
     écrit plus bas (insererLigne, retirerLigne). Membres ajoutés à Tableau par declarerPartie. */
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { $, el, html } from "../coeur/page.js";
import { MARGE_C, OutilsLignes } from "./outils-lignes.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { FEUILLES, Tableau } from "./tableaux.js";

/* le modèle d'écriture réglé « en gris » : l'encre presque transparente, à repasser au crayon */
const COULEURS_DU_MODELE = Object.freeze({ encrePale: "rgba(29,39,51,.2)" });

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./tableaux.js").GeometrieDesLignes} GeometrieDesLignes */
/** @typedef {import("./tableaux.js").ModeleDesLignes} ModeleDesLignes */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** Les lignes écrites (ou les textes de la marge), par numéro de ligne. @typedef {Object<string, string>} LignesEcrites */
/** La ligne en cours de saisie, telle que le dessin la montre : son numéro, son texte, la place du curseur (null : déjà
 *  dessiné) et si elle est dans la marge. @typedef {{i: number, texte: string, caret: number|null, marge: boolean}} LigneEnSaisie */
/** La saisie d'une ligne, pour les touches et la frappe : terminer (garder ou non, puis passer à une autre ligne) ou passer
 *  à une autre ligne en enregistrant toutes les lignes d'un coup.
 *  @typedef {{i: number, marge: boolean, champ: HTMLInputElement, geometrie: GeometrieDesLignes,
 *    terminer: (garder: boolean, suite?: number) => void,
 *    passer: (nouvelles: LignesEcrites, suite: number, curseurSuite: number) => void}} SaisieDeLigne */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{lignesModele: (modele: ModeleDesLignes|undefined) => LignesEcrites,
 *    texteModele: (modele?: ModeleDesLignes) => string,
 *    regModele: (modifier: (modele: ModeleDesLignes) => void) => void,
 *    geoLignes: (reglages: ReglagesDuTableau, fond: HTMLElement) => GeometrieDesLignes,
 *    modele: () => void,
 *    modeleHtml: (etat: ReglagesDuTableau, fond: HTMLElement, edition?: LigneEnSaisie) => MorceauHtml,
 *    margeDuModeleSvg: (etat: ReglagesDuTableau, modele: ModeleDesLignes, geometrie: GeometrieDesLignes,
 *      edition?: LigneEnSaisie) => string,
 *    texteDuModeleSvg: (modele: ModeleDesLignes, geometrie: GeometrieDesLignes, lignes: LignesEcrites,
 *      edition?: LigneEnSaisie) => string,
 *    rendreModele: (reglages: ReglagesDuTableau, fond: HTMLElement) => void,
 *    aideLignes: (texte?: string) => void,
 *    cliquerLignes: (evenement: EvenementSur<Element, MouseEvent>) => void,
 *    editerLigne: (i: number, options?: {marge?: boolean, avance?: number, curseur?: number|null}) => void,
 *    curseurAuClic: (evenement: MouseEvent, champ: HTMLInputElement, geometrie: GeometrieDesLignes, marge: boolean) => number,
 *    enregistrerLigne: (i: number, marge: boolean, valeur: string) => void,
 *    toucheLigne: (evenement: KeyboardEvent, saisie: SaisieDeLigne) => void,
 *    lignesCoupees: (saisie: SaisieDeLigne, position: number) => LignesEcrites|null,
 *    deborderLigne: (saisie: SaisieDeLigne) => boolean,
 *    joindreLigne: (saisie: SaisieDeLigne) => void,
 *    bandeLigne: (fond: HTMLElement, geometrie: GeometrieDesLignes, i: number, marge: boolean, avant: string)
 *      => {bande: HTMLElement, champ: HTMLInputElement}}} MembresDuModeleDesLignes */

/* écrit `texte` sur la ligne `numero` ; si elle est déjà écrite, elle et les lignes écrites qui la suivent descendent
   d'un cran, jusqu'à la première ligne vide. Rend les nouvelles lignes, ou null s'il n'y a plus de place en bas. */
/** @param {LignesEcrites} lignes @param {number} numero @param {string} texte @param {number} nombreLignes */
function insererLigne(lignes, numero, texte, nombreLignes) {
  let premiereVide = numero;
  while (lignes[premiereVide]) premiereVide++;
  if (premiereVide >= nombreLignes) return null;
  const nouvelles = { ...lignes };
  for (let k = premiereVide; k > numero; k--) nouvelles[k] = nouvelles[k - 1];
  if (texte) nouvelles[numero] = texte;
  else delete nouvelles[numero];
  return nouvelles;
}

/* retire la ligne `numero` : les lignes écrites qui la suivent remontent d'un cran, jusqu'à la première ligne vide */
function retirerLigne(/** @type {LignesEcrites} */ lignes, /** @type {number} */ numero) {
  const nouvelles = { ...lignes };
  let k = numero;
  while (nouvelles[k + 1]) {
    nouvelles[k] = nouvelles[k + 1];
    k++;
  }
  delete nouvelles[k];
  return nouvelles;
}

/* la couleur du modèle : gris pâle s'il est réglé ainsi (sauf pendant l'édition) */
const couleurDuModele = (/** @type {ModeleDesLignes} */ modele, /** @type {LigneEnSaisie|undefined} */ edition) =>
  modele.gris && !edition ? COULEURS_DU_MODELE.encrePale : COULEURS_TABLEAUX.encre;
/* le curseur d'édition, un trait rouge à l'endroit x de la ligne de base y */
const curseurSvg = (/** @type {number} */ x, /** @type {number} */ y, /** @type {GeometrieDesLignes} */ geometrie) =>
  `<line class="curseurDeBulle" x1="${x}" x2="${x}" y1="${y - 3.2 * geometrie.I}" y2="${y + 0.7 * geometrie.I}" ` +
  `stroke="${COULEURS_TABLEAUX.curseurDEcriture}" stroke-width="${Math.max(2, geometrie.I * 0.09)}"/>`;
/* le texte d'une ligne k de la marge, resserré pour ne pas dépasser le trait rouge, avec le curseur si on l'écrit */
function texteDeMargeSvg(
  /** @type {string} */ texte,
  /** @type {number} */ k,
  /** @type {GeometrieDesLignes} */ geometrie,
  /** @type {ModeleDesLignes} */ modele,
  /** @type {LigneEnSaisie|undefined} */ edition
) {
  const y = geometrie.base(k),
    margeX = 0.7 * geometrie.I;
  const wMax = MARGE_C * geometrie.hauteurLigne - 1.4 * geometrie.I,
    w = Ecriture.largeur(texte || "", geometrie.F, geometrie.I),
    echelle = w > wMax ? wMax / w : 1,
    tailleLettre = geometrie.F * echelle,
    unite = geometrie.I * echelle;
  let dessin = Ecriture.svg(texte || "", margeX, y, tailleLettre, unite, { fill: couleurDuModele(modele, edition) });
  if (edition?.marge && edition.i === k && edition.caret != null) {
    const x =
      margeX + Ecriture.disposer(texte || "", tailleLettre, unite).caret(Math.min(edition.caret, (texte || "").length));
    dessin += curseurSvg(x, y, geometrie);
  }
  return dessin;
}
/* la ligne où commence le texte de la ligne i : elle-même, ou la ligne d'une phrase trop longue qui continue jusqu'à
   elle */
/** @param {LignesEcrites} lignes @param {number} i @param {GeometrieDesLignes} geometrie */
function ligneDeDepart(lignes, i, geometrie) {
  if (lignes[i]) return i;
  for (let k = i - 1; k >= 0; k--) {
    if (!lignes[k]) continue;
    const nombre = Ecriture.couper(lignes[k], geometrie.F, geometrie.I, geometrie.W).length;
    return k + nombre - 1 >= i ? k : i;
  }
  return i;
}
/** Le modèle d'écriture du tableau avec lignages (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDuModeleDesLignes & ThisType<TableauEntier>} */ ({
    /* ---------- lignes d'écriture : modèle en cursive, ligne par ligne ---------- */
    /* modele.lignes = {numéro de ligne: texte} ; l'ancien modele.texte devient la ligne 0 */
    lignesModele(/** @type {ModeleDesLignes|undefined} */ modele) {
      if (!modele) return {};
      if (modele.lignes) return modele.lignes;
      return modele.texte ? { 0: modele.texte } : {};
    },
    /** Le texte du modèle sur une seule ligne (les lignes mises bout à bout). */
    texteModele(/** @type {ModeleDesLignes|undefined} */ modele) {
      const lignes = this.lignesModele(modele);
      return Object.keys(lignes)
        .sort((cleA, cleB) => +cleA - +cleB)
        .map(cle => lignes[cle])
        .filter(Boolean)
        .join(" ");
    },
    /** Modifie le modèle de lignes (fonction donnée), puis redessine le fond et les outils. */
    regModele(/** @type {(modele: ModeleDesLignes) => void} */ modifier) {
      this.regler((/** @type {ReglagesDuTableau} */ x) => {
        const old = x.lignes.modele || {};
        x.lignes.modele = { gris: false, pas: null, ...old, lignes: { ...this.lignesModele(old) } };
        delete x.lignes.modele.texte;
        modifier(x.lignes.modele);
      });
      this.fond(this.prefs());
      this.outils();
    },
    /** Mesures des lignes d'écriture : hauteur d'une ligne, taille des lettres, départ, largeur, nombre de lignes. */
    geoLignes(/** @type {ReglagesDuTableau} */ etat, /** @type {HTMLElement} */ fond) {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
        hauteurLigne = this.lsRem(etat) * rem,
        unite = hauteurLigne / 4,
        tailleLettre = unite / 0.48,
        off = FEUILLES[etat.lignes.feuille] ? this.enTete(etat) : 1.2 * rem;
      const departX = etat.lignes.marge ? MARGE_C * hauteurLigne + 0.7 * unite : 0.8 * unite,
        largeurLigne = fond.clientWidth - departX - unite,
        n = Math.max(1, Math.floor((fond.clientHeight - off - unite) / hauteurLigne));
      return {
        hauteurLigne: hauteurLigne,
        I: unite,
        F: tailleLettre,
        off,
        departX: departX,
        W: largeurLigne,
        n,
        base: (/** @type {number} */ i) => off + (i + 1) * hauteurLigne,
      };
    },
    /* ancien bouton : ouvre la première ligne de modèle libre (ou la première) */
    modele() {
      const fond = /** @type {ElementDePage} */ ($("#surfaceDuTableau")),
        etat = this.prefs(),
        lignes = this.lignesModele(etat.lignes.modele),
        geometrie = this.geoLignes(etat, fond);
      let i = 0;
      while (i < geometrie.n - 1 && lignes[i]) i++;
      this.editerLigne(i >= geometrie.n ? 0 : i);
    },
    /** Le dessin SVG du modèle écrit en cursive, avec la ligne en cours d'édition et son curseur.
     *  @param {ReglagesDuTableau} etat @param {HTMLElement} fond @param {LigneEnSaisie} [edition]
     *  @returns {MorceauHtml} */
    modeleHtml(etat, fond, edition) {
      const modele = etat.lignes.modele || {},
        geometrie = this.geoLignes(etat, fond),
        lignes = { ...this.lignesModele(modele) };
      if (edition && !edition.marge) lignes[edition.i] = edition.texte;
      const margeHtml = this.margeDuModeleSvg(etat, modele, geometrie, edition),
        texteHtml = this.texteDuModeleSvg(modele, geometrie, lignes, edition);
      return html`<svg width="100%" height="100%">${html.brut(margeHtml)}${html.brut(texteHtml)}</svg>`;
    },
    /* ce qui est écrit dans la marge (date, numéro…) : sur la même ligne, entre le bord et le trait rouge */
    /** @param {ReglagesDuTableau} etat @param {ModeleDesLignes} modele @param {GeometrieDesLignes} geometrie
     *  @param {LigneEnSaisie|undefined} edition */
    margeDuModeleSvg(etat, modele, geometrie, edition) {
      let margeSvg = "";
      const margesTexte = { ...(modele.marge || {}) };
      if (edition?.marge) margesTexte[edition.i] = edition.texte;
      if (etat.lignes.marge)
        for (const [k, texte] of Object.entries(margesTexte)) {
          if (!texte && !(edition?.marge && edition.i === +k)) continue;
          margeSvg += texteDeMargeSvg(texte, +k, geometrie, modele, edition);
        }
      return margeSvg;
    },
    /* le texte du modèle, ligne par ligne (une phrase trop longue continue sur les lignes suivantes), et le curseur */
    /** @param {ModeleDesLignes} modele @param {GeometrieDesLignes} geometrie @param {LignesEcrites} lignes
     *  @param {LigneEnSaisie|undefined} edition */
    texteDuModeleSvg(modele, geometrie, lignes, edition) {
      let reste = modele.pas == null || edition ? Infinity : modele.pas,
        texteSvg = "";
      for (const k of Object.keys(lignes)
        .map(Number)
        .sort((cleA, cleB) => cleA - cleB)) {
        const texte = lignes[k] || "";
        if (!texte && !(edition && edition.i === k)) continue;
        const morceaux = Ecriture.couper(texte, geometrie.F, geometrie.I, geometrie.W);
        let off = 0;
        morceaux.forEach((morceau, j) => {
          const y = geometrie.base(k + j);
          texteSvg += Ecriture.svg(morceau, geometrie.departX, y, geometrie.F, geometrie.I, {
            fill: couleurDuModele(modele, edition),
            reste,
          });
          /* curseur d'édition, placé d'après le tracé réel (majuscules bâtons comprises) */
          if (edition && !edition.marge && edition.i === k && edition.caret != null) {
            const curseur = edition.caret - off;
            const dernier = j === morceaux.length - 1;
            if (curseur >= 0 && curseur <= morceau.length && (dernier || curseur < morceau.length + 1)) {
              const x =
                geometrie.departX +
                Ecriture.disposer(morceau, geometrie.F, geometrie.I).caret(Math.min(curseur, morceau.length));
              texteSvg += curseurSvg(x, y, geometrie);
              edition.caret = null;
            }
          }
          off += morceau.length + 1;
          reste -= morceau.length + 1;
        });
      }
      return texteSvg;
    },
    /** Dessine sur le fond le modèle écrit, les lignes colorées et les interlignes remplis. */
    rendreModele(/** @type {ReglagesDuTableau} */ etat, /** @type {HTMLElement} */ fond) {
      fond.querySelector(".tableauModele")?.remove();
      fond.querySelector(".tableauBandes")?.remove();
      /* lignes colorées : de la marge au bord droit, sur l'interligne des lettres courtes ou tout le carreau */
      /* + les interlignes remplis par l'outil « Remplir » (dans la marge ou sur la page) */
      const couleurs = etat.lignes.couleursL || {};
      if (Object.keys(couleurs).length || Object.keys(etat.lignes.remplis || {}).length)
        fond.append(
          el(
            "div",
            { class: "tableauBandes" },
            html`${OutilsLignes.htmlCouleurs(etat, fond)}${OutilsLignes.htmlRemplis(etat, fond)}`
          )
        );
      fond.append(el("div", { class: "tableauModele" }, this.modeleHtml(etat, fond)));
      OutilsLignes.rendre(etat, fond); // surlignages et traits (tableaux/outils-lignes.js)
      if (!fond.querySelector(".tableauEdit"))
        this.aideLignes(
          Object.values(this.lignesModele(etat.lignes.modele)).some(Boolean)
            ? ""
            : "✍ Cliquez sur une ligne pour y écrire un modèle en cursive"
        );
    },
    /* l'aide des lignes est retirée (demande de l'enseignant) : la fonction ne fait plus qu'effacer une ancienne bulle */
    aideLignes() {
      $("#tbAideL")?.remove();
    },
    /* édition directe : un clic sur une ligne, on tape, le texte s'écrit en cursive sur la ligne */
    cliquerLignes(/** @type {EvenementSur<Element, MouseEvent>} */ evenement) {
      const fond = /** @type {ElementDePage} */ ($("#surfaceDuTableau")),
        etat = this.prefs();
      if (etat.type !== "lignes" || evenement.target.closest(".tableauEdit") || OutilsLignes.mode) return; // un outil du dock est pris
      const geometrie = this.geoLignes(etat, fond),
        rect = fond.getBoundingClientRect(),
        y = evenement.clientY - rect.top;
      if (evenement.target.closest(".tableauBlancElement")) return;
      const i = Math.floor((y - geometrie.off - 0.25 * geometrie.hauteurLigne) / geometrie.hauteurLigne);
      if (i < 0 || i >= geometrie.n) return;
      const x = evenement.clientX - rect.left;
      if (etat.lignes.marge && x < MARGE_C * geometrie.hauteurLigne) return this.editerLigne(i, { marge: true });
      /* un clic sur la suite d'une phrase trop longue renvoie à sa ligne de départ */
      const lignes = this.lignesModele(etat.lignes.modele);
      const dep = ligneDeDepart(lignes, i, geometrie);
      /* ligne vide : on commence là où l'on a cliqué (des espaces « avancent » dans les carreaux) */
      const esp = Ecriture.largeur(" ", geometrie.F, geometrie.I) || geometrie.I,
        avance = !lignes[dep] && dep === i ? Math.max(0, Math.floor((x - geometrie.departX) / esp)) : 0;
      this.editerLigne(dep, { avance });
    },
    /** Ouvre l'édition d'une ligne du modèle (ou de la marge) directement sur le tableau ; curseur : sa place (à la fin sinon). */
    editerLigne(/** @type {number} */ i, { marge = false, avance = 0, curseur = null } = {}) {
      const fond = /** @type {ElementDePage} */ ($("#surfaceDuTableau")),
        etat = this.prefs();
      fond.querySelector(".tableauEdit")?.remove();
      const geometrie = this.geoLignes(etat, fond),
        lignes = marge ? etat.lignes.modele?.marge || {} : this.lignesModele(etat.lignes.modele),
        avant = lignes[i] || (avance > 1 ? " ".repeat(avance) : "");
      const { bande, champ } = this.bandeLigne(fond, geometrie, i, marge, avant);
      this.aideLignes("Entrée : à la ligne · Échap : annuler · ↑ ↓ : autre ligne · vider pour effacer");
      /** Redessine le modèle avec le texte en cours de frappe. */
      const redessiner = () => {
        const modeleActuel = fond.querySelector(".tableauModele");
        if (modeleActuel && !fini)
          modeleActuel.innerHTML = html`${this.modeleHtml(this.prefs(), fond, {
            i,
            texte: champ.value,
            caret: champ.selectionStart,
            marge,
          })}`;
      };
      let fini = false;
      /* un clic dans la ligne place le curseur d'après le tracé (le champ de saisie, invisible, ne connaît pas les majuscules bâtons) */
      champ.addEventListener("mouseup", evenement => {
        const place = this.curseurAuClic(evenement, champ, geometrie, marge);
        champ.setSelectionRange(place, place);
        redessiner();
      });
      const surSel = () => {
        if (document.activeElement === champ) redessiner();
      };
      document.addEventListener("selectionchange", surSel);
      /* quitte la ligne une seule fois (la bande retirée fait perdre le focus, qui demanderait de terminer encore) */
      const arreter = () => {
        if (fini) return false;
        fini = true;
        document.removeEventListener("selectionchange", surSel);
        bande.remove();
        return true;
      };
      /* ce que les touches et la frappe peuvent demander (toucheLigne, deborderLigne) */
      const saisie = {
        i,
        marge,
        champ,
        geometrie,
        /** Termine l'édition de la ligne : enregistre si garder, puis passe à la ligne `suite` si elle est donnée.
         *  @param {boolean} garder @param {number} [suite] */
        terminer: (garder, suite) => {
          if (!arreter()) return;
          const valeur = champ.value.replace(/[\t\n]/g, " ").trimEnd();
          if (garder && valeur !== (lignes[i] || "")) this.enregistrerLigne(i, marge, valeur);
          else this.rendreModele(this.prefs(), fond);
          if (suite != null) requestAnimationFrame(() => this.editerLigne(suite, { marge }));
        },
        /** enregistre toutes les lignes d'un coup et continue d'écrire sur la ligne `suite`, sans attendre : rien de ce
         *  qui est tapé ne se perd (une lettre tapée hors du champ serait prise pour un raccourci)
         *  @param {LignesEcrites} nouvelles @param {number} suite @param {number} curseurSuite */
        passer: (nouvelles, suite, curseurSuite) => {
          if (!arreter()) return;
          this.regModele(modeleModifie => {
            modeleModifie.lignes = nouvelles;
            modeleModifie.pas = null;
          });
          this.editerLigne(suite, { curseur: curseurSuite });
        },
      };
      champ.addEventListener("input", () => {
        if (!marge && this.deborderLigne(saisie)) return;
        redessiner();
      });
      champ.addEventListener("keyup", redessiner);
      champ.addEventListener("keydown", evenement => this.toucheLigne(evenement, saisie));
      champ.addEventListener("blur", () => saisie.terminer(true));
      champ.focus();
      const place = curseur == null ? champ.value.length : Math.min(curseur, champ.value.length);
      champ.setSelectionRange(place, place);
      redessiner();
      /* le fond vient peut-être d'être refait : le modèle se redessine à l'image suivante, la ligne en cours après lui */
      requestAnimationFrame(redessiner);
    },
    /* la place du curseur sous la souris, d'après le tracé de la ligne (majuscules bâtons comprises) */
    /** @param {MouseEvent} evenement @param {HTMLInputElement} champ @param {GeometrieDesLignes} geometrie
     *  @param {boolean} marge */
    curseurAuClic(evenement, champ, geometrie, marge) {
      const ligneTexte = marge
          ? champ.value
          : Ecriture.couper(champ.value, geometrie.F, geometrie.I, geometrie.W)[0] || "",
        disposition = Ecriture.disposer(ligneTexte, geometrie.F, geometrie.I),
        x = evenement.clientX - champ.getBoundingClientRect().left;
      let meilleure = 0;
      for (let k = 0; k <= ligneTexte.length; k++)
        if (Math.abs(disposition.caret(k) - x) < Math.abs(disposition.caret(meilleure) - x)) meilleure = k;
      return meilleure;
    },
    /* enregistre le texte d'une ligne (ou de la marge) ; une ligne vidée est retirée */
    enregistrerLigne(/** @type {number} */ i, /** @type {boolean} */ marge, /** @type {string} */ valeur) {
      this.regModele(modeleModifie => {
        const cle = marge ? "marge" : "lignes";
        modeleModifie[cle] = { ...(modeleModifie[cle] || {}) };
        if (valeur.trim()) modeleModifie[cle][i] = valeur;
        else delete modeleModifie[cle][i];
        modeleModifie.pas = null;
      });
    },
    /* les touches de la ligne en cours, comme dans un traitement de texte : Entrée passe à la ligne, Échap annule,
     ↑ ↓ changent de ligne, le retour arrière au début d'une ligne la joint à celle du dessus */
    toucheLigne(/** @type {KeyboardEvent} */ evenement, /** @type {SaisieDeLigne} */ saisie) {
      const { i, champ, geometrie } = saisie,
        auDebut = champ.selectionStart === 0 && champ.selectionEnd === 0;
      evenement.stopPropagation();
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        if (saisie.marge) return saisie.terminer(true);
        const nouvelles = this.lignesCoupees(saisie, /** @type {number} */ (champ.selectionStart));
        if (nouvelles) saisie.passer(nouvelles, i + 1, 0);
        else saisie.terminer(true); // plus de place en bas de la page
      } else if (evenement.key === "Escape") saisie.terminer(false);
      else if (evenement.key === "ArrowDown" && i + 1 < geometrie.n) {
        evenement.preventDefault();
        saisie.terminer(true, i + 1);
      } else if (evenement.key === "ArrowUp" && i > 0) {
        evenement.preventDefault();
        saisie.terminer(true, i - 1);
      } else if (evenement.key === "Backspace" && auDebut && i > 0 && !saisie.marge) {
        evenement.preventDefault();
        this.joindreLigne(saisie);
      }
    },
    /* coupe la ligne en cours à la position donnée : le début reste, la suite va sur la ligne du dessous ;
     rend toutes les lignes, ou null s'il n'y a plus de place en bas de la page */
    lignesCoupees(/** @type {SaisieDeLigne} */ saisie, /** @type {number} */ position) {
      const { i, champ, geometrie } = saisie,
        debut = champ.value.slice(0, position).trimEnd(),
        suite = champ.value.slice(position).replace(/^ +/, ""),
        lignes = { ...this.lignesModele(this.prefs().lignes.modele) };
      if (debut) lignes[i] = debut;
      else delete lignes[i];
      return insererLigne(lignes, i + 1, suite, geometrie.n);
    },
    /* la ligne est pleine : les mots qui dépassent passent sur la ligne du dessous, et l'on continue d'écrire là où est
     le curseur ; rend vrai si la ligne a été coupée */
    deborderLigne(/** @type {SaisieDeLigne} */ saisie) {
      const { i, champ, geometrie } = saisie,
        morceaux = Ecriture.couper(champ.value, geometrie.F, geometrie.I, geometrie.W);
      if (morceaux.length < 2) return false;
      const coupure = morceaux[0].length,
        curseur = /** @type {number} */ (champ.selectionStart),
        espacesSautes = /** @type {RegExpMatchArray} */ (champ.value.slice(coupure).match(/^ */))[0].length,
        debutSuite = coupure + espacesSautes,
        nouvelles = this.lignesCoupees(saisie, coupure);
      if (!nouvelles) return false; // bas de la page : la ligne dépasse, comme sur une vraie feuille
      if (curseur > coupure) saisie.passer(nouvelles, i + 1, Math.max(0, curseur - debutSuite));
      else saisie.passer(nouvelles, i, curseur);
      return true;
    },
    /* retour arrière au début d'une ligne : elle rejoint la ligne du dessus si elle y tient (les lignes suivantes
     remontent d'un cran) ; sinon le curseur remonte seulement au bout de la ligne du dessus */
    joindreLigne(/** @type {SaisieDeLigne} */ saisie) {
      const { i, champ, geometrie } = saisie,
        lignes = /** @type {LignesEcrites} */ ({ ...this.lignesModele(this.prefs().lignes.modele), [i]: champ.value }),
        dessus = lignes[i - 1] || "",
        separation = dessus && champ.value ? " " : "",
        jointe = dessus + separation + champ.value;
      if (Ecriture.couper(jointe, geometrie.F, geometrie.I, geometrie.W).length > 1)
        return saisie.terminer(true, i - 1);
      const nouvelles = retirerLigne(lignes, i);
      if (jointe) nouvelles[i - 1] = jointe;
      else delete nouvelles[i - 1];
      saisie.passer(nouvelles, i - 1, dessus.length + separation.length);
    },
    /* la bande de saisie d'une ligne du modèle (ou de la marge), posée sur la ligne ; le champ, invisible, suit le tracé */
    /** @param {HTMLElement} fond @param {GeometrieDesLignes} geometrie @param {number} i @param {boolean} marge
     *  @param {string} avant */
    bandeLigne(fond, geometrie, i, marge, avant) {
      const bande = el("div", { class: "tableauEdit" + (marge ? " marge" : "") });
      bande.style.top = geometrie.base(i) - geometrie.hauteurLigne + 0.25 * geometrie.hauteurLigne + "px";
      bande.style.height = geometrie.hauteurLigne + "px";
      const champ = el("input", {
        type: "text",
        class: "champEditionTableau",
        value: avant,
        spellcheck: "false",
        autocomplete: "off",
      });
      const departBande = marge ? 0.7 * geometrie.I : geometrie.departX,
        largeurBande = marge ? MARGE_C * geometrie.hauteurLigne - 1.2 * geometrie.I : geometrie.W;
      if (marge) Object.assign(bande.style, { right: "auto", width: MARGE_C * geometrie.hauteurLigne + "px" });
      Object.assign(champ.style, {
        left: departBande + "px",
        width: largeurBande + "px",
        font: `${geometrie.F}px Marelle`,
        top:
          geometrie.base(i) -
          geometrie.F * 0.8 -
          (geometrie.base(i) - geometrie.hauteurLigne + 0.25 * geometrie.hauteurLigne) +
          "px",
        height: geometrie.F + "px",
      });
      bande.append(champ);
      fond.append(bande);
      return { bande, champ };
    },
  })
);
