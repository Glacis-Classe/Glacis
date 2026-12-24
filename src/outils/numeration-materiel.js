/* Tableau de numération, mode Matériel : cubes, barres, plaques et gros cubes dans chaque colonne, réserve de blocs à
   glisser, grouper 10 → 1 et casser 1 → 10 (animés).
   Couche : fonctions (outils/).
   Données : aucune écrite ; l'état de la séance (this.compteurs : blocs par colonne) vit dans Numeration, jamais enregistré.
   Accroches : aucune.
   Pourquoi ainsi : un seul objet Numeration, écrit en deux fichiers (numeration.js : réglages, mode Chiffres, aides ;
   ce fichier : mode Matériel) par Numeration.declarerPartie ; Numeration.rendreZone choisit le mode. Mouvements communs :
   coeur/physique.js (chute avec rebond, accueil de la colonne, secousse de refus, retour qui se cale), rien en mode léger. */
import { Mouv } from "../coeur/animations.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { dessinBlocs } from "./numeration-dessin.js";
import { NUM_BLOC, NUM_RANGS, NUM_UN_BLOC, rangAuSingulier, rangAvecArticle } from "./numeration-noms.js";
import { Numeration } from "./numeration.js";

/** @typedef {import("./numeration.js").ColonneDeNumeration} ColonneDeNumeration */
/** @typedef {import("./numeration.js").TableauDeNumeration} TableauDeNumeration */
/** Les blocs d'un rang, dessinés (numeration-dessin.js). @typedef {ReturnType<typeof dessinBlocs>} DessinDeBlocs */
/** Le mode Matériel : dessin, réserve, saisie et échanges.
 *  @typedef {{dessin: (rang: number, nombreDeBlocs: number) => DessinDeBlocs, rendreMateriel: () => void,
 *    materielHtml: (colonnes: ColonneDeNumeration[], compteurs: number[], des: DessinDeBlocs[], largeur: number,
 *      hauteur: number, nombreColonnes: number) => MorceauHtml,
 *    brancherBlocs: (zone: HTMLElement, compteurs: number[], nombreColonnes: number) => void,
 *    capsuleMateriel: (compteurs: number[], nombreColonnes: number) => MorceauHtml,
 *    brancherSaisie: (zone: HTMLElement, colonnes: ColonneDeNumeration[], nombreColonnes: number) => void,
 *    DECALAGES_DE_PILE: number[][][], ECHELLES_DE_PILE: number[], proposee: () => number,
 *    reserveHtml: (colonnes: ColonneDeNumeration[]) => MorceauHtml,
 *    pileDeReserveHtml: (colonne: ColonneDeNumeration) => MorceauHtml, brancherVoir: () => void,
 *    eclat: (colonne: number) => void, grouper: (colonne: number) => boolean, casser: (colonne: number) => boolean,
 *    bloc: (colonne: number, numeroBloc: number) => ?SVGGraphicsElement, toutGrouper: () => void,
 *    _tg?: ReturnType<typeof setTimeout>, phraseMatHtml: () => MorceauHtml | ""}} MembresDuMateriel */

/** un nombre de blocs au hasard pour une colonne : 1 à 3 dans la plus grande, sinon de quoi faire des échanges
   (5 à 24 unités, 1 à 15 des autres)
 * @param {ColonneDeNumeration} colonne
 * @param {boolean} estLaPremiere
 */
function compteAuHasard(colonne, estLaPremiere) {
  if (estLaPremiere) return Math.floor(Math.random() * 3) + 1;
  return Math.floor(Math.random() * (colonne.rang === 0 ? 20 : 15)) + (colonne.rang === 0 ? 5 : 1);
}

/** le nombre écrit en chiffres et en lettres ; un rappel s'il reste plus de 9 blocs dans une colonne
 *  @param {number} n
 *  @param {boolean} range */
