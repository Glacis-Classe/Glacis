/* Restauration d'une sauvegarde : préparer à côté, basculer avec un carnet, revenir en arrière.
   Couche : socle (coeur/). Emploie le stockage, les messages et le journal des erreurs ; offerte à sauvegardes.js, et à
     sauvegardes-reprise.js, qui termine une bascule interrompue.
   Données : écrit le sous-dossier « sauvegardes/_restauration » (préparation et carnet) et les fichiers de la classe à
     restaurer ; un fichier changé par un autre poste pendant ce temps est gardé à côté (« ….conflit-… »). Clé du navigateur
     PREFIXE_DES_CLES + « -bascule » : la bascule que cet ordinateur a commencée et pas finie.
   Accroches : aucune.
   Pourquoi ainsi : une restauration ne laisse jamais le dossier à moitié restauré. Le dossier de la classe ne peut pas être
     échangé d'un coup contre un autre (c'est celui que l'enseignant a choisi, souvent synchronisé) : la restauration se
     fait donc en deux temps, avec un carnet.
     1. Préparer : les fichiers de la sauvegarde sont copiés à côté, dans sauvegardes/_restauration/, puis relus et
        vérifiés (empreinte). Les données en place ne sont pas touchées : un échec ici ne change rien.
     2. Basculer : le carnet (_restauration/_bascule.json) est écrit, puis chaque fichier préparé remplace celui du
        dossier (chaque fichier est remplacé d'un seul coup, jamais à moitié écrit). Le carnet retiré, c'est fini : tant qu'il
        est là, la restauration n'est ni faite ni abandonnée.
     Si un remplacement échoue, les fichiers déjà remplacés reprennent leur version d'avant (copie « avant-restauration »).
     Si Glacis est fermé ou l'ordinateur éteint pendant la bascule, le prochain branchement du dossier la termine, ou à
     défaut revient en arrière, avant toute lecture des données (sauvegardes-reprise.js). */
import { PREFIXE_DES_CLES } from "./edition.js";
import { Empreinte } from "./empreinte.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { quelquesChemins, raisonDeLaPanne } from "./pannes-du-dossier.js";
import { lireOctetsDans, lireTexteDans, neContientRien } from "./sauvegardes-fichiers.js";
import { siLeNavigateurLePermet } from "./stockage-navigateur.js";
import { Dossier, Store } from "./stockage.js";

const PREPARATION = "_restauration",
  CLE_DE_LA_BASCULE = PREFIXE_DES_CLES + "-bascule";
/** Le carnet de la bascule en cours, dans le dossier de la classe. */
const CARNET = `sauvegardes/${PREPARATION}/_bascule.json`;

/** Un fichier que la bascule met en place. @typedef {{chemin: string, sha256: string}} FichierARemplacer */
/** La version qu'un autre poste avait écrite d'un fichier à remplacer, gardée à côté (copie). @typedef {FichierARemplacer & {copie: string}} VersionGardee */
/** Le carnet d'une bascule : la sauvegarde remise en place, la copie de sécurité faite avant, les fichiers à remplacer. Les
 *  annexes (sauvegardes-annexes.js) sont à part : une version de Glacis qui ne les connaît pas termine quand même la bascule.
 *  poste : le nom de celui qui l'a commencée ; gardees : ce qu'elle a trouvé changé par un autre poste.
 *  @typedef {{sauvegarde: string, avant: string, documents: boolean, fichiers: FichierARemplacer[],
 *    annexes?: FichierARemplacer[], poste?: string, gardees?: VersionGardee[]}} CarnetDeBascule */

/** L'erreur d'une restauration arrêtée en route sans que l'état d'avant ait pu revenir : le dossier est à moitié restauré, et
 *  le carnet attend le prochain branchement. */
class RestaurationEnSuspens extends Error {}

/** Vrai si cet ordinateur a commencé cette bascule et ne l'a pas finie. @param {CarnetDeBascule} carnet */
function commenceeIci(carnet) {
  let commencee = null;
  siLeNavigateurLePermet(() => (commencee = localStorage.getItem(CLE_DE_LA_BASCULE)));
  return commencee === carnet.avant;
}

