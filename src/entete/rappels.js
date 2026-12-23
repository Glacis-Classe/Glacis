/* Rappels : le « ! » à côté des présents, les alarmes (heure, son, « C'est noté ») et le panneau à deux onglets.
   Couche : fonctions (entete/). Emploie calendrier/calendrier.js (Cal, ajouterJours, dIso : jours de classe, raccourcis de
     date) et le socle. L'onglet Notes (notes.js) s'y inscrit (Rappels.declarerOngletNotes) : ce module ne l'emploie pas.
   Données : Store « rappels » (reglages/rappels.json : { liste }, alarmes et notes) et Store « sons » (reglages/sons.json :
     sons importés, gros fichiers) ; préférences « rappelsOnglet » et « rappelsVolume ». Les écritures de la liste passent
     par Rappels (sauver, nettoyer ; enregistrer remplace tout, pour l'édition Remplaçant) : les autres modules appellent ces
     méthodes.
   Accroches : aucune écoutée ; demarrage/demarrage.js appelle Rappels.maj à chaque tour de la cadence (forcé à chaque
     minute), Rappels.nettoyer au départ et ouvre le panneau depuis la pastille « ! » ; journee/rendu.js emploie rpSynth et
     SONS_RAPPEL (son d'avertissement avant la fin d'une activité) ;
     journee/widgets-classe.js lit la liste (notes de l'Accueil) ; Panneaux.basculer ouvre le panneau « rappels ».
   Pourquoi ainsi : (1) la boucle avec notes.js est coupée : l'onglet Notes s'inscrit au chargement, il importe ce
     module, qui s'exécute donc avant lui ; (2) les sons de l'alarme sont synthétisés (aucun fichier), avec en plus les sons
     importés par l'enseignant ; ils tournent en continu (Sonnerie) tant que l'alarme n'est pas « notée ». */
import { ajouterJours, Calendrier } from "../calendrier/calendrier.js";
import { toast } from "../coeur/messages.js";
import { esc } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { contexteAudio } from "../coeur/son-et-ecran.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";

declarerDonnee("rappels", "reglages/rappels.json", { liste: [] });
/** Un son de l'alarme synthétisé : type d'onde, volume, durée et notes [fréquence, début, durée].
 *  @typedef {{nom: string, type?: OscillatorType, vol?: number, duree: number, notes: number[][]}} SonSynthetise */
/** Un élément d'une liste à cocher. @typedef {{texte?: string, ok?: boolean}} ElementDeListe */
/** Une alarme ou une note, telle qu'elle est enregistrée. Ses champs dépendent du type (« alarme » ou « note ») et de
 *  « quand » : une date, chaque semaine (jours) ou chaque jour de classe. vu, fait, muet et report sont rangés par jour
 *  (« AAAA-MM-JJ ») ; report donne l'heure à laquelle l'alarme reportée sonne de nouveau.
 *  @typedef {{id: string, type: string, texte?: string, titre?: string, quand?: string, date?: string, jours?: number[],
 *    heure?: string, avance?: number, son?: boolean, sonId?: string, muet?: Record<string, boolean>,
 *    vu?: Record<string, boolean>, fait?: Record<string, boolean>, report?: Record<string, number>, fini?: boolean,
 *    finiLe?: string, garder?: boolean, keep?: boolean, rappel?: boolean, items?: ?ElementDeListe[], couleur?: string,
 *    epingle?: boolean, archive?: boolean, cree?: string, modif?: string, __tuto?: boolean}} Rappel */
/** Une alarme ou une note en cours de saisie : sans identifiant tant qu'elle n'est pas enregistrée.
 *  @typedef {Omit<Rappel, "id"> & {id?: string}} BrouillonDeRappel */
/** Le fichier reglages/rappels.json. @typedef {{liste?: Rappel[]}} DonneesDesRappels */
/** Un son importé par l'enseignant (reglages/sons.json). @typedef {{id: string, nom: string, data: string}} SonImporte */
/** Un rappel et son état du jour (« sonne », « vu », « attente », « avenir », « actif »…).
 *  @typedef {{ x: Rappel, e: string }} Entree */
