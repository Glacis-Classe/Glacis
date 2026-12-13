/* Tutoriels de l'assistant, catalogue : les tableaux (tableau blanc, lignages, numération, opérations, lecture, géométrie) et les séances enregistrées.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (ajouterTutoriel),
     tutoriels-accueil.js (tutoTableau) et les tableaux.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans l'ordre de la liste de l'assistant.
   Accroches : aucune.
   Pourquoi ainsi : coupé du moteur des tutoriels, qui serait sinon une seule fonction de 3 065 lignes ; les repères
     sont ceux des visites guidées (Reperes, visites-guidees.js) : « #id », « @nom » (data-tour), « #id [data-x="y"] »
     ; « a|b » : deux états possibles de l'écran, le test strict exige le premier dans l'état préparé. */

import { $ } from "../coeur/page.js";
import { maintenant, MOIS } from "../coeur/temps.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { ONG_IC } from "../coeur/onglets.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Tableau, TYPES_TAB } from "../tableaux/tableaux.js";
import { Geometrie } from "../tableaux/geometrie.js";
import { BANQUE_CP, BanqueImages } from "../tableaux/banque-images.js";
import { Manip } from "../tableaux/manipulation.js";
import { ReglagesNum } from "../tableaux/reglages-numeration.js";
import { Lecture } from "../tableaux/lecture.js";
import { PAGES_COUL, PagesTab } from "../tableaux/pages-enregistrees.js";
import { Fenetres } from "../coeur/fenetres.js";
import { Tour } from "./visites-guidees.js";
import { ajouterTutoriel } from "./assistant-tutoriels.js";
import { tutoTableau } from "./tutoriels-accueil.js";

/** Ajoute le tutoriel d'un tableau (catégorie Tableaux, contexte « tab:type »).
 *  @param {string} id @param {string} nom @param {string} description @param {string} type @param {Array[]} lignes */
const tutoTab = (id, nom, description, type, lignes) =>
  ajouterTutoriel(
    id,
    nom,
    description,
    "tableaux",
    ONG_IC[type] || "tableau",
    ["tab:" + type],
    tutoTableau(type),
    lignes
  );
