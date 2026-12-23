/* Tableau de conversion : longueurs, masses, contenances (CM).
   Couche : fonctions (outils/).
   Données : lit et écrit la section « conversion » des préférences (famille d'unités).
   Accroches : affiché par outils-permanents.js (entrée « conversion » de OUTILS).
   Principe :
   On place un nombre dans son unité, puis on déplace la virgule vers
   l'unité demandée : les zéros ajoutés apparaissent en orange. */
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { FAMILLES_D_UNITES } from "./conversion-familles.js";

/** @typedef {import("./conversion-familles.js").FamilleDUnites} FamilleDUnites */

/** Une unité proposée dans les listes : son nom, sa colonne et, pour « les trois », sa grandeur (le rang de sa ligne).
 *  @typedef {{nom: string, colonne: number, grandeur?: number}} UniteProposee */
/** Une ligne du tableau : un chiffre (ou "") par colonne, la colonne de la virgule, les colonnes des zéros ajoutés par
 *  la conversion, la colonne de l'unité et le nombre placé (avec le rang de son unité de départ).
 *  @typedef {object} LigneDeTableau
 *  @property {string[]} chiffres
 *  @property {?number} virgule
 *  @property {number[]} zerosAjoutes
 *  @property {?number} unite
 *  @property {{nombre: string, rangDepart: number}} [source] */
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
  /** Résultat de la dernière conversion, sous le tableau ("" : aucun).
   *  @type {MorceauHtml | ""} */
  resultatHtml: "",
  /** Les rangs des unités choisies dans les deux listes (sinon null : celles proposées d'abord).
   *  @type {?number} */
  rangDepartChoisi: null,
  /** @type {?number} */
  rangArriveeChoisi: null,
  /** La rangée du dernier nombre placé (sinon null).
   *  @type {?number} */
  derniereRangee: null,
  /** espace insécable entre les classes de la partie entière : « 1 500 », « 2 000 »
   *  @param {string} entiere */
  groupes(entiere) {
    return String(entiere).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  },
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
          this.rangDepartChoisi = this.rangArriveeChoisi = null;
          this.construire();
        },
      },
      corbeille: {
        nom: "Vider le tableau",
        id: "cvVid",
        /** La corbeille : vide le tableau et le résultat. */
        clic: () => {
          this.vider();
          this.rendreTab();
          elementExige("#conversionResultat", /** @type {ElementDePage} */ (this.corps)).replaceChildren();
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
      { sur: "#conversionNombre", texte: "Le nombre à convertir, par exemple 3,25." },
      {
        sur: "#conversionPlacer",
        texte: "Écrire le nombre dans le tableau : le chiffre des unités dans la colonne de l'unité.",
      },
      { sur: "#conversionConvertir", texte: "Déplacer la virgule et compléter avec des zéros." },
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
      zerosAjoutes: [],
      unite: null,
    }));
    this.resultatHtml = "";
  },
  /** Dessine toute la fenêtre : tableau, résultat, saisie du nombre et choix des unités. */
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
    // les listes déroulantes d'unités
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
    // le tableau et le résultat sont dans la fenêtre
    corps.innerHTML = html`<div class="conversionEnsemble"><div class="conversionCadreTableau" id="conversionZoneTableau"></div><div class="conversionZoneResultat"
      id="conversionResultat">${this.resultatHtml}</div></div>`;
    // la saisie, dans la capsule : le nombre, l'unité de départ, l'unité d'arrivée (deux rangs plus loin par défaut) et les boutons
    Panneaux.capsule(
      fenetre,
      html`<input type="text" id="conversionNombre" placeholder="3,25" inputmode="decimal" autocomplete="off" aria-label="Nombre à convertir"><select id="conversionUniteDepart" aria-label="Unité \
de départ">${option(this.rangDepartChoisi ?? rangUnite)}</select>
        <button type="button" class="btn" id="conversionPlacer" title="Écrire le nombre dans le tableau : le chiffre des unités dans la colonne de l'unité">Placer</button>
        <span class="conversionFleche">→</span><select id="conversionUniteArrivee" aria-label="Unité d'arrivée">${option(this.rangArriveeChoisi ?? Math.min(liste.length - 1, rangUnite + 2))}</select>
        <button type="button" class="btn actionPrincipale" id="conversionConvertir" title="Déplacer la virgule et compléter avec des zéros">Convertir</button>`
    );
    this.modes?.choisir(preferences.fam);
    const listeDepart = /** @type {HTMLSelectElement} */ ($("#conversionUniteDepart", fenetre)),
      listeArrivee = /** @type {HTMLSelectElement} */ ($("#conversionUniteArrivee", fenetre));
    listeDepart.onchange = () => (this.rangDepartChoisi = +listeDepart.value);
    listeArrivee.onchange = () => (this.rangArriveeChoisi = +listeArrivee.value);
    elementExige("#conversionPlacer", fenetre).onclick = () => this.placer();
    // la touche Entrée dans la saisie place le nombre dans le tableau
    elementExige("#conversionNombre", fenetre).onkeydown = evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        this.placer();
      }
    };
    elementExige("#conversionConvertir", fenetre).onclick = () => this.convertir();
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
      ajoute = ligne.zerosAjoutes.includes(colonne) ? " aj" : "",
      nonSignificatif = chiffre && !this.significatif(ligne, colonne) ? " ns" : "",
      virgule = ligne.virgule === colonne ? this.virguleApresHtml(ligne, colonne) : "";
    return html`<td class="${classeUnite}"><input aria-label="Chiffre, rangée ${rangee + 1}, colonne ${colonne + 1}" class="conversionCase${ajoute}${nonSignificatif}"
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
      colonne = Number(caseDeSaisie.dataset.colonneChiffre),
      ligne = /** @type {LigneDeTableau[]} */ (this.lignes)[rangee];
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
        ligne.virgule = ligne.virgule === colonne ? null : colonne;
        this.rendreTab();
        aller(1);
      } else if (/^\d$/.test(evenement.key)) {
        evenement.preventDefault();
        ligne.chiffres[colonne] = evenement.key;
        ligne.zerosAjoutes = ligne.zerosAjoutes.filter(autre => autre !== colonne);
        this.rendreTab();
        aller(1);
      } else if (evenement.key === "Backspace" || evenement.key === "Delete") {
        evenement.preventDefault();
        ligne.chiffres[colonne] = "";
        this.rendreTab();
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
    caseDeSaisie.ondblclick = () => {
      ligne.virgule = ligne.virgule === colonne ? null : colonne;
      this.rendreTab();
    };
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
    const corps = /** @type {ElementDePage} */ (this.corps),
      fenetre = /** @type {HTMLElement} */ (this.fenetre),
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
        zerosAjoutes: [],
        unite: colonne,
        source: { nombre: entiere + (decimales ? "," + decimales : ""), rangDepart: rangDepart },
      };
    [...entiere].forEach((chiffre, indice) => (ligne.chiffres[debut + indice] = chiffre));
    [...decimales].forEach((chiffre, indice) => (ligne.chiffres[colonne + 1 + indice] = chiffre));
    /** @type {LigneDeTableau[]} */ (this.lignes)[rangee] = ligne;
    this.resultatHtml = "";
    this.derniereRangee = rangee;
    this.rendreTab();
    elementExige("#conversionResultat", corps).replaceChildren();
  },
  /** Convertit : déplace la virgule vers l'unité d'arrivée et complète avec des zéros. */
  convertir() {
    const corps = /** @type {ElementDePage} */ (this.corps);
    // on convertit la dernière ligne placée ; sans nombre placé, on place d'abord la saisie
    let rangee = this.derniereRangee ?? -1;
    if (rangee < 0 || !(/** @type {LigneDeTableau[]} */ (this.lignes)[rangee]?.source)) {
      this.placer();
      rangee = /** @type {number} */ (this.derniereRangee);
      if (rangee == null || !(/** @type {LigneDeTableau[]} */ (this.lignes)[rangee]?.source)) return;
    }
    const ligne = /** @type {LigneDeTableau[]} */ (this.lignes)[rangee],
      source = /** @type {NonNullable<LigneDeTableau["source"]>} */ (ligne.source),
      rangArrivee = +(
        /** @type {HTMLSelectElement} */ ($("#conversionUniteArrivee", /** @type {HTMLElement} */ (this.fenetre))).value
      ),
      colonneArrivee = /** @type {number} */ (this.colonneDuRang(rangArrivee)),
      cases = ligne.chiffres,
      liste = this.unites(),
      depart = liste[source.rangDepart],
      arrivee = liste[rangArrivee];
    // dans « Les trois », on ne convertit pas une longueur en masse ni en contenance
    if (FAMILLES_D_UNITES[this.prefs().fam].lignes && depart.grandeur !== arrivee.grandeur) {
      const familles = ["longueurs", "masses", "contenances"];
      const grandeurDepart = familles[/** @type {number} */ (depart.grandeur)];
      const grandeurArrivee = familles[/** @type {number} */ (arrivee.grandeur)];
      this.resultatHtml = html`<span class="conversionErreur">On ne convertit pas des ${grandeurDepart} en ${grandeurArrivee} : choisissez une unité de \
