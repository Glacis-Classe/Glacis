/* Ce qu'une restauration doit garder d'aujourd'hui, et ce qu'elle entraîne au-delà des fichiers qu'elle remet en place.
   Couche : socle (coeur/). Emploie l'empreinte et le journal des erreurs ; employé par sauvegardes.js, et par les modules qui s'y
     inscrivent (coeur/code-protection.js, resultats/resultats-excel.js).
   Données : n'écrit rien. Change, en mémoire, un fichier de la sauvegarde avant qu'il soit préparé.
   Accroches : declarerHeritage (garder dans un fichier restauré quelque chose d'aujourd'hui), declarerSuite (un fichier que
     Glacis refait d'après un autre).
   Pourquoi ainsi : tout se décide avant la bascule. Le fichier préparé porte déjà ce qu'il garde d'aujourd'hui : si Glacis
     se ferme au milieu, la restauration se termine à l'ouverture suivante sans rien avoir à se rappeler, même par une version
     plus ancienne de Glacis, et le carnet ne dit rien de neuf. */
import { Empreinte } from "./empreinte.js";
import { JournalErreurs } from "./journal-erreurs.js";

/** @typedef {import("./sauvegardes-lecture.js").FichierSauvegarde} FichierSauvegarde */
/** Change le contenu d'un fichier de la sauvegarde pour y garder ce qui doit rester d'aujourd'hui. chemins : tout ce que la
 *  sauvegarde remet en place. @typedef {(restaure: Record<string, unknown>, chemins: Set<string>) => void} Heritage */
/** Un fichier que Glacis refait lui-même d'après ses données (le classeur Excel des résultats). avant : le lire une dernière
 *  fois, puis ne plus y toucher ; apres : le refaire, que la restauration ait réussi ou non ; chemin : la copie de sécurité le
 *  prend aussi. @typedef {{chemin: string, avant: () => Promise<unknown>, apres: () => Promise<unknown>}} SuiteDeRestauration */

/** @type {Map<string, Heritage>} */
const heritages = new Map();
/** @type {SuiteDeRestauration[]} */
const suites = [];

/** Inscrit ce qu'un fichier restauré garde d'aujourd'hui. @param {string} chemin @param {Heritage} heritage */
const declarerHeritage = (chemin, heritage) => void heritages.set(chemin, heritage);
/** Inscrit un fichier que Glacis refait après une restauration. @param {SuiteDeRestauration} suite */
const declarerSuite = suite => void suites.push(suite);
/** Les fichiers que Glacis refait lui-même : la copie de sécurité les prend. */
const cheminsRefaits = () => suites.map(({ chemin }) => chemin);

/** Les fichiers à remettre en place, avec ce qu'ils gardent d'aujourd'hui ; un fichier qui n'y change rien reste tel quel, octet
 *  pour octet. Ceux que la sauvegarde n'a pas restent ceux du dossier : rien à y garder.
 *  @param {FichierSauvegarde[]} fichiers @returns {Promise<FichierSauvegarde[]>} */
async function avecLHeritage(fichiers) {
  const chemins = new Set(fichiers.map(({ chemin }) => chemin));
  return Promise.all(
    fichiers.map(async fichier => {
      const heritage = heritages.get(fichier.chemin);
      if (!heritage) return fichier;
      const donnee = JSON.parse(String(fichier.contenu)), // déjà vérifié : une sauvegarde illisible est refusée
        restaure = donnee && typeof donnee === "object" && !Array.isArray(donnee) ? donnee : {},
        avant = JSON.stringify(restaure);
      heritage(restaure, chemins);
      if (JSON.stringify(restaure) === avant) return fichier;
      const contenu = JSON.stringify(restaure, null, 2),
        octets = new TextEncoder().encode(contenu);
      return { ...fichier, contenu, octets, sha256: await Empreinte.sha256(octets) };
    })
  );
}

/** Fait ce travail pour chaque fichier refait ; l'échec de l'un est noté, et n'arrête ni les autres ni la restauration : la
 *  classe passe avant un fichier que Glacis sait refaire. @param {"avant"|"apres"} moment */
async function lancerLesSuites(moment) {
  for (const suite of suites)
    try {
      await suite[moment]();
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, `restauration : ${suite.chemin}, ${moment}`);
    }
}

export { declarerHeritage, declarerSuite, cheminsRefaits, avecLHeritage, lancerLesSuites };