tutoTab(
  "blanc-bulles",
  "Écrire dans une bulle lignée",
  "Ouvrir des bulles, écrire en cursive, les déplacer et les agrandir.",
  "blanc",
  [
    [
      "#acBulle",
      "Ouvrir une bulle",
      "« Bulle d’écriture », dans le dock, ouvre aussitôt une bulle lignée sur le tableau, prête à écrire ; chaque clic en ajoute une autre. En haut, « Réglure » (Seyès, lignes simples, petits carreaux, uni) et « Niveau » (majuscules bâtons au CP) valent pour toutes les bulles, comme sur le tableau avec lignages.",
    ],
    [
      '#tbFond [data-element="tuto-bulle"]',
      "Écrire sur une ligne",
      "Une bulle d’exemple est affichée ; elle disparaît à la fin du tutoriel. Un clic sur une ligne ouvre la saisie : le texte s’écrit en cursive. Entrée ou ↓ passe à la ligne suivante (une ligne s’ajoute après la dernière), ↑ remonte, Échap annule la saisie en cours.",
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
      '#tbFond [data-element="tuto-bulle"]',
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
      "#tbPgSauver|#tbPgBarre",
      "Conserver le support",
      "L’icône d’enregistrement, en haut à droite, garde les bulles avec les autres objets du tableau ; la séance rejoint ensuite le menu « Séances ». Donnez-lui un nom parlant. Le dossier de la classe doit être relié ; le tutoriel n’enregistre rien.",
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
      "La fenêtre « Banque d’images » est ouverte : tapez un mot ou choisissez un thème dans « Tous les thèmes ». « Ajouter aussi le mot » pose aussi son étiquette. Un clic sur une image l’ajoute ; ici, la fenêtre se referme sans rien ajouter.",
      null,
      () => {
        if (!document.querySelector("#banqueRecherche")) BanqueImages.ouvrir();
      },
    ],
    [
      '#tbFond [data-element="tuto-image"]',
      "Disposer les éléments",
      "Une image et son mot d’exemple sont affichés jusqu’à la fin du tutoriel. L’image se déplace en la faisant glisser ; sélectionnée, elle montre − et + pour changer sa taille. Le mot est un objet distinct, à éloigner pour une activité d’association.",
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
      "#tbFond",
      "Préparer une collection",
      "Sans outil, un clic maintenu dans un espace vide trace un cadre qui sélectionne plusieurs images ou étiquettes ; on les déplace ensuite ensemble. Les séances enregistrées conservent leur disposition.",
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
      "« Flèches » prend l’outil : on trace ensuite la flèche en faisant glisser la souris sur le tableau, du départ jusqu’à la pointe, comme dans un traitement de texte. Maj garde des angles droits ou diagonaux. L’outil se pose dès la flèche tracée.",
    ],
    [
      "@blanc.fleches",
      "Choisir la forme",
      "L’outil est pris pour l’exemple : sa palette s’ouvre au-dessus. « Simple », « Double », « Courbe » ou « Coudée », puis la couleur et l’épaisseur ; une flèche déjà tracée et sélectionnée ouvre la même palette, pour changer sa mise en forme. Échap pose l’outil sans rien tracer.",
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
      "#tbFond",
      "Ajuster la flèche",
      "Une flèche courbe d’exemple est sélectionnée jusqu’à la fin du tutoriel. Prenez-la par son trait pour la déplacer ; chaque rond d’extrémité bouge seul, et le losange jaune règle la courbure (ou la place du coude). La flèche se redessine sur place, sans laisser l’ancienne forme.",
      [110, 10],
      () => {
        if (!(Tableau.prefs().blanc?.elements || []).some(objet => objet.id === "tuto-fleche"))
          Tableau.regBlanc(objets =>
            objets.push({
              id: "tuto-fleche",
              kind: "fleche",
              forme: "courbe",
              couleur: "#2f6fd6",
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
      "#tbFond",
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
              couleur: "#2f6fd6",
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
      "#tbFond",
      "Sélectionner sans outil",
      "Des objets d’exemple sont affichés jusqu’à la fin du tutoriel. Un clic court sur un objet le sélectionne ; Maj ou Ctrl en ajoute d’autres. Maintenir le clic dans un espace vide trace un cadre qui sélectionne tout ce qu’il entoure.",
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
      "#tbFond",
      "Déplacer ensemble",
      "Les trois objets d’exemple sont sélectionnés : maintenir le clic sur l’un d’eux déplace tout le groupe, qui garde sa disposition. Les anciens dessins à main levée restent sur leur calque et ne suivent pas la sélection.",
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
      "#tbFond",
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
      "En haut à droite de chaque tableau : ↶ annule le dernier geste, ↷ le rétablit (aussi Ctrl+Z et Ctrl+Y). La corbeille rouge supprime tout ce qui est sur le tableau, sans confirmation : ↶ remet tout.",
    ],
  ]
);
tutoTab(
  "lignes-modele",
  "Préparer un modèle d’écriture",
  "Choisir une réglure, le niveau et un modèle lisible.",
  "lignes",
  [
    [
      "#tableauxReglure",
      "Choisir la réglure",
      "« Réglure » choisit le lignage : Seyès, lignes simples, petits carreaux ou uni. « Support » (« Cahier A5 », « Feuille A4 ») et « marge » rapprochent le tableau du cahier des élèves.",
    ],
    [
      "#tableauxNiveauEcriture",
      "Adapter l’écriture au niveau",
      "Le réglage de niveau adapte la cursive ; au CP, les majuscules restent en bâtons. Gardez une taille suffisante pour que les élèves voient les points de départ.",
    ],
    [
      "#tbFond",
      "Écrire le modèle",
      "Un modèle d’exemple est écrit jusqu’à la fin du tutoriel. Cliquez sur une ligne pour y écrire en cursive. En haut, « Lettres à repasser » met le modèle en gris et « Lettre par lettre » le fait apparaître lettre après lettre.",
      null,
      () => {
        if (!Tableau.texteModele(Tableau.prefs().lignes.modele))
          Tableau.regModele(modele => {
            modele.lignes = { 0: "le chat dort" };
            modele.marge = {};
            modele.pas = null;
            modele.gris = false;
          });
      },
    ],
    [
      "#tbPgSauver|#tbPgBarre",
      "Garder la séance",
      "L’icône d’enregistrement, en haut à droite, garde le modèle comme séance avant de réutiliser le tableau. La corbeille rouge, à côté de ↶ et ↷, retire tout d’un coup (modèle, ajouts des outils, images), sans confirmation ; ↶ remet tout.",
    ],
  ]
);
tutoTab(
  "lignes-outils",
  "Surligner et colorier les interlignes",
  "Surligneur, règle, remplissage, gomme et annulation.",
  "lignes",
  [
    [
      "#lgSurl|#tbActG",
      "Prendre le surligneur",
      "Un clic sur « Surligneur » le prend et ouvre sa palette de couleurs juste au-dessus ; un second clic le repose. Une couleur légère garde l’écriture lisible : le surlignage sert de repère, pas de nouvelle ligne de texte.",
    ],
    [
      "#lgRegle|#tbActG",
      "Utiliser la règle",
      "« Règle » trace un trait droit et fin pour souligner ou barrer ; il se cale tout seul à l’horizontale ou à la verticale. Sa palette de couleurs s’ouvre au-dessus une fois l’outil pris.",
    ],
    [
      "#lgRemp|#tbActG",
      "Remplir la bonne zone",
      "« Remplir » colore l’interligne cliqué ou tout son carreau : ce choix apparaît dans sa palette, une fois l’outil pris. Dans la marge, seule la marge est colorée ; un second clic efface la couleur.",
    ],
    [
      "#tbOutils",
      "Corriger un ajout",
      "« Gomme » efface localement les surlignages, traits et remplissages sous la souris. En haut à droite, ↶ et ↷ annulent ou rétablissent le dernier geste (aussi Ctrl+Z et Ctrl+Y) ; la corbeille rouge supprime tout, et ↶ remet tout.",
    ],
  ]
);
tutoTab(
  "numeration-manipuler",
  "Manipuler unités et dizaines",
  "Sélectionner, faire un paquet, casser, colorier et zoomer sur le matériel.",
  "maths",
  [
    [
      "@corps.numR",
      "Adapter le matériel",
      "« Réglages » ouvre cette fenêtre : « Niveau », « Bande numérique », « Représentation et couleurs », « Sélection et outils du dock » et « Clavier ». Le tableau, la bande et le matériel montrent toujours un seul et même nombre.",
      null,
      () => {
        const panneau = $("#p-numR");
        if (panneau) {
          if (panneau.classList.contains("reduit")) Fenetres.restaurer("numR");
          else Panneaux.devant(panneau);
        } else ReglagesNum.ouvrir();
      },
    ],
    [
      "#acPaquet",
      "Faire un paquet",
      "Exemple affiché jusqu’à la fin du tutoriel : une dizaine a été cassée en 10 unités. Avec « Faire un paquet », entourez exactement 10 éléments identiques (forme libre, rectangle ou ovale, au choix dans la palette au-dessus de l’outil pris) : ils redeviennent 1 élément du rang supérieur.",
      null,
      () => {
        if (!Tour.origine?.panneaux.has("p-numR")) Panneaux.fermer("numR");
        const zone = $("#tbFond .tableauNumerationZone");
        if (!zone || Manip.etat().items.filter(i => i.rang === "u").length >= 10) return;
        let dizaine = Manip.etat()
          .items.filter(i => i.rang === "d")
          .at(-1);
        if (!dizaine) {
          Tableau.poserNombre(20);
          dizaine = Manip.etat()
            .items.filter(i => i.rang === "d")
            .at(-1);
        }
        if (dizaine) Manip.casser(dizaine, zone);
      },
    ],
    [
      "#acCasser",
      "Décomposer un paquet",
      "« Casser » fait l’échange inverse : avec l’outil, un clic sur une dizaine (ou une centaine) la change en 10 éléments du rang inférieur ; le double-clic le fait aussi. Utile pour une décomposition ou une soustraction.",
    ],
    [
      "#acColorier",
      "Colorier le matériel",
      "« Colorier » donne une couleur aux éléments : choisissez-la au-dessus de l’outil, puis cliquez sur les éléments, glissez dessus ou tracez une zone autour. Un paquet garde ensuite les couleurs de ses éléments, dans l’ordre où ils étaient, et « Casser » les rend (réglage dans « Réglages »).",
    ],
    [
      "#tbFond",
      "Sélectionner le matériel",
      "Sans outil : un clic sur un élément le sélectionne ; maintenir le clic dans un espace vide trace une zone qui prend tout ce qu’elle entoure (rectangle, ovale ou forme libre, au choix dans « Réglages ») ; maintenir le clic sur la sélection la déplace. Suppr la retire du tableau, ↶ la remet.",
      [100, 45],
    ],
    [
      "#mnpZv|#tbOutils",
      "Agrandir le matériel",
      "Les loupes − et + du dock rapetissent ou agrandissent le matériel, quel que soit le niveau (de 50 % à 300 %) ; il se range alors à sa nouvelle taille. Un clic sur le pourcentage revient à 100 %.",
    ],
  ]
);
tutoTab(
  "operations",
  "Expliquer une opération posée",
  "Régler les colonnes, saisir les nombres et révéler les étapes.",
  "ops",
  [
    [
      "#operationPoseeType",
      "Choisir l’opération",
      "Le menu choisit addition, les méthodes de soustraction, multiplication ou division. Choisissez d’abord la procédure que vous souhaitez faire expliquer.",
    ],
    [
      "#operationPoseePremier",
      "Saisir les nombres",
      "Écrivez les deux nombres puis utilisez Poser. Au hasard peut générer un exemple selon le nombre de chiffres choisi. Le tutoriel ne pose ni ne remplace votre opération.",
    ],
    [
      "#acPoS|#tbActG",
      "Avancer par étapes",
      "Étape suivante, espace ou flèche droite révèle la suite du calcul. La flèche gauche revient en arrière. Les explications et l’illustration peuvent accompagner la procédure ; laissez la classe justifier chaque étape.",
    ],
    [
      "#acPoV|#tbActG",
      "Vérifier puis réutiliser",
      "Vérifier contrôle les cases remplies. Effacer revient à l’opération posée et ses cases vides ; Tout montre toutes les étapes. Enregistrez une séance pour garder l’exemple.",
    ],
  ]
);
tutoTab(
  "lecture",
  "Afficher un texte et ses aides de lecture",
  "Choisir un support, régler les couleurs et la lisibilité.",
  "lecture",
  [
    [
      "#lectureOuvrir|#acLOuv",
      "Choisir le support",
      "« Choisir un document » ouvre un Word, PDF ou texte du dossier de la classe ou de l’ordinateur ; « Taper ou coller un texte » convient à une courte lecture. Ensuite, « Document… » et « Texte… », en haut, changent de support.",
      null,
      () => {
        const reglagesLecture = Lecture.p();
        if (
          reglagesLecture.source?.type === "texte" &&
          reglagesLecture.texte === "Léo a vu la lune.\nElle brille dans le ciel."
        ) {
          Tableau.regler(etat => {
            etat.lecture.source = null;
          });
          Tableau.rendre();
        }
      },
    ],
    [
      "#tbFond",
      "Colorer les syllabes",
      "Si aucun support n’était ouvert, un court texte d’exemple est affiché jusqu’à la fin du tutoriel. En haut, « Couleurs » alterne deux ou trois couleurs de syllabes ; « sans couleur » revient à une lecture ordinaire.",
      null,
      () => {
        if (!Lecture.p().source) {
          Tableau.regler(etat => {
            etat.lecture.source = { type: "texte" };
            etat.lecture.texte = "Léo a vu la lune.\nElle brille dans le ciel.";
          });
          Tableau.rendre();
        }
      },
    ],
    [
      "#lecturePonts|#tbOpts",
      "Ponts et lettres muettes",
      "Les ponts montrent les syllabes. Les lettres muettes et le e final peuvent être grisés. Ces aides se règlent séparément pour rester lisibles.",
    ],
    [
      "#lectureTaille|#tbOpts",
      "Adapter la projection",
      "« Taille », « Police » et « Interligne » changent la présentation, pas le document d’origine ; vérifiez depuis le fond de la salle. En bas, « Sommaire » liste les titres ; pour un document de plusieurs pages, les flèches de pages s’y ajoutent.",
    ],
  ]
);
tutoTab(
  "geometrie-instruments",
  "Placer la règle, l’équerre et le compas",
  "Choisir une longueur ou un écartement, déplacer et orienter un instrument, même crayon en main.",
  "geometrie",
  [
    [
      "@geo.instrument",
      "Choisir la longueur",
      "« Règle » et « Équerre » ouvrent cette palette au-dessus du dock : « 10 cm », « 15 cm » ou « 20 cm » pose l’instrument au milieu du tableau. Graduations de 0,5 en 0,5 cm, entiers écrits, à l’échelle du tableau et non de l’écran. Ici, rien n’est posé.",
      null,
      () => {
        if (Geometrie.menu !== "regle") Geometrie.ouvrirMenu("regle");
      },
    ],
    [
      '#tbFond [data-figure="tuto-regle"]',
      "Déplacer, même crayon en main",
      "Une règle d’exemple est posée jusqu’à la fin du tutoriel. Prenez-la n’importe où sur son dessin pour la déplacer, quel que soit l’outil pris : le crayon peut rester en main. Un trait commencé à côté longe son bord sans jamais l’emporter.",
      [95, 15],
      () => {
        if (!Geometrie.p().figures.some(figure => figure.id === "tuto-regle"))
          Tableau.regler(etat =>
            etat.geometrie.figures.push({
              id: "tuto-regle",
              type: "regle",
              x: 300,
              y: 260,
              w: 0,
              h: 0,
              longueur: 400,
              rayon: 400,
              angle: -8,
              couleur: "#1f4e8c",
            })
          );
        Geometrie.retablir({ menu: null });
        Tableau.outils();
        Geometrie.dessiner();
      },
    ],
    [
      '#tbFond [data-figure="tuto-regle"]',
      "Tourner par un rond de côté",
      "Les ronds des deux bouts font tourner l’instrument autour de son centre, eux aussi avec n’importe quel outil. Alignez d’abord le bord utile sur le repère de construction. La croix rouge retire l’instrument ; Annuler, en haut, le fait revenir.",
      null,
      () => {
        if (!Geometrie.p().figures.some(figure => figure.id === "tuto-regle"))
          Tableau.regler(etat =>
            etat.geometrie.figures.push({
              id: "tuto-regle",
              type: "regle",
              x: 300,
              y: 260,
              w: 0,
              h: 0,
              longueur: 400,
              rayon: 400,
              angle: -8,
              couleur: "#1f4e8c",
            })
          );
        Geometrie.retablir({ menu: null });
        Tableau.outils();
        Geometrie.dessiner();
      },
    ],
    [
      "@geo.instrument",
      "Régler l’écartement du compas",
      "« Compas » ouvre cette palette : l’écartement va de 1 à 10 cm, par demi-centimètre (− et +, ou une valeur tapée). « Poser un compas » le place ; si un compas est sélectionné, la valeur change aussi son écartement. Ici, rien n’est posé.",
      null,
      () => {
        if (Geometrie.menu !== "compas") Geometrie.ouvrirMenu("compas");
      },
    ],
    [
      "#tbAnnuler",
      "Reprendre une construction",
      "↶ et ↷, en haut à droite, retrouvent les étapes (aussi Ctrl+Z et Ctrl+Y). La corbeille rouge efface toutes les figures et tous les traits sans confirmation ; ↶ les remet. Enregistrer une séance conserve les instruments et les figures.",
    ],
  ]
);
tutoTab(
  "geometrie-tracer",
  "Tracer avec un instrument",
  "Crayon gris ou de couleur, guidage des bords et arcs de compas.",
  "geometrie",
  [
    [
      "@geo.palette",
      "Choisir la mine du crayon",
      "« Crayon » est pris pour l’exemple : sa palette s’ouvre au-dessus du dock. Le gris crayonné, en premier, trace comme un crayon de papier ; les autres pastilles et « Autre couleur » donnent un trait de couleur, et « Trait » règle l’épaisseur. Recliquer sur « Crayon » le repose ; les instruments se prennent de toute façon.",
      null,
      () => {
        if (Geometrie.outil !== "dessin") Geometrie.choisirCrayon();
      },
    ],
    [
      "#tbFond",
      "Suivre un bord droit",
      "Exemple jusqu’à la fin du tutoriel : un trait commencé librement rejoint le bord de la règle et le suit sans traverser l’instrument. Il reste juste à l’extérieur du bord ; éloignez-vous du bord pour poursuivre librement.",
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
            figure => !String(figure.id).startsWith("tuto-") || figure.id === "tuto-bord" || figure.id === "tuto-trait"
          );
          // poser la règle et le trait une seule fois, même si l'on revient sur l'étape
          if (!etat.geometrie.figures.some(figure => figure.id === "tuto-bord"))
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
                couleur: "#1f4e8c",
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
                couleur: "#555555",
                epaisseur: 2,
                mine: "crayon",
              }
            );
        });
        Geometrie.dessiner();
      },
    ],
    [
      "#tbFond",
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
            figure => !String(figure.id).startsWith("tuto-") || figure.id === "tuto-compas" || figure.id === "tuto-arc"
          );
          // poser le compas et l'arc une seule fois, même si l'on revient sur l'étape
          if (!etat.geometrie.figures.some(figure => figure.id === "tuto-compas"))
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
                couleur: "#1f4e8c",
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
                couleur: "#555555",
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
      "« Gomme » efface seulement la zone parcourue sous la souris, sur les traits et les figures ; les instruments ne sont pas gommés et se prennent toujours, gomme en main. « Annuler », en haut, revient sur la dernière action.",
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
      "« Figures », dans le dock, ouvre le générateur : point, segment, droite, cercle, carré, rectangle et trois sortes de triangles. L’étape suivante montre sa fenêtre ; le tutoriel ne crée aucune figure.",
    ],
    [
      "@dialogue",
      "Régler des mesures cohérentes",
      "La fenêtre « Figures aux mesures précises » est ouverte : choisissez la « Figure », puis ses mesures en cm (« Longueur » et « Largeur » pour un rectangle). Elles suivent l’échelle des instruments, pas les centimètres de l’écran.",
      null,
      () => {
        if (!document.querySelector("#geoFigureType")) Geometrie.genererFigure();
      },
    ],
    [
      "@dialogue",
      "Relire l’aperçu avant de créer",
      "« Couleur », « Remplir » et « Afficher les mesures » se règlent avant « Créer la figure » ; l’aperçu montre le résultat. Des longueurs impossibles pour un triangle sont refusées. Le tutoriel referme la fenêtre sans rien ajouter.",
      null,
      () => {
        if (!document.querySelector("#geoFigureType")) Geometrie.genererFigure();
      },
    ],
    [
      '#tbFond [data-figure="tuto-figure"]',
      "Déplacer et orienter la figure",
      "Un rectangle d’exemple est sélectionné jusqu’à la fin du tutoriel. Prenez-le par son dessin pour le déplacer ; les ronds près de ses sommets le font tourner autour de son centre. Mesures et découpes de gomme restent attachées à la figure.",
      null,
      () => {
        if (!Geometrie.p().figures.some(figure => figure.id === "tuto-figure")) {
          const rectangle = Geometrie.figureMesuree({
              type: "rectangle",
              a: 4,
              b: 3,
              c: 5,
              couleur: "#2f6fd6",
              plein: true,
              mesures: true,
            }),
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
      "La petite croix rouge retire une figure sans sélection préalable ; Suppr retire toute la sélection (un clic maintenu dans le vide en trace une). ↶ et ↷, en haut à droite, reprennent ce retrait ; la séance enregistrée conserve les figures, leurs rotations et leurs mesures.",
    ],
    [
      "#geoZv|#tbOutils",
      "Zoomer sur la construction",
      "Les loupes − et + du dock agrandissent la vue de 50 % à 300 % ; un clic sur le pourcentage revient à 100 %. Vue agrandie, la molette ou le bouton du milieu la déplace ; Ctrl et la molette zooment sous la souris.",
    ],
  ]
);
ajouterTutoriel(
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
      "L’icône d’enregistrement, en haut à droite, ouvre cette fenêtre : « Nom de la séance » et « Couleur du bouton ». Choisissez un nom qui distingue la séance, le niveau et la progression. Le dossier de la classe doit être relié ; ici, rien n’est enregistré.",
      null,
      () => {
        if (!document.querySelector("#nomSeanceEnregistree"))
          PagesTab.fenetre({
            titre: "Enregistrer cette séance",
            nom:
              (TYPES_TAB[Tableau.prefs().type] || "Tableau") +
              " " +
              maintenant().getDate() +
              " " +
              MOIS[maintenant().getMonth()],
            couleur: PAGES_COUL[0],
          });
      },
    ],
    [
      "#tbPgPop",
      "Retrouver une séance",
      "Le menu « Séances » réunit les séances de tous les tableaux, rangées par tableau, celui affiché en tête ; un clic sur un nom la rouvre telle quelle, dans son tableau. Si une séance semble absente, vérifiez le dossier relié.",
      null,
      () => {
        const menu = $("#tbPgPop");
        if (!menu || menu.matches(":popover-open")) return;
        PagesTab.placerMenu();
        menu.showPopover();
        menu.inert = true;
        /** Quand le menu se ferme, le rend de nouveau cliquable et cesse d'écouter. */
        const surBascule = e => {
          if (e.newState === "closed") {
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
      "Le crayon d’une séance du menu ouvre cette fenêtre (exemple fictif) : « Remplacer par le tableau affiché » écrase la séance, « Supprimer » la retire. Pour garder une variante, enregistrez-la plutôt sous un nouveau nom. Rien n’est modifié ici.",
      null,
      () => {
        PagesTab.fermerMenu();
        if (!document.querySelector("#nomSeanceEnregistree"))
          PagesTab.fenetre({ titre: "Séance enregistrée", nom: "Exemple", couleur: PAGES_COUL[0], existe: true });
      },
    ],
  ]
);

/* L'Atelier (tutoriel ajouté le 29 novembre 2026 : l'écran n'en avait aucun) */
ajouterTutoriel(
  "atelier",
  "Composer une fiche dans l’Atelier",
  "Insérer des éléments, les mettre en forme, repartir d’une fiche de la banque, imprimer ou faire un PDF.",
  "preparer",
  "fichePrep",
  ["atelier"],
  () => vue !== "atelier" && afficherVue("atelier"),
  [
    [
      "#atBoite",
      "Insérer un élément",
      "Un clic sur un élément (texte, consigne, lignes Seyès, droite graduée, tableau…) le pose sur la feuille ; on peut aussi le glisser à l’endroit voulu. Les petites icônes, en dessous, se calent à côté d’une consigne.",
      [50, 30],
    ],
    [
      "#atPage",
      "Composer sur la feuille",
      "La feuille est à taille réelle. Un clic choisit un élément : on le glisse pour le déplacer, ses poignées l’agrandissent. Un second clic sur un texte permet de l’écrire. La grille cale tout sur des carreaux de 8 mm et ne s’imprime pas.",
    ],
    [
      "#atRuban",
      "Mettre en forme",
      "La police (script, cursive, capitales), la taille, le gras, l’italique, le souligné et la couleur s’appliquent au mot ou à la sélection d’un texte, et à tous les mots d’un tableau, d’étiquettes, d’un exercice Relier ou d’une frise. Paragraphe et Objet règlent l’alignement, l’interligne, la copie ou la suppression.",
    ],
    [
      "#atProps",
      "Régler l’élément choisi",
      "À droite, les réglages propres à l’élément choisi : les nombres d’une droite graduée, les mots des étiquettes, les cases d’un tableau, et sa place et sa taille en millimètres.",
    ],
    [
      "#atFiches",
      "Repartir d’une fiche",
      "« Fiches » ouvre vos fiches enregistrées et la banque de fiches, de la GS au CM2, à modifier librement. « Enregistrer » garde la fiche dans Mes fiches ; « Annuler » et « Rétablir » défont et refont chaque changement (Ctrl+Z, Ctrl+Y).",
    ],
    [
      "#atImprimer",
      "Imprimer ou faire un PDF",
      "« Imprimer · PDF » propose la mise en feuille (une fiche A5 seule ou deux par feuille A4). Dans la fenêtre d’impression, gardez l’échelle à 100 % et aucune marge ; pour un PDF, choisissez comme imprimante l’enregistrement au format PDF.",
    ],
  ]
);

export { tutoTab };