/** Fait ce travail quand aucune autre fenêtre de ce navigateur ne restaure ni ne reprend : elles se contrediraient.
 *  @template Rendu @param {() => Promise<Rendu>} travail @returns {Promise<Rendu>} */
async function seuleFenetre(travail) {
  return navigator.locks ? navigator.locks.request(CLE_DE_LA_BASCULE, travail) : travail();
}

/** Tous les fichiers du carnet, ceux de la classe d'abord. @param {CarnetDeBascule} carnet */
const fichiersDuCarnet = ({ fichiers, annexes = [] }) => [...fichiers, ...annexes];

/** Attend avant un nouvel essai. @param {number} attente en millisecondes */
const patienter = attente => new Promise(fin => setTimeout(fin, attente));

/** Retire un fichier du dossier de la classe (absent : rien à faire). @param {string} chemin */
async function retirerLeFichier(chemin) {
  const morceaux = chemin.split("/"),
    nom = /** @type {string} */ (morceaux.pop());
  try {
    await (await Store.sousDossier(morceaux, false)).removeEntry(nom);
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
  }
}

/** Retire le carnet : la restauration est faite, ou abandonnée. Il reste sinon la reprendre au prochain branchement, par-dessus
 *  le travail fait entre-temps : le retrait est donc réessayé, comme une écriture. */
async function refermerLeCarnet() {
  for (let essai = 0; ; essai++)
    try {
      await retirerLeFichier(CARNET);
      return siLeNavigateurLePermet(() => localStorage.removeItem(CLE_DE_LA_BASCULE));
    } catch (erreur) {
      if (essai >= Store.REPRISES.length) throw erreur;
      await patienter(Store.REPRISES[essai]);
    }
}

/** Efface la préparation d'une restauration (sauvegardes/_restauration/), si elle existe ; le carnet d'abord. */
async function oublierPreparation() {
  await refermerLeCarnet();
  try {
    await (await Store.sousDossier(["sauvegardes"], false)).removeEntry(PREPARATION, { recursive: true });
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
  }
}

/** Une fois le carnet retiré, la préparation ne sert plus : si elle ne s'efface pas, rien n'est perdu, et le prochain
 *  branchement réessaiera. */
const effacerLaPreparation = () =>
  oublierPreparation().catch(erreur => JournalErreurs.rattrapee(erreur, "sauvegardes : préparation à effacer"));

/** 1. Copie les fichiers de la sauvegarde dans sauvegardes/_restauration/, puis relit et vérifie chaque copie.
 *  @param {{chemin: string, octets: Uint8Array<ArrayBuffer>, sha256: string}[]} fichiers */
async function preparer(fichiers) {
  await oublierPreparation();
  const racine = `sauvegardes/${PREPARATION}/`;
  await Store.ecrire(racine + "_en-cours.json", "{}");
  const dossier = await Store.sousDossier(["sauvegardes", PREPARATION], false);
  for (const { chemin, octets, sha256 } of fichiers) {
    await Store.ecrire(racine + chemin, octets);
    await lireIntact(dossier, chemin, sha256);
  }
}

/** Les octets d'une copie, qui doit être intacte. @param {DossierDeLaClasse} dossier @param {string} chemin @param {string} sha256 */
async function lireIntact(dossier, chemin, sha256) {
  const octets = await lireOctetsDans(dossier, chemin);
  if ((await Empreinte.sha256(octets)) !== sha256) throw new Error("Copie altérée : " + chemin);
  return octets;
}

/** Un fichier de la classe tel qu'il est en ce moment, et son empreinte (null : absent). Dossier parti (clé retirée) : tout
 *  paraitrait absent, et le retour en arrière se dirait fait sans avoir rien remis ; c'est une erreur. @param {string} chemin */
async function fichierActuel(chemin) {
  try {
    const octets = await lireOctetsDans(/** @type {DossierDeLaClasse} */ (Store.dossierEntier()), chemin);
    return { octets, sha256: await Empreinte.sha256(octets) };
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
    await Store.exigerLeDossier();
    return { octets: null, sha256: null };
  }
}

