/* Annexes d'une sauvegarde : les thèmes de la classe et ce que les applis ont gardé (« Applis/<appli>/donnees »).
   Couche : socle (coeur/). Emploie le stockage, les fichiers d'une sauvegarde (sauvegardes-fichiers.js), l'empreinte, le dock
     (fermer les applis ouvertes) et le journal des erreurs ; offerte à sauvegardes.js, à la restauration et à l'import.
   Données : lit « themes » et « Applis » dans le dossier de la classe ; écrit dans « sauvegardes/<nom>/ » les copies et leur
     liste (« annexes » du manifeste).
   Accroches : aucune.
   Pourquoi ainsi : une appli range ce qu'elle veut, de n'importe quel poids, et peut tenir son fichier ouvert. Une annexe ne
     doit donc jamais empêcher de sauver la classe, ni de la restaurer : la sauvegarde de la classe est terminée avant
     d'y ajouter les annexes ; celle qui manque reste comme elle est, et l'écran le dit. Elles ont leur propre liste, car une
     version de Glacis qui ne les connaît pas refuserait toute la sauvegarde devant un chemin inconnu. Seules les données
     d'une appli y entrent, jamais sa page : importer une sauvegarde ne peut pas installer une appli. */
import { Empreinte } from "./empreinte.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { Lanceur } from "./lanceur.js";
import { lireOctetsDans, lireTexteDans } from "./sauvegardes-fichiers.js";
import { Store } from "./stockage.js";

/** @typedef {import("./sauvegardes-lecture.js").FichierAnnonce} FichierAnnonce */
/** @typedef {import("./sauvegardes-lecture.js").ManifesteDeSauvegarde} ManifesteDeSauvegarde */
/** Une annexe à copier : son chemin dans le dossier de la classe et son fichier.
 *  @typedef {{chemin: string, fichier: FichierDeLaClasse}} AnnexeTrouvee */
/** Une annexe d'une sauvegarde, relue et intacte. @typedef {{chemin: string, octets: Uint8Array<ArrayBuffer>, sha256: string}} AnnexeSauvegardee */

