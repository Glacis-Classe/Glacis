/* =====================================================================
   JOURNAL DES ERREURS : les 50 dernières erreurs différentes (exceptions et
   promesses rejetées, erreurs rattrapées qui cachent un problème de données,
   erreurs des applis intégrées), gardées dans ce navigateur seulement et
   visibles dans Réglages › Journal des erreurs, pour diagnostiquer un
   problème sur un poste (classe, collègue, remplaçant).
   Chaque erreur dit les fonctions traversées et la version de Glacis.
   =====================================================================
   Couche : socle (coeur/). Emploie les messages ; employé par tout module qui rattrape une erreur.
   Données : clé du navigateur PREFIXE_DES_CLES + « -erreurs » (journal de ce poste, jamais envoyé), et « -erreurs-vu » (la dernière
     erreur vue) ; relues par la conversion des noms (coeur/conversion-noms.js). Reprend et efface à son chargement la
     clé commune « gl-erreurs-depart », écrite par la sentinelle de l'écran d'accueil (src/index.html).
   Accroches : écoute « error » et « unhandledrejection » de la page.
   Pourquoi ainsi : une même erreur déjà notée ne fait pas de nouvelle ligne (son compteur monte et elle passe en
     dernier), pour que des erreurs qui se répètent ne chassent pas la première vraie erreur des 50 places. L'endroit
     d'une erreur non rattrapée est le nom des fonctions traversées, lu dans sa trace : le numéro de ligne de la page
     construite change à chaque version et ne se lit pas seul. Le programme étant réduit (build/fabriquer.mjs), une
     fonction isolée y porte un nom raccourci (une méthode garde le sien) : la position « ligne:colonne », lue par
     build/trouver-module.py avec la carte des sources de la même version, retrouve le module. */
import { ConversionNoms } from "./conversion-noms.js";
import { EDITION, PREFIXE_DES_CLES } from "./edition.js";
import { svg } from "./icones.js";
import { toast } from "./messages.js";
import { html } from "./page.js";
import { telechargerFichier } from "./telechargement.js";
import { VERSION_APPLI } from "./version.js";

/* la clé commune où la sentinelle de l'écran d'accueil garde les erreurs survenues avant le chargement de ce module */
const CLE_ERREURS_DEPART = "gl-erreurs-depart";

/** Une erreur notée : sa date, son type, son message, son endroit, la version de Glacis, et, si elle s'est répétée, les
 *  fonctions traversées (pile), son nombre de fois et la date de la première. @typedef {{date: string, type: string,
 *  message: string, endroit: string, version: string, pile?: string, nombre?: number, premiere?: string}} ErreurNotee */
/** Ce que le journal des erreurs offre aux autres modules (décrit un par un plus bas).
 *  @typedef {{cle: string, max: number, liste: () => ErreurNotee[],
 *    noter: (type: string, message: unknown, endroit: unknown, precisions?: {pile?: string, date?: string}) => void,
 *    garder: (liste: ErreurNotee[]) => void, fonctionsDe: (trace?: string) => string, vider: () => void,
 *    rattrapee(e: unknown, endroit: string): void, derniereVue: () => ?{date: string, message: string, endroit: string},
 *    marquerVu: (e?: ErreurNotee) => void, nouvelles: () => ErreurNotee[], copier: () => Promise<boolean>,
 *    ligne: (erreur: ErreurNotee) => string, texte: () => string, document: () => string, nomFichier: () => string,
 *    enregistrer: () => Promise<boolean>,
 *    section: (zone: ?HTMLElement) => void}} MembresDuJournalDesErreurs */

/** Le journal des erreurs de ce poste : rattrapee(e, où), liste, nouvelles, section des Réglages ; rien n'est envoyé.
 *  @type {MembresDuJournalDesErreurs & ThisType<MembresDuJournalDesErreurs>} */
