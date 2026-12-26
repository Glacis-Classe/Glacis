/* Tableau Numération, le tableau de numération : ses colonnes (unités, dizaines…), une ligne par nombre, où l'on peut le
   taper, et ses lignes libres. Avec un seul nombre : sa ligne puis deux lignes libres, dont la première peut devenir un
   deuxième nombre (« + »). Avec plusieurs : une ligne par nombre, à sa couleur ; sur le fond commun, déposer un
   élément sur la ligne d'un nombre le lui donne (manipulation-reunir.js). « Additionner » ajoute les signes « + » et une ligne
   pour le résultat, écrit à la main ou montré. Quand on compare, chaque ligne est en face de son couloir.
   Couche : fonctions (tableaux/).
   Données : aucune en propre ; les nombres tapés sont enregistrés par Tableau.poserNombre.
   Accroches : aucune ; un appui n'importe où hors des cases sort de la saisie.
   Pourquoi ainsi : sorti de tableau-numeration.js, qui garde le nombre, ses touches et ses options. Membres ajoutés à Tableau
     par declarerPartie. */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { comptesParRang, rangQuiDepartage } from "./comparaison-nombres.js";
import { couleurDuNombre } from "./styles-des-nombres.js";
import { RANGS, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{colonnesTableau: () => string[], elTableDeNumeration: () => HTMLElement,
 *    lireLaLigne: (ligne: HTMLElement, place: number) => void, nombreDeLaLigneLibre: () => number,
 *    majLignesDesNombres: () => void, ecrireLeNombre: (ligne: ElementDePage, n: number) => void,
 *    majLigneDuResultat: () => void}} MembresDesLignesDuTableau */

/** Sort de la case du tableau de numération où l'on écrit, s'il y en a une : le clavier et la souris reviennent à la
 *  représentation, et la ligne suit de nouveau son nombre. */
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

/** La ligne d'un nombre ; sa couleur est celle du nombre quand il y en a plusieurs, sinon chaque chiffre a celle de sa
 *  colonne. @param {string[]} colonnes @param {number} place @param {boolean} plusieurs */
