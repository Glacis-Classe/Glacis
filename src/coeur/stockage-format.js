/* Format du dossier dans le stockage : lecture du numéro, lecture seule, migrations au branchement.
   Couche : socle (coeur/). Emploie le numéro de format (coeur/format-dossier.js), le journal des erreurs et les messages ;
     employé par le stockage (coeur/stockage.js), qui range ces membres dans Store (Object.assign) : « this » est Store.
   Données : lit et, après les migrations, écrit « reglages/format.json » par les fonctions du stockage ; copie à côté
     (« ….conflit-… ») ce qui attendait d'être enregistré quand le dossier est devenu plus récent.
   Accroches : aucune.
   Pourquoi ainsi : ce bloc a été sorti de stockage.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; il reste séparé parce qu'il forme un tout : numéro lu, lecture seule, migrations. */
import { FormatDossier } from "./format-dossier.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";

/** Ce que ces membres emploient du stockage (coeur/stockage.js), où ils sont rangés : « this » est Store.
 *  @typedef {{dir: ?DossierDeLaClasse, memoire: Object<string, *>, attente: Set<string>, minuterie: ReturnType<typeof setTimeout> | undefined, REPRISES: number[],
 *    lireFichier: (chemin: string) => Promise<string|null>, ecrireFichier: (chemin: string, texte: string) => Promise<unknown>,
 *    chemin: (cle: string) => string}} StockageDuFormat */
/** Les membres que ce module range dans Store (décrits un par un plus bas).
 *  @typedef {{format: number, lectureSeule: {numero: number} | null, averti: number, verifieLe: number,
 *    DELAI_VERIFICATION: number, verifierFormat: (branchement?: boolean) => Promise<void>,
 *    passerEnLectureSeule: (numero: number) => void, avertirLectureSeule: () => void,
 *    prendreCeQuiAttend: () => Promise<{cles: string[], plusRecent: number|null}>,
 *    garderEnConflit: (numero: number, clesClasse: string[], horodatage: string) => Promise<false>,
 *    migrer: (textes: Object<string, string|null>) => Promise<void>,
 *    aVerserDansLeDossier: (liste: string[]) => string[]}} MembresDuFormat */

/** Les membres de Store qui gardent le numéro de format du dossier et sa lecture seule.
 *  @type {MembresDuFormat & ThisType<MembresDuFormat & StockageDuFormat>} */
