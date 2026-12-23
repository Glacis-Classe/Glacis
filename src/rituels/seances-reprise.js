/* Séances : reprendre une séance enregistrée.
   · les réglages, le niveau, la progression et les rituels montrés tels qu'ils seront après la reprise ;
   · les séries remises en mémoire (et verrouillées si elles l'étaient), l'état des problèmes, de la lecture, du Flash, du
     nombre, de la fleur et du mot du jour ;
   · l'affichage rétabli à la fin : cartes déjà retournées, temps restant du chrono, pétales vus, étape du problème, mot lu.
   Couche : fonctions (rituels/). Partie de RitSeances (seances.js), ajoutée par RitSeances.declarerPartie.
   Données : écrit les préférences des rituels (ritRegler) et la mémoire des séries (RitMemo) ; lit la séance reçue.
   Accroches : aucune.
   Pourquoi ainsi : coupé de seances.js pour que chaque fichier se lise en entier ; la partie ajoute ses membres à
     RitSeances sans en remplacer un, comme les autres objets écrits en plusieurs fichiers. */
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { RitCartes } from "./cartes-des-rituels.js";
import { RitFleur } from "./fleur-des-nombres.js";
import { RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RitOrganisation } from "./organisation.js";
import { Probleme } from "./problemes.js";
import { RitProgression } from "./progression.js";
import { RitCalcul } from "./rituel-calcul.js";
import { RitFluence } from "./rituel-fluence.js";
import { RitLecture } from "./rituel-lecture.js";
import { ecrireMotDuJour } from "./rituel-mot.js";
import { RitNombre } from "./rituel-nombre.js";
import { ritPalier } from "./rituels-multi-niveaux.js";
import { ritPrefs, ritRegler } from "./rituels.js";
import { RitSeances } from "./seances.js";

/** @typedef {import("./progression.js").ConfigDeProgression} ConfigDeProgression */
/** @typedef {import("./seances.js").MembresDeSeances} Seances */
/** @typedef {import("./seances.js").DonneesDeSeance} DonneesDeSeance */
/** @typedef {import("./seances.js").AffichageDeSeance} AffichageDeSeance */
/** @typedef {import("./rituels.js").ReglagesDesRituels} ReglagesDesRituels */
/** Les membres que la reprise d'une séance ajoute à RitSeances.
 *  @typedef {{rituelsRestaures: (donnees: DonneesDeSeance) => ReglagesDesRituels,
 *    retablirVerrous: (donnees: DonneesDeSeance, cles: Record<string, string>) => void,
 *    retablirEtats: (donnees: DonneesDeSeance, cles: Record<string, string>) => void,
 *    clesSeance: (donnees: DonneesDeSeance) => Record<string, string>,
 *    reprendreUi: (affichage: ?AffichageDeSeance|undefined) => void,
 *    reprendreCartes: (cartes: NonNullable<AffichageDeSeance["cartes"]>) => void,
 *    reprendreFleur: (affichage: AffichageDeSeance) => void, reprendreProbleme: (problemes: AffichageDeSeance["problemes"]) => void,
 *    reprendreLecture: (lecture: AffichageDeSeance["lecture"]) => void}} MembresDeLaReprise */