const JournalErreurs = {
  cle: PREFIXE_DES_CLES + "-erreurs",
  max: 50,
  /** Lit la liste des erreurs gardées dans le navigateur. */
  liste() {
    try {
      // un journal écrit avec les anciens noms courts est relu avec les nouveaux (coeur/conversion-noms.js)
      const liste = ConversionNoms.convertir(
        "navigateur:erreurs",
        JSON.parse(localStorage.getItem(this.cle) || "[]")
      ).valeur;
      return Array.isArray(liste) ? liste : [];
    } catch {
      return [];
    }
  },
  /** Note une erreur dans le journal, avec la version de Glacis. Une erreur déjà notée (même message, même endroit)
   *  ne fait pas de nouvelle ligne : son compteur monte, elle garde la date de sa première fois et passe en dernier.
   *  @param {string} type « erreur », « promesse », « rattrapée », « démarrage » ou « appli »
   *  @param {unknown} message @param {unknown} endroit
   *  @param {{pile?: string, date?: string}} [precisions] fonctions traversées ; date d'une erreur notée plus tôt */
  noter(type, message, endroit, precisions = {}) {
    const liste = this.liste(),
      erreur = /** @type {ErreurNotee} */ ({
        date: precisions.date || new Date().toISOString(),
        type: type,
        message: String(message || "erreur inconnue").slice(0, 300),
        endroit: String(endroit || "").slice(0, 200),
        version: VERSION_APPLI,
      });
    if (precisions.pile) erreur.pile = String(precisions.pile).slice(0, 200);
    const rang = liste.findIndex(
      ancienne => ancienne.message === erreur.message && ancienne.endroit === erreur.endroit
    );
    if (rang >= 0) {
      const ancienne = liste.splice(rang, 1)[0];
      erreur.nombre = (ancienne.nombre || 1) + 1;
      erreur.premiere = ancienne.premiere || ancienne.date;
    }
    liste.push(erreur);
    this.garder(liste);
  },
  /** Un navigateur plein ou qui refuse d'écrire : l'erreur est perdue, il n'y a nulle part ailleurs où la noter.
   *  @param {ErreurNotee[]} liste */
  garder(liste) {
    try {
      localStorage.setItem(this.cle, JSON.stringify(liste.slice(-this.max)));
    } catch {
      // stockage du navigateur refusé (navigation privée) : le journal reste en mémoire ; il ne se journalise pas lui-même
    }
  },
  /** Les noms des fonctions traversées, lus dans la trace d'une erreur, de la plus proche à la plus lointaine
   *  (« section ← ouvrir ← brancher ») ; les fonctions sans nom sont sautées. @param {string} [trace]
   *  @returns {string} vide si la trace n'en donne aucun */
  fonctionsDe(trace) {
    const noms = [];
    for (const ligne of String(trace || "").split("\n")) {
      // Chrome et Edge : « at Objet.nom (adresse:ligne:colonne) » ; Safari et Firefox : « nom@adresse:ligne:colonne »
      const trouve = /^\s*at (?:async )?(?:new )?([^\s(]+) \(/.exec(ligne) || /^([^@\s]+)@/.exec(ligne);
      if (trouve && !/^(eval|Object\.eval)$|<anonymous>/.test(trouve[1])) noms.push(trouve[1].replace(/^Object\./, ""));
      if (noms.length === 4) break;
    }
    return noms.join(" ← ");
  },
  /** Vide le journal des erreurs. */
  vider() {
    try {
      localStorage.removeItem(this.cle);
    } catch {
      // stockage du navigateur refusé (navigation privée) : rien à vider
    }
  },
  /** Une erreur rattrapée qui cache un problème de données (fichier illisible, écriture impossible) : notée plutôt
     qu'ignorée, pour qu'on la retrouve dans Réglages › Journal des erreurs (lot F de l'audit, 13 novembre 2026).
     Un fichier ou un dossier absent (NotFoundError) n'est pas une erreur. @param {?Error | undefined} e ce que rend « catch » : une erreur, sauf
     exception (d'où « unknown » pour qui appelle) @param {string} endroit */
  rattrapee(e, endroit) {
    if (e?.name !== "NotFoundError")
      this.noter("rattrapée", e?.message || String(e), endroit, { pile: this.fonctionsDe(e?.stack) });
  },
  /** Les erreurs notées depuis la dernière fois que l'enseignant a copié ou écarté le journal depuis l'assistant */
  derniereVue() {
    try {
      return ConversionNoms.convertir(
        "navigateur:erreurs-vu",
        JSON.parse(localStorage.getItem(this.cle + "-vu") || "null")
      ).valeur;
    } catch {
      return null;
    }
  },
  /** Retient la dernière erreur déjà vue. @param {ErreurNotee} [e] */
  marquerVu(e = JournalErreurs.liste().at(-1)) {
    try {
      if (e)
        localStorage.setItem(
          this.cle + "-vu",
          JSON.stringify({ date: e.date, message: e.message, endroit: e.endroit })
        );
    } catch {
      // stockage du navigateur refusé (navigation privée) : l'erreur pourra être signalée une seconde fois
    }
  },
  /** Les erreurs d'après la dernière erreur vue (repérée par sa date et son message) ; si elle est sortie du journal, celles d'après sa date */
  nouvelles() {
    const dejaVu = this.derniereVue(),
      liste = this.liste();
    if (!dejaVu) return liste;
    const k = liste.findLastIndex(
      erreur => erreur.date === dejaVu.date && erreur.message === dejaVu.message && erreur.endroit === dejaVu.endroit
    );
    return k >= 0 ? liste.slice(k + 1) : liste.filter(erreur => erreur.date > dejaVu.date);
  },
  /** Copie le journal dans le presse-papiers. */
  async copier() {
    const texte = this.texte();
    try {
      await navigator.clipboard.writeText(texte);
      return true;
    } catch {
      return false;
    }
  },
  /** Une erreur en une ligne : date, type, nombre de fois (depuis la première), message, endroit, fonctions
   *  traversées, et la version quand ce n'est pas celle d'aujourd'hui. @param {ErreurNotee} erreur @returns {string} */
  ligne(erreur) {
    const morceaux = [heureDe(erreur.date), erreur.type + foisDe(erreur), erreur.message];
    if (erreur.endroit) morceaux.push(erreur.endroit);
    if (erreur.pile) morceaux.push("par " + erreur.pile);
    if (erreur.version && erreur.version !== VERSION_APPLI) morceaux.push("version " + erreur.version);
    return morceaux.join(" · ");
  },
  /** Écrit le journal en texte. */
  texte() {
    return this.liste()
      .map(erreur => this.ligne(erreur))
      .join("\n");
  },
  /** Le journal en document lisible : un en-tête (version, édition, navigateur, date) puis une erreur par ligne,
   *  de la plus ancienne à la plus récente. Aucune donnée de la classe n'y figure. @returns {string} */
  document() {
    const liste = this.liste(),
      maintenant = new Date().toLocaleString("fr-FR");
    const entete = [
      "Glacis – Ma classe : journal des erreurs",
      `Version : ${VERSION_APPLI} (édition ${EDITION})`,
      `Navigateur : ${navigator.userAgent}`,
      `Enregistré le : ${maintenant}`,
      `Erreurs notées sur ce poste : ${liste.length}`,
      "",
      "Date (heure universelle) · type (nombre de fois) · message · endroit · fonctions traversées · version si autre",
    ];
    // \r\n : le Bloc-notes de Windows et les messageries passent bien à la ligne
    return [...entete, ...liste.map(erreur => this.ligne(erreur))].join("\r\n") + "\r\n";
  },
  /** Le nom du fichier proposé, daté du jour : « Glacis - journal des erreurs 2026-12-11.txt ». */
  nomFichier() {
    const jour = new Date().toLocaleDateString("sv-SE"); // la forme AAAA-MM-JJ, à l'heure de ce poste
    return `Glacis - journal des erreurs ${jour}.txt`;
  },
  /** Enregistre le journal en fichier texte : l'enseignant choisit l'endroit quand le navigateur le permet,
   *  sinon le fichier va dans Téléchargements. @returns {Promise<boolean>} faux si l'enseignant a renoncé */
  async enregistrer() {
    const fichier = new Blob([this.document()], { type: "text/plain;charset=utf-8" });
    if (!window.showSaveFilePicker) {
      telechargerFichier(fichier, this.nomFichier());
      toast("Journal des erreurs enregistré dans Téléchargements.");
      return true;
    }
    try {
      const emplacement = await showSaveFilePicker({
        suggestedName: this.nomFichier(),
        types: [{ description: "Texte", accept: { "text/plain": [".txt"] } }],
      });
      const ecriture = await emplacement.createWritable();
      await ecriture.write(fichier);
      await ecriture.close();
      toast(`Journal des erreurs enregistré : <b>${emplacement.name.replace(/[&<>]/g, "")}</b>`);
      return true;
    } catch (e) {
      if (/** @type {?Error} */ (e)?.name === "AbortError") return false; // fenêtre « Enregistrer » fermée sans choisir
      telechargerFichier(fichier, this.nomFichier());
      toast("Journal des erreurs enregistré dans Téléchargements.");
      return true;
    }
  },
  /** La section de Réglages. @param {?HTMLElement} zone */
  section(zone) {
    if (!zone) return;
    const liste = this.liste();
    const pluriel = liste.length > 1 ? "s" : "";
    zone.innerHTML = !liste.length
      ? html`<p class="small" style="margin:0">Aucune erreur enregistrée sur ce poste.</p>`
      : html`<p class="small" style="margin-top:0">${liste.length} erreur${pluriel} enregistrée${pluriel} sur ce poste (les ${Math.min(5, liste.length)} dernières ci-dessous).
          Copiez le journal, ou enregistrez-le en fichier texte, pour le transmettre si un outil ne marche plus.</p>
        <ul class="small journalListe" style="margin:.2rem 0 .5rem;padding-left:1.2rem;max-height:9rem;overflow:auto">${liste
          .slice(-5)
          .reverse()
          .map(erreur => html`<li>${this.ligne(erreur)}</li>`)}</ul>
        <div class="ligne"><button class="btn" id="journalCopier">${svg("dupliquer", "iconeSvg iconeDansTexte")}Copier le journal</button>
          <button class="btn" id="journalEnregistrer">${svg("fichier", "iconeSvg iconeDansTexte")}Enregistrer en fichier…</button>
          <button class="btn" id="journalVider">Effacer</button></div>
        <textarea id="journalTexte" class="hidden" readonly rows="5" style="width:100%"></textarea>`;
    zone.querySelector("#journalCopier")?.addEventListener("click", async () => {
      const texte = this.texte();
      try {
        await navigator.clipboard.writeText(texte);
        toast("Journal des erreurs copié.");
      } catch {
        const zoneTexte = /** @type {HTMLTextAreaElement} */ (zone.querySelector("#journalTexte"));
        zoneTexte.value = texte;
        zoneTexte.classList.remove("hidden");
        zoneTexte.select();
        toast("Sélectionnez le texte puis Ctrl+C pour le copier.", "warn");
      }
    });
    zone.querySelector("#journalEnregistrer")?.addEventListener("click", () => this.enregistrer());
    zone.querySelector("#journalVider")?.addEventListener("click", () => {
      this.vider();
      this.section(zone);
    });
  },
};
/** La date d'une erreur, à la minute : « 2026-12-11 16:21 » (heure universelle). @param {string} date */
function heureDe(date) {
  return String(date).slice(0, 16).replace("T", " ");
}
/** Le nombre de fois d'une erreur répétée, avec l'heure de la première : « (×3, depuis 2026-12-11 16:21) ». @param {ErreurNotee} erreur */
function foisDe(erreur) {
  if (!(/** @type {number} */ (erreur.nombre) > 1)) return "";
  const depuis = erreur.premiere ? ", depuis " + heureDe(erreur.premiere) : "";
  return ` (×${erreur.nombre}${depuis})`;
}
/** L'endroit d'une erreur non rattrapée : les fonctions traversées, puis la ligne de la page construite (utile seulement
   avec la même version), ou la ligne seule quand la trace ne nomme aucune fonction. @param {ErrorEvent} evenement */
function endroitDeLErreur(evenement) {
  const fonctions = JournalErreurs.fonctionsDe(evenement.error?.stack),
    ligne = evenement.lineno ? `ligne ${evenement.lineno}:${evenement.colno}` : "";
  if (!fonctions) return ligne;
  return ligne ? `${fonctions} (${ligne})` : fonctions;
}
/* « ResizeObserver loop… » : simple avis du navigateur (un dessin remis à l'image suivante), sans effet sur l'appli : pas noté */
window.addEventListener("error", evenement => {
  if ((evenement.message || evenement.error) && !/^ResizeObserver loop/.test(evenement.message || ""))
    JournalErreurs.noter("erreur", evenement.error?.message || evenement.message, endroitDeLErreur(evenement));
});
window.addEventListener("unhandledrejection", evenement => {
  const raison = evenement.reason;
  JournalErreurs.noter("promesse", raison?.message || String(raison), JournalErreurs.fonctionsDe(raison?.stack));
});
/* Les erreurs survenues avant le chargement de ce module : la sentinelle de l'écran d'accueil (src/index.html) les a
   gardées dans la clé commune, pendant ce lancement ou pendant le précédent si le programme s'est arrêté avant d'arriver
   ici. Elles passent dans le journal de cette édition, et la sentinelle cesse d'en garder. */
function reprendreErreursDuDepart() {
  if (window.__depart) window.__depart.journal = true;
  let erreurs;
  try {
    erreurs = JSON.parse(localStorage.getItem(CLE_ERREURS_DEPART) || "[]");
    localStorage.removeItem(CLE_ERREURS_DEPART);
  } catch (e) {
    JournalErreurs.rattrapee(e, "navigateur : erreurs du démarrage");
    return;
  }
  for (const erreur of Array.isArray(erreurs) ? erreurs : [])
    JournalErreurs.noter("démarrage", erreur?.message, erreur?.endroit, { date: erreur?.date });
}
reprendreErreursDuDepart();

export { JournalErreurs };
