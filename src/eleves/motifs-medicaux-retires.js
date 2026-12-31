/* Fin des motifs de santé : « Maladie » et « Rendez-vous médical » deviennent « Motif donné » dans tous les jours déjà
   enregistrés, et l'enseignant est prévenu une fois.
   Couche : fonctions (eleves/). Emploie coeur/ (stockage, préférences, dialogues), appel.js (traduireLesMotifs),
     motifs-de-l-appel.js et fichiers-du-dossier.js ; n'offre rien.
   Données : change l'appel des fichiers du jour (suivi/AAAA-MM-JJ.json) par traduireLesMotifs, et leurs copies « ….conflit-… » ;
     préférences « motifsSansSante » (vrai quand tous les jours de ce dossier ont été revus) et « motifsADire » (ce que l'enseignant
     n'a pas encore lu).
   Accroches : écoute « dossier:branche » et « dossier:recharge » (revoir les jours), « rafraichir » (revoir ceux du navigateur, sans
     dossier relié ; le dire à l'écran).
   Pourquoi ainsi : la préférence est rangée avec les jours, dans le dossier : une sauvegarde plus ancienne ramène les anciens
     motifs et l'absence de la préférence, donc tous les jours sont revus après une restauration. L'explication y est rangée aussi :
     Glacis fermé avant qu'elle soit lue, elle attend. Les notes de l'enseignant ne sont pas changées : lui seul sait ce qu'elles
     disent. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { demarre } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { traduireLesMotifs } from "./appel.js";
import { COPIE_D_UN_AUTRE_POSTE, fichiersDuDossier, texteDuFichier } from "./fichiers-du-dossier.js";
import { ditLaSante, motifsSansSante } from "./motifs-de-l-appel.js";

/** @typedef {import("./eleves-et-appel.js").FichierDuJour} FichierDuJour */

/** Ce que Glacis a changé, à dire à l'enseignant : le nombre de journées réécrites, et les jours AAAA-MM-JJ où une absence porte une
 *  note à relire. @typedef {{jours: number, notes: string[]}} BilanDesMotifs */

/** Le nombre de jours nommés dans l'explication, au plus. */
const JOURS_NOMMES = 8;

/** Réécrit un jour s'il porte un motif de santé ; dit s'il a changé, et si une absence de ce jour porte une note.
 *  @param {string} cle « jour:AAAA-MM-JJ » @returns {Promise<{change: boolean, aUneNote: boolean}>} */
async function revoirLeJour(cle) {
  const motifs = /** @type {?FichierDuJour} */ (await Store.regarderCle(cle))?.appel?.motifs,
    aUneNote = Object.values(motifs || {}).some(absence => absence?.note?.trim());
  if (!ditLaSante(motifs)) return { change: false, aUneNote };
  const { appel } = /** @type {FichierDuJour} */ (await Store.lireCle(cle)); // relu pour être écrit
  if (appel) traduireLesMotifs(dateDuTexte(cle.slice("jour:".length)), appel);
  return { change: true, aUneNote };
}
/** Réécrit la copie d'un jour faite par un autre poste (« ….conflit-… ») si elle porte un motif de santé. Une copie abîmée est
 *  laissée telle quelle. @param {import("./fichiers-du-dossier.js").FichierTrouve} copie */
async function revoirLaCopie(copie) {
  let jourLu;
  try {
    jourLu = /** @type {?FichierDuJour} */ (JSON.parse(await texteDuFichier(copie)));
  } catch (erreur) {
    if (erreur instanceof SyntaxError) return;
    throw erreur;
  }
  if (!jourLu?.appel || !ditLaSante(jourLu.appel.motifs)) return;
  jourLu.appel.motifs = motifsSansSante(jourLu.appel.motifs);
  await Store.ecrireSur(copie.chemin, JSON.stringify(jourLu, null, 2));
}
/** Revoit tous les jours enregistrés, passés et à venir, et leurs copies. Un jour illisible n'arrête pas les autres : tout
 *  recommencera au prochain démarrage. @returns {Promise<boolean>} vrai si tous les jours sont revus et enregistrés */
