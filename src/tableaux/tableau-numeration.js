/* Tableau Numération : un seul nombre, montré à la fois par le tableau de numération (1re ligne), la bande numérique
   (case du nombre) et la représentation à manipuler (unités, dizaines…) ; niveaux CP (jusqu'à 100), CE1 (1 000),
   CE2 (10 000) ; clavier (chiffres, flèches, Suppr) ; options (niveau ou profil du cours double, affichage, réglages,
   formes et couleurs, nombre rang par rang).
   Couche : fonctions (tableaux/) ; lit le cours double (eleves/).
   Données : lit et écrit prefs.tableau.maths (par Tableau.regler) et les réglages de numération (ecrireNumeration).
   Accroches : aucune ; un appui n'importe où hors des cases du tableau de numération sort de la saisie.
   Pourquoi ainsi : sorti de tableaux.js, sans rien changer, pour que tableaux.js n'emploie plus
     les modules du dossier qui l'emploient (boîtes de dix, manipulation) : il en était le carrefour. Membres ajoutés à
     Tableau par declarerPartie. */
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { coursDouble } from "../eleves/eleves-et-appel.js";
import { AspectBoites, blocsNombre, styleBoites } from "./dizaines.js";
import { Manip, tailleCaseNiveau } from "./manipulation.js";
import { ReglagesNum } from "./reglages-numeration.js";
import {
  COULEURS_NUM,
  ecrireNumeration,
  NUM_DEFAUT,
  ORDRE_R,
  RANGS,
  rangsActifs,
  reglagesNumeration,
  Tableau,
} from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./tableaux.js").ChiffresParRang} ChiffresParRang */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").ReglagesNumeration} ReglagesNumeration */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{nombre: () => number,
 *    maxNombre: () => number,
 *    chiffres: (n?: number) => ChiffresParRang,
 *    poserNombre: (n: number) => void,
 *    poserChiffre: (rang: string, k: number) => void,
 *    pasRang: (rang: string, sens: number) => void,
 *    majNombre: () => void,
 *    majZoneNumeration: (zone: ElementDePage, parRang: ChiffresParRang) => void,
 *    majLigneDuNombre: (parRang: ChiffresParRang, n: number) => void,
 *    elBande: (etat: ReglagesDuTableau) => HTMLElement,
 *    colonnesTableau: () => string[],
 *    lireTableau: () => void,
 *    cadrerBande: (n: number) => void,
 *    decalerBande: (sens: number) => void,
 *    choisirNiveau: (rang: string) => void,
 *    bandeNiveau: (rang?: string) => void,
 *    fondMaths: (reglages: ReglagesDuTableau, fond: HTMLElement) => void,
 *    optionsMaths: (conteneur: HTMLElement, reglages: ReglagesDuTableau) => void,
 *    toucheNumeration: (evenement: KeyboardEvent) => boolean,
 *    chiffreAuClavier: (chiffre: number, prefsNum: ReglagesNumeration, maintenant: number) => void,
 *    _nbVu?: number | null, _dzPrec?: number, _dzT?: number}} MembresDeLaNumeration */

/* bande adaptée au niveau : CP de 1 en 1, CE1 de 10 en 10, CE2 de 100 en 100 (21 cases) */
/** @type {Object<string, number[]>} */
const BANDE_NIV = { d: [0, 20, 1], c: [0, 200, 10], m: [0, 2000, 100] };

/* les flèches du clavier : le réglage qui dit quel rang elles changent, et le sens */
/** @type {Map<string, ["flechesHautBas" | "flechesGaucheDroite", number]>} */
const FLECHES_NUMERATION = new Map([
  ["ArrowUp", ["flechesHautBas", 1]],
  ["ArrowDown", ["flechesHautBas", -1]],
  ["ArrowRight", ["flechesGaucheDroite", 1]],
  ["ArrowLeft", ["flechesGaucheDroite", -1]],
]);

/* le chiffre d'une case de la 1re ligne du tableau : rien devant le nombre, « 0 » aux unités pour zéro */
function chiffreDeLaCase(
  /** @type {number} */ n,
  /** @type {string} */ colonne,
  /** @type {number} */ indice,
  /** @type {number} */ haut,
  /** @type {ChiffresParRang} */ parRang
) {
  if (n === 0) return colonne === "u" ? "0" : "";
  return indice < haut ? "" : String(parRang[colonne]);
}

