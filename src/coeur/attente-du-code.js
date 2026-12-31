/* L'attente après des codes faux (audit de sécurité) : au troisième code faux de suite, il faut attendre avant de
   réessayer, de plus en plus longtemps (30 s, 1 min, 2 min… jusqu'à 15 min).
   Couche : socle (coeur/). Emploie le journal des erreurs ; employé par le code de protection.
   Données : garde dans le navigateur (clé PREFIXE_DES_CLES + "-code-attente") les codes faux de suite, le nombre
     d'attentes déjà données et la fin de l'attente en cours.
   Accroches : aucune.
   Pourquoi ainsi : le compte appartient au poste, pas à la fenêtre du code : l'annuler ou recharger la page ne le remet
     pas à zéro. Seul le bon code l'efface. */
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";

/** Les codes faux de suite qui déclenchent une attente ; la première attente et la plus longue, en secondes. */
const CODES_FAUX_PERMIS = 3,
  PREMIERE_ATTENTE = 30,
  PLUS_LONGUE_ATTENTE = 15 * 60;

/** Ce qui est retenu des codes faux : `faux` (codes faux depuis la dernière attente), `series` (attentes déjà données) et
 *  `jusqua` (fin de l'attente, en ms). @typedef {{faux: number, series: number, jusqua: number}} CodesFaux */

/** Les codes faux tapés sur ce poste, et l'attente qu'ils coûtent. */
const AttenteCode = {
  cle: PREFIXE_DES_CLES + "-code-attente",
  /** La même chose pour un navigateur qui refuse d'écrire : le compte y tient le temps de la page.
   *  @type {?CodesFaux} */
  _enMemoire: null,
  /** Ce qui est retenu ; rien (des zéros) si la clé manque ou n'a pas la bonne forme. @returns {CodesFaux} */
  lire() {
    if (this._enMemoire) return this._enMemoire;
    /** @type {Partial<CodesFaux> | null} */
    let lue = null;
    try {
      lue = JSON.parse(localStorage.getItem(this.cle) || "null");
    } catch (e) {
      JournalErreurs.rattrapee(e, "attente du code");
    }
    const nombre = (/** @type {unknown} */ valeur) => (Number.isFinite(valeur) ? Number(valeur) : 0);
    return { faux: nombre(lue?.faux), series: nombre(lue?.series), jusqua: nombre(lue?.jusqua) };
  },
  /** Secondes à attendre encore avant de pouvoir taper un code (0 : on peut). Une attente plus longue que la plus longue
   *  vient d'une horloge remise à l'heure en arrière : elle repart de maintenant. */
  restante() {
    const { jusqua, ...compte } = this.lire(),
      secondes = Math.max(0, Math.ceil((jusqua - Date.now()) / 1000));
    if (secondes <= PLUS_LONGUE_ATTENTE) return secondes;
    this.ecrire({ ...compte, jusqua: Date.now() + PLUS_LONGUE_ATTENTE * 1000 });
    return PLUS_LONGUE_ATTENTE;
  },
  /** Compte un code faux de plus ; au troisième de suite, une attente commence, deux fois plus longue que la précédente.
   *  @returns {number} l'attente qui commence, en secondes (0 : on peut réessayer tout de suite) */
  compterUnCodeFaux() {
    const { faux, series, jusqua } = this.lire();
    if (faux + 1 < CODES_FAUX_PERMIS) {
      this.ecrire({ faux: faux + 1, series, jusqua });
      return 0;
    }
    const secondes = Math.min(PREMIERE_ATTENTE * 2 ** series, PLUS_LONGUE_ATTENTE);
    this.ecrire({ faux: 0, series: series + 1, jusqua: Date.now() + secondes * 1000 });
    return secondes;
  },
  /** Le bon code efface tout : le compte et l'attente. */
  effacer() {
    this.ecrire(null);
  },
  /** Garde le compte dans le navigateur (null : le retire) ; à défaut, le temps de la page. @param {?CodesFaux} valeur */
  ecrire(valeur) {
    this._enMemoire = null;
    try {
      if (valeur) localStorage.setItem(this.cle, JSON.stringify(valeur));
      else localStorage.removeItem(this.cle);
    } catch (e) {
      this._enMemoire = valeur;
      JournalErreurs.rattrapee(e, "attente du code");
    }
  },
};

export { AttenteCode };
