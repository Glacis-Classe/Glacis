/* Tableau Numération : un nombre (ou deux, ou trois), montré à la fois par le tableau de numération (sa ligne), la bande
   numérique (sa case) et la représentation à manipuler (unités, dizaines…) ; niveaux CP (jusqu'à 100), CE1 (1 000),
   CE2 (10 000) ; clavier (chiffres, flèches, Suppr) ; options (niveau ou profil du cours double, affichage, réglages,
   formes et couleurs, nombre rang par rang).
   Couche : fonctions (tableaux/) ; lit le cours double (eleves/).
   Données : lit et écrit prefs.tableau.maths (par Tableau.regler) et les réglages de numération (ecrireNumeration).
   Accroches : aucune.
   Pourquoi ainsi : sorti de tableaux.js, sans rien changer, pour que tableaux.js n'emploie plus
     les modules du dossier qui l'emploient (boîtes de dix, manipulation) : il en était le carrefour. La liste des nombres
     (nombres-concurrents.js) et leurs commandes (nombres-concurrents-vue.js), le tableau (tableau-numeration-lignes.js) et la
     bande (bande-numerique.js) ont chacun leur module. Membres ajoutés à Tableau par declarerPartie. */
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
 *    majReperes: () => void,
 *    majZoneNumeration: (zone: ElementDePage, parRang: ChiffresParRang) => void,
 *    choisirNiveau: (rang: string) => void,
 *    fondMaths: (reglages: ReglagesDuTableau, fond: HTMLElement) => void,
 *    optionsMaths: (conteneur: HTMLElement, reglages: ReglagesDuTableau) => void,
 *    toucheNumeration: (evenement: KeyboardEvent) => boolean,
 *    chiffreAuClavier: (chiffre: number, prefsNum: ReglagesNumeration, maintenant: number) => void,
 *    _dzPrec?: number, _dzT?: number}} MembresDeLaNumeration */

/* les flèches du clavier : le réglage qui dit quel rang elles changent, et le sens */
/** @type {Map<string, ["flechesHautBas" | "flechesGaucheDroite", number]>} */
const FLECHES_NUMERATION = new Map([
  ["ArrowUp", ["flechesHautBas", 1]],
  ["ArrowDown", ["flechesHautBas", -1]],
  ["ArrowRight", ["flechesGaucheDroite", 1]],
  ["ArrowLeft", ["flechesGaucheDroite", -1]],
]);

/** Le compteur d'un rang dans la barre d'options, entre ses boutons « − » et « + ».
 *  @param {string} rang @param {string} couleur celle de sa colonne @param {number} combien */
function compteurDuRangHtml(rang, couleur, combien) {
  const { nom, singulier } = RANGS[rang];
  return html`<span class="tableauNumerationRang" style="--rc:${couleur}"><button class="btn"
    data-rang-numeration="${rang}" data-pas="-1" title="Une ${singulier} de moins">${svg("moins")}</button
    ><span class="compteurDuRang"><b class="compteDuRang" id="toR-${rang}">${combien}</b
    ><small>${nom}</small></span><button class="btn" data-rang-numeration="${rang}" data-pas="1"
    title="Une ${singulier} de plus">${svg("ajouter")}</button></span>`;
}

