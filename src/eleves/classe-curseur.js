/* Élèves de la classe, la saisie : on tape un prénom, Entrée l'enregistre, et la suite de la frappe reste dans la fenêtre.
   Couche : fonctions (eleves/), partie du panneau de classe.js. Emploie coeur/page.js.
   Données : aucune ; donne le prénom tapé à la fonction reçue.
   Accroches : aucune.
   Pourquoi ainsi : chaque prénom changé redessine la fenêtre, donc détruit le champ où l'on écrit : le curseur se perdait et
     les lettres suivantes partaient en raccourcis clavier. Le curseur, et ce qui a été tapé pendant l'enregistrement,
     passent dans le champ neuf. Les dates ne sont pas concernées : les changer ne redessine rien. */
import { $ } from "../coeur/page.js";

/** Un champ où l'on écrit un prénom. @param {?Element} element @returns {element is HTMLInputElement} */
const estChampDePrenom = element => element instanceof HTMLInputElement && element.type === "text";

/** De quoi retrouver le même champ dans la fenêtre redessinée : son identifiant, sinon son rang dans la liste.
 *  @param {HTMLInputElement} champ */
const selecteurDuChamp = champ => (champ.id ? "#" + champ.id : `[data-nom="${champ.dataset.nom}"]`);

/** Redessine la fenêtre ; le champ de prénom où l'on écrivait garde le curseur et le texte pas encore enregistré.
 *  @param {HTMLElement} conteneur @param {() => void} dessiner */
function redessinerSansCouperLaSaisie(conteneur, dessiner) {
  const actif = document.activeElement,
    champ = estChampDePrenom(actif) && conteneur.contains(actif) ? actif : null,
    texteEnCours = champ && champ.value !== champ.defaultValue ? champ.value : null,
    [debut, fin] = [champ?.selectionStart ?? null, champ?.selectionEnd ?? null];
  if (champ) champ.onchange = champ.onblur = null; // un navigateur annonce parfois « quitté » le champ qu'on retire de la page
  dessiner();
  const champNeuf = champ && /** @type {?HTMLInputElement} */ ($(selecteurDuChamp(champ), conteneur));
  if (!champNeuf) return;
  if (texteEnCours !== null) champNeuf.value = texteEnCours;
  champNeuf.focus({ preventScroll: true });
  champNeuf.setSelectionRange(debut, fin);
}

/** Enregistre un prénom de la liste quand on le valide (Entrée) ou qu'on quitte son champ, une seule fois par changement.
 *  @param {HTMLInputElement} champ @param {(prenom: string) => unknown} enregistrer */
function suivreLePrenom(champ, enregistrer) {
  /** Enregistre le prénom tapé, s'il a changé depuis la dernière fois. */
  const valider = () => {
    if (champ.value === champ.defaultValue) return;
    champ.defaultValue = champ.value; // le texte de départ, pour savoir si l'on a recommencé à écrire
    enregistrer(champ.value);
  };
  champ.onchange = valider;
  // un texte remis dans un champ redessiné n'est pas, pour le navigateur, un changement à signaler
  champ.onblur = valider;
  /* Entrée enregistre et laisse le curseur dans le champ */
  champ.onkeydown = evenement => {
    if (evenement.key === "Enter") valider();
  };
}

export { redessinerSansCouperLaSaisie, suivreLePrenom };