/** Ce que contient la copie de sécurité, par chemin : l'empreinte de chaque fichier. @param {string} avant le nom de la copie
 *  @returns {Promise<Map<string, string>>} */
async function empreintesDAvant(avant) {
  const dossier = await Store.sousDossier(["sauvegardes", avant], false),
    { fichiers, annexes = [] } = JSON.parse(await lireTexteDans(dossier, "_sauvegarde.json"));
  return new Map(
    [...fichiers, ...annexes].map((/** @type {{chemin: string, sha256: string}} */ { chemin, sha256 }) => [
      chemin,
      sha256,
    ])
  );
}

/** Garde à côté la version qu'un autre poste vient d'écrire, et la note dans le carnet : un retour en arrière la remettra.
 *  @param {CarnetDeBascule} carnet @param {string} chemin @param {{octets: Uint8Array<ArrayBuffer>, sha256: string}} actuel */
async function garderACote(carnet, chemin, { octets, sha256 }) {
  const gardees = (carnet.gardees ??= []);
  if (gardees.some(gardee => gardee.chemin === chemin && gardee.sha256 === sha256)) return; // avant une interruption
  const copie = await Store.nomDeCopie(chemin);
  await Store.ecrireSur(copie, octets);
  gardees.push({ chemin, sha256, copie });
  await Store.ecrireSur(CARNET, JSON.stringify(carnet));
}

/** Met en place chaque fichier préparé, vérifié de nouveau ; celui qui l'est déjà est laissé. Un fichier que la copie de
 *  sécurité n'a pas tel quel (un autre poste vient de l'écrire, ou cette copie ne se lit pas) n'est nulle part ailleurs : il est
 *  d'abord gardé à côté. @param {CarnetDeBascule} carnet */
async function remplacer(carnet) {
  const prepares = await Store.sousDossier(["sauvegardes", PREPARATION], false),
    avant = await empreintesDAvant(carnet.avant).catch(() => new Map());
  for (const { chemin, sha256 } of fichiersDuCarnet(carnet)) {
    const actuel = await fichierActuel(chemin);
    if (actuel.sha256 === sha256) continue;
    const prepare = await lireIntact(prepares, chemin, sha256);
    if (actuel.octets && !neContientRien(actuel.octets) && actuel.sha256 !== avant.get(chemin))
      await garderACote(carnet, chemin, actuel);
    await Store.ecrireSur(chemin, prepare);
  }
}

/** D'où vient la version d'avant d'un fichier que la bascule a remplacé : celle qu'un autre poste venait d'écrire, gardée à
 *  côté, sinon celle de la copie de sécurité ; null : il n'existait pas.
 *  @param {CarnetDeBascule} carnet @param {string} chemin @param {Map<string, string>} avant
 *  @returns {{source: string, sha256: string}|null} */
function versionDAvant({ avant: copieDeSecurite, gardees = [] }, chemin, avant) {
  const gardee = gardees.findLast(version => version.chemin === chemin);
  if (gardee) return { source: gardee.copie, sha256: gardee.sha256 };
  const sha256 = avant.get(chemin);
  return sha256 ? { source: `sauvegardes/${copieDeSecurite}/${chemin}`, sha256 } : null;
}

/** Revient en arrière : chaque fichier que la bascule a mis en place reprend sa version d'avant, ou s'en va s'il n'existait
 *  pas. Un fichier qui contient autre chose n'a pas été remplacé, ou a changé depuis : il reste. Toutes les versions d'avant
 *  sont vérifiées avant la première écriture. @param {CarnetDeBascule} carnet */