/** Les jours de classe (numéro de jour, nom) proposés pour un rappel « chaque semaine ».
 *  @type {[number, string][]} */
const RP_JOURS = [
  [1, "lundi"],
  [2, "mardi"],
  [3, "mercredi"],
  [4, "jeudi"],
  [5, "vendredi"],
];
/* sons de l'alarme : synthétisés (aucun fichier) ; on peut aussi importer ses propres sons */
/** Les sons de l'alarme, synthétisés (aucun fichier) : carillon, sonnerie, bip, xylophone, coucou, « tout doux »… */
/** @type {Record<string, SonSynthetise>} */
const SONS_RAPPEL = {
  carillon: {
    nom: "Carillon",
    type: "sine",
    duree: 2.3,
    notes: [
      [784, 0, 0.35],
      [988, 0.18, 0.35],
      [1175, 0.36, 0.55],
      [784, 1.1, 0.35],
      [988, 1.28, 0.35],
      [1175, 1.46, 0.7],
    ],
  },
  ecole: {
    nom: "Sonnerie d'école",
    type: "square",
    vol: 0.35,
    duree: 2,
    notes: Array.from({ length: 18 }, (_, i) => [i % 2 ? 740 : 880, i * 0.085, 0.085]),
  },
  bip: {
    nom: "Bip bip bip",
    type: "square",
    vol: 0.4,
    duree: 1.3,
    notes: [
      [1000, 0, 0.14],
      [1000, 0.24, 0.14],
      [1000, 0.48, 0.14],
    ],
  },
  xylo: {
    nom: "Xylophone",
    type: "triangle",
    duree: 1.9,
    notes: [
      [523, 0, 0.45],
      [659, 0.2, 0.45],
      [784, 0.4, 0.45],
      [1047, 0.6, 0.9],
    ],
  },
  coucou: {
    nom: "Coucou",
    type: "sine",
    duree: 2.4,
    notes: [
      [659, 0, 0.32],
      [523, 0.38, 0.55],
      [659, 1.2, 0.32],
      [523, 1.58, 0.55],
    ],
  },
  doux: {
    nom: "Tout doux",
    type: "sine",
    vol: 0.8,
    duree: 2.8,
    notes: [
      [523, 0, 1.1],
      [659, 0.55, 1.3],
    ],
  },
};
declarerDonnee("sons", "reglages/sons.json", { liste: [] }, { gros: true });
/** Joue un son de l'alarme par synthèse (oscillateurs du navigateur).
 *  @param {SonSynthetise} defaut le son : type d'onde, volume, durée, notes [fréquence, début, durée]
 *  @param {number} [vol] le volume, de 0 à 1 */
