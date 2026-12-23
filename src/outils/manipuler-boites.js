/* Outils à manipuler, Boîtes de 10 : le dessin des boîtes et de la réserve, les jetons qu'on glisse, le total, les réglages et les actions.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/page.js, coeur/panneaux.js, coeur/physique.js et
     manipuler.js ; employé par outils/manipuler.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie la section « manipuler » des préférences par
     Manipuler.lireReglages et Manipuler.regler.
   Accroches : ajoute ses membres à Boites10 par Boites10.declarerPartie.
   Pourquoi ainsi : sorti de manipuler.js (fenêtre commune, glisser-déposer) pour tenir sous 400 lignes ; une partie ajoute
     des membres à l'objet, elle n'en remplace aucun. */

import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { MP_COUL, MP_COUL_NOM } from "./manipuler-reglages.js";
import { Boites10, Manipuler } from "./manipuler.js";

/** @typedef {import("./manipuler.js").Boites10Entier} Boites10Entier */
/** @typedef {import("./manipuler-reglages.js").PreferencesDeBoites} PreferencesDeBoites */
/** D'où vient le jeton qu'on lâche : sa couleur, et sa place d'avant s'il en avait une (parmi les jetons hors des
 *  boîtes, ou la case « k » de la boîte « indiceBoite »).
 *  @typedef {{couleur: number, indiceLibre?: number, indiceBoite?: number, k?: number}} JetonLache */
/** Le dessin, les gestes et les réglages des boîtes : les signatures de ces membres (le « this » des parties).
 *  @typedef {{rendre(fond: ElementDePage & {_mpRo?: ResizeObserver}): void,
 *    taille(fond: HTMLElement): void,
 *    brancher(fond: HTMLElement): void,
 *    dim(): {w: number, h: number},
 *    poser(src: JetonLache, x: number, y: number): boolean,
 *    ajouter(teinte: number, pile: HTMLElement): void,
 *    apres(): void,
 *    tomber(jeton: HTMLElement | null, x: number, y: number, libre?: boolean, vol?: boolean): void,
 *    compte(): number[],
 *    phraseHtml(): string,
 *    options(tiroir: HTMLElement): void,
 *    actions(): import("./manipuler.js").ActionDOutil[]}} MembresDesBoites */

/** « 3 rouges » : le nombre de jetons d'une couleur, son nom accordé */
const jetonsDeCouleur = (/** @type {number} */ nombre, /** @type {number} */ numero) => {
  const nom = MP_COUL_NOM[numero];
  return `${nombre} ${nom}${nombre > 1 && !/s$/.test(nom) ? "s" : ""}`;
};

