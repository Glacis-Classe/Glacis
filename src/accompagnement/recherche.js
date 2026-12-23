/* =====================================================================
   RECHERCHE COMMUNE (audit de l'assistant, 12 novembre 2026)
   Un seul moteur pour Explorer (applis, outils, sites, documents) et pour l'assistant (« où est le plan de classe ? »).
   · Recherche.rang(it, mots) : la règle « mot par mot » d'Explorer (lot A du 10 novembre 2026), inchangée.
   · Recherche.declarer({id, nom, elements()}) : une source rend des éléments {cle, nom, desc, mots?, icone, prive?, ouvrir()}.
     « prive » : pas en remplacement. « icone » : un nom de pictogramme (IC). Les sources lisent les registres qui existent
     déjà (Preparer.OUTILS, TYPES_TAB, RubriquesReglages.LISTE, OUTILS, Actions.liste…) : rien n'est recopié.
   · Recherche.chercher(q, {max}) : synchrone et léger (aucune lecture du dossier) ; les documents restent dans Explorer.
   =====================================================================
   Couche : haut (accompagnement/). Emploie les registres qu'elle lit (TYPES_TAB, Preparer.OUTILS, RubriquesReglages,
     OUTILS…), les écrans qu'elle ouvre et le socle ; employée par le moteur des tutoriels et Explorer ; l'assistant y déclare
     sa source « actions ».
   Données : aucune ; ne lit pas le dossier (les documents restent dans Explorer).
   Accroches : signale « recherche:… » quand une source échoue ; déclare le geste « reglages » du socle
     (Application.declarer). */
import { ouvrirRubriqueReglages, RubriquesReglages } from "./reglages.js";
import { Applis, motsRecherche, rangRecherche } from "../applis/applis.js";
import { Application } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { EDITION } from "../coeur/edition.js";
import { ouvrirLien } from "../coeur/liens-barre.js";
import { ONG_IC } from "../coeur/onglets.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { pleinEcran } from "../coeur/son-et-ecran.js";
import { montrerJournee, vue } from "../coeur/vues.js";
import { Docs } from "../documents/documents.js";
import { Cantine } from "../eleves/cantine.js";
import { PanneauAppel } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Rappels } from "../entete/rappels.js";
import { JourneeFaites } from "../journee/journee-faites.js";
import { Rapport } from "../journee/rapport.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { Outils, OUTILS } from "../outils/outils.js";
import { Preparer } from "../preparer/preparer.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { Resultats } from "../resultats/resultats.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { Tableau, TYPES_TAB } from "../tableaux/tableaux.js";

/** Un résultat de recherche : de quoi l'afficher et l'ouvrir ; la recherche y ajoute le nom de sa source et son rang.
 *  @typedef {{cle: string, nom: string, desc?: string, icone?: string, mots?: string, prive?: boolean,
 *    ouvrir: () => unknown, source?: string, rang?: number}} ElementDeRecherche */
/** Un outil personnel de l'enseignant. @typedef {{id: string, nom: string, desc?: string, icone: string}} OutilPersonnel */
/** Une source de recherche. @typedef {{id: string, nom?: string, elements: () => ElementDeRecherche[]}} SourceDeRecherche */
/** Ce que reçoit chaque morceau de la source « ecrans » pour ajouter un écran. @typedef {(cle: string, nom: string, desc: string,
 *  icone: string, ouvrir: () => unknown, options?: {mots?: string, prive?: boolean}) => number} AjouterUnEcran */
/** Les membres de la recherche commune. @typedef {{sources: SourceDeRecherche[], declarer: (source: SourceDeRecherche) => void,
 *  mots: (requete: string) => string[], rang: (element: ElementDeRecherche, mots: string[]) => number,
 *  restreint: () => boolean, chercher: (requete: string, options?: {max?: number}) => ElementDeRecherche[],
 *  reglages: (id: string) => void}} MembresDeLaRecherche */

/** La recherche commune : declarer une source, chercher(q, {max}), rang (règle mot par mot), reglages (ouvrir une rubrique).
 *  @type {MembresDeLaRecherche & ThisType<MembresDeLaRecherche>} */
