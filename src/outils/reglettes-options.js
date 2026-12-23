/* Réglettes Cuisenaire, Les actions : ajouter (la réglette vole de la boîte à sa place), combler un écart, escalier, comparer, réglages de la vue, tiroir et boutons.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/physique.js, coeur/page.js, coeur/messages.js et
     manipuler.js ; employé par outils/reglettes.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie les réglages des réglettes par
     Reglettes.lireReglages et Reglettes.regler (section « manipuler » des préférences).
   Accroches : ajoute ses membres à Reglettes par Reglettes.declarerPartie.
   Pourquoi ainsi : sorti de reglettes.js pour tenir sous 400 lignes ; une partie ajoute des membres à l'objet, elle
     n'en remplace aucun. */

import { Mouv } from "../coeur/animations.js";
import { toast } from "../coeur/messages.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";
import { Reglettes, REGLETTES } from "./reglettes.js";
import { Surcouche } from "../tableaux/surcouche.js";

/** @typedef {import("./reglettes.js").ReglettesEntieres} ReglettesEntieres */
/** @typedef {import("./reglettes.js").PreferencesDeReglettes} PreferencesDeReglettes */
/** @typedef {import("./reglettes.js").Reglette} Reglette */
/** @typedef {import("./reglettes-calculs.js").GeometrieDuTapis} GeometrieDuTapis */
/** Les actions et les réglages des réglettes : les signatures de ces membres (le « this » des parties).
 *  @typedef {{ajouter(valeur: number, pioche: HTMLElement): void,
 *    voler(numero: number, origine: Element | null | undefined, elan?: number): void,
 *    montrer(numero: number): void,
 *    combler(x: number, y: number, valeur: number): void,
 *    escalier(): void,
 *    comparer(): void,
 *    reglerVue(modification: (reglages: PreferencesDeReglettes) => void): void,
 *    options(tiroir: HTMLElement): void,
 *    actions(): import("./manipuler.js").ActionDOutil[]}} MembresDesActions */

