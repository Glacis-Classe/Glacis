/* Le travail du remplaçant, rangé à côté de celui de l'enseignant : les jours où il a écrit, les journées dont il a changé
   le programme, son mot pour le prochain remplaçant.
   Couche : socle (coeur/). Emploie le stockage, le mode (edition.js) et la date ; employé par l'emploi du temps
     (journee/edt-modele.js : le programme d'un jour), le fichier du jour (eleves/eleves-et-appel.js : le jour est noté) et
     l'écran du remplaçant (remplacant/).
   Données : seul à écrire suivi/remplacement.json (clé « remplacement » de Store).
   Accroches : aucune.
   Pourquoi ainsi : le programme de l'enseignant n'est jamais remplacé. Une journée changée par le remplaçant passe devant
     la sienne à l'écran, et l'enseignant choisit à son retour : la garder, ou revenir à son programme. */
import { ModeRemplacant } from "./edition.js";
import { declarerDonnee, Store } from "./stockage.js";
import { maintenant, texteDeLaDate } from "./temps.js";

/** Le mot laissé au prochain remplaçant, et le jour où il a été écrit (AAAA-MM-JJ). @typedef {{texte: string, jour: string}} MotDeRelais */
/** Une journée changée par le remplaçant : son plan (journee/edt-modele.js, JourPrepare), que ce module range sans le lire.
 *  @typedef {{plan?: object[], source?: string, maj?: string}} ProgrammeChange */
/** Le fichier suivi/remplacement.json. jours : ceux que l'enseignant n'a pas encore revus (AAAA-MM-JJ) ; programmes :
 *  les journées changées, par jour ; relais : le mot pour le prochain remplaçant.
 *  @typedef {{jours: string[], programmes: Object<string, ProgrammeChange>, relais: ?MotDeRelais}} Remplacement */
/** @type {Remplacement} */
const REMPLACEMENT_DEFAUT = { jours: [], programmes: {}, relais: null };
declarerDonnee("remplacement", "suivi/remplacement.json", REMPLACEMENT_DEFAUT);

/** Ce que le remplaçant a fait et que l'enseignant n'a pas encore revu. */
const TravailRemplacant = {
  /** @returns {Remplacement} */
  lire() {
    return { ...REMPLACEMENT_DEFAUT, .../** @type {Partial<Remplacement>} */ (Store.get("remplacement")) };
  },
  /** Écrit des parties du fichier ; les autres restent. @param {Partial<Remplacement>} parties */
  ecrire(parties) {
    Store.set("remplacement", { ...this.lire(), ...parties });
  },
  /** Note qu'un remplaçant a écrit ce jour-là : l'enseignant le verra à son retour. @param {string} [jour] AAAA-MM-JJ */
  noterLeJour(jour = texteDeLaDate(maintenant())) {
    const { jours } = this.lire();
    if (ModeRemplacant.actif() && !jours.includes(jour)) this.ecrire({ jours: [...jours, jour].sort() });
  },
  /** La journée changée par le remplaçant, ou null. @param {string} jour AAAA-MM-JJ @returns {?ProgrammeChange} */
  programme(jour) {
    return this.lire().programmes[jour] || null;
  },
  /** Range la journée changée ; sans programme, revient à celle de l'enseignant. @param {string} jour AAAA-MM-JJ
   *  @param {?ProgrammeChange} [programme] */
  ecrireProgramme(jour, programme = null) {
    const programmes = { ...this.lire().programmes };
    if (!programme && !programmes[jour]) return;
    if (programme) programmes[jour] = programme;
    else delete programmes[jour];
    this.ecrire({ programmes });
  },
  /** Le mot pour le prochain remplaçant ; un texte vide le retire. @param {string} texte */
  ecrireRelais(texte) {
    this.ecrire({ relais: texte.trim() ? { texte: texte.trim(), jour: texteDeLaDate(maintenant()) } : null });
  },
  /** Les jours à montrer à l'enseignant : ceux où le remplaçant a écrit et ceux dont il a changé le programme. */
  aRevoir() {
    const { jours, programmes } = this.lire();
    return [...new Set([...jours, ...Object.keys(programmes)])].sort();
  },
  /** L'enseignant a tout revu : plus rien à montrer. Les journées changées sont déjà gardées ou retirées une par une. */
  toutEstVu() {
    this.ecrire({ jours: [], relais: null });
  },
};

export { TravailRemplacant };