async function annuler(carnet) {
  const classe = /** @type {DossierDeLaClasse} */ (Store.dossierEntier()),
    aRemettre = [],
    remplaces = [];
  for (const { chemin, sha256 } of fichiersDuCarnet(carnet))
    if ((await fichierActuel(chemin)).sha256 === sha256) remplaces.push({ chemin, sha256 });
  if (!remplaces.length) return;
  const empreintes = await empreintesDAvant(carnet.avant);
  for (const { chemin, sha256 } of remplaces) {
    const version = versionDAvant(carnet, chemin, empreintes);
    if (version?.sha256 === sha256) continue; // le même avant et après
    if (version) await lireIntact(classe, version.source, version.sha256);
    aRemettre.push({ chemin, version });
  }
  for (const { chemin, version } of aRemettre)
    if (version) await Store.ecrireSur(chemin, await lireIntact(classe, version.source, version.sha256));
    else await retirerLeFichier(chemin);
}

/** Après un retour en arrière, une version gardée à côté est de nouveau dans son fichier : la copie ne sert plus. Celles qui
 *  n'y sont pas restent, et sont dites. @param {CarnetDeBascule} carnet */
async function retirerLesCopiesRemises({ gardees = [] }) {
  const restent = [];
  for (const { chemin, sha256, copie } of gardees)
    try {
      if ((await fichierActuel(chemin)).sha256 === sha256) await retirerLeFichier(copie);
      else restent.push(copie);
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "sauvegardes : copie à retirer " + copie);
      restent.push(copie);
    }
  direLesCopies(restent);
}

/** Va au bout de la bascule, sinon revient en arrière ; dans les deux cas, le carnet est retiré. Si même le retour est
 *  impossible, ou n'est pas à faire ici, l'erreur est une RestaurationEnSuspens et le carnet reste.
 *  @param {CarnetDeBascule} carnet @param {{sansRetour?: boolean}} [options] sansRetour : la bascule d'un autre poste */
async function allerAuBout(carnet, { sansRetour = false } = {}) {
  try {
    await remplacer(carnet);
    await refermerLeCarnet();
  } catch (erreur) {
    if (sansRetour) throw new RestaurationEnSuspens(raisonDeLaPanne(erreur), { cause: erreur });
    try {
      await annuler(carnet);
      await refermerLeCarnet();
    } catch (erreurDuRetour) {
      JournalErreurs.rattrapee(erreurDuRetour, "sauvegardes : retour à l'état d'avant une restauration");
      throw new RestaurationEnSuspens(raisonDeLaPanne(erreur), { cause: erreur });
    }
    await retirerLesCopiesRemises(carnet);
    throw erreur;
  }
}

/** Les noms des versions gardées à côté. @param {CarnetDeBascule} carnet */
const copiesGardees = ({ gardees = [] }) => gardees.map(({ copie }) => copie);

/** Dit quelles versions ont été gardées à côté pendant la restauration. @param {string[]} copies */
function direLesCopies(copies) {
  if (copies.length)
    toast(
      "La copie faite avant la restauration n'a pas tout ce qui vient d'être remplacé, peut-être parce qu'un autre poste " +
        `enregistrait. Gardé à côté : ${quelquesChemins(copies)}.`,
      "warn",
      20000
    );
}

/** 2. Écrit le carnet, puis met en place chaque fichier préparé. Une erreur : les données d'avant sont revenues, sauf une
 *  RestaurationEnSuspens. @param {CarnetDeBascule} carnet */
async function basculer(carnet) {
  siLeNavigateurLePermet(() => localStorage.setItem(CLE_DE_LA_BASCULE, carnet.avant));
  carnet.poste = Dossier.poste();
  await Store.ecrireSur(CARNET, JSON.stringify(carnet)).catch(async erreur => {
    // peut-être écrit quand même : il ferait restaurer au prochain branchement ce qu'on annonce impossible
    await refermerLeCarnet().catch(() => {
      throw new RestaurationEnSuspens(raisonDeLaPanne(erreur), { cause: erreur });
    });
    throw erreur;
  });
  await allerAuBout(carnet);
  await effacerLaPreparation();
  direLesCopies(copiesGardees(carnet));
}

export {
  CARNET,
  RestaurationEnSuspens,
  commenceeIci,
  seuleFenetre,
  fichiersDuCarnet,
  patienter,
  oublierPreparation,
  effacerLaPreparation,
  preparer,
  fichierActuel,
  allerAuBout,
  copiesGardees,
  direLesCopies,
  basculer,
};
