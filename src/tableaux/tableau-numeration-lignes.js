/* Tableau Numération, le tableau de numération : ses colonnes (unités, dizaines…), une ligne par nombre, où l'on peut le
   taper, et ses lignes libres. Avec un seul nombre : sa ligne puis deux lignes libres, dont la première peut devenir un
   deuxième nombre (« + »). Avec plusieurs : une ligne par nombre, à sa couleur ; sur le fond commun, déposer un
   élément sur la ligne d'un nombre le lui donne (manipulation-lignes.js) ; séparés, chaque ligne est en face de la bande de
   son nombre.
   Couche : fonctions (tableaux/).
   Données : aucune en propre ; les nombres tapés sont enregistrés par Tableau.poserNombre.
   Accroches : aucune ; un appui n'importe où hors des cases sort de la saisie.
   Pourquoi ainsi : sorti de tableau-numeration.js, qui garde le nombre, ses touches et ses options. Membres ajoutés à Tableau
     par declarerPartie. */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { Manip } from "./manipulation.js";
import { couleurDuNombre } from "./styles-des-nombres.js";
import { RANGS, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{colonnesTableau: () => string[], elTableDeNumeration: () => HTMLElement,
 *    lireLaLigne: (ligne: HTMLElement, place: number, caseQuittee?: boolean) => void, nombreDeLaLigneLibre: () => number,
 *    majLignesDesNombres: () => void}} MembresDesLignesDuTableau */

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

/** Une ligne sans nombre, libre : on y écrit ce qu'on veut.
 *  @param {string[]} colonnes @param {unknown} [enPlus] ce qui suit les cases */
function ligneLibreHtml(colonnes, enPlus = "") {
  return html`<div class="ligneNumeration">${colonnes.map(
    rang =>
      html`<input class="celluleNombre" aria-label="Case de la colonne ${rang}" maxlength="2" inputmode="numeric" data-rang-champ="${rang}" style="color:var(--c${rang})">`
  )}${enPlus}</div>`;
}

/** Les lignes sous les nombres : deux lignes libres avec un seul nombre, rien avec plusieurs.
 *  @param {string[]} colonnes */
function lignesDuBasHtml(colonnes) {
  if (Tableau.plusieursNombres()) return "";
  const ajout = html`<button type="button" class="ajoutSurLaLigne" data-ajouter-nombre title="Faire de cette ligne un deuxième nombre, à additionner ou à comparer"
    aria-label="Faire de cette ligne un deuxième nombre">${svg("ajouter")}</button>`;
  return html`${ligneLibreHtml(colonnes, ajout)}${ligneLibreHtml(colonnes)}`;
}

/** Ce qu'une ligne écrit dans chaque case. @param {ElementDePage} ligne @param {string[]} colonnes
 *  @returns {import("./tableaux.js").ChiffresParRang} */
function comptesDesCases(ligne, colonnes) {
  const comptes = Tableau.chiffres(0);
  ligne.querySelectorAll("input").forEach((champ, colonne) => (comptes[colonnes[colonne]] = Number(champ.value) || 0));
  return comptes;
}

/** Le nombre écrit dans les cases d'une ligne ; null si l'une d'elles contient autre chose que des chiffres.
 *  @param {ElementDePage} ligne @param {string[]} colonnes @returns {number | null} */
function nombreDesCases(ligne, colonnes) {
  const valeurs = [...ligne.querySelectorAll("input")].map(champ => champ.value.trim());
  if (valeurs.some(saisie => saisie && !/^\d{1,2}$/.test(saisie))) return null;
  return colonnes.reduce((total, rang, colonne) => total + (+valeurs[colonne] || 0) * RANGS[rang].valeur, 0);
}

/** Écrit un nombre dans les cases d'une ligne : rien devant lui, « 0 » aux unités pour zéro. Chaque case cherche le chiffre
 *  de son rang : quand le niveau vient de changer, la ligne a encore ses anciennes colonnes.
 *  @param {ElementDePage} ligne @param {Record<string, number>} parRang */
function ecrireLesChiffres(ligne, parRang) {
  const champs = [...ligne.querySelectorAll("input")],
    chiffres = champs.map(champ => parRang[champ.dataset.rangChamp ?? ""] ?? 0),
    haut = chiffres.findIndex(chiffre => chiffre > 0),
    premier = haut < 0 ? chiffres.length - 1 : haut;
  champs.forEach((champ, colonne) => {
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
          champ.addEventListener("change", () => this.lireLaLigne(ligne, place, true));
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
    /** Le nombre tapé dans une ligne devient ce nombre-là (rien tant que la saisie n'en est pas un du niveau). Avec plusieurs
     *  nombres, « 3 | 12 » pose 3 dizaines et 12 unités, une fois la case quittée : en tapant « 12 », on passe par « 1 », et
     *  les éléments déjà là partiraient avec leurs couleurs. */
    lireLaLigne(ligne, place, caseQuittee = false) {
      const colonnes = this.colonnesTableau(),
        n = nombreDesCases(ligne, colonnes);
      if (n === null || n > this.maxNombre()) return;
      if (!caseQuittee) this.choisirNombre(place);
      const comptes = comptesDesCases(ligne, colonnes),
        enTrop = colonnes.slice(1).some(rang => comptes[rang] > 9),
        telQuel = this.plusieursNombres() && (enTrop || this.echangeAFaire(place));
      // un nombre ordinaire est posé en le tapant ; le poser encore en quittant la case remplacerait l'élément qu'on vient
      // de prendre, et le geste serait perdu
      if (!telQuel && !caseQuittee) this.poserNombre(n);
      if (!telQuel || !caseQuittee) return;
      const ecrits = this.chiffresEcrits(place),
        changes = colonnes.filter(rang => comptes[rang] !== ecrits[rang]).map(rang => [rang, comptes[rang]]);
      if (changes.length) Manip.poserLesComptes(place, Object.fromEntries(changes));
    },
    /** Ce qui est déjà écrit dans la première ligne libre, pour en faire un nombre ; 0 si rien de lisible n'y est. */
    nombreDeLaLigneLibre() {
      const ligne = $("#surfaceDuTableau .ligneNumeration:not(.tableauNumerationNombre)"),
        n = ligne && nombreDesCases(ligne, this.colonnesTableau());
      return n && n <= this.maxNombre() ? n : 0;
    },
    /** Met chaque ligne à jour, sauf celle où l'on tape : ce qu'on y écrit, sa couleur, le nombre actif. */
    majLignesDesNombres() {
      const plusieurs = this.plusieursNombres();
      document.querySelectorAll("#surfaceDuTableau .tableauNumerationNombre").forEach((ligne, place) => {
        ligne.classList.toggle("ligneActive", plusieurs && place === this.nombreActif());
        if (plusieurs) ligne.style.setProperty("--couleur-du-nombre", couleurDuNombre(place));
        if (!ligne.contains(document.activeElement)) ecrireLesChiffres(ligne, this.chiffresEcrits(place));
      });
    },
  })
);
