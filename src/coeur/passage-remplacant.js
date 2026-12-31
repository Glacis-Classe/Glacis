/* Entrer dans le mode remplaçant et en sortir, du côté des données : enregistrer ce qui attend, poser les règles du mode,
   puis, au retour, oublier les essais du remplaçant et relire les données de l'enseignant.
   Couche : socle (coeur/). Emploie le stockage, le mode (edition.js) et les droits (droits-acces.js) ; employé par
     remplacant/mode-remplacant.js, qui s'occupe de l'écran.
   Données : n'écrit rien lui-même ; fait finir les écritures en attente (Store.vider) et relire le dossier (Dossier.brancher).
   Accroches : aucune.
   Pourquoi ainsi : les données gardées en mémoire doivent changer de règles d'un seul coup. Une écriture de
     l'enseignant encore en attente s'enregistre donc avant l'entrée, et rien de ce que le remplaçant a essayé (réglages,
     fiche de l'Atelier) ne survit à la sortie. */
import { toutRafraichir } from "./application.js";
import { DroitsAcces } from "./droits-acces.js";
import { ModeRemplacant } from "./edition.js";
import { Dossier, Store } from "./stockage.js";

/** Engage le mode : les écrans de l'enseignant se ferment, ce qui attend d'être enregistré l'est, puis les règles s'appliquent
 *  partout. @param {{fermerLesEcrans?: () => void, suite?: boolean}} [options] fermerLesEcrans : appelé tant que ce qui s'écrivait
 *    est encore à l'enseignant ; suite : une autre fenêtre a déjà engagé le mode, celle-ci la suit */
async function engagerLeMode({ fermerLesEcrans = () => {}, suite = false } = {}) {
  if (ModeRemplacant.actif()) return;
  ModeRemplacant.noterLePassage(true);
  try {
    fermerLesEcrans();
    await Store.vider();
  } finally {
    ModeRemplacant.noterLePassage(false);
    changerDeMode(true, suite);
    if (Store.dir) Store.retablir({ dir: DroitsAcces.dossier(Store.dir) });
  }
}

/** Quitte le mode : le travail du remplaçant est enregistré, ses essais sont oubliés, puis tout le dossier est relu (les
 *  données fermées ne l'avaient pas été). @param {boolean} [suite] vrai : une autre fenêtre l'a déjà quitté */
async function quitterLeMode(suite = false) {
  if (!ModeRemplacant.actif()) return;
  await Store.vider();
  const dossier = Store.dossierEntier();
  changerDeMode(false, suite);
  const memoire = { ...Store.memoire },
    connus = { ...Store.connus };
  for (const cle of DroitsAcces.DONNEES_PAR_DROIT.passager) {
    delete memoire[cle];
    delete connus[cle];
  }
  Store.retablir({ memoire, connus, fermees: {} });
  await Store.prechargerGros();
  if (dossier) await Dossier.brancher(dossier);
  else toutRafraichir();
}

/** Le mode change dans cette fenêtre, et pour toutes les autres si c'est ici qu'on l'a demandé : une fenêtre qui en suit une
 *  autre n'écrit rien dans le navigateur, elle pourrait y effacer un changement plus récent. @param {boolean} actif @param {boolean} suite */
function changerDeMode(actif, suite) {
  if (suite) ModeRemplacant.suivre(actif);
  else ModeRemplacant.noter(actif);
}

export { engagerLeMode, quitterLeMode };
