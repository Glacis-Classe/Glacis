/* Noms des formats : la table de correspondance des propriétés courtes écrites dans les fichiers de la classe, les
   fichiers que Glacis réimporte et les clés du navigateur (« { c: … } » → « { couleur: … } »).
   Couche : socle (coeur/), données. N'emploie rien ; employé par la conversion des noms (coeur/conversion-noms.js) et
     lu tel quel par l'outil de renommage des propriétés (build/renommer-proprietes.mjs).
   Données : aucune lue ni écrite : la table seule. Format décrit dans docs/reference/DONNEES.md § 5 bis.
   Accroches : aucune.
   Pourquoi ainsi : une seule table pour le convertisseur (dans la page) et pour l'outil (dans build/), relue avant d'être appliquée.
     Une forme sans date « applique » est une proposition : le convertisseur l'ignore tant que le code n'emploie pas
     encore ses nouveaux noms. Qui renomme une forme pose sa date dans le même envoi que le code renommé.

   Chaque forme dit :
   - description : ce qu'est l'objet ;
   - sources : où on le trouve, { source: [chemins] } (voir plus bas) ;
   - autrefois : { nouveau: "ancien" } (« couleur » s'appelait autrefois « c ») : écrit dans ce sens, la table ne crée
     elle-même aucune propriété courte ;
   - quand (facultatif) : { propriété: valeur } que l'objet doit avoir (fiches de l'Atelier : selon le type d'élément) ;
   - modules : les modules de src/ qui le lisent ou l'écrivent (point de départ de l'outil ; à compléter) ;
   - applique (facultatif) : la date où le code a pris les nouveaux noms ; dès lors, Glacis convertit.

   Une source est un fichier du dossier, nommé par sa clé de Store (« dossier:prefs », « dossier:metiers »,
   « dossier:jour » pour tous les fichiers du jour), un fichier que Glacis relit lui-même (« fichier:seance-tableau »,
   « fichier:seance-rituels », « fichier:plan » : le plan de classe exporté, { maClassePlan, plan }) ou une donnée du
   navigateur (« navigateur:encre », « navigateur:atelier-brouillon »).
   Un chemin va de la racine de la donnée à l'objet, par ses propriétés séparées par des points : « nom[] » pour chaque
   élément d'une liste, « * » pour chaque valeur d'un objet dont les clés sont libres (des dates, des prénoms), « » (vide)
   pour la racine elle-même. Les chemins s'écrivent avec les noms qu'ont les fichiers une fois les formes appliquées
   converties ; une forme plus proche de la racine est convertie avant celles qui sont dedans. Quand une forme parente
   peut être appliquée à une autre date (une autre forme, d'autres modules), le chemin s'écrit aussi avec l'ancien nom
   du parent (« locks.… » à côté de « verrous.… ») : une fois le parent converti, l'ancien chemin ne mène plus à rien.
   Avant de poser « applique » : chaque ancien nom de « autrefois » est renommé dans le code, sinon il est retiré d'ici
   (une donnée convertie que le code lit encore sous l'ancien nom serait perdue). */

