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
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { contexteAudio } from "../coeur/son-et-ecran.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";

declarerDonnee("rappels", "reglages/rappels.json", { liste: [] });
/** Les jours de classe (numéro de jour, nom) proposés pour un rappel « chaque semaine ». */
const RP_JOURS = [
  [1, "lundi"],
  [2, "mardi"],
  [3, "mercredi"],
  [4, "jeudi"],
  [5, "vendredi"],
];
const RP_AVANCE = [
  [0, "à l'heure"],
  [5, "5 min avant"],
  [10, "10 min avant"],
  [15, "15 min avant"],
  [30, "30 min avant"],
  [60, "1 h avant"],
];
/* sons de l'alarme : synthétisés (aucun fichier) ; on peut aussi importer ses propres sons */
/** Les sons de l'alarme, synthétisés (aucun fichier) : carillon, sonnerie, bip, xylophone, coucou, « tout doux »… */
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
 *  @param {object} defaut le son : type d'onde, volume, durée, notes [fréquence, début, durée]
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
  cle: "",
  minut: null,
  audio: null,
  essaiAudio: null,
  perso() {
    return Store.get("sons").liste || [];
  },
  /** Les sons proposés : les sons intégrés, puis ceux que l'utilisateur a ajoutés, sous forme de paires
   *  [identifiant, nom]. */
  liste() {
    return [
      ...Object.entries(SONS_RAPPEL).map(([id, definition]) => [id, definition.nom]),
      ...this.perso().map(autreSon => ["perso:" + autreSon.id, "🎵 " + autreSon.nom]),
    ];
  },
  nom(id) {
    return this.liste().find(entree => entree[0] === id)?.[1] || SONS_RAPPEL.carillon.nom;
  },
  volume() {
    return Prefs.lire().rappelsVolume ?? 0.8;
  },
  /** Joue un son (intégré ou ajouté) ; en boucle, rend le minuteur ou le lecteur à arrêter, sinon rien. */
  lancer(id, boucle) {
    const vol = this.volume();
    if (String(id).startsWith("perso:")) {
      const x = this.perso().find(autreSon => "perso:" + autreSon.id === id);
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
    clearInterval(this.minut);
    this.minut = null;
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
    }
    this.cle = "";
  },
  /** Lance, change ou coupe la sonnerie selon les alarmes qui sonnent (un seul son à la fois). */
  maj(sonnent) {
    const jourIso = texteDeLaDate(maintenant()),
      x = sonnent.map(entree => entree.x).find(rappel => rappel.son && !rappel.muet?.[jourIso]),
      cle = x ? x.id + "|" + (x.sonId || "carillon") : "";
    if (cle === this.cle) return;
    this.arreter();
    this.cle = cle;
    if (!x) return;
    const lecture = this.lancer(x.sonId || "carillon", true);
    if (lecture instanceof Audio) this.audio = lecture;
    else this.minut = lecture;
  },
  /** Fait écouter un son une fois (essai), en coupant l'essai précédent. */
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
  async importer(fichier) {
    if (!/^audio\//.test(fichier.type) && !/\.(mp3|wav|ogg|m4a)$/i.test(fichier.name))
      return toast("Choisissez un fichier son (mp3, wav, ogg, m4a).", "warn");
    if (fichier.size > 3e6)
      return toast("Ce son est trop lourd (3 Mo au plus) : prenez un extrait plus court.", "warn");
    const data = await new Promise(resultat => {
      const lecteurFichier = new FileReader();
      lecteurFichier.onload = () => resultat(lecteurFichier.result);
      lecteurFichier.readAsDataURL(fichier);
    });
    if (!/^data:audio\//.test(data) && !/^data:application\/octet-stream/.test(data))
      return toast("Fichier son illisible.", "warn");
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
  retirer(id) {
    const donneesSons = structuredClone(Store.get("sons"));
    donneesSons.liste = (donneesSons.liste || []).filter(autreSon => "perso:" + autreSon.id !== id);
    Store.set("sons", donneesSons);
  },
};
/* l'onglet Notes (notes.js) s'inscrit au chargement : le panneau l'appelle sans avoir à le connaître */
let ongletNotes = null;
/* vrai quand l'enseignant tape dans un champ du panneau : la boucle de chaque minute ne redessine pas sous ses doigts */
function enTrainDeSaisir(conteneur) {
  const actif = /** @type {HTMLInputElement} */ (document.activeElement); // un champ, ou n'importe quel élément
  if (!conteneur.contains(actif)) return false;
  if (actif.tagName === "TEXTAREA" || actif.tagName === "SELECT") return true;
  return actif.tagName === "INPUT" && !["checkbox", "radio", "button", "range"].includes(actif.type);
}
/* l'état d'une alarme dans la liste du jour : « C'est noté » si elle sonne, noté, reporté, ou à venir */
function etatDeLAlarmeHtml(x, e) {
  if (e === "sonne") return html`<button class="btn actionPrincipale" data-rappel-vu="${x.id}">C'est noté</button>`;
  if (e === "vu") return html`<span class="rappelVu">${html.brut(svg("coche", "iconeSvg iconeDansTexte"))}noté</span>`;
  if (e === "attente") return html`<span class="small">reporté</span>`;
  return html`<span class="small">à venir</span>`;
}
/* formulaire : ce qui manque pour enregistrer (texte, date, jours, heure), ou rien */
function erreurDuFormulaire(x) {
  if (!x.texte) return "Écrivez de quoi il faut se souvenir.";
  if (x.quand === "date" && !x.date) return "Choisissez la date.";
  if (x.quand === "semaine" && !x.jours?.length) return "Cochez au moins un jour.";
  if (x.type === "alarme" && !/^\d\d:\d\d$/.test(x.heure || "")) return "Choisissez l'heure.";
  return "";
}
/* le rappel à ranger, construit d'après le formulaire (les champs dans l'ordre où ils sont enregistrés) */
function rappelDuFormulaire(x) {
  const rappel = { id: x.id || "r" + Date.now().toString(36), type: x.type, texte: x.texte, quand: x.quand };
  // une date : celle choisie, sinon aujourd'hui pour un nouveau rappel (un rappel modifié garde la sienne, ajoutée plus loin)
  if (x.quand === "date") rappel.date = x.date;
  else if (!(x.date && x.id)) rappel.date = texteDeLaDate(maintenant());
  if (x.quand === "semaine") rappel.jours = x.jours;
  if (x.type === "alarme")
    Object.assign(rappel, { heure: x.heure, avance: x.avance || 0, son: !!x.son, sonId: x.sonId || "carillon" });
  if (x.type === "note" && x.quand === "date" && x.garder === false) rappel.garder = false;
  if (x.fini) Object.assign(rappel, { fini: true, finiLe: x.finiLe });
  if (x.fait) rappel.fait = x.fait;
  return rappel;
}
/* formulaire : les deux boutons du bas */
const ANNULER_ENREGISTRER_RAPPEL = html`<button class="btn" id="boutonAnnulerRappel">Annuler</button><button class="btn actionPrincipale" id="boutonEnregistrerRappel">Enregistrer</button>`;
/* formulaire : les trois façons de revenir d'un rappel */
const QUAND_REVIENT = [
  ["date", "📅 Un jour précis"],
  ["semaine", "Chaque semaine"],
  ["classe", "Chaque jour de classe"],
];
/* formulaire, « Chaque semaine » : une case par jour de classe */
function joursDeLaSemaineHtml(x) {
  const jour = ([j, nom]) =>
    html`<label class="caseACocher"><input type="checkbox" data-jour-semaine="${j}"${(x.jours || []).includes(j) && html` checked`}> ${nom}</label>`;
  return html`<div class="joursSemaineRappel">${RP_JOURS.map(jour)}</div>`;
}
/* formulaire d'une note : jusqu'à quand elle reste en jaune */
function noteEnJauneHtml(x) {
  const quand = x.quand === "date" ? "ce jour-là" : "ces jours-là";
  return html`<p class="small">La note reste en jaune ${quand}, jusqu'à ce que vous la cochiez.</p>`;
}
/** Les rappels : alarmes et notes, le « ! » de la barre, le panneau à deux onglets (Alarmes, Notes), l'alerte qui sonne et les sons de l'alarme (Sonnerie). */
const Rappels = {
  /** L'onglet Notes s'inscrit ici (notes.js, chargé après ce module) : le panneau lui demande ses notes, son écran et son éditeur.
   *  @param {{ notes: Function, html: Function, brancher: Function, editeur: Function }} onglet l'onglet Notes */
  declarerOngletNotes(onglet) {
    ongletNotes = onglet;
  },
  /** Enregistre les alarmes et les notes (reglages/rappels.json) telles quelles : la nouvelle classe de l'édition
   *  Remplaçant. Les modifications passent par Rappels.sauver. @param {object} donnees */
  enregistrer(donnees) {
    Store.set("rappels", donnees);
  },
  /** La note ou l'alarme en cours de modification (null : aucune). @param {object|null} x */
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
    return Store.get("rappels").liste || [];
  },
  /** Modifie la liste des rappels (la fonction reçoit la liste), enregistre, puis redessine. */
  sauver(modification) {
    const donnees = structuredClone(Store.get("rappels"));
    donnees.liste ||= [];
    modification(donnees.liste);
    Store.set("rappels", donnees);
    this.maj(true);
    this.rendre();
  },
  /** Une heure « 8:30 » en minutes depuis minuit. */
  heureEnMinutes(h) {
    const [heures, minutes] = String(h || "0:0")
      .split(":")
      .map(Number);
    return heures * 60 + minutes;
  },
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
  concerne(x, date) {
    const jourIso = texteDeLaDate(date),
      jourSemaine = date.getDay();
    if (x.quand === "semaine") return (x.jours || []).includes(jourSemaine) && (!x.date || jourIso >= x.date);
    if (x.quand === "classe") return Calendrier.estEcole(date) && (!x.date || jourIso >= x.date);
    return x.type === "note" && x.garder !== false ? (x.date || "") <= jourIso : x.date === jourIso;
  },
  /* état aujourd'hui : null (pas aujourd'hui) · note : actif / fait · alarme : avenir / sonne / attente / vu */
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
  etatDUneNote(x, jourIso) {
    if (x.quand === "date" && x.fini) return (x.finiLe || jourIso) >= jourIso ? "fait" : null;
    return x.fait?.[jourIso] ? "fait" : "actif";
  },
  /** Les rappels d'aujourd'hui avec leur état, les alarmes triées par heure. */
  aujourdhui() {
    const instant = maintenant();
    return this.liste()
      .map(rappel => ({ x: rappel, e: this.etat(rappel, instant) }))
      .filter(entree => entree.e && (entree.x.type === "alarme" || this.notesVisibles()))
      .sort(
        (entreeA, entreeB) =>
          (entreeA.x.type === "alarme" ? this.heureEnMinutes(entreeA.x.heure) : -1) -
          (entreeB.x.type === "alarme" ? this.heureEnMinutes(entreeB.x.heure) : -1)
      );
  },
  /* le texte court d'un rappel : une note peut n'avoir qu'un titre ou une liste */
  libelle(x) {
    return String(
      x.type === "note" ? x.titre || x.texte || x.items?.find(i => i.texte)?.texte || "Note" : x.texte
    ).split("\n")[0];
  },
  /* appelé chaque seconde par la boucle principale */
  maj(force) {
    const pastille = $("#chipRappel");
    if (!pastille) return;
    const entrees = this.aujourdhui(),
      sonnent = entrees.filter(entree => entree.e === "sonne"),
      notes = entrees.filter(entree => entree.e === "actif"),
      avenir = entrees.filter(entree => entree.e === "avenir" || entree.e === "attente");
    let classe = "";
    if (sonnent.length) classe = "sonne";
    else if (notes.length) classe = "note";
    if (pastille.dataset.classePastille !== classe || force) {
      pastille.className = classe;
      pastille.dataset.classePastille = classe;
    }
    const nombre = sonnent.length || notes.length;
    const contenu = html`<b>!</b>${nombre > 1 ? html`<i class="nb">${nombre}</i>` : ""}`;
    if (pastille.innerHTML !== String(contenu)) pastille.innerHTML = contenu;
    pastille.title = this.titreDeLaPastille(sonnent, notes, avenir);
    this.temoin(classe);
    this.alerte(sonnent, force);
  },
  /* l'info-bulle du « ! » : les alarmes qui sonnent, sinon les notes du jour, sinon la prochaine alarme */
  titreDeLaPastille(sonnent, notes, avenir) {
    if (sonnent.length) return "Rappel : " + sonnent.map(entree => entree.x.texte).join(" · ");
    if (notes.length) return "À ne pas oublier : " + notes.map(entree => this.libelle(entree.x)).join(" · ");
    if (avenir.length) return `Prochaine alarme : ${this.heure(avenir[0].x.heure)} · ${avenir[0].x.texte}`;
    return "Rappels : alarmes et notes à ne pas oublier";
  },
  /* le « ! » est toujours visible dans la barre de menus (l'ancien témoin des languettes rangées, #entRp, a disparu le
     11 novembre 2026) ; le corps de page garde ses classes rpNote / rpSonne (jaune : une note · rouge : une alarme) */
  temoin(classe) {
    document.body.classList.toggle("rpNote", classe === "note");
    document.body.classList.toggle("rpSonne", classe === "sonne");
  },
  /* bandeau d'alerte ; le son tourne en continu (Sonnerie) tant que ce n'est pas « noté » */
  alerte(sonnent, force) {
    // une clé par liste d'alarmes : le bandeau n'est redessiné que si la liste change
    const cle = sonnent.map(entree => entree.x.id).join(",");
    if (cle !== this.cleAlerte || force) {
      this.cleAlerte = cle;
      let bandeau = $("#rpAlerte");
      if (!sonnent.length) {
        bandeau?.remove();
      } else {
        if (!bandeau) {
          bandeau = el("div", { id: "rpAlerte", role: "alert" });
          document.body.append(bandeau);
        }
        const instant = maintenant(),
          minutes = instant.getHours() * 60 + instant.getMinutes();
        bandeau.innerHTML = html`${sonnent.map(({ x }) => this.alarmeDuBandeauHtml(x, instant, minutes))}`;
        bandeau
          .querySelectorAll("[data-rappel-vu]")
          .forEach(bouton => (bouton.onclick = () => this.vu(bouton.dataset.rappelVu)));
        bandeau
          .querySelectorAll("[data-rep]")
          .forEach(bouton => (bouton.onclick = () => this.reporter(bouton.dataset.rep)));
        bandeau.querySelectorAll("[data-muet]").forEach(
          bouton =>
            (bouton.onclick = () => {
              const jourIso = texteDeLaDate(maintenant());
              this.sauver(liste => {
                const x = liste.find(rappel => rappel.id === bouton.dataset.muet);
                if (x) x.muet = { [jourIso]: true };
              });
            })
        );
      }
    }
    Sonnerie.maj(sonnent);
  },
  /* une alarme du bandeau : texte, heure (dans combien de minutes), couper le son, « + 5 min », « C'est noté » */
  alarmeDuBandeauHtml(x, instant, minutes) {
    const reste = this.heureEnMinutes(x.heure) - minutes;
    let quand = "";
    if (reste > 0) quand = ` · dans ${reste} min`;
    else if (reste === 0) quand = " · maintenant";
    const couper =
      x.son && !x.muet?.[texteDeLaDate(instant)]
        ? html`<button class="btn" data-muet="${x.id}" title="Couper le son, l'alarme reste affichée">${html.brut(svg("muet"))}</button>`
        : "";
    const plusTard = html`<button class="btn" data-rep="${x.id}" title="Me le rappeler dans 5 minutes">+ 5 min</button>`,
      cestNote = html`<button class="btn actionPrincipale" data-rappel-vu="${x.id}">C'est noté</button>`;
    return html`<div class="bandeauAlarme"><span class="clocheAlarme">🔔</span><div class="texteAlarme"><b>${x.texte}</b><span>${this.heure(x.heure)}${quand}</span></div>
            ${couper}${plusTard}${cestNote}</div>`;
  },
  /** Marque une alarme comme « vue » aujourd'hui. */
  vu(id) {
    const jourIso = texteDeLaDate(maintenant());
    this.sauver(liste => {
      const x = liste.find(rappel => rappel.id === id);
      if (x) x.vu = { ...this.recents(x.vu), [jourIso]: true };
    });
  },
  /** Reporte une alarme de 5 minutes. */
  reporter(id) {
    const instant = maintenant(),
      jourIso = texteDeLaDate(instant);
    this.sauver(liste => {
      const x = liste.find(rappel => rappel.id === id);
      if (x) x.report = { [jourIso]: instant.getTime() + 5 * 60000 };
    });
  },
  /** Coche ou décoche une note du jour (ou la termine, si elle est à date). */
  cocher(id, coche) {
    const jourIso = texteDeLaDate(maintenant());
    this.sauver(liste => {
      const x = liste.find(rappel => rappel.id === id);
      if (!x) return;
      if (x.quand === "date") {
        x.fini = coche;
        if (coche) x.finiLe = jourIso;
        else delete x.finiLe;
      } else {
        x.fait = this.recents(x.fait);
        if (coche) x.fait[jourIso] = true;
        else delete x.fait[jourIso];
      }
    });
  },
  /* on ne garde que les 14 derniers jours dans « vu » et « fait » */
  recents(marques = {}) {
    const lim = texteDeLaDate(ajouterJours(maintenant(), -14));
    return Object.fromEntries(Object.entries(marques).filter(([cle]) => cle >= lim));
  },
  /** Supprime les anciens rappels (plus de 30 jours) pour garder la liste courte. */
  nettoyer() {
    const lim = texteDeLaDate(ajouterJours(maintenant(), -30)),
      liste = this.liste();
    const garder = liste.filter(
      rappel =>
        rappel.keep ||
        !(
          rappel.quand === "date" &&
          (rappel.type === "alarme" ? rappel.date < lim : rappel.fini && rappel.finiLe && rappel.finiLe < lim)
        )
    );
    if (garder.length < liste.length) Store.set("rappels", { ...Store.get("rappels"), liste: garder });
  },
  /** Le texte court qui dit quand revient un rappel (« chaque lundi », « le 3 décembre »…). */
  resume(x) {
    const quand = this.quandRevient(x);
    if (x.type !== "alarme") return quand;
    const avance = x.avance ? ` (${x.avance} min avant)` : "",
      son = x.son ? " · " + Sonnerie.nom(x.sonId || "carillon") : "";
    return `${quand}, ${this.heure(x.heure)}${avance}${son}`;
  },
  /* quand revient un rappel : chaque semaine, chaque jour de classe, une date, ou une note gardée jusqu'à ce qu'elle soit faite */
  quandRevient(x) {
    if (x.quand === "semaine")
      return (
        "chaque " +
        (x.jours || [])
          .map(j => RP_JOURS.find(repereJour => repereJour[0] === j)?.[1])
          .filter(Boolean)
          .join(", ")
      );
    if (x.quand === "classe") return "chaque jour de classe";
    if (x.type !== "note" || x.garder === false) return "le " + dateTexte(dateDuTexte(x.date));
    if (x.date && x.date > texteDeLaDate(maintenant()))
      return "à partir du " + dateTexte(dateDuTexte(x.date)) + ", jusqu'à ce que ce soit fait";
    return "jusqu'à ce que ce soit fait";
  },
  /* Aujourd'hui, demain, prochain jour de classe, lundi prochain */
  raccourcis() {
    const instant = maintenant(),
      propositions = [
        ["Aujourd'hui", texteDeLaDate(instant)],
        ["Demain", texteDeLaDate(ajouterJours(instant, 1))],
      ];
    let x = ajouterJours(instant, 1);
    for (let k = 0; k < 60 && !Calendrier.estEcole(x); k++) x = ajouterJours(x, 1);
    if (texteDeLaDate(x) !== propositions[1][1]) propositions.push(["Prochain jour de classe", texteDeLaDate(x)]);
    const lun = ajouterJours(instant, (8 - instant.getDay()) % 7 || 7);
    propositions.push(["Lundi prochain", texteDeLaDate(lun)]);
    return propositions.filter(
      (proposition, i, toutes) => toutes.findIndex(autreProposition => autreProposition[1] === proposition[1]) === i
    );
  },
  /* ---------- le panneau ---------- */
  /* le « ! » jaune (une note) ouvre l'onglet Notes ; rouge (une alarme) : Alarmes */
  ouvrir() {
    const entrees = this.aujourdhui();
    if (entrees.some(entree => entree.e === "sonne")) this.onglet = "alarmes";
    else if (entrees.some(entree => entree.x.type === "note" && entree.e === "actif")) this.onglet = "notes";
    return this.ouvrirPanneau();
  },
  /** Change d'onglet du panneau, le retient dans les préférences et redessine. */
  choisirOnglet(onglet) {
    this.onglet = onglet;
    Prefs.ecrire({ rappelsOnglet: onglet });
    this.edition = null;
    this.rendre(true);
  },
  /** Ouvre ou ferme le panneau des rappels (onglet retenu ou courant). */
  ouvrirPanneau() {
    Panneaux.basculer("rappels", { titre: "Rappels", icone: "cloche", largeur: 42, h: 50 }, conteneur => {
      this.corps = conteneur;
      this.edition = null;
      this.tous = false;
      this.rendre();
    });
  },
  /* deux onglets : Notes (notes.js), ou Alarmes (le panneau d'origine, sans les notes) */
  rendre(force) {
    const conteneur = this.corps;
    if (!conteneur?.isConnected) return;
    /* la boucle de chaque minute ne redessine pas sous les doigts */
    if (!force && enTrainDeSaisir(conteneur)) return;
    if (this.edition?.type === "note") return ongletNotes.editeur(conteneur);
    const notesOk = this.notesPermises();
    if (!notesOk) this.onglet = "alarmes";
    if (this.edition) return this.formulaire();
    const nombreAlarmes = this.aujourdhui().filter(
        entree => entree.x.type === "alarme" && ["sonne", "avenir", "attente"].includes(entree.e)
      ).length,
      nombreNotes = ongletNotes.notes().filter(note => !note.archive).length,
      jaune = this.aujourdhui().some(entree => entree.x.type === "note" && entree.e === "actif");
    const onglet = notesOk ? this.ongletsHtml(nombreAlarmes, nombreNotes, jaune) : "";
    if (this.onglet === "notes" && notesOk) {
      conteneur.innerHTML = html`<div class="panneauEnColonne panneauNotes">${onglet}${ongletNotes.html()}</div>`;
      ongletNotes.brancher(conteneur);
      conteneur
        .querySelectorAll("[data-cocher]")
        .forEach(i => (i.onchange = () => this.cocher(i.dataset.cocher, i.checked)));
    } else {
      this._alarmesSeules = true;
      try {
        this.rendreAlarmes();
      } finally {
        this._alarmesSeules = false;
      }
      $(".panneauEnColonne", conteneur)?.insertAdjacentHTML("afterbegin", onglet);
      const aide = $(".panneauEnColonne > p.small:last-child", conteneur);
      if (aide)
        aide.textContent =
          "Gris : rien à signaler · jaune : une note à ne pas oublier (onglet Notes) · rouge clignotant : une alarme.";
    }
    conteneur
      .querySelectorAll("[data-onglet-rappels]")
      .forEach(element => (element.onclick = () => this.choisirOnglet(element.dataset.ongletRappels)));
  },
  /* les deux onglets du panneau, chacun avec son nombre (la pastille des notes est jaune s'il en reste une à faire) */
  ongletsHtml(nombreAlarmes, nombreNotes, jaune) {
    const onglet = (cle, icone, nomOnglet, pastille) => {
      const debut = html`<button class="btn${this.onglet === cle ? " on" : ""}" data-onglet-rappels="${cle}" role="tab" aria-selected="${this.onglet === cle}">`;
      return html`${debut}${html.brut(svg(icone, "iconeSvg iconeDansTexte"))}${nomOnglet}${pastille}</button>`;
    };
    const pastilleAlarmes = nombreAlarmes ? html` <i class="pastilleNombreNotes">${nombreAlarmes}</i>` : "",
      classeNotes = jaune ? "pastilleNombreNotes jaune" : "pastilleNombreNotes",
      pastilleNotes = nombreNotes ? html` <i class="${classeNotes}">${nombreNotes}</i>` : "";
    return html`<div class="boutonsSegmentes rpOng" role="tablist">${onglet("alarmes", "cloche", "Alarmes", pastilleAlarmes)}
      ${onglet("notes", "notes", "Notes", pastilleNotes)}</div>`;
  },
  /** Dessine l'onglet Alarmes dans le panneau (ou le formulaire en cours). */
  rendreAlarmes() {
    const conteneur = this.corps;
    if (!conteneur?.isConnected) return;
    if (this.edition) return this.formulaire();
    conteneur.innerHTML = this.htmlAlarmes();
    this.brancherSons(conteneur);
    this.brancherAlarmes(conteneur);
  },
  /* l'onglet Alarmes : le jour, les rappels, la liste complète et les sons */
  htmlAlarmes() {
    const instant = maintenant(),
      entrees = this.aujourdhui(),
      tags = Calendrier.estEcole(instant) || Calendrier.tags(instant).length ? Calendrier.tags(instant) : [];
    const tout = this.liste().filter(rappel => rappel.type === "alarme" || this.notesVisibles());
    const calendrier = tags.length
      ? html`<div class="rpCal"><span class="small">Au calendrier :</span> ${tags.map(etiquette => Calendrier.tagHtml(etiquette))}</div>`
      : "";
    const nouvelleNote = this.notesVisibles()
      ? html`<button class="btn" data-nouvelle-note-ou-alarme="note">${html.brut(svg("notes", "iconeSvg iconeDansTexte"))}Nouvelle note</button>`
      : "";
    const nouvelleAlarme = html`<button class="btn actionPrincipale" data-nouvelle-note-ou-alarme="alarme">${html.brut(svg("cloche", "iconeSvg iconeDansTexte"))}Nouvelle alarme</button>`;
    const fleche = ouvert => html.brut(svg(ouvert ? "bas" : "suivant", "iconeSvg iconeDansTexte"));
    return html`<div class="panneauEnColonne">
      <h4>Aujourd'hui <span class="small">${dateTexte(instant)}</span></h4>
      <div class="rpListe">${entrees.length ? entrees.map(entree => this.ligneDuJourHtml(entree)) : html`<p class="small">Rien de prévu aujourd'hui.</p>`}</div>
      ${calendrier}
      <div class="boutonsNouveauRappel">${nouvelleAlarme}${nouvelleNote}</div>
      <button class="rpTous" id="rpTous">${fleche(this.tous)}Tous les rappels (${tout.length})</button>
      ${this.tous ? this.tousLesRappelsHtml(tout) : ""}
      <button class="rpTous" id="rpSons">${fleche(this.voirSons)}Sons des alarmes</button>
      ${this.voirSons ? this.sonsDesAlarmesHtml() : ""}
      <p class="small">Gris : rien à signaler · jaune : une note à ne pas oublier · rouge clignotant : une alarme.</p></div>`;
  },
  /* une ligne de la liste du jour : une note à cocher, ou une alarme avec son état et ses boutons */
  ligneDuJourHtml({ x, e }) {
    const modifier = html`<button class="btn mini" data-modifier="${x.id}" title="Modifier">${html.brut(svg("crayonEdit"))}</button>`;
    if (x.type === "note") {
      const faite = e === "fait";
      const caseACocher = html`<input type="checkbox" data-cocher="${x.id}"${faite && html` checked`}>`;
      return html`<label class="ligneRappel note${faite ? " fait" : ""}">${caseACocher}<span class="texteRappel">${x.texte}</span>${modifier}</label>`;
    }
    const avance = x.avance ? html` <span class="small">(${x.avance} min avant)</span>` : "";
    return html`<div class="ligneRappel alarme ${e}"><span class="heureRappel">${this.heure(x.heure)}</span><span class="texteRappel">${x.texte}${avance}</span>
          ${etatDeLAlarmeHtml(x, e)}${modifier}</div>`;
  },
  /* la liste dépliée de tous les rappels : texte, quand il revient, modifier, supprimer */
  tousLesRappelsHtml(tout) {
    // une ligne par rappel : son icône, son texte et quand il revient, puis modifier et supprimer
    const ligne = rappel => {
      const modifier = html`<button class="btn mini" data-modifier="${rappel.id}" title="Modifier">${html.brut(svg("crayonEdit"))}</button>`;
      const supprimer = html`<button class="btn mini" data-sup="${rappel.id}" title="Supprimer">${html.brut(svg("fermer"))}</button>`;
      const texteHtml = html`${rappel.texte}<br><span class="small">${this.resume(rappel)}</span>`;
      return html`<div class="ligneRappel ligneTousRappels"><span>${rappel.type === "alarme" ? "🔔" : "📝"}</span><span class="texteRappel">${texteHtml}</span>
        ${modifier}${supprimer}</div>`;
    };
    return html`<div class="rpListe">${tout.length ? tout.map(ligne) : html`<p class="small">Aucun rappel.</p>`}</div>`;
  },
  /* la section dépliée « Sons des alarmes » : volume, un son par ligne (écouter, retirer un son importé), importer */
  sonsDesAlarmesHtml() {
    // une ligne par son : son nom, écouter, et retirer s'il a été importé
    const son = ([id, nom]) => {
      const retirer = id.startsWith("perso:")
        ? html`<button class="btn mini" data-retirer-son="${id}" title="Retirer ce son">${html.brut(svg("fermer"))}</button>`
        : "";
      const ecouter = html`<button class="btn mini" data-ess="${id}" title="Écouter">${html.brut(svg("lectureMedia"))}</button>`;
      return html`<div class="ligneRappel ligneTousRappels"><span class="texteRappel">${nom}</span>${ecouter}${retirer}</div>`;
    };
    const boutonImporter = html`<button class="btn" id="rpImpS2">${html.brut(svg("importer", "iconeSvg iconeDansTexte"))}Ajouter mon son (mp3, wav…)</button>`;
    const importer = html`${boutonImporter}<input type="file" id="rpImpF2" accept="audio/*,.mp3,.wav,.ogg,.m4a" hidden>`;
    return html`<div class="rpSons"><label>Volume <input type="range" id="curseurVolumeSonnerie" min="0.1" max="1" step="0.05" value="${Sonnerie.volume()}"></label>
        <div class="rpListe">${Sonnerie.liste().map(son)}</div>
        ${importer}
        <p class="small">Le son choisi pour une alarme tourne en boucle jusqu'à « C'est noté », « + 5 min » ou 🔇.</p></div>`;
  },
  /* la section « Sons des alarmes » : volume, écoute, ajout et retrait d'un son */
  brancherSons(conteneur) {
    $("#rpSons", conteneur).onclick = () => {
      this.voirSons = !this.voirSons;
      this.rendre();
    };
    $("#curseurVolumeSonnerie", conteneur)?.addEventListener("input", evenement => {
      Prefs.ecrire({ rappelsVolume: +evenement.target.value });
      if (Sonnerie.audio) Sonnerie.audio.volume = +evenement.target.value;
    });
    $("#curseurVolumeSonnerie", conteneur)?.addEventListener("change", () => Sonnerie.essai("carillon"));
    conteneur
      .querySelectorAll("[data-ess]")
      .forEach(element => (element.onclick = () => Sonnerie.essai(element.dataset.ess)));
    conteneur.querySelectorAll("[data-retirer-son]").forEach(
      element =>
        (element.onclick = async () => {
          if (
            await Dialogue.confirmer("Retirer ce son ? Les alarmes qui l'utilisent reprendront le carillon.", {
              ok: "Retirer",
              danger: true,
            })
          ) {
            Sonnerie.retirer(element.dataset.retirerSon);
            this.rendre();
          }
        })
    );
    $("#rpImpS2", conteneur)?.addEventListener("click", () => $("#rpImpF2", conteneur).click());
    $("#rpImpF2", conteneur)?.addEventListener("change", async evenement => {
      const fichier = evenement.target.files[0];
      if (fichier && (await Sonnerie.importer(fichier))) this.rendre();
    });
  },
  /* cocher, noter, modifier, supprimer, créer un rappel ; déplier la liste complète */
  brancherAlarmes(conteneur) {
    // cocher un rappel, ou le marquer comme vu
    conteneur
      .querySelectorAll("[data-cocher]")
      .forEach(i => (i.onchange = () => this.cocher(i.dataset.cocher, i.checked)));
    conteneur
      .querySelectorAll("[data-rappel-vu]")
      .forEach(element => (element.onclick = () => this.vu(element.dataset.rappelVu)));
    // modifier : on travaille sur une copie, rangée seulement par « Enregistrer »
    conteneur.querySelectorAll("[data-modifier]").forEach(
      element =>
        (element.onclick = evenement => {
          evenement.preventDefault();
          this.edition = structuredClone(this.liste().find(rappel => rappel.id === element.dataset.modifier));
          this.rendre();
        })
    );
    // supprimer demande d'abord une confirmation
    conteneur.querySelectorAll("[data-sup]").forEach(
      element =>
        (element.onclick = async () => {
          const rappel = this.liste().find(rappel => rappel.id === element.dataset.sup);
          if (
            rappel &&
            (await Dialogue.confirmer(`Supprimer le rappel « ${esc(rappel.texte)} » ?`, {
              ok: "Supprimer",
              danger: true,
            }))
          )
            this.sauver(liste =>
              liste.splice(
                liste.findIndex(autreRappel => autreRappel.id === rappel.id),
                1
              )
            );
        })
    );
    // un nouveau rappel commence aujourd'hui, à l'heure du prochain quart d'heure
    conteneur.querySelectorAll("[data-nouvelle-note-ou-alarme]").forEach(
      element =>
        (element.onclick = () => {
          const type = element.dataset.nouvelleNoteOuAlarme,
            instant = maintenant(),
            quart = Math.ceil((instant.getHours() * 60 + instant.getMinutes() + 1) / 15) * 15;
          this.edition = {
            type,
            texte: "",
            quand: "date",
            date: texteDeLaDate(instant),
            sonId: "carillon",
            jours: [instant.getDay()].filter(j => j >= 1 && j <= 5),
            heure: `${String(Math.floor(quart / 60) % 24).padStart(2, "0")}:${String(quart % 60).padStart(2, "0")}`,
            avance: type === "alarme" ? 5 : 0,
            son: true,
          };
          this.rendre();
        })
    );
    $("#rpTous", conteneur).onclick = () => {
      this.tous = !this.tous;
      this.rendre();
    };
  },
  /* le formulaire d'alarme ne propose plus « note » : les notes ont leur onglet */
  formulaire() {
    if (this.edition?.type === "note") return ongletNotes.editeur(this.corps);
    this.formulaireAlarme();
    const segment = this.corps?.querySelector(".formulaireRappel [data-type-rappel]")?.closest(".boutonsSegmentes");
    if (segment && this.edition?.type === "alarme") segment.remove();
  },
  /** Dessine le formulaire d'une alarme (ou d'une note) et branche ses boutons. */
  formulaireAlarme() {
    const conteneur = this.corps,
      x = this.edition,
      estAlarme = x.type === "alarme",
      nouveau = !x.id;
    conteneur.innerHTML = this.htmlFormulaire(x, estAlarme, nouveau);
    const lire = () => this.lireFormulaire(conteneur, x);
    this.brancherJourEtSon(conteneur, x, lire);
    this.brancherChoix(conteneur, x, lire);
    this.brancherEnregistrer(conteneur, x, lire);
    setTimeout(() => {
      if (nouveau) $("#champTexteRappel", conteneur)?.focus();
    }, 30);
  },
  /* le formulaire d'une alarme (ou d'une note ancienne) : texte, quand, heure, son */
  htmlFormulaire(x, estAlarme, nouveau) {
    let enTete = "Modifier le rappel";
    if (nouveau) enTete = estAlarme ? "Nouvelle alarme" : "Nouvelle note";
    const boutonAlarme = html`<button class="btn${estAlarme ? " on" : ""}" data-type-rappel="alarme">${html.brut(svg("cloche", "iconeSvg iconeDansTexte"))}Alarme</button>`;
    const boutonNote = html`<button class="btn${estAlarme ? "" : " on"}" data-type-rappel="note">${html.brut(svg("notes", "iconeSvg iconeDansTexte"))}Note à ne pas oublier</button>`;
    const typeDeRappel = html`${boutonAlarme}${boutonNote}`;
    const exemple = estAlarme
      ? "Ex. : départ piscine, rendez-vous avec les parents de…"
      : "Ex. : rapporter les autorisations de sortie";
    const champTexte = html`<input type="text" id="champTexteRappel" maxlength="120" value="${x.texte}" placeholder="${exemple}">`;
    const quand = ([cle, libelle]) =>
      html`<button class="btn${x.quand === cle ? " on" : ""}" data-quand="${cle}">${libelle}</button>`;
    const supprimer = nouveau
      ? ""
      : html`<button class="btn danger" id="boutonSupprimerRappel">Supprimer</button><span style="flex:1"></span>`;
    return html`<div class="panneauEnColonne formulaireRappel">
      <h4>${enTete}</h4>
      <div class="boutonsSegmentes">${typeDeRappel}</div>
      <label>${estAlarme ? "Pour quoi ?" : "Quoi ?"}${champTexte}</label>
      <div class="boutonsSegmentes">${QUAND_REVIENT.map(quand)}</div>
      ${x.quand === "date" ? this.formulaireJourHtml(x, estAlarme) : ""}
      ${x.quand === "semaine" ? joursDeLaSemaineHtml(x) : ""}
      ${estAlarme ? this.formulaireHeureEtSonHtml(x) : noteEnJauneHtml(x)}
      <div class="boutonsDialogue">${supprimer}${ANNULER_ENREGISTRER_RAPPEL}</div></div>`;
  },
  /* formulaire, « Un jour précis » : la date, les raccourcis (aujourd'hui, demain…), et pour une note « la garder en jaune » */
  formulaireJourHtml(x, estAlarme) {
    const jour = x.date || texteDeLaDate(maintenant());
    const raccourci = ([libelle, valeur]) =>
      html`<button class="btn mini${jour === valeur ? " on" : ""}" data-jour-rapide="${valeur}">${libelle}</button>`;
    const coche = x.garder === false ? "" : html` checked`;
    const garder = estAlarme
      ? ""
      : html`<label class="caseACocher"><input type="checkbox" id="rpGarder"${coche}> si elle n'est pas cochée ce jour-là, la garder en jaune les jours suivants</label>`;
    return html`<div class="rpJour"><label>Le <input type="date" id="rpDate" value="${jour}"></label>
        <span class="boutonsSegmentes">${this.raccourcis().map(raccourci)}</span><span class="small" id="rpJourT">${dateTexte(dateDuTexte(jour))}</span></div>
        ${garder}`;
  },
  /* formulaire d'une alarme : l'heure, l'avance, le son (choisir, écouter, importer le sien) */
  formulaireHeureEtSonHtml(x) {
    const avance = ([valeur, libelle]) =>
      html`<option value="${valeur}"${(x.avance || 0) === valeur && html` selected`}>${libelle}</option>`;
    const son = ([valeur, libelle]) =>
      html`<option value="${valeur}"${(x.sonId || "carillon") === valeur && html` selected`}>${libelle}</option>`;
    const ecouter = html`<button class="btn mini" id="rpEcoute" title="Écouter le son choisi">${html.brut(svg("lectureMedia"))} écouter</button>`;
    const importer = html`<button class="btn mini" id="rpImpS" title="Ajouter votre propre son (mp3, wav…)">${html.brut(svg("importer", "iconeSvg iconeDansTexte"))}Mon son…</button>`;
    const boutonsDuSon = html`${ecouter}${importer}<input type="file" id="rpImpF" accept="audio/*,.mp3,.wav,.ogg,.m4a" hidden>`;
    return html`<div class="rpHeure"><label>À <input type="time" id="champHeureRappel" value="${x.heure}"></label>
        <label>Prévenir <select id="choixAvanceRappel">${RP_AVANCE.map(avance)}</select></label>
        <label class="caseACocher"><input type="checkbox" id="caseSonRappel"${!!x.son && html` checked`}> avec un son, en continu jusqu'à « C'est noté »</label></div>
        <div class="rpHeure"><label>Son <select id="rpSonId">${Sonnerie.liste().map(son)}</select></label>
        ${boutonsDuSon}</div>`;
  },
  /* recopie le formulaire dans le rappel en cours d'édition */
  lireFormulaire(conteneur, x) {
    x.texte = $("#champTexteRappel", conteneur).value;
    if ($("#rpDate", conteneur)) x.date = $("#rpDate", conteneur).value;
    if (x.quand === "semaine")
      x.jours = [...conteneur.querySelectorAll("[data-jour-semaine]")]
        .filter(i => i.checked)
        .map(i => +i.dataset.jourSemaine);
    if ($("#champHeureRappel", conteneur)) {
      x.heure = $("#champHeureRappel", conteneur).value;
      x.avance = +$("#choixAvanceRappel", conteneur).value;
      x.son = $("#caseSonRappel", conteneur).checked;
      x.sonId = $("#rpSonId", conteneur).value;
    }
    if ($("#rpGarder", conteneur)) x.garder = $("#rpGarder", conteneur).checked;
  },
  /* choix du jour (raccourcis, date) et du son (importer un son) */
  brancherJourEtSon(conteneur, x, lire) {
    conteneur.querySelectorAll("[data-jour-rapide]").forEach(
      bouton =>
        (bouton.onclick = () => {
          lire();
          x.date = bouton.dataset.jourRapide;
          this.formulaire();
        })
    );
    $("#rpDate", conteneur)?.addEventListener("change", evenement => {
      x.date = evenement.target.value;
      const titre = $("#rpJourT", conteneur);
      if (titre && x.date) titre.textContent = dateTexte(dateDuTexte(x.date));
      conteneur
        .querySelectorAll("[data-jour-rapide]")
        .forEach(element => element.classList.toggle("on", element.dataset.jourRapide === x.date));
    });
    $("#rpImpS", conteneur)?.addEventListener("click", () => $("#rpImpF", conteneur).click());
    $("#rpImpF", conteneur)?.addEventListener("change", async evenement => {
      const fichier = evenement.target.files[0];
      if (!fichier) return;
      lire();
      const id = await Sonnerie.importer(fichier);
      if (id) {
        x.sonId = id;
        x.son = true;
        this.formulaire();
        Sonnerie.essai(id);
      }
    });
  },
  /* Entrée valide ; type, quand, écoute, Annuler, Supprimer */
  brancherChoix(conteneur, x, lire) {
    // Entrée dans un champ de texte valide le formulaire
    conteneur.querySelector(".formulaireRappel").addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter" && evenement.target.tagName === "INPUT" && evenement.target.type === "text")
        $("#boutonEnregistrerRappel", conteneur).click();
    });
    // changer de type ou de moment : on relit d'abord ce qui est saisi (lire), puis on redessine le formulaire
    conteneur.querySelectorAll("[data-type-rappel]").forEach(
      bouton =>
        (bouton.onclick = () => {
          lire();
          x.type = bouton.dataset.typeRappel;
          if (x.type === "note" && x.quand === "date") x.date = texteDeLaDate(maintenant());
          this.formulaire();
        })
    );
    conteneur.querySelectorAll("[data-quand]").forEach(
      bouton =>
        (bouton.onclick = () => {
          lire();
          x.quand = bouton.dataset.quand;
          this.formulaire();
        })
    );
    $("#rpEcoute", conteneur)?.addEventListener("click", () => Sonnerie.essai($("#rpSonId", conteneur).value));
    $("#boutonAnnulerRappel", conteneur).onclick = () => {
      this.edition = null;
      this.rendre();
    };
    // supprimer depuis le formulaire : confirmation, puis retour à la liste
    $("#boutonSupprimerRappel", conteneur)?.addEventListener("click", async () => {
      if (await Dialogue.confirmer(`Supprimer le rappel « ${esc(x.texte)} » ?`, { ok: "Supprimer", danger: true })) {
        this.edition = null;
        this.sauver(liste =>
          liste.splice(
            liste.findIndex(rappel => rappel.id === x.id),
            1
          )
        );
      }
    });
  },
  /* Enregistrer : contrôle, construit le rappel, le range */
  brancherEnregistrer(conteneur, x, lire) {
    $("#boutonEnregistrerRappel", conteneur).onclick = () => {
      lire();
      x.texte = x.texte.trim();
      const erreur = erreurDuFormulaire(x);
      if (erreur) return toast(erreur, "warn");
      const rappel = rappelDuFormulaire(x);
      const avant = this.liste().find(rappel => rappel.id === x.id);
      if (x.type === "alarme" && avant?.vu && avant.heure === x.heure && avant.avance === x.avance)
        rappel.vu = avant.vu;
      if (x.quand !== "date" && x.id && x.date) rappel.date = x.date;
      this.edition = null;
      this.sauver(liste => {
        const i = liste.findIndex(autreRappel => autreRappel.id === rappel.id);
        if (i >= 0) liste[i] = rappel;
        else liste.push(rappel);
      });
      toast(`${x.type === "alarme" ? "Alarme" : "Note"} enregistrée : ${esc(rappel.texte)}.`);
    };
  },
};

export { RP_JOURS, SONS_RAPPEL, rpSynth, Sonnerie, Rappels };
