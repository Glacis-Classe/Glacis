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

Atelier.declarerPartie({
  /* peu de bulles, posées sur de petites cibles (un titre, un premier élément) : sur une grande zone, elles se gênaient */
  BULLES: [
    [
      "#atGrille",
      "A5 ou A4, et la grille : ce que vous posez se cale sur des carreaux de 8 mm ; elle ne s'imprime pas.",
    ],
    ["#atEnreg", "Le nom de la fiche, puis « Enregistrer » : elle va dans « Mes fiches » et reste modifiable."],
    ["#atFiches", "Mes fiches enregistrées et la banque de fiches."],
    [
      "#atAnnuler",
      "↶ ↷ annulent ou rétablissent le dernier changement : texte tapé, objets, mise en forme (Ctrl + Z, Ctrl + Y).",
    ],
    [
      "#atImprimer",
      "Imprimer ou enregistrer en PDF, à taille réelle ; « 2 par feuille A4 » et la sortie Word se choisissent ici.",
    ],
    [
      "#atRuban .atGrT",
      "La mise en forme du texte ou des cases choisis ; sélectionnez quelques lettres pour ne mettre en forme qu'elles.",
    ],
    [
      ".atVolet > h3",
      "Un clic insère l'élément, ou glissez-le jusqu'à la page ; une petite icône glissée près d'une consigne s'y aimante. Image : la tuile, Ctrl + V, ou un fichier déposé sur la page.",
    ],
    [
      "#atPage .atelierElement",
      "Touchez un élément pour le régler, deux fois un texte pour l'écrire ; sur un lignage ou un tableau choisi, touchez une ligne ou une case pour y écrire.",
    ],
    ["#atPgPlus", "Ajoute une page après celle-ci ; les flèches déplacent la page, l'icône à côté la duplique."],
    [
      "#atProps h3",
      "Les réglages de la page ou de l'élément choisi ; le niveau et le domaine rangent la fiche dans « Mes fiches ».",
    ],
  ],

  /* le « ? » de la barre : pose ou retire les bulles */
  basculerAide() {
    const ecran = $("#vAtelier");
    if (!ecran.dataset.aide) {
      ecran.dataset.aide = "1";
      ecran.addEventListener("aide:retiree", () =>
        Atelier.dansAtelier("#atAide")?.setAttribute("aria-pressed", "false")
      );
    }
    const bulles = Atelier.BULLES.flatMap(([selecteur, texte]) => {
      const sur = Atelier.dansAtelier(selecteur);
      return sur && sur.getClientRects().length ? [{ sur, texte }] : [];
    });
    Atelier.dansAtelier("#atAide").setAttribute("aria-pressed", String(AideBulles.basculer(ecran, bulles)));
  },
});
