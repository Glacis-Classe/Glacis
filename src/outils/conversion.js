/* Tableau de conversion : les unités de longueur, de masse et de contenance, rangées en colonnes (CM).
   Couche : fonctions (outils/).
   Données : lit et écrit la section « conversion » des préférences (famille d'unités).
   Accroches : affiché par outils-permanents.js (entrée « conversion » de OUTILS).
   Pourquoi ainsi : le tableau présente les unités et leurs relations, il ne convertit pas. « Au cours moyen, les élèves
     n'utilisent pas de tableaux pour effectuer des conversions ; ils s'appuient sur les relations connues entre les unités »
     (BO n° 16 du 17 avril 2025 ; même règle au CE2, BO du 31 octobre 2024). On y place donc un nombre dans son unité, et
     l'élève dit lui-même combien cela fait dans une autre. */
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { FAMILLES_D_UNITES } from "./conversion-familles.js";

/** @typedef {import("./conversion-familles.js").FamilleDUnites} FamilleDUnites */

/** Une unité proposée dans les listes : son nom, sa colonne et, pour « les trois », sa grandeur (le rang de sa ligne).
 *  @typedef {{nom: string, colonne: number, grandeur?: number}} UniteProposee */
/** Une ligne du tableau : un chiffre (ou "") par colonne, la colonne de la virgule et la colonne de l'unité.
 *  @typedef {object} LigneDeTableau
 *  @property {string[]} chiffres
 *  @property {?number} virgule
 *  @property {?number} unite */
/** @typedef {import("../coeur/panneaux.js").ModesDePanneau} ModesDePanneau */

/** la classe d'une colonne : l'unité, un multiple ou une partie de l'unité
 *  @param {number} puissance */
