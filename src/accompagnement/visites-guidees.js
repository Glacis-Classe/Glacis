/* =====================================================================
   VISITES GUIDÉES : chaque étape met en lumière un élément réel de l'écran,
   un pointeur animé s'y déplace et « clique », une bulle explique.
   Rien n'est modifié : les panneaux sont seulement ouverts pour être montrés.
   =====================================================================
   Couche : haut (accompagnement/). Emploie les repères des écrans (Reperes), la classe de démonstration, les écrans qu'une
     visite ouvre et le socle ; employé par les tutoriels (Tour), l'assistant, les Réglages et le démarrage.
   Données : aucune écrite ; lit la clé de session PREFIXE_DES_CLES + « -rg-rubrique » (Réglages ouverts pour une étape).
   Accroches : signale « tutoriel:essai » quand un geste essayé échoue ; les visites sont déclarées au registre
     coeur/visites.js. */
import { Applis } from "../applis/applis.js";
import { DEMO, PREFIXE_DES_CLES } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { Navigation } from "../coeur/navigation.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { ORDRE_VISITE, Visites, VISITES } from "../coeur/visites.js";
import { vue } from "../coeur/vues.js";
import { Cantine } from "../eleves/cantine.js";
import { ongletEleves } from "../eleves/panneau-eleves.js";
import { Rappels } from "../entete/rappels.js";
import { Apercu } from "../journee/deroule.js";
import { Widgets } from "../journee/widgets.js";
import { Preparer } from "../preparer/preparer.js";
import { Resultats } from "../resultats/resultats.js";
import { Fluence } from "../tableaux/fluence.js";
import { Geometrie } from "../tableaux/geometrie.js";
import { Tableau } from "../tableaux/tableaux.js";

/* la main blanche cerclée d'encre qui montre où cliquer pendant une visite */
const COULEURS_DE_LA_MAIN = Object.freeze({ gant: "#fff", contour: "#1d2733" });

/** Un geste à essayer pour de vrai dans la classe de démonstration : la consigne, la zone qui reçoit les clics (sinon la
 *  cible), « debut » qui note l'état de départ, « fait » qui dit quand c'est réussi, « faire » qui le fait à la place de
 *  l'utilisateur.
 *  @template [Depart=unknown]
 *  @typedef {{consigne: string, zone?: string, debut?(): Depart, fait(depart: Depart): boolean, faire(): unknown}} GesteAEssayer */
/** Une étape telle que le moteur la montre : celle d'une visite ou d'un tutoriel (coeur/visites.js), avec en plus le geste
 *  à essayer, le glissement du pointeur, le titre de sa visite et le texte quand le repère manque.
 *  @typedef {import("../coeur/visites.js").EtapeDeVisite & {essai?: GesteAEssayer<unknown>, geste?: ?[number, number],
 *    visite?: string, absente?: string}} EtapeMontree */
/** Ce que trouve un repère : l'élément visible (ou l'élément caché que l'étape peut révéler), l'état trouvé, le nombre d'éléments visibles et le sélecteur.
 *  @typedef {{element: HTMLElement | null, cache?: HTMLElement | null, rang: number, nombre: number, selecteur: string}} CibleTrouvee */

/** REPÈRES des visites et des tutoriels (phase 0 de l'assistant, 9 novembre 2026).
   Une cible s'écrit « #identifiant », « @nom » (élément portant data-tour="nom"),
   ou « #identifiant [data-attribut="valeur"] ». Jamais de classe CSS : la mise en forme change,
   pas ces repères. « a|b » décrit deux états de l'écran (le premier visible l'emporte) ;
   le test strict des tutoriels exige que le premier soit trouvé dans l'état préparé.
   Les corps de fenêtre s'appellent « @corps.<panneau> » (posés par Panneaux). */
