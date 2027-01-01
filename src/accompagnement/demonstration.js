/* =====================================================================
   CLASSE DE DÉMONSTRATION (audit de l'assistant, 12 novembre 2026)
   Une classe fictive où l'on peut tout essayer : les clics sont réels, rien n'est enregistré.

   ISOLEMENT. Ce n'est pas la classe de l'enseignant mise de côté : c'est une SECONDE COPIE DE LA PAGE, ouverte dans un
   cadre par-dessus Glacis avec « ?classe-demo » dans son adresse. Cette copie :
   · garde ses clés du navigateur sous un autre préfixe (« gldemo », coeur/edition.js), vidées à chaque ouverture ;
   · ne lit jamais le dossier retenu sur ce poste et ne parle pas à l'application Windows (AppliBureau.actif = false) ;
   · reçoit pour dossier un DOSSIER EN MÉMOIRE (dossier-en-memoire.js), qui disparaît avec le cadre ; ses fichiers sont ceux
     d'une classe fictive complète (classe-de-demonstration.js) ;
   · s'ouvre le lundi 9 novembre 2026 à 10 h 40 (coeur/temps.js), jour de classe du calendrier fourni : la démonstration
     est la même pour tout le monde, quel que soit le jour où on l'ouvre. Son ruban (demonstration-ruban.js) mène aux
     autres jours de cette semaine, chacun à son heure.
   La page de l'enseignant continue de tourner dessous, inchangée ; elle n'échange avec le cadre qu'un message : « quitter ».

   · Demonstration.ouvrir(tuto?) : dans la vraie page, ouvre le cadre (et y lance un tutoriel ; TUTO_VIVANT : la semaine à
     faire soi-même, tutoriel-vivant.js).
   · Demonstration.dossier()      : dans la page de démonstration, le dossier en mémoire et ses données fictives.
   · Demonstration.installer()    : dans la page de démonstration, le ruban et le tutoriel demandé. En ligne, le tutoriel
     vivant accueille le visiteur.
   =====================================================================
   Couche : haut (accompagnement/). Emploie le socle, la classe fictive et le ruban ; le moteur des tutoriels s'y inscrit
     (declarerTutoriels) ; employé par l'assistant, les visites guidées et le démarrage.
   Données : le dossier en mémoire de la classe fictive (DossierMemoire) ; lit le thème de la vraie page (clé
     « glacis:prefs » du navigateur) ; n'écrit rien dans le dossier de l'enseignant.
   Accroches : aucune ; un seul message entre le cadre et la page : « glacis-demo:quitter ».
   Pourquoi ainsi : rangé dans accompagnement/ (avant, dans demarrage/) : l'assistant et les visites l'ouvrent, et
     le haut ne doit pas former de boucle entre accompagnement/ et demarrage/. */
import { ClasseDeDemonstration } from "./classe-de-demonstration.js";
import { CLASSE_DANS_L_ADRESSE, ClassesQuittees, TUTO_VIVANT } from "./classes-quittees.js";
import { poserLeRuban } from "./demonstration-ruban.js";
import { TutorielVivant } from "./tutoriel-vivant.js";
import { DEMO, EN_LIGNE } from "../coeur/edition.js";
import { $, el, html } from "../coeur/page.js";
import { maintenant, reglerLHorloge } from "../coeur/temps.js";

/** La classe de démonstration : ouvrir (dans la vraie page), dossier et installer (dans la page de démonstration), quitter. */
/** Les membres de la classe de démonstration. @typedef {{tutoriels: import("./assistant-tutoriels.js").MembresDeAideAssistant | null,
 *  declarerTutoriels: (moteur: import("./assistant-tutoriels.js").MembresDeAideAssistant) => void, MESSAGE: string,
 *  dossier: () => Promise<import("./dossier-en-memoire.js").DossierMemoire>, installer: () => Promise<void>, quitter: () => void, ouvrir: (tuto?: string) => void,
 *  fermer: () => void, reprise?: ReturnType<typeof reprendreLaClasse>, _focus?: Element | null, _ecoute?: ((evenement: MessageEvent) => void) | null}} MembresDeLaDemonstration */

/** Ce que le visiteur avait fait dans la classe qui se rouvre : sa reprise, lue une fois au chargement de la page.
 *  @returns {Partial<import("./classes-quittees.js").ClasseQuittee> & {classe?: string}} */
function reprendreLaClasse() {
  const classe = new URLSearchParams(location.search).get(CLASSE_DANS_L_ADRESSE);
  if (classe) return { ...ClassesQuittees.reprendre(classe), classe };
  ClassesQuittees.oublier(); // une démonstration qui s'ouvre est neuve
  return {};
}

