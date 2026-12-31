/* Les droits du mode remplaçant : pour chaque donnée de la classe et chaque sous-dossier, ce qu'un remplaçant peut lire et
   écrire tant que l'enseignant n'a pas repris la main.
   Couche : socle (coeur/). Emploie le mode (edition.js), le dossier filtré (dossier-filtre.js) et les dates (temps.js) ;
     employé par le stockage (coeur/stockage.js), par où passent toutes les lectures et toutes les écritures.
   Données : aucune. Cette table dit qui peut, le stockage applique.
   Accroches : aucune.
   Pourquoi ainsi : une seule table, au seul endroit par où tout passe. Un écran oublié ne peut donc ni montrer ni
     abîmer ce qui est fermé ; les écrans, eux, disent simplement que c'est fermé (coeur/donnees-fermees.js). Une donnée
     nouvelle est fermée tant qu'elle n'est pas inscrite ici (tests/logique/droits-acces.test.js le rappelle).
   Limite : la table ferme Glacis, pas les fichiers. Qui ouvre le dossier de la classe avec un autre logiciel y lit tout. */
import { filtrerLeDossier } from "./dossier-filtre.js";
import { DEMO, ModeRemplacant } from "./edition.js";
import { maintenant, texteDeLaDate } from "./temps.js";

/** Ce qu'un remplaçant peut faire d'une donnée. « ouvert » : la lire et l'enregistrer ; « passager » : la changer, mais
 *  seulement jusqu'à la fermeture de Glacis (réglages d'affichage, essais) ; « lecture » : la lire ; « ferme » : ni l'un
 *  ni l'autre. @typedef {"ouvert" | "passager" | "lecture" | "ferme"} Droit */

/** Les données de la classe (clés de Store) rangées par droit. Les fichiers du jour sont à part (voir droit). */
const DONNEES_PAR_DROIT = Object.freeze({
  /** La vie de la classe, que le remplaçant tient à jour. */
  ouvert: ["tirage", "metiers", "remplacement"],
  /** Ce qu'il peut essayer ou régler sans rien changer pour l'enseignant ; au calendrier, cocher le jour avec les élèves. */
  passager: ["prefs", "rappels", "sons", "themes", "atelier", "plans", "cal", "ordreDesPrenoms"],
  /** Ce que l'enseignant a préparé. */
  lecture: ["eleves", "cantine", "edt", "cj", "graphemes", "structure", "fiches"],
  /** Ce qui évalue un élève. */
  ferme: ["resultats", "fluence"],
});
/** Le droit de chaque donnée, par clé de Store. @type {ReadonlyMap<string, Droit>} */
const DROITS = new Map(
  Object.entries(DONNEES_PAR_DROIT).flatMap(([droit, cles]) =>
    cles.map(cle => /** @type {[string, Droit]} */ ([cle, droit]))
  )
);

/** Les sous-dossiers fermés : résultats, rapports, jours passés (Store lit celui du jour par sa clé), sauvegardes, et les
 *  archives du cahier journal, qui reprennent les notes et les messages. */
const DOSSIERS_FERMES = Object.freeze(["resultats", "rapports", "suivi", "sauvegardes", "cahier-journal/archives"]);
/** Le seul sous-dossier où un module peut écrire : les applis de la classe y gardent leur état. */
const DOSSIERS_OUVERTS = Object.freeze(["Applis"]);

/** Vrai si le chemin est ce dossier ou l'un de ses fichiers. @param {string} chemin @param {readonly string[]} dossiers */
const estDans = (chemin, dossiers) => dossiers.some(dossier => chemin === dossier || chemin.startsWith(dossier + "/"));

/** L'erreur d'une écriture refusée pendant un remplacement. @param {string} nom le fichier ou le dossier */
const refus = nom =>
  new DOMException(`« ${nom} » n'est pas modifié : Glacis est en mode remplaçant.`, "NoModificationAllowedError");

/** Le jour dont le remplaçant tient la journée : celui de l'ordinateur, que l'adresse de la page (« ?t= ») ne change pas.
 *  Seule la classe de démonstration, fictive, suit l'heure qu'elle simule. @returns {string} « AAAA-MM-JJ » */
const jourDuRemplacement = () => texteDeLaDate(DEMO ? maintenant() : new Date());

/** Ce qu'un remplaçant peut faire d'une donnée. Seul le jour même est ouvert : les autres gardent des motifs d'absence, des
 *  notes et des messages. @param {string} cle la clé de Store @returns {Droit} */
function droitDuRemplacant(cle) {
  if (cle.startsWith("jour:")) return cle === "jour:" + jourDuRemplacement() ? "ouvert" : "ferme";
  return DROITS.get(cle) || "ferme";
}

/** Les droits du mode remplaçant ; hors de ce mode, tout est ouvert. */
const DroitsAcces = {
  DONNEES_PAR_DROIT,
  /** Le droit d'une donnée. @param {string} cle la clé de Store @returns {Droit} */
  droit(cle) {
    return ModeRemplacant.actif() ? droitDuRemplacant(cle) : "ouvert";
  },
  /** Le droit d'enregistrer une donnée, demandé à chaque changement. Une fenêtre qui dormait quand une autre a passé la classe à un
   *  remplaçant l'apprend ici, avant d'écrire. @param {string} cle @returns {Droit} */
  droitDEcrire(cle) {
    return ModeRemplacant.changeAilleurs() && !ModeRemplacant.actif() ? droitDuRemplacant(cle) : this.droit(cle);
  },
  /** Vrai si la donnée peut être lue. @param {string} cle */
  lisible(cle) {
    return this.droit(cle) !== "ferme";
  },
  /** Vrai si la donnée peut être enregistrée : à demander avant une écriture que Glacis fait de lui-même. @param {string} cle */
  enregistrable(cle) {
    return this.droit(cle) === "ouvert";
  },
  /** Le dossier de la classe tel que les modules le voient pendant le mode : les sous-dossiers fermés n'y paraissent pas, et
   *  rien ne s'écrit ailleurs que dans les applis. @param {DossierDeLaClasse} dossier @returns {DossierDeLaClasse} */
  dossier(dossier) {
    if (!ModeRemplacant.actif() || dossier.dossierEntier) return dossier;
    return filtrerLeDossier(dossier, {
      lire: chemin => !estDans(chemin, DOSSIERS_FERMES),
      ecrire: chemin => estDans(chemin, DOSSIERS_OUVERTS),
      refus,
      entier: true,
    });
  },
};

export { DroitsAcces };
