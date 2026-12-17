/* Séances : les six onglets du niveau affiché, leurs réglages et leurs tirages.
   Fichiers indépendants des journées et du suivi pédagogique de la classe.
   Couche : fonctions (rituels/).
   Données : écrit et lit une séance par fichier (documents/rituels/<nom>.rituels.json, indépendants des journées) ; lit et écrit les préférences des rituels (ritPrefs, ritRegler).
   Accroches : écoute « rituels:rendu » (redessine la barre des séances). « Joindre › Séance » (journee/seances-liees.js) lit ses séances (liste, retrouver, ouvrir).
   Pourquoi ainsi : valider, restaurer et rendre sont coupés en étapes : la validation garde l'ordre d'origine, donc le même premier message d'erreur. */
import { AccesRapides } from "../coeur/acces-rapides.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { coursDouble, jour, NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { RitCartes } from "./cartes-des-rituels.js";
import { FLR_PETALES, RitFleur } from "./fleur-des-nombres.js";
import { RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RitOrganisation } from "./organisation.js";
import { Probleme } from "./problemes.js";
import { Profils } from "./profils-niveaux.js";
import { RIT_CALCULS, RIT_PROBLEMES } from "./progression-banque.js";
import { RitProgression } from "./progression.js";
import { RitCalcul } from "./rituel-calcul.js";
import { RitFluence } from "./rituel-fluence.js";
import { RitLecture } from "./rituel-lecture.js";
import { ecrireMotDuJour } from "./rituel-mot.js";
import { RitNombre } from "./rituel-nombre.js";
import { PALIERS, ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { RITUELS } from "./rituels-registre.js";
import { REPS, ritMasquer, ritPrefs, ritRegler, ritRemplacer } from "./rituels.js";
import { groupeSeances, itemSeance, PAGES_COUL } from "../tableaux/pages-enregistrees.js";

/** Le bouton à viser après une touche de la liste des séances : le premier (Début), le dernier (Fin), ou le suivant ou le précédent en bouclant.
 *  @param {string} touche @param {number} indice le bouton actuel @param {number} nombre @returns {number} */
const indiceApresTouche = (touche, indice, nombre) => {
  if (touche === "Home") return 0;
  if (touche === "End") return nombre - 1;
  return (indice + (touche === "ArrowDown" ? 1 : -1) + nombre) % nombre;
};
/* un objet simple (ni liste ni null), comme on en attend d'une séance enregistrée */
const estObjet = x => x && typeof x === "object" && !Array.isArray(x);

/* Contrôles d'une séance lue dans un fichier : un tableau de [message, test], le premier test vrai lève son message.
   L'ordre des contrôles est celui d'origine, donc le même premier message d'erreur. */
/* lève le message du premier test vrai */
const controler = (serie, controles) => {
  for (const [message, invalide] of controles) if (invalide(serie)) throw new Error(message);
};
/* une carte : une question et sa réponse */
const estCarte = serie =>
  estObjet(serie) && typeof serie.question === "string" && ["string", "number"].includes(typeof serie.reponse);
/* un nombre gardé (n, et décimales facultatives) mal formé */
const nombreInvalide = serie =>
  !estObjet(serie) ||
  !Number.isFinite(serie.n) ||
  serie.n < 0 ||
  serie.n > 999999999 ||
  (serie.decimales !== undefined && (!Number.isInteger(serie.decimales) || serie.decimales < 0 || serie.decimales > 3));
/* les réglages Flash : bornes cohérentes et représentations connues */
const flashInvalide = flash =>
  !estObjet(flash) ||
  !Number.isFinite(flash.min) ||
  !Number.isFinite(flash.max) ||
  flash.min < 0 ||
  flash.max < flash.min ||
  flash.max > 999999999 ||
  !Array.isArray(flash.representations) ||
  !flash.representations.length ||
  flash.representations.some(reponse => !REPS[reponse]);
/* la carte Flash en cours : nombre, phase, série et rang */
const carteFlashInvalide = flash =>
  !estObjet(flash) ||
  (flash.n !== null && (!Number.isFinite(flash.n) || !REPS[flash.representation])) ||
  !["vide", "montre", "cache", "reponse", "fin"].includes(flash.phase) ||
  (flash.serie !== undefined &&
    (!Array.isArray(flash.serie) ||
      flash.serie.some(etape => !estObjet(etape) || !Number.isFinite(etape.n) || !REPS[etape.representation]))) ||
  (flash.rangCarte !== undefined && !Number.isInteger(flash.rangCarte));
/* l'affichage de la séance : cartes vues et fleur */
const affichageInvalide = affichage =>
  !estObjet(affichage) ||
  (affichage.cartes && (!estObjet(affichage.cartes) || !Array.isArray(affichage.cartes.vus))) ||
  (affichage.fleur &&
    (!estObjet(affichage.fleur) || !Array.isArray(affichage.fleur.vus) || !Array.isArray(affichage.fleur.ordre)));

/* le format, le niveau, la progression et les rituels montrés */
const CONTROLES_ENTETE = [
  [
    "Séance incompatible ou incomplète.",
    seance =>
      !estObjet(seance) ||
      seance.format !== "ma-classe-rituels" ||
      seance.version !== 1 ||
      !NIVEAUX.includes(seance.niveau) ||
      !estObjet(seance.configuration) ||
      ![1, 2, 3, 4, 5].includes(seance.configuration.periode) ||
      !estObjet(seance.reglages) ||
      !estObjet(seance.series) ||
      !estObjet(seance.verrous) ||
      !Array.isArray(seance.visibles) ||
      !seance.visibles.length ||
      seance.visibles.some(id => !RITUELS.some(rituel => rituel.id === id)),
  ],
  [
    "Réglages de progression invalides.",
    seance =>
      !["apprendre", "entrainer", "revoir"].includes(seance.configuration.mode) ||
      !Array.isArray(seance.configuration.tables) ||
      !seance.configuration.tables.length ||
      seance.configuration.tables.some(table => !Number.isInteger(table) || table < 2 || table > 10),
  ],
  [
    "Palier invalide.",
    seance => seance.reglages.palier && !PALIERS.some(palier => palier[0] === seance.reglages.palier),
  ],
  [
    "Objectif inconnu.",
    seance =>
      Object.values(seance.configuration.objectifsParPeriode || {}).some(objectifs =>
        Object.entries(objectifs).some(([dom, id]) => !{ calcul: RIT_CALCULS, problemes: RIT_PROBLEMES }[dom]?.[id])
      ),
  ],
];
/* les séries gardées (cartes, nombres, problème, mots) : chaque série connue a son test ; null = pas de série */
/** Pour chaque série, la fonction qui la dit mal formée et le message d'erreur. @type {Map<string, [function(*): boolean, string]>} */
const SERIES_INVALIDES = new Map([
  [
    "calcul",
    [
      serie =>
        !estObjet(serie) || !Array.isArray(serie.cartes) || !serie.cartes.every(estCarte) || !estCarte(serie.exemple),
      "Calculs incomplets.",
    ],
  ],
  ["fluence", [serie => !Array.isArray(serie) || !serie.every(estCarte), "Série incomplète."]],
  ["nombre", [nombreInvalide, "Nombre invalide."]],
  ["fleur", [nombreInvalide, "Nombre invalide."]],
  [
    "pb",
    [
      serie => !estObjet(serie) || typeof serie.texte !== "string" || typeof serie.reponse !== "string",
      "Problème incomplet.",
    ],
  ],
  [
    "lecture",
    [
      serie => !estObjet(serie) || !Array.isArray(serie.mots) || serie.mots.some(mot => typeof mot !== "string"),
      "Liste de mots invalide.",
    ],
  ],
]);
/* lève l'erreur de la première série inconnue ou mal formée */
const controlerSeries = series => {
  for (const [id, serie] of Object.entries(series)) {
    if (!SERIES_INVALIDES.has(id)) throw new Error("Rituel inconnu.");
    const [invalide, message] = SERIES_INVALIDES.get(id);
    if (serie !== null && invalide(serie)) throw new Error(message);
  }
};
/* la présence des séries pour les rituels montrés */
const MANQUANTS = new Map([
  ["calcul", series => !("calcul" in series) || !Array.isArray(series.fluence)],
  ["nombre", series => !series.nombre || !series.fleur],
  ["pb", series => !("pb" in series)],
  ["lecture", series => !series.lecture],
]);
/* les réglages des rituels : Flash (obligatoire), sources du nombre, mots, sons, listes de lecture, pétales */
const CONTROLES_REGLAGES = [
  ["Réglages Flash invalides.", reglages => flashInvalide(reglages.flash)],
  [
    "Source du nombre invalide.",
    reglages =>
      ["sourceDuNombre", "sourceDeLaFleur"].some(
        cle => reglages[cle] !== undefined && !["auto", "choisi", "jours"].includes(reglages[cle])
      ),
  ],
  [
    "Texte de réglage invalide.",
    reglages =>
      ["nombreChoisi", "nombreChoisiPourLaFleur", "motsOutils"].some(
        cle => reglages[cle] !== undefined && !["string", "number"].includes(typeof reglages[cle])
      ),
  ],
  [
    "Liste de sons invalide.",
    reglages =>
      reglages.sonsVus !== undefined &&
      (!Array.isArray(reglages.sonsVus) || reglages.sonsVus.some(sonsVu => typeof sonsVu !== "string")),
  ],
  [
    "Liste de lecture invalide.",
    reglages =>
      reglages.lfListes !== undefined &&
      (!estObjet(reglages.lfListes) || Object.values(reglages.lfListes).some(serie => typeof serie !== "string")),
  ],
  [
    "Pétales invalides.",
    reglages =>
      reglages.flOff !== undefined &&
      (!estObjet(reglages.flOff) ||
        Object.values(reglages.flOff).some(serie => !Array.isArray(serie) || serie.some(cle => !FLR_PETALES[cle]))),
  ],
];
/* l'affichage de la séance (cartes vues, fleur), la carte Flash, le mot et la phrase du jour */
const CONTROLES_AFFICHAGE = [
  ["Affichage de séance invalide.", seance => seance.affichage && affichageInvalide(seance.affichage)],
  ["Carte Flash invalide.", seance => carteFlashInvalide(seance.flash)],
  [
    "Mot ou phrase invalide.",
    seance =>
      !estObjet(seance.mot) ||
      ["mot", "phrase"].some(cle => seance.mot[cle] !== undefined && typeof seance.mot[cle] !== "string"),
  ],
];

/** Les séances des rituels : les six onglets du niveau affiché, enregistrer, ouvrir, lister (liste, retrouver, ouvrir : lues par « Joindre › Séance », journee/seances-liees.js). */
const RitSeances = {
  // les réglages des rituels gardés dans une séance
  champs: (
    "onglet palier flash verifier sonsVus motsOutils lfListes sourceDuNombre nombreChoisi " +
    "sourceDeLaFleur nombreChoisiPourLaFleur flCoeur flOff"
  ).split(" "),
  liste() {
    return Prefs.lire().rituelSeances || [];
  },
  ecrireListe(liste) {
    Prefs.ecrire({ rituelSeances: liste });
  },
  /** Le chemin du fichier d'une séance dans le dossier des rituels. */
  chemin(fichier) {
    if (typeof fichier !== "string" || !/^[-\w]+\.rituels\.json$/.test(fichier))
      throw new Error("Nom de fichier invalide.");
    return "documents/rituels/" + fichier;
  },
  copie(x) {
    return x == null ? x : JSON.parse(JSON.stringify(x));
  },
  /* Générer les onglets non encore visités sans monter de vue ni lancer de chrono. */
  preparer() {
    const visibles = Rituels.liste().map(rituel => rituel.id),
      series = {},
      verrous = {};
    // pour chaque rituel affiché, la série en mémoire est reprise, ou tirée si elle manque, pour être enregistrée avec la séance
    if (visibles.includes("calcul")) {
      series.calcul = RitCalcul.preparer();
      series.fluence = RitFluence.preparer();
    }
    if (visibles.includes("nombre")) Object.assign(series, this.preparerNombre());
    if (visibles.includes("pb")) {
      // le problème en mémoire, sinon un nouveau tiré parmi les objectifs possibles, sans changer le rituel Problèmes
      const ids = RitProgression.candidats("problemes");
      series.pb = ids.length ? Probleme.problemeGardeHorsAffichage(ids) : null;
    }
    if (visibles.includes("lecture")) series.lecture = this.preparerLecture();
    for (const id of Object.keys(series)) verrous[id] = RitMemo.verrou(id) || null;
    return { visibles, series, verrous };
  },
  /* le nombre et la fleur partagent le même nombre : celui de la vue affichée est tiré, l'autre le reprend s'il n'en a pas */
  preparerNombre() {
    const premier = RitOrganisation.vueNombre() === "fleur" ? "fleur" : "nombre",
      second = premier === "fleur" ? "nombre" : "fleur";
    const choisi = premier === "fleur" ? RitFleur.preparer() : RitNombre.preparer();
    if (!RitOrganisation.nombre(second)) {
      const decimales = choisi.decimales ?? Math.min(3, (String(choisi.n).split(".")[1] || "").length);
      RitMemo.poser(second, RitOrganisation.cleNombre(second), { ...choisi, decimales });
    }
    return { nombre: RitNombre.preparer(), fleur: RitFleur.preparer() };
  },
  /* la liste de mots : celle déjà verrouillée, sinon celle affichée, sinon une liste mélangée */
  preparerLecture() {
    const cle = RitLecture.cleListe(),
      verrou = RitMemo.verrou("lecture");
    const lecture = verrou?.data || {
      mots: RitLecture.cle === cle ? [...RitLecture.mots] : [...RitLecture.liste()].sort(() => Math.random() - 0.5),
    };
    RitMemo.poser("lecture", cle, lecture);
    return lecture;
  },
  /** Les données à enregistrer dans une séance : les réglages des rituels et ce qui est affiché. */
  donnees() {
    // d'abord ranger dans la progression les réglages de la période en cours
    RitProgression.sauvegarder();
    const prefs = ritPrefs(),
      configuration = this.copie(RitProgression.config());
    // la séance n'emporte ni les bilans collectifs ni les objectifs déjà enseignés
    delete configuration.bilans;
    delete configuration.enseignes;
    // ce qui est affiché à l'instant : onglet, cartes retournées et chrono, fleur, problème, lecture
    const affichage = {
      onglet: prefs.onglet,
      cartes: RitCartes.etatSerie
        ? {
            vus: [...RitCartes.etatSerie.vus],
            chrono: RitCartes.etatSerie.chrono
              ? {
                  reste: RitCartes.etatSerie.chrono.fin
                    ? Math.max(0, (RitCartes.etatSerie.chrono.fin - Date.now()) / 1000)
                    : RitCartes.etatSerie.chrono.reste,
                }
              : null,
          }
        : null,
      fleur: { vus: [...RitFleur.vus], ordre: RitFleur.ordre || [] },
      problemes: { phase: Probleme.phase, aides: Probleme.aides || {} },
      lecture: { i: RitLecture.i, phase: RitLecture.phase },
    };
    return this.copie({
      format: "ma-classe-rituels",
      version: 1,
      date: maintenant().toISOString(),
      niveau: ritNiveau(),
      configuration: configuration,
      reglages: Object.fromEntries(
        this.champs.filter(champ => prefs[champ] !== undefined).map(champ => [champ, prefs[champ]])
      ),
      ...this.preparer(),
      flash: {
        n: Rituels.flash.n,
        representation: Rituels.flash.representation,
        phase: Rituels.flash.phase,
        cartesMontrees: Rituels.flash.cartesMontrees,
        serie: this.copie(Rituels.flash.serie || []),
        rangCarte: Rituels.flash.rangCarte ?? -1,
      },
      mot: jour().rituel || { mot: "", phrase: "" },
      affichage: affichage,
    });
  },
  /* « Mon rituel de Maths » et « Mon rituel de Français » ont été retirés de l'appli :
     dans une ancienne séance, leur partie est simplement ignorée */
  sansRetires(donnees) {
    const retires = ["p2maths", "fr2"],
      objet = estObjet;
    if (!objet(donnees)) return donnees;
    if (Array.isArray(donnees.visibles)) {
      const visibles = donnees.visibles.filter(id => !retires.includes(id));
      if (!visibles.length && donnees.visibles.length)
        throw new Error("Cette séance ne contenait que Mon rituel de Maths ou de Français, retirés de l'appli.");
      donnees.visibles = visibles;
    }
    for (const k of ["series", "verrous", "reglages", "affichage"])
      if (objet(donnees[k])) for (const id of retires) delete donnees[k][id];
    if (objet(donnees.affichage) && retires.includes(donnees.affichage.onglet))
      donnees.affichage.onglet = donnees.visibles?.[0];
    return donnees;
  },
  /** Vérifie les données d'une séance lue dans un fichier ; lève une erreur claire sinon. */
  valider(donnees) {
    this.sansRetires(donnees);
    controler(donnees, CONTROLES_ENTETE);
    controlerSeries(donnees.series);
    if (donnees.visibles.some(id => MANQUANTS.get(id)?.(donnees.series)))
      throw new Error("Des rituels sont manquants.");
    controler(donnees.reglages, CONTROLES_REGLAGES);
    controler(donnees, CONTROLES_AFFICHAGE);
    return donnees;
  },
  /** Lit le texte d'un fichier de séance (JSON) et le vérifie. Une séance écrite avec les anciens noms courts est
   *  d'abord relue avec les noms entiers (coeur/noms-des-formats.js, source « fichier:seance-rituels »). */
  lire(texte) {
    if (!texte || texte.length > 2000000) throw new Error("Fichier absent ou trop volumineux.");
    const lue = JSON.parse(texte, (k, valeur) => {
      if (["__proto__", "constructor", "prototype"].includes(k)) throw new Error("Structure invalide.");
      return valeur;
    });
    return this.valider(ConversionNoms.convertir("fichier:seance-rituels", lue).valeur);
  },
  /** Remet en place une séance : réglages des rituels, puis ce qui était affiché. */
  restaurer(donnees) {
    this.valider(donnees);
    if (coursDouble() && !niveauxClasse().includes(donnees.niveau))
      throw new Error("Cette séance est prévue pour le " + donnees.niveau + ", absent des niveaux de la classe.");
    RitProgression.sauvegarder();
    if (coursDouble() && Profils.actif() !== donnees.niveau) Profils.basculer(donnees.niveau);
    const rituels = this.rituelsRestaures(donnees),
      n = donnees.niveau;
    clearInterval(RitCartes.minut);
    clearTimeout(RitLecture.minut);
    clearTimeout(Rituels.flash.minut);
    ritRemplacer(rituels);
    ritMasquer(RITUELS.filter(rituel => !donnees.visibles.includes(rituel.id)).map(rituel => rituel.id));
    if (coursDouble()) Profils.choisirActif(n);
    RitProgression.retablir({ actif: rituels.progressionActive, initialise: true });
    // Les clés sont recalculées : les bilans plus récents restent ceux de la classe.
    const cles = this.clesSeance(donnees);
    this.retablirVerrous(donnees, cles);
    this.retablirEtats(donnees, cles);
    Rituels.rendre();
    this.reprendreUi(donnees.affichage);
  },
  /* les préférences des rituels telles qu'elles seront après la reprise : réglages, niveau, progression, rituels montrés */
  rituelsRestaures(donnees) {
    const prefs = ritPrefs(),
      n = donnees.niveau,
      live = prefs.progression?.[n] || {};
    const reglages = Object.fromEntries(
      this.champs
        .filter(champ => donnees.reglages[champ] !== undefined)
        .map(champ => [champ, this.copie(donnees.reglages[champ])])
    );
    for (const champ of ["lfListes", "flOff"]) {
      const tous = { ...(prefs[champ] || {}) };
      if (donnees.reglages[champ]?.[n] !== undefined) tous[n] = this.copie(donnees.reglages[champ][n]);
      else delete tous[n];
      reglages[champ] = tous;
    }
    return {
      ...prefs,
      ...reglages,
      niveau: n,
      regroupementV1: true,
      flashNiveaux: { ...(prefs.flashNiveaux || {}), [n]: donnees.visibles.includes("flash") },
      progression: {
        ...(prefs.progression || {}),
        [n]: { ...this.copie(donnees.configuration), enseignes: live.enseignes || {}, bilans: live.bilans || {} },
      },
      progressionActive: n + "|" + donnees.configuration.periode,
    };
  },
  /* les séries de la séance remises en mémoire, et verrouillées si elles l'étaient */
  retablirVerrous(donnees, cles) {
    ritRegler(prefs => {
      prefs.verrous = { ...(prefs.verrous || {}) };
      for (const [id, serie] of Object.entries(donnees.series)) {
        const cle = RitMemo.cle(id);
        delete prefs.verrous[cle];
        delete RitMemo.mem[cle];
        if (serie === null) continue;
        RitMemo.poser(id, cles[id], this.copie(serie));
        if (donnees.verrous[id])
          prefs.verrous[cle] = {
            data: this.copie(serie),
            niveau: donnees.niveau,
            palier: ritPalier(),
            le: texteDeLaDate(maintenant()),
          };
      }
    });
  },
  /* l'état des problèmes, de la lecture, du Flash, du nombre, de la fleur et du mot du jour */
  retablirEtats(donnees, cles) {
    Probleme.retablir({
      problemeCourant: this.copie(donnees.series.pb) || null,
      progressionCle: RitMemo.cle("pb"),
      phase: 0,
      aides: {},
    });
    if (donnees.series.lecture) RitLecture.retablir({ mots: [...donnees.series.lecture.mots], cle: cles.lecture });
    RitLecture.retablir({ i: -1, phase: "vide" });
    Rituels.retablir({ flash: { ...this.copie(donnees.flash), minut: null } });
    RitNombre.retablir({ n: null });
    RitFleur.retablir({ cle: null, vus: new Set(), ordre: [] });
    if (donnees.visibles.includes("mot"))
      ecrireMotDuJour({ mot: donnees.mot.mot || "", phrase: donnees.mot.phrase || "" });
  },
  /* les clés des séries, recalculées pour le niveau et la progression de la séance reprise */
  clesSeance(donnees) {
    const n = donnees.niveau;
    return {
      calcul: RitCalcul.cle(),
      fluence: RitFluence.cle(
        ["addition", "multiplication", "procedure"].includes(donnees.configuration.fluTache)
          ? donnees.configuration.fluTache
          : "addition"
      ),
      nombre: RitOrganisation.cleNombre("nombre"),
      fleur: RitOrganisation.cleNombre("fleur"),
      pb: RitProgression.scope("pb"),
      lecture: RitLecture.cleListe(n),
    };
  },
  /** Remet l'affichage d'une séance (cartes vues, minuteur) après son rétablissement. */
  reprendreUi(affichage) {
    if (!affichage || affichage.onglet !== ritPrefs().onglet) return;
    const fleur = affichage.onglet === "nombre" && RitOrganisation.vueNombre() === "fleur";
    if (fleur) this.reprendreFleur(affichage);
    else if (["calcul", "nombre"].includes(affichage.onglet) && RitCartes.etatSerie && affichage.cartes)
      this.reprendreCartes(affichage.cartes);
    if (affichage.onglet === "pb") this.reprendreProbleme(affichage.problemes);
    if (affichage.onglet === "lecture") this.reprendreLecture(affichage.lecture);
  },
  /* les cartes déjà retournées et le temps restant du chrono */
  reprendreCartes(cartes) {
    const etat = RitCartes.etatSerie;
    etat.vus = new Set((cartes.vus || []).filter(i => Number.isInteger(i) && i >= 0 && i < etat.cartes.length));
    if (etat.chrono && Number.isFinite(cartes.chrono?.reste))
      etat.chrono.reste = Math.max(0, Math.min(etat.chrono.duree, cartes.chrono.reste));
    RitCartes.dessiner();
  },
  /* les pétales déjà vus de la fleur et leur ordre */
  reprendreFleur(affichage) {
    RitFleur.retablir({
      vus: new Set((affichage.fleur?.vus || []).filter(id => id === "coeur" || RitFleur.ids.includes(id))),
      ordre: affichage.fleur?.ordre || [],
    });
    RitFleur.dessiner(RitFleur.x);
  },
  /* l'étape et les aides du problème */
  reprendreProbleme(problemes) {
    Probleme.retablir({ phase: Math.max(0, Math.min(3, +problemes?.phase || 0)), aides: { ...problemes?.aides } });
    Probleme.afficher();
  },
  /* le mot en cours de lecture et sa phase */
  reprendreLecture(lecture) {
    RitLecture.retablir({
      i: Math.max(-1, Math.min(RitLecture.mots.length - 1, +lecture?.i || 0)),
      phase: ["montre", "cache"].includes(lecture?.phase) ? lecture.phase : "vide",
    });
    RitLecture.afficher();
  },
  /** Ouvre la fenêtre pour nommer une séance et choisir sa couleur (ou la remplacer / la retirer). */
  async fenetre(x) {
    return Dialogue.ouvrir(
      html`<h3>${x.existe ? "Séance enregistrée" : "Sauvegarder les rituels"}</h3><label>Nom de la séance <input id="seanceNomChamp" maxlength="40" value="${x.nom}" style="width:100%"></label><div class="pgCoul"><span class="small">Couleur du bouton</span>${PAGES_COUL.map(teinte => html`<button class="pastilleCouleurPage${teinte === x.couleur ? " on" : ""}" data-c="${teinte}" style="background:${teinte}" aria-label="Couleur ${teinte}"></button>`)}</div><p class="small">Tous les onglets affichés du niveau en cours sont enregistrés ensemble : période, réglages, séries, nombre, problème et mots. Les calculs et la fluence sont conservés, ainsi que les deux vues du nombre. Les bilans de la classe restent à jour.</p><div class="boutonsDialogue">${x.existe ? html`<button class="btn" data-sup>Supprimer</button><button class="btn" data-rem>Remplacer par les rituels affichés</button>` : ""}<button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${x.existe ? "Enregistrer le nom et la couleur" : "Sauvegarder la séance"}</button></div>`,
      (boite, fermer) => {
        let couleur = x.couleur;
        for (const pastille of boite.querySelectorAll("[data-c]"))
          pastille.onclick = () => {
            couleur = pastille.dataset.c;
            boite.querySelectorAll("[data-c]").forEach(bouton => bouton.classList.toggle("on", bouton === pastille));
          };
        /** Ferme la fenêtre avec l'action choisie (enregistrer, remplacer, retirer). */
        const valeur = action => {
          const nom = $("#seanceNomChamp", boite).value.trim();
          if (!nom && action !== "sup") return toast("Donnez un nom à la séance.", "warn");
          fermer({ nom, couleur, action });
        };
        $("[data-annuler]", boite).onclick = () => fermer(null);
        $("[data-ok]", boite).onclick = () => valeur("ok");
        $("[data-rem]", boite)?.addEventListener("click", () => valeur("rem"));
        $("[data-sup]", boite)?.addEventListener("click", () => valeur("sup"));
        boite.addEventListener("keydown", e => {
          e.stopPropagation();
          if (e.key === "Enter" && !e.target.closest("button")) {
            e.preventDefault();
            valeur("ok");
          }
        });
        setTimeout(() => {
          $("#seanceNomChamp", boite).focus();
          $("#seanceNomChamp", boite).select();
        }, 30);
      }
    );
  },
  /** Enregistre les rituels en cours comme une nouvelle séance. */
  async enregistrer() {
    if (!Store.dir)
      return toast("Connectez le dossier « " + DOSSIER_NOM + " » dans Réglages pour sauvegarder les rituels.", "warn");
    const liste = this.liste(),
      reponse = await this.fenetre({
        nom: ritNiveau() + " · période " + RitProgression.periode(),
        couleur: PAGES_COUL[liste.length % PAGES_COUL.length],
      });
    if (!reponse) return;
    try {
      const id = "r" + crypto.randomUUID().replaceAll("-", ""),
        fichier = id + ".rituels.json",
        donnees = { ...this.donnees(), nom: reponse.nom, couleur: reponse.couleur };
      await Store.ecrire(this.chemin(fichier), JSON.stringify(donnees));
      this.ecrireListe([
        ...this.liste(),
        {
          id,
          fichier,
          nom: reponse.nom,
          couleur: reponse.couleur,
          niveau: donnees.niveau,
          periode: donnees.configuration.periode,
        },
      ]);
      this.rendre();
      toast(html`Séance sauvegardée : « ${reponse.nom} ».`);
    } catch (e) {
      toast(html`Sauvegarde impossible : ${e.message}`, "warn");
    }
  },
  /** Ouvre une séance enregistrée : relit son fichier et remet les rituels en place. */
  async ouvrir(id) {
    this.fermerMenu();
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    try {
      const donnees = this.lire(await Store.lire(this.chemin(x.fichier), true));
      this.restaurer(donnees);
      toast(html`Séance ouverte : « ${x.nom} ».`);
    } catch (e) {
      toast(html`Ouverture impossible : ${e.message}`, "warn");
    }
  },
  /** Modifie une séance enregistrée (son nom, sa couleur, ou la remplacer par l'état actuel). */
  async modifier(id) {
    this.fermerMenu();
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    const reponse = await this.fenetre({ ...x, existe: true });
    if (!reponse) return;
    try {
      const chemin = this.chemin(x.fichier);
      if (reponse.action === "sup") return this.supprimer(id);
      const donnees = reponse.action === "rem" ? this.donnees() : this.lire(await Store.lire(chemin, true));
      donnees.nom = reponse.nom;
      donnees.couleur = reponse.couleur;
      await Store.ecrire(chemin, JSON.stringify(donnees));
      const modifiee = { nom: reponse.nom, couleur: reponse.couleur, niveau: donnees.niveau };
      this.ecrireListe(
        this.liste().map(seance =>
          seance.id === id ? { ...seance, ...modifiee, periode: donnees.configuration.periode } : seance
        )
      );
      this.rendre();
    } catch (e) {
      toast(html`Modification impossible : ${e.message}`, "warn");
    }
  },
  /** Retrouve les séances enregistrées dans le dossier. */
  async retrouver() {
    if (!Store.dir || this.scan === Store.dir) return;
    const racine = Store.dir;
    this.scan = racine;
    try {
      const dir = await Store.sousDossier(["documents", "rituels"], false),
        liste = [...this.liste()],
        connus = new Set(liste.map(seance => seance.fichier));
      for await (const [nomFichier, h] of dir.entries())
        if (h.kind === "file" && !connus.has(nomFichier) && /^[-\w]+\.rituels\.json$/.test(nomFichier))
          try {
            const donnees = this.lire(await (await h.getFile()).text());
            liste.push({
              id: nomFichier.replace(".rituels.json", ""),
              fichier: nomFichier,
              nom: String(donnees.nom || "Séance " + donnees.niveau).slice(0, 40),
              couleur: PAGES_COUL.includes(donnees.couleur) ? donnees.couleur : PAGES_COUL[0],
              niveau: donnees.niveau,
              periode: donnees.configuration.periode,
            });
          } catch (e) {
            JournalErreurs.rattrapee(e, "séance de rituels illisible : " + nomFichier);
          }
      if (racine === Store.dir && liste.length !== this.liste().length) {
        this.ecrireListe(liste);
        this.rendre();
      }
    } catch (e) {
      if (e.name !== "NotFoundError") this.scan = null;
    }
  },
  fermerMenu() {
    const zone = $("#rsSeances");
    if (zone?.matches(":popover-open")) zone.hidePopover();
  },
  /** Place le menu des séances sous son bouton. */
  placerMenu() {
    const bouton = $("#rsMenuB"),
      zone = $("#rsSeances");
    if (!bouton || !zone) return;
    const rect = bouton.getBoundingClientRect(),
      largeur = Math.min(27 * parseFloat(getComputedStyle(document.documentElement).fontSize), innerWidth - 32);
    zone.style.width = largeur + "px";
    zone.style.left = Math.max(16, Math.min(rect.left, innerWidth - largeur - 16)) + "px";
    zone.style.top = rect.bottom + 8 + "px";
    zone.style.maxHeight = Math.max(160, Math.min(560, innerHeight - rect.bottom - 24)) + "px";
  },
  /** Supprime une séance après confirmation (le menu se rouvre si demandé). */
  async supprimer(id, rouvrir = false) {
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return false;
    this.fermerMenu();
    if (!(await Dialogue.confirmer(html`Supprimer la séance « ${x.nom} » ?`, { ok: "Supprimer", danger: true })))
      return false;
    try {
      this.chemin(x.fichier);
      await Store.sousDossier(["documents", "rituels"], false)
        .then(dir => dir.removeEntry(x.fichier))
        .catch(e => {
          if (e.name !== "NotFoundError") throw e;
        });
      this.ecrireListe(this.liste().filter(seance => seance.id !== id));
      this.rendre();
      toast("Séance supprimée.");
      if (rouvrir) {
        this.placerMenu();
        $("#rsSeances")?.showPopover();
      }
      return true;
    } catch (e) {
      toast(html`Suppression impossible : ${e.message}`, "warn");
      return false;
    }
  },
  /** Dessine la barre ou le menu des séances enregistrées. */
  rendre() {
    /* la rangée des onglets est dans la barre de menus (coeur/acces-rapides.js) : le menu « Séances », l'enregistrement et le choix des rituels la suivent */
    const rang = AccesRapides.rang("vueRituels"),
      zoneVue = rang;
    if (!rang) return;
    const { ligne, menu } = this.monterBarre(rang, zoneVue);
    const zone = this.monterPopover(zoneVue, ligne, menu);
    this.remplirPopover(menu, zone);
  },
  /* la barre des séances : le bouton du menu, l'enregistrement et l'engrenage (créés une seule fois) */
  monterBarre(rang, zoneVue) {
    // monterBarre peut être rappelée : chaque élément n'est créé que s'il manque encore
    const ligne = $("#rsBarre", zoneVue) || rang.appendChild(el("div", { id: "rsBarre", class: "rsBarre" }));
    let menu = $("#rsMenuB", zoneVue);
    if (!menu) {
      menu = el("button", {
        id: "rsMenuB",
        class: "btn rsMenuB",
        type: "button",
        "aria-haspopup": "dialog",
        "aria-controls": "rsSeances",
        "aria-expanded": "false",
      });
      ligne.append(menu);
      menu.setAttribute("popovertarget", "rsSeances");
      menu.onclick = () => this.placerMenu();
      // flèche bas : ouvrir la liste et se placer sur la première séance
      menu.onkeydown = e => {
        e.stopPropagation();
        if (e.key === "ArrowDown") {
          e.preventDefault();
          this.placerMenu();
          const zone = $("#rsSeances");
          if (!zone.matches(":popover-open")) zone.showPopover();
          zone.querySelector("[data-rs]")?.focus();
        }
      };
    }
    // la zone des actions : enregistrer, puis l'engrenage
    let actions = $("#rsActions", zoneVue);
    if (!actions) {
      actions = el("div", { id: "rsActions", class: "rsActions" });
      actions.addEventListener("keydown", e => e.stopPropagation());
      ligne.append(actions);
    }
    if (!$("#rsSauver", actions)) {
      const bouton = el(
        "button",
        {
          id: "rsSauver",
          class: "rsSauver",
          type: "button",
          title: "Sauvegarder les rituels",
          "aria-label": "Sauvegarder les rituels",
        },
        tuileOutil(DOCK_ICONES.enregistrer)
      );
      bouton.onclick = () => {
        this.fermerMenu();
        this.enregistrer();
      };
      actions.append(bouton);
    }
    // l'engrenage est dessiné par l'onglet Rituels ; il est rangé ici à côté du bouton d'enregistrement
    const gear = $("#ritGear", zoneVue);
    if (gear && gear.parentElement !== actions) actions.append(gear);
    return { ligne, menu };
  },
  /* la fenêtre flottante des séances sauvegardées (créée une seule fois), ses touches et son ouverture */
  monterPopover(zoneVue, ligne, menu) {
    let zone = $("#rsSeances", zoneVue);
    if (!zone) {
      zone = el("div", {
        id: "rsSeances",
        class: "rsPop",
        popover: "auto",
        role: "dialog",
        "aria-label": "Séances sauvegardées",
      });
      ligne.append(zone);
      zone.addEventListener("toggle", () => menu.setAttribute("aria-expanded", String(zone.matches(":popover-open"))));
      zone.addEventListener("keydown", e => {
        e.stopPropagation();
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          const boutons = [...zone.querySelectorAll("button")],
            i = boutons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
          if (!boutons.length) return;
          e.preventDefault();
          e.stopPropagation();
          boutons[indiceApresTouche(e.key, i, boutons.length)].focus();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          this.fermerMenu();
          menu.focus();
        }
      });
    }
    return zone;
  },
  /* le compte du bouton et la liste des séances rangées par niveau et période */
  remplirPopover(menu, zone) {
    const liste = this.liste();
    menu.innerHTML = html`${html.brut(svg("livre"))}<span>Séances</span><span class="rsCompte">${liste.length}</span><svg class="rsChevron"
      viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>`;
    /* rangées par niveau et période : le niveau et la période affichés d'abord,
       présentées comme les séances des tableaux et « Lier une séance » de Préparer (tableaux/pages-enregistrees.js) */
    const ordreN = ["GS", "CP", "CE1", "CE2", "CM1", "CM2"],
      rangN = n => (ordreN.includes(n) ? ordreN.indexOf(n) : 99);
    const cle = x => (x.niveau || "?") + "|" + (+x.periode || 0),
      ici = ritNiveau() + "|" + RitProgression.periode();
    const groupes = [...new Set(liste.map(cle))].sort(
      (seanceA, seanceB) =>
        Number(seanceB === ici) - Number(seanceA === ici) ||
        rangN(seanceA.split("|")[0]) - rangN(seanceB.split("|")[0]) ||
        seanceA.split("|")[1] - seanceB.split("|")[1]
    );
    zone.innerHTML = html`<div class="rsPopTitre">Séances des rituels</div>${
      liste.length
        ? groupes.map(groupe => {
            const [n, partie] = groupe.split("|");
            return groupeSeances(
              n === "?" ? "Rituels" : n + (+partie ? " · période " + partie : ""),
              "rituel",
              groupe === ici ? "en cours" : "",
              liste
                .filter(seance => cle(seance) === groupe)
                .map(seance => itemSeance(seance, ["rs", "rse", "rss"], "rituel", ""))
            );
          })
        : html`<p class="rsVide">Aucune séance sauvegardée. Utilisez l'icône d'enregistrement pour garder les six rituels du niveau, avec leurs tirages.</p>`
    }`;
    zone.querySelectorAll("[data-rs]").forEach(bouton => (bouton.onclick = () => this.ouvrir(bouton.dataset.rs)));
    zone.querySelectorAll("[data-rse]").forEach(bouton => (bouton.onclick = () => this.modifier(bouton.dataset.rse)));
    zone
      .querySelectorAll("[data-rss]")
      .forEach(bouton => (bouton.onclick = () => this.supprimer(bouton.dataset.rss, true)));
    this.retrouver();
    if (!this.resizeLie) {
      this.resizeLie = true;
      addEventListener("resize", () => {
        if ($("#rsSeances")?.matches(":popover-open")) this.placerMenu();
      });
    }
  },
};
Crochets.sur("rituels:rendu", () => RitSeances.rendre());

export { RitSeances };
