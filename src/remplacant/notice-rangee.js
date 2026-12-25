/* La notice de la classe pour le remplaçant : la ranger, la retrouver, la montrer en page et savoir si elle parle de santé.
   Couche : fonctions (remplacant/). Emploie le socle (stockage, préférences, messages) et notice.js (le .docx en page) ;
     employé par le panneau du remplaçant, l'arrivée, la pochette et les Réglages (importer).
   Données : écrit reglages/notice-remplacant.docx dans le dossier de la classe, sa copie dans IndexedDB « notice-remp », et la
     section « notice » des préférences (nom du fichier, date).
   Accroches : aucune. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { Prefs } from "../coeur/preferences.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Store } from "../coeur/stockage.js";
import { docxVersHtml } from "./notice.js";

const NOM_DU_FICHIER = "notice-remplacant.docx";

/** La notice en page : son HTML, et si l'une de ses parties est confidentielle (PAI, santé, besoins particuliers).
 *  @typedef {{pageHtml: string, confidentielle: boolean}} NoticeEnPage */

/** La notice de la classe : importer (l'enseignant), fichier et enPage (le remplaçant). */
const NoticeRangee = {
  /** Le fichier Word : celui du dossier de la classe si on peut le lire, sinon la copie gardée dans le navigateur ;
   *  null s'il n'y en a pas. @returns {Promise<?Blob>} */
  async fichier() {
    if (Store.dir)
      try {
        const dossier = await Store.sousDossier(["reglages"], false),
          fichier = await (await dossier.getFileHandle(NOM_DU_FICHIER)).getFile();
        DossierRetenu.set("notice-remp", fichier);
        return fichier;
      } catch {
        // pas de notice dans le dossier, ou dossier illisible : la copie gardée dans le navigateur prend le relais
      }
    return (await DossierRetenu.get("notice-remp")) || null;
  },
  /** La notice en page, ou null sans notice. Échoue si le fichier est illisible. @returns {Promise<?NoticeEnPage>} */
  async enPage() {
    const fichier = await this.fichier();
    if (!fichier) return null;
    const pageHtml = await docxVersHtml(await fichier.arrayBuffer());
    return { pageHtml, confidentielle: pageHtml.includes("noticeConfidentiel") };
  },
  /** Range la notice choisie par l'enseignant : copie dans le navigateur et dans le dossier de la classe, nom et date
   *  notés dans les préférences. @param {File} fichier */
  async importer(fichier) {
    await DossierRetenu.set("notice-remp", fichier);
    if (Store.dir)
      try {
        const dossier = await Store.sousDossier(["reglages"], true),
          ecriture = await (await dossier.getFileHandle(NOM_DU_FICHIER, { create: true })).createWritable();
        await ecriture.write(fichier);
        await ecriture.close();
      } catch (e) {
        JournalErreurs.rattrapee(e, "notice du remplaçant : copie dans le dossier");
      }
    Prefs.ecrire({ notice: { nom: fichier.name, date: new Date().toISOString() } });
    toast("Notice du remplaçant importée.");
  },
};

export { NoticeRangee };
