/* Rendre un texte à l'enseignant : ce qu'il vient d'écrire ne peut plus aller nulle part (un autre poste a retiré l'activité,
   la phase ou la fiche), ou son texte prend la place de celui qu'un autre poste venait d'écrire dans le même champ. Le texte
   qui ne sera pas enregistré s'affiche dans une fenêtre, prêt à être copié.
   Couche : fonctions (preparer/) ; emploie le socle (fenêtres de dialogue, messages) ; employé par la grille, Le jour et
     les fiches de préparation.
   Données : aucune.
   Accroches : Cadence.chaque(1) : le texte qui attend se montre dès que la place est libre ; écoute « verrou:ferme » (ce que
     l'enseignant écrivait quand Glacis s'est verrouillé), « verrou:texte » (ce qu'il venait de valider), « verrou:ouvert », et « fenetres:fermees ».
   Pourquoi ainsi : un texte tapé ne se perd jamais en silence. Une fenêtre de dialogue en remplace une autre sans prévenir :
     tant que le texte n'a pas été vu, il se remontre dès que la place est libre. Ce que l'enseignant écrivait avant le verrou
     attend son code ; ce qui s'écrit ensuite, dans un écran ouvert à tous, se montre tout de suite. */
import { Cadence } from "../coeur/cadence.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";

/** Les gestes de la fenêtre : copier, fermer, et rien au clic à côté, qui emporterait le texte.
 *  @param {HTMLElement} dialogue @param {() => void} fermer */
function brancherLaFenetre(dialogue, fermer) {
  const zone = /** @type {HTMLTextAreaElement} */ (elementExige("#texteDialogueRendu", dialogue));
  elementExige("[data-ok]", dialogue).onclick = () => fermer();
  elementExige("[data-copier]", dialogue).onclick = async () => {
    try {
      await navigator.clipboard.writeText(zone.value);
      fermer();
    } catch {
      // copie refusée par le navigateur : le texte reste choisi, prêt pour Ctrl+C
      zone.select();
      toast("Le texte est sélectionné : copiez-le avec Ctrl+C.", "warn");
    }
  };
  const fond = /** @type {HTMLElement} */ (dialogue.parentElement);
  fond.addEventListener(
    "pointerdown",
    evenement => evenement.target === fond && evenement.stopImmediatePropagation(),
    true
  );
  setTimeout(() => {
    zone.focus();
    zone.select();
  }, 30);
}

/** Les textes à rendre, du plus ancien au plus récent : le premier est à l'écran, ou attend que la place se libère.
 *  apresLeCode : il attend que l'enseignant redonne le code.
 *  @typedef {{titre: string, explication: string, texte: string, apresLeCode: boolean}} TexteARendre @type {TexteARendre[]} */
const aRendre = [];

/** Vrai du verrou jusqu'au code. */
let attendLeCode = false;
/** Glacis est-il encore verrouillé, ou confié à un remplaçant ? Un code retiré entre-temps, sur un autre poste, n'est plus à attendre. */
const verrouille = () => Code.confie() || (attendLeCode && Code.defini());

/** Une fenêtre de dialogue est-elle à l'écran ? */
const placePrise = () => !!document.querySelector(".fondDeDialogue");

/** Ce texte peut-il se montrer maintenant ? @param {TexteARendre} rendu */
const peutSeMontrer = ({ apresLeCode }) => !(apresLeCode && verrouille());

/** Montre le premier texte à rendre, si aucune fenêtre de dialogue n'est à l'écran, jusqu'à ce que l'enseignant le ferme. */
function montrerLePremier() {
  const premier = aRendre.find(peutSeMontrer);
  if (!premier || placePrise()) return;
  const { titre, explication, texte } = premier;
  Dialogue.ouvrir(
    html`<h3>${titre}</h3><p>${explication}</p>
      <textarea id="texteDialogueRendu" rows="6" readonly aria-label="Le texte à copier">${texte}</textarea>
      <div class="boutonsDialogue"><button class="btn" data-copier>Copier le texte</button>\
<button class="btn actionPrincipale" data-ok>Fermer</button></div>`,
    brancherLaFenetre
  ).then(() => {
    // une autre fenêtre avait pris sa place, ou le verrou l'a fermée sans qu'on ait pu copier : elle se remontrera
    if (!peutSeMontrer(premier) || placePrise()) return;
    aRendre.splice(aRendre.indexOf(premier), 1);
    montrerLePremier();
  });
}
Cadence.chaque(1, montrerLePremier);