/* Huit sauvegardes sont gardées, souvent dans un dossier synchronisé : le poids total des annexes d'une sauvegarde est borné. */
const POIDS_DES_ANNEXES = 50 * 1024 * 1024;
/** Un nom que Windows refuse ferait échouer la restauration sur un autre ordinateur ; une barre inversée y sépare les dossiers. */
const NOM_REFUSE = /[\\:*?"<>|\x00-\x1f]/;
/** Ce que laissent le Mac (« .DS_Store », « ._… ») et une écriture coupée (« .….ecriture », « ….crswap ») : pas des données. */
const FICHIER_DU_SYSTEME = /^\.DS_Store$|^\._|^\..*\.ecriture$|\.crswap$/;
const APPLIS = "Applis",
  THEMES = "themes";

/** Vrai si ce chemin est celui d'une annexe : un thème, ou un fichier gardé par une appli, qui a le droit de commencer son
 *  nom par un point. @param {unknown} chemin @returns {chemin is string} */
function estAnnexe(chemin) {
  if (typeof chemin !== "string" || NOM_REFUSE.test(chemin)) return false;
  const morceaux = chemin.split("/");
  if (morceaux.some(morceau => ["", ".", ".."].includes(morceau) || FICHIER_DU_SYSTEME.test(morceau))) return false;
  if (morceaux[0] === THEMES) return morceaux.length === 2 && /^[^.].*\.json$/i.test(morceaux[1]);
  return morceaux[0] === APPLIS && morceaux.length > 3 && morceaux[2] === "donnees";
}

/** Les annexes qu'annonce un manifeste ; un chemin qui n'est pas celui d'une annexe est ignoré.
 *  @param {{annexes?: unknown}} manifeste @returns {FichierAnnonce[]} */
function annexesAnnoncees({ annexes }) {
  return Array.isArray(annexes) ? annexes.filter(annexe => estAnnexe(annexe?.chemin)) : [];
}

/** Vrai si l'erreur dit seulement qu'un fichier n'existe pas ; un dossier parti (clé USB retirée) répond pareil pour chacun.
 *  @param {unknown} erreur */
const absent = async erreur =>
  /** @type {Error} */ (erreur).name === "NotFoundError" &&
  (await Store.exigerLeDossier().then(
    () => true,
    () => false
  ));

/** Fait ce travail ; s'il échoue, le note, et range le chemin parmi ceux qui restent dehors. Absent : il n'y a rien à faire.
 *  @param {string} chemin @param {string[]} dehors @param {() => Promise<unknown>} travail */
async function sinonDehors(chemin, dehors, travail) {
  try {
    await travail();
  } catch (erreur) {
    if (await absent(erreur)) return;
    JournalErreurs.rattrapee(erreur, "sauvegardes : une annexe laissée de côté");
    dehors.push(chemin);
  }
}

/** Les annexes d'un dossier et de ses sous-dossiers ; un sous-dossier qui ne se parcourt pas reste dehors.
 *  @param {DossierDeLaClasse} dossier @param {string} chemin @param {AnnexeTrouvee[]} trouvees @param {string[]} dehors */
async function parcourir(dossier, chemin, trouvees, dehors) {
  for await (const [nom, entree] of dossier.entries())
    if (entree.kind === "directory")
      await sinonDehors(chemin + nom, dehors, () => parcourir(entree, `${chemin}${nom}/`, trouvees, dehors));
    else if (estAnnexe(chemin + nom)) trouvees.push({ chemin: chemin + nom, fichier: entree });
}

/** Toutes les annexes du dossier de la classe, les thèmes d'abord. @param {string[]} dehors reçoit ce qui ne se parcourt pas
 *  @returns {Promise<AnnexeTrouvee[]>} */
async function annexesDuDossier(dehors) {
  /** @type {AnnexeTrouvee[]} */
  const trouvees = [];
  await sinonDehors(THEMES, dehors, async () =>
    parcourir(await Store.sousDossier([THEMES], false), THEMES + "/", trouvees, dehors)
  );
  await sinonDehors(APPLIS, dehors, async () => {
    for await (const [nom, entree] of (await Store.sousDossier([APPLIS], false)).entries()) {
      const chemin = `${APPLIS}/${nom}/donnees`;
      if (entree.kind === "directory")
        await sinonDehors(chemin, dehors, async () =>
          parcourir(await entree.getDirectoryHandle("donnees"), chemin + "/", trouvees, dehors)
        );
    }
  });
  return trouvees;
}

/** Les annexes du dossier de la classe à ces chemins ; une absente n'a rien à copier.
 *  @param {string[]} chemins @param {string[]} dehors reçoit ce qui ne s'ouvre pas @returns {Promise<AnnexeTrouvee[]>} */
async function annexesDeCesChemins(chemins, dehors) {
  /** @type {AnnexeTrouvee[]} */
  const trouvees = [];
  for (const chemin of chemins)
    await sinonDehors(chemin, dehors, async () => {
      const morceaux = chemin.split("/"),
        nom = /** @type {string} */ (morceaux.pop());
      trouvees.push({ chemin, fichier: await (await Store.sousDossier(morceaux, false)).getFileHandle(nom) });
    });
  return trouvees;
}

/** Ajoute les annexes à une sauvegarde dont le manifeste est déjà écrit : jusque-là, elle est bonne sans elles.
 *  @param {string} nom @param {ManifesteDeSauvegarde} manifeste
 *  @param {?string[]} aRemplacer les annexes qu'une restauration va remplacer, toutes gardées, quel que soit leur poids ; null :
 *    celles du dossier, jusqu'à POIDS_DES_ANNEXES en tout
 *  @returns {Promise<string[]>} les chemins restés dehors */
async function ajouterLesAnnexes(nom, manifeste, aRemplacer) {
  /** @type {string[]} */
  const dehors = [],
    /** @type {FichierAnnonce[]} */
    annexes = [],
    trouvees = aRemplacer ? await annexesDeCesChemins(aRemplacer, dehors) : await annexesDuDossier(dehors);
  let place = aRemplacer ? Infinity : POIDS_DES_ANNEXES;
  for (const { chemin, fichier } of trouvees)
    await sinonDehors(chemin, dehors, async () => {
      const contenu = await fichier.getFile();
      if (contenu.size > place) return dehors.push(chemin);
      const octets = new Uint8Array(await contenu.arrayBuffer());
      await Store.ecrireSur(`sauvegardes/${nom}/${chemin}`, octets);
      annexes.push({ chemin, taille: octets.length, sha256: await Empreinte.sha256(octets) });
      place -= octets.length;
    });
  if (!annexes.length) return dehors;
  try {
    await Store.ecrireSur(`sauvegardes/${nom}/_sauvegarde.json`, JSON.stringify({ ...manifeste, annexes }));
    return dehors;
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "sauvegardes : la liste des annexes");
    return [...annexes.map(annexe => annexe.chemin), ...dehors];
  }
}

/** Les annexes d'une sauvegarde, relues et comparées à son manifeste. @param {string} nom
 *  @returns {Promise<{intactes: AnnexeSauvegardee[], abimees: string[]}>} */
async function lireLesAnnexes(nom) {
  const dossier = await Store.sousDossier(["sauvegardes", nom], false),
    manifeste = await lireTexteDans(dossier, "_sauvegarde.json").then(JSON.parse, () => ({})), // ancienne : sans manifeste
    /** @type {AnnexeSauvegardee[]} */
    intactes = [],
    /** @type {string[]} */
    abimees = [];
  for (const { chemin, sha256 } of annexesAnnoncees(manifeste)) {
    const octets = await lireOctetsDans(dossier, chemin).catch(() => null);
    if (octets && (await Empreinte.sha256(octets)) === sha256) intactes.push({ chemin, octets, sha256 });
    else abimees.push(chemin);
  }
  return { intactes, abimees };
}

/** Les applis ouvertes, demandées à leur source : la liste du dock (Lanceur.ouvertes) ne donne pas celles qui y sont épinglées.
 *  @returns {string[]} */
const applisOuvertes = () => Lanceur.SOURCES["a:"]?.ouvertes?.() ?? [];

/** Ferme les applis ouvertes : elles récriraient ce qu'elles ont en mémoire par-dessus leurs données restaurées. */
function fermerLesApplis() {
  for (const cle of applisOuvertes()) Lanceur.SOURCES["a:"].quitter?.(cle.slice(2));
}

export { estAnnexe, annexesAnnoncees, ajouterLesAnnexes, lireLesAnnexes, applisOuvertes, fermerLesApplis };
