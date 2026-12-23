/* Atelier, aide : les bulles du « ? » (harmonisation du 28 novembre 2026 ; charte § 14, article 7) : une
   bulle numérotée sur chaque commande de la barre, du ruban, du volet « Insérer », de la page et des pages. Les phrases
   grises qui expliquaient l'écran (volet « Insérer », réglages de la page, texte choisi) sont devenues ces bulles ; les
   phrases propres à un élément choisi (lignes, cases, icône aimantée) restent dans ses réglages.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/temps.js ($) et coeur/aide-bulles.js.
   Données : aucune.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; écoute « aide:retiree » sur la vue (le « ? » se relâche). */
import { Atelier } from "./atelier.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { $ } from "../coeur/page.js";

const PARTIE_AIDE_DE_L_ATELIER = {
  /* peu de bulles, posées sur de petites cibles (un titre, un premier élément) : sur une grande zone, elles se gênaient */
  BULLES: [
    [
      "#atelierGrilleBouton",
      "A5 ou A4, et la grille : ce que vous posez se cale sur des carreaux de 8 mm ; elle ne s'imprime pas.",
    ],
    [
      "#atelierEnregistrer",
      "Le nom de la fiche, puis « Enregistrer » : elle va dans « Mes fiches » et reste modifiable.",
    ],
    ["#atelierFiches", "Mes fiches enregistrées et la banque de fiches."],
    [
      "#atelierAnnuler",
      "↶ ↷ annulent ou rétablissent le dernier changement : texte tapé, objets, mise en forme (Ctrl + Z, Ctrl + Y).",
    ],
    [
      "#atelierImprimer",
      "Imprimer ou enregistrer en PDF, à taille réelle ; « 2 par feuille A4 » et la sortie Word se choisissent ici.",
    ],
    [
      "#atelierRubanZone .atelierReglageGroupeTitre",
      "La mise en forme du texte ou des cases choisis ; sélectionnez quelques lettres pour ne mettre en forme qu'elles.",
    ],
    [
      ".atelierVolet > h3",
      "Un clic insère l'élément, ou glissez-le jusqu'à la page ; une petite icône glissée près d'une consigne s'y aimante. Image : la tuile, Ctrl + V, ou un fichier déposé sur la page.",
    ],
    [
      "#atelierPageEnCours .atelierElement",
      "Touchez un élément pour le régler, deux fois un texte pour l'écrire ; sur un lignage ou un tableau choisi, touchez une ligne ou une case pour y écrire.",
    ],
    [
      "#atelierPageAjouter",
      "Ajoute une page après celle-ci ; les flèches déplacent la page, l'icône à côté la duplique.",
    ],
    [
      "#atelierProprietes h3",
      "Les réglages de la page ou de l'élément choisi ; le niveau et le domaine rangent la fiche dans « Mes fiches ».",
    ],
  ],

  /* le « ? » de la barre : pose ou retire les bulles */
  /** @returns {void} */
  basculerAide() {
    const ecran = /** @type {ElementDePage} */ ($("#vueAtelier"));
    if (!ecran.dataset.aide) {
      ecran.dataset.aide = "1";
      ecran.addEventListener("aide:retiree", () =>
        Atelier.dansAtelier("#atelierAideBouton")?.setAttribute("aria-pressed", "false")
      );
    }
    const bulles = Atelier.BULLES.flatMap((/** @type {string[]} */ [selecteur, texte]) => {
      const sur = Atelier.dansAtelier(selecteur);
      return sur && sur.getClientRects().length ? [{ sur, texte }] : [];
    });
    Atelier.dansAtelier("#atelierAideBouton").setAttribute("aria-pressed", String(AideBulles.basculer(ecran, bulles)));
  },
};
Atelier.declarerPartie(PARTIE_AIDE_DE_L_ATELIER);
/** Les membres de l'aide (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_AIDE_DE_L_ATELIER} MembresDeLAide */
