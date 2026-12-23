/* Tutoriels de l'assistant, catalogue : les tableaux (tableau blanc, lignages, numération, opérations, lecture,
   géométrie) et les séances enregistrées.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel),
     tutoriels-accueil.js (tutoTableau) et les tableaux.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans l'ordre de la liste de l'assistant.
   Accroches : aucune.
   Pourquoi ainsi : coupé du moteur des tutoriels, qui serait sinon une seule fonction de 3 065 lignes ; les repères
     sont ceux des visites guidées (Reperes, visites-guidees.js) : « #id », « @nom » (data-tour), « #id [data-x="y"] »
     ; « a|b » : deux états possibles de l'écran, le test strict exige le premier dans l'état préparé. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { tutoTableau } from "./tutoriels-accueil.js";
import { ONG_IC } from "../coeur/onglets.js";
import { BANQUE_CP, BanqueImages } from "../tableaux/banque-images.js";
import { COULEURS_TABLEAUX } from "../tableaux/tableaux-couleurs.js";
import { Tableau } from "../tableaux/tableaux.js";

/** @typedef {import("./assistant-tutoriels.js").LigneDeTutoriel} LigneDeTutoriel */

/** La façon d'ajouter le tutoriel d'un tableau (catégorie Tableaux, contexte « tab:type ») dans une partie du
 *  catalogue : celle des tableaux ici (tutoTab) ; un autre module de tutoriels donne la sienne.
 *  @param {import("./assistant-tutoriels.js").AjouterUnTutoriel} ajouter
 *  @returns {(id: string, nom: string, description: string, type: string, lignes: LigneDeTutoriel[]) => void} */
const tutoTabDans = ajouter => (id, nom, description, type, lignes) =>
  ajouter(
    id,
    nom,
    description,
    "tableaux",
    /** @type {Object<string, string>} */ (ONG_IC)[type] || "tableau",
    ["tab:" + type],
    tutoTableau(type),
    lignes
  );
