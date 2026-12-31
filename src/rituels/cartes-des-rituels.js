/* Les cartes des rituels (GS → CM2) : question, puis réponse révélée (clic, espace, →), boutons de la série et
   chronomètre de la série (RitCartes) ; un minuteur simple à barre (RitChrono : lecture chronométrée, temps de copie).
   Couche : fonctions (rituels/).
   Données : lit et écrit la série en cours par la mémoire des séries (RitMemo) ; rien d'autre.
   Accroches : aucune.
   Pourquoi ainsi : sorties de rituels-multi-niveaux.js, qui ne garde que ce que tout le dossier emploie (niveau, palier,
     couleurs, contenus par niveau) et n'importe plus aucun rituel : l'onglet (onglet-rituels.js) peut ainsi l'employer
     sans boucle. Le registre (rituels-registre.js) inscrit l'arrêt de leur minuteur auprès de l'onglet, avant chaque dessin. */

import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { son, SON_FIN } from "../coeur/son-et-ecran.js";
import { Minuteur } from "../outils/minuteur.js";
import { RitCommandes } from "./commandes.js";
import { RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RitProgression } from "./progression.js";
import { ritColonnes, ritCouleurLigne, ritCouleurQuestion } from "./rituels-multi-niveaux.js";

/** Une carte d'un rituel : sa question et sa réponse (déjà en HTML), son explication, son numéro et sa valeur.
 *  @typedef {{question: string, reponse: string, explication?: string, numero?: number}} CarteDeRituel */
/** Le chronomètre d'une série : sa durée (secondes), le temps qu'il reste quand il est arrêté et l'heure de fin quand il court.
 *  @typedef {{duree: number, reste?: ?number, fin?: ?number}} ChronoDeSerie */
/** Ce qu'un rituel donne pour monter ses cartes : les cartes, une tête et un pied (HTML), la grille, le chronomètre et les
 *  boutons (nouvelle série, impression, plan, corrigé). `memo` : le rituel dont la série se garde.
 *  @typedef {{cartes: CarteDeRituel[], tete?: string, pied?: string, remplace?: boolean, colonnes?: number,
 *    taillePolice?: number, lignes?: boolean|string, chrono?: ?ChronoDeSerie, memo?: string, regen?: () => void,
 *    imprimer?: () => void, plan?: () => void, corrige?: () => void}} SerieAMonter */
/** La série affichée : ce que le rituel a donné, plus les cartes déjà retournées. @typedef {SerieAMonter & {vus: Set<number>}} EtatDeSerie */
/** Les membres des cartes. @typedef {{etatSerie: ?EtatDeSerie, zone: ?HTMLElement, minut: ?ReturnType<typeof setInterval>,
 *    monter: (zone: ?HTMLElement, etat: SerieAMonter) => void, dessiner: () => void, dessinerCartes: () => void,
 *    htmlTout: (etat: EtatDeSerie) => string, majTout: () => void, ajouterBoutons: () => void,
 *    touche: (avant: boolean) => void, fmt: (secondes: number) => string, chrono: () => void,
 *    majChrono: () => void}} MembresDesCartes */

/** Les membres du minuteur simple.
 *  @typedef {{minut: ?ReturnType<typeof setInterval>,
 *    monter: (conteneur: HTMLElement|null, duree: number, options?: {fin?: string, apres?: () => void}) => void,
 *    arreter: () => void}} MembresDuChrono */

/** Un minuteur simple dans un conteneur : barre, temps restant et bouton d'arrêt (lecture chronométrée, temps de copie).
 *  @type {MembresDuChrono & ThisType<MembresDuChrono>} */