/** La Numération (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDeLaNumeration & ThisType<TableauEntier>} */ ({
    /** Le nombre qu'on règle : le seul, ou le nombre actif quand il y en a plusieurs (nombres-concurrents.js). */
    nombre() {
      return this.nombres()[this.nombreActif()];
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
    /** Pose le nombre qu'on règle ; les autres ne changent pas. */
    poserNombre(/** @type {number} */ n) {
      const actif = this.nombreActif();
      this.poserNombres(this.nombres().map((ancien, place) => (place === actif ? n : ancien)));
    },
    /* fixe un chiffre (touches numériques) ; dix unités qui attendent leur paquet l'attendent toujours */
    poserChiffre(/** @type {string} */ rang, /** @type {number} */ k) {
      const actif = this.nombreActif();
      if (this.echangeAFaire(actif)) return Manip.poserLesComptes(actif, { [rang]: Math.max(0, k) });
      const top = reglagesNumeration().rang,
        parRang = this.chiffres();
      parRang[rang] = Math.max(0, Math.min(rang === top ? 10 : 9, k));
      this.poserNombre(ORDRE_R.reduce((total, rang) => total + parRang[rang] * RANGS[rang].valeur, 0));
    },
    /* une unité du rang de plus ou de moins, avec échanges (10 unités = 1 dizaine, 1 centaine = 10 dizaines…) */
    pasRang(/** @type {string} */ rang, /** @type {number} */ sens) {
      if (Manip.actif()) return Manip.pas(/** @type {Rang} */ (rang), sens); // un élément de plus ou de moins sur le tapis
      const n = this.nombre() + sens * RANGS[rang].valeur;
      if (n < 0 || n > this.maxNombre()) return;
      this.poserNombre(n);
    },
    /** Met à jour l'affichage après un changement de nombre : les éléments, puis les repères. */
    majNombre() {
      const zone = $("#surfaceDuTableau .tableauNumerationZone");
      if (zone && this.prefs().type === "maths") this.majZoneNumeration(zone, this.chiffres());
      this.majReperes();
    },
    /** Met à jour ce qui entoure les éléments, sans y toucher : compteurs, lignes du tableau, pastilles, bande. */
    majReperes() {
      const parRang = this.chiffresEcrits(this.nombreActif());
      for (const rang of ORDRE_R) {
        const compteur = $("#toR-" + rang);
        if (compteur) compteur.textContent = String(parRang[rang]);
      }
      if (this.prefs().type !== "maths") return;
      this.majLignesDesNombres();
      this.majPastillesDesNombres();
      this.majBande();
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
    /* niveau : CP (nombres jusqu'à 100), CE1 (1 000), CE2 (10 000) ; tout s'ajuste : touches, bande, nombre */
    choisirNiveau(/** @type {string} */ rang) {
      this._nbVu = null;
      const niveau = { d: "CP", c: "CE1", m: "CE2" }[rang];
      ecrireNumeration({
        ...(this.profils?.numeration(/** @type {string} */ (niveau)) || NUM_DEFAUT),
        rang,
      });
      this.bandeNiveau(rang);
      this.bornerLesNombres();
      this.rendre();
    },
    /* Numération : chaque nombre est montré à la fois par le tableau (sa ligne), la bande (sa case) et la représentation
     (unités, dizaines… à manipuler), toujours là */
    fondMaths(/** @type {ReglagesDuTableau} */ etat, /** @type {HTMLElement} */ fond) {
      const { numeration, bande } = etat.maths,
        plusieurs = this.plusieursNombres(),
        zone = el("div", { class: "tableauNumerationZone" });
      fond.classList.toggle("plusieursNombres", plusieurs);
      fond.classList.toggle("fondCommun", this.surFondCommun());
      fond.classList.toggle("sansTableDeNumeration", !numeration);
      fond.style.setProperty("--nombres", String(this.nombres().length));
      zone.style.right = numeration ? 2.5 + 9.7 * this.colonnesTableau().length + "rem" : "1.2rem";
      /* avec plusieurs nombres, la hauteur vient de nombres-concurrents.css : chaque ligne est en face de sa bande */
      if (!plusieurs) zone.style.bottom = bande ? "11.6rem" : "5.6rem";
      fond.append(zone);
      if (numeration) fond.append(this.elTableDeNumeration());
      if (bande) fond.append(this.elBande());
      requestAnimationFrame(() => this.majNombre());
    },
    /* Numération : niveau (ou profil du cours double), affichage, réglages, formes et couleurs, nombre rang par rang */
    optionsMaths(/** @type {HTMLElement} */ conteneur, /** @type {ReglagesDuTableau} */ etat) {
      const prefsNum = reglagesNumeration(),
        parRang = this.chiffresEcrits(this.nombreActif()),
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
          this.plusieursNombres()
            ? "Le tableau de numération : une ligne par nombre"
            : "Le tableau de numération : sa 1re ligne suit le nombre, les deux autres sont libres"
        ),
        chip("bande", "Bande", "La bande numérique : un clic sur une case choisit le nombre"),
      ];
      // la barre : niveau (sauf en cours double), pastilles « Afficher », boutons de réglages, puis le nombre avec ses boutons − et + par rang
      const niveaux = coursDouble()
        ? ""
        : html`<span class="numerationGroupeReglage"><span class="libelleReglage">Niveau</span><span class="boutonsSegmentes">${boutonsDeNiveau}</span></span>`;
      const chiffres = [...rangsActifs()]
        .reverse()
        .map(rang => compteurDuRangHtml(rang, couleurs[rang], parRang[rang]));
      conteneur.innerHTML = html`${niveaux}
        <span class="numerationGroupeReglage"><span class="libelleReglage">Afficher</span>${pastilles}</span>
        <button class="btn numerationReglages" id="boutonReglagesNumeration" title="Bande (début, pas), aspect de la représentation, couleurs, touches du clavier"
          aria-label="Réglages de la numération">${svg("rouage")}<span class="numerationReglagesTexte">Réglages</span></button>
        <button class="btn numerationReglages numerationAspect" id="boutonAspectNumeration"
          title="Représentation (boîte de dix, bûchettes, boulier, monnaie…), forme des jetons et couleur de chaque élément"
          aria-label="Formes et couleurs des éléments">${svg("palette")}<span class="numerationReglagesTexte"> Formes et couleurs</span></button><span class="tableauNumerationBarre"></span>
        <span class="numerationGroupeReglage numerationNombreAffiche"><span class="libelleReglage">Nombre</span>${this.pastillesDesNombresHtml()}${chiffres}</span>
        ${this.ajoutDeNombreHtml()}${this.separationDesNombresHtml()}`;
      this.brancherLesPastilles(conteneur);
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