function nombreAfficheHtml(n, range) {
  const rappel = range
    ? ""
    : html`<div class="small">Plus de 9 dans une colonne : on fait des groupes de dix pour écrire le nombre avec des chiffres.</div>`;
  return html`<div class="numerationNombreAffiche"><b>${n.toLocaleString("fr-FR")}</b> <span class="numerationEnLettres">${nombreEnLettres(n)}</span>${rappel}</div>`;
}

/** le bouton « 10 font 1 » d'une colonne qui a dix blocs ou plus et une colonne à sa gauche (rien sinon)
 *  @param {ColonneDeNumeration} colonne
 *  @param {number} i
 *  @param {number} nombreDeBlocs */
function grouperDixHtml(colonne, i, nombreDeBlocs) {
  if (!(i > 0 && nombreDeBlocs >= 10)) return "";
  return html`<button class="btn${nombreDeBlocs >= 10 ? " prop" : ""}" data-groupe-dix="${i}" title="Grouper dix ${NUM_RANGS[colonne.rang]} pour \
faire ${rangAvecArticle(NUM_RANGS[colonne.rang + 1] || "")}">${svg("precedent")} 10 font 1</button>`;
}

/** le bouton « 1 font 10 » d'une colonne qui a au moins un bloc et une colonne à sa droite (rien sinon)
 *  @param {ColonneDeNumeration} colonne
 *  @param {number} i
 *  @param {number} nombreDeBlocs */
function casserUnHtml(colonne, i, nombreDeBlocs) {
  if (!(colonne.rang > 0 && nombreDeBlocs > 0)) return "";
  return html`<button class="btn" data-colonne-a-casser="${i}" \
title="Casser ${rangAvecArticle(NUM_RANGS[colonne.rang])} en dix ${NUM_RANGS[colonne.rang - 1]}">1 font 10 ${svg("suivant")}</button>`;
}

