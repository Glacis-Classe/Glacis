/* Les écrans protégés par le code : chacun s'inscrit une fois, là où il demande le code, avec de quoi se fermer ou se
   redessiner. « Verrouiller », et les 30 minutes sans rien faire, les parcourent tous.
   Couche : socle (coeur/). Emploie les dialogues et les fenêtres ; parcouru par code-protection.js ; employé par tous les
     écrans qui demandent le code.
   Données : aucune.
   Accroches : annonce « fenetres:fermees » (code-protection.js annonce « verrou:ferme » et « verrou:ouvert »).
   Pourquoi ainsi : le verrou ne connaît aucun écran par son nom, donc il ne peut pas en oublier. Code.exiger ne prend qu'un
     écran inscrit, et l'inscription oblige à dire ce qui reste à l'écran une fois le code donné : un nouvel écran protégé
     se referme sans que personne ait à y penser (tests/logique/ecrans-proteges.test.js, tests/verrou_ferme_tout.py). */
import { Crochets } from "./crochets.js";
import { Dialogue } from "./dialogues.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { cleDuPanneau, panneauOuvert } from "./panneaux-identifiants.js";
import { Panneaux } from "./panneaux.js";

/** Un écran protégé inscrit. `nom` : ce que dit la fenêtre du code ; `fenetres` : les panneaux flottants à fermer ;
 *  `refermer` : ce qu'il faut redessiner ou arrêter en plus ; `saisies` : les champs que seul un bouton enregistre.
 *  @typedef {{nom: string, fenetres: string[], refermer: ?() => unknown, saisies: string, seulementUnGeste?: true}} EcranProtege */
/** Ce qui reste à l'écran une fois le code donné : des fenêtres, un écran à redessiner, ou rien (`seulementUnGeste` : le
 *  code est redemandé à chaque geste, et ce qui s'ouvre est une fenêtre de dialogue, que le verrou ferme toujours).
 *  @typedef {{fenetres: string[], refermer?: () => unknown, saisies?: string} |
 *    {refermer: () => unknown, saisies?: string} | {seulementUnGeste: true}} CeQuiReste */
/** Un texte que l'enseignant écrivait et que rien n'avait enregistré : le nom du champ et ce qu'il contient.
 *  @typedef {{champ: string, texte: string}} TexteEnCours */

/** Une ligne ou un texte libre ; ni un nombre, ni une date, ni un réglage : ils se refont d'un geste. */
const CHAMPS_DE_TEXTE = "textarea, input:not([type]), input[type=text]";

/** L'étiquette d'un champ, sans l'aide écrite en petit à côté ni le contenu du champ.
 *  @param {HTMLInputElement|HTMLTextAreaElement} champ */
function etiquetteDuChamp(champ) {
  const etiquette = /** @type {HTMLElement|undefined} */ (champ.labels?.[0]?.cloneNode(true));
  etiquette?.querySelectorAll("small, textarea").forEach(aCote => aCote.remove());
  return etiquette?.textContent;
}
/** Le nom d'un champ : le titre de sa fenêtre, puis son étiquette. @param {HTMLInputElement|HTMLTextAreaElement} champ */
function nomDuChamp(champ) {
  const fenetre = champ.closest(".fenetreDialogue, .panel"),
    titre = fenetre?.querySelector(".titreDuPanneau, h2, h3")?.textContent,
    etiquette = champ.getAttribute("aria-label") || etiquetteDuChamp(champ);
  return [titre, etiquette]
    .map(nom => nom?.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" : ");
}

/** Un champ dont le texte vient de l'enseignant : changé à la main, ou proposé avec ce qu'il a tapé dans une fenêtre d'avant
 *  (data-deja-tape). @param {HTMLInputElement|HTMLTextAreaElement} champ */
const aEteTape = champ => champ.value !== champ.defaultValue || champ.hasAttribute("data-deja-tape");
/** Les textes tapés et pas encore enregistrés, parmi des champs. @param {string} choix @returns {TexteEnCours[]} */
function textesChanges(choix) {
  const champs = /** @type {NodeListOf<HTMLInputElement|HTMLTextAreaElement>} */ (document.querySelectorAll(choix));
  return [...champs]
    .filter(champ => !champ.readOnly && champ.value.trim() && aEteTape(champ))
    .map(champ => ({ champ: nomDuChamp(champ), texte: champ.value }));
}