async function retirerLesMotifsDeSante() {
  let jours = 0,
    toutEstLu = true;
  /** @type {string[]} */
  const notes = [];
  for (const cle of await Store.clesDesJours())
    try {
      const { change, aUneNote } = await revoirLeJour(cle);
      if (change) jours++;
      if (aUneNote) notes.push(cle.slice("jour:".length));
    } catch (erreur) {
      toutEstLu = false;
      JournalErreurs.rattrapee(erreur, "motifs de l'appel : " + cle);
    }
  for (const copie of (await fichiersDuDossier("suivi")).filter(({ chemin }) => COPIE_D_UN_AUTRE_POSTE.test(chemin)))
    try {
      await revoirLaCopie(copie);
    } catch (erreur) {
      toutEstLu = false;
      JournalErreurs.rattrapee(erreur, "motifs de l'appel : " + copie.chemin);
    }
  if (jours) {
    const dejaChanges = Prefs.lire().motifsADire?.jours ?? 0; // un premier passage a pu s'arrêter en route
    Prefs.ecrire({ motifsADire: { jours: jours + dejaChanges, notes } });
  }
  return toutEstLu && (await Store.vider());
}

/** Les notes à relire, avec leurs jours. @param {string[]} notes AAAA-MM-JJ */
function notesARelireHtml(notes) {
  const jours = notes.map(date => date.split("-").reverse().join("/")),
    autres = jours.length - JOURS_NOMMES;
  if (!jours.length) return "";
  if (jours.length === 1)
    return html`<p>Le ${jours[0]}, une absence porte aussi une note, que Glacis n'a pas changée. Si elle parle de santé, effacez-la dans
      Appel › Historique.</p>`;
  const lesquels = jours.slice(0, JOURS_NOMMES).join(", ") + (autres > 0 ? ` et ${autres} de plus` : "");
  return html`<p>Sur ${jours.length} journées, une absence porte aussi une note, que Glacis n'a pas changée : ${lesquels}. Si une note parle de
    santé, effacez-la dans Appel › Historique.</p>`;
}
/** L'explication, sans aucun prénom : la fenêtre peut s'ouvrir devant la classe. @param {BilanDesMotifs} bilan */
function explicationHtml({ jours, notes }) {
  const journees = jours > 1 ? `${jours} journées déjà enregistrées` : "une journée déjà enregistrée";
  return html`<h3>Glacis ne garde plus de motif médical</h3>
    <p>« Maladie » et « Rendez-vous médical » sont devenus « Motif donné » dans ${journees}. Ces absences
      comptent toujours comme motivées. Le motif réel se note dans le cahier d'appel de l'école.</p>
    ${notesARelireHtml(notes)}
    <p class="small">Les sauvegardes déjà faites gardent les anciens motifs jusqu'à ce qu'elles soient effacées. Si vous en restaurez une,
      Glacis refait ce changement.</p>
    <div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>J'ai compris</button></div>`;
}
/** Vrai une fois l'explication montrée : fermée sans « J'ai compris », elle revient à la prochaine ouverture de Glacis. */
let montree = false;
/** Le dit après « Commencer », quand aucune autre fenêtre n'attend de réponse, jusqu'à ce que l'enseignant réponde « J'ai compris ». */
async function direCeQuiAChange() {
  const bilan = /** @type {BilanDesMotifs|undefined} */ (Prefs.lire().motifsADire);
  if (!bilan || montree || !demarre || Dialogue.fermer || ModeRemplacant.actif()) return;
  montree = true;
  const compris = await Dialogue.ouvrir(explicationHtml(bilan), (fenetre, fermer) => {
    elementExige("[data-ok]", fenetre).onclick = () => fermer(true);
  });
  if (compris) Prefs.ecrire({ motifsADire: undefined });
}

/** Revoit une fois les jours de ce dossier, sans retenir son branchement. Ne fait rien quand Glacis ne peut pas les écrire
 *  (remplaçant, dossier en lecture seule). */
async function revoirLeDossier() {
  if (Prefs.lire().motifsSansSante || ModeRemplacant.actif() || Store.lectureSeule) return;
  try {
    if (await retirerLesMotifsDeSante()) Prefs.ecrire({ motifsSansSante: true });
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "motifs de l'appel"); // dossier « suivi » illisible : le prochain démarrage recommence
  }
  direCeQuiAChange();
}
/** Vrai une fois revus les jours que garde le navigateur. */
let navigateurRevu = false;
/** Sans dossier relié, les jours sont dans le navigateur : ils sont revus à chaque ouverture de Glacis. Cela ne se retient pas : un
 *  dossier relié ensuite a ses propres jours, à revoir aussi. */
async function revoirLeNavigateur() {
  if (navigateurRevu || !demarre || Store.dir || Dossier.enAttente() || ModeRemplacant.actif()) return;
  navigateurRevu = true;
  await retirerLesMotifsDeSante();
}
Crochets.sur("dossier:branche", () => void revoirLeDossier());
Crochets.sur("dossier:recharge", () => void revoirLeDossier());
Crochets.sur("rafraichir", async () => {
  await revoirLeNavigateur();
  await direCeQuiAChange();
});
