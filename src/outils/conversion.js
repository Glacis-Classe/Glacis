/* Tableau de conversion : longueurs, masses, contenances (CM).
   Couche : fonctions (outils/).
   Données : lit et écrit la section « conversion » des préférences (famille d'unités).
   Accroches : affiché par outils-permanents.js (entrée « conversion » de OUTILS).
   Principe :
   On place un nombre dans son unité, puis on déplace la virgule vers
   l'unité demandée : les zéros ajoutés apparaissent en orange. */
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { Prefs } from "../coeur/preferences.js";
import { Panneaux } from "../coeur/panneaux.js";

const CONV_FAMILLES = {
  long: {
    nom: "Longueurs",
    colonnes: [
      ["km", 3],
      ["hm", 2],
      ["dam", 1],
      ["m", 0],
      ["dm", -1],
      ["cm", -2],
      ["mm", -3],
    ],
  },
  masse: {
    nom: "Masses",
    colonnes: [
      ["t", 6],
      ["q", 5],
      ["", 4],
      ["kg", 3],
      ["hg", 2],
      ["dag", 1],
      ["g", 0],
      ["dg", -1],
      ["cg", -2],
      ["mg", -3],
    ],
  },
  cont: {
    nom: "Contenances",
    colonnes: [
      ["kL", 3],
      ["hL", 2],
      ["daL", 1],
      ["L", 0],
      ["dL", -1],
      ["cL", -2],
      ["mL", -3],
    ],
  },
  tout: {
    nom: "Les trois",
    colonnes: [
      ["kilo", 3],
      ["hecto", 2],
      ["déca", 1],
      ["unité", 0],
      ["déci", -1],
      ["centi", -2],
      ["milli", -3],
    ],
    lignes: [
      ["km", "hm", "dam", "m", "dm", "cm", "mm"],
      ["kg", "hg", "dag", "g", "dg", "cg", "mg"],
      ["kL", "hL", "daL", "L", "dL", "cL", "mL"],
    ],
  },
};
/* la classe d'une colonne : l'unité, un multiple ou une partie de l'unité */
const classeDePuissance = puissance => {
  if (puissance === 0) return "u";
  return puissance > 0 ? "mul" : "sous";
};
/** Le tableau de conversion (longueurs, masses, contenances). `Conversion.ouvrir()` ouvre sa fenêtre. */
const Conversion = {
  /** Fenêtre de l'outil quand elle est ouverte (sinon null). */
  fenetre: null,
  /** Sélecteur des quatre familles (longueurs, masses, contenances, les trois), dans l'en-tête. */
  modes: null,
  /** Les trois lignes du tableau : { cells (un chiffre par colonne), virg (colonne de la virgule), ajout (zéros
   *  ajoutés par la conversion), unite, src (nombre placé) }. */
  lignes: null,
  /** Famille affichée (pour vider le tableau quand on en change). */
  fam: null,
  /** Texte du résultat de la dernière conversion, sous le tableau. */
  resultatHtml: "",
  /* espace insécable entre les classes de la partie entière : « 1 500 », « 2 000 » */
  groupes(ent) {
    return String(ent).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  },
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
  /* l'en-tête dans le gabarit : les quatre familles en icônes, la corbeille (vider le tableau), « ? » ; la saisie est dans la capsule */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    const gabarit = Panneaux.gabarit(panneau, {
      modes: {
        liste: [
          { id: "long", icone: "regle", nom: CONV_FAMILLES.long.nom },
          { id: "masse", icone: "balance", nom: CONV_FAMILLES.masse.nom },
          { id: "cont", icone: "contenance", nom: CONV_FAMILLES.cont.nom },
          { id: "tout", icone: "grille", nom: CONV_FAMILLES.tout.nom },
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
          $("#conversionResultat", this.corps).innerHTML = "";
        },
      },
      aide: () => this.bulles(),
    });
    panneau.querySelectorAll(".pModes [data-mode]").forEach(element => (element.dataset.fam = element.dataset.mode));
    $(".pModes", panneau).dataset.tour = "conversion.familles";
    this.modes = gabarit.modes;
    panneau.addEventListener("fermeture", () => (this.fenetre = this.modes = null));
  },
  /** Les bulles d'aide : ce que fait chaque zone et chaque commande. */
  bulles() {
    return [
      {
        sur: ".pModes",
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
    return CONV_FAMILLES[this.prefs().fam] || CONV_FAMILLES.long;
  },
  /** Les unités de la famille choisie, dans l'ordre des colonnes (avec leur colonne, et leur ligne pour « les trois
   *  »). */
  unites() {
    const famille = this.famille();
    return famille.lignes
      ? famille.lignes.flatMap((ligne, rang) =>
          ligne.map((unite, colonne) => ({ n: unite, colonne: colonne, grandeur: rang }))
        )
      : famille.colonnes.map(([nomUnite], colonne) => ({ n: nomUnite, colonne: colonne })).filter(unite => unite.n);
  },
  /** Vide le tableau : trois lignes de cases vides. */
  vider() {
    const n = this.famille().colonnes.length;
    this.lignes = [0, 1, 2].map(() => ({ cells: Array(n).fill(""), virg: null, ajout: [], unite: null }));
    this.resultatHtml = "";
  },
  /** Dessine toute la fenêtre : tableau, résultat, saisie du nombre et choix des unités. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    // changer de famille d'unités vide le tableau
    if (!this.lignes || this.fam !== preferences.fam) {
      this.fam = preferences.fam;
      this.vider();
    }
    // les listes déroulantes d'unités
    const liste = this.unites(),
      option = selection =>
        liste
          .map((unite, i) => `<option value="${i}"${selection === i ? " selected" : ""}>${unite.n}</option>`)
          .join("");
    // unité de départ par défaut : le mètre, le gramme ou le litre
    const rangUnite = Math.max(
      0,
      liste.findIndex(unite => ["m", "g", "L"].includes(unite.n))
    );
    // le tableau et le résultat sont dans la fenêtre
    corps.innerHTML = `<div class="conversionEnsemble"><div class="cvTab" id="conversionZoneTableau"></div><div class="cvRes" id="conversionResultat">${this.resultatHtml}</div></div>`;
    // la saisie, dans la capsule : le nombre, l'unité de départ, l'unité d'arrivée (deux rangs plus loin par défaut) et les boutons
    Panneaux.capsule(
      this.fenetre,
      `<input type="text" id="conversionNombre" placeholder="3,25" inputmode="decimal" autocomplete="off" aria-label="Nombre à convertir">` +
        `<select id="conversionUniteDepart" aria-label="Unité de départ">${option(this.rangDepartChoisi ?? rangUnite)}</select>
        <button type="button" class="btn" id="conversionPlacer" title="Écrire le nombre dans le tableau : le chiffre des unités dans la colonne de l'unité">Placer</button>
        <span class="conversionFleche">→</span><select id="conversionUniteArrivee" aria-label="Unité d'arrivée">${option(this.rangArriveeChoisi ?? Math.min(liste.length - 1, rangUnite + 2))}</select>
        <button type="button" class="btn actionPrincipale" id="conversionConvertir" title="Déplacer la virgule et compléter avec des zéros">Convertir</button>`
    );
    this.modes?.choisir(preferences.fam);
    const fenetre = this.fenetre;
    $("#conversionUniteDepart", fenetre).onchange = evenement => (this.rangDepartChoisi = +evenement.target.value);
    $("#conversionUniteArrivee", fenetre).onchange = evenement => (this.rangArriveeChoisi = +evenement.target.value);
    $("#conversionPlacer", fenetre).onclick = () => this.placer();
    // la touche Entrée dans la saisie place le nombre dans le tableau
    $("#conversionNombre", fenetre).onkeydown = evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        this.placer();
      }
    };
    $("#conversionConvertir", fenetre).onclick = () => this.convertir();
    this.rendreTab();
  },
  /* une case du tableau : le chiffre à écrire, grisé s'il ne compte pas, et la virgule après lui */
  caseDeChiffre(famille, ligne, rangee, chiffre, colonne) {
    const classeUnite = famille.colonnes[colonne][1] === 0 ? "u" : "",
      ajoute = ligne.ajout.includes(colonne) ? " aj" : "",
      nonSignificatif = chiffre && !this.significatif(ligne, colonne) ? " ns" : "",
      virgule = ligne.virg === colonne ? this.virguleApres(ligne, colonne) : "";
    return (
      `<td class="${classeUnite}"><input aria-label="Chiffre, rangée ${rangee + 1}, colonne ${colonne + 1}" ` +
      `class="conversionCase${ajoute}${nonSignificatif}" data-rangee-chiffre="${rangee}" ` +
      `data-colonne-chiffre="${colonne}" maxlength="1" inputmode="numeric" value="${chiffre}">${virgule}</td>`
    );
  },
  /* la virgule ; pâle quand elle tombe après l'unité sans chiffre derrière (on peut ne pas l'écrire) */
  virguleApres(ligne, colonne) {
    const inutile = ligne.virg === ligne.unite && !ligne.cells.slice(colonne + 1).some(Boolean);
    return `<i class="virguleDeTableau${inutile ? " imp" : ""}">,</i>`;
  },
  /** Dessine le tableau : en-têtes des colonnes et trois lignes de cases à remplir au clavier. */
  rendreTab() {
    const conteneur = $("#conversionZoneTableau", this.corps);
    if (!conteneur) return;
    const famille = this.famille(),
      n = famille.colonnes.length;
    const classeColonne = colonne => classeDePuissance(famille.colonnes[colonne][1]);
    // une rangée de titres : un nom par colonne, dans la couleur de sa colonne
    const titreDeColonne = (nom, colonne) => `<th class="${classeColonne(colonne)}">${esc(nom)}</th>`;
    const rangeeDeTitres = noms => `<tr>${noms.map(titreDeColonne).join("")}</tr>`;
    const titreSimple = ([nom, puissance]) =>
      `<th class="${classeDePuissance(puissance)}${nom ? "" : " vide"}">${esc(nom || "")}</th>`;
    const tete = famille.lignes
      ? `<tr class="cvPre">${famille.colonnes.map(([nom], colonne) => titreDeColonne(nom, colonne)).join("")}</tr>
        ${famille.lignes.map(rangeeDeTitres).join("")}`
      : `<tr>${famille.colonnes.map(titreSimple).join("")}</tr>`;
    conteneur.innerHTML = `<table class="conversionTableau" style="--n:${n}"><thead>${tete}</thead><tbody>${this.lignes
      .map(
        (ligne, rangee) =>
          `<tr>${ligne.cells
            .map((chiffre, colonne) => this.caseDeChiffre(famille, ligne, rangee, chiffre, colonne))
            .join("")}</tr>`
      )
      .join("")}</tbody></table>`;
    conteneur.querySelectorAll(".conversionCase").forEach(i => {
      const rangee = +i.dataset.rangeeChiffre,
        colonne = +i.dataset.colonneChiffre,
        ligne = this.lignes[rangee];
      /** Passe à la case voisine (« decalage » : 1 à droite, −1 à gauche, 0 pour rester). */
      const aller = decalage => {
        const x = conteneur.querySelector(
          `.conversionCase[data-rangee-chiffre="${rangee}"][data-colonne-chiffre="${colonne + decalage}"]`
        );
        x?.focus();
        x?.select();
      };
      i.onfocus = () => i.select();
      i.onkeydown = evenement => {
        if (evenement.key === "," || evenement.key === "." || evenement.key === "Decimal") {
          evenement.preventDefault();
          ligne.virg = ligne.virg === colonne ? null : colonne;
          this.rendreTab();
          aller(1);
        } else if (/^\d$/.test(evenement.key)) {
          evenement.preventDefault();
          ligne.cells[colonne] = evenement.key;
          ligne.ajout = ligne.ajout.filter(autre => autre !== colonne);
          this.rendreTab();
          aller(1);
        } else if (evenement.key === "Backspace" || evenement.key === "Delete") {
          evenement.preventDefault();
          ligne.cells[colonne] = "";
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
      i.ondblclick = () => {
        ligne.virg = ligne.virg === colonne ? null : colonne;
        this.rendreTab();
      };
    });
  },
  /* un chiffre non significatif : zéro à gauche du nombre (ou à droite après la virgule) */
  significatif(ligne, colonne) {
    const virgule = ligne.virg ?? ligne.cells.map(Boolean).lastIndexOf(true),
      cases = ligne.cells;
    if (cases[colonne] !== "0") return true;
    if (colonne <= virgule) {
      for (let k = 0; k < colonne; k++) if (cases[k] && cases[k] !== "0") return true;
      return colonne === virgule;
    }
    for (let k = colonne + 1; k < cases.length; k++) if (cases[k] && cases[k] !== "0") return true;
    return false;
  },
  colonneDuRang(i) {
    const x = this.unites()[i];
    return x ? x.colonne : null;
  },
  ligneLibre() {
    const k = this.lignes.findIndex(ligne => !ligne.cells.some(Boolean));
    return k < 0 ? 0 : k;
  },
  /** Place le nombre saisi dans le tableau : le chiffre des unités dans la colonne de l'unité de départ. */
  placer() {
    const corps = this.corps,
      saisie = $("#conversionNombre", this.fenetre).value.trim().replace(/\s/g, "").replace(".", ",");
    if (!/^\d+(,\d+)?$/.test(saisie)) return toast("Écrivez un nombre, par exemple 3,25 ou 1500.", "warn");
    const [ent0, dec = ""] = saisie.split(","),
      ent = ent0.replace(/^0+(?=\d)/, ""),
      rangDepart = +$("#conversionUniteDepart", this.fenetre).value,
      colonne = this.colonneDuRang(rangDepart),
      n = this.famille().colonnes.length;
    const deb = colonne - (ent.length - 1),
      fin = colonne + dec.length;
    if (deb < 0 || fin >= n) return toast("Ce nombre ne tient pas dans le tableau avec cette unité.", "warn");
    const rangee = this.ligneLibre(),
      ligne = {
        cells: Array(n).fill(""),
        virg: colonne,
        ajout: [],
        unite: colonne,
        src: { nombre: ent + (dec ? "," + dec : ""), rangDepart: rangDepart },
      };
    [...ent].forEach((chiffre, indice) => (ligne.cells[deb + indice] = chiffre));
    [...dec].forEach((chiffre, indice) => (ligne.cells[colonne + 1 + indice] = chiffre));
    this.lignes[rangee] = ligne;
    this.resultatHtml = "";
    this.derniereRangee = rangee;
    this.rendreTab();
    $("#conversionResultat", corps).innerHTML = "";
  },
  /** Convertit : déplace la virgule vers l'unité d'arrivée et complète avec des zéros. */
  convertir() {
    const corps = this.corps;
    // on convertit la dernière ligne placée ; sans nombre placé, on place d'abord la saisie
    let rangee = this.derniereRangee ?? -1;
    if (rangee < 0 || !this.lignes[rangee]?.src) {
      this.placer();
      rangee = this.derniereRangee;
      if (rangee == null || !this.lignes[rangee]?.src) return;
    }
    const ligne = this.lignes[rangee],
      rangArrivee = +$("#conversionUniteArrivee", this.fenetre).value,
      colonneArrivee = this.colonneDuRang(rangArrivee),
      cases = ligne.cells,
      liste = this.unites();
    // dans « Les trois », on ne convertit pas une longueur en masse ni en contenance
    if (
      CONV_FAMILLES[this.prefs().fam].lignes &&
      liste[ligne.src.rangDepart].grandeur !== liste[rangArrivee].grandeur
    ) {
      const familles = ["longueurs", "masses", "contenances"];
      this.resultatHtml =
        `<span class="cvErr">On ne convertit pas ` +
        `des ${familles[liste[ligne.src.rangDepart].grandeur]} en ${familles[liste[rangArrivee].grandeur]} : ` +
        `choisissez une unité de la même ligne.</span>`;
      $("#conversionResultat", corps).innerHTML = this.resultatHtml;
      return;
    }
    // les cases vides entre le nombre et l'unité d'arrivée reçoivent des zéros, notés dans « ajout » pour s'afficher en orange
    const pleins = cases.map((chiffre, indice) => (chiffre ? indice : -1)).filter(indiceCase => indiceCase >= 0),
      debut = Math.min(pleins[0], colonneArrivee),
      fin = Math.max(pleins.at(-1), colonneArrivee);
    ligne.ajout = [];
    for (let k = debut; k <= fin; k++)
      if (!cases[k]) {
        cases[k] = "0";
        ligne.ajout.push(k);
      }
    // la virgule se déplace dans la colonne de l'unité d'arrivée
    ligne.virg = colonneArrivee;
    ligne.unite = colonneArrivee;
    // le résultat s'écrit sans zéros inutiles à gauche de la partie entière ni à droite des décimales
    const ent =
        cases
          .slice(0, colonneArrivee + 1)
          .join("")
          .replace(/^0+(?=\d)/, "") || "0",
      dec = cases
        .slice(colonneArrivee + 1)
        .join("")
        .replace(/0+$/, "");
    const [entiere, decimale] = ligne.src.nombre.split(",");
    // la phrase du résultat : nombre de départ = nombre d'arrivée, par classes de trois chiffres
    this.resultatHtml =
      `<b>${esc(this.groupes(entiere) + (decimale ? "," + decimale : ""))} ${esc(liste[ligne.src.rangDepart].n)}</b> ` +
      `= ` +
      `<b class="conversionValeurTrouvee">${this.groupes(ent)}${dec ? "," + dec : ""} ${esc(liste[rangArrivee].n)}</b>`;
    this.rendreTab();
    $("#conversionResultat", corps).innerHTML = this.resultatHtml;
  },
};

export { Conversion };