la même ligne.</span>`;
      elementExige("#conversionResultat", corps).innerHTML = html`${this.resultatHtml}`;
      return;
    }
    // les cases vides entre le nombre et l'unité d'arrivée reçoivent des zéros, notés à part pour s'afficher en orange
    const pleins = cases.map((chiffre, indice) => (chiffre ? indice : -1)).filter(indiceCase => indiceCase >= 0),
      debut = Math.min(pleins[0], colonneArrivee),
      fin = Math.max(/** @type {number} */ (pleins.at(-1)), colonneArrivee);
    ligne.zerosAjoutes = [];
    for (let k = debut; k <= fin; k++)
      if (!cases[k]) {
        cases[k] = "0";
        ligne.zerosAjoutes.push(k);
      }
    // la virgule se déplace dans la colonne de l'unité d'arrivée
    ligne.virgule = colonneArrivee;
    ligne.unite = colonneArrivee;
    // le résultat s'écrit sans zéros inutiles à gauche de la partie entière ni à droite des décimales
    const entiereArrivee =
        cases
          .slice(0, colonneArrivee + 1)
          .join("")
          .replace(/^0+(?=\d)/, "") || "0",
      decimalesArrivee = cases
        .slice(colonneArrivee + 1)
        .join("")
        .replace(/0+$/, "");
    const [entiere, decimale] = source.nombre.split(",");
    // la phrase du résultat : nombre de départ = nombre d'arrivée, par classes de trois chiffres
    this.resultatHtml = html`<b>${this.groupes(entiere) + (decimale ? "," + decimale : "")} ${depart.nom}</b> = <b
      class="conversionValeurTrouvee">${this.groupes(entiereArrivee)}${decimalesArrivee ? "," + decimalesArrivee : ""} ${arrivee.nom}</b>`;
    this.rendreTab();
    elementExige("#conversionResultat", corps).innerHTML = html`${this.resultatHtml}`;
  },
};

export { Conversion };
