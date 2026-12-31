/* Reprise d'une restauration interrompue : au branchement du dossier, la terminer, l'annuler, ou demander.
   Couche : socle (coeur/). Emploie la restauration (sauvegardes-restauration.js), les dialogues et les messages ; offerte à
     sauvegardes.js.
   Données : lit le carnet « sauvegardes/_restauration/_bascule.json » ; ce qu'elle écrit passe par la restauration.
   Accroches : aucune (sauvegardes.js l'inscrit avant la lecture du dossier).
   Pourquoi ainsi : le carnet dit que le dossier est peut-être à moitié restauré ; rien n'est lu avant d'en être sorti. Si la
     bascule ne peut être ni terminée ni annulée, l'enseignant choisit : réessayer plus tard, sans ouvrir le dossier, ou
     l'ouvrir tel qu'il est.
     Le carnet est un fichier du dossier : la synchronisation l'apporte aussi aux autres postes, parfois avant la préparation,
     ou après la fin de la restauration. Un poste ne reprend donc tout seul que la bascule qu'il a commencée ; pour celle d'un
     autre (clé USB retirée en pleine restauration, puis branchée ici), il demande, et ne revient jamais en arrière : les
     fichiers déjà restaurés seraient défaits sur les deux postes. */
import { Dialogue } from "./dialogues.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { esc } from "./page.js";
import { erreurDeLecture, raisonDeLaPanne } from "./pannes-du-dossier.js";
import { estAnnexe } from "./sauvegardes-annexes.js";
import { cheminValide, libelle, nomValide } from "./sauvegardes-fichiers.js";
import {
  allerAuBout,
  CARNET,
  commenceeIci,
  copiesGardees,
  direLesCopies,
  effacerLaPreparation,
  fichierActuel,
  fichiersDuCarnet,
  patienter,
  RestaurationEnSuspens,
} from "./sauvegardes-restauration.js";
import { Store } from "./stockage.js";

/** @typedef {import("./sauvegardes-restauration.js").CarnetDeBascule} CarnetDeBascule */
/** @typedef {import("./sauvegardes-restauration.js").VersionGardee} VersionGardee */

/** Le carnet écrit dans ce texte ; null s'il est abîmé, ou s'il ferait écrire autre chose que les fichiers d'une sauvegarde.
 *  @param {string} texte @returns {?CarnetDeBascule} */
function carnetDuTexte(texte) {
  try {
    const carnet = JSON.parse(texte),
      valable =
        nomValide(carnet.sauvegarde) &&
        nomValide(carnet.avant) &&
        carnet.fichiers.every((/** @type {{chemin: string}} */ { chemin }) =>
          cheminValide(chemin, carnet.documents === true)
        ) &&
        (carnet.annexes ?? []).every((/** @type {{chemin: string}} */ { chemin }) => estAnnexe(chemin)) &&
        (carnet.gardees ?? []).every((/** @type {VersionGardee} */ { chemin, copie }) =>
          copie.startsWith(chemin + ".conflit-")
        );
    return valable ? carnet : null;
  } catch {
    return null;
  }
}

/** Le carnet laissé par une bascule interrompue. Un carnet à moitié écrit est relu : la synchronisation l'apporte peut-être.
 *  Une lecture refusée est une erreur : on ne sait pas si le dossier est à moitié restauré.
 *  @returns {Promise<{texte: ?string, carnet: ?CarnetDeBascule}>} texte null : pas de carnet ; carnet null : absent, ou abîmé */
async function lireLeCarnet() {
  for (let essai = 0; ; essai++) {
    const dernier = essai >= Store.REPRISES.length;
    try {
      const texte = await Store.lire(CARNET, true),
        carnet = texte && carnetDuTexte(texte);
      if (texte === null || carnet || dernier) return { texte, carnet: carnet || null };
    } catch (erreur) {
      if (dernier) throw erreurDeLecture(CARNET, erreur);
    }
    await patienter(Store.REPRISES[essai]);
  }
}

/** Dit qu'une restauration s'est arrêtée sans laisser de quoi la finir. Le carnet s'écrit avant le premier remplacement : vide,
 *  il n'a pas servi. @param {string} texte ce que contenait le carnet */
function direQuElleEstPerdue(texte) {
  toast(
    texte === ""
      ? "Une restauration a été interrompue avant de commencer : vos données n'ont pas changé."
      : "Une restauration a été interrompue, et Glacis ne sait plus où elle en était. Vérifiez vos données ; s'il en manque, " +
          "restaurez de nouveau la sauvegarde (Réglages › Dossier et sauvegardes).",
    "warn",
    20000
  );
}