function rpSynth(defaut, vol = 1) {
  try {
    const audioCtx = contexteAudio(),
      departAudio = audioCtx.currentTime,
      volumeNote = 0.3 * (defaut.vol ?? 1) * vol;
    defaut.notes.forEach(([frequence, debut, duree]) => {
      const oscillateur = audioCtx.createOscillator(),
        gain = audioCtx.createGain();
      oscillateur.type = defaut.type || "sine";
      oscillateur.frequency.value = frequence;
      gain.gain.setValueAtTime(0, departAudio + debut);
      gain.gain.linearRampToValueAtTime(volumeNote, departAudio + debut + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, departAudio + debut + duree);
      oscillateur.connect(gain).connect(audioCtx.destination);
      oscillateur.start(departAudio + debut);
      oscillateur.stop(departAudio + debut + duree + 0.05);
    });
  } catch {
    // sans conséquence : sans son (audio indisponible ou bloqué), l'alarme reste visible à l'écran
  }
}
/** la sonnerie : en continu tant qu'une alarme n'est pas « notée » (ou coupée, ou reportée) */
const Sonnerie = {
  /** La clé de l'alarme qui sonne (identifiant et son), vide sans sonnerie. */
  cle: "",
  /** Le minuteur de la sonnerie synthétisée. @type {?number} */
  minut: null,
  /** Le son importé qui joue en boucle. @type {?HTMLAudioElement} */
  audio: null,
  /** Le son en cours d'essai. @type {?HTMLAudioElement} */
  essaiAudio: null,
  /** Les sons importés par l'enseignant. @returns {SonImporte[]} */
  perso() {
    return Store.get("sons").liste || [];
  },
  /** Les sons proposés : les sons intégrés, puis ceux que l'utilisateur a ajoutés, sous forme de paires
   *  [identifiant, nom].
   *  @returns {Array<[string, string]>} */
  liste() {
    return [
      ...Object.entries(SONS_RAPPEL).map(/** @returns {[string, string]} */ ([id, definition]) => [id, definition.nom]),
      ...this.perso().map(
        /** @param {{id: string, nom: string}} autreSon */ /** @returns {[string, string]} */ autreSon => [
          "perso:" + autreSon.id,
          "🎵 " + autreSon.nom,
        ]
      ),
    ];
  },
  /** @param {string} id */
  nom(id) {
    return (
      this.liste().find(/** @param {string[]} entree */ entree => entree[0] === id)?.[1] || SONS_RAPPEL.carillon.nom
    );
  },
  volume() {
    return Prefs.lire().rappelsVolume ?? 0.8;
  },
  /** Joue un son (intégré ou ajouté) ; en boucle, rend le minuteur ou le lecteur à arrêter, sinon rien. */
  /** @param {string} id @param {boolean} boucle @returns {?(HTMLAudioElement|number)} */
  lancer(id, boucle) {
    const vol = this.volume();
    if (String(id).startsWith("perso:")) {
      const x = this.perso().find(/** @param {{id: string}} autreSon */ autreSon => "perso:" + autreSon.id === id);
      if (x) {
        const lecteur = new Audio(x.data);
        lecteur.loop = boucle;
        lecteur.volume = Math.min(1, vol);
        lecteur.play().catch(() => {});
        return lecteur;
      }
      id = "carillon";
    }
    const definition = SONS_RAPPEL[id] || SONS_RAPPEL.carillon;
    rpSynth(definition, vol);
    return boucle ? setInterval(() => rpSynth(definition, this.volume()), (definition.duree + 0.7) * 1000) : null;
  },
  /** Coupe le son qui tourne en boucle. */
  arreter() {
    clearInterval(this.minut ?? undefined);
    this.minut = null;
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
    }
    this.cle = "";
  },
  /** Lance, change ou coupe la sonnerie selon les alarmes qui sonnent (un seul son à la fois). */
  /** @param {Entree[]} sonnent */
  maj(sonnent) {
    const jourIso = texteDeLaDate(maintenant()),
      x = sonnent
        .map(/** @param {Entree} entree */ entree => entree.x)
        .find(/** @param {Rappel} rappel */ rappel => rappel.son && !rappel.muet?.[jourIso]),
      cle = x ? x.id + "|" + (x.sonId || "carillon") : "";
    if (cle === this.cle) return;
    this.arreter();
    this.cle = cle;
    if (!x) return;
    const lecture = this.lancer(x.sonId || "carillon", true);
    if (lecture instanceof Audio) this.audio = lecture;
    else this.minut = lecture;
  },
  /** Retient le volume de la sonnerie dans les préférences. @param {number} volume de 0 à 1 */
  retenirVolume(volume) {
    Prefs.ecrire({ rappelsVolume: volume });
  },
  /** Règle le volume de la sonnerie qui tourne (rien si aucun son importé ne joue). @param {number} volume de 0 à 1 */
  regler(volume) {
    if (this.audio) this.audio.volume = volume;
  },
  /** Fait écouter un son une fois (essai), en coupant l'essai précédent. */
  /** @param {string} id */
  essai(id) {
    if (this.essaiAudio) {
      this.essaiAudio.pause();
      this.essaiAudio = null;
    }
    const lecture = this.lancer(id, false);
    if (lecture instanceof Audio) this.essaiAudio = lecture;
  },
  /** Ajoute un fichier son (3 Mo au plus) aux sons de l'utilisateur ; rend son identifiant, ou rien si le fichier
   *  est refusé. */
  /** @param {File} fichier */
  async importer(fichier) {
    if (!/^audio\//.test(fichier.type) && !/\.(mp3|wav|ogg|m4a)$/i.test(fichier.name))
      return toast("Choisissez un fichier son (mp3, wav, ogg, m4a).", "warn");
    if (fichier.size > 3e6)
      return toast("Ce son est trop lourd (3 Mo au plus) : prenez un extrait plus court.", "warn");
    const data = await /** @type {Promise<string>} */ (
      new Promise(resultat => {
        const lecteurFichier = new FileReader();
        lecteurFichier.onload = () => resultat(/** @type {string} */ (lecteurFichier.result));
        lecteurFichier.readAsDataURL(fichier);
      })
    );
    if (!/^data:audio\//.test(data) && !/^data:application\/octet-stream/.test(data))
      return toast("Fichier son illisible.", "warn");
    /** @type {{liste?: SonImporte[]}} */
    const donneesSons = structuredClone(Store.get("sons"));
    donneesSons.liste ||= [];
    const id = "s" + Date.now().toString(36);
    donneesSons.liste.push({
      id,
      nom: fichier.name.replace(/\.[^.]+$/, "").slice(0, 40),
      data: data.replace(/^data:application\/octet-stream/, "data:audio/mpeg"),
    });
    Store.set("sons", donneesSons);
    toast(`Son « ${esc(fichier.name)} » ajouté.`);
    return "perso:" + id;
  },
  /** Retire un son ajouté par l'utilisateur. */
  /** @param {string} id */
  retirer(id) {
    /** @type {{liste?: SonImporte[]}} */
    const donneesSons = structuredClone(Store.get("sons"));
    donneesSons.liste = (donneesSons.liste || []).filter(
      /** @param {{id: string}} autreSon */ autreSon => "perso:" + autreSon.id !== id
    );
    Store.set("sons", donneesSons);
  },
};
/** L'onglet Notes du panneau (notes.js), tel que Rappels l'appelle.
 *  @typedef {{notes: () => Rappel[], html: () => string, brancher: (conteneur: HTMLElement) => void,
 *    editeur: (conteneur: HTMLElement) => void}} OngletDesNotes */
/** Les rappels : le cœur (ce module : la liste, les états, l'heure) et les membres de ses parties, qui entrent par
 *  declarerPartie (le « ! » et l'alerte : rappels-alerte.js ; le panneau : rappels-panneau.js ; la saisie :
 *  rappels-formulaire.js).
 *  @typedef {CoeurDesRappels & import("./rappels-alerte.js").MembresDeLAlerte
 *    & import("./rappels-panneau.js").MembresDuPanneauDesRappels
 *    & import("./rappels-formulaire.js").MembresDuFormulaireDesRappels} MembresDesRappels */
/** Les membres écrits dans ce module.
 *  @typedef {{ongletNotes: ?OngletDesNotes, declarerOngletNotes: (onglet: OngletDesNotes) => void,
 *    declarerPartie: (partie: PartieDObjet<MembresDesRappels>) => void, enregistrer: (donnees: DonneesDesRappels) => void,
 *    editer: (x: ?BrouillonDeRappel) => void, poserOnglet: (onglet: string) => void, marquerEditionTuto: () => void,
 *    onglet: string, edition: ?BrouillonDeRappel, tous: boolean, cleAlerte: string, sons: Record<string, unknown>,
 *    liste: () => Rappel[], sauver: (modification: (liste: Rappel[]) => void) => void, nettoyer: () => void,
 *    retenirOnglet: (onglet: string) => void, heureEnMinutes: (h: string | undefined) => number,
 *    heure: (h: string | undefined) => string, notesVisibles: () => boolean, notesPermises: () => boolean,
 *    concerne: (x: Partial<Rappel>, date: Date) => boolean, etat: (x: Rappel, date?: Date) => ?string,
 *    etatDUneNote: (x: Rappel, jourIso: string) => ?string, aujourdhui: () => Entree[], libelle: (x: BrouillonDeRappel) => string,
 *    _alarmesSeules?: boolean}} CoeurDesRappels */
const Rappels = /** @type {MembresDesRappels} */ (
  /** @satisfies {CoeurDesRappels & ThisType<MembresDesRappels>} */ ({
    /** L'onglet Notes inscrit par notes.js (null tant qu'il n'est pas chargé). */
    ongletNotes: null,
    /** L'onglet Notes s'inscrit ici (notes.js, chargé après ce module) : le panneau lui demande ses notes, son écran et son éditeur.
     *  @param {OngletDesNotes} onglet l'onglet Notes */
    declarerOngletNotes(onglet) {
      this.ongletNotes = onglet;
    },
    /** Ajoute une partie de Rappels (rappels-alerte.js, rappels-panneau.js, rappels-formulaire.js) : une clé déjà présente
     *  est refusée. @param {PartieDObjet<MembresDesRappels>} partie les membres à ajouter */
    declarerPartie(partie) {
      for (const cle of Object.keys(partie)) {
        if (Object.hasOwn(this, cle))
          throw new Error(`Rappels.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
      }
    },
    /** Enregistre les alarmes et les notes (reglages/rappels.json) telles quelles : la nouvelle classe de l'édition
     *  Remplaçant. Les modifications passent par Rappels.sauver. @param {DonneesDesRappels} donnees */
    enregistrer(donnees) {
      Store.set("rappels", donnees);
    },
    /** La note ou l'alarme en cours de modification (null : aucune). @param {?BrouillonDeRappel} x */
    editer(x) {
      this.edition = x;
    },
    /** L'onglet affiché (« alarmes », « notes »…), sans rien enregistrer ni redessiner (visites, tutoriels, Accueil ;
     *  choisirOnglet, plus bas, l'enregistre et redessine). @param {string} onglet */
    poserOnglet(onglet) {
      this.onglet = onglet;
    },
    /** La modification en cours vient d'un tutoriel (rien n'est enregistré). */
    marquerEditionTuto() {
      if (this.edition) this.edition.__tuto = true;
    },
    /* onglet du panneau (Alarmes ou Notes, notes.js), retenu dans les préférences */
    onglet: (() => {
      try {
        return Prefs.lire().rappelsOnglet === "notes" ? "notes" : "alarmes";
      } catch {
        return "alarmes";
      }
    })(),
    edition: null,
    tous: false,
    cleAlerte: "",
    sons: {},
    liste() {
      return /** @type {DonneesDesRappels} */ (Store.get("rappels")).liste || [];
    },
    /** Modifie la liste des rappels (la fonction reçoit la liste), enregistre, puis redessine. */
    /** @param {(liste: Rappel[]) => void} modification */
    sauver(modification) {
      /** @type {DonneesDesRappels} */
      const donnees = structuredClone(Store.get("rappels"));
      donnees.liste ||= [];
      modification(donnees.liste);
      Store.set("rappels", donnees);
      this.maj(true);
      this.rendre();
    },
    /** Supprime les anciens rappels (plus de 30 jours) pour garder la liste courte. */
    nettoyer() {
      const lim = texteDeLaDate(ajouterJours(maintenant(), -30)),
        liste = this.liste();
      const garder = liste.filter(
        (/** @type {Rappel} */ rappel) =>
          rappel.keep ||
          !(
            rappel.quand === "date" &&
            (rappel.type === "alarme"
              ? /** @type {string} */ (rappel.date) < lim
              : rappel.fini && rappel.finiLe && rappel.finiLe < lim)
          )
      );
      if (garder.length < liste.length) Store.set("rappels", { ...Store.get("rappels"), liste: garder });
    },
    /** Retient l'onglet du panneau (Alarmes ou Notes) dans les préférences. @param {string} onglet */
    retenirOnglet(onglet) {
      Prefs.ecrire({ rappelsOnglet: onglet });
    },
    /** Une heure « 8:30 » en minutes depuis minuit. */
    /** @param {string | undefined} h */
    heureEnMinutes(h) {
      const [heures, minutes] = String(h || "0:0")
        .split(":")
        .map(Number);
      return heures * 60 + minutes;
    },
    /** @param {string | undefined} h */
    heure(h) {
      const [heures, minutes] = String(h).split(":");
      return `${+heures} h ${minutes}`;
    },
    /* dans l'onglet Alarmes, les notes ne sont pas montrées (elles ont leur onglet) */
    notesVisibles() {
      return !this._alarmesSeules && this.notesPermises();
    },
    /* les notes existent (pas dans l'édition remplaçant) */
    notesPermises() {
      return !document.body.classList.contains("modeRemp");
    },
    /** Dit si un rappel concerne ce jour (une date, chaque semaine ou chaque jour de classe). */
    /** @param {Partial<Rappel>} x @param {Date} date */
    concerne(x, date) {
      const jourIso = texteDeLaDate(date),
        jourSemaine = date.getDay();
      if (x.quand === "semaine") return (x.jours || []).includes(jourSemaine) && (!x.date || jourIso >= x.date);
      if (x.quand === "classe") return Calendrier.estEcole(date) && (!x.date || jourIso >= x.date);
      return x.type === "note" && x.garder !== false ? (x.date || "") <= jourIso : x.date === jourIso;
    },
    /* état aujourd'hui : null (pas aujourd'hui) · note : actif / fait · alarme : avenir / sonne / attente / vu */
    /** @param {Rappel} x @param {Date} [date] @returns {?string} */
    etat(x, date = maintenant()) {
      if (x.type === "note" && x.rappel === false) return null; // note sans rappel visuel (Notes)
      if (!this.concerne(x, date)) return null;
      const jourIso = texteDeLaDate(date);
      if (x.type === "note") return this.etatDUneNote(x, jourIso);
      if (x.vu?.[jourIso]) return "vu";
      if (x.report?.[jourIso] && date.getTime() < x.report[jourIso]) return "attente";
      return date.getHours() * 60 + date.getMinutes() >= this.heureEnMinutes(x.heure) - (x.avance || 0)
        ? "sonne"
        : "avenir";
    },
    /* l'état d'une note ce jour-là : faite (cochée), ou active ; une note à date finie disparaît les jours suivants */
    /** @param {Rappel} x @param {string} jourIso */
    etatDUneNote(x, jourIso) {
      if (x.quand === "date" && x.fini) return (x.finiLe || jourIso) >= jourIso ? "fait" : null;
      return x.fait?.[jourIso] ? "fait" : "actif";
    },
    /** Les rappels d'aujourd'hui avec leur état, les alarmes triées par heure. */
    /** @returns {Entree[]} */
    aujourdhui() {
      const instant = maintenant();
      return this.liste()
        .map(
          /** @param {Rappel} rappel */ rappel => ({ x: rappel, e: /** @type {string} */ (this.etat(rappel, instant)) })
        )
        .filter(
          /** @param {Entree} entree */ entree => entree.e && (entree.x.type === "alarme" || this.notesVisibles())
        )
        .sort(
          /** @param {Entree} entreeA @param {Entree} entreeB */
          (entreeA, entreeB) =>
            (entreeA.x.type === "alarme" ? this.heureEnMinutes(entreeA.x.heure) : -1) -
            (entreeB.x.type === "alarme" ? this.heureEnMinutes(entreeB.x.heure) : -1)
        );
    },
    /* le texte court d'un rappel : une note peut n'avoir qu'un titre ou une liste */
    /** @param {BrouillonDeRappel} x */
    libelle(x) {
      return String(
        x.type === "note" ? x.titre || x.texte || x.items?.find(i => i.texte)?.texte || "Note" : x.texte
      ).split("\n")[0];
    },
  })
);

export { RP_JOURS, SONS_RAPPEL, rpSynth, Sonnerie, Rappels };
