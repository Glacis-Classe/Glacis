/* Les fenêtres de dialogue d'un écran protégé par le code (DialogueProtege) : les mêmes que Dialogue, mais aucune ne s'ouvre
   une fois Glacis verrouillé.
   Couche : socle (coeur/). Emploie les dialogues et le code ; employé par les écrans protégés, à la place de Dialogue.
   Données : aucune.
   Accroches : annonce « verrou:texte » (un texte validé avant une question que le verrou a arrêtée).
   Pourquoi ainsi : entre le code et la question, il y a souvent une lecture du dossier, et Glacis peut se verrouiller avant
     qu'elle finisse. La question reste alors sans réponse, comme celle que le verrou ferme à l'écran, et Glacis le dit. Elle ne
     se garde pas pour plus tard : « Effacer ? » qui revient une heure après, hors de propos, se confirmerait par réflexe.
     Quel dialogue est protégé se décide dans tests/logique/ecrans-proteges.test.js. */
import { Code } from "./code-protection.js";
import { Crochets } from "./crochets.js";
import { Dialogue } from "./dialogues.js";
import { toast } from "./messages.js";

/** Vrai si la fenêtre peut s'ouvrir ; sinon, dit que le travail s'est arrêté, sans dire lequel : la classe peut lire. */
function peutSOuvrir() {
  if (Code.permetDOuvrir()) return true;
  toast(
    "Glacis s'est verrouillé avant la fin de ce que vous faisiez. Donnez le code, puis vérifiez où vous en étiez.",
    "warn",
    9000
  );
  return false;
}

/** Les mêmes que Dialogue (coeur/dialogues.js) ; la réponse peut manquer.
 *  @typedef {{ouvrir: <Reponse>(contenuHtml: string,
 *      monter: (dialogue: HTMLElement, fermer: import("./dialogues.js").FermetureDeDialogue<Reponse>) => void) => Promise<?Reponse>,
 *    confirmer: typeof Dialogue.confirmer, saisir: typeof Dialogue.saisir}} MembresDuDialogueProtege */

/** Les fenêtres de dialogue d'un écran protégé ; verrouillé, la réponse est celle d'une fenêtre fermée sans répondre.
 *  @type {MembresDuDialogueProtege} */
const DialogueProtege = {
  /** Ouvre une fenêtre de dialogue et rend la réponse choisie. */
  async ouvrir(contenuHtml, monter) {
    return peutSOuvrir() ? Dialogue.ouvrir(contenuHtml, monter) : null;
  },
  /** Pose une question fermée. */
  async confirmer(texteHtml, options) {
    return peutSOuvrir() && Dialogue.confirmer(texteHtml, options);
  },
  /** Demande un texte. */
  async saisir(options) {
    return peutSOuvrir() ? Dialogue.saisir(options) : null;
  },
};

/** Un texte déjà validé, dont la suite vient d'être arrêtée par le verrou (« Est-ce le même élève ? » reste sans réponse) :
 *  il est rendu quand l'enseignant redonne le code. Sans effet s'il a lui-même renoncé.
 *  @param {string} champ ce que c'était, pour la fenêtre qui le rend @param {string} texte */
function garderLeTexte(champ, texte) {
  if (texte && Code.defini() && !Code.permetDOuvrir()) Crochets.annoncer("verrou:texte", { champ, texte });
}

export { DialogueProtege, garderLeTexte };