const RitChrono = {
  minut: null,
  /** Affiche un minuteur à barre dans le conteneur, qui part tout de suite et se vide jusqu'à zéro.
   *  @param {HTMLElement | null} conteneur @param {number} duree en secondes
   *  @param {{fin?: string, apres?: () => void}} [options] le texte affiché à zéro, et ce qui suit la fin */
  monter(conteneur, duree, { fin: texteFin = "Stop !", apres } = {}) {
    clearInterval(this.minut);
    if (!conteneur) return;
    const finPrevue = Date.now() + duree * 1000;
    conteneur.innerHTML = html`<div class="rituelCartesChrono"><div class="rituelCartesChronoBarre"><i class="rituelChronoRemplissage"></i></div><b class="rituelChronoTemps">${RitCartes.fmt(duree)}</b><button class="btn" data-rch title="Arrêter le minuteur">${svg("stop")} Arrêter</button></div>`;
    /** Met à jour la barre et le temps restant ; à zéro, coupe le minuteur et joue le son de fin. */
    const maj = () => {
      if (!conteneur.isConnected) {
        clearInterval(this.minut);
        return;
      }
      const reste = (finPrevue - Date.now()) / 1000,
        i = $(".rituelChronoRemplissage", conteneur),
        texte = $(".rituelChronoTemps", conteneur);
      if (!i || !texte) return clearInterval(this.minut);
      i.style.width = Math.max(0, (reste / duree) * 100) + "%";
      texte.textContent = RitCartes.fmt(reste);
      if (reste <= 0) {
        clearInterval(this.minut);
        texte.textContent = texteFin;
        conteneur.querySelector(".rituelCartesChrono")?.classList.add("fini");
        const bouton = $("[data-rch]", conteneur);
        if (bouton) bouton.textContent = "Fermer";
        if (Minuteur.prefs().son) son(SON_FIN);
        apres?.();
      }
    };
    this.minut = setInterval(maj, 200);
    maj();
    elementExige("[data-rch]", conteneur).onclick = () => {
      clearInterval(this.minut);
      conteneur.replaceChildren();
    };
  },
  /** Arrête le minuteur. */
  arreter() {
    clearInterval(this.minut);
  },
};
/** Le nombre de colonnes d'une grille de n cartes sans couleurs de lignes : n jusqu'à 2 cartes, puis 2 jusqu'à 4, 3
 *  jusqu'à 9, 4 jusqu'à 16, sinon 5. @param {number} n */
function colonnesSansLignes(n) {
  if (n <= 2) return n;
  if (n <= 4) return 2;
  if (n <= 9) return 3;
  if (n <= 16) return 4;
  return 5;
}
/** La taille du texte des cartes (rem) : plus elles sont nombreuses, plus elle est petite. @param {number} n */
function taillePoliceDesCartes(n) {
  if (n <= 4) return 2.6;
  if (n <= 9) return 2.2;
  if (n <= 16) return 1.9;
  return 1.6;
}
/** La disposition de la grille : colonnes et taille du texte, celles de la série si elle les fixe, sinon selon le nombre
 *  de cartes (les cartes à lignes de couleur suivent la grille du plan à plastifier, ritColonnes).
 *  @param {SerieAMonter} etat @param {number} n le nombre de cartes */
function dispositionDesCartes(etat, n) {
  return {
    colonnes: etat.colonnes || (etat.lignes ? ritColonnes(n) : colonnesSansLignes(n)),
    taillePolice: etat.taillePolice || taillePoliceDesCartes(n),
  };
}
/** Les cartes d'un rituel : question, puis réponse révélée (clic, espace, →), boutons de la série, chronomètre de la série.
 *  @type {MembresDesCartes & ThisType<MembresDesCartes>} */