const Reperes = {
  FORME: /^(#[\w-]+|@[\w.-]+|#[\w-]+ \[data-[\w-]+="[^"\]]+"\])$/,
  /** @param {unknown} cible @returns {boolean} */
  valide(cible) {
    return typeof cible === "string" && cible.split("|").every(alternative => this.FORME.test(alternative));
  },
  /** @param {string} repere @returns {string} */
  css(repere) {
    return repere.startsWith("@") ? `[data-tour="${repere.slice(1)}"]` : repere;
  },
  /** Rend tous les éléments qui correspondent au repère ; aucun si le repère n'est pas un sélecteur valide. */
  /** @param {string} repere @returns {HTMLElement[]} */
  tous(repere) {
    try {
      return [...document.querySelectorAll(this.css(repere))];
    } catch {
      return [];
    }
  },
  /** Rend les éléments visibles à l'écran qui correspondent au repère. */
  /** @param {string} repere @returns {HTMLElement[]} */
  visibles(repere) {
    return this.tous(repere)
      .map(
        element =>
          /** @type {HTMLElement} */ (
            element.classList.contains("selecteurCache") ? element.nextElementSibling : element
          )
      )
      .filter(
        element => element && element.getClientRects().length && getComputedStyle(element).visibility !== "hidden"
      );
  },
  /* → {el, rang (0 = premier état, -1 = absent), nombre d'éléments visibles pour ce repère, selecteur} */
  /** @param {string | (() => HTMLElement | null)} cible @returns {CibleTrouvee} */
  trouver(cible) {
    if (typeof cible === "function") {
      const e = cible();
      return { element: e || null, rang: e ? 0 : -1, nombre: e ? 1 : 0, selecteur: "(fonction)" };
    }
    const alts = String(cible || "").split("|");
    for (let i = 0; i < alts.length; i++) {
      const trouves = this.visibles(alts[i]);
      if (trouves.length) return { element: trouves[0], rang: i, nombre: trouves.length, selecteur: alts[i] };
    }
    /* rien de visible : le premier élément présent mais caché (languette fermée, navigation repliée…) que l'étape peut révéler */
    return { element: null, cache: this.tous(alts[0])[0] ?? null, rang: -1, nombre: 0, selecteur: alts[0] };
  },
};

/* le rectangle de l'élément à l'écran ; rien s'il est trop petit pour être vu */
/** @param {Element | null | undefined} element @returns {DOMRect | null | undefined} */
function rectangleVisible(element) {
  const rectangle = element?.getBoundingClientRect();
  if (rectangle && (rectangle.width < 2 || rectangle.height < 2)) return null;
  return rectangle;
}

/* la zone qui reçoit les clics d'un geste à essayer, si elle est à l'écran (null sinon) */
/** @param {GesteAEssayer<unknown>} essai @returns {DOMRect | null} */
function zoneDeLEssai(essai) {
  const zone = document.querySelector(/** @type {string} */ (essai.zone))?.getBoundingClientRect();
  return zone && zone.width >= 2 && zone.height >= 2 ? zone : null;
}

/* le trou du voile autour du repère (caché quand le repère n'est pas à l'écran) */
/** @param {HTMLElement} trou @param {DOMRect | null | undefined} rectangle @param {number} marge */
function placerLeTrou(trou, rectangle, marge) {
  if (!rectangle) {
    trou.style.display = "none";
    return;
  }
  Object.assign(trou.style, {
    display: "block",
    left: rectangle.left - marge + "px",
    top: rectangle.top - marge + "px",
    width: rectangle.width + 2 * marge + "px",
    height: rectangle.height + 2 * marge + "px",
  });
}

/** « Fais-le pour moi », « Précédent », puis « Suivant » ou « Terminer » */
/** @param {unknown} essai @param {number} rang @param {number} total @returns {MorceauHtml} */
function boutonsDeNavigationHtml(essai, rang, total) {
  return html`${essai ? html`<button class="btn" data-bouton-visite="faire">Fais-le pour moi</button>` : ""}\
${rang > 1 ? html`<button class="btn" data-bouton-visite="precedent">${svg("precedent")} Précédent</button>` : ""}\
<button class="btn actionPrincipale" data-bouton-visite="suivant">${rang === total ? "Terminer" : html`Suivant ${svg("suivant")}`}</button>`;
}

/** Le moteur des visites et des tutoriels : lancer(visite, fin), afficher une étape (voile, bulle, pointeur), aller, fin. */
/** La trace d'une étape, lue par le test strict des tutoriels : quel état du repère a servi, combien d'éléments visibles.
 *  @typedef {{etape: number, selecteur: string, rang: number, nombre: number}} TraceDUneEtape */
/** Tout ce que la visite peut déplacer, noté au départ pour tout remettre en place à la fin (memoriser).
 *  @typedef {{vue: typeof vue, prefs: Record<string, unknown>,
 *    ecrans: {resultats: typeof Resultats.vue, rappels: typeof Rappels.onglet, edition: typeof Rappels.edition,
 *      rubrique: ?string, apercu: ?{date: Date, i: typeof Apercu.i}, accueil: typeof Widgets.edition,
 *      fluence: typeof Fluence.actif, explorer: typeof Applis.ouvert},
 *    panneaux: Set<string>,
 *    prep: {outil: typeof Preparer.outil, onglet: typeof Preparer.onglet, date: typeof Preparer.date,
 *      lundi: typeof Preparer.lundi},
 *    eleves: typeof ongletEleves, cantine: typeof Cantine.onglet, dock: boolean, focus: ?HTMLElement,
 *    tabEtat: Partial<import("../tableaux/tableaux.js").TableauEntier>,
 *    geometrie: Partial<import("../tableaux/geometrie.js").MembresDeGeometrie>}} EtatAvantLaVisite */
/** Le moteur des visites et des tutoriels : ce module (les étapes et leur déroulé) et les membres de ses parties, qui
 *  entrent par declarerPartie (la bulle : visites-bulle.js ; la fin : visites-fin.js).
 *  @typedef {CoeurDuTour & import("./visites-bulle.js").MembresDeLaBulle
 *    & import("./visites-fin.js").MembresDeLaFin} MembresDuTour */
/** Les membres écrits dans ce module.
 *  @typedef {{etapes: EtapeMontree[], i: number, actif: boolean, retour: ?(() => unknown), typeTab: ?string,
 *    minuteurAvant: boolean, origine?: ?EtatAvantLaVisite, detaille?: boolean, jeton?: number, guide?: ?string,
 *    dessin0?: typeof Tableau.dessin, panneaux0?: Set<string>, trace?: TraceDUneEtape, vus?: number,
 *    _essai?: ReturnType<typeof setInterval>, _minuterieDuClic?: ReturnType<typeof setTimeout>,
 *    retablirPreferences: (etat: Record<string, unknown>) => void, noterMinuteurAvant: (ouvert: boolean) => void,
 *    declarerPartie: (partie: PartieDObjet<MembresDuTour>) => void, montre: (e: EtapeMontree) => boolean,
 *    memoriser: () => EtatAvantLaVisite,
 *    lancer: (noms: string | string[] | {titre: string, etapes: EtapeMontree[], id?: string}, retour?: () => unknown) => void,
 *    afficher: () => Promise<void>,
 *    essaiDeLEtape: (e: EtapeMontree, rectangle: DOMRect | null | undefined) =>
 *      {essai: GesteAEssayer<unknown> | null | undefined, rectangle: DOMRect | null | undefined},
 *    noterTrace: (trouvee: CibleTrouvee, rectangle: DOMRect | null | undefined) => void,
 *    etapeAMontrer: () => Promise<EtapeMontree | undefined>,
 *    attendreCible: (e: EtapeMontree, jeton: number, min?: number, max?: number) => Promise<CibleTrouvee | null>,
 *    sortirCible: (e: EtapeMontree, jeton: number) => Promise<CibleTrouvee | null>,
 *    aller: (sens: number) => void}} CoeurDuTour */

/** Les visites guidées : la préparation, les étapes et le retour à l'écran de départ. */
const Tour = /** @type {MembresDuTour} */ (
  /** @type {unknown} les parties ajoutent les autres membres à leur chargement */ (
    /** @satisfies {CoeurDuTour & ThisType<MembresDuTour>} */ ({
      etapes: [],
      i: 0,
      actif: false,
      retour: null,
      typeTab: null,
      minuteurAvant: false,
      /** Remet les préférences d'avant la visite : seul ce module écrit les préférences au nom des visites. @param {Record<string, unknown>} etat */
      retablirPreferences(etat) {
        Prefs.retablir(etat);
      },
      /** Retient si le minuteur était ouvert avant la visite, pour le refermer ensuite (écrit par la visite des outils). */
      /** @param {boolean} ouvert */
      noterMinuteurAvant(ouvert) {
        this.minuteurAvant = ouvert;
      },
      /** Ajoute au Tour les membres d'une partie écrite dans un autre fichier (visites-bulle.js : la bulle, son texte, son
       *  pointeur) ; une partie ajoute, elle ne remplace pas. @param {PartieDObjet<MembresDuTour>} partie */
      declarerPartie(partie) {
        for (const cle of Object.keys(partie)) {
          if (Object.hasOwn(this, cle))
            throw new Error(`Tour.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
          /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
        }
      },
      /* Les parcours détaillés reprennent ce moteur, avec retour à l'état de départ. */
      /* une étape montrée : une cible, et sa condition éventuelle (si) remplie dans cette édition */
      /** @param {EtapeMontree} e */
      montre(e) {
        return !!e.cible && (!e.si || e.si());
      },
      /** Note l'état de l'écran avant la visite pour le remettre à la fin. */
      memoriser() {
        const prefs = Prefs.lire();
        // la rubrique ouverte des Réglages est gardée par le navigateur ; s'il refuse de la lire, on s'en passe
        let rubrique = null;
        try {
          rubrique = sessionStorage.getItem(PREFIXE_DES_CLES + "-rg-rubrique");
        } catch {
          // stockage de session inaccessible : aucune rubrique à remettre
        }
        // tout ce que la visite peut déplacer, pour tout remettre en place à la fin
        return {
          vue,
          // des copies des préférences (pas les originaux), puisque la visite peut les modifier
          prefs: Object.fromEntries(
            ["tableau", "rituels", "preparerBilanOuvert", "rappelsOnglet"].map(nom => [
              nom,
              prefs[nom] === undefined ? undefined : structuredClone(prefs[nom]),
            ])
          ),
          // l'état des écrans : résultats, rappels, Réglages, aperçu, accueil, fluence, Explorer
          ecrans: {
            resultats: Resultats.vue,
            rappels: Rappels.onglet,
            edition: Rappels.edition,
            rubrique,
            apercu: Apercu.date && { date: Apercu.date, i: Apercu.i },
            accueil: Widgets.edition,
            fluence: Fluence.actif,
            explorer: Applis.ouvert,
          },
          panneaux: new Set([...document.querySelectorAll(".panel[id]")].map(panneau => panneau.id)),
          prep: { outil: Preparer.outil, onglet: Preparer.onglet, date: Preparer.date, lundi: Preparer.lundi },
          eleves: ongletEleves,
          cantine: Cantine.onglet,
          dock: !!$("#dockDesOutils")?.classList.contains("ouvert"),
          focus: /** @type {?HTMLElement} */ (document.activeElement),
          // le tableau blanc, puis la géométrie
          tabEtat: {
            dessin: Tableau.dessin,
            outil: Tableau.outil,
            pointeur: Tableau.pointeur,
            rideau: Tableau.rideau,
            elementChoisi: Tableau.elementChoisi,
            outilBlanc: Tableau.outilBlanc,
            blancSel: new Set(Tableau.blancSel),
          },
          geometrie: {
            outil: Geometrie.outil,
            selection: Geometrie.selection,
            choisies: new Set(Geometrie.choisies),
            menu: Geometrie.menu,
          },
        };
      },
      /** Démarre une visite (ou une suite de visites) à la première étape. */
      /** @param {string | string[] | {titre: string, etapes: EtapeMontree[], id?: string}} noms @param {() => unknown} [retour] */
      lancer(noms, retour) {
        if (this.actif) this.fin(false);
        const detail = !Array.isArray(noms) && typeof noms === "object";
        this.origine = detail ? this.memoriser() : null;
        this.detaille = detail;
        this.jeton = (this.jeton || 0) + 1;
        this.guide = detail ? /** @type {{id?: string}} */ (noms).id || null : null; // identifiant du tutoriel : pour le rouvrir dans la classe de démonstration
        Panneaux.fermer("visites");
        if (detail)
          this.etapes = /** @type {{etapes: EtapeMontree[], titre: string}} */ (noms).etapes.map(etape => ({
            ...etape,
            visite: /** @type {{titre: string}} */ (noms).titre,
          }));
        else {
          noms = /** @type {string[]} */ (Array.isArray(noms) ? noms : [noms]).filter(
            nomVisite => !VISITES[nomVisite].si || VISITES[nomVisite].si()
          );
          this.etapes = /** @type {string[]} */ (noms).flatMap(nom =>
            VISITES[nom].etapes.map(etape => ({ ...etape, visite: VISITES[nom].titre }))
          );
        }
        this.i = 0;
        this.actif = true;
        this.retour = retour || null;
        this.typeTab = Tableau.prefs().type;
        this.dessin0 = Tableau.dessin;
        this.panneaux0 = new Set([...document.querySelectorAll(".panel[id]")].map(panneau => panneau.id)); // visite : ne refermer que ce qu'elle a ouvert
        if (!detail) {
          Panneaux.fermer("remp");
          Panneaux.fermer("apercuRemplacant");
          document.querySelector(".remplacantBulle")?.remove();
        }
        if (!$("#tourFond")) {
          document.body.append(
            el("div", { id: "tourFond", class: "tourFond" }),
            el("div", { id: "tourTrou", class: "tourTrou" }),
            el("div", { id: "tourBulle", class: "tourBulle" }),
            el(
              "div",
              { id: "tourMain", class: "tourMain" },
              html`<svg viewBox="0 0 32 40"><path d="M4 2l22 20-10 1.6 6.6 12.6-4.6 2.4-6.6-12.8L4 33z" fill="${
                COULEURS_DE_LA_MAIN.gant
              }" stroke="${COULEURS_DE_LA_MAIN.contour}" stroke-width="2.4" stroke-linejoin="round"/></svg><i></i>`
            )
          );
          elementExige("#tourMain").style.cssText = `left:${innerWidth / 2}px;top:${innerHeight / 2}px`;
        }
        this.afficher();
      },
      /** Affiche l'étape en cours : trou dans le voile, bulle, pointeur. */
      async afficher() {
        const jeton = (this.jeton = (this.jeton || 0) + 1);
        const e = await this.etapeAMontrer();
        if (!this.actif || jeton !== this.jeton) return;
        if (!e) return this.fin();
        this.ranger();
        await e.avant?.();
        await e.prep?.(); // prep : montrer ce que décrit l'étape (fenêtre, onglet), sans rien enregistrer
        if (!this.actif || jeton !== this.jeton) return;
        const trouvee = await this.sortirCible(e, jeton);
        if (!trouvee) return;
        const element = trouvee.element,
          trou = /** @type {ElementDePage} */ ($("#tourTrou")),
          bulle = /** @type {ElementDePage} */ ($("#tourBulle")),
          main = /** @type {ElementDePage} */ ($("#tourMain")),
          fond = /** @type {ElementDePage} */ ($("#tourFond"));
        let rectangle = rectangleVisible(element);
        /* ÉTAPE INTERACTIVE (audit de l'assistant) : dans la classe de démonstration seulement, l'étape peut être
       essayée pour de vrai. essai = {consigne, zone?, debut?(), fait(d), faire()} : la zone (sinon la cible) reçoit les
       clics, « fait » dit quand le geste est réussi, « faire » le fait à la place de l'utilisateur. La phrase finale
       « Le tutoriel ne … rien. » de l'étape, vraie partout ailleurs, n'est alors pas affichée. */
        clearInterval(this._essai);
        fond.style.clipPath = "";
        const { essai, rectangle: rectangleVise } = this.essaiDeLEtape(e, rectangle);
        rectangle = rectangleVise;
        this.noterTrace(trouvee, rectangle);
        const marge = 8;
        placerLeTrou(trou, rectangle, marge);
        const n = this.etapes.filter(etape => this.montre(etape)).length,
          k = this.etapes.slice(0, this.i + 1).filter(etape => this.montre(etape)).length;
        bulle.setAttribute("role", "dialog");
        bulle.setAttribute("aria-modal", "true");
        bulle.setAttribute("aria-label", /** @type {string} */ (e.visite));
        bulle.classList.toggle("tourDetail", !!this.detaille);
        bulle.innerHTML = html`${this.bulleHtml(e, essai, rectangle, trouvee, k, n)}`;
        this.brancherBulle(bulle, main, essai);
        if (essai) this.guetterEssai(essai, /** @type {DOMRect} */ (rectangle), marge, { fond, bulle, main }, jeton);
        else delete bulle.dataset.essai;
        this.placerBulle(bulle, rectangle, marge);
        this.pointer(main, rectangle, e);
        $('[data-bouton-visite="suivant"]', bulle)?.focus({ preventScroll: true });
        this.vus = (this.vus || 0) + 1;
        bulle.dataset.etapesVues = /** @type {string} */ (/** @type {unknown} */ (this.vus));
      },
      /* afficher, 2 : le geste à essayer de l'étape (classe de démonstration, visite détaillée) et le rectangle qui reçoit
     les clics ; zone absente (geste déjà fait) : l'étape redevient une simple explication */
      /** @param {EtapeMontree} e @param {DOMRect | null | undefined} rectangle */
      essaiDeLEtape(e, rectangle) {
        let essai = this.detaille && DEMO && rectangle ? e.essai : null;
        if (essai?.zone) {
          const zone = zoneDeLEssai(essai);
          if (zone) rectangle = zone;
          else essai = null;
        }
        return { essai, rectangle };
      },
      /* afficher, 2 : trace lue par le test strict des tutoriels : quel état du repère a servi, combien d'éléments visibles */
      /** @param {CibleTrouvee} trouvee @param {DOMRect | null | undefined} rectangle */
      noterTrace(trouvee, rectangle) {
        this.trace = {
          etape: this.i,
          selecteur: trouvee.selecteur,
          rang: rectangle ? trouvee.rang : -1,
          nombre: trouvee.nombre,
        };
      },
      /* afficher, 0 : passe les étapes de rangement ou sans objet ici (en jouant leur préparation) ; rend l'étape à montrer */
      async etapeAMontrer() {
        let e = this.etapes[this.i];
        while (e && !this.montre(e)) {
          if (!e.cible) await e.avant?.();
          this.i++;
          e = this.etapes[this.i];
        }
        return e;
      },
      /* afficher, 1 : attendre la cible de l'étape e (panneau qui s'ouvre, vue qui se dessine) plutôt qu'un délai fixe :
     trouvée puis immobile deux images de suite, après un court temps d'installation ; au plus 1,5 s */
      /** @param {EtapeMontree} e @param {number} jeton @param {number} [min] @param {number} [max] @returns {Promise<CibleTrouvee | null>} */
      async attendreCible(e, jeton, min = 200, max = 1500) {
        const depart = performance.now();
        let avant = null,
          stable = 0,
          trouvee = Reperes.trouver(/** @type {string} */ (e.cible));
        while (performance.now() - depart < max) {
          await new Promise(terminer => {
            requestAnimationFrame(terminer);
            setTimeout(terminer, 60);
          });
          if (!this.actif || jeton !== this.jeton) return null;
          trouvee = Reperes.trouver(/** @type {string} */ (e.cible));
          const boite = trouvee.element?.getBoundingClientRect(),
            sig =
              boite && boite.width >= 2 && boite.height >= 2
                ? [boite.left, boite.top, boite.width, boite.height].map(Math.round).join()
                : null;
          if (sig && sig === avant) {
            if (++stable >= 2 && performance.now() - depart >= min) return trouvee;
          } else stable = 0;
          avant = sig;
        }
        return trouvee;
      },
      /* afficher, 2 : la cible trouvée ; une cible dans la navigation repliée ou le dock en est sortie le temps de l'étape */
      /** @param {EtapeMontree} e @param {number} jeton @returns {Promise<CibleTrouvee | null>} */
      async sortirCible(e, jeton) {
        let trouvee = await this.attendreCible(e, jeton);
        if (!trouvee) return null;
        /* une cible dans la navigation repliée ou le dock : on les sort le temps de l'étape (la barre de menus est toujours là) */
        const element = trouvee.element || trouvee.cache;
        let bouge = false;
        if (element?.closest("#side")) {
          Navigation.ouvrir();
          bouge = true;
        }
        if (element?.closest("#dockDesOutils")) {
          Tableau.afficherDock(true);
          bouge = true;
        }
        if (this.detaille && element?.getClientRects().length) {
          element.scrollIntoView({ block: "nearest", inline: "nearest" });
          bouge = true;
        }
        if (bouge) {
          trouvee = await this.attendreCible(e, jeton, 120);
          if (!trouvee) return null;
        }
        return trouvee;
      },
      /** Passe à l'étape suivante (sens 1) ou précédente (sens -1). */
      /** @param {number} sens */
      aller(sens) {
        let j = this.i + sens;
        while (this.etapes[j] && !this.montre(this.etapes[j])) {
          if (sens > 0 && !this.etapes[j].cible) this.etapes[j].avant?.();
          j += sens;
        }
        if (j < 0) return;
        if (j >= this.etapes.length) return this.fin();
        this.i = j;
        this.afficher();
      },
    })
  )
);
document.addEventListener(
  "keydown",
  evenement => {
    if (!Tour.actif) return;
    if (evenement.key === "Tab") {
      const boutons = [...document.querySelectorAll("#tourBulle button:not([disabled])")],
        i = boutons.indexOf(/** @type {HTMLElement} */ (document.activeElement));
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      boutons[(i + (evenement.shiftKey ? -1 : 1) + boutons.length) % boutons.length]?.focus();
      return;
    }
    if (["ArrowRight", " ", "Enter", "PageDown"].includes(evenement.key)) {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      Tour.aller(1);
    } else if (["ArrowLeft", "PageUp"].includes(evenement.key)) {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      Tour.aller(-1);
    } else if (evenement.key === "Escape") {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      Tour.fin();
    } else {
      evenement.stopImmediatePropagation();
    }
  },
  true
);
window.addEventListener("resize", () => {
  if (Tour.actif) Tour.afficher();
});

