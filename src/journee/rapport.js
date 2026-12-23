/* Le rapport de la semaine (Rapport : rédiger, enregistrer dans le dossier « rapports », ouvrir), les documents liés à
   une séance (documentsLies : colonne « Matériel », dont la ligne « Documents : … » d'un cahier journal ;
   documentsLiesEnPieces : les mêmes, en pièces jointes de la journée), la dernière semaine finie (SemaineFinie), et deux mises en forme
   (hhmm, mdVersHtml).
   Couche : fonctions (journee/). Emploie le déroulé (entreeBilan, STATUTS), le modèle (edt-modele.js), le calendrier,
     les documents du dossier (Docs) et le socle ; s'inscrit auprès du déroulé (EcranJournee.declarerFin).
   Données : écrit rapports/rapport-semaine-du-AAAA-MM-JJ.md dans le dossier de la classe ; lit les fichiers du jour et le bilan
     de la semaine (Store « cj »).
   Accroches : déclare l'action « rapport-semaine » de l'assistant (Actions.declarer) ; la journée finie, le rapport se
     met à jour après chaque geste (EcranJournee.declarerFin).
   Pourquoi ainsi : lundiDe (le lundi d'une semaine) est dans calendrier/ : les métiers l'importaient
     d'ici. */
import { ajouterJours, Calendrier, dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Code } from "../coeur/code-protection.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import {
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  plage,
  texteDeLaDate,
  texteDeRecherche,
} from "../coeur/temps.js";
import { Docs } from "../documents/documents.js";
import { nomClasse } from "../eleves/eleves-et-appel.js";
import { EcranJournee, entreeBilan, STATUTS } from "./deroule.js";
import { creneaux, EdtDonnees, planDuJour, prochainJourDeClasse } from "./edt-modele.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").EntreeDuJournal} EntreeDuJournal */
/** @typedef {import("./edt-modele.js").JourPrepare} JourPrepare */
/** @typedef {import("../eleves/eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** @typedef {import("./pieces-jointes.js").Ressource} Ressource */
/** Un document du dossier de la classe (entrée de Docs.index) : son nom, son chemin sous documents/, son nom de
 *  recherche (base) et son fichier. @typedef {{nom: string, chemin: string, base: string,
 *  h: FileSystemFileHandle}} DocumentDuDossier */

/* ---------- Documents liés à une séance (colonne « Matériel ») ---------- */
/* la ligne qui cite les documents dans le matériel d'un cahier journal préparé : « Documents : S12, Lect - Rév B D G » */
const LIGNE_DOCUMENTS = /(?:^|\n)\s*documents?\s*:\s*([^\n]+)/i;

/** le détail des activités qui ne sont pas toutes faites : en partie, pas faites, créneaux passés, non renseignées
 *  @param {Object<string, number>} compte le nombre de lignes de chaque signe */
function detailDesStatuts(compte) {
  return [
    ["½", "en partie"],
    ["✕", "pas faites"],
    ["↷", "créneaux passés"],
    ["?", "non renseignées"],
  ]
    .filter(([signe]) => compte[signe])
    .map(([signe, libelle]) => ` · ${libelle} : ${compte[signe]}`)
    .join("");
}

/** la ligne « Plan suivi » d'un jour : sa source, le remplaçant, le nombre d'absents
 *  @param {?JourPrepare} planLu @param {Partial<FichierDuJour>} jour le fichier du jour */
function planSuivi(planLu, jour) {
  const absents = jour.absents?.length;
  let texte = `Plan suivi : ${planLu ? planLu.source : "emploi du temps type"}`;
  if (jour.remplacant) texte += " · journée assurée par un·e remplaçant·e";
  if (absents) texte += ` · ${absents} absent${absents > 1 ? "s" : ""}`;
  return texte;
}

/** Les noms cités par la ligne « Documents : … » du matériel, sans les remarques entre parenthèses
 *  (« (capture à ajouter) ») ni l'extension. @param {string|undefined} materiel @returns {string[]} noms de recherche */
function nomsCites(materiel) {
  const ligne = String(materiel || "").match(LIGNE_DOCUMENTS);
  if (!ligne) return [];
  return ligne[1]
    .split(/[,;]/)
    .map(nom => texteDeRecherche(nom.replace(/\([^)]*\)/g, "").replace(/\.(pdf|docx|png|jpe?g|gif|webp|svg)\s*$/i, "")))
    .filter(Boolean);
}

/** Les documents du dossier liés à une activité : d'abord ceux que la ligne « Documents : … » du matériel cite par
 *  leur nom exact (tous), puis ceux dont le nom apparaît dans le matériel ou la séance (quatre au plus).
 *  @param {?ActiviteDuJour|undefined} creneau une activité @returns {DocumentDuDossier[]} les entrées de Docs.index */