/** Montre un texte à copier, dès que la place est libre. @param {string} titre @param {string} explication
 *  @param {string} texte */
function montrerLeTexte(titre, explication, texte) {
  aRendre.push({ titre, explication, texte, apresLeCode: false });
  montrerLePremier();
}

/** Garde ces textes jusqu'au code, et le dit. @param {{champ: string, texte: string}[]} textes */
function garderJusquAuCode(textes) {
  attendLeCode = true;
  const seul = textes.length === 1;
  aRendre.push({
    titre: "Ce que vous écriviez quand Glacis s'est verrouillé",
    explication: `${seul ? `Votre texte (${textes[0].champ})` : "Ce texte"} n'est enregistré nulle part : copiez-le pour le remettre où vous voulez.`,
    texte: seul ? textes[0].texte : textes.map(({ champ, texte }) => `${champ}\n${texte}`).join("\n\n"),
    apresLeCode: true,
  });
  toast(
    Code.defini()
      ? "Glacis est verrouillé. Le texte que vous écriviez vous sera rendu quand vous donnerez le code, si Glacis reste ouvert."
      : "Un remplacement commence. Le texte que l'enseignant écrivait lui sera rendu à la fin, si Glacis reste ouvert.",
    "warn"
  );
}
Crochets.sur("verrou:ferme", textes => {
  attendLeCode = true;
  for (const rendu of aRendre) rendu.apresLeCode = true; // ceux qui attendaient déjà étaient à l'enseignant
  if (textes.length) garderJusquAuCode(textes);
});
/* une fenêtre que Glacis a fermée de lui-même : le texte n'attend pas le code, il vient d'être donné */
Crochets.sur("fenetres:fermees", textes => {
  for (const { champ, texte } of textes)
    montrerLeTexte(
      "Ce que vous écriviez dans une autre fenêtre",
      `Glacis l'a fermée avant d'effacer l'élève. Votre texte (${champ}) n'est enregistré nulle part : copiez-le pour le remettre où vous voulez.`,
      texte
    );
});
Crochets.sur("verrou:texte", texte => garderJusquAuCode([texte]));
/* il se montre à la seconde suivante : la fenêtre pour laquelle le code est donné s'ouvre d'abord */
Crochets.sur("verrou:ouvert", () => {
  attendLeCode = false;
});

/** Rend ce qui vient d'être tapé pour une chose qui n'existe plus. @param {{titre?: string}} disparue l'activité, la phase
 *  ou la fiche, telle que l'écran la montrait @param {string} champ « Séance du jour »… @param {string} texte ce qui a été
 *  tapé @param {string} [quoi] ce qui lui est arrivé */
function rendreLeTexte({ titre }, champ, texte, quoi = "Cette activité a été retirée ou déplacée") {
  montrerLeTexte(
    `« ${titre || "Sans titre"} » n'est plus là`,
    `${quoi} pendant que vous écriviez, sans doute sur un autre poste. Votre texte (${champ}) n'est ` +
      "enregistré nulle part : copiez-le pour le remettre où vous voulez.",
    texte
  );
}

/** Les deux postes ont écrit dans le même champ : le texte d'ici est gardé, celui de l'autre poste est montré.
 *  @param {string} champ @param {string} texte celui de l'autre poste */
function montrerLAutreTexte(champ, texte) {
  montrerLeTexte(
    `« ${champ} » a aussi été écrit sur un autre poste`,
    "Votre texte est enregistré. Voici celui de l'autre poste, qu'il remplace : copiez ce que vous voulez en garder.",
    texte
  );
}

export { rendreLeTexte, montrerLAutreTexte };