/** Membres de Boites10 ; « satisfies » donne à « this » les boîtes entières. */
Boites10.declarerPartie(
  /** @type {MembresDesBoites} */ (
    /** @satisfies {MembresDesBoites & ThisType<Boites10Entier>} */ ({
      /** Dessine la fenêtre des boîtes : réserve de jetons, boîtes et total. */
      rendre(fond) {
        const reglages = this.lireReglages();
        const jetonsLibres = reglages.libres.map((jeton, i) =>
          this.jetonHtml(
            jeton.couleur,
            " libre",
            html` data-jeton-libre="${i}"`,
            `;left:${jeton.x * 100}%;top:${jeton.y * 100}%`
          )
        );
        fond.innerHTML = html`<div class="manipulerBoites" data-tour="manipuler.boites">
      <div class="manipulerReserve" role="group" aria-label="Réserve de jetons">${reglages.couleurs.map(
        teinte =>
          html`<button type="button" class="manipulerPile" data-pile-couleur="${teinte}" title="Jeton ${MP_COUL_NOM[teinte]} : le glisser dans une case (un clic : la case libre suivante)"
            aria-label="Jeton ${MP_COUL_NOM[teinte]}">${this.jetonHtml(teinte)}${this.jetonHtml(teinte)}${this.jetonHtml(teinte)}</button>`
      )}
        <span class="manipulerReserveNom">Réserve</span></div>
      <div class="manipulerScene"><div class="manipulerRangeeDeBoites ${reglages.forme}">${reglages.cases.map(
        (rangee, i) =>
          html`<div class="manipulerBoite" data-boite-numero="${i}" role="group" aria-label="Boîte ${i + 1} : ${rangee.filter(teinte => teinte != null).length} \
jetons">${rangee.map((teinte, indice) => this.caseDeBoiteHtml(teinte, i, indice))}</div>`
      )}</div>
        <div class="manipulerTotal${reglages.voir ? "" : " cache"}" aria-live="polite">${reglages.voir ? this.phraseHtml() : ""}</div></div>
      <div class="manipulerLibres">${jetonsLibres}</div>
    </div>`;
        this.taille(fond);
        this.brancher(fond);
        if (!fond._mpRo) {
          fond._mpRo = new ResizeObserver(() => {
            if (fond.isConnected) this.taille(fond);
          });
          fond._mpRo.observe(fond);
        }
      },
      /** taille d'une case : la disposition des boîtes (k par rangée) qui donne les plus grandes cases */
      taille(fond) {
        const scene = $(".manipulerScene", fond),
          conteneur = $(".manipulerRangeeDeBoites", fond);
        if (!scene || !conteneur) return;
        const reglages = this.lireReglages(),
          largeur = scene.clientWidth - 24,
          hauteur = scene.clientHeight - (reglages.voir ? 70 : 24),
          ligne = reglages.forme === "ligne";
        const [largeurCase, hauteurCase] = ligne ? [10 + 1.1, 1 + 0.95] : [2 + 0.95, 5 + 1.1];
        let best = { taille: 0, k: 1 };
        for (let k = 1; k <= reglages.n; k++) {
          const rangees = Math.ceil(reglages.n / k),
            unite = Math.min(largeur / (k * largeurCase), hauteur / (rangees * hauteurCase));
          if (unite > best.taille) best = { taille: unite, k };
        }
        const unite = Math.max(22, Math.min(96, best.taille));
        fond.style.setProperty("--mpC", unite + "px");
        conteneur.style.gridTemplateColumns = `repeat(${best.k}, auto)`;
      },
      /** Branche les glissements : de la réserve vers les boîtes, d'une case à l'autre. */
      brancher(fond) {
        fond.querySelectorAll(".manipulerPile").forEach(
          pioche =>
            (pioche.onpointerdown = evenement => {
              const teinte = +(/** @type {string} */ (pioche.dataset.pileCouleur));
              Manipuler.glisser(evenement, {
                html: this.jetonHtml(teinte),
                ...this.dim(),
                poser: (x, y) => this.poser({ couleur: teinte }, x, y),
                clic: () => this.ajouter(teinte, pioche),
              });
            })
        );
        fond.querySelectorAll(".manipulerCase .manipulerJeton, .manipulerJeton.libre").forEach(
          j =>
            (j.onpointerdown = evenement => {
              const src =
                  j.dataset.jetonLibre != null
                    ? { indiceLibre: +j.dataset.jetonLibre }
                    : {
                        indiceBoite: +(/** @type {string} */ (j.dataset.boiteNumero)),
                        k: +(/** @type {string} */ (j.dataset.caseNumero)),
                      },
                // on ne saisit qu'un jeton posé : sa case n'est pas vide
                teinte = /** @type {number} */ (
                  j.dataset.jetonLibre != null
                    ? this.lireReglages().libres[/** @type {number} */ (src.indiceLibre)].couleur
                    : this.lireReglages().cases[/** @type {number} */ (src.indiceBoite)][/** @type {number} */ (src.k)]
                );
              Manipuler.glisser(evenement, {
                html: this.jetonHtml(teinte),
                ...this.dim(),
                depart: () => j.classList.add("tenuEnMain"),
                annule: () => j.classList.remove("tenuEnMain"),
                poser: (x, y) => this.poser({ couleur: teinte, ...src }, x, y),
              });
            })
        );
      },
      /** La taille (largeur, hauteur) d'un jeton, d'après la taille des cases de la fenêtre. */
      dim() {
        const unite =
          parseFloat(getComputedStyle(Manipuler.fond("boites") || document.body).getPropertyValue("--mpC")) || 48;
        return { w: unite * 0.82, h: unite * 0.82 };
      },
      /** lâcher un jeton en (x, y) : dans une boîte (la case visée si elle est libre, sinon la case libre la plus proche de la
     boîte), dans la réserve (il disparaît), ailleurs sur le tableau (il y reste) ; src : {c} (nouveau), {c, b, k} ou {c, l} */
      poser(src, x, y) {
        // l'élément qui se trouve sous le doigt au moment du lâcher
        // « e » peut manquer (lâché hors de la page) : d'où les « ?. » ; sur une boîte, il est là
        const e = /** @type {Element} */ (Manipuler.sous(x, y)),
          boite = e?.closest?.(".manipulerBoite"),
          zoneBoites = Manipuler.trouver("boites", ".manipulerBoites");
        // un jeton qui vient d'une case ou du tableau est d'abord retiré de sa place d'origine
        const retirer = (/** @type {PreferencesDeBoites} */ reglages) => {
          if (src.indiceLibre != null) reglages.libres.splice(src.indiceLibre, 1);
          else if (src.indiceBoite != null) reglages.cases[src.indiceBoite][/** @type {number} */ (src.k)] = null;
        };
        // lâché sur une boîte : la case visée si elle est libre (ou si c'est la sienne), sinon la case libre la plus proche ; boîte pleine : elle se secoue
        if (boite) {
          const i = +(/** @type {string} */ (boite.dataset.boiteNumero)),
            casesEl = [...boite.querySelectorAll(".manipulerCase")],
            reglages = this.lireReglages();
          const libre = (/** @type {number} */ k) =>
            reglages.cases[i][k] == null || (src.indiceBoite === i && src.k === k);
          let k =
            e.closest(".manipulerCase") &&
            libre(
              +(/** @type {string} */ (/** @type {HTMLElement} */ (e.closest(".manipulerCase")).dataset.caseNumero))
            )
              ? +(/** @type {string} */ (/** @type {HTMLElement} */ (e.closest(".manipulerCase")).dataset.caseNumero))
              : -1;
          if (k < 0) {
            let plusProche = Infinity;
            casesEl.forEach((cel, numero) => {
              if (!libre(numero)) return;
              const cadre = cel.getBoundingClientRect(),
                distance = Math.hypot(cadre.left + cadre.width / 2 - x, cadre.top + cadre.height / 2 - y);
              if (distance < plusProche) {
                plusProche = distance;
                k = numero;
              }
            });
          }
          if (k < 0) {
            Physique.secouer(boite);
            toast("Cette boîte est pleine.", "warn");
            return false;
          }
          this.regler(reglages => {
            retirer(reglages);
            reglages.cases[i][k] = src.couleur;
          });
          this.apres();
          this.tomber(
            Manipuler.trouver(
              "boites",
              `.manipulerBoite[data-boite-numero="${i}"] .manipulerCase[data-case-numero="${k}"] .manipulerJeton`
            ),
            x,
            y
          );
          return true;
        }
        // lâché dans la réserve ou hors de la zone des boîtes : un jeton déjà posé disparaît
        if (!zoneBoites || e?.closest?.(".manipulerReserve") || !zoneBoites.contains(e)) {
          if (src.indiceBoite != null || src.indiceLibre != null) {
            this.regler(retirer);
            this.apres();
          }
          return false;
        }
        // lâché dans la zone des boîtes mais hors d'une boîte : le jeton y reste, à une place gardée en proportion de la zone
        const cadre = zoneBoites.getBoundingClientRect(),
          partX = Math.max(0.01, Math.min(0.99, (x - cadre.left) / cadre.width)),
          partY = Math.max(0.01, Math.min(0.99, (y - cadre.top) / cadre.height));
        let n = 0;
        this.regler(reglages => {
          retirer(reglages);
          reglages.libres.push({ x: partX, y: partY, couleur: src.couleur });
          n = reglages.libres.length - 1;
        });
        this.apres();
        this.tomber(Manipuler.trouver("boites", `.manipulerJeton.libre[data-jeton-libre="${n}"]`), x, y, true);
        return true;
      },
      /** un clic sur une pile : le jeton vole jusqu'à la case libre suivante et y tombe */
      ajouter(teinte, pile) {
        const reglages = this.lireReglages();
        let i = -1,
          k = -1;
        for (let numeroBoite = 0; numeroBoite < reglages.n && i < 0; numeroBoite++) {
          const place = reglages.cases[numeroBoite].findIndex(pastille => pastille == null);
          if (place >= 0) {
            i = numeroBoite;
            k = place;
          }
        }
        if (i < 0) {
          Physique.secouer(Manipuler.trouver("boites", ".manipulerRangeeDeBoites"));
          return toast("Toutes les boîtes sont pleines : ajoutez une boîte (Boîtes +).", "warn");
        }
        const cadre = pile.getBoundingClientRect();
        this.regler(reglages => {
          reglages.cases[i][k] = teinte;
        });
        this.apres();
        this.tomber(
          Manipuler.trouver(
            "boites",
            `.manipulerBoite[data-boite-numero="${i}"] .manipulerCase[data-case-numero="${k}"] .manipulerJeton`
          ),
          cadre.left + cadre.width / 2,
          cadre.top + cadre.height / 2,
          false,
          true
        );
      },
      apres() {
        const fond = Manipuler.fond("boites");
        if (fond) this.rendre(fond);
      },
      /** le jeton arrive de (x, y), monte un peu au-dessus de sa case, y tombe, s'écrase et rebondit ; la case ondule
     (gestes communs : coeur/physique.js) */
      tomber(j, x, y, libre = false, vol = false) {
        if (!j) return;
        Physique.tomber(j, x, y, { vol });
        if (!libre) Physique.accueillir(j.parentElement);
      },
      /** Le total des jetons posés, avec le détail par couleur. */
      compte() {
        const reglages = this.lireReglages(),
          n = Array(MP_COUL.length).fill(0);
        reglages.cases.flat().forEach(pastille => {
          if (pastille != null) n[pastille]++;
        });
        reglages.libres.forEach(j => n[j.couleur]++);
        return n;
      },
      /** « Montrer le nombre » : le total, les boîtes pleines, les couleurs */
      phraseHtml() {
        const reglages = this.lireReglages(),
          n = this.compte(),
          total = n.reduce((somme, nombre) => somme + nombre, 0),
          pleines = reglages.cases.filter(rangee => rangee.every(pastille => pastille != null)).length;
        const dans = reglages.cases.flat().filter(pastille => pastille != null).length,
          seuls = dans - pleines * 10,
          accorder = (/** @type {number} */ k, /** @type {string} */ singulier, /** @type {string} */ pluriel) =>
            `${k} ${k > 1 ? pluriel : singulier}`;
        const parts = [];
        if (pleines)
          parts.push(
            `${accorder(pleines, "boîte pleine", "boîtes pleines")}${seuls ? ` et ${accorder(seuls, "jeton", "jetons")}` : ""}`
          );
        if (reglages.libres.length)
          parts.push(`${accorder(reglages.libres.length, "jeton", "jetons")} hors des boîtes`);
        const detailCouleurs = n
          .map((nombre, numero) => (nombre ? jetonsDeCouleur(nombre, numero) : ""))
          .filter(Boolean);
        const detailDesBoites = parts.length
            ? html`<span class="manipulerTotalDesBoites">${parts.join(" · ")}</span>`
            : "",
          detailDesCouleurs =
            detailCouleurs.length > 1
              ? html`<span class="manipulerTotalDesBoites">${detailCouleurs.join(" et ")}</span>`
              : "";
        return html`<b>${total}</b><span>${total > 1 ? "jetons" : "jeton"}</span>${detailDesBoites}${detailDesCouleurs}`;
      },
      /** Les réglages du tiroir : nombre de boîtes, forme, couleurs des jetons, nombre affiché. */
      options(tiroir) {
        const reglages = this.lireReglages();
        // trois réglages : nombre de boîtes (1 à 10), forme et couleurs des jetons
        tiroir.insertAdjacentHTML(
          "beforeend",
          html`<span class="numerationGroupeReglage"><span class="libelleReglage">Boîtes</span><span class="pasApas"><button type="button" class="boutonPictogramme" id="manipulerBoiteMoins" \
        aria-label="Une boîte \
de moins" title="Une boîte de moins"${reglages.n <= 1 ? html` disabled` : ""}>${svg("moins")}</button><b class="manipulerNombreBoites">${reglages.n}</b><button type="button"
  class="boutonPictogramme" id="manipulerBoitePlus" aria-label="Une boîte de plus" \
  title="Une boîte de plus"${reglages.n >= 10 ? html` disabled` : ""}>${svg("ajouter")}</button></span></span>
      <span class="numerationGroupeReglage"><span class="libelleReglage">Forme</span><span class="boutonsSegmentes"><button class="btn${reglages.forme === "ligne" ? " on" : ""}" data-mpf="ligne"
        title="Une ligne de 10 cases">Ligne de 10</button><button class="btn${reglages.forme === "colonnes" ? " on" : ""}" data-mpf="colonnes" title="Deux colonnes de 5 cases">2 colonnes de \
5</button></span></span>
      <span class="numerationGroupeReglage"><span class="libelleReglage">Jetons</span><span class="manipulerCouleurs">${MP_COUL.map(
        (teinte, i) =>
          html`<button type="button" class="manipulerCouleurJeton${reglages.couleurs.includes(i) ? " on" : ""}" data-mpc="${i}" style="--j:${teinte}"
            aria-pressed="${String(reglages.couleurs.includes(i))}" title="Jetons ${MP_COUL_NOM[i]}s dans la réserve" aria-label="Jetons ${MP_COUL_NOM[i]}s"></button>`
      )}</span></span>`
        );
        // une boîte de moins : les jetons de la boîte retirée disparaissent
        elementExige("#manipulerBoiteMoins", tiroir).onclick = () => {
          this.regler(reglages => {
            reglages.n = Math.max(1, reglages.n - 1);
            reglages.cases = reglages.cases.slice(0, reglages.n);
          });
          Manipuler.barre("boites");
          this.apres();
        };
        // une boîte de plus, dix au plus
        elementExige("#manipulerBoitePlus", tiroir).onclick = () => {
          this.regler(reglages => {
            reglages.n = Math.min(10, reglages.n + 1);
          });
          Manipuler.barre("boites");
          this.apres();
        };
        // forme des boîtes : une ligne de 10 ou deux colonnes de 5
        tiroir.querySelectorAll("[data-mpf]").forEach(
          element =>
            (element.onclick = () => {
              this.regler(
                reglages => (reglages.forme = /** @type {PreferencesDeBoites["forme"]} */ (element.dataset.mpf))
              );
              Manipuler.barre("boites");
              this.apres();
            })
        );
        // un clic ajoute ou retire une couleur de jeton ; il en reste toujours une
        tiroir.querySelectorAll("[data-mpc]").forEach(
          element =>
            (element.onclick = () => {
              const teinte = +(/** @type {string} */ (element.dataset.mpc)),
                liste = this.lireReglages().couleurs;
              if (liste.includes(teinte) && liste.length === 1)
                return toast("Gardez au moins une couleur de jetons.", "warn");
              this.regler(reglages => {
                reglages.couleurs = liste.includes(teinte)
                  ? liste.filter(autre => autre !== teinte)
                  : [...liste, teinte].sort((premier, second) => premier - second);
              });
              Manipuler.barre("boites");
              this.apres();
            })
        );
      },
      /** Les boutons de la capsule : ranger, tout enlever… */
      actions() {
        const voir = this.lireReglages().voir;
        return [
          {
            id: "mpVoir",
            icone: voir ? "cache" : "oeil",
            nom: voir ? "Cacher le nombre" : "Montrer le nombre",
            title: "Cacher ou montrer le nombre de jetons, les boîtes pleines et les couleurs",
            on: voir,
            faire: () => {
              this.regler(reglages => (reglages.voir = !reglages.voir));
              Manipuler.rendre("boites");
            },
          },
        ];
      },
    })
  )
);