function documentsLies(creneau) {
  if (!creneau || !Docs.index.length) return [];
  const cites = /** @type {DocumentDuDossier[]} */ (
    nomsCites(creneau.materiel)
      .map(nom => /** @type {DocumentDuDossier[]} */ (Docs.index).find(document => document.base === nom))
      .filter(Boolean)
  );
  const texte = " " + texteDeRecherche([creneau.materiel, creneau.contenu].filter(Boolean).join(" ")) + " ";
  if (texte.trim().length < 3) return [...new Set(cites)];
  const devines = /** @type {DocumentDuDossier[]} */ (Docs.index)
    .filter(document => document.base.length >= 3 && texte.includes(" " + document.base + " "))
    .slice(0, 4);
  return [...new Set([...cites, ...devines])];
}

/** Les documents liés à une activité, écrits comme des documents joints ({type: "doc", nom, chemin}) pour s'ouvrir
 *  depuis la journée de l'Accueil ; sans ceux qui lui sont déjà joints. @param {?ActiviteDuJour|undefined} creneau une activité
 *  @returns {Ressource[]} */
function documentsLiesEnPieces(creneau) {
  const dejaJoints = new Set(
    (creneau?.ressources || []).map((/** @type {Ressource} */ ressource) => ressource.chemin).filter(Boolean)
  );
  return documentsLies(creneau)
    .map(document => ({ type: "doc", nom: document.nom, chemin: "documents/" + document.chemin }))
    .filter(piece => !dejaJoints.has(piece.chemin));
}

/* ---------- Rapport de la semaine ---------- */
/** L'heure d'une date ISO, écrite « 9 h 05 » ; « » sans date. @param {string} isoStr @returns {string} */
const hhmm = isoStr => {
  if (!isoStr) return "";
  const date = new Date(isoStr);
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
};
/** une case de tableau markdown ne peut contenir ni « | » ni retour à la ligne @param {unknown} valeur */
const caseMarkdown = valeur =>
  String(valeur || "")
    .replace(/\|/g, "/")
    .replace(/\n/g, " ");
/** le statut d'une ligne : son icône et son nom, ou « non renseignée » @param {?{icone: string, nom: string}} statut */
const texteDuStatut = statut => (statut ? statut.icone + " " + statut.nom : "? non renseignée");
/** la note de l'enseignant, puis celle du remplaçant @param {?EntreeDuJournal} e */
const noteDeLActivite = e =>
  [e?.note, e?.noteRemplacant ? "Remplaçant : " + e.noteRemplacant : ""].filter(Boolean).join(" / ");
/** La ligne de tableau d'une activité, sa ligne « À reprendre » si elle est faite en partie, pas faite ou passée, et
 *  si elle est faite.
 *  @param {ActiviteDuJour} creneau @param {number} i @param {Date} date @param {EntreeDuJournal[]} journal
 *  @returns {{ligne: string, reprise: ?string, faite: boolean}} */
function ligneDActivite(creneau, i, date, journal) {
  const e = entreeBilan(journal, creneau, i);
  const statutLigne = e?.statut ? STATUTS[/** @type {keyof typeof STATUTS} */ (e.statut)] : null;
  const reel = e?.debut && e?.fin ? `${hhmm(e.debut)} – ${hhmm(e.fin)}` : "";
  const note = noteDeLActivite(e);
  const ligne =
    `| ${plage(creneau)} | ${caseMarkdown(creneau.titre)} | ${caseMarkdown(creneau.contenu || creneau.detail)} ` +
    `| ${texteDuStatut(statutLigne)} | ${reel} | ${caseMarkdown(note)} |`;
  const aReprendre = e && ["partiel", "nonfait", "passe"].includes(/** @type {string} */ (e.statut));
  const contenuRepris = creneau.contenu ? " : " + creneau.contenu : "",
    noteReprise = note ? " — " + note : "";
  const reprise = aReprendre
    ? `- ${majuscule(JOURS[date.getDay()])} · ${creneau.titre} (${/** @type {{nom: string}} */ (statutLigne).nom.toLowerCase()})${contenuRepris}${noteReprise}`
    : null;
  return { ligne, reprise, faite: e?.statut === "fait" };
}

