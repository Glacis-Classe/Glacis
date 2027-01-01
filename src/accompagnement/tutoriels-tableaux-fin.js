/* Tutoriels de l'assistant, catalogue : les tableaux, fin de la liste.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel), tutoriels-accueil.js et les tableaux.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans sa partie, à la place que lui donne PARTIES_DU_CATALOGUE.
   Accroches : aucune.
   Pourquoi ainsi : suite du module voisin, à part pour garder chaque fichier sous les 400 lignes de code ; sa partie
   du catalogue suit celle du module d'origine dans la liste, sans dépendre de l'ordre de chargement. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { tutoTabDans } from "./tutoriels-tableaux.js";
import { Tour } from "./visites-guidees.js";
import { $ } from "../coeur/page.js";
import { jourEcrit, maintenant, MOIS } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { Geometrie } from "../tableaux/geometrie.js";
import { PAGES_COUL, PagesTab } from "../tableaux/pages-enregistrees.js";
import { COULEURS_TABLEAUX } from "../tableaux/tableaux-couleurs.js";
import { Tableau, TYPES_TAB } from "../tableaux/tableaux.js";

/** @typedef {import("../tableaux/geometrie.js").Figure} Figure */

const tutoTab = tutoTabDans(AjouterTutoriel.tableauxFin);

