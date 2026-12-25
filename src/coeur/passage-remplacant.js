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

/** Engage le mode : ce qui attend d'être enregistré l'est d'abord, puis les règles s'appliquent partout. */
async function engagerLeMode() {
  if (ModeRemplacant.actif()) return;
  await Store.vider();
  ModeRemplacant.noter(true);
  if (Store.dir) Store.retablir({ dir: DroitsAcces.dossier(Store.dir) });
}

/** Quitte le mode : le travail du remplaçant est enregistré, ses essais sont oubliés, puis tout le dossier est relu (les
 *  données fermées ne l'avaient pas été). */
async function quitterLeMode() {
  if (!ModeRemplacant.actif()) return;
  await Store.vider();
  const dossier = Store.dossierEntier();
  ModeRemplacant.noter(false);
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

export { engagerLeMode, quitterLeMode };