/** La liste des visites guidées (Réglages › Visites guidées, mode remplaçant). */
function ouvrirVisites() {
  Panneaux.basculer("visites", { titre: "Visites guidées", icone: "etoile", largeur: 62, h: 34 }, corps =>
    menuVisites(corps, ouvrirVisites)
  );
}
/* le nombre d'étapes d'une visite montrées ici */
/** @param {string} nomVisite @returns {number} */
function nombreDEtapes(nomVisite) {
  return VISITES[nomVisite].etapes.filter(etape => Tour.montre(etape)).length;
}
/* la carte d'une visite dans la liste : icône, titre, nombre d'étapes */
/** @param {string} nomVisite @returns {string} */
function carteDeVisiteHtml(nomVisite) {
  return html`<button class="visiteChoixCarte" data-visite="${nomVisite}"><span class="dessinOutil">${svg(VISITES[nomVisite].icone)}</span>\
<b>${VISITES[nomVisite].titre}</b><span class="small">${nombreDEtapes(nomVisite)} \
étape${nombreDEtapes(nomVisite) > 1 ? "s" : ""}</span></button>`;
}
/* liste des visites (onglet « Utiliser Glacis ») */
/** @param {HTMLElement} conteneur @param {() => unknown} [retour] */
function menuVisites(conteneur, retour) {
  const dispo = ORDRE_VISITE.filter(nomVisite => !VISITES[nomVisite].si || VISITES[nomVisite].si());
  conteneur.innerHTML = html`<div class="visiteEnTete"><button class="btn actionPrincipale visiteComplete" id="visiteCompleteBouton">${svg("lectureMedia")} \
Visite complète \
<span>${dispo.reduce((total, nomVisite) => total + nombreDEtapes(nomVisite), 0)} étapes · environ 4 min</span></button>
      <p class="small">Un pointeur animé montre chaque bouton sur le vrai écran, sans rien modifier. Avancez avec « Suivant » (ou la flèche →), quittez avec Échap.</p></div>
    <div class="visiteChoixGrille">${dispo.map(carteDeVisiteHtml)}</div>`;
  elementExige("#visiteCompleteBouton", conteneur).onclick = () => Tour.lancer(dispo, retour);
  /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-visite]")).forEach(
    bouton => (bouton.onclick = () => Tour.lancer(/** @type {string} */ (bouton.dataset.visite), retour))
  );
}

/* ce que les autres modules peuvent demander au moteur des visites (coeur/visites.js) */
Visites.declarerMoteur({
  enCours: () => Tour.actif,
  menu: (conteneur, retour) => menuVisites(conteneur, retour),
  lancer: (nomVisite, retour) => Tour.lancer(nomVisite, retour),
});

export { Reperes, boutonsDeNavigationHtml, Tour, ouvrirVisites };