const RitCartes = {
  etatSerie: null,
  zone: null,
  minut: null,
  /** Monte les cartes d'un rituel dans la zone, avec leur état (cartes, titre, pied, boutons…).
   *  @param {?HTMLElement} zone @param {SerieAMonter} etat */
  monter(zone, etat) {
    clearInterval(this.minut);
    this.zone = zone;
    this.etatSerie = { vus: new Set(), ...etat };
    this.dessiner();
  },
  /** Les cartes, puis les boutons « Garder » et « Imprimer », puis la fiche de progression du calcul (ouverte si elle l'était). */
  dessiner() {
    const ouvert = !!this.zone?.querySelector(".progressionFiche[open]");
    this.dessinerCartes();
    this.ajouterBoutons();
    if (this.etatSerie?.memo === "calcul") {
      RitProgression.fiche("calcul");
      const fiche = /** @type {HTMLDetailsElement|null|undefined} */ (this.zone?.querySelector(".progressionFiche"));
      if (fiche) fiche.open = ouvert;
    }
  },
  /** Dessine la grille de cartes : numéros, couleurs de ligne, questions. */
  dessinerCartes() {
    const etat = /** @type {EtatDeSerie} */ (this.etatSerie),
      zone = this.zone;
    if (!zone?.isConnected) return;
    const n = etat.cartes.length;
    /* s.lignes : cartes de couleurs claires numérotées, comme le plan à plastifier (socle commun, RitSerie) ; une couleur par
       ligne (série de calculs), ou par question (s.lignes = "carte" : c.numero, son numéro dans la liste des questions) */
    const { colonnes, taillePolice } = dispositionDesCartes(etat, n);
    const numero = (/** @type {CarteDeRituel} */ carte, /** @type {number} */ i) => carte.numero || i + 1,
      couleurLigne = (/** @type {CarteDeRituel} */ carte, /** @type {number} */ i) =>
        etat.lignes === "carte" ? ritCouleurQuestion(numero(carte, i)) : ritCouleurLigne(i, colonnes);
    // les textes de la tête, du pied et des cartes sont déjà du HTML : chaque rituel les écrit (et les échappe)
    const teteHtml = etat.tete,
      piedHtml = etat.pied;
    const carteHtml = (/** @type {CarteDeRituel} */ carte, /** @type {number} */ i) => {
      const { question: questionHtml, reponse: reponseHtml, explication: explicationHtml } = carte;
      return html`<button class="rituelCartesCarte${etat.vus.has(i) ? " vu" : ""}" data-carte-numero="${i}"${etat.lignes ? html` style="--lg:${couleurLigne(carte, i)}"` : ""}>${etat.lignes ? html`<span class="rituelCartesNumero" aria-hidden="true">${numero(carte, i)}</span>` : ""}<span class="rituelCartesQuestion">${html.brut(questionHtml)}</span><span class="rituelCartesReponse">${html.brut(reponseHtml)}${explicationHtml ? html`<small>${html.brut(explicationHtml)}</small>` : ""}</span></button>`;
    };
    zone.innerHTML = html`<div class="rituelCartes${etat.remplace ? " cartesRemplacant" : ""}">${teteHtml ? html`<div class="rituelCartesTete">${html.brut(teteHtml)}</div>` : ""}
      ${etat.chrono ? html`<div class="rituelCartesChrono"><div class="rituelCartesChronoBarre"><i id="rituelCartesRemplissage"></i></div><b id="rituelCartesChronoTemps">${this.fmt(etat.chrono.reste ?? etat.chrono.duree)}</b><button class="btn actionPrincipale" id="rituelCartesChronoDemarrer">${etat.chrono.fin ? html`${svg("stop")} Arrêter` : html`${svg("lectureMedia")} Top départ`}</button></div>` : ""}
      <div class="rituelCartesGrille${etat.lignes ? " lignes" : ""}" style="grid-template-columns:repeat(${colonnes},1fr);font-size:${taillePolice}rem">${etat.cartes.map(carteHtml)}</div>
      <div class="rituelCartesBarre">${piedHtml ? html`<span class="rituelCartesPied">${html.brut(piedHtml)}</span>` : ""}<span style="flex:1"></span>
        ${RitCommandes.html("precedent", "Cacher la dernière réponse", { id: "rcPrec" })}${RitCommandes.html("suivant", "Réponse suivante", { id: "rcSuiv", texte: "Suivant", classe: "actionPrincipale" })}
        ${this.htmlTout(etat)}${etat.regen ? RitCommandes.html("de", "Nouvelle série", { id: "rcNouv" }) : ""}</div></div>`;
    /** @type {NodeListOf<HTMLElement>} */ (zone.querySelectorAll(".rituelCartesCarte")).forEach(
      boutonCarte =>
        (boutonCarte.onclick = () => {
          const i = +(/** @type {string} */ (boutonCarte.dataset.carteNumero));
          etat.vus.has(i) ? etat.vus.delete(i) : etat.vus.add(i);
          boutonCarte.classList.toggle("vu", etat.vus.has(i));
          this.majTout();
        })
    );
    elementExige("#rcSuiv", zone).onclick = () => this.touche(true);
    elementExige("#rcPrec", zone).onclick = () => this.touche(false);
    elementExige("#rcTout", zone).onclick = () => {
      etat.vus = etat.vus.size === n ? new Set() : new Set(etat.cartes.map((_, i) => i));
      this.dessiner();
    };
    $("#rcNouv", zone)?.addEventListener("click", () => /** @type {() => void} */ (etat.regen)());
    $("#rituelCartesChronoDemarrer", zone)?.addEventListener("click", () => this.chrono());
    if (etat.chrono) this.majChrono();
  },
  /** « Tout montrer » ou « Tout cacher » selon les cartes retournées : le HTML de la commande. @param {EtatDeSerie} etat la série */
  htmlTout(etat) {
    const tout = !!etat.cartes.length && etat.vus.size === etat.cartes.length;
    return RitCommandes.html(tout ? "oeilBarre" : "oeil", tout ? "Tout cacher" : "Tout montrer", {
      id: "rcTout",
      etat: tout,
    });
  },
  /** Remet « Tout montrer / Tout cacher » d'accord avec les cartes retournées (sans redessiner). */
  majTout() {
    const etat = this.etatSerie,
      bouton = $("#rcTout", /** @type {HTMLElement} */ (this.zone));
    if (!etat || !bouton) return;
    const tout = !!etat.cartes.length && etat.vus.size === etat.cartes.length;
    RitCommandes.regler(bouton, tout ? "oeilBarre" : "oeil", tout ? "Tout cacher" : "Tout montrer", tout);
  },
  /** Ajoute les boutons de la série (cacher, montrer, nouvelle série, garder, imprimer). */
  ajouterBoutons() {
    const etat = this.etatSerie,
      zone = this.zone;
    if (!etat || !zone?.isConnected) return;
    const bar = $(".rituelCartesBarre", zone);
    if (!bar) return;
    if (etat.memo) {
      if (RitMemo.verrou(etat.memo)) $("#rcNouv", zone)?.remove();
      bar.insertAdjacentHTML("beforeend", html`${RitMemo.boutons(etat.memo)}`);
      RitMemo.brancher(bar, etat.memo, () => Rituels.rendre());
    }
    if (etat.imprimer) {
      bar.insertAdjacentHTML("beforeend", html`${RitCommandes.imprimer("rcImp")}`);
      elementExige("#rcImp", zone).onclick = () => /** @type {() => void} */ (etat.imprimer)();
    }
    if (etat.plan) {
      bar.insertAdjacentHTML(
        "beforeend",
        html`${RitCommandes.html(
          "grille",
          "Imprimer le plan à plastifier : la même grille qu'au tableau, pour écrire les réponses au feutre, série après série",
          { id: "rcPlan" }
        )}`
      );
      elementExige("#rcPlan", zone).onclick = () => /** @type {() => void} */ (etat.plan)();
    }
    if (etat.corrige) {
      bar.insertAdjacentHTML(
        "beforeend",
        html`${RitCommandes.html(
          "coche",
          "Afficher le corrigé du plan : les mêmes cases, avec seulement ce que les élèves devaient écrire",
          { id: "rcCor" }
        )}`
      );
      elementExige("#rcCor", zone).onclick = () => /** @type {() => void} */ (etat.corrige)();
    }
  },
  /** Montre la réponse suivante (ou cache la dernière) quand on appuie sur la touche d'avance. @param {boolean} avant */
  touche(avant) {
    const etat = this.etatSerie;
    if (!etat || !this.zone?.isConnected) return;
    if (avant) {
      const i = etat.cartes.findIndex((_, indice) => !etat.vus.has(indice));
      if (i < 0) return;
      etat.vus.add(i);
      this.zone.querySelector(`.rituelCartesCarte[data-carte-numero="${i}"]`)?.classList.add("vu");
      this.majTout();
    } else {
      const liste = [...etat.vus];
      if (!liste.length) return;
      const i = Math.max(...liste);
      etat.vus.delete(i);
      this.zone.querySelector(`.rituelCartesCarte[data-carte-numero="${i}"]`)?.classList.remove("vu");
      this.majTout();
    }
  },
  /** Un temps en minutes et secondes (« 1:05 »). @param {number} secondes */
  fmt(secondes) {
    secondes = Math.max(0, Math.ceil(secondes));
    return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
  },
  /** Lance ou arrête le chronomètre de la série de cartes. */
  chrono() {
    const chrono = /** @type {ChronoDeSerie} */ (/** @type {EtatDeSerie} */ (this.etatSerie).chrono);
    clearInterval(this.minut);
    if (chrono.fin) {
      chrono.reste = Math.max(0, (chrono.fin - Date.now()) / 1000);
      chrono.fin = null;
      this.dessiner();
      return;
    }
    chrono.fin = Date.now() + (chrono.reste && chrono.reste > 0 ? chrono.reste : chrono.duree) * 1000;
    chrono.reste = null;
    /** @type {EtatDeSerie} */ (this.etatSerie).vus = new Set();
    this.dessiner();
    this.minut = setInterval(() => {
      if (!this.zone?.isConnected) {
        clearInterval(this.minut);
        return;
      }
      this.majChrono();
    }, 200);
  },
  /** Met à jour la barre et le temps du chronomètre des cartes. */
  majChrono() {
    const chrono = /** @type {ChronoDeSerie} */ (/** @type {EtatDeSerie} */ (this.etatSerie).chrono),
      zone = /** @type {HTMLElement} */ (this.zone),
      reste = chrono.fin ? (chrono.fin - Date.now()) / 1000 : (chrono.reste ?? chrono.duree);
    const i = $("#rituelCartesRemplissage", zone),
      affichage = $("#rituelCartesChronoTemps", zone);
    if (!i || !affichage) return;
    i.style.width = Math.max(0, (reste / chrono.duree) * 100) + "%";
    affichage.textContent = this.fmt(reste);
    if (chrono.fin && reste <= 0) {
      clearInterval(this.minut);
      chrono.fin = null;
      chrono.reste = 0;
      affichage.textContent = "Stop ! Crayons levés.";
      elementExige("#rituelCartesChronoDemarrer", zone).textContent = "↺ Recommencer";
      zone.querySelector(".rituelCartesChrono")?.classList.add("fini");
      if (Minuteur.prefs().son) son(SON_FIN);
    }
  },
};

export { RitChrono, RitCartes };
