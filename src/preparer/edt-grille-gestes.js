/* Grille horaire de Préparer, les gestes : glisser une activité (vers un autre jour aussi), tirer son bord bas et la
   lâcher (déplacement, durée, changement de colonne ou de voie). Les bandes communes, les activités lâchées l'une sur
   l'autre, les ajouts et le menu des colonnes sont dans edt-grille-bandes.js et edt-grille-ajouts.js.
   Couche : fonctions (preparer/). Membres ajoutés à EdtGrille (EdtGrille.declarerPartie) ; emploie Creneaux
   (journee/glisser-creneaux.js) et l'écriture d'un geste (edt-grille-ecriture.js).
   Données : n'écrit rien elle-même : chaque colonne fournit lire() et ecrire(nv, msg) (preparer/ma-journee.js).
   Accroches : aucune.
   Pourquoi ainsi : un geste est un petit objet (g) qui garde son état du premier appui au lâcher, dont l'activité telle
     qu'on la voit : elle se retrouve dans la liste par son identifiant, jamais par son rang, car la liste a pu changer sur
     un autre poste depuis le dessin (journee/activite-affichee.js) ; chaque geste est un geste d'Annuler. */
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { heureTexte, heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { direQueCelaAChange, rangDeLActiviteAffichee, rangPourUnGeste } from "../journee/activite-affichee.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { ajouterAuClic, lacherSurActivite, reprendreDuFond } from "./edt-grille-ajouts.js";
import { appuyerSurBande } from "./edt-grille-bandes.js";
import { ecrireEnsemble, peutEcrire } from "./edt-grille-ecriture.js";
import { EdtGrille } from "./edt-grille.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").ColonneDeGrille} ColonneDeGrille */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** L'activité sous la souris quand on en lâche une autre dessus : sa carte, sa colonne, l'activité que la carte montre ;
 *  « cote » vrai : sur son tiers droit (en même temps), faux : au milieu (échange).
 *  @typedef {{element: HTMLElement, indexColonne: number, creneau: Creneau, cote: boolean}} Survol */
/** Un geste sur une carte, de l'appui au lâcher : l'activité que la carte montre (rang : le sien parmi les cartes), d'où
 *  elle part (horaires en minutes), où elle arrive (nd : nouveau début, nf : nouvelle fin, cible : la colonne) et ce
 *  qu'elle survole ; colonnes : celles de la grille au moment de l'appui.
 *  @typedef {{mode: "etirer" | "deplacer", carte: HTMLElement, colonnes: ColonneDeGrille[], indexColonne: number,
 *    rang: number, creneau: Creneau,
 *    departX: number, departY: number, haut: number, debut: number, fin: number, bouge: boolean,
 *    bornesPause: {basse: number, haute: number} | null, cible: number, nd: number, nf: number, voie?: string,
 *    sur?: Survol | null}} Geste */
/** Les listes de créneaux après un geste (par numéro de colonne) et l'activité déplacée telle qu'elle y sera.
 *  @typedef {{L: Object<number, Creneau[]>, modele: Creneau}} ListesApresGeste */
/** Les membres que cette partie ajoute à la grille (« this » y est la grille entière).
 *  @typedef {{
 *    appui: (evenement: PointerEvent, corps: HTMLElement) => void,
 *    commencerLeGeste: (evenement: PointerEvent, carte: HTMLElement, haut: number) => Geste | null,
 *    bouger: (geste: Geste, evenement: PointerEvent) => void,
 *    calculerPosition: (geste: Geste, evenement: PointerEvent) => void,
 *    marquerCible: (geste: Geste, evenement: PointerEvent) => void,
 *    deplacerDansLaGrille: (geste: Geste, ecart: number, evenement: PointerEvent) => void,
 *    changerDeVoie: (geste: Geste, jourElement: Element | null, evenement: PointerEvent) => void,
 *    activiteSurvolee: (geste: Geste, evenement: PointerEvent) => Survol | null,
 *    candidat: (geste: Geste) => ListesApresGeste | null,
 *    conflitCandidat: (geste: Geste) => boolean,
 *    decalerSuite: (plan: Creneau[], creneau: Creneau, ancienneFin: number, delta: number) => void,
 *    lacherPause: (geste: Geste) => unknown,
 *    messageDuGeste: (geste: Geste, titre: string) => string,
 *    gesteValable: (geste: Geste) => boolean,
 *    lacher: (geste: Geste, evenement?: PointerEvent) => Promise<unknown>}} MembresDesGestes */

