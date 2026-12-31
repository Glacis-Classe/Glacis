/* Résultats · efface du dossier ce que l'ancienne fenêtre « Livret (LSU) » y avait enregistré : INE et accompagnements
   des élèves, école, classe, noms de la direction et de l'enseignant.
   Couche : fonctions (resultats/). Emploie coeur/ (dialogues, crochets, démarrage) et resultats.js (les données).
   Données : lit les résultats (resultats/resultats.json) et n'y laisse, dans « lsu », que le découpage de l'année
     (Resultats.enregistrer). Les sauvegardes déjà faites ne sont pas touchées.
   Accroches : écoute « rafraichir », annoncé au démarrage, quand le dossier est relu et quand une sauvegarde est reprise.
   Pourquoi ainsi : ces informations préparaient un export vers le livret scolaire unique qui n'existe pas. Garder des
     données d'élèves qui ne servent à rien serait contraire à la minimisation (RGPD, article 5). Une fenêtre prévient
     d'abord. Rien n'est réécrit quand il n'y a rien à effacer. Une version plus ancienne de Glacis, sur un autre
     poste, peut remettre ces informations : elles sont donc cherchées à chaque fois, sans garder la trace d'un premier
     passage. */
import { demarre } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").DonneesDesResultats} DonneesDesResultats */
/** @typedef {import("./resultats.js").LivretLsu} LivretLsu */
/** Une personne (direction, enseignant). @typedef {{civ?: string, nom?: string, prenom?: string}} Personne */
/** Ce que la fenêtre retirée enregistrait dans « lsu », en plus du découpage. @typedef {{ecole?: string, uai?: string, classe?: string,
 *  idBe?: string | number, direction?: Personne, enseignant?: Personne,
 *  eleves?: Record<string, {ine?: string, acc?: string[]}>}} InformationsLsu */

/** L'avertissement, sans aucun prénom : la fenêtre peut s'ouvrir devant la classe. */
const AVERTISSEMENT = html`<h3>Des informations en moins dans le dossier de la classe</h3>
  <p>La fenêtre « Livret (LSU) » n'existe plus : elle préparait un envoi vers le livret scolaire unique que Glacis ne fait
    pas. Glacis efface donc ce qui y avait été saisi : l'INE et les accompagnements des élèves, l'école, la classe, les
    noms de la direction et de l'enseignant.</p>
  <p>Les évaluations, les appréciations et les positionnements ne changent pas. Les sauvegardes déjà faites gardent
    encore ces informations.</p>
  <div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>J'ai compris</button></div>`;

/** Vrai si une information de la fenêtre retirée a été saisie (la civilité seule ne compte pas : elle était choisie
 *  d'avance). @param {(Partial<LivretLsu> & InformationsLsu) | undefined} lsu */
function informationsLsuSaisies(lsu) {
  if (!lsu) return false;
  const personnes = [lsu.direction, lsu.enseignant].flatMap(personne => [personne?.nom, personne?.prenom]),
    informations = Object.values(lsu.eleves || {}).flatMap(eleve => [eleve?.ine, ...(eleve?.acc || [])]);
  return [lsu.ecole, lsu.uai, lsu.classe, lsu.idBe, ...personnes, ...informations].some(Boolean);
}
/** Les résultats sans ces informations : du livret, seul le découpage de l'année reste.
 *  @param {DonneesDesResultats} donnees @returns {DonneesDesResultats} */
const sansInformationsLsu = donnees => ({ ...donnees, lsu: { nombrePeriodes: donnees.lsu.nombrePeriodes } });

/** Vrai une fois l'avertissement montré : fermé sans « J'ai compris » (Échap, le verrou), il n'efface rien et revient à la
 *  prochaine ouverture de Glacis. */
let avertissementMontre = false;
/** Prévient, puis efface ; ne fait rien avant « Commencer », ni dans un dossier ouvert en lecture seule, ni tant qu'une autre
 *  fenêtre attend une réponse : la prochaine fois que l'écran se rafraîchit la remplace. */
async function effacerLesInformationsLsu() {
  if (avertissementMontre || !demarre || Dialogue.fermer || Store.lectureSeule) return;
  if (!informationsLsuSaisies(Resultats.donnees().lsu)) return;
  avertissementMontre = true;
  const compris = await Dialogue.ouvrir(AVERTISSEMENT, (fenetre, fermer) => {
    elementExige("[data-ok]", fenetre).onclick = () => fermer(true);
  });
  if (!compris) return;
  avertissementMontre = false; // un autre dossier de classe peut en porter aussi
  Resultats.enregistrer(sansInformationsLsu(Resultats.donnees())); // relus : ils ont pu changer pendant ce temps
}
Crochets.sur("rafraichir", () => effacerLesInformationsLsu());

export { informationsLsuSaisies, sansInformationsLsu };
