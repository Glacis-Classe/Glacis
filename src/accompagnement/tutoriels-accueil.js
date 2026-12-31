/* Tutoriels de l'assistant, catalogue : l'Accueil et la journée, Préparer (le jour, la semaine, le bilan, l'emploi du
   temps), et les gestes communs pour ouvrir un tableau, un rituel, une fenêtre ou un outil (tutoTableau, tutoRituel,
   tutoPanneau, tutoOutil, tutoJournee).
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel),
     les écrans qu'un tutoriel ouvre (Accueil, aperçu, Préparer) et le socle.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans l'ordre de la liste de l'assistant.
   Accroches : aucune.
   Pourquoi ainsi : coupé du moteur des tutoriels, qui serait sinon une seule fonction de 3 065 lignes ; les repères
     sont ceux des visites guidées (Reperes, visites-guidees.js) : « #id », « @nom » (data-tour), « #id [data-x="y"] »
     ; « a|b » : deux états possibles de l'écran, le test strict exige le premier dans l'état préparé. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { ajouterJours, memeJour } from "../calendrier/calendrier.js";
import { Fenetres } from "../coeur/fenetres.js";
import { panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { Apercu, etatJournee } from "../journee/deroule.js";
import { prochainJourDeClasse } from "../journee/edt-modele.js";
import { Widgets } from "../journee/widgets.js";
import { OUTILS } from "../outils/outils.js";
import { Apres } from "../preparer/apres-classe.js";
import { Preparer } from "../preparer/preparer.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { ritPrefs } from "../rituels/rituels.js";
import { Tableau } from "../tableaux/tableaux.js";

/* Les cibles sont des repères (Reperes, accompagnement/visites-guidees.js) : « #id », « @nom » (data-tour), « #id [data-x="y"] ».
     « a|b » : deux états possibles de l'écran ; le test strict exige le premier dans l'état préparé. */

/* le jour dont une ligne du bilan est reportée : celui de Préparer s'il est passé (ou commencé), sinon aujourd'hui une
   fois la classe commencée, sinon le dernier jour de classe */
/** @param {Date} auj @param {boolean} parti @returns {Date} */
function jourAReporter(auj, parti) {
  if (texteDeLaDate(Preparer.date) < texteDeLaDate(auj) || (memeJour(Preparer.date, auj) && parti))
    return Preparer.date;
  return parti ? auj : /** @type {Date} */ (Apres.dernierJourClasse(ajouterJours(auj, -1)));
}

/** Le geste d'un tutoriel qui amène un tableau. @param {string} type @returns {function(): void} */
const tutoTableau = type => () => {
  if (vue !== "tab" || Tableau.prefs().type !== type) Tableau.ouvrir(type);
};
/** Le geste d'un tutoriel qui amène un rituel. @param {string} type @returns {function(): void} */
const tutoRituel = type => () => {
  if (vue !== "rit" || ritPrefs().onglet !== type) Rituels.ouvrir(type);
};
/** Le geste d'un tutoriel qui amène une fenêtre (la restaure, la ramène devant ou l'ouvre).
 *  @param {string} id @param {function(): void} ouvrir @returns {function(): void} */
