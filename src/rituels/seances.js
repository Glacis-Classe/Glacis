/* Séances : les six onglets du niveau affiché, leurs réglages et leurs tirages.
   Fichiers indépendants des journées et du suivi pédagogique de la classe.
   Couche : fonctions (rituels/).
   Données : écrit et lit une séance par fichier (documents/rituels/<nom>.rituels.json, indépendants des journées) ; lit et écrit les préférences des rituels (ritPrefs, ritRegler).
   Accroches : écoute « rituels:rendu » (redessine la barre des séances). « Joindre › Séance » (journee/seances-liees.js) lit ses séances (liste, retrouver, ouvrir).
   Pourquoi ainsi : valider, restaurer et rendre sont coupés en étapes : la validation garde l'ordre d'origine, donc le même premier message d'erreur. */
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { melanger } from "../coeur/hasard.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant } from "../coeur/temps.js";
import { coursDouble, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { RitCartes } from "./cartes-des-rituels.js";
import { RitFleur } from "./fleur-des-nombres.js";
import { RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RitOrganisation } from "./organisation.js";
import { Probleme } from "./problemes.js";
import { Profils } from "./profils-niveaux.js";
import { RitProgression } from "./progression.js";
import { RitCalcul } from "./rituel-calcul.js";
import { RitFluence } from "./rituel-fluence.js";
import { RitLecture } from "./rituel-lecture.js";
import { RitNombre } from "./rituel-nombre.js";
import { ritNiveau } from "./rituels-multi-niveaux.js";
import { RITUELS } from "./rituels-registre.js";
import { ritMasquer, ritPrefs, ritRemplacer } from "./rituels.js";
import {
  controler,
  controlerSeries,
  CONTROLES_AFFICHAGE,
  CONTROLES_ENTETE,
  CONTROLES_REGLAGES,
  estObjet,
  MANQUANTS,
} from "./seances-controles.js";
import { filtrerMiseEnForme } from "./textes-mis-en-forme.js";
import { PAGES_COUL } from "../tableaux/pages-enregistrees.js";

/** Une séance enregistrée, telle que la liste des préférences la retient : son fichier, son nom, sa couleur, son niveau et sa période.
 *  @typedef {{id: string, fichier: string, nom: string, couleur: string, niveau: string, periode: number}} SeanceEnregistree */
/** @typedef {import("./seances-controles.js").ValeurLue} ValeurLue */
/** @typedef {import("./garder-imprimer.js").SerieGardee} SerieGardee */
/** @typedef {import("./progression.js").ConfigDeProgression} ConfigDeProgression */
/** L'affichage enregistré avec une séance : l'onglet, les cartes retournées et le chrono, la fleur, le problème et le mot lu.
 *  @typedef {{onglet: string, cartes: ?{vus: number[], chrono: ?{reste: number}}, fleur?: {vus: string[], ordre: string[]},
 *    problemes?: {phase: number, aides: Record<string, boolean>}, lecture?: {i: number, phase: string}}} AffichageDeSeance */
/** Les données d'une séance, lues ou à écrire dans son fichier (leur forme est contrôlée par seances-controles.js).
 *  @typedef {{format: string, version: number, date?: string, niveau: string,
 *    configuration: ConfigDeProgression,
 *    reglages: Partial<import("./rituels.js").ReglagesDesRituels>, visibles: string[], series: Record<string, ValeurLue>,
 *    verrous: Record<string, ?SerieGardee>, affichage?: AffichageDeSeance,
 *    flash: import("./rituel-flash.js").EtatDuFlash, mot: {mot?: string, phrase?: string}, nom?: string,
 *    couleur?: string}} DonneesDeSeance */
/** Ce que l'on choisit dans la fenêtre d'une séance : son nom, sa couleur et l'action (ok, rem, sup).
 *  @typedef {{nom: string, couleur: string, action: string}} ReponseDeSeance */
/** La fermeture de la fenêtre d'une séance. @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<ReponseDeSeance>} FermetureDeSeance */
/** Les membres des séances ; ceux que le menu et la reprise ajoutent par declarerPartie y sont déclarés
 *  aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, champs: string[],
 *    scan?: DossierDeLaClasse|null,
 *    liste: () => SeanceEnregistree[], ecrireListe: (liste: SeanceEnregistree[]) => void, chemin: (fichier: string) => string,
 *    copie: <T>(valeur: T) => T,
 *    preparer: () => {visibles: string[], series: Record<string, ValeurLue>, verrous: Record<string, ?SerieGardee>},
 *    preparerNombre: () => {nombre: {n: number, decimales?: number}, fleur: import("./fleur-des-nombres.js").NombreDeFleur},
 *    preparerLecture: () => {mots: string[]}, donnees: () => DonneesDeSeance,
 *    sansRetires: (donnees: DonneesDeSeance) => DonneesDeSeance, valider: (donnees: DonneesDeSeance) => DonneesDeSeance,
 *    lire: (texte: string) => DonneesDeSeance, restaurer: (donnees: DonneesDeSeance) => void,
 *    fenetre: (x: {nom: string, couleur: string, existe?: boolean}) => Promise<?ReponseDeSeance>,
 *    enregistrer: () => Promise<void>, ouvrir: (id: string) => Promise<void>, modifier: (id: string) => Promise<boolean|void>,
 *    retrouver: () => Promise<void>, supprimer: (id: string, rouvrir?: boolean) => Promise<boolean>}
 *    & import("./seances-reprise.js").MembresDeLaReprise & import("./seances-menu.js").MembresDuMenu} MembresDeSeances */

/** Les séances des rituels : les six onglets du niveau affiché, enregistrer, ouvrir, lister (liste, retrouver, ouvrir : lues par « Joindre › Séance », journee/seances-liees.js). */
const RitSeances = /** @type {MembresDeSeances & ThisType<MembresDeSeances>} */ ({
  /** Le menu des séances (seances-menu.js) ajoute ses membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`RitSeances.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  // les réglages des rituels gardés dans une séance
  champs: (
    "onglet palier flash verifier sonsVus motsOutils lfListes sourceDuNombre nombreChoisi " +
    "sourceDeLaFleur nombreChoisiPourLaFleur flCoeur flOff"
  ).split(" "),
  /** Les séances enregistrées (liste des préférences). */
  liste() {
    return Prefs.lire().rituelSeances || [];
  },
  /** Range la liste des séances dans les préférences. @param {SeanceEnregistree[]} liste */
  ecrireListe(liste) {
    Prefs.ecrire({ rituelSeances: liste });
  },
  /** Le chemin du fichier d'une séance dans le dossier des rituels. @param {string} fichier */
  chemin(fichier) {
    if (typeof fichier !== "string" || !/^[-\w]+\.rituels\.json$/.test(fichier))
      throw new Error("Nom de fichier invalide.");
    return "documents/rituels/" + fichier;
  },
  /** Une copie profonde (par JSON) de ce qui est donné. @template T @param {T} x @returns {T} */
  copie(x) {
    return x == null ? x : JSON.parse(JSON.stringify(x));
  },
  /** Génère les onglets non encore visités sans monter de vue ni lancer de chrono. */
  preparer() {
    const visibles = Rituels.liste().map(rituel => rituel.id),
      series = /** @type {Record<string, ValeurLue>} */ ({}),
      verrous = /** @type {Record<string, ?SerieGardee>} */ ({});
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
  /** Le nombre et la fleur partagent le même nombre : celui de la vue affichée est tiré, l'autre le reprend s'il n'en a pas. */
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
  /** La liste de mots : celle déjà verrouillée, sinon celle affichée, sinon une liste mélangée. */
  preparerLecture() {
    const cle = RitLecture.cleListe(),
      verrou = RitMemo.verrou("lecture");
    const lecture = verrou?.data || {
      mots: RitLecture.cle === cle ? [...RitLecture.mots] : melanger(RitLecture.liste()),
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
    delete (/** @type {Partial<ConfigDeProgression>} */ (configuration).bilans);
    delete (/** @type {Partial<ConfigDeProgression>} */ (configuration).enseignes);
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
        this.champs
          .filter(champ => /** @type {Record<string, unknown>} */ (prefs)[champ] !== undefined)
          .map(champ => [champ, /** @type {Record<string, unknown>} */ (prefs)[champ]])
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
  /** « Mon rituel de Maths » et « Mon rituel de Français » ont été retirés de l'appli :
   *  dans une ancienne séance, leur partie est simplement ignorée. @param {DonneesDeSeance} donnees */
  sansRetires(donnees) {
    const retires = ["p2maths", "fr2"],
      objet = estObjet;
    if (!objet(donnees)) return donnees;
    if (Array.isArray(donnees.visibles)) {
      const visibles = donnees.visibles.filter((/** @type {string} */ id) => !retires.includes(id));
      if (!visibles.length && donnees.visibles.length)
        throw new Error("Cette séance ne contenait que Mon rituel de Maths ou de Français, retirés de l'appli.");
      donnees.visibles = visibles;
    }
    for (const k of ["series", "verrous", "reglages", "affichage"])
      if (objet(/** @type {Record<string, unknown>} */ (donnees)[k]))
        for (const id of retires)
          delete (/** @type {Record<string, Record<string, unknown>>} */ (/** @type {unknown} */ (donnees))[k][id]);
    if (objet(donnees.affichage) && retires.includes(/** @type {AffichageDeSeance} */ (donnees.affichage).onglet))
      /** @type {AffichageDeSeance} */ (donnees.affichage).onglet = donnees.visibles?.[0];
    return donnees;
  },
  /** Vérifie les données d'une séance lue dans un fichier (lève une erreur claire sinon), puis filtre ses textes mis en
   *  forme : un fichier reçu ne doit rien exécuter. @param {DonneesDeSeance} donnees */
  valider(donnees) {
    this.sansRetires(donnees);
    controler(donnees, CONTROLES_ENTETE);
    controlerSeries(donnees.series);
    if (donnees.visibles.some((/** @type {string} */ id) => MANQUANTS.get(id)?.(donnees.series)))
      throw new Error("Des rituels sont manquants.");
    controler(donnees.reglages, CONTROLES_REGLAGES);
    controler(donnees, CONTROLES_AFFICHAGE);
    filtrerMiseEnForme(donnees.series);
    return donnees;
  },
  /** Lit le texte d'un fichier de séance (JSON) et le vérifie. Une séance écrite avec les anciens noms courts est
   *  d'abord relue avec les noms entiers (coeur/noms-des-formats.js, source « fichier:seance-rituels »). @param {string} texte */
  lire(texte) {
    if (!texte || texte.length > 2000000) throw new Error("Fichier absent ou trop volumineux.");
    const lue = JSON.parse(texte, (k, valeur) => {
      if (["__proto__", "constructor", "prototype"].includes(k)) throw new Error("Structure invalide.");
      return valeur;
    });
    return this.valider(ConversionNoms.convertir("fichier:seance-rituels", lue).valeur);
  },
  /** Remet en place une séance : réglages des rituels, puis ce qui était affiché. @param {DonneesDeSeance} donnees */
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
  /** Ouvre la fenêtre pour nommer une séance et choisir sa couleur (ou la remplacer / la retirer).
   *  @param {{nom: string, couleur: string, existe?: boolean}} x */
  async fenetre(x) {
    return Dialogue.ouvrir(
      html`<h3>${x.existe ? "Séance enregistrée" : "Sauvegarder les rituels"}</h3><label>Nom de la séance <input id="seanceNomChamp" maxlength="40" value="${x.nom}" style="width:100%"></label><div class="pageCouleur"><span class="small">Couleur du bouton</span>${PAGES_COUL.map(teinte => html`<button class="pastilleCouleurPage${teinte === x.couleur ? " on" : ""}" data-teinte="${teinte}" style="background:${teinte}" aria-label="Couleur ${teinte}"></button>`)}</div><p class="small">Tous les onglets affichés du niveau en cours sont enregistrés ensemble : période, réglages, séries, nombre, problème et mots. Les calculs et la fluence sont conservés, ainsi que les deux vues du nombre. Les bilans de la classe restent à jour.</p><div class="boutonsDialogue">${x.existe ? html`<button class="btn" data-sup>Supprimer</button><button class="btn" data-rem>Remplacer par les rituels affichés</button>` : ""}<button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>${x.existe ? "Enregistrer le nom et la couleur" : "Sauvegarder la séance"}</button></div>`,
      (/** @type {HTMLElement} */ boite, /** @type {FermetureDeSeance} */ fermer) => {
        let couleur = x.couleur;
        for (const pastille of /** @type {NodeListOf<HTMLElement>} */ (boite.querySelectorAll("[data-teinte]")))
          pastille.onclick = () => {
            couleur = /** @type {string} */ (pastille.dataset.teinte);
            boite
              .querySelectorAll("[data-teinte]")
              .forEach(bouton => bouton.classList.toggle("on", bouton === pastille));
          };
        /** Ferme la fenêtre avec l'action choisie (enregistrer, remplacer, retirer). */
        const valeur = (/** @type {string} */ action) => {
          const nom = /** @type {HTMLInputElement} */ ($("#seanceNomChamp", boite)).value.trim();
          if (!nom && action !== "sup") return toast("Donnez un nom à la séance.", "warn");
          fermer({ nom, couleur, action });
        };
        elementExige("[data-annuler]", boite).onclick = () => fermer(null);
        elementExige("[data-ok]", boite).onclick = () => valeur("ok");
        $("[data-rem]", boite)?.addEventListener("click", () => valeur("rem"));
        $("[data-sup]", boite)?.addEventListener("click", () => valeur("sup"));
        boite.addEventListener("keydown", e => {
          e.stopPropagation();
          if (e.key === "Enter" && !(/** @type {HTMLElement} */ (e.target).closest("button"))) {
            e.preventDefault();
            valeur("ok");
          }
        });
        setTimeout(() => {
          /** @type {HTMLInputElement} */ ($("#seanceNomChamp", boite)).focus();
          /** @type {HTMLInputElement} */ ($("#seanceNomChamp", boite)).select();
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
        donnees = /** @type {DonneesDeSeance} */ ({ ...this.donnees(), nom: reponse.nom, couleur: reponse.couleur });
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
      toast(html`Sauvegarde impossible : ${/** @type {Error} */ (e).message}`, "warn");
    }
  },
  /** Ouvre une séance enregistrée : relit son fichier et remet les rituels en place. @param {string} id */
  async ouvrir(id) {
    this.fermerMenu();
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    try {
      const donnees = this.lire(/** @type {string} */ (await Store.lire(this.chemin(x.fichier), true)));
      this.restaurer(donnees);
      toast(html`Séance ouverte : « ${x.nom} ».`);
    } catch (e) {
      toast(html`Ouverture impossible : ${/** @type {Error} */ (e).message}`, "warn");
    }
  },
  /** Modifie une séance enregistrée (son nom, sa couleur, ou la remplacer par l'état actuel). @param {string} id */
  async modifier(id) {
    this.fermerMenu();
    const x = this.liste().find(seance => seance.id === id);
    if (!x) return;
    const reponse = await this.fenetre({ ...x, existe: true });
    if (!reponse) return;
    try {
      const chemin = this.chemin(x.fichier);
      if (reponse.action === "sup") return this.supprimer(id);
      const donnees =
        reponse.action === "rem" ? this.donnees() : this.lire(/** @type {string} */ (await Store.lire(chemin, true)));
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
      toast(html`Modification impossible : ${/** @type {Error} */ (e).message}`, "warn");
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
      for await (const [nomFichier, entree] of dir.entries())
        if (entree.kind === "file" && !connus.has(nomFichier) && /^[-\w]+\.rituels\.json$/.test(nomFichier))
          try {
            const donnees = this.lire(await (await entree.getFile()).text());
            liste.push({
              id: nomFichier.replace(".rituels.json", ""),
              fichier: nomFichier,
              nom: String(donnees.nom || "Séance " + donnees.niveau).slice(0, 40),
              couleur: PAGES_COUL.includes(/** @type {string} */ (donnees.couleur))
                ? /** @type {string} */ (donnees.couleur)
                : PAGES_COUL[0],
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
      if (/** @type {Error} */ (e).name !== "NotFoundError") this.scan = null;
    }
  },
  /** Supprime une séance après confirmation (le menu se rouvre si demandé). @param {string} id @param {boolean} [rouvrir] */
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
        .catch((/** @type {Error} */ e) => {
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
      toast(html`Suppression impossible : ${/** @type {Error} */ (e).message}`, "warn");
      return false;
    }
  },
});

export { RitSeances };
