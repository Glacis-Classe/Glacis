/* Les prénoms en colonnes : combien de colonnes tiennent dans la fenêtre, à chaque changement de sa largeur.
   Couche : fonctions (eleves/). Emploie ordre-des-prenoms.js ; employé par l'appel, la cantine et le tirage, là où les prénoms
     sont des boutons côte à côte.
   Données : aucune ; lit la disposition choisie (OrdreDesPrenoms.enColonnes).
   Accroches : aucune ; pose la classe « enColonnes » et la variable --colonnes, lues par ordre-des-prenoms.css.
   Pourquoi ainsi : la feuille de style sait mettre des prénoms en colonnes, mais pas éviter une largeur vide à droite : elle
     réserve 6 colonnes à 20 prénoms qui n'en remplissent que 5. Le compte se fait donc ici. */
import { OrdreDesPrenoms } from "./ordre-des-prenoms.js";

/** Le nombre de colonnes vraiment remplies, de haut en bas, quand il en tient tant dans la largeur.
 *  @param {number} possibles les colonnes qui tiennent @param {number} effectif les prénoms à montrer */
function colonnesRemplies(possibles, effectif) {
  const parColonne = Math.ceil(effectif / Math.max(1, possibles));
  return Math.max(1, Math.ceil(effectif / Math.max(1, parColonne)));
}

/** Donne à la liste le plus de colonnes possible sans couper un prénom : une colonne de moins tant qu'un mot dépasse.
 *  @param {HTMLElement} liste */
function ajusterLesColonnes(liste) {
  const etiquettes = [...liste.children],
    { columnWidth, columnGap } = getComputedStyle(liste),
    ecart = parseFloat(columnGap) || 0,
    largeurMinimale = parseFloat(columnWidth) || liste.clientWidth || 1;
  let colonnes = Math.floor((liste.clientWidth + ecart) / (largeurMinimale + ecart));
  do {
    colonnes = colonnesRemplies(colonnes, etiquettes.length);
    liste.style.setProperty("--colonnes", String(colonnes));
    colonnes--;
  } while (colonnes >= 1 && etiquettes.some(etiquette => etiquette.scrollWidth > etiquette.clientWidth));
}

/** Suit la largeur des listes affichées ; une liste redessinée n'est plus dans la page : on ne la suit plus. */
const largeurs =
  typeof ResizeObserver === "function"
    ? new ResizeObserver(changements => {
        for (const { target } of changements)
          if (target.isConnected) ajusterLesColonnes(/** @type {HTMLElement} */ (target));
          else largeurs?.unobserve(target);
      })
    : null;

/** Dispose les prénoms d'une liste qui vient d'être dessinée, selon le choix de la fonctionnalité.
 *  @param {HTMLElement} liste @param {import("./ordre-des-prenoms.js").Fonctionnalite} fonctionnalite */
function disposerLesPrenoms(liste, fonctionnalite) {
  const enColonnes = OrdreDesPrenoms.enColonnes(fonctionnalite);
  liste.classList.toggle("enColonnes", enColonnes);
  if (!enColonnes) return largeurs?.unobserve(liste);
  ajusterLesColonnes(liste);
  largeurs?.observe(liste);
}

export { colonnesRemplies, disposerLesPrenoms };
