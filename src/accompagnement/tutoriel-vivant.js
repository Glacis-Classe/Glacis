/* Le tutoriel vivant : la semaine de la classe de démonstration, à faire pour de vrai. Chaque jour a son heure et ses
   gestes, du plus simple (lundi) au plus précis (vendredi) ; un halo montre où toucher, un tampon marque ce qui est réussi.
   · TutorielVivant.installer(options) : lit la liste, pose la bulle au-dessus du ruban, écoute les gestes ;
   · TutorielVivant.montrer(ecran) : ouvre la bulle (« accueil », « geste », « inventee ») ;
   · TutorielVivant.montrerLesClasses() : le choix de la classe, celle d'où l'on vient enfoncée ;
   · TutorielVivant.montrerLeJour(date) : le premier geste à faire de ce jour ;
   · TutorielVivant.jours et .cransDuJourHtml(date), .compte() : ce que le ruban affiche.
   Couche : haut (accompagnement/). Emploie ses trois parties (tutoriel-vivant-reussite.js, -guide.js, -bulle.js), la classe de
     démonstration (qui porte la liste) et le socle ; employé par demonstration-ruban.js.
   Données : lit classe-de-demonstration/tutoriel-vivant.json, embarqué dans la page ; en ligne, le fichier posé à côté de la
     page passe devant. N'écrit rien : l'avancement vit le temps de la page.
   Accroches : aucune en propre ; ApresGeste.sur (coeur/apres-geste.js).
   Pourquoi ainsi : la liste est à part du code. Pour suivre une nouvelle version, ajouter un geste ou corriger une phrase, on
     change ce fichier, pas ce module (classe-de-demonstration/LISEZ-MOI.md). */
import { ClasseDeDemonstration } from "./classe-de-demonstration.js";
import { TUTO_VIVANT } from "./classes-quittees.js";
import { bulleHtml, cransHtml } from "./tutoriel-vivant-bulle.js";
import { aideDuMoment, elementsDessines, fermerLesFenetres, Halo, nePasCouvrir } from "./tutoriel-vivant-guide.js";
import { parcoursDeLaListe } from "./tutoriel-vivant-parcours.js";
import { gestesReussis, gesteSuivant, nouvelAvancement } from "./tutoriel-vivant-reussite.js";
import { ApresGeste } from "../coeur/apres-geste.js";
import { EN_LIGNE } from "../coeur/edition.js";
import { el, html } from "../coeur/page.js";
import { typographieFrancaise } from "../coeur/temps.js";

/** @typedef {import("./tutoriel-vivant-reussite.js").Geste} Geste */
/** @typedef {import("./tutoriel-vivant-bulle.js").Tutoriel} Tutoriel */
/** @typedef {import("./tutoriel-vivant-bulle.js").EcranDuTutoriel} EcranDuTutoriel */
/** @typedef {import("./tutoriel-vivant-parcours.js").ListeDesGestes} ListeDesGestes */
/** Ce que le tutoriel demande au ruban : aller à un jour, changer de classe, se redessiner, quitter, tout remettre à neuf.
 *  @typedef {{allerAuJour: (date: string) => Promise<void>, changerDeClasse: (classe: string) => Promise<void>,
 *    redessiner: () => void, quitter: () => void,
 *    remettreANeuf: (tuto?: string) => void}} GestesDuRuban */

/** Le dernier passage du halo : après l'ouverture animée d'une fenêtre (ms). */
const APRES_LES_ANIMATIONS = 800;

/** La liste posée à côté de la page en ligne, ou rien : hors ligne, absente ou illisible. @returns {Promise<ListeDesGestes | null>} */
async function listeACoteDeLaPage() {
  if (!EN_LIGNE || location.protocol === "file:") return null;
  try {
    const reponse = await fetch("tutoriel-vivant.json", { cache: "no-cache" });
    return reponse.ok ? await reponse.json() : null;
  } catch {
    return null; // la liste embarquée dans la page suffit
  }
}

/** Vrai si l'élément touché, ou l'un de ceux qui le portent, répond à ce sélecteur et n'est pas éteint.
 *  @param {EventTarget | null} touche @param {string} selecteur */
function repond(touche, selecteur) {
  try {
    const element = touche instanceof Element ? touche.closest(selecteur) : null;
    return !!element && !element.matches(":disabled");
  } catch {
    return false; // sélecteur illisible : voir elementsDessines()
  }
}