/** Le rapport de la semaine : rédiger (texte), enregistrer dans le dossier « rapports » (ecrire), ouvrir. */
const Rapport = {
  /** le lundi de la semaine montrée (posé par ouvrir avant tout dessin) @type {Date} */
  lundi: /** @type {Date} */ (/** @type {unknown} */ (null)),
  /** le corps du panneau du rapport ouvert @type {?HTMLElement} */
  corps: null,
  /** le texte, puis le décompte : faites en partie, pas faites, passées, non renseignées
   *  @param {Date} lundi @returns {Promise<string>} */
  async texte(lundi) {
    const texte = await this.rediger(lundi),
      motif = /\| (✓|½|✕|↷|\?) /g,
      /** @type {Object<string, number>} */
      compte = { "✓": 0, "½": 0, "✕": 0, "↷": 0, "?": 0 };
    let x;
    while ((x = motif.exec(texte))) compte[x[1]]++;
    return texte.replace(
      /Activités faites : (\d+) sur (\d+)\./,
      (cumul, element, position) => `Activités faites : ${element} sur ${position}${detailDesStatuts(compte)}.`
    );
  },
  /** Rédige le rapport de la semaine. @param {Date} lundi @returns {Promise<string>} */
  async rediger(lundi) {
    // le rapport est un texte (markdown) construit ligne par ligne
    const lignes = [],
      /** @type {string[]} */
      aReprendre = [];
    const vendredi = ajouterJours(lundi, 4);
    lignes.push(
      `# Rapport de la semaine du ${dateTexte(lundi)} au ${dateTexte(vendredi)}`,
      "",
      `Classe : ${nomClasse()} · généré par Glacis le ${dateTexte(maintenant())} à ${heureTexte(maintenant().getHours() * 60 + maintenant().getMinutes())}.`,
      "",
      "Légende : ✓ faite · ½ faite en partie · ✕ pas faite · ↷ créneau passé · ? non renseignée",
      ""
    );
    let total = 0,
      faites = 0;
    // un bloc par jour d'école de la semaine, du lundi au vendredi
    for (let k = 0; k < 5; k++) {
      const date = ajouterJours(lundi, k);
      if (!Calendrier.estEcole(date)) continue;
      const plan = creneaux(date) || [];
      const j = (await Store.lireCle("jour:" + texteDeLaDate(date))) || {};
      const etatDeroule = j.deroule || { journal: [] };
      const planDuJourLu = planDuJour(date);
      lignes.push(`## ${majuscule(dateTexte(date))}`, "", planSuivi(planDuJourLu, j), "");
      lignes.push("| Prévu | Activité | Contenu prévu | Statut | Réel | Note |", "|---|---|---|---|---|---|");
      // une ligne de tableau par activité (les pauses sont sautées) ; le statut vient du bilan du jour
      plan.forEach((creneau, i) => {
        if (creneau.type === "pause") return;
        const activite = ligneDActivite(creneau, i, date, etatDeroule.journal);
        total++;
        if (activite.faite) faites++;
        lignes.push(activite.ligne);
        if (activite.reprise) aReprendre.push(activite.reprise);
      });
      if (j.messageRemplacant) lignes.push("", `Message du remplaçant : ${j.messageRemplacant}`);
      lignes.push("");
    }
    // fin du rapport : à reprendre, bilan de l'enseignant, décompte des activités faites
    lignes.push("## À reprendre", "", ...(aReprendre.length ? aReprendre : ["Rien à reprendre."]), "");
    const bilan = Store.get("cj").bilans?.[texteDeLaDate(lundi)];
    lignes.push(
      "## Bilan de l'enseignant",
      "",
      bilan || "(aucun)",
      "",
      `Activités faites : ${faites} sur ${total}.`,
      ""
    );
    return lignes.join("\n");
  },
  /** @param {Date} lundi @returns {string} */
  nomFichier(lundi) {
    return `rapports/rapport-semaine-du-${texteDeLaDate(lundi)}.md`;
  },
  /** Écrit le rapport de la semaine dans un fichier. @param {Date} lundi */
  async ecrire(lundi) {
    if (!Store.dir) return false;
    try {
      await Store.ecrire(this.nomFichier(lundi), await this.texte(lundi));
      return true;
    } catch {
      return false;
    }
  },
  /** Ouvre le rapport de la semaine. @param {Date} [lundi] */
  async ouvrir(lundi) {
    if (!(await Code.exiger("Rapport de la semaine"))) return;
    this.lundi = lundi || lundiDe(maintenant());
    Panneaux.fermer("rapport");
    Panneaux.ouvrir(
      "rapport",
      { titre: "Rapport de la semaine", icone: "fichier", largeur: 74, h: 46 },
      (/** @type {HTMLElement} */ bouton) => {
        this.corps = bouton;
        this.rendre();
      }
    );
  },
  /** Dessine le rapport de la semaine. */
  async rendre() {
    const corps = /** @type {HTMLElement} */ (this.corps);
    // texte de la semaine et bilan écrit par l'enseignant (facultatif)
    const texte = await this.texte(this.lundi);
    const bilan = Store.get("cj").bilans?.[texteDeLaDate(this.lundi)] || "";
    // le panneau : semaine avec flèches, texte du rapport, zone du bilan, boutons
    const ouEstLeRapport = Store.dir
      ? html`Enregistré dans <b>${this.nomFichier(this.lundi)}</b> : vous pouvez utiliser ce fichier pour préparer la suite.`
      : "Dossier non connecté : utilisez « Télécharger ».";
    const rapportHtml = mdVersHtml(texte);
    corps.innerHTML = html`<div class="panneauEnColonne">
      <div class="enTeteNavigation"><button class="btn" data-saut-jours="-7">‹</button><b>Semaine du ${dateTexte(this.lundi)}</b><button class="btn" data-saut-jours="7">›</button></div>
      <div class="texteRapport">${rapportHtml}</div>
      <label class="small">Mon bilan de la semaine (facultatif, ajouté au rapport) :</label>
      <textarea id="rapportBilan" rows="2">${bilan}</textarea>
      <div class="rangeeBoutonsBas"><span class="small">${ouEstLeRapport}</span><span style="flex:1"></span>
        <button class="btn" id="boutonCopierRapportSemaine">Copier le texte</button>\
<button class="btn" id="boutonTelechargerRapportSemaine">Télécharger</button>\
<button class="btn actionPrincipale" id="boutonValiderRapportSemaine">${Store.dir ? "Enregistrer" : "Fermer"}</button></div></div>`;
    // flèches : semaine précédente ou suivante (7 jours)
    corps.querySelectorAll("[data-saut-jours]").forEach(
      (/** @type {HTMLElement} */ element) =>
        (element.onclick = () => {
          this.lundi = ajouterJours(this.lundi, +(/** @type {string} */ (element.dataset.sautJours)));
          this.rendre();
        })
    );
    // le bilan est enregistré avec le cahier journal, puis le rapport se redessine pour l'inclure
    elementExige("#rapportBilan", corps).onchange = evenement => {
      const copie = structuredClone(Store.get("cj"));
      copie.bilans = {
        ...(copie.bilans || {}),
        [texteDeLaDate(this.lundi)]: /** @type {HTMLTextAreaElement} */ (evenement.target).value.trim(),
      };
      EdtDonnees.enregistrerCj(copie);
      this.rendre();
    };
    // copier et télécharger refont le texte au moment du clic
    elementExige("#boutonCopierRapportSemaine", corps).onclick = async () => {
      try {
        await navigator.clipboard.writeText(await this.texte(this.lundi));
        toast("Rapport copié dans le presse-papiers.");
      } catch {
        toast("Copie impossible dans ce navigateur.", "warn");
      }
    };
    elementExige("#boutonTelechargerRapportSemaine", corps).onclick = async () => {
      telechargerFichier(
        new Blob([await this.texte(this.lundi)], { type: "text/markdown" }),
        this.nomFichier(this.lundi).split("/")[1]
      );
    };
    elementExige("#boutonValiderRapportSemaine", corps).onclick = async () => {
      if (Store.dir && (await this.ecrire(this.lundi))) toast("Rapport enregistré dans le dossier « rapports ».");
      Panneaux.fermer("rapport");
    };
    // dossier connecté : le fichier de la semaine est écrit dès l'ouverture, sans attendre « Enregistrer »
    if (Store.dir) this.ecrire(this.lundi);
  },
};
/** Le HTML d'un texte écrit en Markdown simple (titres, listes, tableaux…) : l'affichage des rapports.
 *  @param {string} markdown @returns {string} un morceau html`…` */
