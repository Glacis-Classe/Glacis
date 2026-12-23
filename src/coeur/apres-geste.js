/* =====================================================================
   REGARDER APRÈS UN GESTE (harmonisation du 29 novembre 2026)
   Deux habillages retouchent l'écran déjà dessiné : les bandeaux d'options des Tableaux et des Rituels (coeur/barres.js :
   libellés en étiquettes, niveaux en segments) et la pastille qui glisse d'un choix à l'autre (coeur/animations.js).
   Avant, chacun guettait tout changement de la page par un observateur de mutations. Ici, ils regardent seulement après
   ce qui peut changer un écran : un geste de l'utilisateur (clic, touche, saisie, choix) ou une accroche qui annonce un
   nouveau dessin. Les modules s'inscrivent (ApresGeste.sur) ; leur travail est repris au prochain dessin, puis trois fois
   de suite (80, 200 et 450 ms) pour un écran qui se redessine après un enregistrement.
   Un changement sans geste ni accroche (une minuterie qui réécrit une barre) n'est pas vu : aucun écran n'en a besoin.
   Couche : socle (coeur/). Emploie crochets.js ; employé par barres.js et animations.js.
   Données : aucune.
   Accroches : écoute « vue:affichee », « panneau:ouvert », « panneau:fermeture », « tableau:rendu », « rituels:rendu »,
     « journee:rendu » et « rafraichir ». */
import { Crochets } from "./crochets.js";

/** Les gestes de l'utilisateur après lesquels un écran peut avoir changé. */
const GESTES = ["click", "pointerup", "keyup", "input", "change"];
/** Les accroches qui annoncent un nouveau dessin. */
const DESSINS = /** @type {const} */ ([
  "vue:affichee",
  "panneau:ouvert",
  "panneau:fermeture",
  "tableau:rendu",
  "rituels:rendu",
  "journee:rendu",
  "rafraichir",
]);
/** Le prochain dessin, puis ces délais (ms) : un écran peut se redessiner après un enregistrement. */
const DELAIS = [80, 200, 450];

/** Le registre des travaux à refaire après un geste : sur(f) inscrit f ; regarder() la fait refaire (au prochain dessin, puis plus tard). */
const ApresGeste = {
  /** @type {(() => unknown)[]} */
  travaux: [],
  _image: 0,
  /** @type {number[]} */
  _minuteries: [],
  /** Inscrit un travail, refait après chaque geste et chaque nouveau dessin. @param {() => unknown} travail le travail (idempotent) */
  sur(travail) {
    this.travaux.push(travail);
  },
  /** Refait tous les travaux à venir : au prochain dessin, puis après les délais. */
  regarder() {
    if (!this._image)
      this._image = requestAnimationFrame(() => {
        this._image = 0;
        this.faire();
      });
    this._minuteries.forEach(clearTimeout);
    this._minuteries = DELAIS.map(delai => setTimeout(() => this.faire(), delai));
  },
  /** Fait les travaux inscrits tout de suite (une erreur n'arrête pas les autres : elle est notée). */
  faire() {
    for (const travail of this.travaux) {
      try {
        travail();
      } catch (e) {
        Crochets.signaler("apres-geste", e);
      }
    }
  },
};
for (const geste of GESTES)
  document.addEventListener(geste, () => ApresGeste.regarder(), { capture: true, passive: true });
for (const nom of DESSINS) Crochets.sur(nom, () => ApresGeste.regarder());

export { ApresGeste };