/** Ni la sauvegarde ni l'état d'avant ne peuvent être remis en entier : l'enseignant ouvre le dossier tel qu'il est, ou attend.
 *  @param {CarnetDeBascule} carnet @param {string} raison */
async function demanderQuoiFaire(carnet, raison) {
  await Store.exigerLeDossier(); // un dossier parti n'a pas besoin de question : il sera repris à son retour
  const ouvrir = await Dialogue.confirmer(
    `Une restauration interrompue n'a pu être ni terminée ni annulée (${esc(raison)}). Le dossier contient des données de la ` +
      "sauvegarde et des données d'avant.<br><span class=\"small\">Si la synchronisation n'est pas finie ou si le disque est " +
      "plein, fermez cette question et reconnectez le dossier plus tard. Sinon, ouvrez-le et restaurez une sauvegarde " +
      `(Réglages › Dossier et sauvegardes). L'état d'avant est dans sauvegardes/${esc(carnet.avant)}.</span>`,
    { ok: "Ouvrir quand même", danger: true }
  );
  if (!ouvrir) throw new Error("une restauration interrompue attend d'être terminée");
  await effacerLaPreparation();
}

/** Vrai si chaque fichier du carnet est déjà celui de la sauvegarde : la restauration est finie, seul le retrait du carnet
 *  n'est pas encore arrivé. @param {CarnetDeBascule} carnet */
async function toutEstEnPlace(carnet) {
  for (const { chemin, sha256 } of fichiersDuCarnet(carnet))
    if ((await fichierActuel(chemin)).sha256 !== sha256) return false;
  return true;
}

/** Une bascule commencée sur un autre poste : elle s'y termine peut-être en ce moment. Seul l'enseignant sait si elle s'y est
 *  arrêtée. Attendre est une erreur, qui n'ouvre pas le dossier. @param {string} poste */
async function demanderDeLaFinirIci(poste) {
  const finirIci = await Dialogue.confirmer(
    `Une restauration commencée sur « ${esc(poste)} » n'est pas finie dans ce dossier.<br><br>Si cet ordinateur est ` +
      "allumé, ou si la synchronisation (Nuage) n'a pas tout apporté, laissez-la finir : fermez cette question et " +
      "reconnectez le dossier plus tard.<br><br>Si elle s'est arrêtée en route (clé USB retirée, ordinateur éteint), " +
      "terminez-la ici.",
    { ok: "Terminer ici" }
  );
  if (!finirIci) throw new Error(`une restauration commencée sur « ${poste} » n'est pas encore finie`);
}

/** Au branchement du dossier, avant toute lecture : termine une bascule interrompue (carnet présent) ou revient en arrière ;
 *  sans carnet, efface une préparation abandonnée. Une erreur empêche d'ouvrir le dossier : il est à moitié restauré. */
async function reprendreBasculeInterrompue() {
  const { texte, carnet } = await lireLeCarnet();
  if (!carnet) {
    await effacerLaPreparation();
    if (texte !== null) direQuElleEstPerdue(texte);
    return;
  }
  // un carnet qui ne nomme pas son poste vient d'une version qui reprenait toujours : elle faisait de même
  const sansRetour = !!carnet.poste && !commenceeIci(carnet);
  if (sansRetour && (await toutEstEnPlace(carnet))) return await effacerLaPreparation();
  if (sansRetour) await demanderDeLaFinirIci(String(carnet.poste));
  try {
    await allerAuBout(carnet, { sansRetour });
    toast(
      `Une restauration interrompue (Glacis fermé pendant qu'elle se faisait) a été terminée : sauvegarde du ${libelle(carnet.sauvegarde)}.`,
      "warn",
      12000
    );
    direLesCopies(copiesGardees(carnet));
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "sauvegardes : reprise d'une restauration interrompue");
    if (erreur instanceof RestaurationEnSuspens) return await demanderQuoiFaire(carnet, erreur.message);
    toast(
      `Une restauration interrompue n'a pas pu être terminée (${raisonDeLaPanne(erreur)}). Les données d'avant ont été ` +
        "remises en place.",
      "warn",
      15000
    );
  }
  await effacerLaPreparation();
}

export { reprendreBasculeInterrompue };