const Recherche = {
  sources: [],
  /** Inscrit une source de recherche (elle doit avoir un id et une fonction elements()). */
  declarer(source) {
    if (!source?.id || typeof source.elements !== "function")
      throw new Error("Source de recherche mal déclarée : " + (source?.id || "?"));
    if (this.sources.some(autreSource => autreSource.id === source.id))
      throw new Error("Source de recherche déclarée deux fois : " + source.id);
    this.sources.push({ nom: "", ...source });
  },
  /* la règle « mot par mot » d'Explorer (applis/applis.js, rangée là) */
  mots(requete) {
    return motsRecherche(requete);
  },
  rang(element, mots) {
    return rangRecherche(element, mots);
  },
  restreint() {
    return EDITION === "remplacant" || Remplacant.actif;
  },
  /** Cherche dans toutes les sources : les éléments qui correspondent à tous les mots, du mieux classé au moins
   *  bien, sans doublon. */
  chercher(requete, { max = 8 } = {}) {
    const mots = this.mots(requete),
      /** @type {ElementDeRecherche[]} */
      out = [];
    if (!mots.length) return out;
    const remp = this.restreint();
    for (const source of this.sources) {
      /** @type {ElementDeRecherche[]} */
      let trouves = [];
      try {
        trouves = source.elements() || [];
      } catch (e) {
        Crochets.signaler("recherche:" + source.id, e);
      }
      for (const element of trouves) {
        if (remp && element.prive) continue;
        const rangElement = this.rang(element, mots);
        if (rangElement >= 0) out.push({ ...element, source: source.nom, rang: rangElement });
      }
    }
    out.sort((premier, second) => /** @type {number} */ (premier.rang) - /** @type {number} */ (second.rang)); // tri stable : à rang égal, l'ordre des sources puis celui des éléments
    const vus = new Set();
    return out.filter(element => (vus.has(element.cle) ? false : vus.add(element.cle))).slice(0, max);
  },
  /* ouvrir les Réglages sur une rubrique */
  /** Les Réglages ouverts sur une rubrique (geste « montrerReglages » du socle, conseils de l'assistant). @param {string} id */
  reglages(id) {
    ouvrirRubriqueReglages(id);
  },
};

/* La source « ecrans » en quatre morceaux (une seule fonction de 154 lignes sinon), dans l'ordre des résultats :
   ajouterEcran(cle, nom, desc, icone, ouvrir, options) ajoute un écran. */