/** Tous les écrans protégés, dans l'ordre où leurs modules se chargent. */
const EcransProteges = {
  /** @type {EcranProtege[]} */
  liste: [],
  /** Ce que l'enseignant écrivait et qu'un bouton « Enregistrer » n'a pas encore pris : dans la fenêtre de dialogue et dans
   *  les champs que chaque écran a déclarés (`saisies`). @returns {TexteEnCours[]} */
  textesEnCours() {
    const dansUnDialogue = CHAMPS_DE_TEXTE.split(", ").map(champ => ".fenetreDialogue " + champ),
      declares = this.liste.flatMap(({ saisies }) => saisies || []);
    return textesChanges([...dansUnDialogue, ...declares].join(", "));
  },
  /** Vrai si ce panneau flottant est la fenêtre d'un écran protégé. @param {string} id */
  aLaFenetre(id) {
    return this.liste.some(({ fenetres }) => fenetres.includes(id));
  },
  /** Ferme tout : la fenêtre de dialogue (sans réponse : rien n'est enregistré), le menu ouvert, puis chaque écran. Un
   *  écran qui échoue est noté dans le journal des erreurs et n'empêche pas de fermer les suivants. */
  refermerTout() {
    document.querySelectorAll(".fondDeDialogue").forEach(rendreMuet);
    Dialogue.fermer?.(null);
    document
      .querySelectorAll(".menuFlottant:popover-open")
      .forEach(menu => /** @type {HTMLElement} */ (menu).hidePopover());
    for (const { nom, fenetres, refermer } of this.liste)
      for (const fermer of [...fenetres.map(id => () => fermerSansTrace(id)), () => refermer?.()])
        try {
          fermer();
        } catch (e) {
          JournalErreurs.rattrapee(e, `verrou : ${nom}`);
        }
  },
  /** Ferme toutes les fenêtres flottantes, protégées ou non, réduites comprises : l'une d'elles peut montrer un élève qui n'existera
   *  plus, et l'enregistrer de nouveau. Les champs enregistrés en les quittant le sont ; les textes qu'un bouton n'a pas pris sont
   *  annoncés (« fenetres:fermees »), pour être rendus. @param {string[]} saufs celles qui restent */
  fermerLesFenetres(saufs) {
    const textes = this.textesEnCours();
    for (const panneau of document.querySelectorAll(".panel"))
      if (!saufs.includes(cleDuPanneau(panneau))) fermerSansTrace(cleDuPanneau(panneau));
    if (textes.length) Crochets.annoncer("fenetres:fermees", textes);
  },
};

/** Ce morceau d'écran va disparaître : plus rien de ce qu'il contient ne répond. La fenêtre où l'on choisit un fichier
 *  appartient au système, le verrou ne la ferme pas : sans cela, le fichier choisi ensuite serait encore pris.
 *  @param {Element} element */
function rendreMuet(element) {
  for (const typeDeGeste of ["change", "input", "click"])
    element.addEventListener(typeDeGeste, evenement => evenement.stopImmediatePropagation(), true);
}

/** Ferme une fenêtre et la copie qui en jouerait la sortie (coeur/animations.js) : elle montre encore ce qui y était écrit.
 *  @param {string} id */
function fermerSansTrace(id) {
  const panneau = panneauOuvert(id);
  if (panneau) {
    rendreMuet(panneau);
    Panneaux.fermer(id);
  }
  document.querySelectorAll(`[data-sortie="${CSS.escape(id)}"]`).forEach(copie => copie.remove());
}

/** Inscrit un écran protégé ; rend de quoi demander son code : Code.exiger(écran).
 *  @param {string} nom ce qu'on ouvre, écrit dans la fenêtre du code (« Résultats des élèves »)
 *  @param {CeQuiReste} ceQuiReste ce que le verrou doit fermer ou redessiner @returns {EcranProtege} */
function declarerEcranProtege(nom, ceQuiReste) {
  const ecran = { nom, fenetres: [], refermer: null, saisies: "", ...ceQuiReste };
  EcransProteges.liste.push(ecran);
  return ecran;
}

export { EcransProteges, rendreMuet, declarerEcranProtege };