const tutoPanneau = (id, ouvrir) => () => {
  const panneau = panneauOuvert(id);
  if (panneau) {
    if (panneau.classList.contains("reduit")) Fenetres.restaurer(id);
    else Panneaux.devant(panneau);
  } else ouvrir();
};
/** Le geste d'un tutoriel qui amène un outil de la boîte à outils. @param {string} id @returns {function(): void} */
const tutoOutil = id => () => {
  const panneau = panneauOuvert(id);
  if (panneau) {
    if (panneau.classList.contains("reduit")) Fenetres.restaurer(id);
    else Panneaux.devant(panneau);
  } else OUTILS.find(outil => outil.id === id)?.ouvrir();
};
/** Le geste d'un tutoriel qui revient à l'Accueil. */
const tutoJournee = () => afficherVue("journee");
AjouterTutoriel.accueil(
  "journee",
  "Lire le programme de la journée",
  "Widgets En ce moment, Ensuite et Journée : se repérer pendant la classe.",
  "journee",
  "maison",
  ["journee"],
  tutoJournee,
  [
    [
      "#now|#vueJournee",
      "L’activité du moment",
      "La grande carte montre l’activité en cours jusqu’à ce que vous la validiez : titre de l’activité, horaire" +
        " prévu, contenu et matériel préparés. Les récréations et la pause de midi y apparaissent aussi. Un jour sans" +
        " classe ou après la classe, elle laisse place au prochain jour de classe.",
    ],
    [
      "#now|#vueJournee",
      "Suivre la séance pas à pas",
      "Une séance écrite en lignes numérotées, ou une fiche de préparation liée, se lit étape par étape, avec la durée de" +
        " chacune. Un clic sur un numéro coche l’étape (c’est facultatif et cela ne note pas l’activité) ; un clic sur une" +
        " autre étape l’ouvre. En cours double ou triple, chaque niveau a sa colonne et ses boutons : il avance à son rythme.",
    ],
    [
      "#nowProg|#vueJournee",
      "Anticiper la transition",
      "La progression représente le temps prévu, pas une évaluation du travail de la classe. Regardez l’horaire et l’activité suivante avant de ranger le matériel.",
    ],
    [
      "#carteSuivante|#vueJournee",
      "Préparer ce qui vient ensuite",
      "La carte « Ensuite » annonce l’activité suivante et son horaire, pour préparer la transition. On y passe en" +
        " validant l’activité en cours (bouton Valider de la grande carte) : la journée n’avance qu’à la validation," +
        " les récréations passent seules. Le tutoriel ne change pas d’activité.",
    ],
    [
      "#nowBtns|#now",
      "Noter autrement que faite",
      "La flèche à côté du bouton Valider note l’activité en partie, à revoir (allée au bout, mais la notion est à" +
        " reprendre) ou pas faite, puis passe à la suite. Elle n’est là que pendant une activité : ni avant" +
        " la classe, ni en récréation. Le tutoriel ne note rien.",
    ],
    [
      "#rows|#vueJournee",
      "Retrouver la journée entière",
      "Le widget Journée, cahier journal du jour, montre une demi-journée en grand ; l’autre s’ouvre d’un clic. Les" +
        " cases de bilan indiquent faite, en partie, à revoir ou pas faite ; une case vide signifie seulement que rien" +
        " n’a été renseigné. Un clic sur une activité la déplie : étapes, matériel et mêmes choix pour la noter, même" +
        " si elle est passée ; on peut aussi y revenir.",
    ],
  ]
);
AjouterTutoriel.accueil(
  "apercu",
  "Vérifier une autre journée",
  "Comprendre l’aperçu sans modifier la journée réelle.",
  "journee",
  "calendrier",
  ["journee", "preparer", "classe-privee"],
  tutoJournee,
  [
    // le bouton « Autre jour » est absent en remplacement
    [
      "#boutonApercuJournee|#friseJournee",
      "Choisir un autre jour",
      "L’icône de calendrier ouvre l’aperçu du prochain jour de classe, tel qu’il sera projeté, pour vérifier" +
        " l’enchaînement et les ressources. Rien n’y est enregistré. L’étape suivante ouvre cet aperçu en exemple.",
      null,
      () => {
        if (Apercu.date) Apercu.fermer();
      },
    ],
    [
      "#friseJournee",
      "Reconnaître l’aperçu",
      "Un aperçu du prochain jour de classe est ouvert en exemple ; il se ferme à la fin du tutoriel. Le titre «" +
        " Aperçu » et le cadre orange le signalent. « Suivante » parcourt ses activités et les flèches ‹ › changent" +
        " de jour, sans toucher à la vraie journée.",
      null,
      () => {
        if (!Apercu.date) Apercu.ouvrir(prochainJourDeClasse(maintenant()) || maintenant());
      },
    ],
    [
      '#friseJournee [data-pas-apercu="x"]',
      "Revenir à aujourd’hui",
      "« Quitter l’aperçu » ramène à la vraie journée, à l’heure. Pour corriger ce jour, ouvrez-le dans l’onglet «" +
        " Préparer » plutôt que de modifier l’affichage projeté. Le tutoriel ferme lui-même cet aperçu en se terminant.",
      null,
      () => {
        if (!Apercu.date) Apercu.ouvrir(prochainJourDeClasse(maintenant()) || maintenant());
      },
    ],
  ]
);
const tutoAccueil = () => {
  afficherVue("journee");
  if (!Widgets.edition) Widgets.modifier(true);
};
AjouterTutoriel.accueil(
  "accueil",
  "Organiser l’accueil",
  "Déplacer, agrandir, ajouter ou retirer les widgets de l’Accueil.",
  "journee",
  "grille",
  ["journee", "classe-privee"],
  tutoJournee,
  [
    [
      "#boutonModifierAccueil",
      "Passer en modification",
      "Le petit bouton en bas à droite de l’Accueil, « Modifier l’accueil », couvre chaque widget d’un voile en" +
        " pointillés : on peut alors l’organiser. En dehors de ce mode, rien ne bouge par accident.",
      null,
      () => {
        if (Widgets.edition) Widgets.modifier(false);
      },
    ],
    [
      '#grilleDesWidgetsAccueil [data-type-widget="maintenant"]|#grilleDesWidgetsAccueil',
      "Déplacer et changer la taille",
      "Glissez un widget : il se cale sur la grille et pousse les autres s’il le faut (en rouge : pas de place). «" +
        " Petit », « Moyen » et « Grand » changent sa taille ; « Large » et « Très large » donnent à En ce moment toute la" +
        " largeur, pour un cours double ou triple. Le bouton rouge retire le widget de" +
        " l’Accueil. Le tutoriel ne déplace rien.",
      null,
      tutoAccueil,
    ],
    [
      "#barreDEditionDesWidgets",
      "Ajouter, revenir au départ, terminer",
      "« Ajouter un widget » propose les widgets de la journée (Horloge, Date…) et les outils de la classe" +
        " (Raccourcis, Notes, Minuteur, Tirage au sort, Métiers, Rappels). « Disposition de départ » remet l’Accueil" +
        " d’origine. « Terminé » (ou Échap) quitte la modification ; la disposition" +
        " est gardée dans le dossier de la classe.",
      null,
      tutoAccueil,
    ],
  ]
);
/** Le geste d'un tutoriel qui ouvre un onglet de Préparer. @param {string} onglet @returns {function(): void} */
const tutoPrep = onglet => () => {
  if (vue !== "prep" || Preparer.outil !== "journee" || Preparer.onglet !== onglet) Preparer.ouvrir(onglet);
};
AjouterTutoriel.accueil(
  "preparer-jour",
  "Préparer une journée précise",
  "Contenu, matériel et pièces jointes : du programme à une séance prête.",
  "preparer",
  "cahierJ",
  ["preparer", "classe-privee"],
  tutoPrep("jour"),
  [
    [
      "#preparerOnglets",
      "Choisir la bonne échelle",
      "« Le jour » prépare une date précise, « La semaine » organise plusieurs dates et « Emploi du temps » règle le" +
        " cadre qui se répète chaque semaine. Modifier une date ne change donc pas ce cadre.",
    ],
    [
      "@prep.date|#preparerZoneDeTravail",
      "Vérifier la date",
      "Les flèches du titre changent de jour de classe. Vérifiez cette date avant d’écrire, particulièrement lorsqu’on prépare le lendemain pendant une journée en cours.",
    ],
    [
      "@prep.contenu|#apresClassePreparation",
      "Écrire la séance du jour",
      "Sous chaque activité, la description de l’emploi du temps rappelle ce qui se fait d’habitude ; écrivez la" +
        " séance ou l’objectif dans « Séance du jour » et ce qu’il faut préparer dans « Matériel ». Chaque saisie est" +
        " enregistrée aussitôt, pour ce jour seulement. Un clic ailleurs sur la carte ouvre son panneau (titre," +
        " matière, horaires…), le même que dans l’emploi du temps.",
    ],
    [
      "@prep.ressources|#apresClassePreparation",
      "Joindre ce qui sera projeté",
      "Dans « Documents joints », « Consignes » joint un texte à afficher en grand, « Document » un PDF, un Word ou" +
        " une image (dossier de la classe relié), « Site » un lien. Pendant la classe, ils s’ouvrent depuis la grande" +
        " carte de l’activité. Le tutoriel ne joint rien.",
    ],
    [
      "#apresClasseVoir|#apresClassePreparation",
      "Contrôler avant la classe",
      "« Voir en classe » ouvre cette date en aperçu sur l’Accueil, comme elle sera projetée, pour relire les" +
        " consignes et ouvrir les documents joints. Rien n’y est enregistré ; corrigez ensuite ici, dans « Préparer ».",
    ],
  ]
);
AjouterTutoriel.accueil(
  "preparer-semaine",
  "Organiser la semaine",
  "Déplacer, copier et retrouver les journées préparées.",
  "preparer",
  "calendrier",
  ["preparer", "classe-privee"],
  tutoPrep("semaine"),
  [
    [
      "#egSem|#preparerZoneDeTravail",
      "Lire les colonnes",
      "Chaque colonne est un jour de classe, en grille horaire ; les flèches ‹ › changent de semaine. Son étiquette" +
        " suit la légende en haut à droite : « emploi du temps », « préparé dans Glacis » ou « lu dans un cahier" +
        " journal Word ». Le crayon prépare ce jour, l’œil le montre comme en classe, les deux pages le copient.",
    ],
    [
      "@semaine.activites|#preparerZoneDeTravail",
      "Déplacer une activité",
      "Dans la grille, maintenez le clic sur une activité et glissez-la : elle avance par pas de 5 minutes, ou change" +
        " de jour ; lâchée sur une autre activité, les deux échangent leur place (sur le tiers droit d’une activité :" +
        " en même temps). Tirez son bord bas pour changer sa durée. Un moment déjà occupé s’affiche en rouge et" +
        " l’activité reprend sa place. Un clic ouvre son panneau ; « + » en haut d’un jour ajoute une" +
        " activité à la fin. Le tutoriel ne déplace rien.",
      [110, 35],
    ],
    [
      "#preparerWord|#preparerZoneDeTravail",
      "Créer le cahier journal",
      "« Cahier journal Word » crée le fichier de la semaine affichée, déjà rempli. Si le dossier de la classe est" +
        " relié, Glacis le relit dès qu’il est modifié et enregistré ; sinon, il est" +
        " téléchargé. Le tutoriel ne crée aucun fichier.",
    ],
    [
      "#journeeImportBouton|#preparerZoneDeTravail",
      "Relire un fichier Word",
      "« Importer un .docx » ouvre le choix d’un cahier journal Word écrit ailleurs (non ouvert pendant le tutoriel)." +
        " Les journées reconnues remplacent la préparation de ces dates ; les documents joints des activités de même" +
        " titre sont gardés. Relisez ensuite dates et horaires.",
    ],
  ]
);
AjouterTutoriel.accueil(
  "preparer-bilan",
  "Faire le bilan et reporter une reprise",
  "Distinguer non renseigné, en partie, à revoir et non fait avant de reporter.",
  "preparer",
  "cahierJ",
  ["preparer", "journee", "classe-privee"],
  () => {
    /* bilan affiché le temps du parcours : la préférence est rétablie à la fin (Tour.memoriser) */
    if (!Prefs.lire().preparerBilanOuvert) {
      Preparer.montrerBilan(true);
      if (vue === "prep") Preparer.rendre();
    }
    tutoPrep("jour")();
  },
  [
    [
      "#preparerBilanBascule|#apresClasseBilan|#preparerZoneDeTravail",
      "Afficher le bilan disponible",
      "Le bilan concerne une journée commencée ou passée ; avant la classe, c’est celui du dernier jour de classe. Le" +
        " tutoriel l’affiche à gauche de la préparation ; « Masquer le bilan »" +
        " le replie, puis le même bouton le rouvre.",
    ],
    [
      "#apresClasseBilan|#preparerZoneDeTravail",
      "Qualifier ce qui a été fait",
      "✓, ½, ↻ et ✕ notent une activité « Faite », « Faite en partie », « À revoir » (allée au bout, mais la notion" +
        " n’est pas acquise) ou « Pas faite » ; un autre choix remplace le précédent, et sans choix elle reste" +
        " seulement non renseignée. « Tout le reste est fait » coche d’un coup toutes les activités restantes. Le champ" +
        " « Note (à reprendre, élèves à revoir…) » reste protégé par le code.",
    ],
    [
      "@bilan.report",
      "Reporter seulement la suite utile",
      "Sous une activité notée ½, ↻ ou ✕, le bouton de report ouvre cette fenêtre, montrée ici en exemple." +
        " Vérifiez le « Jour », le « Créneau » et « Ce qu’il reste à faire » avant « Reporter »." +
        " Le tutoriel la ferme sans rien reporter.",
      null,
      async () => {
        if (document.querySelector("#jourReport")) return;
        for (let k = 0; k < 60 && !document.querySelector("#apresClasseBilan .ligneJour[data-rang-ligne]"); k++)
          await new Promise(resoudre => setTimeout(resoudre, 25));
        const ligne = document.querySelector("#apresClasseBilan .ligneJour[data-rang-ligne]");
        if (!ligne) return;
        const auj = maintenant(),
          e = etatJournee(),
          parti = e.type === "apres" || (e.type === "cours" && !(/** @type {{avant?: boolean}} */ (e).avant));
        const jourReporte = jourAReporter(auj, parti);
        Apres.reporter(jourReporte, +(/** @type {string} */ (ligne.dataset.rangLigne)));
        const fondDialogue = document.querySelector(".fondDeDialogue");
        if (fondDialogue) Object.assign(fondDialogue.style, { placeItems: "start center", paddingTop: "4vh" });
      },
    ],
  ]
);
AjouterTutoriel.accueil(
  "emploi-temps",
  "Régler l’emploi du temps type",
  "Comprendre les journées préparées et le cadre hebdomadaire.",
  "preparer",
  "calendrier",
  ["preparer", "classe-privee"],
  tutoPrep("type"),
  [
    [
      "#egType|#preparerZoneDeTravail",
      "Le cadre hebdomadaire",
      "La grille montre les jours récurrents sur un même axe des heures : les récréations et la pause méridienne" +
        " traversent la semaine, le jour courant est en couleur. Les journées déjà préparées gardent leur propre" +
        " contenu ; une journée commencée et son bilan ne sont pas remplacés silencieusement.",
    ],
    [
      "@type.activites|#preparerZoneDeTravail",
      "Régler les créneaux",
      "Un clic sur une activité ouvre son panneau : titre, matière (ou une nouvelle matière), horaires, description," +
        " lieu et intervenant, documents, rituel rattaché, travail avec l’enseignant ou en autonomie, Scinder," +
        " Fusionner, Retirer. Glisser une activité la" +
        " déplace, même vers un autre jour ; lâchée sur une autre activité, les deux échangent leur place (sur son" +
        " tiers droit : elles ont lieu en même temps) ; tirer son bord bas change sa durée, avec la suite décalée si la" +
        " case est cochée. Un clic dans un créneau vide crée une activité. Le code peut être demandé avant" +
        " l’enregistrement ; le tutoriel ne modifie rien.",
    ],
    [
      "@type.periodes|#preparerZoneDeTravail",
      "Les périodes particulières",
      "Un cycle piscine, une sortie, une semaine banalisée : « Période particulière » ouvre une fenêtre (nom, dates," +
        " jour, quelques activités ou toute la journée). La période s’affiche alors seule : les activités de l’année" +
        " restent en fond, pâles ; un clic sur l’une d’elles la remplace pendant la période, un clic dans un moment" +
        " libre en ajoute une. Après sa date de fin, elle ne s'applique plus aux journées de classe et reste modifiable" +
        " (bouton des périodes terminées) ; « Toute l’année » revient à l’emploi du temps" +
        " habituel. Le tutoriel ne crée aucune période.",
    ],
    [
      "#horairesBandeZone|#preparerZoneDeTravail",
      "Volume horaire et horaires officiels",
      "Sous la grille, chaque matière avec son temps de la semaine. « Horaires officiels » compare, seulement quand" +
        " on le demande, au temps prévu pour chaque niveau, récréations comprises ; « Total » ouvre le détail, où les" +
        " cibles se modifient. Les semaines A et B (une autre activité une semaine sur deux) s’activent dans" +
        " les Réglages. Le tutoriel ne change rien.",
    ],
    [
      "#journeeExcelExport",
      "Imprimer, importer ou exporter",
      "L’emploi du temps se modifie ici, dans Glacis. « Importer depuis Excel… » lit un classeur (le modèle de Glacis" +
        " ou une grille, jours en colonnes) et montre ce qui changerait avant d’appliquer ; « Exporter vers Excel »" +
        " l’écrit dans le dossier de la classe (sous-dossier reglages), pour le garder ou le partager. Le fichier n’est" +
        " jamais relu tout seul. « Imprimer » donne une page A4 paysage : l’affichage de classe ou la version détaillée" +
        " (pour un remplaçant), sur papier ou en PDF. Le tutoriel ne lance rien.",
    ],
  ]
);

export { tutoTableau, tutoRituel, tutoPanneau, tutoOutil, tutoJournee, tutoPrep };
