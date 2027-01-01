/* Le volet : une zone d'un tiers de la page, à gauche ou à droite de l'écran de travail, qui montre un contenu calme (les
   consignes d'un niveau) pendant qu'on travaille à côté. Trois tailles : ouvert (l'écran de travail se resserre sur les
   deux autres tiers, sans changer d'échelle), en languette (une pastille au bord, qui ne prend aucune place), fermé.
   Couche : socle (coeur/). Emploie les vues et les accroches ; un module inscrit son contenu (Volet.declarer), un écran dit
   qu'il accueille le volet (declarerVue, accueilleLeVolet) : le socle ne connaît ni l'un ni l'autre par son nom.
   Données : aucune. Ouvert, en languette ou fermé, le volet ne vaut que pour la séance.
   Accroches : écoute « vue:changee » et « rafraichir » ; annonce « volet:ouvert » (le contenu) et « volet:ferme », quand il prend ou rend sa place.
   Pourquoi ainsi : le volet n'est PAS une vue. La vue affichée reste celle de l'écran de travail, et avec elle le clavier,
   le dock, l'encre, ↶ ↷ : rien à changer dans les modules qui comparent « vue ». Ce qu'on a demandé (taille) et ce qui se
   voit (ce que rend tailleMontree) sont tenus à part : passer par l'Accueil le retire, revenir au tableau le remet. */
import { Crochets } from "./crochets.js";
import { elementExige } from "./page.js";
import { afficherVue, prevenirDeLaLargeur, vue, vuesAvecVolet } from "./vues.js";

/** La taille demandée ou montrée. @typedef {"ferme" | "languette" | "ouvert"} TailleDuVolet */
/** Le côté de la page où il se pose. @typedef {"gauche" | "droite"} CoteDuVolet */
/** Ce qu'un module inscrit : le nom du contenu (dit par les lecteurs d'écran), le côté où il se pose maintenant, le dessin du
 *  volet, celui de la languette.
 *  @typedef {{nom: string, cote: () => CoteDuVolet, dessiner: (zone: HTMLElement) => void, dessinerLaLanguette: (languette: HTMLElement) => void}} ContenuDeVolet */
/** Ce que le volet offre (décrit un par un plus bas).
 *  @typedef {{contenus: Record<string, ContenuDeVolet>, contenu: string, taille: TailleDuVolet, proposee: boolean, cote: CoteDuVolet,
 *    montree: TailleDuVolet, dernierEcran: string, declarer: (id: string, contenu: ContenuDeVolet) => void,
 *    estPossible: () => boolean, estAccueilli: () => boolean, ouvrir: (id: string) => boolean, proposer: (id: string) => void, masquer: () => void,
 *    fermer: () => void, retablir: (etat: {contenu: string, taille: TailleDuVolet, proposee: boolean}) => void,
 *    redessiner: () => void, appliquer: () => boolean, suivre: () => void, poserSurLaPage: () => void, init: () => void}} MembresDuVolet */

/** En dessous de cette largeur de page (en rem), deux zones ne sont plus lisibles côte à côte : vidéoprojecteur 4:3. */
const LARGEUR_POUR_DEUX_ZONES = 80;

/** Ce qui se voit du volet : la taille demandée, sauf sur un écran qui ne l'accueille pas ou une page trop étroite.
 *  @param {{taille: TailleDuVolet, accueilli: boolean, largeur: number}} situation largeur : celle de la page, en rem
 *  @returns {TailleDuVolet} */
function tailleMontree({ taille, accueilli, largeur }) {
  return accueilli && largeur >= LARGEUR_POUR_DEUX_ZONES ? taille : "ferme";
}
/** La largeur de la page, en rem : la taille des lettres dépend de la fenêtre, une largeur en pixels ne dirait rien. */
function largeurDeLaPage() {
  return innerWidth / parseFloat(getComputedStyle(document.documentElement).fontSize);
}

/** Le volet de la page : inscrire un contenu, l'ouvrir à côté de l'écran de travail, le replier en languette, le fermer.
 *  @type {MembresDuVolet & ThisType<MembresDuVolet>} */