tutoTab(
  "geometrie-tracer",
  "Tracer avec un instrument",
  "Crayon gris ou de couleur, guidage des bords et arcs de compas.",
  "geometrie",
  [
    [
      "@geo.palette",
      "Choisir la mine du crayon",
      "« Crayon » est pris pour l’exemple : sa palette s’ouvre au-dessus du dock. Le gris crayonné, en premier, trace" +
        " comme un crayon de papier ; les autres pastilles et « Autre couleur » donnent un trait de couleur, et « Trait" +
        " » règle l’épaisseur. Recliquer sur « Crayon » le repose ; les instruments se prennent de toute façon.",
      null,
      () => {
        if (Geometrie.outil !== "dessin") Geometrie.choisirCrayon();
      },
    ],
    [
      "#surfaceDuTableau",
      "Suivre un bord droit",
      "Exemple jusqu’à la fin du tutoriel : un trait commencé librement rejoint le bord de la règle et le suit sans" +
        " traverser l’instrument. Il reste juste à l’extérieur du bord ;" +
        " éloignez-vous du bord pour poursuivre librement.",
      [140, 0],
      () => {
        if (Geometrie.outil !== "selection") {
          Geometrie.retablir({ outil: "selection" });
          Tableau.outils();
        }
        // les exemples sont de vraies figures du tableau, repérées par leur identifiant « tuto-… »
        Tableau.regler(etat => {
          // retirer les exemples des autres étapes, garder les figures de l'enseignant
          etat.geometrie.figures = etat.geometrie.figures.filter(
            (/** @type {Figure} */ figure) =>
              !String(figure.id).startsWith("tuto-") || figure.id === "tuto-bord" || figure.id === "tuto-trait"
          );
          // poser la règle et le trait une seule fois, même si l'on revient sur l'étape
          if (!etat.geometrie.figures.some((/** @type {Figure} */ figure) => figure.id === "tuto-bord"))
            etat.geometrie.figures.push(
              {
                id: "tuto-bord",
                type: "regle",
                x: 280,
                y: 300,
                w: 0,
                h: 0,
                longueur: 450,
                rayon: 450,
                angle: 0,
                couleur: COULEURS_TABLEAUX.figure,
              },
              {
                id: "tuto-trait",
                type: "trace",
                x: 0,
                y: 0,
                angle: 0,
                points: [
                  [200, 235],
                  [240, 262],
                  [290, 296.5],
                  [650, 296.5],
                ],
                couleur: COULEURS_TABLEAUX.crayonGris,
                epaisseur: 2,
                mine: "crayon",
              }
            );
        });
        Geometrie.dessiner();
      },
    ],
    [
      "#surfaceDuTableau",
      "Tracer un arc",
      "Un compas et un arc d’exemple sont affichés : la pointe est au centre du cercle pointillé, à l’écartement choisi. Avec le crayon, suivez ce cercle : le trait se cale dessus et forme un arc.",
      null,
      () => {
        if (Geometrie.outil !== "selection") {
          Geometrie.retablir({ outil: "selection" });
          Tableau.outils();
        }
        // les exemples sont de vraies figures du tableau, repérées par leur identifiant « tuto-… »
        Tableau.regler(etat => {
          // retirer les exemples des autres étapes, garder les figures de l'enseignant
          etat.geometrie.figures = etat.geometrie.figures.filter(
            (/** @type {Figure} */ figure) =>
              !String(figure.id).startsWith("tuto-") || figure.id === "tuto-compas" || figure.id === "tuto-arc"
          );
          // poser le compas et l'arc une seule fois, même si l'on revient sur l'étape
          if (!etat.geometrie.figures.some((/** @type {Figure} */ figure) => figure.id === "tuto-compas"))
            etat.geometrie.figures.push(
              {
                id: "tuto-compas",
                type: "compas",
                x: 500,
                y: 360,
                w: 0,
                h: 0,
                longueur: 100,
                rayon: 100,
                angle: 0,
                couleur: COULEURS_TABLEAUX.figure,
              },
              {
                id: "tuto-arc",
                type: "trace",
                x: 0,
                y: 0,
                angle: 0,
                points: Array.from({ length: 25 }, (_, k) => {
                  const angle = ((200 + k * 5) * Math.PI) / 180;
                  return [+(500 + 100 * Math.cos(angle)).toFixed(1), +(360 + 100 * Math.sin(angle)).toFixed(1)];
                }),
                couleur: COULEURS_TABLEAUX.crayonGris,
                epaisseur: 2,
                mine: "crayon",
              }
            );
        });
        Geometrie.dessiner();
      },
    ],
    [
      "#geoGomme",
      "Effacer le trait voulu",
      "« Gomme » efface seulement la zone parcourue sous la souris, sur les traits et les figures ; les instruments" +
        " ne sont pas gommés et se prennent toujours, gomme en main. « Annuler »," +
        " en haut, revient sur la dernière action.",
    ],
  ]
);
tutoTab(
  "geometrie-figures",
  "Créer et ajuster une figure mesurée",
  "Dimensions, rotation, sélection, retrait et zoom sans perdre les mesures.",
  "geometrie",
  [
    [
      "#geoFigure",
      "Ouvrir le générateur de figures",
      "« Figures », dans le dock, ouvre le générateur : point, segment, droite, cercle, carré, rectangle et trois" +
        " sortes de triangles. L’étape suivante montre sa fenêtre ; le tutoriel ne crée aucune figure.",
    ],
    [
      "@dialogue",
      "Régler des mesures cohérentes",
      "La fenêtre « Figures aux mesures précises » est ouverte : choisissez la « Figure », puis ses mesures en cm («" +
        " Longueur » et « Largeur » pour un rectangle). Elles suivent l’échelle des" +
        " instruments, pas les centimètres de l’écran.",
      null,
      () => {
        if (!document.querySelector("#geometrieFigureType")) Geometrie.genererFigure();
      },
    ],
    [
      "@dialogue",
      "Relire l’aperçu avant de créer",
      "« Couleur », « Remplir » et « Afficher les mesures » se règlent avant « Créer la figure » ; l’aperçu montre le" +
        " résultat. Des longueurs impossibles pour un triangle sont refusées. Le" +
        " tutoriel referme la fenêtre sans rien ajouter.",
      null,
      () => {
        if (!document.querySelector("#geometrieFigureType")) Geometrie.genererFigure();
      },
    ],
    [
      '#surfaceDuTableau [data-figure="tuto-figure"]',
      "Déplacer et orienter la figure",
      "Un rectangle d’exemple est sélectionné jusqu’à la fin du tutoriel. Prenez-le par son dessin pour le déplacer ;" +
        " les ronds près de ses sommets le font tourner autour de son centre. Mesures et découpes" +
        " de gomme restent attachées à la figure.",
      null,
      () => {
        if (!Geometrie.reglages().figures.some(figure => figure.id === "tuto-figure")) {
          const rectangle = /** @type {Figure} */ (
              Geometrie.figureMesuree({
                type: "rectangle",
                mesure1: 4,
                mesure2: 3,
                mesure3: 5,
                couleur: COULEURS_TABLEAUX.bleu,
                plein: true,
                mesures: true,
              })
            ),
            limites = Geometrie.bornes(rectangle);
          rectangle.id = "tuto-figure";
          rectangle.x = (1000 - limites.w) / 2 - limites.x;
          rectangle.y = (600 - limites.h) / 2 - limites.y;
          rectangle.angle = 12;
          Tableau.regler(etat => etat.geometrie.figures.push(rectangle));
        }
        Geometrie.retablir({ outil: "selection" });
        Geometrie.retablir({ selection: "tuto-figure" });
        Geometrie.dessiner();
        Tableau.outils();
      },
    ],
    [
      "#tbAnnuler",
      "Retirer puis retrouver",
      "La petite croix rouge retire une figure sans sélection préalable ; Suppr retire toute la sélection (un clic" +
        " maintenu dans le vide en trace une). ↶ et ↷, en haut à droite, reprennent ce retrait ; la séance enregistrée" +
        " conserve les figures, leurs rotations et leurs mesures.",
    ],
    [
      "#geoZv|#dockDesOutils",
      "Zoomer sur la construction",
      "Les loupes − et + du dock agrandissent la vue de 50 % à 300 % ; un clic sur le pourcentage revient à 100 %." +
        " Vue agrandie, la molette ou le bouton du milieu la déplace ; Ctrl et la molette zooment sous la souris.",
    ],
  ]
);
AjouterTutoriel.tableauxFin(
  "seances",
  "Enregistrer et rouvrir une séance de tableau",
  "Garder un support nommé et retrouver le bon tableau.",
  "tableaux",
  "tableau",
  ["tab"],
  () => {
    if (vue !== "tab") Tableau.ouvrir();
  },
  [
    [
      "@dialogue",
      "Nommer le support",
      "L’icône d’enregistrement, en haut à droite, ouvre cette fenêtre : « Nom de la séance » et « Couleur du bouton" +
        " ». Choisissez un nom qui distingue la séance, le niveau et la progression. Le dossier de la classe doit" +
        " être relié ; ici, rien n’est enregistré.",
      null,
      () => {
        if (!document.querySelector("#nomSeanceEnregistree"))
          PagesTab.fenetre({
            titre: "Enregistrer cette séance",
            nom: `${/** @type {Record<string, string>} */ (TYPES_TAB)[Tableau.prefs().type] || "Tableau"} ${jourEcrit(maintenant())} ${MOIS[maintenant().getMonth()]}`,
            couleur: PAGES_COUL[0],
            existe: false,
          });
      },
    ],
    [
      "#tbPgPop",
      "Retrouver une séance",
      "Le menu « Séances » réunit les séances de tous les tableaux, rangées par tableau, celui affiché en tête ; un" +
        " clic sur un nom la rouvre telle quelle, dans son tableau. Si une séance" +
        " semble absente, vérifiez le dossier relié.",
      null,
      () => {
        const menu = $("#tbPgPop");
        if (!menu || menu.matches(":popover-open")) return;
        PagesTab.placerMenu();
        menu.showPopover();
        menu.inert = true;
        /** Quand le menu se ferme, le rend de nouveau cliquable et cesse d'écouter. */
        const surBascule = (/** @type {Event} */ e) => {
          if (/** @type {ToggleEvent} */ (e).newState === "closed") {
            menu.inert = false;
            menu.removeEventListener("toggle", surBascule);
          }
        };
        menu.addEventListener("toggle", surBascule);
        const i = Tour.i,
          minuteur = setInterval(() => {
            if (!Tour.actif || Tour.i !== i) {
              clearInterval(minuteur);
              PagesTab.fermerMenu();
            }
          }, 200);
      },
    ],
    [
      "@dialogue",
      "Distinguer ouvrir et enregistrer",
      "Le crayon d’une séance du menu ouvre cette fenêtre (exemple fictif) : « Remplacer par le tableau affiché »" +
        " écrase la séance, « Supprimer » la retire. Pour garder une variante, enregistrez-la plutôt sous" +
        " un nouveau nom. Rien n’est modifié ici.",
      null,
      () => {
        PagesTab.fermerMenu();
        if (!document.querySelector("#nomSeanceEnregistree"))
          PagesTab.fenetre({ titre: "Séance enregistrée", nom: "Exemple", couleur: PAGES_COUL[0], existe: true });
      },
    ],
  ]
);