/* l'Accueil, Explorer, chaque tableau et chaque rituel */
/** @param {AjouterUnEcran} ajouterEcran */
function rechercheEcransVues(ajouterEcran) {
  ajouterEcran("accueil", "Accueil", "La journée, les widgets, l’activité en cours", "maison", () => montrerJournee(), {
    mots: "journee programme widgets",
  });
  ajouterEcran("explorer", "Explorer", "Outils, sites et documents réunis", "applis", () => Applis.ouvrir(), {
    mots: "applis store lanceur",
  });
  for (const [k, n] of Object.entries({ ...TYPES_TAB, lecture: "Lecture" }))
    ajouterEcran(
      "tab:" + k,
      n,
      k === "lecture" ? "Tableaux · texte en syllabes de couleur, fluence" : "Tableaux",
      /** @type {Object<string, string>} */ (ONG_IC)[k] || "tableau",
      () => Tableau.ouvrir(k),
      { mots: "tableau" }
    );
  for (const [k, n, motsCles] of [
    ["calcul", "Calcul mental", "fluence"],
    ["flash", "Flash Maths", "nombres"],
    ["nombre", "Explorer un nombre", "fleur cartes"],
    ["lecture", "Lecture flash", "mots outils"],
    ["mot", "Mot et phrase du jour", "cursive"],
    ["pb", "Problèmes", "probleme enonce"],
  ])
    ajouterEcran(
      "rit:" + k,
      n,
      "Rituels",
      /** @type {Object<string, string>} */ (ONG_IC)[k] || "rituel",
      () => Rituels.ouvrir(k),
      {
        mots: "rituel " + motsCles,
      }
    );
}
/* Préparer (le jour, la semaine, l'emploi du temps, les fiches, chaque outil affiché) et les Résultats */
/** @param {AjouterUnEcran} ajouterEcran */
function rechercheEcransPreparer(ajouterEcran) {
  /** Fabrique le geste qui ouvre les Résultats sur une vue donnée. */
  /** @param {string} nomVue */
  const ouvrirLaVue = nomVue => async () => {
    await Resultats.ouvrir();
    if (vue === "res" && Resultats.vue !== nomVue) {
      Resultats.choisirVue(nomVue);
      Resultats.rendre();
    }
  };
  ajouterEcran(
    "prep:jour",
    "Préparer le jour",
    "Préparer · séance du jour, matériel, documents joints, bilan",
    "cahierJ",
    () => Preparer.ouvrir("jour"),
    { prive: true, mots: "cahier journal preparation reports" }
  );
  ajouterEcran(
    "prep:semaine",
    "Préparer la semaine",
    "Préparer · déplacer, copier, cahier journal Word",
    "calendrier",
    () => Preparer.ouvrir("semaine"),
    { prive: true, mots: "cahier journal word" }
  );
  ajouterEcran(
    "prep:type",
    "Emploi du temps",
    "Préparer · semaine type, périodes particulières, volume horaire, Excel",
    "calendrier",
    () => Preparer.ouvrir("type"),
    { prive: true, mots: "edt horaires piscine" }
  );
  ajouterEcran(
    "prep:fiches",
    "Fiches de préparation",
    "Préparer · objectif, matériel, phases et consignes d’une séance",
    "fichePrep",
    () => Preparer.ouvrir("fiches"),
    { prive: true, mots: "fiche seance" }
  );
  const masques = Prefs.lire().preparerMasques || []; // un outil décoché dans « Outils affichés » ne s'ouvre pas
  for (const [k, outil] of Object.entries(Preparer.OUTILS))
    if (k !== "journee" && !masques.includes(k))
      ajouterEcran("prep:" + k, outil.nom, "Préparer · " + outil.aide, outil.icone, () => Preparer.ouvrir(k), {
        prive: true,
        mots: "fiche imprimer",
      });
  // les trois vues des Résultats, protégées par le code
  for (const [nomVue, titre, aide, icone, mots] of [
    ["saisie", "Résultats : saisie", "Compétences et évaluations (code)", "resultats", "evaluation competences notes"],
    ["appr", "Résultats : appréciations", "Appréciations et livret scolaire (code)", "bulle", "lsu livret bulletin"],
    ["bilan", "Résultats : bilan", "Bilans de la classe, groupes de besoin (code)", "resultats", "groupes besoin"],
  ])
    ajouterEcran("res:" + nomVue, titre, aide, icone, ouvrirLaVue(nomVue), { prive: true, mots });
}
/* la classe : appel, cantine, élèves, rappels, documents, rapports */
/** @param {AjouterUnEcran} ajouterEcran */
function rechercheEcransClasse(ajouterEcran) {
  // appel et cantine : données de la classe, donc cachés en remplacement (« prive »)
  ajouterEcran(
    "appel",
    "Appel",
    "Élèves · absences, retards, absences prévues",
    "eleves",
    () => {
      const panneau = $("#panneau-appel");
      if (panneau) Panneaux.devant(panneau);
      else PanneauAppel.ouvrir();
    },
    { prive: true, mots: "absent present retard registre" }
  );
  ajouterEcran(
    "cantine",
    "Cantine",
    "Appel de la cantine, inscriptions à l’avance, historique",
    "repas",
    () => Cantine.ouvrir(),
    {
      prive: true,
      mots: "repas inscrire",
    }
  );
  // tirage, groupes, métiers, rappels et documents : sans « prive », ils restent trouvables en remplacement
  ajouterEcran("tirage", "Tirage au sort", "Élèves · chacun passe une fois", "de", () => Tirage.ouvrir("tirage"), {
    mots: "eleves hasard",
  });
  ajouterEcran(
    "groupes",
    "Groupes",
    "Élèves · répartition au hasard, règles",
    "groupe",
    () => Tirage.ouvrir("groupes"),
    {
      mots: "eleves equipes",
    }
  );
  ajouterEcran(
    "metiers",
    "Métiers",
    "Élèves · responsabilités de la semaine",
    "groupe",
    () => Tirage.ouvrir("metiers"),
    {
      mots: "eleves responsabilites roles",
    }
  );
  ajouterEcran("rappels", "Rappels", "Alarmes et notes", "cloche", () => Rappels.ouvrir(), {
    mots: "alarme note pense bete",
  });
  ajouterEcran(
    "documents",
    "Documents",
    "PDF, Word et images du dossier de la classe",
    "dossier",
    () => Docs.ouvrirPanneau(),
    {
      mots: "fichiers pdf word",
    }
  );
  // les rapports du jour et de la semaine : réservés à la classe
  ajouterEcran(
    "rapport-jour",
    "Rapport du jour",
    "Ce qui a été fait aujourd’hui (code)",
    "fichier",
    () => JourneeFaites.ouvrir(),
    { prive: true, mots: "bilan" }
  );
  ajouterEcran(
    "rapport-semaine",
    "Rapport de la semaine",
    "Les jours de la semaine, ce qui est à reprendre (code)",
    "fichier",
    () => Rapport.ouvrir(),
    { prive: true, mots: "bilan" }
  );
}
/* chaque rubrique des Réglages, puis le plein écran */
/** @param {AjouterUnEcran} ajouterEcran */
function rechercheEcransReglages(ajouterEcran) {
  for (const rubrique of RubriquesReglages.LISTE)
    ajouterEcran(
      "rg:" + rubrique.id,
      "Réglages : " + rubrique.nom,
      rubrique.h.join(", "),
      rubrique.icone,
      () => Recherche.reglages(rubrique.id),
      {
        prive: true,
        mots:
          {
            apparence: "theme couleurs leger contraste tbi eni tactile stylet ecrire encre",
            classe: "eleves niveaux cours double",
            dossier: "sauvegarde restaurer nuage cle usb",
            code: "mot de passe verrou",
            systeme: "version mise a jour",
            aide: "visite tutoriel clavier",
            remplacant: "notice",
            sites: "liens internet",
          }[rubrique.id] || "",
      }
    );
  ajouterEcran("plein-ecran", "Plein écran", "Agrandir Glacis sur tout l’écran", "pleinEcran", () => pleinEcran(), {
    mots: "ecran",
  });
}
/* ---------- les écrans et les fenêtres de Glacis ---------- */
Recherche.declarer({
  id: "ecrans",
  nom: "Écran",
  /** Les écrans et fenêtres de Glacis que la recherche sait ouvrir. */
  elements() {
    /** @type {ElementDeRecherche[]} */
    const liste = [],
      /** @type {AjouterUnEcran} */
      ajouterEcran = (cle, nom, desc, icone, ouvrir, options = {}) =>
        liste.push({ cle: "e:" + cle, nom, desc, icone, ouvrir, ...options });
    rechercheEcransVues(ajouterEcran);
    rechercheEcransPreparer(ajouterEcran);
    rechercheEcransClasse(ajouterEcran);
    rechercheEcransReglages(ajouterEcran);
    return liste;
  },
});
/* ---------- les outils (les mêmes que la grille des Outils et qu'Explorer), puis les sites enregistrés ---------- */
Recherche.declarer({
  id: "outils",
  nom: "Outil",
  /** Les outils de la boîte à outils (hors outils masqués), puis les outils personnels. */
  elements() {
    const masques = Outils.masques();
    return [
      ...OUTILS.filter(outil => !masques.includes(outil.id)).map(outil => ({
        cle: "o:" + outil.id,
        nom: outil.nom,
        desc: outil.desc,
        icone: outil.icone,
        ouvrir: () => outil.ouvrir(),
      })),
      ...OutilsPerso.liste()
        .filter(/** @param {OutilPersonnel} outil */ outil => !masques.includes("p:" + outil.id))
        .map(
          /** @param {OutilPersonnel} outil */ outil => ({
            cle: "p:" + outil.id,
            nom: outil.nom,
            desc: outil.desc || "Outil personnel",
            icone: outil.icone,
            ouvrir: () => OutilsPerso.ouvrir(outil.id),
          })
        ),
    ];
  },
});
Recherche.declarer({
  id: "sites",
  nom: "Site",
  /** Les sites enregistrés par l'enseignant. */
  elements() {
    return (Prefs.lire().liens || [])
      .filter(site => site?.url)
      .map(site => ({
        cle: "s:" + site.url,
        nom: site.nom || site.url,
        desc: site.url,
        icone: "globe",
        ouvrir: () => ouvrirLien(site),
      }));
  },
});

/* Réglages ouverts sur une rubrique : le geste « montrerReglages » du socle (coeur/application.js) */
Application.declarer({ reglages: /** @param {string} id */ id => Recherche.reglages(id) });

export { Recherche };
