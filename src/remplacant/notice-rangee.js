/* La notice de la classe pour le remplaçant : la ranger, la retrouver, la montrer en page et savoir si elle parle de santé.
   Couche : fonctions (remplacant/). Emploie le socle (stockage, préférences, messages) et notice.js (le .docx en page) ;
     employé par le panneau du remplaçant, l'arrivée, la pochette et les Réglages (importer).
   Données : écrit reglages/notice-remplacant.docx dans le dossier de la classe et la section « notice » des préférences
     (nom du fichier, date) ; dans la base du navigateur, « notice-a-ranger » : la notice qui attend le dossier.
   Accroches : écoute « dossier:branche » (ranger ce qui attendait) ; s'inscrit auprès de stockage-autre-classe.js
     (declarerUnTravailGarde) : la notice en attente n'entre pas dans le dossier d'une autre classe.
   Pourquoi ainsi : une notice peut parler de la santé d'un élève. Elle n'est donc gardée sur l'ordinateur que si le
     dossier de la classe manque ou refuse l'écriture, et elle en est effacée dès qu'elle est dans le dossier. */
import { Crochets } from "../coeur/crochets.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerUnTravailGarde } from "../coeur/stockage-autre-classe.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Store } from "../coeur/stockage.js";
import { docxVersHtml } from "./notice.js";

const CHEMIN = "reglages/notice-remplacant.docx",
  /** La notice importée sans le dossier, ou que le dossier a refusée : elle y sera rangée à son retour. */
  A_RANGER = "notice-a-ranger",
  /** La copie que les versions d'avant gardaient toujours : souvent plus ancienne que le fichier du dossier. */
  ANCIENNE_COPIE = "notice-remp";

/** La notice en page : son HTML, et si l'une de ses parties est confidentielle (PAI, santé, besoins particuliers).
 *  @typedef {{pageHtml: string, confidentielle: boolean}} NoticeEnPage */

/** Le fichier du dossier de la classe, ou null s'il n'y est pas ; toute autre panne est relancée. @returns {Promise<?Blob>} */
async function fichierDuDossier() {
  const morceaux = CHEMIN.split("/"),
    nom = /** @type {string} */ (morceaux.pop());
  try {
    const dossier = await Store.sousDossier(morceaux, false);
    return await (await dossier.getFileHandle(nom)).getFile();
  } catch (e) {
    if (/** @type {Error} */ (e).name === "NotFoundError") return null;
    throw e;
  }
}

/** Écrit la notice dans le dossier de la classe. @param {Blob} fichier */
async function ecrireDansLeDossier(fichier) {
  await Store.ecrire(CHEMIN, new Uint8Array(await fichier.arrayBuffer()));
}

/** La notice de la classe : importer (l'enseignant), fichier et enPage (le remplaçant), rangerCeQuiAttend (au retour du dossier). */
const NoticeRangee = {
  /** Le fichier Word : la notice qui attend le dossier, sinon celle du dossier ; sans dossier relié, la copie d'une
   *  version d'avant. null s'il n'y en a pas. @returns {Promise<?Blob>} */
  async fichier() {
    const enAttente = await DossierRetenu.get(A_RANGER);
    if (enAttente) return enAttente;
    return Store.dir ? fichierDuDossier() : (await DossierRetenu.get(ANCIENNE_COPIE)) || null;
  },
  /** La notice en page, ou null sans notice. Échoue si le fichier est illisible. @returns {Promise<?NoticeEnPage>} */
  async enPage() {
    const fichier = await this.fichier();
    if (!fichier) return null;
    const pageHtml = await docxVersHtml(await fichier.arrayBuffer());
    return { pageHtml, confidentielle: pageHtml.includes("noticeConfidentiel") };
  },
  /** Au branchement du dossier : la notice qui attendait y est rangée, et l'ordinateur n'en garde plus de copie. La
   *  copie d'une version d'avant ne sert que si le dossier a perdu le fichier de sa notice ; un dossier sans notice
   *  est celui d'une autre classe : rien n'y est écrit. Le remplaçant n'écrit pas dans le dossier : ce sera fait au
   *  retour de l'enseignant. */
  async rangerCeQuiAttend() {
    if (!Store.dir || Store.lectureSeule || ModeRemplacant.actif()) return;
    const enAttente = await DossierRetenu.get(A_RANGER),
      ancienneCopie = await DossierRetenu.get(ANCIENNE_COPIE);
    if (!enAttente && !ancienneCopie) return;
    try {
      if (enAttente) await ecrireDansLeDossier(enAttente);
      else if (!(await fichierDuDossier())) {
        if (!Prefs.lire().notice) return;
        await ecrireDansLeDossier(ancienneCopie);
      }
      await this.oublierLesCopies();
    } catch (e) {
      JournalErreurs.rattrapee(e, "notice du remplaçant : rangement dans le dossier");
    }
  },
  /** Efface de l'ordinateur toute copie de la notice. */
  async oublierLesCopies() {
    await DossierRetenu.set(A_RANGER, undefined);
    await DossierRetenu.set(ANCIENNE_COPIE, undefined);
  },
  /** Range la notice choisie par l'enseignant dans le dossier de la classe, et note son nom et sa date dans les
   *  préférences. Sans dossier, ou s'il refuse l'écriture, elle attend dans le navigateur. @param {File} fichier */
  async importer(fichier) {
    let rangee = false;
    if (Store.dir)
      try {
        await ecrireDansLeDossier(fichier);
        rangee = true;
      } catch (e) {
        JournalErreurs.rattrapee(e, "notice du remplaçant : copie dans le dossier");
      }
    if (rangee) await this.oublierLesCopies();
    else await DossierRetenu.set(A_RANGER, fichier);
    Prefs.ecrire({ notice: { nom: fichier.name, date: new Date().toISOString() } });
    toast("Notice du remplaçant importée.");
  },
};

Crochets.sur("dossier:branche", () => NoticeRangee.rangerCeQuiAttend());
/* choisir le dossier d'une autre classe : la notice de celle-ci n'y entre pas */
declarerUnTravailGarde({
  nom: "la notice du remplaçant",
  cles: [A_RANGER],
  attend: async () => !!(await DossierRetenu.get(A_RANGER)),
});

export { NoticeRangee };