/** Le geste n'a rien changé : mêmes horaires, même colonne, même niveau.
 *  @param {Geste} geste @returns {boolean} */
function rienNaChange(geste) {
  if (geste.nd !== geste.debut || geste.nf !== geste.fin || geste.cible !== geste.indexColonne) return false;
  return !geste.voie || geste.voie === geste.creneau.niveau;
}
/** Les éléments de la page sous un point de l'écran (ce sont tous des éléments HTML ou SVG de Glacis). */
const elementsSousLePoint = (/** @type {number} */ x, /** @type {number} */ y) =>
  /** @type {HTMLElement[]} */ (document.elementsFromPoint(x, y));

EdtGrille.declarerPartie(
  /** @type {MembresDesGestes & ThisType<GrilleEntiere>} */ ({
    /** Appui sur une carte ou sur le fond : prépare le déplacement ou le redimensionnement. */
    appui(evenement, corps) {
      if (evenement.button !== 0 || /** @type {Element} */ (evenement.target).closest(".grillePanneauDeModification"))
        return;
      const bande = /** @type {Element} */ (evenement.target).closest(".grilleBande");
      if (bande) return appuyerSurBande(this, evenement, bande, corps);
      const colonne = /** @type {Element} */ (evenement.target).closest(".grilleJour");
      if (!colonne || colonne.classList.contains("off")) return;
      const carte = /** @type {Element} */ (evenement.target).closest(".grilleCarte"),
        numeroColonne = +(/** @type {string} */ (colonne.dataset.col)),
        haut = corps.getBoundingClientRect().top;
      if (carte?.classList.contains("carteDeFond")) {
        const departX = evenement.clientX,
          departY = evenement.clientY;
        addEventListener(
          "pointerup",
          (/** @type {PointerEvent} */ e) => {
            if (Math.abs(e.clientX - departX) < 6 && Math.abs(e.clientY - departY) < 6)
              reprendreDuFond(this, numeroColonne, +(/** @type {string} */ (carte.dataset.blocIndice)));
          },
          { once: true }
        );
        return;
      }
      if (!carte) {
        const departX = evenement.clientX,
          departY = evenement.clientY;
        addEventListener(
          "pointerup",
          (/** @type {PointerEvent} */ e) => {
            if (Math.abs(e.clientX - departX) < 6 && Math.abs(e.clientY - departY) < 6)
              ajouterAuClic(
                this,
                numeroColonne,
                departY - haut,
                (departX - colonne.getBoundingClientRect().left) / colonne.offsetWidth
              );
          },
          { once: true }
        );
        return;
      }
      const geste = this.commencerLeGeste(evenement, carte, haut);
      if (!geste) return;
      const deplacer = (/** @type {PointerEvent} */ e) => this.bouger(geste, e),
        /** Termine le geste. */
        fin = (/** @type {PointerEvent} */ e) => {
          removeEventListener("pointermove", deplacer);
          removeEventListener("pointerup", fin);
          removeEventListener("pointercancel", fin);
          this.lacher(geste, e);
        };
      addEventListener("pointermove", deplacer);
      addEventListener("pointerup", fin);
      addEventListener("pointercancel", fin);
      evenement.preventDefault();
    },
    /* appui, sur une carte : l'état du geste au départ ; null si la carte ne montre plus rien que l'on puisse déplacer */
    commencerLeGeste(evenement, carte, haut) {
      const indexColonne = +(/** @type {string} */ (carte.dataset.col)),
        rang = +(/** @type {string} */ (carte.dataset.carteRang)),
        creneau = this.affichees[indexColonne]?.[rang];
      if (!creneau) return null;
      const plan = this.colonnes[indexColonne].lire(),
        rangDansLePlan = rangDeLActiviteAffichee(plan, creneau);
      const geste = /** @type {Geste} */ ({
        mode: /** @type {Element} */ (evenement.target).closest(".grillePoigneeDeDuree") ? "etirer" : "deplacer",
        carte,
        colonnes: this.colonnes,
        indexColonne,
        rang,
        creneau,
        departX: evenement.clientX,
        departY: evenement.clientY,
        haut,
        debut: minutesDepuisMinuit(creneau.debut),
        fin: minutesDepuisMinuit(creneau.fin),
        bouge: false,
        // une pause reste dans son jour, entre ses bornes
        bornesPause:
          creneau.type === "pause" && rangDansLePlan >= 0 ? Creneaux.bornesPause(plan, rangDansLePlan) : null,
      });
      geste.cible = geste.indexColonne;
      geste.nd = geste.debut;
      geste.nf = geste.fin;
      return geste;
    },
    /** Suit la souris et met à jour la position du créneau. */
    bouger(geste, e) {
      if (!geste.bouge && Math.abs(e.clientY - geste.departY) < 5 && Math.abs(e.clientX - geste.departX) < 5) return;
      if (!geste.bouge) {
        geste.bouge = true;
        geste.carte.classList.add("geste");
        document.body.classList.add("grilleGesteEnCours");
      }
      this.calculerPosition(geste, e);
      this.marquerCible(geste, e);
    },
    /* bouger, 0 : la nouvelle position de l'activité (début nd, fin nf) d'après la souris */
    calculerPosition(geste, e) {
      const ecart = this.L.minutes(e.clientY - geste.haut) - this.L.minutes(geste.departY - geste.haut);
      if (geste.mode === "etirer")
        geste.nf = Math.min(
          geste.bornesPause ? geste.bornesPause.haute : 23 * 60 + 55,
          Math.max(geste.debut + this.PAS, this.pas(geste.fin + ecart))
        );
      else if (geste.bornesPause) {
        const dur = geste.fin - geste.debut;
        geste.nd = Math.max(
          geste.bornesPause.basse,
          Math.min(geste.bornesPause.haute - dur, this.pas(geste.debut + ecart))
        );
        geste.nf = geste.nd + dur;
      } else this.deplacerDansLaGrille(geste, ecart, e);
      /* la carte prend la place et l'horaire de la nouvelle position */
      const positionDebut = this.L.y(geste.nd);
      geste.carte.style.top = positionDebut + 1 + "px";
      geste.carte.style.height = Math.max(14, this.L.y(geste.nf) - positionDebut - 3) + "px";
      const entete = $(".grilleCarteHoraire", geste.carte);
      if (entete) entete.textContent = `${heureTexte(geste.nd)} – ${heureTexte(geste.nf)}`;
    },
    /* bouger, 0 ter : sur une autre activité : échange, ou en même temps sur son tiers droit */
    marquerCible(geste, e) {
      const copie = this.activiteSurvolee(geste, e);
      if (geste.sur?.element !== copie?.element || geste.sur?.cote !== copie?.cote) {
        geste.sur?.element.classList.remove("cible", "cibleCote");
        copie?.element.classList.add(copie.cote ? "cibleCote" : "cible");
      }
      geste.sur = copie;
      geste.carte.classList.toggle("conflit", !copie && !geste.bornesPause && this.conflitCandidat(geste));
    },
    /* bouger, 1 : une activité déplacée suit la souris d'une colonne (jour) à l'autre */
    deplacerDansLaGrille(geste, ecart, e) {
      geste.nd = Math.max(6 * 60, Math.min(21 * 60, this.pas(geste.debut + ecart)));
      geste.nf = geste.nd + geste.fin - geste.debut;
      const colonne = elementsSousLePoint(e.clientX, e.clientY).find(
        element => element.classList?.contains("grilleJour") && !element.classList.contains("off")
      );
      if (colonne && +(/** @type {string} */ (colonne.dataset.col)) !== geste.cible) {
        geste.cible = +(/** @type {string} */ (colonne.dataset.col));
        colonne.append(geste.carte);
        Object.assign(geste.carte.style, { left: "2px", width: "calc(100% - 4px)" });
      }
      this.changerDeVoie(geste, colonne || geste.carte.closest(".grilleJour"), e);
    },
    /* bouger, 2 : cours double : une activité d'un niveau glissée dans une autre colonne change de niveau */
    changerDeVoie(geste, jourEl, e) {
      const niveaux = niveauxClasse();
      if (!(niveaux.length > 1 && geste.creneau.niveau && jourEl)) return;
      const rect = jourEl.getBoundingClientRect(),
        k = Math.min(
          niveaux.length - 1,
          Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * niveaux.length))
        );
      if (geste.voie !== niveaux[k]) {
        geste.voie = niveaux[k];
        geste.carte.style.left = `calc(${(k * 100) / niveaux.length}% + var(--egG0, 2px))`;
        geste.carte.style.width = `calc(${100 / niveaux.length}% - var(--egGw, 4px))`;
      }
    },
    /* bouger, 3 : sur une autre activité : échange, ou en même temps sur son tiers droit (null ailleurs) */
    activiteSurvolee(geste, e) {
      if (geste.mode !== "deplacer" || geste.bornesPause) return null;
      const sur = elementsSousLePoint(e.clientX, e.clientY).find(
        element =>
          element.classList?.contains("grilleCarte") &&
          element !== geste.carte &&
          !element.classList.contains("creneauPause") &&
          !element.classList.contains("carteDeFond")
      );
      const indexColonne = +(sur?.dataset.col ?? -1),
        creneau = this.affichees[indexColonne]?.[+(sur?.dataset.carteRang ?? -1)];
      if (!sur || !creneau) return null;
      return {
        element: sur,
        indexColonne,
        creneau,
        cote: e.clientX > sur.getBoundingClientRect().left + (sur.offsetWidth * 2) / 3,
      };
    },
    /* les listes après le geste : {colonne: liste} ; m : l'activité déplacée ; null si elle n'existe plus */
    candidat(geste) {
      const src = structuredClone(geste.colonnes[geste.indexColonne].lire()),
        rang = rangDeLActiviteAffichee(src, geste.creneau),
        creneau = src[rang];
      if (!creneau) return null;
      if (geste.voie && creneau.niveau) creneau.niveau = geste.voie;
      if (geste.mode === "etirer") {
        creneau.fin = heureVers(geste.nf);
        if (this.decaler() && geste.nf !== geste.fin) this.decalerSuite(src, creneau, geste.fin, geste.nf - geste.fin);
        return { L: { [geste.indexColonne]: src }, modele: creneau };
      }
      if (geste.cible === geste.indexColonne) {
        creneau.debut = heureVers(geste.nd);
        creneau.fin = heureVers(geste.nf);
        return { L: { [geste.indexColonne]: src }, modele: creneau };
      }
      const dst = structuredClone(geste.colonnes[geste.cible].lire());
      src.splice(rang, 1);
      const modele = { ...creneau, debut: heureVers(geste.nd), fin: heureVers(geste.nf) };
      delete modele.id;
      delete modele.parallele;
      dst.push(modele);
      return { L: { [geste.indexColonne]: src, [geste.cible]: dst }, modele };
    },
    /** Cherche les créneaux qui gênent le créneau déplacé. */
    conflitCandidat(geste) {
      const candidat = this.candidat(geste);
      if (!candidat) return false;
      const { L: lignes, modele } = candidat,
        plan = lignes[geste.cible];
      return geste.mode === "etirer"
        ? plan.some(creneau => this.chevauche(plan, creneau))
        : this.chevauche(plan, modele);
    },
    /* « Décaler la suite » : les activités du même fil qui suivent sans interruption (jusqu'à une pause) glissent de delta */
    decalerSuite(plan, creneau, ancienneFin, delta) {
      const fil = (/** @type {Creneau} */ x) =>
        x !== creneau && x?.debut && x.fin && (x.niveau || "") === (creneau.niveau || "");
      const suite = plan
          .filter(creneau => fil(creneau) && !creneau.parallele && minutesDepuisMinuit(creneau.debut) >= ancienneFin)
          .sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)),
        avant = /** @type {Set<string>} */ (new Set());
      let courant = ancienneFin;
      for (const creneau of suite) {
        if (minutesDepuisMinuit(creneau.debut) !== courant || creneau.type === "pause") break;
        courant = minutesDepuisMinuit(creneau.fin);
        avant.add(creneau.debut);
        creneau.debut = heureVers(minutesDepuisMinuit(creneau.debut) + delta);
        creneau.fin = heureVers(minutesDepuisMinuit(creneau.fin) + delta);
      }
      for (const creneau of plan)
        if (fil(creneau) && creneau.parallele && avant.has(creneau.debut)) {
          creneau.debut = heureVers(minutesDepuisMinuit(creneau.debut) + delta);
          creneau.fin = heureVers(minutesDepuisMinuit(creneau.fin) + delta);
        }
    },
    /* lacher, 1 : une pause ne change que d'horaire ; ses bornes datent de l'appui : si une voisine a bougé depuis, elle
       reprend sa place */
    lacherPause(geste) {
      const plan = structuredClone(geste.colonnes[geste.indexColonne].lire());
      if (!Creneaux.bougerPause(plan, rangDeLActiviteAffichee(plan, geste.creneau), geste.nd, geste.nf)) {
        direQueCelaAChange("La journée");
        return Preparer.rendre();
      }
      return geste.colonnes[geste.indexColonne].ecrire(
        plan,
        html`« ${geste.creneau.titre} » : ${heureTexte(geste.nd)} – ${heureTexte(geste.nf)}`
      );
    },
    /* lacher, 2 : le message annoncé : nouvelle fin, ou nouvel horaire (avec le jour et la colonne du niveau s'ils changent) */
    messageDuGeste(geste, titre) {
      if (geste.mode === "etirer") return html`« ${titre} » finit à ${heureTexte(geste.nf)}`;
      return html`« ${titre} » déplacé à ${heureTexte(geste.nd)}${geste.cible !== geste.indexColonne ? html` (${geste.colonnes[geste.cible].nomJour})` : ""}\
${geste.voie && geste.voie !== geste.creneau.niveau ? html` : colonne du ${geste.voie}` : ""}`;
    },
    /* lacher, 3 : l'activité est toujours où on la voyait, et sa nouvelle place est libre ; sinon le message dit pourquoi */
    gesteValable(geste) {
      if (rangPourUnGeste(geste.colonnes[geste.indexColonne].lire(), geste.creneau) < 0) return false;
      if (geste.mode === "etirer" || geste.bornesPause || !this.conflitCandidat(geste)) return true;
      toast(html`Ce moment est déjà occupé : « ${geste.creneau.titre} » reprend sa place.`, "warn");
      return false;
    },
    /** Pose le créneau à sa nouvelle place. */
    async lacher(geste) {
      // fin du geste : on retire les surlignages de la cible
      document.body.classList.remove("grilleGesteEnCours");
      this.finGeste = Date.now();
      geste.sur?.element.classList.remove("cible", "cibleCote");
      // pas de mouvement : c'était un simple clic, on ouvre le panneau de l'activité
      if (!geste.bouge) {
        geste.carte.classList.remove("geste");
        return this.ouvrir(geste.indexColonne, geste.rang);
      }
      // lâché sur une autre activité : traité à part
      if (geste.sur) return lacherSurActivite(this, geste);
      // rien n'a changé (mêmes horaires, même colonne, même niveau) : on redessine simplement
      if (rienNaChange(geste)) return Preparer.rendre();
      const source = geste.colonnes[geste.indexColonne],
        cible = geste.colonnes[geste.cible];
      if (!(await peutEcrire([source, cible], () => this.gesteValable(geste)))) return Preparer.rendre();
      // une pause ne change que d'horaire
      if (geste.bornesPause) return this.lacherPause(geste);
      // plans résultant du geste, calculés sur les listes telles qu'elles sont maintenant
      const { L: lignes } = /** @type {ListesApresGeste} */ (this.candidat(geste)),
        titre = geste.creneau.titre;
      // message annoncé à l'écran, qui sert aussi de libellé pour annuler
      const message = this.messageDuGeste(geste, titre);
      // même colonne : une seule écriture ; sinon deux colonnes changent, annulées ensemble en un seul geste
      if (geste.cible === geste.indexColonne)
        return source.ecrire(Creneaux.normaliser(lignes[geste.indexColonne]), message);
      await ecrireEnsemble(
        [
          { colonne: source, plan: Creneaux.normaliser(lignes[geste.indexColonne]) },
          { colonne: cible, plan: Creneaux.normaliser(lignes[geste.cible]) },
        ],
        message
      );
    },
  })
);