const FormatStockage = {
  /* Numéro de format du dossier (coeur/format-dossier.js). Un dossier enregistré par une version plus récente de Glacis
     est ouvert en lecture seule : ses données se lisent, rien n'y est écrit (Store.dir devient un dossier qui refuse
     toute écriture), et ce qui change ici n'est gardé qu'en mémoire jusqu'à la fermeture. */
  format: FormatDossier.SANS_NUMERO, // le numéro lu au branchement du dossier
  lectureSeule: null, // {numero} : dossier d'une version plus récente
  averti: 0, // heure du dernier avertissement de la lecture seule
  verifieLe: 0, // heure de la dernière lecture du numéro de format ; 0 : à relire avant la prochaine écriture
  DELAI_VERIFICATION: 30000, // ms : le numéro n'est relu avant une écriture qu'au bout de ce délai (une lecture retarde l'écriture)
  /** Au branchement du dossier (branchement vrai), remet la lecture seule à zéro ; lit le numéro de format du dossier (relu après une courte attente s'il est à moitié écrit) et passe en lecture
   *  seule s'il est plus récent que celui de cette version. */
  async verifierFormat(branchement = false) {
    if (branchement) this.lectureSeule = null;
    else if (this.lectureSeule) return;
    this.verifieLe = 0; // pendant la lecture du numéro, une écriture qui arrive le relit elle-même, sans attendre 30 s
    let numero = FormatDossier.numero(await this.lireFichier(FormatDossier.CHEMIN));
    for (let i = 0; numero === null && i < this.REPRISES.length; i++) {
      await new Promise(fin => setTimeout(fin, this.REPRISES[i]));
      numero = FormatDossier.numero(await this.lireFichier(FormatDossier.CHEMIN));
    }
    if (numero === null) JournalErreurs.rattrapee(new Error("illisible"), "dossier : " + FormatDossier.CHEMIN);
    this.format = numero ?? FormatDossier.SANS_NUMERO;
    this.verifieLe = Date.now();
    if (FormatDossier.plusRecent(numero)) this.passerEnLectureSeule(numero);
  },
  /** Plus rien n'est écrit dans le dossier : il vient d'une version plus récente de Glacis. @param {number} numero */
  passerEnLectureSeule(numero) {
    if (!this.lectureSeule) this.dir = FormatDossier.enLectureSeule(/** @type {DossierDeLaClasse} */ (this.dir));
    this.lectureSeule = { numero };
    clearTimeout(this.minuterie);
    this.attente.clear();
    this.averti = 0;
    this.avertirLectureSeule();
  },
  /** Dit (au plus une fois toutes les dix minutes) que le dossier est en lecture seule et qu'il faut mettre Glacis à jour.
   *  Appelé seulement en lecture seule : lectureSeule n'est donc pas null. */
  avertirLectureSeule() {
    if (Date.now() - this.averti < 10 * 60000) return;
    this.averti = Date.now();
    toast(
      `Ce dossier a été enregistré par une version plus récente de Glacis (format n° ${/** @type {{numero: number}} */ (this.lectureSeule).numero} ; ` +
        `cette version lit le n° ${FormatDossier.ACTUEL}). Glacis l'ouvre en lecture seule : ce que vous changez ici ` +
        "n'est pas enregistré. Mettez Glacis à jour (Réglages › Mises à jour).",
      "warn",
      20000
    );
    JournalErreurs.rattrapee(
      new Error("format n° " + /** @type {{numero: number}} */ (this.lectureSeule).numero),
      "dossier : ouvert en lecture seule"
    );
  },
  /** Juste avant d'écrire : prend ce qui attend d'être enregistré (et le retire de l'attente) et dit si le dossier est
   *  passé à un format plus récent que celui de cette version (un poste plus récent l'a changé) : « plusRecent » est
   *  alors son numéro, sinon null. Le numéro est lu AVANT la prise : ce qui est modifié pendant la lecture reste en
   *  attente pour le passage suivant. @returns {Promise<{cles: string[], plusRecent: number|null}>} */
  async prendreCeQuiAttend() {
    let plusRecent = this.dir ? (this.lectureSeule?.numero ?? null) : null;
    if (this.dir && !this.lectureSeule && Date.now() - this.verifieLe > this.DELAI_VERIFICATION) {
      this.verifieLe = Date.now();
      const numero = FormatDossier.numero(await this.lireFichier(FormatDossier.CHEMIN));
      if (FormatDossier.plusRecent(numero)) plusRecent = numero;
    }
    const cles = [...this.attente];
    this.attente.clear();
    return { cles, plusRecent };
  },
  /** Plus rien n'est écrit : ce qui attendait d'être enregistré est copié à côté (« ….conflit-AAAA-MM-JJ-HHMMSS ») pour
   *  que rien ne soit perdu, puis le dossier passe en lecture seule. @param {number} numero
   *  @param {string[]} clesClasse les clés des fichiers de la classe en attente @param {string} horodatage @returns {Promise<false>} */
  async garderEnConflit(numero, clesClasse, horodatage) {
    if (this.lectureSeule) return false;
    for (const cle of clesClasse)
      try {
        await this.ecrireFichier(
          this.chemin(cle) + ".conflit-" + horodatage,
          JSON.stringify(this.memoire[cle], null, 2)
        );
      } catch (e) {
        JournalErreurs.rattrapee(e, "dossier : copie de " + this.chemin(cle) + " (format plus récent)");
      }
    this.passerEnLectureSeule(numero);
    return false;
  },
  /** Passe les migrations du format lu (copie restaurable d'abord), puis écrit le numéro de cette version si toutes ont
   *  réussi. @param {Object<string, string|null>} textes @returns {Promise<void>} */
  async migrer(textes) {
    if (this.lectureSeule) return;
    const resultats = await FormatDossier.migrer(textes, this.format, {
      chemin: cle => this.chemin(cle),
      ecrire: (chemin, texte) => this.ecrireFichier(chemin, texte),
    });
    for (const { nom, erreur } of resultats)
      if (erreur) JournalErreurs.rattrapee(erreur, "dossier : copie avant la migration « " + nom + " »");
    if (this.format === FormatDossier.ACTUEL || resultats.some(resultat => resultat.erreur)) return;
    try {
      await this.ecrireFichier(FormatDossier.CHEMIN, FormatDossier.texte());
      this.format = FormatDossier.ACTUEL;
    } catch (e) {
      JournalErreurs.rattrapee(e, "dossier : écriture de " + FormatDossier.CHEMIN);
    }
  },
  /** Ce qui attend d'être versé dans le dossier : rien tant qu'il est en lecture seule (cela reste dans le navigateur).
   *  @param {string[]} liste @returns {string[]} */
  aVerserDansLeDossier(liste) {
    return this.lectureSeule ? [] : liste;
  },
};

export { FormatStockage };