function mdVersHtml(markdown) {
  const morceaux = [];
  /** @type {?string[]} */
  let table = null; // les lignes du tableau en cours d'écriture
  /** Pose le tableau fini parmi les morceaux. */
  const fermerLaTable = () => {
    if (table) morceaux.push(html`<table>${table}</table>`);
    table = null;
  };
  for (const ligne of markdown.split("\n")) {
    if (/^\|/.test(ligne)) {
      if (/^\|---/.test(ligne)) continue;
      const cellules = ligne
        .slice(1, -1)
        .split("|")
        .map(ligne => ligne.trim());
      if (!table) table = [html`<tr>${cellules.map(cellule => html`<th>${cellule}</th>`)}</tr>`];
      else table.push(html`<tr>${cellules.map(cellule => html`<td>${cellule}</td>`)}</tr>`);
      continue;
    }
    fermerLaTable();
    if (/^# /.test(ligne)) morceaux.push(html`<h2>${ligne.slice(2)}</h2>`);
    else if (/^## /.test(ligne)) morceaux.push(html`<h3>${ligne.slice(3)}</h3>`);
    else if (/^- /.test(ligne)) morceaux.push(html`<div class="puceRapport">• ${ligne.slice(2)}</div>`);
    else if (ligne.trim()) morceaux.push(html`<p>${ligne}</p>`);
  }
  fermerLaTable();
  return html`${morceaux}`;
}

/** Ce que les rapports lisent du contexte de l'assistant (accompagnement/assistant-conseils.js) : le jour dont on fait
 *  le bilan, si ce bilan est complet (bilanPret), si la journée est finie (termine).
 *  @typedef {{bilanDate?: Date | null, bilanPret?: boolean, termine?: boolean}} ContexteDeFinDeSemaine */
/** ---------- Fin de semaine (audit de l'assistant) ----------
   SemaineFinie.derniere(s, c) : le dernier jour de classe d'une semaine (c.bilanDate, contexte de l'assistant), une fois
   cette journée terminée ; null sinon. Sert au rapport de la semaine (ci-dessous) et au cahier journal Word de la semaine
   suivante (cahier-journal-word.js). */
const SemaineFinie = {
  /** Donne la dernière semaine terminée. @param {{date: string}} semaine @param {ContexteDeFinDeSemaine} contexte */
  derniere(semaine, contexte) {
    const jourBilan = contexte.bilanDate;
    if (!jourBilan || !(texteDeLaDate(jourBilan) < semaine.date || contexte.termine)) return null;
    const n = prochainJourDeClasse(jourBilan);
    return n && texteDeLaDate(lundiDe(n)) === texteDeLaDate(lundiDe(jourBilan))
      ? null
      : { jour: jourBilan, suivant: n };
  },
};
/* Le rapport de la semaine, comme celui du jour (journee-faites.js) : proposé quand le dernier jour de la semaine a son bilan
   complet ; le fichier se réécrit sans risque (automatique permis). */
/* la journée finie, le rapport de la semaine se met à jour après chaque geste (journee/deroule.js, Deroule.modifier) */
EcranJournee.declarerFin(() => setTimeout(() => Rapport.ecrire(lundiDe(maintenant())), 1500));
Actions.declarer({
  id: "rapport-semaine",
  rang: 50,
  nom: "Rapport de la semaine",
  icone: "semaine",
  priorite: 34,
  niveaux: ["proposer", "auto"],
  description:
    "Quand la semaine de classe est finie et que son dernier jour a son bilan : écrit le rapport de la semaine dans le dossier « rapports ».",
  /** Dit quand proposer le rapport de la semaine.
   *  @param {import("../coeur/actions.js").Sujet} semaine @param {ContexteDeFinDeSemaine} contexte */
  async quand(semaine, contexte) {
    if (!semaine.dossier || semaine.remp || !contexte.bilanPret) return null;
    const finie = SemaineFinie.derniere(semaine, contexte);
    if (!finie) return null;
    const lundi = lundiDe(finie.jour),
      cle = "rapport-semaine:" + texteDeLaDate(lundi),
      x = Actions.entree(cle);
    if (x && !x.annule) return null;
    if ((this._ecrits ||= new Set()).has(cle)) return null;
    if ((await Store.lire(Rapport.nomFichier(lundi))) != null) {
      this._ecrits.add(cle);
      return null;
    } // déjà écrit depuis « Rapport de la semaine »
    return {
      cle,
      date: texteDeLaDate(lundi),
      titre: `Écrire le rapport de la semaine du ${dateTexte(lundi)}`,
      bouton: "Écrire le rapport",
      raison:
        "La semaine de classe est finie et son dernier jour a son bilan. Le rapport (activités faites, à reprendre," +
        " bilan de l’enseignant) sera rangé dans le dossier « rapports » ; il reste" +
        " modifiable depuis « Rapport de la semaine ».",
      gestes: [{ nom: "Voir le rapport", faire: () => Rapport.ouvrir(lundi) }],
    };
  },
  /** Fait ce que propose le rapport de la semaine. @param {{date: string, cle: string}} options */
  async faire(options) {
    const lundi = dateDuTexte(options.date);
    if (!(await Rapport.ecrire(lundi))) return null;
    this._ecrits?.add(options.cle);
    return { texte: `Rapport de la semaine du ${dateTexte(lundi)} écrit dans le dossier « rapports »` };
  },
});

export { documentsLies, documentsLiesEnPieces, hhmm, Rapport, mdVersHtml, SemaineFinie };