function ligneDuNombreHtml(colonnes, place, plusieurs) {
  const ordre = place ? `${place + 1}e` : "1er",
    nom = plusieurs ? `Le ${ordre} nombre` : "Le nombre";
  return html`<div class="ligneNumeration tableauNumerationNombre" title="${nom} : tapez-le ici, ou utilisez la bande, les boutons, le clavier">${colonnes.map(
    rang =>
      html`<input class="celluleNombre" aria-label="${nom}, colonne ${rang}" maxlength="2" inputmode="numeric" data-rang-champ="${rang}" style="color:var(--${
        plusieurs ? "couleur-du-nombre" : `c${rang}`
      })">`
  )}</div>`;
}

/** Une ligne sans nombre : libre (on y écrit ce qu'on veut), ou celle du résultat d'une addition.
 *  @param {string[]} colonnes @param {"" | "ligneDuResultat"} classe @param {unknown} [enPlus] ce qui suit les cases */
function ligneLibreHtml(colonnes, classe, enPlus = "") {
  const nom = classe ? "Le résultat, colonne" : "Case de la colonne";
  return html`<div class="ligneNumeration ${classe}">${colonnes.map(
    rang =>
      html`<input class="celluleNombre" aria-label="${nom} ${rang}" maxlength="2" inputmode="numeric" style="color:var(--c${rang})">`
  )}${enPlus}</div>`;
}

/** Les lignes sous les nombres : deux lignes libres avec un seul nombre, celle du résultat quand on additionne.
 *  @param {string[]} colonnes */
function lignesDuBasHtml(colonnes) {
  if (Tableau.additionMontree()) return ligneLibreHtml(colonnes, "ligneDuResultat");
  if (Tableau.plusieursNombres()) return "";
  const ajout = html`<button type="button" class="ajoutSurLaLigne" data-ajouter-nombre title="Faire de cette ligne un deuxième nombre, à comparer ou à additionner"
    aria-label="Faire de cette ligne un deuxième nombre">${svg("ajouter")}</button>`;
  return html`${ligneLibreHtml(colonnes, "", ajout)}${ligneLibreHtml(colonnes, "")}`;
}

/** Le nombre écrit dans les cases d'une ligne ; null si l'une d'elles contient autre chose que des chiffres.
 *  @param {ElementDePage} ligne @param {string[]} colonnes @returns {number | null} */
function nombreDesCases(ligne, colonnes) {
  const valeurs = [...ligne.querySelectorAll("input")].map(champ => champ.value.trim());
  if (valeurs.some(saisie => saisie && !/^\d{1,2}$/.test(saisie))) return null;
  return colonnes.reduce((total, rang, colonne) => total + (+valeurs[colonne] || 0) * RANGS[rang].valeur, 0);
}

/** Écrit un nombre dans les cases d'une ligne : rien devant lui, « 0 » aux unités pour zéro.
 *  @param {ElementDePage} ligne @param {number[]} chiffres du rang le plus haut aux unités */
function ecrireLesChiffres(ligne, chiffres) {
  const haut = chiffres.findIndex(chiffre => chiffre > 0),
    premier = haut < 0 ? chiffres.length - 1 : haut;
  ligne.querySelectorAll("input").forEach((champ, colonne) => {
    champ.value = colonne < premier ? "" : String(chiffres[colonne]);
  });
}

/** Le tableau de numération (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesLignesDuTableau & ThisType<TableauEntier>} */ ({
    /** Les rangs affichés comme colonnes du tableau, du plus grand au plus petit. */
    colonnesTableau() {
      const colonnes = [...rangsActifs()].reverse();
      if (colonnes.length < 2) colonnes.unshift("d");
      return colonnes;
    },
    /** Construit le tableau : les colonnes, la ligne de chaque nombre, les lignes du bas. */
    elTableDeNumeration() {
      const colonnes = this.colonnesTableau(),
        plusieurs = this.plusieursNombres(),
        table = el("div", { class: "tableNumeration" });
      table.innerHTML = html`<div class="enTeteNumeration">${colonnes.map(
        rang => html`<div style="background:var(--c${rang})">${RANGS[rang].nom}</div>`
      )}</div>
        ${this.nombres().map((_, place) => ligneDuNombreHtml(colonnes, place, plusieurs))}
        ${lignesDuBasHtml(colonnes)}`;
      table.querySelectorAll(".tableauNumerationNombre").forEach((ligne, place) =>
        ligne.querySelectorAll("input").forEach(champ => {
          champ.addEventListener("input", () => this.lireLaLigne(ligne, place));
          champ.addEventListener("focus", () => {
            champ.select();
            this.choisirNombre(place);
          });
          /* les lignes seules sont remises au propre : redessiner la représentation ici remplacerait l'élément sur
             lequel on vient d'appuyer, et le geste serait perdu */
          champ.addEventListener("blur", () => this.majLignesDesNombres());
        })
      );
      table.addEventListener("keydown", evenement => {
        if (evenement.key === "Enter") quitterLaSaisie();
      });
      $("[data-ajouter-nombre]", table)?.addEventListener("click", () =>
        this.ajouterNombre(this.nombreDeLaLigneLibre())
      );
      return table;
    },
    /** Le nombre tapé dans une ligne devient ce nombre-là (rien tant que la saisie n'en est pas un du niveau). */
    lireLaLigne(ligne, place) {
      const n = nombreDesCases(/** @type {ElementDePage} */ (ligne), this.colonnesTableau());
      if (n === null || n > this.maxNombre()) return;
      this.choisirNombre(place);
      this.poserNombre(n);
    },
    /** Ce qui est déjà écrit dans la première ligne libre, pour en faire un nombre ; 0 si rien de lisible n'y est. */
    nombreDeLaLigneLibre() {
      const ligne = $("#surfaceDuTableau .ligneNumeration:not(.tableauNumerationNombre, .ligneDuResultat)"),
        n = ligne && nombreDesCases(ligne, this.colonnesTableau());
      return n && n <= this.maxNombre() ? n : 0;
    },
    /** Met chaque ligne à jour, sauf celle où l'on tape : ses chiffres, sa couleur, le nombre actif, la colonne qui
     *  départage les nombres une fois la comparaison montrée. */
    majLignesDesNombres() {
      const nombres = this.nombres(),
        plusieurs = nombres.length > 1,
        comparaisonMontree = this.actionDesNombres() === "comparer" && this.reponseMontree(),
        rangDecisif = comparaisonMontree ? rangQuiDepartage(nombres, rangsActifs()) : null;
      document.querySelectorAll("#surfaceDuTableau .tableauNumerationNombre").forEach((ligne, place) => {
        ligne.classList.toggle("ligneActive", plusieurs && place === this.nombreActif());
        if (plusieurs) ligne.style.setProperty("--couleur-du-nombre", couleurDuNombre(place));
        ligne
          .querySelectorAll("input")
          .forEach(champ => champ.classList.toggle("colonneAllumee", champ.dataset.rangChamp === rangDecisif));
        if (!ligne.contains(document.activeElement)) this.ecrireLeNombre(ligne, nombres[place]);
      });
      this.majLigneDuResultat();
    },
    /** Écrit un nombre dans sa ligne, un chiffre par colonne. */
    ecrireLeNombre(ligne, n) {
      const parRang = this.chiffres(n);
      ecrireLesChiffres(
        ligne,
        this.colonnesTableau().map(rang => parRang[rang])
      );
    },
    /** La ligne du résultat : libre tant que la somme est cachée, puis remplie. Au CP, 85 + 47 s'y écrit 13 | 2. */
    majLigneDuResultat() {
      const ligne = $("#surfaceDuTableau .ligneDuResultat");
      if (!ligne) return;
      const montree = this.reponseMontree();
      if (!montree && !ligne.classList.contains("resultatMontre")) return;
      ligne.classList.toggle("resultatMontre", montree);
      const rangs = [...this.colonnesTableau()].reverse();
      if (montree)
        ecrireLesChiffres(
          ligne,
          comptesParRang(this.sommeDesNombres(), rangs).map(compte => compte.combien)
        );
      else ligne.querySelectorAll("input").forEach(champ => (champ.value = ""));
    },
  })
);