/** Sort de la case du tableau de numération où l'on écrit, s'il y en a une : le clavier et la souris reviennent à la
 *  représentation, et la première ligne suit de nouveau le nombre. */
function quitterLaSaisie() {
  const champ = document.activeElement;
  if (champ instanceof HTMLInputElement && champ.closest(".tableNumeration")) champ.blur();
}
/* un appui hors des cases sort de la saisie : la représentation annule l'effet normal de l'appui (pour faire glisser ses
   éléments), le navigateur laisserait donc le curseur dans la case */
document.addEventListener(
  "pointerdown",
  evenement => {
    if (!(/** @type {Element} */ (evenement.target).closest(".tableNumeration input"))) quitterLaSaisie();
  },
  true
);

/** La Numération (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDeLaNumeration & ThisType<TableauEntier>} */ ({
    /* nombre représenté par les blocs : milliers, centaines, dizaines, unités (le rang le plus haut peut aller jusqu'à 10) */
    nombre() {
      const maths = this.prefs().maths;
      return (maths.mill || 0) * 1000 + (maths.cent || 0) * 100 + (maths.diz || 0) * 10 + (maths.unites || 0);
    },
    maxNombre() {
      const valeur = RANGS[reglagesNumeration().rang].valeur;
      return valeur * 11 - 1;
    },
    /** Les chiffres du nombre rang par rang (unités, dizaines, centaines, milliers). */
    chiffres(n = Tableau.nombre()) {
      const rangs = rangsActifs(),
        top = rangs.at(-1),
        parRang = /** @type {ChiffresParRang} */ ({ u: 0, d: 0, c: 0, m: 0 });
      n = Math.max(0, Math.min(this.maxNombre(), n));
      for (const k of rangs)
        parRang[k] = k === top ? Math.floor(n / RANGS[k].valeur) : Math.floor(n / RANGS[k].valeur) % 10;
      return parRang;
    },
    /** Pose un nombre : range ses chiffres par rang dans le tableau et redessine. */
    poserNombre(/** @type {number} */ n) {
      const parRang = this.chiffres(n);
      this.regler((/** @type {ReglagesDuTableau} */ x) => {
        x.maths.unites = parRang.u;
        x.maths.diz = parRang.d;
        x.maths.cent = parRang.c;
        x.maths.mill = parRang.m;
      });
      this.majNombre();
    },
    /* fixe un chiffre (touches numériques) */
    poserChiffre(/** @type {string} */ rang, /** @type {number} */ k) {
      const top = reglagesNumeration().rang,
        parRang = this.chiffres();
      parRang[rang] = Math.max(0, Math.min(rang === top ? 10 : 9, k));
      this.poserNombre(ORDRE_R.reduce((total, rang) => total + parRang[rang] * RANGS[rang].valeur, 0));
    },
    /* une unité du rang de plus ou de moins, avec échanges (10 unités = 1 dizaine, 1 centaine = 10 dizaines…) */
    pasRang(/** @type {string} */ rang, /** @type {number} */ sens) {
      if (Manip.actif()) return Manip.pas(/** @type {Rang} */ (rang), sens); // manipulation des cubes (tableaux/manipulation.js)
      const n = this.nombre() + sens * RANGS[rang].valeur;
      if (n < 0 || n > this.maxNombre()) return;
      this.poserNombre(n);
    },
    /** Met à jour l'affichage (chiffres, tableau, bande) après un changement de nombre. */
    majNombre() {
      const parRang = this.chiffres(),
        n = this.nombre(),
        etat = this.prefs(),
        zone = $("#surfaceDuTableau .tableauNumerationZone");
      for (const rang of ORDRE_R) {
        const e = $("#toR-" + rang);
        if (e) e.textContent = /** @type {string} */ (/** @type {unknown} */ (parRang[rang]));
      }
      if (etat.type !== "maths") return;
      if (zone) this.majZoneNumeration(zone, parRang);
      this.majLigneDuNombre(parRang, n);
      /* bande : la case du nombre, ou les deux cases qui l'encadrent ; la bande suit le nombre */
      const bande = $("#surfaceDuTableau .bande");
      if (bande) {
        const { debut, fin } = etat.maths,
          pas = etat.maths.pas || 1;
        /* la bande suit le nombre quand il change (pas quand on la décale soi-même) */
        const suivre = n !== this._nbVu;
        this._nbVu = n;
        if (suivre && (n < debut || n > fin)) {
          this.cadrerBande(n);
          bande.replaceWith(this.elBande(this.prefs()));
          return this.majNombre();
        }
        const bas = Math.floor(n / pas) * pas,
          juste = n % pas === 0;
        bande.querySelectorAll(".bandeNumeriqueCase").forEach(element => {
          const nombre = +(/** @type {string} */ (element.dataset.nombreCase));
          element.classList.toggle("bandeNombreTrouve", juste && nombre === n);
          element.classList.toggle("bandeNombreEncadrant", !juste && (nombre === bas || nombre === bas + pas));
        });
      }
    },
    /* les éléments du nombre : la manipulation des cubes quand elle est ouverte, sinon les blocs dessinés */
    majZoneNumeration(/** @type {ElementDePage} */ zone, /** @type {ChiffresParRang} */ parRang) {
      if (typeof Manip !== "undefined" && Manip.actif()) Manip.rendre(zone);
      else {
        zone.classList.remove("avecManipulation");
        blocsNombre(zone, parRang, styleBoites(), {
          max: typeof tailleCaseNiveau === "function" ? tailleCaseNiveau(zone) : 110,
        });
      }
    },
    /* tableau : 1re ligne = le nombre (sans zéros devant), sauf pendant qu'on y tape */
    majLigneDuNombre(/** @type {ChiffresParRang} */ parRang, /** @type {number} */ n) {
      const row = $("#surfaceDuTableau .tableauNumerationNombre");
      if (row && !row.contains(document.activeElement)) {
        const colonnes = this.colonnesTableau(),
          haut = colonnes.findIndex((/** @type {string} */ rang) => parRang[rang] > 0);
        row.querySelectorAll("input").forEach((i, indice) => {
          i.value = chiffreDeLaCase(n, colonnes[indice], indice, haut, parRang);
        });
      }
    },
    /** Construit la bande numérique (boutons de nombres, flèches pour la décaler). */
    elBande(/** @type {ReglagesDuTableau} */ etat) {
      // la bande numérique : nombreCases nombres, du début à la fin, de pas en pas
      const pas = etat.maths.pas || 1,
        premier = etat.maths.debut,
        dernier = etat.maths.fin,
        nombreCases = Math.floor((dernier - premier) / pas) + 1;
      // --nb et --lg règlent la grille de la feuille de style : nombre de cases, et largeur du dernier nombre en caractères (2 au moins)
      const bande = el("div", { class: "bande" });
      bande.style.setProperty("--nb", String(nombreCases));
      bande.style.setProperty("--lg", String(Math.max(2, dernier.toLocaleString("fr-FR").length)));
      // flèche de gauche : décale la bande de dix pas
      bande.append(
        el(
          "button",
          {
            class: "bandeNavigation",
            title: `Décaler la bande vers la gauche (−${(10 * pas).toLocaleString("fr-FR")})`,
            "aria-label": "Décaler la bande vers la gauche",
            onclick: () => this.decalerBande(-1),
          },
          svg("precedent")
        )
      );
      // une case par nombre ; les multiples de 10 pas (« dix ») et de 5 pas (« cinq ») sont marqués ; un clic pose le nombre
      for (let k = 0; k < nombreCases; k++) {
        const n = premier + k * pas,
          bouton = el(
            "button",
            {
              class:
                "bandeNumeriqueCase" +
                (n % (10 * pas) === 0 ? " dix" : "") +
                (n % (5 * pas) === 0 && n % (10 * pas) ? " cinq" : ""),
            },
            html`${n.toLocaleString("fr-FR")}`
          );
        bouton.dataset.nombreCase = /** @type {string} */ (/** @type {unknown} */ (n));
        bouton.onclick = () => this.poserNombre(n);
        bande.append(bouton);
      }
      // flèche de droite : décale la bande de dix pas
      bande.append(
        el(
          "button",
          {
            class: "bandeNavigation",
            title: `Décaler la bande vers la droite (+${(10 * pas).toLocaleString("fr-FR")})`,
            "aria-label": "Décaler la bande vers la droite",
            onclick: () => this.decalerBande(1),
          },
          svg("suivant")
        )
      );
      return bande;
    },
    /** Les rangs affichés comme colonnes du tableau, du plus grand au plus petit. */
    colonnesTableau() {
      const colonnes = [...rangsActifs()].reverse();
      if (colonnes.length < 2) colonnes.unshift("d");
      return colonnes;
    },
    /* le nombre tapé dans la 1re ligne du tableau devient le nombre courant */
    lireTableau() {
      const colonnes = this.colonnesTableau(),
        valeurs = [...document.querySelectorAll("#surfaceDuTableau .tableauNumerationNombre input")].map(i =>
          /** @type {HTMLInputElement} */ (i).value.trim()
        );
      if (valeurs.some(saisie => saisie && !/^\d{1,2}$/.test(saisie))) return;
      const n = colonnes.reduce(
        (/** @type {number} */ total, /** @type {string} */ rang, /** @type {number} */ colonne) =>
          total + (+valeurs[colonne] || 0) * RANGS[rang].valeur,
        0
      );
      if (n > this.maxNombre()) return;
      this.poserNombre(n);
    },
    /* fenêtre de la bande autour du nombre */
    cadrerBande(/** @type {number} */ n) {
      this.regler((/** @type {ReglagesDuTableau} */ x) => {
        const pas = x.maths.pas || 1,
          largeur = Math.max(x.maths.fin - x.maths.debut, 10 * pas);
        let debut = Math.max(0, Math.floor((n - largeur / 2) / (10 * pas)) * 10 * pas);
        if (n > debut + largeur) debut = Math.ceil((n - largeur) / pas) * pas;
        x.maths.debut = debut;
        x.maths.fin = debut + largeur;
      });
    },
    /** Décale la bande de dix pas vers la gauche (sens -1) ou la droite (sens 1). */
    decalerBande(/** @type {number} */ sens) {
      this.regler((/** @type {ReglagesDuTableau} */ x) => {
        const pas = x.maths.pas || 1,
          largeur = x.maths.fin - x.maths.debut,
          lim = 10 * RANGS[reglagesNumeration().rang].valeur;
        let debut = Math.max(0, x.maths.debut + sens * 10 * pas);
        if (debut + largeur > lim) debut = Math.max(0, lim - largeur);
        x.maths.debut = debut;
        x.maths.fin = debut + largeur;
      });
      const bande = $("#surfaceDuTableau .bande");
      if (bande) {
        bande.replaceWith(this.elBande(this.prefs()));
        this.majNombre();
      }
    },
    /* niveau : CP (nombres jusqu'à 100), CE1 (1 000), CE2 (10 000) ; tout s'ajuste : touches, bande, nombre */
    choisirNiveau(/** @type {string} */ rang) {
      this._nbVu = null;
      const niveau = { d: "CP", c: "CE1", m: "CE2" }[rang];
      ecrireNumeration({
        ...(this.profils?.numeration(/** @type {string} */ (niveau)) || NUM_DEFAUT),
        rang,
      });
      this.bandeNiveau(rang);
      this.poserNombre(Math.min(this.nombre(), this.maxNombre()));
      this.rendre();
    },
    /* bande adaptée au niveau : CP de 1 en 1, CE1 de 10 en 10, CE2 de 100 en 100 (21 cases) */
    bandeNiveau(rang = reglagesNumeration().rang) {
      const [debutNiveau, finNiveau, pas] = BANDE_NIV[rang] || BANDE_NIV.d;
      this.regler((/** @type {ReglagesDuTableau} */ x) => {
        x.maths.debut = debutNiveau;
        x.maths.fin = finNiveau;
        x.maths.pas = pas;
      });
    },
    /* Numération : un seul nombre, montré à la fois par le tableau (1re ligne), la bande (case du nombre) et la
     représentation (unités, dizaines… à manipuler), toujours là */
    fondMaths(/** @type {ReglagesDuTableau} */ etat, /** @type {HTMLElement} */ fond) {
      /* un seul nombre, montré à la fois par le tableau (1re ligne), la bande (case du nombre) et la représentation */
      const nombreCols = rangsActifs().length;
      /* la représentation (unités, dizaines… à manipuler) est toujours là */
      {
        const zone = el("div", { class: "tableauNumerationZone" });
        zone.style.right = etat.maths.numeration ? 2.5 + 9.7 * Math.max(2, nombreCols) + "rem" : "1.2rem";
        zone.style.bottom = etat.maths.bande ? "11.6rem" : "5.6rem";
        fond.append(zone);
      }
      if (etat.maths.numeration) {
        const colonnes = this.colonnesTableau(),
          tableauNum = el("div", { class: "tableNumeration" });
        const cellule = (/** @type {string} */ rang) =>
          html`<input class="celluleNombre" aria-label="Case de la colonne ${rang}" maxlength="2" inputmode="numeric" style="color:var(--c${rang})">`;
        tableauNum.innerHTML = html`<div class="enTeteNumeration">${colonnes.map(
          (/** @type {string} */ rang) => html`<div style="background:var(--c${rang})">${RANGS[rang].nom}</div>`
        )}</div>
          <div class="ligneNumeration tableauNumerationNombre" title="Le nombre : tapez-le ici, ou utilisez la bande, les boutons, le clavier">${colonnes.map(
            (/** @type {string} */ rang) =>
              html`<input class="celluleNombre" aria-label="Le nombre, colonne ${rang}" maxlength="2" inputmode="numeric" data-rang-champ="${rang}" style="color:var(--c${rang})">`
          )}</div>
          ${[0, 1].map(() => html`<div class="ligneNumeration">${colonnes.map(cellule)}</div>`)}`;
        tableauNum.querySelectorAll(".tableauNumerationNombre input").forEach(i => {
          i.addEventListener("input", () => this.lireTableau());
          i.addEventListener("focus", () => /** @type {HTMLInputElement} */ (i).select());
          /* la ligne seule est remise au propre : redessiner la représentation ici remplacerait l'élément sur lequel on
             vient d'appuyer, et le geste serait perdu */
          i.addEventListener("blur", () => this.majLigneDuNombre(this.chiffres(), this.nombre()));
        });
        tableauNum.addEventListener("keydown", evenement => {
          if (evenement.key === "Enter") quitterLaSaisie();
        });
        fond.append(tableauNum);
      }
      if (etat.maths.bande) fond.append(this.elBande(etat));
      requestAnimationFrame(() => this.majNombre());
    },
    /* Numération : niveau (ou profil du cours double), affichage, réglages, formes et couleurs, nombre rang par rang */
    optionsMaths(/** @type {HTMLElement} */ conteneur, /** @type {ReglagesDuTableau} */ etat) {
      const prefsNum = reglagesNumeration(),
        parRang = this.chiffres(),
        couleurs = /** @type {Object<string, string>} */ (COULEURS_NUM[etat.couleursNum] || COULEURS_NUM.classique);
      // niveaux proposés : rang le plus haut, nom du niveau, plus grand nombre
      const NIV = [
        ["d", "CP", "jusqu'à 100"],
        ["c", "CE1", "jusqu'à 1 000"],
        ["m", "CE2", "jusqu'à 10 000"],
      ];
      // pastille qui allume ou éteint l'affichage d'une partie du tableau
      const chip = (/** @type {"numeration"|"bande"} */ k, /** @type {string} */ texte, /** @type {string} */ tit) =>
        html`<button class="btn chip${etat.maths[k] ? " on" : ""}" data-aff="${k}" title="${tit}">${texte}</button>`;
      const boutonsDeNiveau = NIV.map(
        ([rang, niveau, titre]) =>
          html`<button class="btn${prefsNum.rang === rang ? " on" : ""}" data-niv="${rang}" title="Nombres ${titre}">${niveau}</button>`
      );
      const pastilles = [
        chip(
          "numeration",
          "Tableau",
          "Le tableau de numération : sa 1re ligne suit le nombre, les deux autres sont libres"
        ),
        chip("bande", "Bande", "La bande numérique : un clic sur une case choisit le nombre"),
      ];
      // la barre : niveau (sauf en cours double), pastilles « Afficher », boutons de réglages, puis le nombre avec ses boutons − et + par rang
      const niveaux = coursDouble()
        ? ""
        : html`<span class="numerationGroupeReglage"><span class="libelleReglage">Niveau</span><span class="boutonsSegmentes">${boutonsDeNiveau}</span></span>`;
      const chiffres = [...rangsActifs()].reverse().map(
        rang =>
          html`<span class="tableauNumerationRang" style="--rc:${couleurs[rang]}"><button class="btn"
            data-rang-numeration="${rang}" data-pas="-1" title="Une ${RANGS[rang].singulier} de moins">${svg("moins")}</button
            ><span class="numerationChiffre"><b class="compteDuRang" id="toR-${rang}">${parRang[rang]}</b
            ><small>${RANGS[rang].nom}</small></span><button class="btn" data-rang-numeration="${rang}" data-pas="1"
            title="Une ${RANGS[rang].singulier} de plus">${svg("ajouter")}</button></span>`
      );
      conteneur.innerHTML = html`${niveaux}
        <span class="numerationGroupeReglage"><span class="libelleReglage">Afficher</span>${pastilles}</span>
        <button class="btn numerationReglages" id="boutonReglagesNumeration" title="Bande (début, pas), aspect de la représentation, couleurs, touches du clavier"
          aria-label="Réglages de la numération">${svg("rouage")}<span class="numerationReglagesTexte">Réglages</span></button>
        <button class="btn numerationReglages numerationAspect" id="boutonAspectNumeration"
          title="Représentation (boîte de dix, bûchettes, boulier, monnaie…), forme des jetons et couleur de chaque élément"
          aria-label="Formes et couleurs des éléments">${svg("palette")}<span class="numerationReglagesTexte"> Formes et couleurs</span></button><span class="tableauNumerationBarre"></span>
        <span class="numerationGroupeReglage numerationNombreAffiche"><span class="libelleReglage">Nombre</span>${chiffres}</span>`;
      // s'il y a des profils de niveau, leurs boutons passent en tête de la barre
      if (this.profils) {
        const profilsHtml = this.profils.html();
        conteneur.insertAdjacentHTML("afterbegin", html`${html.brut(profilsHtml)}`);
        this.profils.brancher(conteneur);
      }
      conteneur
        .querySelectorAll("[data-niv]")
        .forEach(
          (/** @type {ElementDePage} */ bouton) =>
            (bouton.onclick = () => this.choisirNiveau(/** @type {string} */ (bouton.dataset.niv)))
        );
      // une pastille bascule l'affichage correspondant, puis le tableau est redessiné
      conteneur.querySelectorAll("[data-aff]").forEach(
        (/** @type {ElementDePage} */ bouton) =>
          (bouton.onclick = () => {
            const k = /** @type {"numeration"|"bande"} */ (bouton.dataset.aff);
            this.regler((/** @type {ReglagesDuTableau} */ x) => (x.maths[k] = !x.maths[k]));
            this.rendre();
          })
      );
      conteneur
        .querySelectorAll("[data-rang-numeration]")
        .forEach(
          (/** @type {ElementDePage} */ bouton) =>
            (bouton.onclick = () =>
              this.pasRang(
                /** @type {string} */ (bouton.dataset.rangNumeration),
                +(/** @type {string} */ (bouton.dataset.pas))
              ))
        );
      elementExige("#boutonReglagesNumeration", conteneur).onclick = () => ReglagesNum.ouvrir();
      elementExige("#boutonAspectNumeration", conteneur).onclick = () => AspectBoites.ouvrir(() => Tableau.majNombre());
    },
    /* Numération, selon les réglages : chiffres → un rang ; ↑ ↓ → un rang ; ← → → un rang · 1 puis 0 rapidement = 10 (rang
     le plus haut) · Suppr : retirer les éléments sélectionnés, sinon tout effacer */
    toucheNumeration(/** @type {KeyboardEvent} */ evenement) {
      const prefsNum = reglagesNumeration(),
        chiffreTape = /^(?:Digit|Numpad)(\d)$/.exec(evenement.code),
        maintenant = Date.now();
      if (chiffreTape) {
        this.chiffreAuClavier(+chiffreTape[1], prefsNum, maintenant);
        return true;
      }
      const k = evenement.key,
        fleche = FLECHES_NUMERATION.get(k);
      if (fleche) this.pasRang(prefsNum[fleche[0]], fleche[1]);
      /* Suppr (ou ← efface) : retire les éléments sélectionnés ; sans sélection, remet à zéro. Échap vide la sélection. */
      else if (k === "Delete" || k === "Backspace") {
        if (!Manip.supprimerSel()) this.poserNombre(0);
      } else if (k === "Escape" && Manip.choisis.size) Manip.viderSel();
      else return false;
      return true;
    },
    /* un chiffre tapé : 1 puis 0 rapidement font 10 au rang le plus haut */
    chiffreAuClavier(
      /** @type {number} */ chiffre,
      /** @type {ReglagesNumeration} */ prefsNum,
      /** @type {number} */ maintenant
    ) {
      let n = chiffre;
      if (
        n === 0 &&
        this._dzPrec === 1 &&
        maintenant - /** @type {number} */ (this._dzT) < 900 &&
        prefsNum.chiffres === prefsNum.rang
      )
        n = 10;
      this._dzPrec = n;
      this._dzT = maintenant;
      this.poserChiffre(prefsNum.chiffres, n);
    },
  })
);