const Volet = {
  contenus: {},
  /* ce qui est demandé : quel contenu, à quelle taille */
  contenu: "",
  taille: "ferme",
  /* la languette s'est présentée d'elle-même (proposer) : le contenu la retire quand elle n'a plus d'objet ; ouverte ou masquée
     ensuite, elle reste, jusqu'à « Fermer » ou jusqu'à ce que le contenu propose autre chose */
  proposee: false,
  /* ce qui se voit en ce moment, de quel côté, et le dernier écran de travail où l'on était (on y revient pour ouvrir le volet) */
  montree: "ferme",
  cote: "gauche",
  dernierEcran: "",

  /** Un module inscrit son contenu, à son chargement. */
  declarer(id, contenu) {
    this.contenus[id] = contenu;
  },
  /** Vrai si la page est assez large pour montrer deux zones. */
  estPossible() {
    return largeurDeLaPage() >= LARGEUR_POUR_DEUX_ZONES;
  },
  /** Vrai sur un écran de travail assez large : le volet ou sa languette peuvent s'y montrer. */
  estAccueilli() {
    return vuesAvecVolet().includes(vue) && this.estPossible();
  },
  /** Ouvre un contenu à côté de l'écran de travail. Depuis un écran qui n'accueille pas le volet, revient d'abord au
   *  dernier écran de travail (les Tableaux, si l'on n'est encore allé nulle part). Rend faux si la page est trop étroite
   *  ou si l'écran affiché n'a pas voulu être quitté (des changements à enregistrer). */
  ouvrir(id) {
    if (!this.estPossible()) return false;
    const avant = { contenu: this.contenu, taille: this.taille, proposee: this.proposee };
    Object.assign(this, { contenu: id, taille: "ouvert", proposee: false });
    if (vuesAvecVolet().includes(vue)) this.suivre();
    else afficherVue(this.dernierEcran || vuesAvecVolet()[0]);
    if (this.montree === "ouvert") return true;
    Object.assign(this, avant);
    return false;
  },
  /** Présente un contenu en languette, sans l'ouvrir ; ne change rien si le volet est déjà ouvert. */
  proposer(id) {
    if (this.taille === "ouvert") return;
    Object.assign(this, { contenu: id, taille: "languette", proposee: true });
    this.suivre();
  },
  /** Replie le volet en languette : l'écran de travail reprend toute la page. */
  masquer() {
    this.taille = "languette";
    this.suivre();
  },
  /** Retire le volet et sa languette. */
  fermer() {
    Object.assign(this, { taille: "ferme", proposee: false });
    this.suivre();
  },
  /** Remet le volet comme il était (fin d'un tutoriel qui l'a ouvert). */
  retablir({ contenu, taille, proposee }) {
    Object.assign(this, { contenu, taille, proposee });
    this.suivre();
  },
  /** Redessine ce qui se voit du contenu (rien, si le volet est fermé). */
  redessiner() {
    const contenu = this.contenus[this.contenu];
    if (this.montree === "ouvert") contenu.dessiner(elementExige("#volet"));
    else if (this.montree === "languette") contenu.dessinerLaLanguette(elementExige("#languetteDuVolet"));
  },
  /** Met la page d'accord avec ce qui est demandé ; rend vrai si l'écran de travail a changé de largeur ou de place. */
  appliquer() {
    const accueilli = vuesAvecVolet().includes(vue),
      avant = { montree: this.montree, cote: this.cote };
    if (accueilli) this.dernierEcran = vue;
    this.montree = tailleMontree({ taille: this.taille, accueilli, largeur: largeurDeLaPage() });
    this.cote = this.contenus[this.contenu]?.cote() ?? this.cote;
    this.poserSurLaPage();
    this.redessiner();
    const ouvert = this.montree === "ouvert",
      etaitOuvert = avant.montree === "ouvert";
    if (ouvert && !etaitOuvert) Crochets.annoncer("volet:ouvert", this.contenu);
    if (etaitOuvert && !ouvert) Crochets.annoncer("volet:ferme");
    return ouvert !== etaitOuvert || (ouvert && this.cote !== avant.cote);
  },
  /** Applique ce qui vient de changer (la demande, ou le côté du contenu) ; l'écran affiché se redessine à sa nouvelle largeur. */
  suivre() {
    if (this.appliquer()) prevenirDeLaLargeur();
  },
  /* les marges des écrans et la place du volet viennent des classes posées ici (coeur/volet.css) */
  poserSurLaPage() {
    const ouvert = this.montree === "ouvert",
      volet = elementExige("#volet"),
      languette = elementExige("#languetteDuVolet"),
      nom = this.contenus[this.contenu]?.nom || "";
    document.body.classList.toggle("voletAGauche", ouvert && this.cote === "gauche");
    document.body.classList.toggle("voletADroite", ouvert && this.cote === "droite");
    volet.classList.toggle("hidden", !ouvert);
    languette.classList.toggle("hidden", this.montree !== "languette");
    languette.dataset.cote = this.cote;
    volet.setAttribute("aria-label", nom);
    if (!ouvert) volet.replaceChildren();
  },
  /** Branche le volet sur la page (demarrage/demarrage.js) : la languette, Échap, la largeur de la fenêtre. */
  init() {
    const volet = elementExige("#volet"),
      languette = elementExige("#languetteDuVolet");
    languette.addEventListener("click", () => {
      if (this.ouvrir(this.contenu)) volet.focus({ preventScroll: true });
    });
    /* Échap replie le volet seulement quand on est dedans : ailleurs, il appartient à l'écran de travail (lâcher un objet) */
    volet.addEventListener("keydown", evenement => {
      if (evenement.key !== "Escape") return;
      evenement.stopPropagation();
      this.masquer();
      languette.focus({ preventScroll: true });
    });
    /* la fenêtre change de largeur ; ou les données changent (les niveaux, un réglage venu d'un autre poste) : le côté aussi, peut-être */
    const suivre = () => {
      if (this.taille !== "ferme") this.suivre();
    };
    addEventListener("resize", suivre);
    Crochets.sur("rafraichir", suivre);
  },
};
/* avant le dessin du nouvel écran, et après la navigation, qui règle la largeur de la page */
Crochets.sur("vue:changee", () => void Volet.appliquer(), { ordre: 1 });

export { tailleMontree, Volet };