/** Membres de Reglettes ; « satisfies » donne à « this » les réglettes entières. */
Reglettes.declarerPartie(
  /** @type {MembresDesActions} */ (
    /** @satisfies {MembresDesActions & ThisType<ReglettesEntieres>} */ ({
      /** ---------- gestes ---------- */
      /** un clic sur la boîte : au bout du dernier train s'il reste de la place, sinon la première place libre en dessous */
      ajouter(valeur, pioche) {
        const reglages = this.lireReglages(),
          trains = this.trains(reglages),
          geometrie = this.geometrie;
        if (!geometrie) return;
        let placeChoisie = null;
        if (trains.length) {
          const dernier = trains.reduce((precedent, train) =>
              train.y > precedent.y || (train.y === precedent.y && train.x > precedent.x) ? train : precedent
            ),
            x = dernier.x + dernier.longueur;
          if (
            x + valeur <= geometrie.colonnes &&
            !reglages.reglettes.some(
              reglette => reglette.y === dernier.y && reglette.x < x + valeur && x < reglette.x + reglette.longueur
            )
          )
            placeChoisie = { x, y: dernier.y };
          else placeChoisie = this.premiere(valeur, dernier.y + 1) || this.premiere(valeur);
        } else placeChoisie = { x: 0, y: 0 };
        if (!placeChoisie) {
          Physique.secouer(pioche);
          return toast("Le tapis est plein : rangez des réglettes dans la boîte.", "warn");
        }
        const numero = this.numeroMax() + 1;
        this.regler(reglagesAModifier => {
          reglagesAModifier.reglettes.push({ numero, longueur: valeur, x: placeChoisie.x, y: placeChoisie.y });
        });
        if (!Mouv.reduit()) this.cachees.add(numero);
        this.disposer({ flip: true });
        Manipuler.acts("reglettes");
        this.voler(numero, pioche);
      },
      /** faire voler une réglette déjà posée (« numero ») depuis un élément de la boîte jusqu'à sa place */
      voler(numero, origine, elan = -650) {
        const plan = this.plan(),
          posee = plan?.querySelector(`.reglette[data-numero="${numero}"]`),
          reglette = this.lireReglages().reglettes.find(candidate => candidate.numero === numero);
        const montrer = () => this.atterrir([numero]);
        if (!posee || !reglette || Mouv.reduit() || !origine?.isConnected) return montrer();
        const cadre = origine.getBoundingClientRect(),
          unite = /** @type {GeometrieDuTapis} */ (this.geometrie).unite,
          echelle = Math.min(1, cadre.width / (reglette.longueur * unite));
        const vol = this.creerVol({
          pieces: [{ longueur: reglette.longueur, dx: 0 }],
          priseX: (reglette.longueur * unite) / 2,
          priseY: unite / 2,
          x: 0,
          y: 0,
          echelle: echelle,
          numeros: [numero],
        });
        [vol.ressortX.x, vol.ressortY.x] = this.coin(vol, cadre.left, cadre.top, echelle);
        vol.ressortY.vitesse = elan;
        vol.ressortX.vitesse = 120;
        const [ecranX, ecranY] = this.ecran(reglette.x, reglette.y);
        this.cibler(vol, ecranX - 1, ecranY - 1.5, 1);
        this.poser(vol);
        vol.fin = montrer;
        this.dessinerVol(vol);
        Physique.animer(vol.simulation);
      },
      /** nombre caché : un clic le montre un instant */
      montrer(numero) {
        // la réglette garde sur elle la minuterie qui recache son nombre
        const posee = /** @type {?(HTMLElement & {_rgT?: ReturnType<typeof setTimeout>})} */ (
          this.plan()?.querySelector(`.reglette[data-numero="${numero}"]`)
        );
        if (!posee) return;
        clearTimeout(posee._rgT);
        posee.classList.add("montre");
        posee._rgT = setTimeout(() => posee.classList.remove("montre"), 1600);
        if (!Mouv.reduit())
          posee.animate(
            [{ transform: "none" }, { transform: "translateY(-8%) scale(1.04)", offset: 0.4 }, { transform: "none" }],
            { duration: 340, easing: "ease-out" }
          );
      },
      /** un clic sur un écart : la réglette qui le comble arrive de la boîte (10 au plus) */
      combler(x, y, valeur) {
        const longueur = Math.min(10, valeur),
          reglages = this.lireReglages();
        if (
          reglages.reglettes.some(
            reglette => reglette.y === y && reglette.x < x + longueur && x < reglette.x + reglette.longueur
          )
        )
          return;
        const numero = this.numeroMax() + 1;
        this.regler(reglagesAModifier => {
          reglagesAModifier.reglettes.push({ numero, longueur, x, y });
        });
        if (!Mouv.reduit()) this.cachees.add(numero);
        this.disposer({ flip: true });
        Manipuler.acts("reglettes");
        const boite = Manipuler.trouver("reglettes", ".boiteDeReglettes");
        this.voler(numero, boite?.querySelector(`.piocheDeReglettes[data-valeur="${longueur}"]`) || boite);
      },
      /** l'escalier : les réglettes de la boîte, sous ce qui est déjà posé, tombent l'une après l'autre */
      escalier() {
        const reglages = this.lireReglages(),
          gamme = reglages.gamme,
          rangeeSous = reglages.reglettes.length ? Math.max(...reglages.reglettes.map(reglette => reglette.y)) + 2 : 0;
        if (rangeeSous + gamme - 1 > REGLETTES.rangeeMax) {
          Physique.secouer(Manipuler.trouver("reglettes", ".boiteDeReglettes"));
          return toast("Plus de place sous les réglettes : rangez-en dans la boîte (corbeille).", "warn");
        }
        const premierNumero = this.numeroMax(),
          numeros = Array.from({ length: gamme }, (_, i) => premierNumero + 1 + i);
        this.regler(reglagesAModifier => {
          numeros.forEach((numero, i) =>
            reglagesAModifier.reglettes.push({ numero, longueur: i + 1, x: 0, y: rangeeSous + i })
          );
        });
        if (!Mouv.reduit()) numeros.forEach(numero => this.cachees.add(numero));
        this.disposer({ flip: true });
        Manipuler.acts("reglettes");
        const boite = Manipuler.trouver("reglettes", ".boiteDeReglettes");
        numeros.forEach((numero, i) =>
          setTimeout(
            () => {
              if (this.cachees.has(numero))
                this.voler(numero, boite?.querySelector(`.piocheDeReglettes[data-valeur="${i + 1}"]`) || boite, -520);
            },
            Mouv.reduit() ? 0 : i * 95
          )
        );
      },
      /** Comparer : chaque rangée se tasse à gauche ; les écarts au plus long train apparaissent */
      comparer() {
        const actif = !this.lireReglages().comparer;
        this.regler(manip => {
          manip.comparer = actif;
          if (!actif) return;
          const rangs = /** @type {Map<number, Reglette[]>} */ (new Map());
          manip.reglettes.forEach(reglette => {
            if (!rangs.has(reglette.y)) rangs.set(reglette.y, []);
            /** @type {Reglette[]} */ (rangs.get(reglette.y)).push(reglette);
          });
          rangs.forEach(rangee => {
            rangee.sort((premier, second) => premier.x - second.x);
            let x = 0;
            rangee.forEach(reglette => {
              reglette.x = x;
              x += reglette.longueur;
            });
          });
        });
        this.disposer({ flip: true, parRang: true });
        Manipuler.acts("reglettes");
      },
      /** Modifie les réglages de la vue (« modification » reçoit leur objet) et redessine. */
      reglerVue(modification) {
        this.regler(modification);
        Manipuler.barre("reglettes");
        this.boite();
        this.disposer({ flip: true });
      },
      /** Les boutons d'options : « options » donne les réglages ; un clic change l'un d'eux. */
      options(options) {
        const reglages = this.lireReglages(),
          // un bouton d'option : son code, allumé ou non, son libellé et son infobulle
          bouton = (
            /** @type {string} */ code,
            /** @type {boolean} */ actif,
            /** @type {string} */ label,
            /** @type {string} */ title
          ) =>
            html`<button type="button" class="btn${actif ? " on" : ""}" data-rgo="${code}" aria-pressed="${String(actif)}" title="${title}">${label}</button>`;
        // les boutons : la boîte (1 à 5 ou 1 à 10), puis ce qu'on voit
        options.insertAdjacentHTML(
          "beforeend",
          html`<span class="numerationGroupeReglage"><span class="libelleReglage">Boîte</span><span class="boutonsSegmentes"><button class="btn${reglages.gamme === 5 ? " on" : ""}" data-rgg="5"
        title="Les réglettes de 1 à 5 (pour commencer)">1 à 5</button><button class="btn${reglages.gamme === 10 ? " on" : ""}" data-rgg="10" title="Les dix réglettes">1 à 10</button></span></span>
      <span class="numerationGroupeReglage reglettesVoir"><span class="libelleReglage">Voir</span>${bouton(
        "afficherNombres",
        reglages.afficherNombres,
        "Nombres",
        "Le nombre écrit sur chaque réglette (caché : un clic sur une réglette le montre un instant)"
      )}${bouton("unites", reglages.unites, "Unités", "Marquer les unités sur les réglettes (aide au comptage)")}\
${bouton("quad", reglages.quad, "Quadrillage", "Le quadrillage du tapis, une case par unité")}${bouton(
            "regle",
            reglages.regle,
            "Règle",
            "Une règle graduée sous le tapis, de 0 au bord : un train parti de 0 y montre sa longueur"
          )}</span>`
        );
        // un clic change le réglage et redessine
        options.querySelectorAll("[data-rgg]").forEach(
          element =>
            (element.onclick = () =>
              this.reglerVue(manip => {
                manip.gamme = /** @type {5 | 10} */ (+(/** @type {string} */ (element.dataset.rgg)));
              }))
        );
        options.querySelectorAll("[data-rgo]").forEach(
          element =>
            (element.onclick = () => {
              const option = /** @type {"afficherNombres" | "unites" | "quad" | "regle"} */ (element.dataset.rgo);
              this.reglerVue(manip => {
                manip[option] = !manip[option];
              });
            })
        );
      },
      /** Les actions de la capsule : ajouter, ranger, comparer, tout enlever… */
      actions() {
        const reglages = this.lireReglages(),
          // les boutons de la capsule, dans l'ordre : Escalier, Comparer, Écrire les calculs
          /** @type {{id: string, icone: string, nom: string, prim?: boolean, title: string, on?: boolean, faire: () => void}[]} */
          boutons = [
            {
              id: "rgEsc",
              icone: "escalier",
              nom: "Escalier",
              prim: true,
              title: "Les réglettes de la boîte, de la plus petite à la plus grande",
              faire: () => this.escalier(),
            },
            {
              id: "rgCmp",
              icone: "comparer",
              nom: "Comparer",
              title: reglages.comparer
                ? "Ne plus montrer les écarts"
                : "Tasser chaque rangée à gauche et montrer l'écart avec le plus long train (un clic sur l'écart : la réglette qui le comble)",
              on: reglages.comparer,
              faire: () => this.comparer(),
            },
            {
              id: "calculDeTrain",
              icone: "operations",
              nom: reglages.calc ? "Cacher les calculs" : "Écrire les calculs",
              title: "5 + 2 = 7 au bout de chaque train",
              on: reglages.calc,
              faire: () =>
                this.reglerVue(manip => {
                  manip.calc = !manip.calc;
                }),
            },
          ];
        // le bouton « Écrire » (surcouche du tableau) n'existe qu'en mode TBI
        if (ModeTBI.actif())
          boutons.push({
            id: "rgEcr",
            icone: "stylo",
            nom: "Écrire",
            title: "Écrire par-dessus les réglettes (surcouche du mode TBI)",
            faire: () => Surcouche.ouvrir(),
          });
        return boutons;
      },
    })
  )
);