/** Le tutoriel vivant de la page de démonstration. */
const TutorielVivant = {
  /** Le tutoriel de la classe ouverte. @type {Tutoriel | null} */
  tutoriel: null,
  /** Ceux de toutes les classes, le CP d'abord. @type {Tutoriel[]} */
  parcours: [],
  /** @type {GestesDuRuban | null} */
  ruban: null,
  /** @type {HTMLElement | null} */
  bulle: null,
  avancement: nouvelAvancement(),
  /** @type {EcranDuTutoriel} */
  ecran: "replie",
  /** La classe à montrer choisie ; aucune à la première ouverture : le visiteur n'a encore rien choisi. */
  choisie: "",
  /** @type {Geste | null} */
  enCours: null,
  aide: "",
  guide: true,
  liste: false,
  /** Les boutons que le dernier clic a touchés, parmi ceux que la liste attend. @type {Set<string>} */
  _touches: new Set(),
  _minuterie: 0,

  /** Lit la liste, pose la bulle (repliée) et écoute les gestes du visiteur.
   *  @param {GestesDuRuban} ruban @param {{classe?: string, faits?: string[], enCours?: string}} [reprise] la classe ouverte, et où
   *    le visiteur en était @returns {Promise<HTMLElement>} la bulle, à poser au-dessus du ruban */
  async installer(ruban, { classe, faits, enCours } = {}) {
    const liste = (await listeACoteDeLaPage()) ?? (await ClasseDeDemonstration.tutorielVivant()),
      bulle = el("section", { id: "tutoVivant", class: "tutoVivant", "aria-label": "Tutoriel vivant", hidden: "" });
    this.parcours = parcoursDeLaListe(liste, await ClasseDeDemonstration.autresClasses());
    const tutoriel = this.parcours.find(parcours => parcours.classe === classe) ?? this.parcours[0];
    this.tutoriel = tutoriel;
    this.avancement.faits = new Set(faits);
    this.enCours = tutoriel.gestes.find(({ id }) => id === enCours) ?? tutoriel.gestes[0];
    this.ruban = ruban;
    this.bulle = bulle;
    bulle.addEventListener("click", evenement => this.repondre(/** @type {Element} */ (evenement.target)));
    document.addEventListener("click", evenement => this.retenirLeClic(evenement.target), {
      capture: true,
      passive: true,
    });
    ApresGeste.sur(() => this.regarder());
    addEventListener("resize", () => this.guider(), { passive: true });
    document.addEventListener("scroll", () => this.guider(), { capture: true, passive: true });
    return bulle;
  },
  get jours() {
    return this.tutoriel?.jours ?? [];
  },
  /** Les crans d'un jour, pour le ruban. @param {string} date */
  cransDuJourHtml(date) {
    return cransHtml(this.gestesDuJour(date), this.avancement.faits);
  },
  /** Les gestes d'un jour. @param {string} date @returns {Geste[]} */
  gestesDuJour(date) {
    return (this.tutoriel?.gestes ?? []).filter(geste => geste.jour === date);
  },
  /** Combien de gestes sont faits, et sur combien. */
  compte() {
    return { faits: this.avancement.faits.size, total: this.tutoriel?.gestes.length ?? 0 };
  },

  /* ---------- la bulle ---------- */
  /** Ouvre la bulle sur un de ses écrans, ou la replie. @param {EcranDuTutoriel} ecran */
  montrer(ecran) {
    this.ecran = ecran;
    this.liste = false;
    this.dessiner();
  },
  /** Le choix de la classe, rouvert depuis le ruban. */
  montrerLesClasses() {
    this.choisie = this.tutoriel?.classe ?? "";
    this.montrer("accueil");
  },
  /** Ouvre la bulle si elle est repliée, la replie sinon. */
  basculer() {
    const { faits, total } = this.compte();
    if (this.ecran !== "replie") this.montrer("replie");
    else this.montrer(faits === total ? "fin" : "geste");
  },
  /** Le premier geste à faire d'un jour (à défaut, son premier). @param {string} date */
  montrerLeJour(date) {
    const gestes = this.gestesDuJour(date);
    this.avancement.rangs.clear(); // un geste commencé un autre jour se reprend depuis son début
    this.enCours = gestes.find(geste => !this.avancement.faits.has(geste.id)) ?? gestes[0] ?? this.enCours;
    if (this.ecran !== "replie") this.montrer("geste");
  },
  /** Dessine la bulle, puis le halo. */
  dessiner() {
    const { bulle, tutoriel, parcours, choisie, enCours, ecran, aide, guide, liste } = this;
    if (!bulle || !tutoriel || !enCours) return;
    bulle.hidden = ecran === "replie";
    bulle.dataset.ecran = ecran;
    bulle.innerHTML = html`${bulleHtml({ tutoriel, parcours, choisie, faits: this.avancement.faits, ecran, enCours, aide, guide, liste })}`;
    this.guider();
  },
  /** Ce que fait un bouton de la bulle. @param {Element} touche */
  repondre(touche) {
    const bouton = /** @type {HTMLElement | null} */ (touche.closest("[data-tuto], [data-geste], [data-classe]"));
    if (!bouton) return;
    const { tuto, geste, classe } = bouton.dataset;
    if (classe) this.choisirLaClasse(classe);
    else if (geste) this.choisir(this.tutoriel?.gestes.find(({ id }) => id === geste));
    else if (tuto) this.boutonsDeLaBulle[tuto]?.();
  },
  /** Ce que fait chaque bouton [data-tuto]. @returns {Record<string, () => void>} */
  get boutonsDeLaBulle() {
    return {
      commencer: () => this.montrer("geste"),
      reprendre: () => this.montrer("geste"),
      replier: () => this.montrer("replie"),
      suivant: () => this.passerAuSuivant(),
      quitter: () => this.ruban?.quitter(),
      recommencer: () => this.ruban?.remettreANeuf(TUTO_VIVANT),
      guider: () => {
        this.guide = !this.guide;
        this.dessiner();
      },
      liste: () => {
        this.liste = !this.liste;
        this.dessiner();
      },
    };
  },
  /** La classe choisie à l'accueil : ses gestes, tout de suite si c'est la classe ouverte. @param {string} classe */
  choisirLaClasse(classe) {
    if (classe === this.tutoriel?.classe) this.montrer("geste");
    else this.ruban?.changerDeClasse(classe);
  },
  /** Affiche un geste, la place nette ; s'il est d'un autre jour, la classe y va d'abord. @param {Geste | undefined} geste */
  async choisir(geste) {
    if (!geste || !this.enCours) return;
    const change = geste.jour !== this.enCours.jour;
    this.enCours = geste;
    if (change) await this.ruban?.allerAuJour(geste.jour);
    else fermerLesFenetres(geste.pas);
    this.enCours = geste;
    this.montrer("geste");
  },
  /** Le prochain geste à faire, ou la fin de la semaine. */
  passerAuSuivant() {
    const { tutoriel, avancement, enCours } = this;
    if (!tutoriel || !enCours) return;
    const suivant = gesteSuivant(tutoriel.gestes, avancement.faits, enCours.id);
    if (suivant) this.choisir(suivant);
    else this.montrer("fin");
  },

  /* ---------- après chaque geste du visiteur ---------- */
  /** Retient ce qu'un clic touche, avant que Glacis y réponde : le bouton peut disparaître ou s'éteindre aussitôt.
   *  @param {EventTarget | null} touche */
  retenirLeClic(touche) {
    const attendus = (this.tutoriel?.gestes ?? []).flatMap(geste => geste.reussite.map(preuve => preuve.toucher ?? ""));
    for (const selecteur of new Set(attendus)) if (selecteur && repond(touche, selecteur)) this._touches.add(selecteur);
  },
  /** Regarde ce qui vient d'être réussi, tamponne, puis replace le halo. */
  regarder() {
    const { tutoriel, avancement, enCours } = this;
    if (!tutoriel || !enCours) return;
    const touches = this._touches;
    this._touches = new Set();
    const reussis = gestesReussis(tutoriel.gestes, avancement, {
      compte: selecteur => elementsDessines(selecteur).length,
      touche: selecteur => touches.has(selecteur),
    });
    if (reussis.length) {
      if (this.ecran === "replie") this.enCours = reussis[0];
      this.ruban?.redessiner();
      this.dessiner();
    } else this.guider();
    clearTimeout(this._minuterie);
    this._minuterie = setTimeout(() => this.guider(), APRES_LES_ANIMATIONS);
  },
  /** Pose le halo sur le prochain bouton à toucher et écrit la phrase qui va avec. */
  guider() {
    const { tutoriel, avancement, enCours, bulle } = this;
    if (!tutoriel || !enCours || !bulle) return;
    const aGuider =
        this.guide && this.ecran === "geste" && !avancement.faits.has(enCours.id) && !bulle.closest("[inert]"),
      trouvee = aGuider ? aideDuMoment(enCours.pas, tutoriel.retours, avancement.rangs.get(enCours.id)) : undefined;
    this.aide = typographieFrancaise(trouvee?.aide.geste ?? "");
    const phrase = bulle.querySelector(".tutoAide");
    if (phrase && phrase.textContent !== this.aide) phrase.textContent = this.aide;
    this.placer(bulle, trouvee?.element);
  },
  /** Met la bulle là où elle ne cache rien d'utile, et le halo sur le bouton à toucher.
   *  @param {HTMLElement} bulle @param {HTMLElement} [cible] */
  placer(bulle, cible) {
    const geste = this.ecran === "geste" ? this.enCours : null,
      aVoir = geste?.aVoir ? document.querySelector(geste.aVoir) : null;
    nePasCouvrir(bulle, cible, aVoir, geste ? `${geste.id} ${this.aide}` : "");
    if (cible) Halo.poser(cible, bulle);
    else Halo.retirer();
  },
};

export { TutorielVivant };