RitSeances.declarerPartie({
  /** Les préférences des rituels telles qu'elles seront après la reprise : réglages, niveau, progression, rituels montrés.
   *  @this {Seances} @param {DonneesDeSeance} donnees la séance lue et validée @returns {ReglagesDesRituels} */
  rituelsRestaures(donnees) {
    const prefs = ritPrefs(),
      n = donnees.niveau,
      live = prefs.progression?.[n] || /** @type {Partial<ConfigDeProgression>} */ ({});
    const reglages = Object.fromEntries(
      this.champs
        .filter(champ => /** @type {Record<string, unknown>} */ (donnees.reglages)[champ] !== undefined)
        .map(champ => [champ, this.copie(/** @type {Record<string, unknown>} */ (donnees.reglages)[champ])])
    );
    for (const champ of /** @type {Array<"lfListes"|"flOff">} */ (["lfListes", "flOff"])) {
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
  /** Remet en mémoire les séries de la séance, et les verrouille si elles l'étaient.
   *  @this {Seances} @param {DonneesDeSeance} donnees la séance @param {Record<string, string>} cles les clés recalculées des séries */
  retablirVerrous(donnees, cles) {
    ritRegler(prefs => {
      prefs.verrous = { ...(prefs.verrous || {}) };
      for (const [id, serie] of Object.entries(donnees.series)) {
        const cle = RitMemo.cle(id);
        delete prefs.verrous[cle];
        RitMemo.oublier(id);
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
  /** Rétablit l'état des problèmes, de la lecture, du Flash, du nombre, de la fleur et du mot du jour.
   *  @this {Seances} @param {DonneesDeSeance} donnees la séance @param {Record<string, string>} cles les clés recalculées des séries */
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
  /** Les clés des séries, recalculées pour le niveau et la progression de la séance reprise.
   *  @param {DonneesDeSeance} donnees la séance @returns {Record<string, string>} */
  clesSeance(donnees) {
    const n = donnees.niveau;
    return {
      calcul: RitCalcul.cle(),
      fluence: RitFluence.cle(
        ["addition", "multiplication", "procedure"].includes(/** @type {string} */ (donnees.configuration.fluTache))
          ? /** @type {string} */ (donnees.configuration.fluTache)
          : "addition"
      ),
      nombre: RitOrganisation.cleNombre("nombre"),
      fleur: RitOrganisation.cleNombre("fleur"),
      pb: RitProgression.scope("pb"),
      lecture: RitLecture.cleListe(n),
    };
  },
  /** Remet l'affichage d'une séance (cartes vues, minuteur) après son rétablissement.
   *  @this {Seances} @param {?AffichageDeSeance|undefined} affichage l'affichage enregistré avec la séance */
  reprendreUi(affichage) {
    if (!affichage || affichage.onglet !== ritPrefs().onglet) return;
    const fleur = affichage.onglet === "nombre" && RitOrganisation.vueNombre() === "fleur";
    if (fleur) this.reprendreFleur(affichage);
    else if (["calcul", "nombre"].includes(affichage.onglet) && RitCartes.etatSerie && affichage.cartes)
      this.reprendreCartes(affichage.cartes);
    if (affichage.onglet === "pb") this.reprendreProbleme(affichage.problemes);
    if (affichage.onglet === "lecture") this.reprendreLecture(affichage.lecture);
  },
  /** Remet les cartes déjà retournées et le temps restant du chrono. @param {NonNullable<AffichageDeSeance["cartes"]>} cartes */
  reprendreCartes(cartes) {
    const etat = /** @type {import("./cartes-des-rituels.js").EtatDeSerie} */ (RitCartes.etatSerie);
    etat.vus = new Set(
      (cartes.vus || []).filter((/** @type {number} */ i) => Number.isInteger(i) && i >= 0 && i < etat.cartes.length)
    );
    if (etat.chrono && Number.isFinite(cartes.chrono?.reste))
      etat.chrono.reste = Math.max(
        0,
        Math.min(etat.chrono.duree, /** @type {{reste: number}} */ (cartes.chrono).reste)
      );
    RitCartes.dessiner();
  },
  /** Remet les pétales déjà vus de la fleur et leur ordre. @param {AffichageDeSeance} affichage */
  reprendreFleur(affichage) {
    const fleur = RitFleur;
    fleur.retablir({
      vus: new Set(
        (affichage.fleur?.vus || []).filter(
          (/** @type {string} */ id) => id === "coeur" || /** @type {string[]} */ (fleur.ids).includes(id)
        )
      ),
      ordre: affichage.fleur?.ordre || [],
    });
    fleur.dessiner(/** @type {import("./fleur-des-nombres.js").NombreDeFleur} */ (fleur.x));
  },
  /** Remet l'étape et les aides du problème. @param {AffichageDeSeance["problemes"]} problemes */
  reprendreProbleme(problemes) {
    Probleme.retablir({
      phase: Math.max(0, Math.min(3, +(/** @type {number} */ (problemes?.phase)) || 0)),
      aides: { ...problemes?.aides },
    });
    Probleme.afficher();
  },
  /** Remet le mot en cours de lecture et sa phase. @param {AffichageDeSeance["lecture"]} lecture */
  reprendreLecture(lecture) {
    RitLecture.retablir({
      i: Math.max(-1, Math.min(RitLecture.mots.length - 1, +(/** @type {number} */ (lecture?.i)) || 0)),
      phase: ["montre", "cache"].includes(/** @type {string} */ (lecture?.phase))
        ? /** @type {{phase: string}} */ (lecture).phase
        : "vide",
    });
    RitLecture.afficher();
  },
});