const tutoTab = tutoTabDans(AjouterTutoriel.tableaux);
tutoTab(
  "blanc-bulles",
  "Écrire dans une bulle lignée",
  "Ouvrir des bulles, écrire en cursive, les déplacer et les agrandir.",
  "blanc",
  [
    [
      "#acBulle",
      "Ouvrir une bulle",
      "« Bulle d’écriture », dans le dock, ouvre aussitôt une bulle lignée sur le tableau, prête à écrire ; chaque" +
        " clic en ajoute une autre. En haut, « Réglure » (Seyès, lignes simples, petits carreaux, uni) et « Niveau »" +
        " (majuscules bâtons au CP) valent pour toutes les bulles, comme sur le tableau avec lignages.",
    ],
    [
      '#surfaceDuTableau [data-element="tuto-bulle"]',
      "Écrire sur une ligne",
      "Une bulle d’exemple est affichée ; elle disparaît à la fin du tutoriel. Un clic sur une ligne ouvre la saisie" +
        " : le texte s’écrit en cursive. Entrée ou ↓ passe à la ligne suivante (une ligne s’ajoute après la dernière)," +
        " ↑ remonte, Échap annule la saisie en cours.",
      null,
      () => {
        if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-bulle"))
          Tableau.regBlanc(objets =>
            objets.push({
              id: "tuto-bulle",
              kind: "bulle",
              police: "cursive",
              texte: "le chat dort",
              lignes: 2,
              largeur: 34,
              taille: 2.6,
              x: 0.25,
              y: 0.2,
            })
          );
      },
    ],
    [
      '#surfaceDuTableau [data-element="tuto-bulle"]',
      "Déplacer, agrandir, fermer",
      "La barre du haut déplace la bulle ; A− et A+ changent la taille de l’écriture ; le coin en bas à droite règle sa largeur et son nombre de lignes. La petite croix ferme la bulle ; ↶ la remet.",
      [95, 25],
      () => {
        if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-bulle"))
          Tableau.regBlanc(objets =>
            objets.push({
              id: "tuto-bulle",
              kind: "bulle",
              police: "cursive",
              texte: "le chat dort",
              lignes: 2,
              largeur: 34,
              taille: 2.6,
              x: 0.25,
              y: 0.2,
            })
          );
      },
    ],
    [
      "#sauverLaPageDuTableau|#tbPgBarre",
      "Conserver le support",
      "L’icône d’enregistrement, en haut à droite, garde les bulles avec les autres objets du tableau ; la séance" +
        " rejoint ensuite le menu « Séances ». Donnez-lui un nom parlant. Le dossier de la classe doit" +
        " être relié ; le tutoriel n’enregistre rien.",
    ],
  ]
);
tutoTab(
  "blanc-images",
  "Illustrer avec la banque d’images",
  "Trouver une illustration, ajouter son mot et préparer une lecture.",
  "blanc",
  [
    [
      "#acBanque",
      "Ouvrir la banque",
      "La banque est intégrée à Glacis et fonctionne hors ligne. Elle propose des mots classés par thèmes et une recherche qui ignore les accents.",
    ],
    [
      "@dialogue",
      "Chercher un mot ou un thème",
      "La fenêtre « Banque d’images » est ouverte : tapez un mot ou choisissez un thème dans « Tous les thèmes ». «" +
        " Ajouter aussi le mot » pose aussi son étiquette. Un clic sur une image l’ajoute ; ici," +
        " la fenêtre se referme sans rien ajouter.",
      null,
      () => {
        if (!document.querySelector("#banqueRecherche")) BanqueImages.ouvrir();
      },
    ],
    [
      '#surfaceDuTableau [data-element="tuto-image"]',
      "Disposer les éléments",
      "Une image et son mot d’exemple sont affichés jusqu’à la fin du tutoriel. L’image se déplace en la faisant" +
        " glisser ; sélectionnée, elle montre − et + pour changer sa taille. Le mot est un objet distinct, à" +
        " éloigner pour une activité d’association.",
      [100, 20],
      () => {
        const x = BANQUE_CP.find(i => BanqueImages.normaliser(i.nom) === "chat") || BANQUE_CP[0];
        if (!x) return;
        if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-image"))
          Tableau.regBlanc(objets =>
            objets.push(
              { id: "tuto-image", kind: "image", src: x.src, nom: x.nom, w: 9, x: 0.3, y: 0.2 },
              { id: "tuto-mot", kind: "etiquette", texte: x.nom, police: "script", taille: 2.6, x: 0.55, y: 0.32 }
            )
          );
        Tableau.choisirOutilBlanc(null);
        Tableau.viderSelectionBlanc();
        Tableau.selectionnerBlanc("tuto-image");
        Tableau.fond(Tableau.prefs());
      },
    ],
    [
      "#surfaceDuTableau",
      "Préparer une collection",
      "Sans outil, un clic maintenu dans un espace vide trace un cadre qui sélectionne plusieurs images ou étiquettes" +
        " ; on les déplace ensuite ensemble. Les séances enregistrées conservent leur disposition.",
    ],
  ]
);
tutoTab(
  "blanc-fleches",
  "Relier des éléments par des flèches",
  "Tracer une flèche à la souris, choisir sa forme et l’ajuster.",
  "blanc",
  [
    [
      "#acFleche",
      "Prendre l’outil",
      "« Flèches » prend l’outil : on trace ensuite la flèche en faisant glisser la souris sur le tableau, du départ" +
        " jusqu’à la pointe, comme dans un traitement de texte. Maj garde des angles droits ou" +
        " diagonaux. L’outil se pose dès la flèche tracée.",
    ],
    [
      "@blanc.fleches",
      "Choisir la forme",
      "L’outil est pris pour l’exemple : sa palette s’ouvre au-dessus. « Simple », « Double », « Courbe » ou « Coudée" +
        " », puis la couleur et l’épaisseur ; une flèche déjà tracée et sélectionnée ouvre la même palette, pour" +
        " changer sa mise en forme. Échap pose l’outil sans rien tracer.",
      null,
      () => {
        if (Tableau.outilBlanc !== "fleche") {
          Tableau.choisirOutilBlanc("fleche");
          Tableau.fond(Tableau.prefs());
          Tableau.outils();
        }
      },
    ],
    [
      "#surfaceDuTableau",
      "Ajuster la flèche",
      "Une flèche courbe d’exemple est sélectionnée jusqu’à la fin du tutoriel. Prenez-la par son trait pour la" +
        " déplacer ; chaque rond d’extrémité bouge seul, et le losange jaune règle la courbure (ou la place du coude)." +
        " La flèche se redessine sur place, sans laisser l’ancienne forme.",
      [110, 10],
      () => {
        if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-fleche"))
          Tableau.regBlanc(objets =>
            objets.push({
              id: "tuto-fleche",
              kind: "fleche",
              forme: "courbe",
              couleur: COULEURS_TABLEAUX.bleu,
              trait: 6,
              x: 0.3,
              y: 0.4,
              dx: 0.25,
              dy: 0.08,
              courbure: 0.3,
            })
          );
        Tableau.choisirOutilBlanc(null);
        Tableau.viderSelectionBlanc();
        Tableau.selectionnerBlanc("tuto-fleche");
        Tableau.fond(Tableau.prefs());
        Tableau.outils();
      },
    ],
    [
      "#surfaceDuTableau",
      "Corriger sans tout recommencer",
      "Sélectionnée, la flèche montre sa croix × qui la retire. Suppr retire toute la sélection ; ↶ la remet si l’on s’est trompé.",
      null,
      () => {
        if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-fleche"))
          Tableau.regBlanc(objets =>
            objets.push({
              id: "tuto-fleche",
              kind: "fleche",
              forme: "courbe",
              couleur: COULEURS_TABLEAUX.bleu,
              trait: 6,
              x: 0.3,
              y: 0.4,
              dx: 0.25,
              dy: 0.08,
              courbure: 0.3,
            })
          );
        Tableau.choisirOutilBlanc(null);
        Tableau.viderSelectionBlanc();
        Tableau.selectionnerBlanc("tuto-fleche");
        Tableau.fond(Tableau.prefs());
        Tableau.outils();
      },
    ],
  ]
);
tutoTab(
  "blanc-selection",
  "Sélectionner et déplacer un groupe",
  "Clic, cadre tracé dans le vide, déplacement commun et suppression.",
  "blanc",
  [
    [
      "#surfaceDuTableau",
      "Sélectionner sans outil",
      "Des objets d’exemple sont affichés jusqu’à la fin du tutoriel. Un clic court sur un objet le sélectionne ; Maj" +
        " ou Ctrl en ajoute d’autres. Maintenir le clic dans un espace vide trace un" +
        " cadre qui sélectionne tout ce qu’il entoure.",
      [135, 65],
      () =>
        (tout => {
          const x = BANQUE_CP.find(i => BanqueImages.normaliser(i.nom) === "chat") || BANQUE_CP[0];
          if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-sel-1"))
            Tableau.regBlanc(objets =>
              objets.push(
                ...(x ? [{ id: "tuto-sel-1", kind: "image", src: x.src, nom: x.nom, w: 8, x: 0.22, y: 0.16 }] : []),
                {
                  id: "tuto-sel-2",
                  kind: "etiquette",
                  texte: x ? x.nom : "le chat",
                  police: "script",
                  taille: 2.6,
                  x: 0.24,
                  y: 0.56,
                },
                { id: "tuto-sel-3", kind: "etiquette", texte: "dort", police: "script", taille: 2.6, x: 0.42, y: 0.56 }
              )
            );
          Tableau.choisirOutilBlanc(null);
          Tableau.viderSelectionBlanc();
          if (tout) ["tuto-sel-1", "tuto-sel-2", "tuto-sel-3"].forEach(id => Tableau.selectionnerBlanc(id));
          Tableau.fond(Tableau.prefs());
          Tableau.outils();
        })(false),
    ],
    [
      "#surfaceDuTableau",
      "Déplacer ensemble",
      "Les trois objets d’exemple sont sélectionnés : maintenir le clic sur l’un d’eux déplace tout le groupe, qui" +
        " garde sa disposition. Les anciens dessins à main levée restent sur" +
        " leur calque et ne suivent pas la sélection.",
      null,
      () =>
        (tout => {
          const x = BANQUE_CP.find(i => BanqueImages.normaliser(i.nom) === "chat") || BANQUE_CP[0];
          if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-sel-1"))
            Tableau.regBlanc(objets =>
              objets.push(
                ...(x ? [{ id: "tuto-sel-1", kind: "image", src: x.src, nom: x.nom, w: 8, x: 0.22, y: 0.16 }] : []),
                {
                  id: "tuto-sel-2",
                  kind: "etiquette",
                  texte: x ? x.nom : "le chat",
                  police: "script",
                  taille: 2.6,
                  x: 0.24,
                  y: 0.56,
                },
                { id: "tuto-sel-3", kind: "etiquette", texte: "dort", police: "script", taille: 2.6, x: 0.42, y: 0.56 }
              )
            );
          Tableau.choisirOutilBlanc(null);
          Tableau.viderSelectionBlanc();
          if (tout) ["tuto-sel-1", "tuto-sel-2", "tuto-sel-3"].forEach(id => Tableau.selectionnerBlanc(id));
          Tableau.fond(Tableau.prefs());
          Tableau.outils();
        })(true),
    ],
    [
      "#surfaceDuTableau",
      "Retirer ou vider",
      "Suppr retire les objets sélectionnés ; ↶ ou Ctrl+Z les remet. Échap vide la sélection, comme un clic dans le vide. Les bulles et les flèches se sélectionnent de la même façon.",
      null,
      () =>
        (tout => {
          const x = BANQUE_CP.find(i => BanqueImages.normaliser(i.nom) === "chat") || BANQUE_CP[0];
          if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-sel-1"))
            Tableau.regBlanc(objets =>
              objets.push(
                ...(x ? [{ id: "tuto-sel-1", kind: "image", src: x.src, nom: x.nom, w: 8, x: 0.22, y: 0.16 }] : []),
                {
                  id: "tuto-sel-2",
                  kind: "etiquette",
                  texte: x ? x.nom : "le chat",
                  police: "script",
                  taille: 2.6,
                  x: 0.24,
                  y: 0.56,
                },
                { id: "tuto-sel-3", kind: "etiquette", texte: "dort", police: "script", taille: 2.6, x: 0.42, y: 0.56 }
              )
            );
          Tableau.choisirOutilBlanc(null);
          Tableau.viderSelectionBlanc();
          if (tout) ["tuto-sel-1", "tuto-sel-2", "tuto-sel-3"].forEach(id => Tableau.selectionnerBlanc(id));
          Tableau.fond(Tableau.prefs());
          Tableau.outils();
        })(true),
    ],
    [
      "#tbAnnuler",
      "Revenir en arrière",
      "En haut à droite de chaque tableau : ↶ annule le dernier geste, ↷ le rétablit (aussi Ctrl+Z et Ctrl+Y). La" +
        " corbeille rouge supprime tout ce qui est sur le tableau, sans confirmation : ↶ remet tout.",
    ],
  ]
);

export { tutoTabDans };