/** @type {MembresDeLaDemonstration & ThisType<MembresDeLaDemonstration>} */
const Demonstration = {
  /* le moteur des tutoriels (assistant-tutoriels.js), inscrit à son chargement : « ?tuto= » lance un tutoriel */
  tutoriels: null,
  /** Le moteur des tutoriels s'inscrit (accompagnement/assistant-tutoriels.js). @param {import("./assistant-tutoriels.js").MembresDeAideAssistant} moteur AideAssistant */
  declarerTutoriels(moteur) {
    this.tutoriels = moteur;
  },
  MESSAGE: "glacis-demo:quitter",
  /* ---------- dans la page de démonstration : le dossier en mémoire et le ruban ---------- */
  /** Le dossier de la classe fictive, à l'heure de la page, au thème de la vraie page (réglage de l'appareil). */
  async dossier() {
    this.reprise = reprendreLaClasse();
    const { instant, ...options } = this.reprise;
    if (instant) reglerLHorloge(new Date(instant));
    const dossier = await ClasseDeDemonstration.dossier(maintenant(), options),
      chemin = "reglages/preferences.json";
    try {
      const { theme, themeCollection } = JSON.parse(localStorage.getItem("glacis:prefs") || "{}");
      if (theme && !themeCollection) {
        const prefs = JSON.parse((await dossier.lire(chemin)) || "{}");
        dossier.poser(chemin, JSON.stringify({ ...prefs, theme, themeAuto: false }, null, 2));
      }
    } catch {
      // préférences illisibles : le thème par défaut reste
    }
    return dossier;
  },
  /** Pose le ruban de la démonstration et lance le tutoriel demandé dans l'adresse (?tuto=) ; en ligne, le tutoriel vivant. */
  async installer() {
    if (!DEMO || $("#demoRuban")) return;
    document.documentElement.classList.add("classeDemo");
    await poserLeRuban({ quitter: () => this.quitter(), reprise: this.reprise });
    const tuto = new URLSearchParams(location.search).get("tuto") ?? (EN_LIGNE ? TUTO_VIVANT : null);
    if (tuto === TUTO_VIVANT) TutorielVivant.montrer(this.reprise?.classe ? "geste" : "accueil");
    else if (tuto)
      setTimeout(() => {
        const moteur = Demonstration.tutoriels; // le moteur des tutoriels s'inscrit
        if (moteur?.guides.some(guide => guide.id === tuto)) moteur.lancer(tuto);
      }, 700);
  },
  /** Quitte la démonstration : prévient la page parente, ou retourne à la page ordinaire. */
  quitter() {
    if (window.parent !== window) {
      try {
        window.parent.postMessage(this.MESSAGE, "*");
        return;
      } catch {
        // page sans parent joignable : on passe à la suite
      }
    }
    const adresse = new URL(location.href);
    adresse.search = "";
    location.replace(adresse.href); // ouverte seule dans un onglet : retour à la page ordinaire
  },
  /* ---------- dans la vraie page : le cadre ---------- */
  /** @param {string} [tuto] */
  ouvrir(tuto) {
    if (DEMO || $("#demoFond")) return;
    const adresse = new URL(location.href);
    adresse.search = "";
    adresse.hash = "";
    adresse.searchParams.set("classe-demo", "1");
    if (tuto) adresse.searchParams.set("tuto", tuto);
    this._focus = document.activeElement;
    const fond = el(
      "div",
      {
        id: "demoFond",
        class: "demoFond",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": "Classe de démonstration",
      },
      html`<p class="demoAttente">Ouverture de la classe de démonstration…</p><iframe id="demoCadre" title="Classe de démonstration" src="${adresse.href}"></iframe>`
    );
    document.body.append(fond);
    const cadre = /** @type {HTMLIFrameElement} */ (/** @type {unknown} */ ($("#demoCadre", fond)));
    cadre.addEventListener("load", () => {
      try {
        /** @type {Window} */ (cadre.contentWindow).focus();
      } catch {
        // le cadre refuse le focus : sans conséquence
      }
    });
    window.addEventListener(
      "message",
      (this._ecoute = (/** @type {MessageEvent} */ evenement) => {
        if (evenement.source === cadre.contentWindow && evenement.data === this.MESSAGE) this.fermer();
      })
    );
  },
  /** Ferme le cadre de la démonstration et efface ce qu'elle a gardé sur ce poste. */
  fermer() {
    window.removeEventListener("message", /** @type {EventListener} */ (this._ecoute));
    this._ecoute = null;
    $("#demoFond")?.remove();
    /* rien ne reste de la classe fictive sur ce poste (elle est aussi vidée à chaque ouverture, coeur/edition.js) */
    try {
      Object.keys(localStorage)
        .filter(cle => cle.startsWith("gldemo"))
        .forEach(cle => localStorage.removeItem(cle));
      indexedDB.deleteDatabase("gldemo");
      ClassesQuittees.oublier();
    } catch {
      // stockage inaccessible : rien à nettoyer
    }
    const cibleFocus =
      this._focus?.isConnected && this._focus !== document.body && this._focus.getClientRects().length
        ? this._focus
        : $("#assistantPoignee");
    this._focus = null;
    /** @type {HTMLElement | null} */ (cibleFocus)?.focus({ preventScroll: true });
  },
};

export { Demonstration };