/** Les formes renommables, appliquées ou proposées (proposition à relire). */
const NOMS_DES_FORMATS = {
  /* ---------- Clés du navigateur ---------- */
  outilEncre: {
    description: "Réglage d'un outil d'encre de ce poste (stylo ou surligneur) : couleur et rang d'épaisseur (0 à 2)",
    sources: { "navigateur:encre": ["stylo", "surligneur"] },
    autrefois: { couleur: "c", epaisseur: "e" },
    modules: ["coeur/encre.js"],
    applique: "2026-12-04",
  },
  erreurNotee: {
    description: "Une erreur du journal des erreurs de ce poste, et la dernière déjà vue",
    sources: { "navigateur:erreurs": ["[]"], "navigateur:erreurs-vu": [""] },
    autrefois: { date: "d", type: "t", message: "m", endroit: "o", nombre: "n" },
    modules: ["coeur/journal-erreurs.js", "accompagnement/reglages.js"],
    applique: "2026-12-04",
  },
  brouillonAtelier: {
    description: "La fiche en cours de l'Atelier, gardée dans la base du navigateur (IndexedDB « atelier:brouillon »)",
    sources: { "navigateur:atelier-brouillon": [""] },
    autrefois: { pageCourante: "cur", signatureEnregistree: "enr" },
    modules: ["atelier/atelier.js", "atelier/atelier-fiches.js"],
    applique: "2026-12-04",
  },

  /* ---------- Préférences (reglages/preferences.json) ---------- */
  widgetAccueil: {
    description: "Un widget posé sur l'Accueil : son type, sa colonne, sa ligne et sa taille",
    sources: { "dossier:prefs": ["accueil.widgets[]"] },
    autrefois: { type: "t" },
    modules: ["journee/widgets.js"],
    applique: "2026-12-04",
  },
  cultureDuJour: {
    description: "Les décalages « Autre » des widgets Culture pour le jour affiché",
    sources: { "dossier:prefs": ["accueil.culture"] },
    autrefois: { decalages: "d" },
    modules: ["journee/widgets-culture.js"],
    applique: "2026-12-04",
  },
  traitEncre: {
    description: "Un trait d'encre d'un tableau (mode TBI) : outil (s stylo, h surligneur), couleur, épaisseur, points",
    sources: {
      "dossier:prefs": [
        "tableau.blanc.encre[]",
        "tableau.lignesEl.encre[]",
        "tableau.maths.encre[]",
        "tableau.ops.encre[]",
        "tableau.lecture.encre[]",
        "tableau.geometrie.encre[]",
      ],
      "fichier:seance-tableau": [
        "prefs.blanc.encre[]",
        "prefs.lignesEl.encre[]",
        "prefs.maths.encre[]",
        "prefs.ops.encre[]",
        "prefs.lecture.encre[]",
        "prefs.geometrie.encre[]",
      ],
    },
    autrefois: { outil: "o", couleur: "c", epaisseur: "e", valeursParPoint: "k", points: "p" },
    modules: ["coeur/encre.js", "tableaux/encre-tableaux.js", "tableaux/surcouche.js"],
    applique: "2026-12-04",
  },
  marqueLignes: {
    description: "Une marque à main levée des lignages (trait ou surligneur) : outil, couleur, points",
    sources: { "dossier:prefs": ["tableau.lignes.marques[]"], "fichier:seance-tableau": ["prefs.lignes.marques[]"] },
    autrefois: { outil: "k", couleur: "c", points: "p" },
    modules: ["tableaux/outils-lignes.js", "tableaux/lignes-modele.js"],
    applique: "2026-12-04",
  },
  effacementLocal: {
    description: "Un passage de la gomme locale : trajet en fractions de l'espace local et rayons",
    sources: {
      "dossier:prefs": [
        "tableau.geometrie.figures[].effacements[]",
        "tableau.lignes.marques[].effacements[]",
        "tableau.lignes.effacements.*[]",
      ],
      "fichier:seance-tableau": [
        "prefs.geometrie.figures[].effacements[]",
        "prefs.lignes.marques[].effacements[]",
        "prefs.lignes.effacements.*[]",
      ],
    },
    autrefois: { trajet: "p", rayonX: "rx", rayonY: "ry" },
    modules: [
      "tableaux/geometrie-gestes.js",
      "tableaux/outils-lignes.js",
      "tableaux/geometrie-dessin.js",
      "tableaux/tableaux-dessin.js",
    ],
    applique: "2026-12-04",
  },
  elementManipulation: {
    description:
      "Un élément du matériel de numération posé sur le tableau : rang (u, d, c, m), numéro (des unités), couleurs",
    sources: {
      "dossier:prefs": ["tableau.maths.manip.items[]"],
      "fichier:seance-tableau": ["prefs.maths.manip.items[]"],
    },
    autrefois: { rang: "r", numero: "k", couleur: "c", couleurs: "cs" },
    modules: [
      "tableaux/manipulation.js",
      "tableaux/manipulation-paquets.js",
      "tableaux/manipulation-gestes.js",
      "tableaux/dizaines.js",
    ],
    applique: "2026-12-04",
  },
  styleBoites: {
    description: "L'apparence des boîtes de numération : couleur de chaque rang",
    sources: { "dossier:prefs": ["tableau.maths.boitesStyle"], "fichier:seance-tableau": ["prefs.maths.boitesStyle"] },
    autrefois: { couleursDesRangs: "coulR" },
    modules: ["tableaux/dizaines.js", "tableaux/manipulation.js"],
    applique: "2026-12-04",
  },
  operationsTableau: {
    description:
      "Les réglages du tableau des opérations posées : opération, nombres, chiffres de chaque nombre ; chacune des " +
      "quatre opérations de la liste (ops.liste[]) garde aussi son opération et ses nombres",
    sources: {
      "dossier:prefs": ["tableau.ops", "tableau.ops.liste[]"],
      "fichier:seance-tableau": ["prefs.ops", "prefs.ops.liste[]"],
    },
    autrefois: { operation: "op", premier: "a", second: "b", chiffresPremier: "ca", chiffresSecond: "cb" },
    modules: ["tableaux/operations.js"],
    applique: "2026-12-04",
  },
  reglagesNumeration: {
    description:
      "Les réglages de numération : rang le plus haut, touches des chiffres et des flèches ; classes des nombres " +
      "montrées par niveau (outil Tableau de numération, { CP: vrai })",
    sources: { "dossier:prefs": ["numeration", "profils.*.numeration"] },
    autrefois: { flechesHautBas: "hb", flechesGaucheDroite: "gd", classes: "cl" },
    modules: [
      "tableaux/tableaux.js",
      "rituels/profils-niveaux.js",
      "tableaux/reglages-numeration.js",
      "tableaux/tableau-numeration.js",
      "outils/numeration.js",
    ],
    applique: "2026-12-04",
  },
  profilNiveau: {
    description: "Le profil d'un niveau (cours double) : réglages des problèmes",
    sources: { "dossier:prefs": ["profils.*"] },
    autrefois: { problemes: "pb" },
    modules: ["rituels/profils-niveaux.js"],
    applique: "2026-12-04",
  },
  droiteGraduee: {
    description: "Les réglages de la droite graduée : nombre de graduations",
    sources: { "dossier:prefs": ["droite"] },
    autrefois: { graduations: "nb" },
    modules: ["outils/droite-graduee.js"],
    applique: "2026-12-04",
  },
  comparerNombres: {
    description: "Les réglages de l'outil Comparer des nombres : les deux nombres",
    sources: { "dossier:prefs": ["comparer"] },
    autrefois: { premier: "a", second: "b" },
    modules: ["outils/comparer-nombres.js"],
    applique: "2026-12-04",
  },
  balanceManipuler: {
    description: "La balance des outils à manipuler : ce qui est posé sur chaque plateau",
    sources: {
      "dossier:prefs": ["manipuler.balance", "tableau.manipuler.balance"],
      "fichier:seance-tableau": ["prefs.manipuler.balance"],
    },
    autrefois: { gauche: "g", droite: "d" },
    modules: ["outils/manipuler.js", "outils/balance-nombres.js"],
    applique: "2026-12-04",
  },
  triangleManipuler: {
    description: "Le triangle des opérations : valeurs des sommets, rotation, triangle retourné",
    sources: {
      "dossier:prefs": ["manipuler.triangle", "tableau.manipuler.triangle"],
      "fichier:seance-tableau": ["prefs.manipuler.triangle"],
    },
    autrefois: { valeurs: "v", rotation: "r", estRetourne: "f" },
    modules: ["outils/manipuler.js", "outils/triangle-operations.js"],
    applique: "2026-12-04",
  },
  tapisReglettes: {
    description: "Le tapis des réglettes : réglettes posées, nombres affichés",
    sources: {
      "dossier:prefs": ["manipuler.reglettes", "tableau.manipuler.reglettes"],
      "fichier:seance-tableau": ["prefs.manipuler.reglettes"],
    },
    autrefois: { reglettes: "r", afficherNombres: "nb" },
    modules: ["outils/reglettes.js", "outils/manipuler.js"],
    applique: "2026-12-04",
  },
  reglette: {
    description: "Une réglette posée sur le tapis : numéro propre, longueur (1 à 10), case de son bout gauche",
    sources: {
      "dossier:prefs": ["manipuler.reglettes.reglettes[]", "tableau.manipuler.reglettes.reglettes[]"],
      "fichier:seance-tableau": ["prefs.manipuler.reglettes.reglettes[]"],
    },
    autrefois: { numero: "k", longueur: "v" },
    modules: ["outils/reglettes.js"],
    applique: "2026-12-04",
  },
  jetonLibre: {
    description: "Un jeton posé librement dans les boîtes des outils à manipuler : sa couleur",
    sources: {
      "dossier:prefs": ["manipuler.boites.libres[]", "tableau.manipuler.boites.libres[]"],
      "fichier:seance-tableau": ["prefs.manipuler.boites.libres[]"],
    },
    autrefois: { couleur: "c" },
    modules: ["outils/manipuler.js"],
    applique: "2026-12-04",
  },
  ligneModeleEcriture: {
    description: "Une ligne d'un modèle d'écriture : texte et couleur (noir, gris)",
    sources: { "dossier:prefs": ["modeleEcriture.lignes[]", "modelesEcritureSauves[].modele.lignes[]"] },
    autrefois: { texte: "t", couleur: "c" },
    modules: ["preparer/modeles-ecriture.js"],
    applique: "2026-12-04",
  },
  modeleEcritureSauve: {
    description: "Un modèle d'écriture enregistré sous un nom",
    sources: { "dossier:prefs": ["modelesEcritureSauves[]"] },
    autrefois: { modele: "m" },
    modules: ["preparer/modeles-ecriture.js"],
    applique: "2026-12-04",
  },
  reglagesModeleEcriture: {
    description: "Les réglages d'un modèle d'écriture (Préparer) : nombre de modèles par page (0 : page pleine)",
    sources: { "dossier:prefs": ["modeleEcriture", "modelesEcritureSauves[].modele"] },
    autrefois: { nombreParPage: "nb" },
    modules: ["preparer/modeles-ecriture.js"],
    applique: "2026-12-04",
  },

  /* ---------- Outils de Préparer (reglages/preferences.json › prep, par A4.lire et A4.ecrire) ---------- */
  reglagesCompteurs: {
    description:
      "Les réglages des compteurs de réussite (prep.compteurs) : les deux lignes de légende, le nombre de compteurs",
    sources: { "dossier:prefs": ["prep.compteurs"] },
    autrefois: { premiereLegende: "l1", secondeLegende: "l2", nombreCompteurs: "nb" },
    modules: ["preparer/compteurs.js"],
    applique: "2026-12-04",
  },
  palierCompteur: {
    description: "Un palier d'un compteur de réussite : jusqu'à quel pourcentage, et sa couleur",
    sources: { "dossier:prefs": ["prep.compteurs.paliers[]"] },
    autrefois: { limite: "l", couleur: "c" },
    modules: ["preparer/compteurs.js", "preparer/compteurs-formes.js"],
    applique: "2026-12-04",
  },
  reglagesHorloges: {
    description: "Les réglages de la fiche d'horloges (prep.horloges) : nombre d'horloges, couleurs des deux aiguilles",
    sources: { "dossier:prefs": ["prep.horloges"] },
    autrefois: { nombreHorloges: "nb", couleurHeures: "cH", couleurMinutes: "cM" },
    modules: ["preparer/horloges.js"],
    applique: "2026-12-04",
  },
  horlogeTiree: {
    description:
      "Une horloge tirée de la fiche (prep.horloges.heures[], { h, m, s }) : minutes et sens (lire ou régler) ; " +
      "h, l'heure, est une lettre libre gardée",
    sources: { "dossier:prefs": ["prep.horloges.heures[]"] },
    autrefois: { minutes: "m", sens: "s" },
    modules: ["preparer/horloges.js"],
    applique: "2026-12-04",
  },
  friseGraphisme: {
    description:
      "Une frise de la fiche de graphisme (prep.graphisme.frises[]) : sa couleur (h, la hauteur, est gardée)",
    sources: { "dossier:prefs": ["prep.graphisme.frises[]"] },
    autrefois: { couleur: "c" },
    modules: ["preparer/graphisme.js"],
    applique: "2026-12-04",
  },
  repereCarte: {
    description:
      "Un repère ajouté sur une carte de géographie (prep.cartes.reperes[], { n, lo, la }) : longitude, latitude",
    sources: { "dossier:prefs": ["prep.cartes.reperes[]"] },
    autrefois: { longitude: "lo", latitude: "la" },
    modules: ["preparer/cartes.js"],
    applique: "2026-12-04",
  },
  reglagesConjugaison: {
    description:
      "Les réglages de la fiche de conjugaison (prep.conjug) : personnes choisies, nombre d'exercices de chaque sorte " +
      "(abréviations de plus de deux lettres : à retirer d'ici si le code les garde)",
    sources: { "dossier:prefs": ["prep.conjug"] },
    autrefois: { personnes: "pers", exercices: "exos" },
    modules: ["preparer/conjugaison.js"],
    applique: "2026-12-04",
  },
  questionConjugaison: {
    description:
      "Une question tirée de la fiche de conjugaison (prep.conjug.tirage, gardée pour que l'aperçu et l'impression " +
      "soient identiques) : verbe, temps (ou temps de départ et d'arrivée), sujet (et second sujet)",
    sources: {
      "dossier:prefs": [
        "prep.conjug.tirage.completer[]",
        "prep.conjug.tirage.tableau[]",
        "prep.conjug.tirage.transformer[]",
        "prep.conjug.tirage.identifier[]",
      ],
    },
    autrefois: { verbe: "v", temps: "t", sujet: "s", tempsDepart: "ta", tempsArrivee: "tb", secondSujet: "s2" },
    modules: ["preparer/conjugaison.js"],
    applique: "2026-12-04",
  },
  sujetConjugaison: {
    description: "Le sujet d'une question de conjugaison : personne (0 à 5), genre, texte (« je », « Léa »…)",
    sources: {
      "dossier:prefs": [
        "prep.conjug.tirage.completer[].sujet",
        "prep.conjug.tirage.transformer[].sujet",
        "prep.conjug.tirage.transformer[].secondSujet",
        "prep.conjug.tirage.identifier[].sujet",
      ],
    },
    autrefois: { personne: "p", genre: "g", texte: "t" },
    modules: ["preparer/conjugaison.js"],
    applique: "2026-12-04",
  },

  /* ---------- Autres réglages des préférences ---------- */
  zoomDocument: {
    description: "Le zoom retenu pour un document de la visionneuse (docZoom.<nom du document>) : mode et zoom",
    sources: { "dossier:prefs": ["docZoom.*"] },
    autrefois: { zoom: "z" },
    modules: ["documents/documents.js"],
    applique: "2026-12-04",
  },
  actionAssistant: {
    description: "Une action faite par l'assistant, dans son journal : numéro et date",
    sources: { "dossier:prefs": ["actions.journal[]"] },
    autrefois: { date: "t" },
    modules: ["coeur/actions.js"],
    applique: "2026-12-04",
  },
  /* ---------- Rituels : réglages (preferences.json › rituels) et séries tirées ----------
     Une série tirée est gardée à trois endroits : dans une séance enregistrée (documents/rituels/*.rituels.json :
     « series.<rituel> » et, si elle était gardée, « verrous.<rituel>.data » ; « locks » avant la forme
     « seanceRituels »), et dans les séries gardées des préférences (« rituels.verrous.<clé>.data », la clé étant
     ["calcul","CP","attendu","…"] : « * » pour toutes). Les données d'une série dépendent du rituel : calcul
     { nom, cartes[], ex, jusqua, limite }, fluence [cartes], nombre { n }, fleur { n, nd }, problème { txt, rep… },
     lecture { l }. Les noms des rituels (« pb », « calcul »…) sont des identifiants (visibles, onglets) : gardés.
     Les chemins d'une séance sont écrits deux fois, avec « verrous » et avec « locks » : la forme « seanceRituels »
     (racine) peut être appliquée avant ou après celles-ci ; une fois la racine convertie, « locks » ne mène plus à rien. */
  reglagesRituels: {
    description: "Les réglages des rituels (section « rituels » des préférences) : réglages des problèmes",
    sources: { "dossier:prefs": ["rituels"] },
    autrefois: { problemes: "pb" },
    modules: ["rituels/rituels.js", "rituels/problemes.js", "rituels/profils-niveaux.js"],
    applique: "2026-12-04",
  },
  questionRituel: {
    description:
      "Une carte de calcul d'un rituel (calcul mental, exemple, fluence) : énoncé, réponse, explication " +
      "(« 7 + 3 = 10 ») ; trou et objectif gardent leur nom. L'exemple est cherché sous ses deux noms (« ex » avant " +
      "la forme « serieCalcul »)",
    sources: {
      "dossier:prefs": [
        "rituels.verrous.*.data.cartes[]",
        "rituels.verrous.*.data.exemple",
        "rituels.verrous.*.data.ex",
        "rituels.verrous.*.data[]",
      ],
      "fichier:seance-rituels": [
        "series.calcul.cartes[]",
        "series.calcul.exemple",
        "series.calcul.ex",
        "series.fluence[]",
        "verrous.calcul.data.cartes[]",
        "verrous.calcul.data.exemple",
        "verrous.calcul.data.ex",
        "verrous.fluence.data[]",
        "locks.calcul.data.cartes[]",
        "locks.calcul.data.exemple",
        "locks.calcul.data.ex",
        "locks.fluence.data[]",
      ],
    },
    autrefois: { question: "q", reponse: "r", explication: "e" },
    modules: [
      "rituels/rituel-calcul.js",
      "rituels/progression.js",
      "rituels/progression-banque.js",
      "rituels/rituel-fluence.js",
      "rituels/rituels-multi-niveaux.js",
      "rituels/rituel-nombre.js",
      "rituels/rituel-date.js",
      "rituels/problemes.js",
      "rituels/garder-imprimer.js",
      "rituels/seances.js",
      "journee/widgets-niveaux.js",
    ],
    applique: "2026-12-04",
  },
  serieCalcul: {
    description: "La série d'un rituel de calcul mental : nom de l'objectif, cartes, exemple modèle, plus grand nombre",
    sources: {
      "dossier:prefs": ["rituels.verrous.*.data"],
      "fichier:seance-rituels": ["series.calcul", "verrous.calcul.data", "locks.calcul.data"],
    },
    autrefois: { exemple: "ex" },
    modules: ["rituels/progression.js", "rituels/rituel-calcul.js", "rituels/seances.js", "journee/widgets-niveaux.js"],
    applique: "2026-12-04",
  },
  nombreTire: {
    description: "Le nombre tiré du rituel Nombre du jour ou de la fleur des nombres : nombre de décimales",
    sources: {
      "dossier:prefs": ["rituels.verrous.*.data"],
      "fichier:seance-rituels": [
        "series.nombre",
        "series.fleur",
        "verrous.nombre.data",
        "verrous.fleur.data",
        "locks.nombre.data",
        "locks.fleur.data",
      ],
    },
    autrefois: { decimales: "nd" },
    modules: [
      "rituels/fleur-des-nombres.js",
      "rituels/rituel-nombre.js",
      "rituels/organisation.js",
      "rituels/garder-imprimer.js",
      "rituels/seances.js",
    ],
    applique: "2026-12-04",
  },
  listeMotsRituel: {
    description: "La liste de mots tirée du rituel de lecture",
    sources: {
      "dossier:prefs": ["rituels.verrous.*.data"],
      "fichier:seance-rituels": ["series.lecture", "verrous.lecture.data", "locks.lecture.data"],
    },
    autrefois: { mots: "l" },
    modules: ["rituels/rituel-lecture.js", "rituels/seances.js"],
    applique: "2026-12-04",
  },
  problemeTire: {
    description:
      "Le problème tiré du rituel Problèmes : énoncé, réponse, calculs, résultat, schémas, quantités à dessiner " +
      "([nombre, pictogramme]), question de vérification, pictogramme de l'objet, type et catégorie (codes). " +
      "À appliquer avec « schemaProbleme » et « valeurSchema » (chemins écrits avec leurs nouveaux noms)",
    sources: {
      "dossier:prefs": ["rituels.verrous.*.data"],
      "fichier:seance-rituels": ["series.pb", "verrous.pb.data", "locks.pb.data"],
    },
    autrefois: {
      texte: "txt",
      reponse: "rep",
      calculs: "calc",
      resultat: "res",
      schemas: "sch",
      quantites: "qte",
      verification: "reg",
      pictogramme: "e",
      typeProbleme: "t",
      categorie: "cat",
    },
    applique: "2026-12-04",
    modules: [
      "rituels/problemes.js",
      "rituels/problemes-enonces.js",
      "rituels/problemes-dessins.js",
      "rituels/problemes-manipuler.js",
      "rituels/progression-problemes.js",
      "rituels/seances.js",
    ],
  },
  schemaProbleme: {
    description:
      "Un schéma d'un problème (k : « pt », « comp », « mult », gardé) : les quantités comparées, et si c'est le " +
      "nombre de groupes qu'on cherche",
    sources: {
      "dossier:prefs": ["rituels.verrous.*.data.schemas[]"],
      "fichier:seance-rituels": ["series.pb.schemas[]", "verrous.pb.data.schemas[]", "locks.pb.data.schemas[]"],
    },
    autrefois: { comparees: "l", nombreInconnu: "nq" },
    applique: "2026-12-04",
    modules: [
      "rituels/problemes-enonces.js",
      "rituels/problemes-dessins.js",
      "rituels/problemes-manipuler.js",
      "rituels/progression-problemes.js",
    ],
  },
  valeurSchema: {
    description:
      "Une quantité d'un schéma de problème (tout, parties, comparées, écart, part) : valeur, si c'est elle qu'on " +
      "cherche, étiquette (« au début ») ; n, le prénom d'une quantité comparée, est une lettre libre gardée",
    sources: {
      "dossier:prefs": [
        "rituels.verrous.*.data.schemas[].tout",
        "rituels.verrous.*.data.schemas[].parties[]",
        "rituels.verrous.*.data.schemas[].comparees[]",
        "rituels.verrous.*.data.schemas[].ecart",
        "rituels.verrous.*.data.schemas[].part",
      ],
      "fichier:seance-rituels": [
        "series.pb.schemas[].tout",
        "series.pb.schemas[].parties[]",
        "series.pb.schemas[].comparees[]",
        "series.pb.schemas[].ecart",
        "series.pb.schemas[].part",
        "verrous.pb.data.schemas[].tout",
        "verrous.pb.data.schemas[].parties[]",
        "verrous.pb.data.schemas[].comparees[]",
        "verrous.pb.data.schemas[].ecart",
        "verrous.pb.data.schemas[].part",
        "locks.pb.data.schemas[].tout",
        "locks.pb.data.schemas[].parties[]",
        "locks.pb.data.schemas[].comparees[]",
        "locks.pb.data.schemas[].ecart",
        "locks.pb.data.schemas[].part",
      ],
    },
    autrefois: { valeur: "v", inconnue: "q", etiquette: "l" },
    applique: "2026-12-04",
    modules: [
      "rituels/problemes-enonces.js",
      "rituels/problemes-dessins.js",
      "rituels/problemes-manipuler.js",
      "rituels/progression-problemes.js",
    ],
  },
  flashSeance: {
    description:
      "La carte Flash Maths d'une séance de rituels : représentation montrée (« de », « doigts »… : codes), nombre " +
      "de cartes déjà montrées, rang de la carte dans la série (k compris)",
    sources: { "fichier:seance-rituels": ["flash"] },
    autrefois: { representation: "rep", cartesMontrees: "nb", rangCarte: "k" },
    modules: ["rituels/problemes.js", "rituels/seances.js"],
    applique: "2026-12-04",
  },
  carteFlash: {
    description: "Une carte de la série Flash Maths d'une séance : le nombre et sa représentation (code)",
    sources: { "fichier:seance-rituels": ["flash.serie[]"] },
    autrefois: { representation: "rep" },
    modules: ["rituels/problemes.js", "rituels/seances.js"],
    applique: "2026-12-04",
  },
  affichageSeanceRituels: {
    description: "Ce qu'une séance de rituels affichait : l'état du rituel Problèmes (étape, aides montrées)",
    sources: { "fichier:seance-rituels": ["affichage", "ui"] },
    autrefois: { problemes: "pb" },
    modules: ["rituels/seances.js"],
    applique: "2026-12-04",
  },

  /* ---------- Autres fichiers du dossier ---------- */
  posteMetier: {
    description: "Un métier de la classe : nombre d'élèves pour ce métier",
    sources: { "dossier:metiers": ["postes[]"] },
    autrefois: { nombre: "nb" },
    modules: ["eleves/metiers.js", "eleves/metiers-historique.js", "journee/widgets-classe.js"],
    applique: "2026-12-04",
  },
  elementListeNote: {
    description: "Une ligne d'une note en liste (Rappels › Notes) : son texte",
    sources: { "dossier:rappels": ["liste[].items[]"] },
    autrefois: { texte: "t" },
    modules: ["entete/notes.js", "journee/widgets-classe.js", "entete/rappels.js"],
    applique: "2026-12-04",
  },
  evaluation: {
    description: "Le code d'un élève pour une compétence, et la date de la saisie",
    sources: { "dossier:resultats": ["evals.*.*"] },
    autrefois: { code: "v", date: "d" },
    modules: [
      "resultats/resultats.js",
      "resultats/resultats-saisie.js",
      "resultats/resultats-excel.js",
      "resultats/appreciations.js",
    ],
    applique: "2026-12-04",
  },
  appreciation: {
    description: "L'appréciation d'un élève pour une période : générale, par discipline, positionnements",
    sources: { "dossier:resultats": ["appr.*.*"] },
    autrefois: { generale: "g", disciplines: "disc", positionnements: "pos" },
    modules: [
      "resultats/appreciations.js",
      "resultats/resultats.js",
      "resultats/resultats-excel.js",
      "resultats/propositions.js",
    ],
    applique: "2026-12-04",
  },
  sallePlan: {
    description: "Les dimensions de la salle d'un plan de classe (centimètres)",
    sources: { "dossier:plans": ["plans[].salle"], "fichier:plan": ["plan.salle"] },
    autrefois: { largeur: "l", profondeur: "p" },
    modules: ["preparer/plan-de-classe.js"],
    applique: "2026-12-04",
  },
  meublePlan: {
    description: "Un meuble d'un plan de classe : rotation en degrés",
    sources: { "dossier:plans": ["plans[].meubles[]"], "fichier:plan": ["plan.meubles[]"] },
    autrefois: { rotation: "r" },
    modules: ["preparer/plan-de-classe.js"],
    applique: "2026-12-04",
  },
  reglePlan: {
    description: "Une règle de placement d'un plan de classe : élève, autre élève, meuble et place imposés",
    sources: { "dossier:plans": ["plans[].regles[]"], "fichier:plan": ["plan.regles[]"] },
    autrefois: { eleve: "a", autreEleve: "b", meuble: "m", rang: "i" },
    modules: ["preparer/plan-de-classe.js"],
    applique: "2026-12-04",
  },
  creneau: {
    description:
      "Un créneau de l'emploi du temps ou d'une journée préparée : contenu de la semaine B ; lettre de la semaine " +
      "(« B ») posée sur la copie d'un créneau de semaine B, qui peut se retrouver dans une journée préparée (jamais relue)",
    sources: {
      "dossier:edt": ["jours.*[]", "variantes[].creneaux[]"],
      "dossier:cj": ["jours.*.plan[]"],
    },
    autrefois: { enSemaineB: "b", lettreSemaine: "ab" },
    modules: [
      "journee/edt-modele.js",
      "journee/edt-reglages.js",
      "preparer/edition-creneaux.js",
      "preparer/edt-grille.js",
      "preparer/edt-grille-panneau.js",
      "preparer/edt-semaine.js",
      "preparer/edt-horaires.js",
      "preparer/edt-impression.js",
    ],
    applique: "2026-12-04",
  },
  alerteImport: {
    description:
      "Une ligne à vérifier du dernier import Excel de l'emploi du temps (edt.alertes[], { f, n, m }) : feuille et " +
      "message ; n, le numéro de la ligne, est une lettre libre gardée",
    sources: { "dossier:edt": ["alertes[]"] },
    autrefois: { feuille: "f", message: "m" },
    modules: ["journee/edt-excel.js", "journee/edt-reglages.js"],
    applique: "2026-12-04",
  },
  niveauStructure: {
    description:
      "Un niveau d'un scénario de structure de l'école (preparer/structure-ecole.json) : son effectif " +
      "(abréviation de plus de deux lettres : à retirer d'ici si le code la garde ; n, le niveau, est gardé)",
    sources: { "dossier:structure": ["scenarios[].niveaux[]"] },
    autrefois: { effectif: "eff" },
    modules: ["preparer/structure-ecole.js"],
    applique: "2026-12-04",
  },
  classeStructure: {
    description:
      "Une classe d'un scénario de structure de l'école : enseignant, répartition des élèves par niveau " +
      "(abréviations de plus de deux lettres : à retirer d'ici si le code les garde)",
    sources: { "dossier:structure": ["scenarios[].classes[]"] },
    autrefois: { enseignant: "ens", repartition: "rep" },
    modules: ["preparer/structure-ecole.js"],
    applique: "2026-12-04",
  },
  ficheAtelier: {
    description: "Une fiche de l'Atelier : niveau, domaine, date de modification",
    sources: { "dossier:atelier": ["fiches[]"], "navigateur:atelier-brouillon": ["doc"] },
    autrefois: { niveau: "niv", domaine: "dom", modifiee: "modif" },
    modules: [
      "atelier/atelier-fiches.js",
      "atelier/atelier.js",
      "atelier/banque.js",
      "atelier/atelier-reglages.js",
      "atelier/atelier-historique.js",
    ],
    applique: "2026-12-04",
  },
  pageAtelier: {
    description: "Une page d'une fiche de l'Atelier : ses éléments",
    sources: { "dossier:atelier": ["fiches[].pages[]"], "navigateur:atelier-brouillon": ["doc.pages[]"] },
    autrefois: { elements: "els" },
    modules: [
      "atelier/atelier.js",
      "atelier/atelier-fiches.js",
      "atelier/atelier-ecran.js",
      "atelier/atelier-dessins.js",
      "atelier/atelier-gestes.js",
      "atelier/atelier-word.js",
    ],
    applique: "2026-12-04",
  },
  elementAtelier: {
    description: "Un élément d'une page de l'Atelier (tous types) : texte, taille, interligne, alignement, couleur…",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    autrefois: {
      texte: "t",
      taille: "pt",
      interligne: "lh",
      alignement: "al",
      morceaux: "m",
      couleur: "coul",
      italique: "ital",
      souligne: "soul",
      enNoirEtBlanc: "nb",
    },
    modules: [
      "atelier/atelier-geometrie.js",
      "atelier/atelier-dessins.js",
      "atelier/atelier-ecran.js",
      "atelier/atelier-reglages.js",
      "atelier/atelier-gestes.js",
      "atelier/atelier-fiches.js",
      "atelier/atelier-word.js",
      "atelier/texte-riche.js",
      "atelier/banque.js",
    ],
    applique: "2026-12-04",
  },
  ligneSeyes: {
    description:
      "Une ligne d'écriture d'un lignage Seyès de l'Atelier : texte modèle et style (plein, clair, pointillé)",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[].lignes[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[].lignes[]"],
    },
    autrefois: { texte: "t", style: "s" },
    modules: [
      "atelier/atelier-reglages.js",
      "atelier/atelier-dessins.js",
      "atelier/atelier-gestes.js",
      "atelier/banque.js",
    ],
    applique: "2026-12-04",
  },
  morceauTexte: {
    description: "Un morceau mis en forme d'un texte de l'Atelier : texte, gras, italique, souligné, couleur…",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[].morceaux[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[].morceaux[]"],
    },
    autrefois: {
      texte: "t",
      gras: "g",
      italique: "i",
      souligne: "s",
      couleur: "c",
      surlignage: "f",
      taille: "pt",
      police: "p",
    },
    modules: ["atelier/texte-riche.js", "atelier/atelier-word.js", "atelier/atelier-ecran.js"],
    applique: "2026-12-04",
  },
  operationAtelier: {
    description: "Une opération posée de l'Atelier : opération, nombres, taille d'une case, colonnes",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "operation" },
    autrefois: { operation: "op", premier: "a", second: "b", tailleCase: "c", colonnes: "nc" },
    modules: [
      "atelier/atelier-geometrie.js",
      "atelier/atelier-dessins.js",
      "atelier/atelier-gestes.js",
      "atelier/atelier-reglages.js",
      "atelier/atelier-ecran.js",
      "atelier/banque.js",
    ],
    applique: "2026-12-04",
  },
  materielAtelier: {
    description: "Le matériel de numération de l'Atelier : nombre de plaques, de barres et de cubes, côté d'un cube",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "materiel" },
    autrefois: { centaines: "c", dizaines: "d", unites: "u", cote: "s" },
    modules: [
      "atelier/atelier-geometrie.js",
      "atelier/atelier-dessins.js",
      "atelier/atelier-reglages.js",
      "atelier/banque.js",
    ],
    applique: "2026-12-04",
  },
  balanceAtelier: {
    description: "Une balance de l'Atelier : ce qui est écrit sur chaque plateau",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "balance" },
    autrefois: { gauche: "g", droite: "d" },
    modules: ["atelier/atelier-dessins.js", "atelier/atelier-reglages.js", "atelier/banque.js"],
    applique: "2026-12-04",
  },
  relierAtelier: {
    description: "Un exercice « relier » de l'Atelier : les deux colonnes, et si elles montrent des dessins",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "relier" },
    autrefois: { gauche: "g", droite: "d", dessinsAGauche: "gi", dessinsADroite: "di" },
    modules: [
      "atelier/atelier-geometrie.js",
      "atelier/atelier-dessins.js",
      "atelier/atelier-reglages.js",
      "atelier/banque.js",
    ],
    applique: "2026-12-04",
  },
  droiteAtelier: {
    description: "Une droite graduée de l'Atelier : le dernier nombre (« de … jusqu'à … »)",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "droite" },
    autrefois: { jusqua: "a" },
    modules: ["atelier/atelier-dessins.js", "atelier/atelier-reglages.js", "atelier/banque.js"],
    applique: "2026-12-04",
  },
  friseAtelier: {
    description: "Une frise de l'Atelier : la dernière année (« de … jusqu'à … »)",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "frise" },
    autrefois: { jusqua: "a" },
    modules: ["atelier/atelier-dessins.js", "atelier/atelier-reglages.js", "atelier/banque.js"],
    applique: "2026-12-04",
  },
  fractionAtelier: {
    description: "Une fraction de l'Atelier : parts coloriées, unités de la droite graduée",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "fraction" },
    autrefois: { partsColoriees: "k", unites: "a" },
    modules: [
      "atelier/atelier-dessins.js",
      "atelier/atelier-geometrie.js",
      "atelier/atelier-reglages.js",
      "atelier/banque.js",
    ],
    applique: "2026-12-04",
  },
  sonsAtelier: {
    description: "Des cases sons de l'Atelier : la case coloriée (0 : aucune)",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "sons" },
    autrefois: { caseColoriee: "k" },
    modules: ["atelier/atelier-dessins.js", "atelier/atelier-reglages.js", "atelier/banque.js"],
    applique: "2026-12-04",
  },

  /* ---------- Fichiers que Glacis relit lui-même ---------- */
  seanceRituels: {
    description:
      "Une séance de rituels (documents/rituels/*.rituels.json, relue par RitSeances.lire) : progression, affichage, " +
      "séries gardées",
    sources: { "fichier:seance-rituels": [""] },
    autrefois: { configuration: "cfg", affichage: "ui", verrous: "locks" },
    modules: ["rituels/seances.js"],
    applique: "2026-12-04",
  },

  /* ---------- Noms abrégés de plus de deux lettres ---------- */
  creneauDocumentsEtNiveaux: {
    description:
      "Un créneau de l'emploi du temps ou d'une journée préparée : ses documents joints, et ce qui change pour chaque " +
      "niveau en cours double ({ CE1: { titre, detail } })",
    sources: {
      "dossier:edt": ["jours.*[]", "variantes[].creneaux[]"],
      "dossier:cj": ["jours.*.plan[]"],
    },
    autrefois: { ressources: "ress", variantesParNiveau: "niv" },
    modules: [
      "journee/cahier-journal.js",
      "journee/cahier-journal-word.js",
      "journee/cours-double.js",
      "journee/edt-excel.js",
      "journee/edt-excel-export.js",
      "journee/edt-modele.js",
      "journee/rapport.js",
      "journee/rendu.js",
      "journee/visualisation.js",
      "accompagnement/assistant-conseils.js",
      "preparer/edt-grille.js",
      "preparer/edt-grille-gestes.js",
      "preparer/edt-grille-panneau.js",
      "preparer/fiches-preparation.js",
      "preparer/ressources.js",
    ],
    applique: "2026-12-13",
  },
  derouleJournee: {
    description:
      "Le déroulé de la journée (fichier du jour) : l'activité en cours, posée par les validations ; aussi l'activité " +
      "en cours gardée par l'action « valider » de l'assistant, pour la défaire",
    sources: { "dossier:jour": ["deroule"], "dossier:prefs": ["actions.journal[].donnees"] },
    autrefois: { enCours: "cur" },
    modules: ["journee/deroule.js", "journee/cahier-journal.js", "journee/rendu.js", "accompagnement/demonstration.js"],
    applique: "2026-12-13",
  },
  numeroAtelier: {
    description: "Un élément Texte ou Consigne de l'Atelier : le numéro de la consigne (0 : sans numéro)",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    autrefois: { numero: "num" },
    modules: [
      "atelier/atelier-geometrie.js",
      "atelier/atelier-ecran.js",
      "atelier/atelier-gestes.js",
      "atelier/atelier-word.js",
    ],
    applique: "2026-12-13",
  },
  tableauAtelier: {
    description: "Un tableau de l'Atelier : nombre de colonnes, largeur de la première colonne",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "tableau" },
    autrefois: { colonnes: "cols", largeurPremiereColonne: "col1" },
    modules: [
      "atelier/atelier-geometrie.js",
      "atelier/atelier-ecran.js",
      "atelier/atelier-gestes.js",
      "atelier/banque.js",
    ],
    applique: "2026-12-13",
  },
  numerationAtelier: {
    description: "Un tableau de numération de l'Atelier : les rangs affichés (« cdu », « mcdu »)",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "numeration" },
    autrefois: { rangs: "cols" },
    modules: ["atelier/atelier-geometrie.js", "atelier/atelier-dessins.js", "atelier/banque.js"],
    applique: "2026-12-13",
  },
  resultatOperationAtelier: {
    description: "Une opération posée de l'Atelier : afficher ou non le résultat",
    sources: {
      "dossier:atelier": ["fiches[].pages[].elements[]"],
      "navigateur:atelier-brouillon": ["doc.pages[].elements[]"],
    },
    quand: { type: "operation" },
    autrefois: { avecResultat: "res" },
    modules: ["atelier/atelier-geometrie.js", "atelier/atelier-reglages.js", "atelier/banque.js"],
    applique: "2026-12-13",
  },
  elementTableau: {
    description: "Un élément posé sur un tableau (étiquette, texte, bulle) : le texte écrit",
    sources: {
      "dossier:prefs": ["tableau.blanc.elements[]", "tableau.lignesEl.elements[]"],
      "fichier:seance-tableau": ["prefs.blanc.elements[]", "prefs.lignesEl.elements[]"],
    },
    autrefois: { texte: "txt" },
    modules: ["tableaux/blanc-elements.js", "tableaux/blanc-bulles.js", "tableaux/banque-images.js"],
    applique: "2026-12-13",
  },
  reglagesOperationsTableau: {
    description:
      "Les réglages du tableau des opérations posées : opération affichée, décimales des nombres tirés, chiffres " +
      "après la virgule du quotient, explication et illustration montrées",
    sources: {
      "dossier:prefs": ["tableau.ops", "tableau.ops.liste[]"],
      "fichier:seance-tableau": ["prefs.ops", "prefs.ops.liste[]"],
    },
    autrefois: {
      operationChoisie: "sel",
      decimales: "dec",
      decimalesDuQuotient: "prec",
      avecExplication: "explic",
      avecIllustration: "illus",
    },
    modules: ["tableaux/operations.js"],
    applique: "2026-12-13",
  },
  sourcesDesNombresRituels: {
    description:
      "Les réglages des rituels du nombre et de la fleur : d'où vient le nombre (proposé, choisi, jours d'école) et " +
      "le nombre choisi ; aussi ceux gardés pour chaque niveau et période, et ceux d'avant la progression",
    sources: {
      "dossier:prefs": ["rituels", "rituels.progressionReglages.*", "rituels.progressionAvant"],
      "fichier:seance-rituels": ["reglages"],
    },
    autrefois: {
      sourceDuNombre: "nbSource",
      nombreChoisi: "nbChoisi",
      sourceDeLaFleur: "flSource",
      nombreChoisiPourLaFleur: "flChoisi",
    },
    modules: [
      "rituels/rituel-nombre.js",
      "rituels/fleur-des-nombres.js",
      "rituels/organisation.js",
      "rituels/progression.js",
      "rituels/seances.js",
    ],
    applique: "2026-12-13",
  },
  reglagesFlash: {
    description:
      "Les réglages du Flash Maths : les représentations montrées (« de », « doigts », « collection »…) ; aussi " +
      "ceux gardés pour chaque niveau et période, et ceux d'avant la progression",
    sources: {
      "dossier:prefs": ["rituels.flash", "rituels.progressionReglages.*.flash", "rituels.progressionAvant.flash"],
      "fichier:seance-rituels": ["reglages.flash"],
    },
    autrefois: { representations: "reps" },
    modules: ["rituels/rituels.js", "rituels/problemes.js", "rituels/progression.js", "rituels/seances.js"],
    applique: "2026-12-13",
  },
  scenarioStructure: {
    description: "Un scénario de structure de l'école : les réglages de génération des classes",
    sources: { "dossier:structure": ["scenarios[]"] },
    autrefois: { generation: "gen" },
    modules: ["preparer/structure-ecole.js"],
    applique: "2026-12-13",
  },
  generationStructure: {
    description: "Les réglages de génération des classes d'un scénario : combien de classes de chaque sorte",
    sources: { "dossier:structure": ["scenarios[].generation", "scenarios[].gen"] },
    autrefois: { classesVoulues: "nbVoulus" },
    modules: ["preparer/structure-ecole.js"],
    applique: "2026-12-13",
  },
  livretScolaire: {
    description: "Les informations du livret scolaire (LSU) : nombre de périodes, direction, enseignant",
    sources: { "dossier:resultats": ["lsu"] },
    autrefois: { nombrePeriodes: "nbPer", direction: "dir", enseignant: "ens" },
    modules: ["resultats/appreciations.js", "resultats/resultats.js"],
    applique: "2026-12-13",
  },
};

export { NOMS_DES_FORMATS };