const classeDePuissance = puissance => {
  if (puissance === 0) return "u";
  return puissance > 0 ? "mul" : "sous";
};
/** Le tableau de conversion (longueurs, masses, contenances). `Conversion.ouvrir()` ouvre sa fenêtre. */
const Conversion = {
  /** Fenêtre de l'outil quand elle est ouverte (sinon null).
   *  @type {?HTMLElement} */
  fenetre: null,
  /** Corps de la fenêtre (sinon null).
   *  @type {?ElementDePage} */
  corps: null,
  /** Sélecteur des quatre familles (longueurs, masses, contenances, les trois), dans l'en-tête.
   *  @type {?ModesDePanneau} */
  modes: null,
  /** Les trois lignes du tableau.
   *  @type {?LigneDeTableau[]} */
  lignes: null,
  /** Famille affichée (pour vider le tableau quand on en change).
   *  @type {?string} */
  familleAffichee: null,
  /** Le rang de l'unité choisie dans la liste (sinon null : le mètre, le gramme ou le litre).
   *  @type {?number} */
  rangDepartChoisi: null,
  /** La famille d'unités choisie (section « conversion » des préférences, « long » au départ).
   *  @returns {{fam: string}} */
  prefs() {
    return { fam: "long", ...(Prefs.lire().conversion || {}) };
  },
  /** Ouvre (ou ferme) la fenêtre du tableau de conversion. */
  ouvrir() {
    Panneaux.basculer(
      "conversion",
      { titre: "Tableau de conversion", icone: "conv", largeur: 62, h: 37, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        this.monterEnTete(panneau);
        this.construire();
      }
    );
  },
  /** l'en-tête dans le gabarit : les quatre familles en icônes, la corbeille (vider le tableau), « ? » ; la saisie est dans la capsule
   *  @param {HTMLElement} panneau */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    const gabarit = Panneaux.gabarit(panneau, {
      modes: {
        liste: [
          { id: "long", icone: "regle", nom: FAMILLES_D_UNITES.long.nom },
          { id: "masse", icone: "balance", nom: FAMILLES_D_UNITES.masse.nom },
          { id: "cont", icone: "contenance", nom: FAMILLES_D_UNITES.cont.nom },
          { id: "tout", icone: "grille", nom: FAMILLES_D_UNITES.tout.nom },
        ],
        courant: this.prefs().fam,
        /** Change de famille d'unités : le tableau est vidé. */
        choisir: id => {
          Prefs.ecrire({ conversion: { ...this.prefs(), fam: id } });
          this.rangDepartChoisi = null;
          this.construire();
        },
      },
      corbeille: {
        nom: "Vider le tableau",
        id: "cvVid",
        /** La corbeille : vide le tableau. */
        clic: () => {
          this.vider();
          this.rendreTab();
        },
      },
      aide: () => this.bulles(),
    });
    /** @type {NodeListOf<HTMLElement>} */ (panneau.querySelectorAll(".panneauModes [data-mode]")).forEach(
      element => (element.dataset.fam = element.dataset.mode)
    );
    elementExige(".panneauModes", panneau).dataset.tour = "conversion.familles";
    this.modes = gabarit.modes;
    panneau.addEventListener("fermeture", () => (this.fenetre = this.modes = null));
  },
  /** Les bulles d'aide : ce que fait chaque zone et chaque commande. */
  bulles() {
    return [
      {
        sur: ".panneauModes",
        texte: "Longueurs, masses, contenances, ou les trois ensemble. Changer de famille vide le tableau.",
      },
      {
        sur: "#conversionZoneTableau",
        texte:
          "Cliquez dans une case puis tapez un chiffre ; la touche « , » place la virgule après la case, comme un double-clic.",
      },
      { sur: "#conversionNombre", texte: "Le nombre à placer, par exemple 3,25, puis son unité." },
      {
        sur: "#conversionPlacer",
        texte: "Écrire le nombre dans le tableau : le chiffre des unités dans la colonne de l'unité.",
      },
      { sur: "#cvVid", texte: "Vider le tableau." },
    ];
  },
  famille() {
    return FAMILLES_D_UNITES[this.prefs().fam] || FAMILLES_D_UNITES.long;
  },
  /** Les unités de la famille choisie, dans l'ordre des colonnes (avec leur colonne, et leur ligne pour « les trois
   *  »).
   *  @returns {UniteProposee[]} */
  unites() {
    const famille = this.famille();
    return famille.lignes
      ? famille.lignes.flatMap((ligne, rang) =>
          ligne.map((unite, colonne) => ({
            nom: unite,
            colonne: colonne,
            grandeur: rang,
          }))
        )
      : famille.colonnes
          .map(([nomUnite], colonne) => /** @type {UniteProposee} */ ({ nom: nomUnite, colonne: colonne }))
          .filter(unite => unite.nom);
  },
  /** Vide le tableau : trois lignes de cases vides. */
  vider() {
    const nombreDeColonnes = this.famille().colonnes.length;
    this.lignes = [0, 1, 2].map(() => ({
      chiffres: Array(nombreDeColonnes).fill(""),
      virgule: null,
      unite: null,
    }));
  },
  /** Dessine toute la fenêtre : tableau, saisie du nombre et choix de son unité. */
  construire() {
    const corps = this.corps,
      fenetre = this.fenetre;
    if (!corps?.isConnected || !fenetre) return;
    const preferences = this.prefs();
    // changer de famille d'unités vide le tableau
    if (!this.lignes || this.familleAffichee !== preferences.fam) {
      this.familleAffichee = preferences.fam;
      this.vider();
    }
    // la liste déroulante des unités
    const liste = this.unites(),
      option = (/** @type {number} */ selection) =>
        liste.map(
          (unite, rang) =>
            html`<option value="${rang}"${selection === rang ? html` selected` : ""}>${unite.nom}</option>`
        );
    // unité de départ par défaut : le mètre, le gramme ou le litre
    const rangUnite = Math.max(
      0,
      liste.findIndex(unite => ["m", "g", "L"].includes(unite.nom))
    );
    corps.innerHTML = html`<div class="conversionEnsemble"><div class="conversionCadreTableau" id="conversionZoneTableau"></div></div>`;
    // la saisie, dans la capsule : le nombre, son unité et le bouton
    Panneaux.capsule(
      fenetre,
      html`<input type="text" id="conversionNombre" placeholder="3,25" inputmode="decimal" autocomplete="off" aria-label="Nombre à placer">
        <select id="conversionUniteDepart" aria-label="Unité du nombre">${option(this.rangDepartChoisi ?? rangUnite)}</select>
        <button type="button" class="btn actionPrincipale" id="conversionPlacer" title="Écrire le nombre dans le tableau : le chiffre des unités dans la colonne de l'unité">Placer</button>`
    );
    this.modes?.choisir(preferences.fam);
    const listeDepart = /** @type {HTMLSelectElement} */ ($("#conversionUniteDepart", fenetre));
    listeDepart.onchange = () => (this.rangDepartChoisi = +listeDepart.value);
    elementExige("#conversionPlacer", fenetre).onclick = () => this.placer();
    // la touche Entrée dans la saisie place le nombre dans le tableau
    elementExige("#conversionNombre", fenetre).onkeydown = evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        this.placer();
      }
    };
    this.rendreTab();
  },
  /** une case du tableau : le chiffre à écrire, grisé s'il ne compte pas, et la virgule après lui
   *  @param {FamilleDUnites} famille
   *  @param {LigneDeTableau} ligne
   *  @param {number} rangee
   *  @param {string} chiffre
   *  @param {number} colonne */
  caseDeChiffre(famille, ligne, rangee, chiffre, colonne) {
    const classeUnite = famille.colonnes[colonne][1] === 0 ? "u" : "",
      nonSignificatif = chiffre && !this.significatif(ligne, colonne) ? " ns" : "",
      virgule = ligne.virgule === colonne ? this.virguleApresHtml(ligne, colonne) : "";
    return html`<td class="${classeUnite}"><input aria-label="Chiffre, rangée ${rangee + 1}, colonne ${colonne + 1}" class="champBrut conversionCase${nonSignificatif}"
      data-rangee-chiffre="${rangee}" data-colonne-chiffre="${colonne}" maxlength="1" inputmode="numeric" value="${chiffre}">${virgule}</td>`;
  },
  /** la virgule ; pâle quand elle tombe après l'unité sans chiffre derrière (on peut ne pas l'écrire)
   *  @param {LigneDeTableau} ligne
   *  @param {number} colonne */
  virguleApresHtml(ligne, colonne) {
    const inutile = ligne.virgule === ligne.unite && !ligne.chiffres.slice(colonne + 1).some(Boolean);
    return html`<i class="virguleDeTableau${inutile ? " imp" : ""}">,</i>`;
  },
  /** Dessine le tableau : en-têtes des colonnes et trois lignes de cases à remplir au clavier. */
  rendreTab() {
    const conteneur = $("#conversionZoneTableau", /** @type {ElementDePage} */ (this.corps));
    if (!conteneur) return;
    const famille = this.famille(),
      nombreDeColonnes = famille.colonnes.length;
    const classeColonne = (/** @type {number} */ colonne) => classeDePuissance(famille.colonnes[colonne][1]);
    // une rangée de titres : un nom par colonne, dans la couleur de sa colonne
    const titreDeColonne = (/** @type {string} */ nom, /** @type {number} */ colonne) =>
      html`<th class="${classeColonne(colonne)}">${nom}</th>`;
    const rangeeDeTitres = (/** @type {string[]} */ noms) => html`<tr>${noms.map(titreDeColonne)}</tr>`;
    /** @param {[string, number]} colonne */
    const titreSimple = ([nom, puissance]) =>
      html`<th class="${classeDePuissance(puissance)}${nom ? "" : " vide"}">${nom || ""}</th>`;
    const tete = famille.lignes
      ? html`<tr class="conversionPrefixes">${famille.colonnes.map(([nom], colonne) => titreDeColonne(nom, colonne))}</tr>
        ${famille.lignes.map(rangeeDeTitres)}`
      : html`<tr>${famille.colonnes.map(titreSimple)}</tr>`;
    conteneur.innerHTML = html`<table class="conversionTableau" style="--n:${nombreDeColonnes}"><thead>${tete}</thead><tbody>${
      /** @type {LigneDeTableau[]} */ (this.lignes).map(
        (ligne, rangee) =>
          html`<tr>${ligne.chiffres.map((chiffre, colonne) => this.caseDeChiffre(famille, ligne, rangee, chiffre, colonne))}</tr>`
      )
    }</tbody></table>`;
    /** @type {NodeListOf<HTMLInputElement>} */ (conteneur.querySelectorAll(".conversionCase")).forEach(caseDeSaisie =>
      this.brancherLaCase(conteneur, caseDeSaisie)
    );
  },
  /** Branche une case du tableau : un chiffre, la virgule (« , » ou double-clic), les flèches et l'effacement.
   *  @param {Element} conteneur le tableau
   *  @param {HTMLInputElement} caseDeSaisie */
  brancherLaCase(conteneur, caseDeSaisie) {
    const rangee = Number(caseDeSaisie.dataset.rangeeChiffre),
      colonne = Number(caseDeSaisie.dataset.colonneChiffre);
    /** Passe à la case voisine (« decalage » : 1 à droite, −1 à gauche, 0 pour rester).
     *  @param {number} decalage */
    const aller = decalage => {
      const voisine = /** @type {HTMLInputElement | null} */ (
        conteneur.querySelector(
          `.conversionCase[data-rangee-chiffre="${rangee}"][data-colonne-chiffre="${colonne + decalage}"]`
        )
      );
      voisine?.focus();
      voisine?.select();
    };
    caseDeSaisie.onfocus = () => caseDeSaisie.select();
    caseDeSaisie.onkeydown = evenement => {
      if (evenement.key === "," || evenement.key === "." || evenement.key === "Decimal") {
        evenement.preventDefault();
        this.poserLaVirgule(rangee, colonne);
        aller(1);
      } else if (/^\d$/.test(evenement.key)) {
        evenement.preventDefault();
        this.ecrireDansLaCase(rangee, colonne, evenement.key);
        aller(1);
      } else if (evenement.key === "Backspace" || evenement.key === "Delete") {
        evenement.preventDefault();
        this.ecrireDansLaCase(rangee, colonne, "");
        if (evenement.key === "Backspace") aller(-1);
        else aller(0);
      } else if (evenement.key === "ArrowRight") {
        evenement.preventDefault();
        aller(1);
      } else if (evenement.key === "ArrowLeft") {
        evenement.preventDefault();
        aller(-1);
      } else if (evenement.key.length === 1) evenement.preventDefault();
      evenement.stopPropagation();
    };
    caseDeSaisie.ondblclick = () => this.poserLaVirgule(rangee, colonne);
  },
  /** Écrit un chiffre dans une case (ou "" : l'efface). @param {number} rangee @param {number} colonne @param {string} chiffre */
  ecrireDansLaCase(rangee, colonne, chiffre) {
    const ligne = /** @type {LigneDeTableau[]} */ (this.lignes)[rangee];
    ligne.chiffres[colonne] = chiffre;
    // dernier chiffre effacé : la virgule du nombre disparu part avec lui
    if (!ligne.chiffres.some(Boolean)) ligne.virgule = ligne.unite = null;
    this.relireLaLigne(rangee);
  },
  /** Pose la virgule après une case ; la retire si elle y est déjà. @param {number} rangee @param {number} colonne */
  poserLaVirgule(rangee, colonne) {
    const ligne = /** @type {LigneDeTableau[]} */ (this.lignes)[rangee];
    ligne.virgule = ligne.virgule === colonne ? null : colonne;
    this.relireLaLigne(rangee);
  },
  /** Après un geste dans une ligne : la saisie montre le nombre et l'unité qu'on y lit maintenant.
   *  @param {number} rangee */
  relireLaLigne(rangee) {
    const ligne = /** @type {LigneDeTableau[]} */ (this.lignes)[rangee],
      fenetre = /** @type {HTMLElement} */ (this.fenetre),
      nombreLu = this.nombreDeLaLigne(ligne);
    /** @type {HTMLInputElement} */ ($("#conversionNombre", fenetre)).value = nombreLu?.nombre ?? "";
    if (nombreLu) {
      const { rangDepart } = nombreLu;
      ligne.unite = this.colonneDuRang(rangDepart);
      this.rangDepartChoisi = rangDepart;
      /** @type {HTMLSelectElement} */ ($("#conversionUniteDepart", fenetre)).value = String(rangDepart);
    }
    this.rendreTab();
  },
  /** Le nombre qu'on lit dans une ligne et le rang de son unité : celle de la colonne qui porte la virgule, sinon celle du
   *  dernier chiffre. Une case vide entre deux chiffres se lit zéro. Rien si la ligne est vide ou la colonne sans unité.
   *  @param {LigneDeTableau} ligne @returns {{nombre: string, rangDepart: number}|undefined} */
  nombreDeLaLigne(ligne) {
    const derniere = ligne.chiffres.findLastIndex(Boolean);
    if (derniere < 0) return undefined;
    const colonne = ligne.virgule ?? derniere,
      cases = ligne.chiffres.map(chiffre => chiffre || "0"),
      entiere = cases.slice(0, colonne + 1).join(""),
      decimales = cases.slice(colonne + 1, derniere + 1).join(""),
      rangDepart = this.rangDeLaColonne(colonne);
    if (rangDepart < 0) return undefined;
    return { nombre: entiere.replace(/^0+(?=\d)/, "") + (decimales ? "," + decimales : ""), rangDepart };
  },
  /** Le rang, dans les listes, de l'unité d'une colonne (-1 : colonne sans unité) ; pour « les trois », l'unité de la même
   *  grandeur que celle de départ. @param {number} colonne */
  rangDeLaColonne(colonne) {
    const unites = this.unites(),
      depart = /** @type {HTMLSelectElement} */ (
        $("#conversionUniteDepart", /** @type {HTMLElement} */ (this.fenetre))
      ),
      grandeur = unites[+depart.value]?.grandeur;
    return unites.findIndex(unite => unite.colonne === colonne && unite.grandeur === grandeur);
  },
  /** un chiffre non significatif : zéro à gauche du nombre (ou à droite après la virgule)
   *  @param {{chiffres: string[], virgule: ?number}} ligne
   *  @param {number} colonne */
  significatif(ligne, colonne) {
    const virgule = ligne.virgule ?? ligne.chiffres.map(Boolean).lastIndexOf(true),
      cases = ligne.chiffres;
    if (cases[colonne] !== "0") return true;
    if (colonne <= virgule) {
      for (let k = 0; k < colonne; k++) if (cases[k] && cases[k] !== "0") return true;
      return colonne === virgule;
    }
    for (let k = colonne + 1; k < cases.length; k++) if (cases[k] && cases[k] !== "0") return true;
    return false;
  },
  /** La colonne de l'unité d'un rang des listes.
   *  @param {number} rang */
  colonneDuRang(rang) {
    const unite = this.unites()[rang];
    return unite ? unite.colonne : null;
  },
  /** La première rangée vide (sinon la première). */
  ligneLibre() {
    const libre = /** @type {LigneDeTableau[]} */ (this.lignes).findIndex(ligne => !ligne.chiffres.some(Boolean));
    return libre < 0 ? 0 : libre;
  },
  /** Place le nombre saisi dans le tableau : le chiffre des unités dans la colonne de l'unité de départ. */
  placer() {
    const fenetre = /** @type {HTMLElement} */ (this.fenetre),
      saisie = /** @type {HTMLInputElement} */ ($("#conversionNombre", fenetre)).value
        .trim()
        .replace(/\s/g, "")
        .replace(".", ",");
    if (!/^\d+(,\d+)?$/.test(saisie)) return toast("Écrivez un nombre, par exemple 3,25 ou 1500.", "warn");
    const [ecrite, decimales = ""] = saisie.split(","),
      entiere = ecrite.replace(/^0+(?=\d)/, ""),
      rangDepart = +(/** @type {HTMLSelectElement} */ ($("#conversionUniteDepart", fenetre)).value),
      colonne = /** @type {number} */ (this.colonneDuRang(rangDepart)),
      nombreDeColonnes = this.famille().colonnes.length;
    const debut = colonne - (entiere.length - 1),
      fin = colonne + decimales.length;
    if (debut < 0 || fin >= nombreDeColonnes)
      return toast("Ce nombre ne tient pas dans le tableau avec cette unité.", "warn");
    const rangee = this.ligneLibre(),
      /** @type {LigneDeTableau} */
      ligne = {
        chiffres: Array(nombreDeColonnes).fill(""),
        virgule: colonne,
        unite: colonne,
      };
    [...entiere].forEach((chiffre, indice) => (ligne.chiffres[debut + indice] = chiffre));
    [...decimales].forEach((chiffre, indice) => (ligne.chiffres[colonne + 1 + indice] = chiffre));
    /** @type {LigneDeTableau[]} */ (this.lignes)[rangee] = ligne;
    this.rendreTab();
  },
};

export { Conversion };