Numeration.declarerPartie(
  /** @satisfies {MembresDuMateriel & ThisType<TableauDeNumeration>} */ ({
    /* ---------- mode Matériel ---------- */
    /** le dessin des blocs : numeration-dessin.js, pour que la fleur des nombres le trace sans passer par Numeration
     * */
    dessin(rang, n) {
      return dessinBlocs(rang, n);
    },
    /** Dessine tout le matériel : colonnes de blocs, compteurs, échanges et réserve. */
    rendreMateriel() {
      const zone = $("#zoneDeNumeration", this.corps);
      if (!zone) return;
      const colonnes = this.colonnes(),
        nombreColonnes = colonnes.length;
      document.querySelectorAll(".numerationChute").forEach(element => element.remove()); // un bloc qui tombait est déjà à sa place dans le nouveau dessin
      if (!this.compteurs || this.compteurs.length !== nombreColonnes) this.compteurs = Array(nombreColonnes).fill(0);
      const compteurs = /** @type {number[]} */ (this.compteurs),
        rangs = colonnes.map(colonne => colonne.rang),
        des = rangs.map(rang => this.dessin(rang, compteurs[nombreColonnes - 1 - rang]));
      const largeur = Math.max(150, ...des.map(dessin => dessin.largeur)),
        hauteur = Math.max(110, ...des.map(dessin => dessin.hauteur));
      zone.innerHTML = html`${this.materielHtml(colonnes, compteurs, des, largeur, hauteur, nombreColonnes)}`;
      this.brancherBlocs(zone, compteurs, nombreColonnes);
      this.brancherSaisie(zone, colonnes, nombreColonnes);
      this.brancherVoir();
    },
    /** Le HTML du matériel : les piles de blocs, les compteurs et les boutons « 10 font 1 ».
     */
    materielHtml(colonnes, compteurs, des, largeur, hauteur, nombreColonnes) {
      return html`<div class="numerationTableauBloc numerationMateriel"><table class="numerationTableau" style="--n:${nombreColonnes}"><thead>${this.teteHtml(colonnes)}</thead><tbody>
      <tr class="numerationPile">${colonnes.map((colonne, i) => {
        const pileHtml = des[i].blocs;
        return html`<td data-rang-colonne="${colonne.k}" class="${this.colonneSurlignee === i ? "numerationSurligne" : ""}" \
          data-colonne-pile="${i}"><svg viewBox="-4 -4 ${largeur + 8} ${hauteur + 8}" preserveAspectRatio="xMidYMin \
meet">${html.brut(pileHtml)}</svg></td>`;
      })}</tr>
      <tr class="numerationCompteur">${colonnes.map(
        (colonne, i) =>
          html`<td data-rang-colonne="${colonne.k}" class="${compteurs[i] > 9 ? "trop" : ""}"><button class="btn mini" data-blocs-a-ajouter="${i},-1"${
            compteurs[i]
              ? ""
              : html` \
disabled`
          }>${svg("moins")}</button><b>${compteurs[i]}</b>\
<button class="btn mini" data-blocs-a-ajouter="${i},1"${compteurs[i] >= 39 ? html` disabled` : ""}>${svg("ajouter")}</button></td>`
      )}</tr>
      <tr class="numerationEchange">${colonnes.map(
        (colonne, i) =>
          html`<td>${grouperDixHtml(colonne, i, compteurs[i])}${casserUnHtml(colonne, i, compteurs[i])}</td>`
      )}</tr>
      </tbody></table></div>
      ${this.reserveHtml(colonnes)}
      <div class="numerationResultatBloc numerationMaterielResultat">${this.phraseMatHtml()}</div>`;
    },
    /** + et − d'une colonne, blocs à saisir, réserve, groupements
     */
    brancherBlocs(zone, compteurs, nombreColonnes) {
      zone
        .querySelectorAll("th[data-col]")
        .forEach(entete => (entete.onclick = () => this.surligner(+(/** @type {string} */ (entete.dataset.col)))));
      zone.querySelectorAll("[data-blocs-a-ajouter]").forEach(
        element =>
          (element.onclick = () => {
            const [i, chiffre] = /** @type {string} */ (element.dataset.blocsAAjouter).split(",").map(Number);
            if (chiffre > 0) {
              const numero = element.getBoundingClientRect();
              this.ajouterBloc(i, numero.left + numero.width / 2, numero.top + numero.height / 2, true);
              return;
            }
            compteurs[i] = Math.max(0, compteurs[i] + chiffre);
            this.voir = false;
            this.rendreMateriel();
          })
      );
      zone
        .querySelectorAll(".numerationPile td")
        .forEach(
          cellule =>
            (cellule.onpointerdown = evenement =>
              this.prendre(
                evenement,
                +(/** @type {string} */ (cellule.dataset.colonnePile)),
                /** @type {Element} */ (evenement.target).closest?.("g[data-bloc-numero]")
              ))
        );
      zone.querySelectorAll(".numerationPileReserve").forEach(pile => {
        pile.onpointerdown = evenement =>
          this.prendreReserve(evenement, +(/** @type {string} */ (pile.dataset.rangPile)), pile);
        pile.onclick = evenement => {
          if (!evenement.detail)
            this.ajouterBloc(
              nombreColonnes - 1 - +(/** @type {string} */ (pile.dataset.rangPile)),
              ...this.centre(pile),
              true
            );
        };
      }); // au clavier (Entrée, Espace) : un de plus
      zone
        .querySelectorAll("[data-groupe-dix]")
        .forEach(
          element => (element.onclick = () => this.grouper(+(/** @type {string} */ (element.dataset.groupeDix))))
        );
      zone
        .querySelectorAll("[data-colonne-a-casser]")
        .forEach(
          element => (element.onclick = () => this.casser(+(/** @type {string} */ (element.dataset.colonneACasser))))
        );
    },
    /* saisie d'un nombre, hasard, collection en vrac, tout grouper */
    /** La capsule du mode Matériel : le nombre à construire, « Placer » (action principale), le hasard, la collection en vrac,
     *  tout grouper. @param {number[]} compteurs les blocs de chaque colonne
     */
    capsuleMateriel(compteurs, nombreColonnes) {
      /**
       * @param {string} id
       * @param {string} nom
       * @param {string} icone
       */
      const bouton = (id, nom, icone, plus = "") =>
        html`<button type="button" class="boutonPictogramme" id="${id}" title="${nom}" aria-label="${nom}"${plus}>${svg(icone)}</button>`;
      return html`<input type="text" id="numerationChampNombre" placeholder="${nombreColonnes > 2 ? "235" : "34"}" inputmode="numeric" autocomplete="off" aria-label="Nombre à construire">
      <button type="button" class="btn actionPrincipale" id="numerationPlacer" title="Construire ce nombre avec le matériel">Placer</button>
      ${bouton("numerationHasard", "Un nombre au hasard, bien rangé", "de")}<span class="filet"></span>${bouton("nmVr", "Une collection en vrac : plus de 9 dans certaines colonnes", "panier")}
      ${bouton("nmTg", "Tout grouper : faire tous les groupes de dix, un par un", "paquet", compteurs.some((compteur, i) => i > 0 && compteur > 9) ? "" : html` disabled`)}`;
    },
    /** Branche la saisie d'un nombre : il est posé d'un coup dans les colonnes.
     */
    brancherSaisie(zone, colonnes, nombreColonnes) {
      const rang = this.racine();
      Panneaux.capsule(rang, this.capsuleMateriel(/** @type {number[]} */ (this.compteurs), nombreColonnes));
      const nIn = /** @type {HTMLInputElement} */ ($("#numerationChampNombre", rang));
      /** Pose le nombre tapé dans les colonnes (« saisie » : ses chiffres), ou refuse s'il est vide ou trop long.
       *  @param {string} saisie */
      const poser = saisie => {
        saisie = String(saisie)
          .replace(/\D/g, "")
          .replace(/^0+(?=\d)/, "");
        if (!saisie) return toast("Écrivez un nombre entier.", "warn");
        if (saisie.length > nombreColonnes)
          return toast(`Il faut ${saisie.length} colonnes pour ce nombre : ajoutez-en (Colonnes +).`, "warn");
        const poses = Array(nombreColonnes).fill(0);
        [...saisie].forEach((chiffre, indice) => (poses[nombreColonnes - saisie.length + indice] = +chiffre));
        this.compteurs = poses;
        nIn.value = "";
        this.voir = false;
        this.rendreMateriel();
      };
      nIn.onkeydown = evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") {
          evenement.preventDefault();
          poser(nIn.value);
        }
      };
      elementExige("#numerationPlacer", rang).onclick = () => poser(nIn.value);
      elementExige("#numerationHasard", rang).onclick = () => poser(this.hasard());
      elementExige("#nmVr", rang).onclick = () => {
        this.compteurs = colonnes.map((colonne, i) => compteAuHasard(colonne, i === 0 && nombreColonnes > 1));
        this.voir = false;
        this.rendreMateriel();
      };
      elementExige("#nmTg", rang).onclick = () => this.toutGrouper();
    },
    /* ---------- réserve de blocs et glisser-déposer (outils « vivants », 17 novembre 2026) ----------
     Mouvements communs (coeur/physique.js) : chute avec rebond (tomber), accueil de la colonne (accueillir), secousse de
     refus (secouer), retour qui se cale (aimanter). Les blocs sont des dessins SVG : leur chute et leur retour sont joués
     par une copie fixe (.numerationChute) posée à leur place, le vrai bloc restant caché jusqu'à l'arrivée. Rien en mode léger. */
    DECALAGES_DE_PILE: [
      [
        [0, 14],
        [16, 14],
        [8, 0],
      ],
      [
        [0, 0],
        [14, 0],
        [28, 0],
      ],
      [
        [20, 0],
        [10, 6],
        [0, 12],
      ],
      [
        [12, 0],
        [0, 12],
      ],
    ], // tas de 3, 3, 3 et 2 blocs
    ECHELLES_DE_PILE: [0.09, 0.036, 0.036, 0.04], // rem par unité du dessin, dans la réserve
    /** la colonne qui propose « 10 font 1 » : la plus à droite qui a 10 blocs ou plus et une colonne à sa gauche (−1 sinon) */
    proposee() {
      const compteurs = /** @type {number[]} */ (this.compteurs);
      for (let i = compteurs.length - 1; i > 0; i--) if (compteurs[i] >= 10) return i;
      return -1;
    },
    /** La réserve de blocs : un bloc de chaque rang à glisser vers les colonnes.
     */
    reserveHtml(colonnes) {
      const proposition = this.proposee(),
        nombreColonnes = colonnes.length,
        nom = proposition < 0 ? "" : NUM_BLOC[nombreColonnes - 1 - proposition];
      return html`<div class="numerationReserve" role="group" aria-label="Réserve de blocs"><span class="numerationReserveNom">Réserve${
        proposition < 0
          ? "" // la manière de faire est dans les bulles du « ? » (charte § 14, article 7)
          : html`<small class="numerationProposition" role="status">10 ${nom}s font 1 ${NUM_BLOC[nombreColonnes - proposition]} : appuyez sur « 10 font 1 ».</small>`
      }</span>${colonnes.map(colonne => this.pileDeReserveHtml(colonne))}</div>`;
    },
    /** un bloc de la réserve, dessiné en pile, à glisser vers une colonne
     */
    pileDeReserveHtml(colonne) {
      const dessin = this.dessin(colonne.rang, 1),
        decalages = this.DECALAGES_DE_PILE[colonne.rang],
        echelles = this.ECHELLES_DE_PILE[colonne.rang],
        largeur = Math.max(...decalages.map(decalage => decalage[0])) + dessin.largeur + 4,
        hauteur = Math.max(...decalages.map(decalage => decalage[1])) + dessin.hauteur + 4;
      const nom = NUM_UN_BLOC[colonne.rang],
        valeur = (10 ** colonne.rang).toLocaleString("fr-FR"),
        bulleDeLaPile = `${nom[0].toUpperCase() + nom.slice(1)} (vaut ${valeur}) : la glisser dans une colonne (un clic : un de plus)`,
        taille = `width:${(largeur * echelles).toFixed(2)}rem;height:${(hauteur * echelles).toFixed(2)}rem`,
        pileHtml = decalages.map(([x, y]) => `<g transform="translate(${x} ${y})">${dessin.blocs}</g>`).join("");
      return html`<button type="button" class="numerationPileReserve" data-rang-pile="${colonne.rang}" title="${bulleDeLaPile}" \
aria-label="Réserve : ${nom}, vaut ${valeur}">\n        <svg viewBox="-2 \
-2 ${largeur} ${hauteur}" style="${taille}">${html.brut(pileHtml)}</svg><span>${NUM_BLOC[colonne.rang]}</span><small>vaut ${valeur}</small></button>`;
    },
    /** Branche le bouton « Quel nombre ? » qui montre ou cache le nombre écrit. */
    brancherVoir() {
      const boutonVoir = $("#numerationBoutonVoir", this.corps);
      if (boutonVoir)
        boutonVoir.onclick = () => {
          this.voir = !this.voir;
          elementExige(".numerationMaterielResultat", this.corps).innerHTML = html`${this.phraseMatHtml()}`;
          this.brancherVoir();
        };
    },
    /** Fait briller un instant la colonne « i ».
     */
    eclat(i) {
      const cellule = this.corps.querySelectorAll(".numerationPile td")[i];
      cellule?.classList.add("eclat");
      setTimeout(() => cellule?.classList.remove("eclat"), 700);
    },
    /** « 10 font 1 » : les 10 derniers blocs de la colonne i (ceux qui disparaissent) filent dans le nouveau bloc de la colonne de gauche
     */
    grouper(i) {
      const compteurs = /** @type {number[]} */ (this.compteurs);
      if (compteurs[i] < 10 || i < 1) return false;
      const copies = /** @type {import("../coeur/physique.js").CopieVolante[]} */ (
        Mouv.reduit()
          ? []
          : Array.from({ length: 10 }, (_, numero) => this.bloc(i, compteurs[i] - 10 + numero))
              .map(groupe => groupe && this.copieBloc(groupe))
              .filter(Boolean)
      );
      compteurs[i] -= 10;
      compteurs[i - 1]++;
      this.rendreMateriel();
      this.eclat(i - 1);
      if (copies.length === 10) this.animerGroupe(copies, i - 1, compteurs[i - 1] - 1, this.colonnes()[i - 1].rang);
      else copies.forEach(copie => copie.element.remove());
      return true;
    },
    /** « 1 font 10 » : le dernier bloc de la colonne i devient 10 blocs de la colonne de droite, qui sortent de sa place
     */
    casser(i) {
      const compteurs = /** @type {number[]} */ (this.compteurs),
        colonne = this.colonnes()[i];
      if (!colonne || colonne.rang < 1 || !compteurs[i]) return false;
      const groupe = Mouv.reduit() ? null : this.bloc(i, compteurs[i] - 1),
        copies = groupe && this.copieBloc(groupe);
      compteurs[i]--;
      compteurs[i + 1] += 10;
      this.rendreMateriel();
      this.eclat(i + 1);
      if (copies) this.animerCasse(copies, i + 1, compteurs[i + 1] - 10, colonne.rang);
      return true;
    },
    /** Le groupe SVG du bloc numéroté d'une colonne (sinon null).
     * */
    bloc(i, numeroBloc) {
      return (
        this.corps?.querySelector(`.numerationPile td[data-colonne-pile="${i}"] g[data-bloc-numero="${numeroBloc}"]`) ||
        null
      );
    },
    /** Groupe tout ce qui peut l'être, une colonne après l'autre, en partant de la droite. */
    toutGrouper() {
      clearTimeout(this._tg);
      /** Un pas : groupe la colonne qui a au moins 10 blocs, puis programme le pas suivant. */
      const pas = () => {
        const compteurs = /** @type {number[]} */ (this.compteurs);
        let i = -1;
        for (let k = compteurs.length - 1; k > 0; k--)
          if (compteurs[k] >= 10) {
            i = k;
            break;
          }
        if (i < 0 || !this.corps?.isConnected || this.mode() !== "materiel") return;
        this.grouper(i);
        this._tg = setTimeout(pas, Mouv.reduit() ? 650 : 800);
      };
      pas();
    },
    /** La phrase sous le matériel : ce qu'il y a dans chaque colonne et, au besoin, le nombre écrit. */
    phraseMatHtml() {
      const compteurs = /** @type {number[]} */ (this.compteurs),
        nombreColonnes = compteurs.length;
      if (!compteurs.some(Boolean)) return ""; // la manière de faire est dans les bulles du « ? » (charte § 14, article 7)
      /**
       * @param {number} rang
       * @param {number} k
       */
      const nom = (rang, k) => (k > 1 ? NUM_RANGS[rang] : rangAuSingulier(NUM_RANGS[rang]));
      const parts = compteurs
        .map((compteur, i) => (compteur ? `${compteur} ${nom(nombreColonnes - 1 - i, compteur)}` : ""))
        .filter(Boolean);
      const n = compteurs.reduce((somme, compteur, i) => somme + compteur * 10 ** (nombreColonnes - 1 - i), 0),
        range = compteurs.every((compteur, i) => compteur < 10 || i === 0);
      return html`<div>Il y a <b>${parts.length > 1 ? parts.slice(0, -1).join(", ") + " et " + parts.at(-1) : parts[0]}</b>.
      <button class="btn${this.voir ? " on" : ""}" id="numerationBoutonVoir">${this.voir ? "Cacher le nombre" : "Quel nombre ?"}</button></div>
      ${this.voir ? nombreAfficheHtml(n, range) : ""}`;
    },
  })
);
