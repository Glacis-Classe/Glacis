/* Réglettes Cuisenaire, Les réglettes en vol : prise, glissement du bout du doigt, visée, lâcher, rangement, atterrissage.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/physique.js, coeur/page.js, coeur/messages.js et
     manipuler.js ; employé par outils/reglettes.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie les réglages des réglettes par
     Reglettes.lireReglages et Reglettes.regler (section « manipuler » des préférences).
   Accroches : ajoute ses membres à Reglettes par Reglettes.declarerPartie.
   Pourquoi ainsi : sorti de reglettes.js pour tenir sous 400 lignes ; une partie ajoute des membres à l'objet, elle
     n'en remplace aucun. */

import { Mouv } from "../coeur/animations.js";
import { toast } from "../coeur/messages.js";
import { el, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";
import { inclinaisonDuVol, volAuRepos } from "./reglettes-calculs.js";
import { Reglettes, REGLETTES } from "./reglettes.js";

/** @typedef {import("./reglettes.js").ReglettesEntieres} ReglettesEntieres */
/** @typedef {import("./reglettes.js").PreferencesDeReglettes} PreferencesDeReglettes */
/** @typedef {import("./reglettes.js").Reglette} Reglette */
/** @typedef {import("./reglettes-calculs.js").Ressort} Ressort */
/** @typedef {import("./reglettes-calculs.js").GeometrieDuTapis} GeometrieDuTapis */
/** Une réglette d'un vol : sa longueur et son écart, en cases, à la première (dx).
 *  @typedef {{longueur: number, dx: number}} PieceEnVol */
/** Ce qu'on saisit : des réglettes du tapis (leurs numéros), ou une réglette neuve de la boîte.
 *  @typedef {{numeros: number[], longueur?: undefined, pioche?: undefined} | {numeros?: undefined, longueur: number, pioche: HTMLElement}} SourceDeGlisse */
/** Un vol : la copie qui bouge, ses réglettes, leur longueur totale et la taille d'une case, l'endroit où on la
 *  tient (priseX, priseY), leurs numéros si elles sont déjà au tapis (numeros), ses quatre ressorts, sa simulation, et ce
 *  qu'il faut faire à l'arrivée (fin). « sortiDeLaBoite » : une réglette neuve a quitté la boîte.
 *  @typedef {{element: HTMLElement, pieces: PieceEnVol[], longueur: number, unite: number, priseX: number, priseY: number,
 *    numeros: number[] | null, mode: "glisse" | "pose" | "retour", instantDepart: number, fin: (() => void) | null,
 *    ressortX: Ressort, ressortY: Ressort, ressortEchelle: Ressort, ressortRotation: Ressort,
 *    simulation: import("../coeur/physique.js").Simulation, sortiDeLaBoite?: boolean}} VolDeReglettes */
/** Les réglettes en vol : les signatures de ces membres (le « this » des parties).
 *  @typedef {{place(longueur: number, versX: number, versY: number, ignorees?: number[]): {x: number, y: number} | null,
 *    premiere(longueur: number, rangeeDepart?: number): {x: number, y: number} | null,
 *    ecran(x: number, y: number): [number, number],
 *    creerVol(depart: {pieces: PieceEnVol[], priseX: number, priseY: number, x: number, y: number, echelle?: number,
 *      numeros?: number[] | null}): VolDeReglettes,
 *    cibler(vol: VolDeReglettes, x: number, y: number, echelle?: number): void,
 *    poser(vol: VolDeReglettes): void,
 *    coin(vol: VolDeReglettes, gauche: number, haut: number, echelle: number): [number, number],
 *    dessinerVol(vol: VolDeReglettes): void,
 *    terminer(vol: VolDeReglettes): void,
 *    saisir(evenement: PointerEvent, source: SourceDeGlisse): void,
 *    partir(source: SourceDeGlisse, departX: number, departY: number): boolean,
 *    suivre(ecranX: number, ecranY: number): void,
 *    dansPlan(ecranX: number, ecranY: number): boolean,
 *    viser(vol: VolDeReglettes, ecranX: number, ecranY: number): {x: number, y: number} | null,
 *    fantome(cible: {x: number, y: number} | null, vol: VolDeReglettes): void,
 *    lacher(ecranX: number | null, ecranY: number): void}} MembresDesVols */

/** Membres de Reglettes ; « satisfies » donne à « this » les réglettes entières. */
Reglettes.declarerPartie(
  /** @type {MembresDesVols} */ (
    /** @satisfies {MembresDesVols & ThisType<ReglettesEntieres>} */ ({
      /** ---------- places ---------- */
      /** une place libre pour une longueur longueur, la plus proche de (fx, fy) (en unités, bout gauche) : aimantée au bout
     d'une réglette de la rangée, sinon la case la plus proche ; prise : la place libre la plus proche (rangée, puis voisines) */
      place(longueur, versX, versY, ignorees = []) {
        const reglages = this.lireReglages(),
          geometrie = this.geometrie;
        if (!geometrie) return null;
        const autres = reglages.reglettes.filter(reglette => !ignorees.includes(reglette.numero));
        /** Vrai quand la réglette de longueur « longueur » tient à la case (x, y) sans en recouvrir une autre. */
        const libre = (/** @type {number} */ x, /** @type {number} */ y) =>
          x >= 0 &&
          x + longueur <= geometrie.colonnes &&
          y >= 0 &&
          y < geometrie.rangees &&
          !autres.some(reglette => reglette.y === y && reglette.x < x + longueur && x < reglette.x + reglette.longueur);
        const y = Math.max(0, Math.min(geometrie.rangees - 1, Math.round(versY)));
        let x = Math.round(versX),
          ecartMin = REGLETTES.aimant;
        autres
          .filter(reglette => reglette.y === y)
          .forEach(reglette => {
            for (const bout of [reglette.x + reglette.longueur, reglette.x - longueur]) {
              const ecart = Math.abs(bout - versX);
              if (ecart < ecartMin) {
                ecartMin = ecart;
                x = bout;
              }
            }
          });
        x = Math.max(0, Math.min(geometrie.colonnes - longueur, x));
        const sens = versX >= x ? [1, -1] : [-1, 1];
        for (const decalageDeRangee of [0, 1, -1, 2, -2])
          for (let decalage = 0; decalage <= 5; decalage++)
            for (const signe of sens) {
              const xEssai = Math.max(0, Math.min(geometrie.colonnes - longueur, x + signe * decalage));
              if (libre(xEssai, y + decalageDeRangee)) return { x: xEssai, y: y + decalageDeRangee };
            }
        return null;
      },
      /** la première place libre en lisant le tapis (rangée après rangée) */
      premiere(longueur, rangeeDepart = 0) {
        const geometrie = this.geometrie,
          reglages = this.lireReglages();
        if (!geometrie) return null;
        for (let y = rangeeDepart; y <= REGLETTES.rangeeMax; y++)
          for (let x = 0; x + longueur <= geometrie.colonnes; x++)
            if (
              !reglages.reglettes.some(
                reglette => reglette.y === y && reglette.x < x + longueur && x < reglette.x + reglette.longueur
              )
            )
              return { x, y };
        return null;
      },
      /** coordonnées d'écran du bout gauche de la case (x, y) */
      ecran(x, y) {
        // on ne place des réglettes que sur un tapis dessiné : sa page et sa géométrie sont là
        const cadre = /** @type {HTMLElement} */ (this.plan()).getBoundingClientRect(),
          geometrie = /** @type {GeometrieDuTapis} */ (this.geometrie);
        return [
          cadre.left + geometrie.origineX + x * geometrie.unite + 1,
          cadre.top + geometrie.origineY + y * geometrie.unite + 1.5,
        ];
      },
      /** ---------- objets en vol : quatre ressorts amortis (position x et y, taille, inclinaison), simulation menée par la
     boucle d'images commune (Physique.animer) ---------- */
      creerVol({ pieces, priseX, priseY, x, y, echelle = 1, numeros = null }) {
        const unite = /** @type {GeometrieDuTapis} */ (this.geometrie).unite,
          longueur = Math.max(0, ...pieces.map(morceau => morceau.dx + morceau.longueur)),
          reglages = this.lireReglages();
        const copie = el(
          "div",
          {
            class: "reglettesCopieFlottante",
            "aria-hidden": "true",
          },
          html`${pieces.map(morceau =>
            this.pieceHtml(
              morceau.longueur,
              "",
              "",
              `left:${morceau.dx * unite + 1}px;top:1.5px;width:${morceau.longueur * unite - 2}px`
            )
          )}`
        );
        copie.classList.toggle("avecNombres", reglages.afficherNombres);
        copie.classList.toggle("unites", reglages.unites);
        Object.assign(copie.style, {
          width: longueur * unite + "px",
          height: unite + "px",
          transformOrigin: `${priseX}px ${priseY}px`,
        });
        copie.style.setProperty("--u", unite + "px");
        document.body.append(copie);
        /** @type {VolDeReglettes} */
        const vol = {
          element: copie,
          pieces,
          longueur,
          unite,
          priseX,
          priseY,
          numeros,
          mode: "glisse",
          instantDepart: performance.now(),
          fin: null,
          ressortX: Physique.oscillateur({ k: 38, zeta: 0.9, x }),
          ressortY: Physique.oscillateur({ k: 38, zeta: 0.9, x: y }),
          ressortEchelle: Physique.oscillateur({ k: 26, zeta: 0.55, x: echelle }),
          ressortRotation: Physique.oscillateur({ k: 14, zeta: 0.5 }),
          // la simulation agit sur le vol, et ne tourne qu'une fois celui-ci construit (Physique.animer)
          simulation: {
            /** Un pas de la simulation : les ressorts avancent de « duree » secondes. */
            pas: duree => {
              vol.ressortX.pas(duree);
              vol.ressortY.pas(duree);
              vol.ressortEchelle.pas(duree);
              vol.ressortRotation.cible = inclinaisonDuVol(vol);
              vol.ressortRotation.pas(duree);
            },
            dessiner: () => this.dessinerVol(vol),
            repos: () => vol.mode !== "glisse" && (volAuRepos(vol) || performance.now() - vol.instantDepart > 1400),
            /* posé (fin du vol, ou mouvements réduits) : un vol qui n'est plus tenu se termine */
            figer: () => {
              vol.ressortX.figer();
              vol.ressortY.figer();
              vol.ressortEchelle.figer();
              vol.ressortRotation.cible = 0;
              vol.ressortRotation.figer();
              if (vol.mode !== "glisse") queueMicrotask(() => this.terminer(vol));
            },
            vivant: () => vol.element.isConnected,
          },
        };
        this.cibler(vol, x, y, echelle);
        this.vols.add(vol);
        this.dessinerVol(vol);
        return vol;
      },
      /** Change la position (et la taille) visées par le vol. */
      cibler(vol, x, y, echelle) {
        vol.ressortX.cible = x;
        vol.ressortY.cible = y;
        if (echelle != null) vol.ressortEchelle.cible = echelle;
      },
      /** lâché : un ressort un peu plus souple qui dépasse légèrement sa place */
      poser(vol) {
        vol.mode = "pose";
        vol.instantDepart = performance.now();
        for (const ressort of [vol.ressortX, vol.ressortY]) {
          ressort.k = 19;
          ressort.zeta = 0.64;
        }
      },
      /** position du coin haut gauche pour que, à la taille sc, l'objet commence en (l, t) */
      coin(vol, gauche, haut, echelle) {
        return [gauche - vol.priseX * (1 - echelle), haut - vol.priseY * (1 - echelle)];
      },
      dessinerVol(vol) {
        vol.element.style.transform = `translate(${vol.ressortX.x}px, ${vol.ressortY.x}px) rotate(${vol.ressortRotation.x}rad) scale(${vol.ressortEchelle.x})`;
        vol.element.classList.toggle("haut", vol.mode === "glisse");
      },
      /** fin d'un vol : l'objet disparaît, ce qu'il représentait se montre (ou est rangé) */
      terminer(vol) {
        if (!this.vols.delete(vol)) return;
        Physique.arreter(vol.simulation);
        vol.element.remove();
        if (this.prise === vol) this.prise = null;
        vol.fin?.();
      },
      /** ---------- glisser-déposer ---------- */
      saisir(evenement, source) {
        if (evenement.button > 0) return;
        evenement.preventDefault();
        const departX = evenement.clientX,
          departY = evenement.clientY,
          departT = performance.now();
        let parti = false;
        /** Pendant le geste : la souris a-t-elle assez bougé pour que le glissement commence ? */
        const bouge = (/** @type {PointerEvent} */ geste) => {
          if (!parti && Math.hypot(geste.clientX - departX, geste.clientY - departY) < 6) return;
          if (!parti) {
            parti = true;
            if (!this.partir(source, departX, departY)) return finir();
          }
          this.suivre(geste.clientX, geste.clientY);
        };
        /** Le glissement commence : les réglettes se cachent du tapis et un vol les remplace. */
        const finir = () => {
          removeEventListener("pointermove", bouge);
          removeEventListener("pointerup", fin);
          removeEventListener("pointercancel", fin);
        };
        /** Fin du geste : un simple clic envoie la réglette ; sinon le vol est lâché. */
        const fin = (/** @type {PointerEvent} */ geste) => {
          finir();
          if (!parti) {
            if (geste.type === "pointerup" && performance.now() - departT < 600) {
              if (source.numeros) this.montrer(source.numeros[0]);
              else this.ajouter(source.longueur, source.pioche);
            }
            return;
          }
          if (this.prise) this.lacher(geste.type === "pointerup" ? geste.clientX : null, geste.clientY);
        };
        addEventListener("pointermove", bouge);
        addEventListener("pointerup", fin);
        addEventListener("pointercancel", fin);
      },
      /** Commence un vol depuis un point de l'écran : la réglette de la boîte, ou celles du tapis désignées par «
       *  source ». */
      partir(source, departX, departY) {
        // un seul vol à la fois : le précédent est terminé d'abord
        if (this.prise) this.terminer(this.prise);
        const reglages = this.lireReglages(),
          geometrie = this.geometrie,
          plan = this.plan();
        if (!geometrie || !plan) return false;
        /** @type {VolDeReglettes} */
        let vol;
        // on prend sur le tapis une réglette ou tout un train : rangées de gauche à droite, chacune avec son écart à la première
        if (source.numeros) {
          const choisies = /** @type {Reglette[]} */ (
            source.numeros.map(cle => reglages.reglettes.find(reglette => reglette.numero === cle)).filter(Boolean)
          ).sort((premier, second) => premier.x - second.x);
          if (!choisies.length) return false;
          const [ecranX, ecranY] = this.ecran(choisies[0].x, choisies[0].y);
          vol = this.creerVol({
            pieces: choisies.map(reglette => ({ longueur: reglette.longueur, dx: reglette.x - choisies[0].x })),
            priseX: departX - ecranX + 1,
            priseY: departY - ecranY + 1.5,
            x: ecranX - 1,
            y: ecranY - 1.5,
            numeros: choisies.map(reglette => reglette.numero),
          });
          // pendant le vol, les réglettes prises sont cachées sur le tapis (« pris »)
          /** @type {number[]} */ (vol.numeros).forEach(cle => {
            this.cachees.add(cle);
            plan.querySelector(`.reglette[data-numero="${cle}"]`)?.classList.add("tenuEnMain");
          });
          // la poignée de cette rangée et tous les calculs du tapis sont cachés aussi
          plan.querySelectorAll(".poigneeDeTrain, .calculDeTrain").forEach(element => {
            if (
              +(/** @type {string} */ (element.dataset.rangee)) === choisies[0].y ||
              element.classList.contains("calculDeTrain")
            )
              element.classList.add("tenuEnMain");
          });
        } else {
          // on prend une réglette neuve dans la boîte : le vol part à l'échelle de la boîte (au plus 1), et la boîte fait un petit pincement
          const cadre = source.pioche.getBoundingClientRect(),
            echelle = Math.min(1, cadre.width / (source.longueur * geometrie.unite));
          const prisX = (departX - cadre.left) / echelle,
            prisY = (departY - cadre.top) / echelle;
          vol = this.creerVol({
            pieces: [{ longueur: source.longueur, dx: 0 }],
            priseX: prisX,
            priseY: prisY,
            x: departX - prisX,
            y: departY - prisY,
            echelle: echelle,
          });
          source.pioche.animate?.([{ scale: "1" }, { scale: ".92" }, { scale: "1" }], { duration: 220 });
        }
        // la réglette tenue grossit un peu, sauf avec les mouvements réduits
        vol.ressortEchelle.cible = Mouv.reduit() ? 1 : 1.06;
        this.prise = vol;
        Physique.animer(vol.simulation);
        return true;
      },
      /** la réglette suit le doigt ; la silhouette montre sa place ; la boîte s'éclaire si on va l'y ranger */
      suivre(ecranX, ecranY) {
        const vol = this.prise;
        if (!vol) return;
        this.cibler(vol, ecranX - vol.priseX, ecranY - vol.priseY);
        Physique.animer(vol.simulation); // mouvements réduits : posée tout de suite sous le doigt
        const cible = this.viser(vol, ecranX, ecranY);
        this.fantome(cible, vol);
        /* la boîte s'éclaire si on va y ranger la réglette (prise sur le tapis, ou sortie de la boîte puis revenue) */
        const surBoite = !!document.elementFromPoint(ecranX, ecranY)?.closest?.(".boiteDeReglettes");
        if (!surBoite) vol.sortiDeLaBoite = true;
        Manipuler.trouver("reglettes", ".boiteDeReglettes")?.classList.toggle(
          "cibleDuGlisser",
          !cible && surBoite && !!(vol.numeros || vol.sortiDeLaBoite)
        );
      },
      /** Vrai si ce point de l'écran est sur le tapis. */
      dansPlan(ecranX, ecranY) {
        const cadre = this.plan()?.getBoundingClientRect();
        return (
          !!cadre && ecranX >= cadre.left && ecranX <= cadre.right && ecranY >= cadre.top && ecranY <= cadre.bottom
        );
      },
      /** place visée : le doigt est sur le tapis */
      viser(vol, ecranX, ecranY) {
        const plan = this.plan(),
          geometrie = this.geometrie;
        if (!plan || !geometrie || !this.dansPlan(ecranX, ecranY)) return null;
        const cadre = plan.getBoundingClientRect();
        return this.place(
          vol.longueur,
          (ecranX - vol.priseX - cadre.left - geometrie.origineX) / geometrie.unite,
          (ecranY - vol.priseY - cadre.top - geometrie.origineY) / geometrie.unite,
          vol.numeros || []
        );
      },
      /** Montre (ou cache) le fantôme de la place visée. */
      fantome(cible, vol) {
        const fantomeEl = Manipuler.trouver("reglettes", ".fantomeDeReglette");
        if (!fantomeEl) return;
        if (!cible) {
          fantomeEl.classList.remove("on");
          return;
        }
        const geometrie = /** @type {GeometrieDuTapis} */ (this.geometrie),
          x = geometrie.origineX + cible.x * geometrie.unite + 1,
          y = geometrie.origineY + cible.y * geometrie.unite + 1.5,
          w = vol.longueur * geometrie.unite - 2,
          neuf = !fantomeEl.classList.contains("on");
        fantomeEl.style.setProperty("--rc", REGLETTES.couleur[vol.pieces[0].longueur]);
        if (neuf) fantomeEl.style.transition = "none";
        Object.assign(fantomeEl.style, { translate: `${x}px ${y}px`, width: w + "px" });
        if (neuf) {
          void fantomeEl.offsetWidth;
          fantomeEl.style.transition = "";
        }
        fantomeEl.classList.add("on");
      },
      /** Le vol est lâché : il se pose sur la place visée, sinon il retourne dans la boîte. */
      lacher(ecranX, ecranY) {
        const vol = this.prise;
        if (!vol) return;
        const cible = ecranX == null ? null : this.viser(vol, ecranX, ecranY),
          boite = Manipuler.trouver("reglettes", ".boiteDeReglettes");
        boite?.classList.remove("cibleDuGlisser");
        this.fantome(null, vol);
        this.poser(vol);
        if (!vol.numeros && !cible) vol.mode = "retour";
        this.prise = null;
        if (!cible && vol.numeros && ecranX != null && this.dansPlan(ecranX, ecranY)) {
          /* sur le tapis mais sans place libre à cet endroit : elle revient où elle était */
          const reglages = this.lireReglages(),
            reglette = reglages.reglettes.find(
              candidate => candidate.numero === /** @type {number[]} */ (vol.numeros)[0]
            );
          if (reglette) {
            const [ecranX, ecranY] = this.ecran(reglette.x, reglette.y),
              echelle = /** @type {GeometrieDuTapis} */ (this.geometrie).unite / vol.unite,
              numeros = /** @type {number[]} */ (vol.numeros);
            this.cibler(vol, ...this.coin(vol, ecranX - 1, ecranY - 1.5, echelle), echelle);
            // à l'arrivée, les réglettes se posent et la première se secoue
            vol.fin = () => {
              this.atterrir(numeros);
              Physique.secouer(
                /** @type {Element | null} */ (this.plan()?.querySelector(`.reglette[data-numero="${numeros[0]}"]`)),
                {
                  amplitude: 6,
                }
              );
            };
            toast("Pas de place libre à cet endroit.", "warn");
            Physique.animer(vol.simulation);
            return;
          }
        }
        if (cible) {
          const numeros = vol.numeros || vol.pieces.map((_, i) => this.numeroMax() + 1 + i);
          this.regler(reglages => {
            reglages.reglettes = reglages.reglettes.filter(reglette => !numeros.includes(reglette.numero));
            vol.pieces.forEach((morceau, i) =>
              reglages.reglettes.push({
                numero: numeros[i],
                longueur: morceau.longueur,
                x: cible.x + morceau.dx,
                y: cible.y,
              })
            );
          });
          vol.numeros = numeros;
          numeros.forEach(numero => this.cachees.add(numero));
          this.disposer({ flip: true });
          Manipuler.acts("reglettes");
          const [ecranX, ecranY] = this.ecran(cible.x, cible.y),
            echelle = /** @type {GeometrieDuTapis} */ (this.geometrie).unite / vol.unite;
          this.cibler(vol, ...this.coin(vol, ecranX - 1, ecranY - 1.5, echelle), echelle);
          vol.fin = () => this.atterrir(numeros);
        } else if (vol.numeros) {
          /* lâchée hors du tapis ou sur la boîte : rangée */
          const numeros = vol.numeros;
          this.regler(reglages => {
            reglages.reglettes = reglages.reglettes.filter(reglette => !numeros.includes(reglette.numero));
          });
          numeros.forEach(numero => this.cachees.delete(numero));
          this.disposer({ flip: true });
          Manipuler.acts("reglettes");
          vol.mode = "retour";
          this.ranger(vol);
        } else this.ranger(vol);
        Physique.animer(vol.simulation);
      },
    })
  )
);
