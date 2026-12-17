/* FICHES DE PRÉPARATION SIMPLIFIÉES
   Une fiche décrit une séance : titre, matière, objectif, matériel, déroulement en phases (durée, modalité,
   ce que fait l'enseignant, consigne pour les élèves), différenciation, bilan.
   · Préparer › Ma journée › « Fiches de préparation » (à côté de Le jour, La semaine, Emploi du temps) : la liste des
     fiches, l'éditeur avec son aperçu A4, l'impression et l'enregistrement en PDF (documents/export-pdf.js).
   · Une fiche se lie à une activité comme un document joint (s.ress : {type:"fiche", id, nom}), depuis la fiche
     (« Lier à une activité ») ou depuis l'activité (« Joindre › Fiche », Le jour, La semaine, Emploi du temps).
   · « En ce moment » (Accueil) et l'écran « Consignes » lisent la même fiche : l'extrait suit la phase en cours
     (d'après le temps écoulé, ou choisie d'un clic) ; « Consignes » montre en grand la consigne de cette phase.
     Sans fiche liée, tous deux gardent leur fonctionnement d'avant (description de l'activité, consignes du jour).
   · « Ensuite » rappelle le matériel de l'activité suivante.
   Les fiches sont rangées dans preparer/fiches-de-preparation.json (Store « fiches »).
   Couche : fonctions (preparer/) ; emploie Annuler, A4, le calendrier, les élèves, le minuteur (outils/), les consignes
     (documents/consignes.js) et la journée (journee/cours-double.js, deroule.js, edt-modele.js, cahier-journal.js,
     widgets.js) ; Préparer (ouvrir, rendre). La visualisation et les consignes en autonomie (journee/) les montrent :
     les fiches s'y inscrivent (Visu.declarerFiches, Autonomie.declarerFiches  ; elles n'importent pas ce module).
   Données : propriétaire de preparer/fiches-de-preparation.json (Store « fiches », declarerDonnee) ; écrit le lien d'une
     fiche dans l'emploi du temps (EdtDonnees.ecrireEdt) ou dans un jour préparé (CJ.enregistrerPlan).
   Accroches : écoute « journee:rendu » (« En ce moment ») et « edt:change ». */
import { ajouterJours, dateDuTexte } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import {
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  MOIS,
  plage,
  texteDeLaDate,
  texteDeRecherche,
} from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { Autonomie } from "../journee/cours-double.js";
import { couleur } from "../journee/deroule.js";
import { EdtDonnees, planComplet, prochainJourDeClasse, typesActivites } from "../journee/edt-modele.js";
import { Visu } from "../journee/visualisation.js";
import { Widgets } from "../journee/widgets.js";
import { Annuler } from "./annuler.js";
import { Preparer } from "./preparer.js";

declarerDonnee("fiches", "preparer/fiches-de-preparation.json", { fiches: [] });
const FP_PHASES = [
  "Rappel",
  "Découverte",
  "Recherche",
  "Manipulation",
  "Mise en commun",
  "Institutionnalisation",
  "Entraînement",
  "Bilan",
];
const FP_MODALITES = ["Collectif", "Individuel", "Binômes", "Groupes", "Ateliers"];
/* les quatre phases d'une séance d'apprentissage, proposées d'un clic dans une fiche vide */
const FP_QUATRE = [
  ["Découverte", "Collectif"],
  ["Manipulation", "Binômes"],
  ["Institutionnalisation", "Collectif"],
  ["Entraînement", "Individuel"],
];
/** Une durée en minutes, écrite « 45 min » (ou en heures dès 60 minutes). */
const fpMin = minutes => (minutes >= 60 ? heureTexte(minutes) : `${minutes} min`);

/* les modalités de travail proposées pour une phase (et la sienne si elle a été écrite autrement) */
function optionsDesModalitesHtml(phase) {
  const autre = phase.modalite && !FP_MODALITES.includes(phase.modalite) ? [phase.modalite] : [];
  return html`${["", ...FP_MODALITES, ...autre].map(
    modalite =>
      html`<option value="${modalite}"${(phase.modalite || "") === modalite ? html` selected` : ""}>\
${modalite || "Modalité"}</option>`
  )}`;
}

/* le bouton qui pose les quatre phases d'une séance dans une fiche qui n'en a pas encore */
function boutonDesQuatrePhasesHtml() {
  return html`<button type="button" class="btn" id="fpQuatre" title="Découverte, manipulation, institutionnalisation, entraînement">\
${html.brut(svg("liste", "iconeSvg iconeDansTexte"))}Les quatre phases d'une séance</button>`;
}

/* la durée tapée pour une phase : vide, ou un nombre entier de minutes entre 0 et 180 */
function dureeSaisie(valeur) {
  if (valeur === "") return "";
  return Math.max(0, Math.min(180, Math.round(+valeur) || 0));
}

/* sur la fiche imprimée : le jour et l'horaire de l'activité liée */
function dateDeLaSeanceHtml(usage) {
  if (!usage) return "";
  const dateIso = dateDuTexte(usage.date);
  return html`${majuscule(dateTexte(dateIso))}<br>${plage(usage.activite)}`;
}

/* sur la fiche imprimée : l'objectif (« à préciser » s'il manque) et la compétence du programme */
function objectifImprimeHtml(fiche, ligneHtml) {
  const competence = fiche.competence
    ? html`<div class="fpComp"><b>Compétence du programme :</b> ${ligneHtml(fiche.competence)}</div>`
    : "";
  return html`<div class="ficheBloc fpObj"><b>Objectif</b>${ligneHtml(fiche.objectif) || html`<span class="fpVideT">à préciser</span>`}\
${competence}</div>`;
}

/* « · 3 phases » sur la carte d'une fiche (rien sans phase) */
function nombreDePhasesTexte(n) {
  if (!n) return "";
  return ` · ${n} phase${n > 1 ? "s" : ""}`;
}

/* la mise en garde avant de supprimer une fiche liée à des activités */
function avertirDesLiens(usages) {
  if (!usages.length) return "";
  const pluriel = usages.length > 1 ? "s" : "";
  return html`<br><span class="small">Elle est liée à ${usages.length} activité${pluriel} : ces liens seront retirés.</span>`;
}

/** Les fiches de préparation : liste, éditeur, aperçu A4, liens aux activités, extrait sur l'Accueil et consignes. */
const FichesPrep = {
  /** Une partie de l'objet écrite dans un autre fichier (fiches-accueil.js : la phase en cours, l'extrait sur
   *  l'Accueil, les consignes) ajoute ses membres ; elle ne remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`FichesPrep.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  courante: null,
  filtre: "",
  filtreMat: "",
  force: null,
  sig: "",
  zone: null,

  /* ----- les données ----- */
  liste() {
    return Store.get("fiches").fiches || [];
  },
  /** La fiche d'identifiant id, ou undefined. @param {string} id @returns {object|undefined} */
  trouver(id) {
    return this.liste().find(fiche => fiche.id === id) || null;
  },
  nouvelId(prefixe) {
    return prefixe + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  },
  /** Fabrique une fiche neuve à partir d'une base. */
  nouvelle(base = {}) {
    return {
      id: this.nouvelId("f"),
      titre: "",
      type: "francais",
      seance: "",
      objectif: "",
      competence: "",
      materiel: "",
      phases: [],
      aide: "",
      plus: "",
      bilan: "",
      cree: texteDeLaDate(maintenant()),
      ...base,
    };
  },
  phase(nom = "", modalite = "Collectif") {
    return { id: this.nouvelId("p"), nom, duree: "", modalite, role: "", consigne: "" };
  },
  /** Range la fiche (nouvelle ou modifiée) dans les données. */
  enregistrer(fiche) {
    const donnees = structuredClone(Store.get("fiches")),
      liste = (donnees.fiches = donnees.fiches || []),
      i = liste.findIndex(existante => existante.id === fiche.id),
      n = { ...fiche, modifie: Date.now() };
    if (i >= 0) liste[i] = n;
    else liste.push(n);
    Store.set("fiches", donnees);
    this.majFenetre();
    return n;
  },
  /** Modifie la fiche voulue avec la fonction donnée. */
  modifier(id, action) {
    const copie = structuredClone(this.trouver(id));
    if (!copie) return null;
    action(copie);
    return this.enregistrer(copie);
  },
  total(fiche) {
    return (fiche.phases || []).reduce((total, phase) => total + (+phase.duree || 0), 0);
  },
  matiere(fiche) {
    return typesActivites()[fiche.type] || { nom: "Activité", icone: "etoile" };
  },
  /* la fiche liée à une activité (la première de ses pièces jointes) */
  lien(activite) {
    return (
      (activite?.ressources || []).find(ressource => ressource.type === "fiche" && this.trouver(ressource.id)) || null
    );
  },
  deActivite(activite) {
    const ressource = this.lien(activite);
    return ressource ? this.trouver(ressource.id) : null;
  },

  /* ----- où une fiche est utilisée : jours préparés (du plus récent au plus ancien) et emploi du temps ----- */
  usages(id) {
    const usages = [],
      utilise = activite =>
        (activite.ressources || []).some(ressource => ressource.type === "fiche" && ressource.id === id);
    for (const [k, j] of Object.entries(Store.get("cj").jours || {}))
      (j.plan || []).forEach((activite, i) => {
        if (utilise(activite)) usages.push({ quoi: "jour", date: k, i, activite });
      });
    for (const [j, planJour] of Object.entries(Store.get("edt").jours || {}))
      (planJour || []).forEach((activite, i) => {
        if (utilise(activite)) usages.push({ quoi: "type", jour: j, i, activite });
      });
    return usages.sort((premier, second) => (second.date || "").localeCompare(premier.date || ""));
  },
  /** Écrit où la fiche est utilisée (jour et créneau). */
  usageTexte(usage) {
    if (usage.quoi === "type") return `Chaque ${usage.jour} · ${usage.activite.titre}`;
    const dateIso = dateDuTexte(usage.date);
    return `${majuscule(JOURS[dateIso.getDay()])} ${dateIso.getDate() === 1 ? "1er" : dateIso.getDate()} ${MOIS[dateIso.getMonth()]} · ${usage.activite.titre}`;
  },
  /* écrire les pièces jointes d'une activité (un jour préparé ou l'emploi du temps) */
  async ecrireRess(usage, action) {
    if (usage.quoi === "type") {
      if (!(await Code.exiger("Emploi du temps"))) return false;
      const e = structuredClone(Store.get("edt")),
        activite = e.jours?.[usage.jour]?.[usage.i];
      if (!activite) return false;
      activite.ressources = action(activite.ressources || []);
      if (!activite.ressources.length) delete activite.ressources;
      await Annuler.lot(`Fiche de « ${usage.activite.titre} » (emploi du temps)`, () => EdtDonnees.ecrireEdt(e));
      return true;
    }
    const dateIso = dateDuTexte(usage.date),
      plan = structuredClone(planComplet(dateIso) || []),
      activite = plan[usage.i];
    if (!activite) return false;
    activite.ressources = action(activite.ressources || []);
    if (!activite.ressources.length) delete activite.ressources;
    await Annuler.lot(`Fiche de « ${activite.titre} » (${dateTexte(dateIso)})`, () =>
      CahierJournal.enregistrerPlan(dateIso, plan, true)
    );
    return true;
  },
  /** Détache la fiche de ce créneau. */
  async delier(id, usage) {
    return this.ecrireRess(usage, ressources =>
      ressources.filter(ressource => !(ressource.type === "fiche" && ressource.id === id))
    );
  },
  /* lier la fiche à une activité : elle remplace la fiche déjà liée à cette activité */
  async lier(fiche, usage) {
    return this.ecrireRess(usage, ressources => [
      ...ressources.filter(ressource => ressource.type !== "fiche"),
      { type: "fiche", id: fiche.id, nom: fiche.titre || "Fiche de préparation" },
    ]);
  },
  /** Supprime la fiche (après confirmation). */
  async supprimer(id) {
    const fiche = this.trouver(id);
    if (!fiche) return false;
    const usages = this.usages(id);
    if (
      !(await Dialogue.confirmer(
        html`Supprimer la fiche « ${fiche.titre || "Sans titre"} » ?${avertirDesLiens(usages)}`,
        { ok: "Supprimer", danger: true }
      ))
    )
      return false;
    for (const x of usages.filter(usage => usage.quoi === "jour")) await this.delier(id, x);
    for (const x of usages.filter(usage => usage.quoi === "type")) if (!(await this.delier(id, x))) return false;
    const donnees = structuredClone(Store.get("fiches"));
    donnees.fiches = (donnees.fiches || []).filter(autre => autre.id !== id);
    Store.set("fiches", donnees);
    if (this.courante === id) this.courante = null;
    Panneaux.fermer("fiche");
    return true;
  },
  /** Fait une copie de la fiche. */
  dupliquer(id) {
    const fiche = this.trouver(id);
    if (!fiche) return null;
    const n = this.enregistrer({
      ...structuredClone(fiche),
      id: this.nouvelId("f"),
      titre: `${fiche.titre || "Fiche"} (copie)`,
      bilan: "",
      cree: texteDeLaDate(maintenant()),
      phases: (fiche.phases || []).map(phase => ({ ...phase, id: this.nouvelId("p") })),
    });
    return n;
  },
  /* une fiche neuve, préremplie d'après une activité (titre, matière, matériel, durée) */
  pourActivite(activite) {
    const texte = [activite.titre, activite.contenu].filter(Boolean).join(" : ");
    return this.nouvelle({
      titre: texte,
      type: typesActivites()[activite.type] && activite.type !== "pause" ? activite.type : "francais",
      materiel: activite.materiel || "",
      ...(activite.niveau ? { niveau: activite.niveau } : {}),
    });
  },

  /** ----- joindre une fiche à une activité (Préparer : Le jour, La semaine, Emploi du temps) ; rend la pièce jointe ou null ----- */
  async choisir(activite) {
    const liste = [...this.liste()].sort(
      (premiere, seconde) =>
        Number(seconde.type === activite.type) - Number(premiere.type === activite.type) ||
        (seconde.modifie || 0) - (premiere.modifie || 0)
    );
    const k = await Dialogue.ouvrir(
      html`<h3>Fiche de préparation : ${activite.titre}</h3>
      <p class="small">« En ce moment » et l'écran « Consignes » de l'Accueil liront cette fiche pendant l'activité.</p>
      <button type="button" class="btn actionPrincipale fpChN" data-k="nouvelle">${html.brut(svg("ajouter"))}<span>Nouvelle fiche pour cette activité</span></button>
      ${
        liste.length
          ? html`<h4 class="fpChT">Ou une fiche déjà écrite</h4>\
<div class="slListe fpChL">${liste.map(
              fiche =>
                html`<button type="button" class="slChoix" data-k="${fiche.id}">\
<i style="--c:${couleur(fiche.type)}">${html.brut(svg(this.matiere(fiche).icone))}</i><span>${fiche.titre || "Sans titre"}</span></button>`
            )}</div>`
          : ""
      }
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        dialogue.querySelectorAll("[data-k]").forEach(bouton => (bouton.onclick = () => fermer(bouton.dataset.k)));
      }
    );
    if (!k) return null;
    let fiche = k === "nouvelle" ? this.enregistrer(this.pourActivite(activite)) : this.trouver(k);
    if (!fiche) return null;
    if (k === "nouvelle") this.aOuvrir = fiche.id; // l'éditeur s'ouvre une fois la fiche jointe (Ressources.ajouterA)
    return { type: "fiche", id: fiche.id, nom: fiche.titre || "Fiche de préparation" };
  },
  /** après « Joindre › Fiche » : une fiche neuve s'ouvre dans l'éditeur */
  apresJoindre() {
    const id = this.aOuvrir;
    this.aOuvrir = null;
    if (id) this.editer(id);
  },
  /** Ouvre la fiche pour l'éditer. */
  editer(id) {
    this.courante = id;
    Panneaux.fermer("fiche");
    Preparer.ouvrir("fiches");
    if (vue === "prep") Preparer.rendre();
  },

  /** ----- la fiche en fenêtre (depuis « En ce moment », le widget « Journée », une activité de Préparer) ----- */
  ouvrirFenetre(id) {
    const fiche = this.trouver(id);
    if (!fiche) return toast("Fiche de préparation introuvable : elle a peut-être été supprimée.", "warn");
    const ancien = document.getElementById("p-fiche");
    if (ancien && ancien.dataset.fiche !== id) Panneaux.fermer("fiche");
    const panneau = Panneaux.ouvrir(
      "fiche",
      { titre: "Fiche de préparation", icone: "fichePrep", largeur: 46, h: 46 },
      (barre, panneau) => {
        panneau.dataset.fiche = id;
        barre.classList.add("fpFen");
        if (!Widgets.restreint())
          Panneaux.action(panneau, {
            icone: "crayonEdit",
            nom: "Modifier la fiche (Préparer › Fiches de préparation)",
            clic: () => this.editer(id),
          });
        const zone = el("div", { class: "fpFenZ" });
        barre.append(zone);
        this.apercu(zone, this.trouver(id));
      }
    );
    return panneau;
  },
  /* une fenêtre ouverte suit sa fiche */
  majFenetre() {
    const panneau = document.getElementById("p-fiche"),
      zone = panneau && $(".fpFenZ", panneau);
    if (!zone) return;
    const fiche = this.trouver(panneau.dataset.fiche);
    if (fiche) this.apercu(zone, fiche);
    else Panneaux.fermer("fiche");
  },

  /** ----- l'écran de Préparer : la liste, puis l'éditeur d'une fiche et son aperçu ----- */
  rendre(zone, barre) {
    this.zone = zone;
    zone.classList.add("ficheZoneEcran");
    if (this.courante && !this.trouver(this.courante)) this.courante = null;
    if (this.courante) this.rendreEditeur(zone, barre);
    else this.rendreListe(zone, barre);
  },
  /** Crée une fiche vide et l'ouvre. */
  creer() {
    const fiche = this.enregistrer(
      this.nouvelle(this.filtreMat && typesActivites()[this.filtreMat] ? { type: this.filtreMat } : {})
    );
    this.courante = fiche.id;
    Preparer.rendre();
    setTimeout(() => $("#fpTitre")?.focus(), 60);
  },
  /** Vrai si la fiche est de la matière choisie (s'il y en a une) et contient le texte cherché (titre, objectif,
   *  séance, matériel). */
  passeLeFiltre(fiche, requete) {
    const texte = texteDeRecherche([fiche.titre, fiche.objectif, fiche.seance, fiche.materiel].join(" "));
    return (!this.filtreMat || fiche.type === this.filtreMat) && (!requete || texte.includes(requete));
  },
  /* la carte d'une fiche dans la liste : matière, titre, séance, phases, durée, activités liées, Dupliquer et Supprimer */
  carteDeFicheHtml(fiche) {
    const usages = this.usages(fiche.id),
      total = this.total(fiche),
      n = (fiche.phases || []).length;
    return html`<div class="fpCarte" data-identifiant-fiche="${fiche.id}" style="--c:${couleur(fiche.type)}" tabindex="0" role="button" aria-label="Ouvrir \
la fiche ${fiche.titre || "sans titre"}">
          <span class="ficheCarteIcone">${html.brut(svg(this.matiere(fiche).icone))}</span>
          <div class="ficheCarteTitre"><b>${fiche.titre || "Sans titre"}</b>\
<span>${this.matiere(fiche).nom}${fiche.seance ? html` · ${fiche.seance}` : ""}${nombreDePhasesTexte(n)}${total ? ` · ${fpMin(total)}` : ""}</span>
            <small class="${usages.length ? "lie" : ""}">${this.liensDeLaFicheHtml(usages)}</small></div>
          <span class="ficheCarteActions">\
<button type="button" class="btn mini" data-dup title="Dupliquer cette fiche" aria-label="Dupliquer">${html.brut(svg("dupliquer"))}</button>\
<button type="button" class="btn mini" data-sup title="Supprimer cette fiche" aria-label="Supprimer">${html.brut(svg("corbeille"))}</button></span></div>`;
  },
  /* les activités où la fiche est liée (la première, puis combien d'autres) */
  liensDeLaFicheHtml(usages) {
    if (!usages.length) return "Pas encore liée à une activité";
    const autres = usages.length > 1 ? ` (+ ${usages.length - 1})` : "";
    return html`${html.brut(svg("lien"))} ${this.usageTexte(usages[0])}${autres}`;
  },
  /** Dessine la liste des fiches. */
  rendreListe(zone, barre) {
    const tous = this.liste(),
      types = typesActivites();
    barre.innerHTML = html`<button class="btn actionPrincipale" id="fpNouv">${html.brut(svg("ajouter", "iconeSvg iconeDansTexte"))}Nouvelle fiche</button>`;
    $("#fpNouv", barre).onclick = () => this.creer();
    if (!tous.length) {
      zone.innerHTML = html`<div class="card fpVide"><span class="fpVideI">${html.brut(svg("fichePrep"))}</span><h2>Pas encore de fiche de préparation</h2>
        <p>Une fiche décrit une séance : son objectif, le matériel, les phases avec leur durée et la consigne des élèves, la différenciation et le bilan.</p>
        <p class="small">Liée à une activité, elle s'affiche dans « En ce moment » sur l'Accueil, phase par phase, et le bouton « Consignes » montre en grand la consigne de la phase en cours. \
Elle s'imprime ou s'enregistre en PDF.</p>
        <button class="btn actionPrincipale" id="fpNouv2">${html.brut(svg("ajouter", "iconeSvg iconeDansTexte"))}Écrire ma première fiche</button></div>`;
      $("#fpNouv2", zone).onclick = () => this.creer();
      return;
    }
    const presents = [...new Set(tous.map(fiche => fiche.type))].filter(type => types[type]);
    if (this.filtreMat && !presents.includes(this.filtreMat)) this.filtreMat = "";
    const matieres = presents.map(
      type => html`<option value="${type}"${this.filtreMat === type ? html` selected` : ""}>${types[type].nom}</option>`
    );
    zone.innerHTML = html`<div class="ficheListeEntete"><h2>Fiches de préparation <small>${tous.length}</small></h2><span style="flex:1"></span>
        <input type="search" id="ficheRecherche" placeholder="Chercher une fiche" aria-label="Chercher une fiche" value="${this.filtre}">
        <select id="ficheFiltreMatiere" aria-label="Matière"><option value="">Toutes les matières</option>${matieres}</select></div>
      <div class="fpGrille" id="fpGrille"></div>`;
    /** Dessine les cartes des fiches selon le filtre. */
    const dessiner = () => {
      const requete = texteDeRecherche(this.filtre), // filtrer par matière et par texte, puis les dernières modifiées d'abord
        liste = tous
          .filter(fiche => this.passeLeFiltre(fiche, requete))
          .sort((premiere, seconde) => (seconde.modifie || 0) - (premiere.modifie || 0));
      const cartes = $("#fpGrille", zone);
      cartes.innerHTML = liste.length
        ? html`${liste.map(fiche => html.brut(this.carteDeFicheHtml(fiche)))}`
        : html`<p class="small fpRien">Aucune fiche ne correspond.</p>`;
      cartes.querySelectorAll(".fpCarte").forEach(carte => {
        const id = carte.dataset.identifiantFiche,
          ouvrir = () => {
            this.courante = id;
            Preparer.rendre();
          };
        carte.onclick = evenement => {
          if (!evenement.target.closest("button")) ouvrir();
        };
        carte.onkeydown = evenement => {
          if ((evenement.key === "Enter" || evenement.key === " ") && evenement.target === carte) {
            evenement.preventDefault();
            ouvrir();
          }
        };
        $("[data-dup]", carte).onclick = () => {
          this.dupliquer(id);
          Preparer.rendre();
        };
        $("[data-sup]", carte).onclick = async () => {
          if (await this.supprimer(id)) Preparer.rendre();
        };
      });
    };
    dessiner();
    const champ = $("#ficheRecherche", zone);
    champ.oninput = () => {
      this.filtre = champ.value;
      dessiner();
    };
    champ.onkeydown = evenement => evenement.stopPropagation();
    $("#ficheFiltreMatiere", zone).onchange = evenement => {
      this.filtreMat = evenement.target.value;
      dessiner();
    };
  },
  /** Dessine l'éditeur d'une fiche. */
  rendreEditeur(zone, barre) {
    const id = this.courante;
    barre.innerHTML = html`<button class="btn" id="ficheDupliquer" title="Dupliquer cette fiche" aria-label="Dupliquer cette fiche">${html.brut(svg("dupliquer"))}</button><button class="btn" \
id="ficheSupprimer" title="Supprimer cette fiche" aria-label="Supprimer cette fiche">${html.brut(svg("corbeille"))}</button>
      <button class="btn" id="fpRetour" title="Revenir à la liste des fiches">${html.brut(svg("precedent", "iconeSvg iconeDansTexte"))}Toutes les fiches</button>`;
    $("#fpRetour", barre).onclick = () => {
      this.courante = null;
      Preparer.rendre();
    };
    $("#ficheDupliquer", barre).onclick = () => {
      const n = this.dupliquer(id);
      if (n) {
        this.courante = n.id;
        Preparer.rendre();
      }
    };
    $("#ficheSupprimer", barre).onclick = async () => {
      if (await this.supprimer(id)) Preparer.rendre();
    };
    const imprimerHtml = BarreSortie.imprimer("fpImp", "Imprimer", this.trouver(id).titre || "Fiche de préparation");
    zone.innerHTML = html`<div class="editeurDisposition ficheGrille"><div class="card editeurFormulaire fpForm" id="fpForm"></div><div class="card editeurApercu">\
<div class="editeurApercuEntete"><b id="fpInfo"></b><span style="flex:1"></span>
      ${html.brut(imprimerHtml)}</div><div class="meZone a4Zone" id="fpApercu"></div></div></div>`;
    $("#fpImp", zone).onclick = () => {
      const fiche = this.trouver(id);
      A4.imprimer(fiche.titre || "Fiche de préparation", this.pages(fiche), { css: this.CSS });
    };
    this.formulaire();
    this.majApercu();
  },
  /* le formulaire : chaque champ s'enregistre en quittant ; l'aperçu suit la frappe */
  formulaire() {
    const zone = this.zone,
      form = zone && $("#fpForm", zone),
      fiche = this.trouver(this.courante);
    if (!form || !fiche) return;
    const types = Object.entries(typesActivites()).filter(([cle]) => cle !== "pause"),
      usages = this.usages(fiche.id),
      total = this.total(fiche);
    form.innerHTML = this.htmlFormulaire(fiche, types, usages, total);
    this.brancherSaisie(form, fiche);
    this.brancherPhases(form, fiche, usages);
  },
  /* une phase dans l'éditeur : nom, durée, modalité, Monter, Descendre, Retirer, ce que je fais et la consigne */
  phaseDeLEditeurHtml(phase, i, fiche) {
    return html`<div class="fichePhase" data-identifiant-phase="${phase.id}">
        <div class="fpPhH"><i>${i + 1}</i>\
<input type="text" data-champ-phase="nom" list="fpNoms" value="${phase.nom}" placeholder="Nom de la phase" aria-label="Nom de la phase ${i + 1}">
          <label class="ficheDuree" title="Durée de la phase, en minutes">\
<input type="number" data-champ-phase="duree" min="0" max="180" step="1" value="${phase.duree}" aria-label="Durée en minutes"><span>min</span></label>
          <select data-champ-phase="modalite" aria-label="Modalité de travail">${optionsDesModalitesHtml(phase)}</select>
          <span class="fpPhB">\
<button type="button" class="btn mini" data-deplacer-phase="-1" title="Monter cette phase" aria-label="Monter"${i ? "" : html` disabled`}>${html.brut(svg("haut"))}</button>\
<button type="button" class="btn mini" data-deplacer-phase="1" title="Descendre cette phase" \
aria-label="Descendre"${i < fiche.phases.length - 1 ? "" : html` disabled`}>${html.brut(svg("bas"))}</button>\
<button type="button" class="btn mini" data-supprimer-phase title="Retirer cette phase" aria-label="Retirer la phase">${html.brut(svg("corbeille"))}</button></span></div>
        <div class="fpPhC"><label><span>Ce que je fais</span>\
<textarea data-champ-phase="role" rows="2" placeholder="Déroulé, questions posées, points de vigilance…">${phase.role}</textarea></label>
          <label><span>Consigne pour les élèves</span>\
<textarea data-champ-phase="consigne" rows="2" placeholder="Une consigne par ligne : elle s'affiche en grand avec le bouton « Consignes »">${phase.consigne}</textarea></label></div></div>`;
  },
  /* les activités où la fiche est liée, chacune avec son bouton pour retirer le lien */
  liensDeLEditeurHtml(usages) {
    const lienHtml = (usage, i) =>
      html`<span class="fpLien">${html.brut(svg(usage.quoi === "type" ? "calendrier" : "cahierJ"))}<span>${this.usageTexte(usage)}</span>\
<button type="button" data-delier-usage="${i}" title="Retirer ce lien" aria-label="Retirer ce lien">${html.brut(svg("fermer"))}</button></span>`;
    return html`${
      usages.length
        ? usages.map(lienHtml)
        : html`<span class="small">Cette fiche n'est liée à aucune activité : « En ce moment » ne peut pas encore l'afficher.</span>`
    }`;
  },
  /* le formulaire de la fiche : titre, matière, objectif, matériel, phases, différenciation, bilan, activités liées */
  htmlFormulaire(fiche, types, usages, total) {
    const zone = (k, valeur, indication, rows = 2) =>
      html`<textarea data-champ-fiche="${k}" rows="${rows}" placeholder="${indication}">${valeur || ""}</textarea>`;
    return html`<label class="ficheChamp ficheChampTitre"><span>Titre de la séance</span>\
<input type="text" id="fpTitre" data-champ-fiche="titre" value="${fiche.titre}" placeholder="Ex. : Le son [ou], découverte"></label>
      <div class="fpLigne"><label class="ficheChamp"><span>Matière</span>\
<select data-champ-fiche="type">${types.map(([type, x]) => html`<option value="${type}"${fiche.type === type ? html` selected` : ""}>${x.nom}</option>`)}</select></label>
        <label class="ficheChamp"><span>Séance</span><input type="text" data-champ-fiche="seance" value="${fiche.seance}" placeholder="Ex. : séance 2 sur 5"></label>
        ${
          coursDouble()
            ? html`<label class="ficheChamp"><span>Niveau</span><select data-champ-fiche="niveau"><option value="">Tous</option>${niveauxClasse().map(
                niveau => html`<option${fiche.niveau === niveau ? html` selected` : ""}>${niveau}</option>`
              )}</select></label>`
            : ""
        }</div>
      <label class="ficheChamp"><span>Objectif <small>ce que les élèves apprennent</small></span>${zone("objectif", fiche.objectif, "À la fin de la séance, les élèves savent…")}</label>
      <label class="ficheChamp"><span>Compétence du programme <small>facultatif</small></span>\
<input type="text" data-champ-fiche="competence" value="${fiche.competence}" placeholder="Ex. : identifier des mots de manière de plus en plus aisée"></label>
      <label class="ficheChamp"><span>Matériel</span>${zone("materiel", fiche.materiel, "Ardoises, étiquettes, fichier page 24…", 1)}</label>
      <h3>Déroulement <small id="fpTotal">${total ? `${fpMin(total)} en tout` : ""}</small></h3>
      <div class="fpPhases" id="fpPhases">${(fiche.phases || []).map((phase, i) =>
        this.phaseDeLEditeurHtml(phase, i, fiche)
      )}</div>
      <datalist id="fpNoms">${FP_PHASES.map(phase => html`<option value="${phase}">`)}</datalist>
      <div class="fpPhAdd"><button type="button" class="btn" id="fpAddP">${html.brut(svg("ajouter", "iconeSvg iconeDansTexte"))}Ajouter \
une \
phase</button>${(fiche.phases || []).length ? "" : boutonDesQuatrePhasesHtml()}</div>
      <h3>Différenciation</h3>
      <div class="fpLigne"><label class="ficheChamp"><span>Pour aider</span>${zone("aide", fiche.aide, "Étayage : groupe avec l'adulte, support allégé, matériel…")}</label>
        <label class="ficheChamp"><span>Pour aller plus loin</span>${zone("plus", fiche.plus, "Enrichissement : défi, tâche plus complexe, tutorat…")}</label></div>
      <h3>Bilan <small>après la séance</small></h3>
      <label class="ficheChamp">${zone("bilan", fiche.bilan, "Ce qui a marché, ce qui est à reprendre, les élèves à revoir…")}</label>
      <h3>Activités liées</h3>
      <div class="fpLiens">${this.liensDeLEditeurHtml(usages)}
        <button type="button" class="btn" id="fpLier">${html.brut(svg("lien", "iconeSvg iconeDansTexte"))}Lier à une activité</button></div>`;
  },
  /* la saisie : Échap, hauteur des zones de texte, total des durées, enregistrement à chaque changement */
  brancherSaisie(form, fiche) {
    form.onkeydown = evenement => {
      if (evenement.key !== "Escape") evenement.stopPropagation();
    };
    const ajuster = champ => {
      champ.style.height = "auto";
      champ.style.height = champ.scrollHeight + 2 + "px";
    };
    form.querySelectorAll("textarea").forEach(champ => {
      ajuster(champ);
      champ.addEventListener("input", () => ajuster(champ));
    });
    form.addEventListener("input", () => {
      const n = this.lireFormulaire(form, fiche),
        totalApres = this.total(n);
      $("#fpTotal", form).textContent = totalApres ? `${fpMin(totalApres)} en tout` : "";
      clearTimeout(this._ap);
      this._ap = setTimeout(() => this.majApercu(n), 250);
    });
    form.addEventListener("change", () => {
      this.garderFormulaire(form, fiche);
      this.majApercu();
    });
  },
  /* les phases (ajouter, les quatre phases, monter, descendre, retirer) et les liens aux activités */
  brancherPhases(form, fiche, usages) {
    /** Applique un changement aux phases, puis redessine. */
    const refaire = action => {
      this.garderFormulaire(form, fiche);
      this.modifier(fiche.id, action);
      this.formulaire();
      this.majApercu();
    };
    $("#fpAddP", form).onclick = () => {
      refaire(x => x.phases.push(this.phase()));
      const champsNom = form.querySelectorAll('.fichePhase [data-champ-phase="nom"]');
      champsNom[champsNom.length - 1]?.focus();
    };
    const boutonQuatre = $("#fpQuatre", form);
    if (boutonQuatre)
      boutonQuatre.onclick = () =>
        refaire(x => {
          x.phases = FP_QUATRE.map(([phase, minutes]) => this.phase(phase, minutes));
        });
    form.querySelectorAll(".fichePhase").forEach(ligne => {
      const pid = ligne.dataset.identifiantPhase;
      $("[data-supprimer-phase]", ligne).onclick = () =>
        refaire(x => {
          x.phases = x.phases.filter(phase => phase.id !== pid);
        });
      ligne.querySelectorAll("[data-deplacer-phase]").forEach(
        bouton =>
          (bouton.onclick = () =>
            refaire(x => {
              const i = x.phases.findIndex(phase => phase.id === pid),
                j = i + +bouton.dataset.deplacerPhase;
              if (i < 0 || j < 0 || j >= x.phases.length) return;
              [x.phases[i], x.phases[j]] = [x.phases[j], x.phases[i]];
            }))
      );
    });
    form.querySelectorAll("[data-delier-usage]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          this.garderFormulaire(form, fiche);
          if (await this.delier(fiche.id, usages[+bouton.dataset.delierUsage])) {
            this.formulaire();
          }
        })
    );
    $("#fpLier", form).onclick = async () => {
      const n = this.garderFormulaire(form, fiche);
      if (await this.dialogueLier(n)) this.formulaire();
    };
  },
  /* la fiche telle qu'elle est écrite à l'écran (les champs en cours de frappe compris) */
  lireFormulaire(form, fiche) {
    const n = structuredClone(this.trouver(fiche.id));
    form.querySelectorAll("[data-champ-fiche]").forEach(champ => {
      n[champ.dataset.champFiche] =
        champ.dataset.champFiche === "titre" || champ.tagName === "SELECT"
          ? champ.value.trim()
          : champ.value.replace(/\s+$/, "");
    });
    if (!n.niveau) delete n.niveau;
    form.querySelectorAll(".fichePhase").forEach(ligne => {
      const phase = n.phases.find(phase => phase.id === ligne.dataset.identifiantPhase);
      if (!phase) return;
      ligne.querySelectorAll("[data-champ-phase]").forEach(champ => {
        const k = champ.dataset.champPhase;
        phase[k] = k === "duree" ? dureeSaisie(champ.value) : champ.value.replace(/\s+$/, "");
      });
    });
    return n;
  },
  /* enregistre la fiche écrite à l'écran si elle a changé ; rend la fiche */
  garderFormulaire(form, fiche) {
    const n = this.lireFormulaire(form, fiche),
      ancienne = this.trouver(fiche.id),
      { modifie: _dateAvant, ...x } = ancienne,
      { modifie: _dateApres, ...y } = n;
    if (JSON.stringify(x) === JSON.stringify(y)) return ancienne;
    return this.enregistrer(n);
  },
  /* « Lier à une activité » : un jour de classe, puis une de ses activités */
  async dialogueLier(fiche) {
    const defaut = prochainJourDeClasse(ajouterJours(maintenant(), -1)) || maintenant();
    const reponse = await Dialogue.ouvrir(
      html`<h3>Lier la fiche à une activité</h3><p class="small">Pendant cette activité, « En ce moment » et l'écran « Consignes » liront la fiche « ${fiche.titre || "Sans titre"} ».</p>
      <label>Jour <input type="date" id="ficheLierJour" value="${texteDeLaDate(defaut)}"></label> <label>Activité <select id="ficheLierActivite"></select></label>
      <p class="small">Pour qu'une fiche revienne chaque semaine, joignez-la à l'activité dans « Emploi du temps » (Joindre › Fiche).</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Lier</button></div>`,
      (dialogue, fermer) => {
        /** Remplit la liste des créneaux où lier la fiche. */
        const remplir = () => {
          const x = dateDuTexte($("#ficheLierJour", dialogue).value),
            seances = ((x && planComplet(x)) || [])
              .map((seance, i) => ({ seance, i }))
              .filter(entree => entree.seance.type !== "pause");
          const pref =
            seances.find(seance => seance.seance.type === fiche.type && !this.lien(seance.seance)) ||
            seances.find(seance => seance.seance.type === fiche.type);
          $("#ficheLierActivite", dialogue).innerHTML = seances.length
            ? html`${seances.map(
                seance =>
                  html`<option value="${seance.i}"${pref === seance ? html` selected` : ""}>${plage(seance.seance)} · \
${seance.seance.titre}${seance.seance.niveau && html` (${seance.seance.niveau})`}</option>`
              )}`
            : html`<option value="">Pas de classe ce jour-là</option>`;
        };
        remplir();
        $("#ficheLierJour", dialogue).onchange = remplir;
        dialogue.addEventListener("keydown", evenement => evenement.stopPropagation());
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () => {
          const x = $("#ficheLierJour", dialogue).value,
            i = $("#ficheLierActivite", dialogue).value;
          if (!x || i === "") return toast("Choisissez un jour de classe et une activité.", "warn");
          fermer({ date: x, i: +i });
        };
      }
    );
    if (!reponse) return false;
    const seance = planComplet(dateDuTexte(reponse.date))?.[reponse.i];
    if (!seance) return false;
    return this.lier(fiche, { quoi: "jour", date: reponse.date, i: reponse.i, activite: seance });
  },

  /* ----- la fiche en A4 : aperçu, impression, PDF ----- */
  CSS:
    `.ficheTete{display:flex;align-items:stretch;gap:5mm;border-bottom:1.6px solid #1d2733;padding-bottom:3mm;margin-bottom:4mm}
.ficheTeteMatiere{flex:none;display:flex;align-items:center;justify-content:center;min-width:26mm;max-width:40mm;padding:1.5mm ` +
    `3mm;border-radius:3mm;color:#fff;font-weight:700;font-size:11pt;text-align:center;line-height:1.15;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ficheTete h1{flex:1;font-size:18pt;margin:0;line-height:1.15;align-self:center}.ficheTete h1 small{display:block;font-size:10.5pt;font-weight:400;color:#5a6470;margin-top:1mm}
.ficheTeteDate{flex:none;align-self:center;text-align:right;font-size:10pt;color:#5a6470;line-height:1.35}
.ficheBloc{margin-bottom:3.5mm;font-size:11.5pt;line-height:1.35}
.ficheBloc>b,.ficheBlocTitre{display:block;font-size:9.5pt;text-transform:uppercase;letter-spacing:.06em;color:#5a6470;font-weight:700;margin-bottom:.8mm}
.fpObj{border:1.3px solid #1d2733;border-radius:2.5mm;padding:2.5mm 3.5mm}
.fpObj .fpComp{margin-top:1.5mm;font-size:10.5pt;color:#3a4654}
.fpTab{width:100%;border-collapse:collapse;font-size:10.5pt;line-height:1.3;margin-bottom:3.5mm;table-layout:fixed}
.fpTab th{font-size:9pt;text-transform:uppercase;letter-spacing:.05em;color:#5a6470;text-align:left;padding:1.2mm 2mm;border-bottom:1.3px solid #1d2733}
.fpTab td{vertical-align:top;padding:2mm;border-bottom:.8px solid #c3c9cf}
.fpTab .c1{width:46mm}.fpTab .ficheColonneRole{width:42%}
.fpTab td.c1 b{display:block;font-size:10pt;overflow-wrap:anywhere}.fpTab td.c1 span{display:block;color:#5a6470;font-size:9.5pt;margin-top:.6mm}
.fpTab td.ficheColonneConsigne{background:#f3f5f8;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.fpDeux{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.fpDeux b{display:block;font-size:10pt;color:#3a4654;margin-bottom:.5mm}
.ficheLigneBilan{border-bottom:1px dotted #9aa3ad;height:8mm}
.fpVideT{color:#9aa3ad;font-style:italic}`,
  /** La couleur d'impression selon le type de fiche. */
  couleurImp(type) {
    return (
      getComputedStyle(document.documentElement)
        .getPropertyValue("--c-" + (type || "rituel"))
        .trim() || "#56687b"
    );
  },
  /* les blocs de la fiche, dans l'ordre : l'en-tête, les informations, le déroulement (une ligne par phase), la fin */
  blocs(fiche) {
    /* un texte de la fiche, ses retours à la ligne gardés (rien s'il est vide) */
    const ligneHtml = texte =>
        texte
          ? html`${String(texte)
              .split("\n")
              .flatMap((ligne, i) => [i ? html`<br>` : "", ligne])}`
          : "",
      matiere = this.matiere(fiche),
      total = this.total(fiche),
      usage = this.usages(fiche.id).find(usage => usage.quoi === "jour");
    // l'en-tête : la matière, le titre, la séance et, si la fiche est liée à un jour, sa date
    const quand = dateDeLaSeanceHtml(usage);
    const sous = [fiche.seance, fiche.niveau || (coursDouble() ? "" : niveauxClasse()[0]), total ? fpMin(total) : ""]
      .filter(Boolean)
      .join(" · ");
    const tete = html`<div class="ficheTete"><div class="ficheTeteMatiere" style="background:${this.couleurImp(fiche.type)}">${matiere.nom}</div>\
<h1>${fiche.titre || "Fiche de préparation"}${sous ? html`<small>${sous}</small>` : ""}</h1>${quand ? html`<div class="ficheTeteDate">${quand}</div>` : ""}</div>`;
    const avant = [tete];
    // avant le tableau : l'objectif (et la compétence), le matériel
    if (fiche.objectif || fiche.competence) avant.push(objectifImprimeHtml(fiche, ligneHtml));
    if (fiche.materiel) avant.push(html`<div class="ficheBloc"><b>Matériel</b>${ligneHtml(fiche.materiel)}</div>`);
    // le déroulement : une ligne du tableau par phase
    const lignes = (fiche.phases || []).map(
      (phase, i) =>
        html`<tr><td class="c1"><b>${i + 1}. ${phase.nom || "Phase"}</b>\
<span>${[+phase.duree ? fpMin(+phase.duree) : "", phase.modalite].filter(Boolean).join(" · ")}</span>\
</td><td class="ficheColonneRole">${ligneHtml(phase.role)}</td>\
<td class="ficheColonneConsigne">${ligneHtml(phase.consigne)}</td></tr>`
    );
    // après le tableau : la différenciation, puis le bilan (des lignes à remplir s'il n'est pas écrit)
    const apres = [];
    if (fiche.aide || fiche.plus)
      apres.push(
        html`<div class="ficheBloc"><div class="ficheBlocTitre">Différenciation</div><div class="fpDeux"><div>\
<b>Pour aider</b>${ligneHtml(fiche.aide)}</div><div>\
<b>Pour aller plus loin</b>${ligneHtml(fiche.plus)}</div></div></div>`
      );
    apres.push(
      html`<div class="ficheBloc"><b>Bilan</b>\
${fiche.bilan ? ligneHtml(fiche.bilan) : html`${[0, 1, 2].map(() => html`<div class="ficheLigneBilan"></div>`)}`}</div>`
    );
    return { avant, lignes, apres };
  },
  TETE_TAB: html`<thead><tr><th class="c1">Phase</th><th class="ficheColonneRole">Ce que je fais</th><th class="ficheColonneConsigne">Consigne pour les élèves</th></tr></thead>`,
  /* mise en pages : les blocs sont mesurés à la largeur d'une page A4, puis répartis (le tableau se coupe entre deux phases) */
  pages(fiche) {
    const { avant, lignes, apres } = this.blocs(fiche),
      tab = lignes =>
        lignes.length ? html`<table class="fpTab">${this.TETE_TAB}<tbody>${lignes}</tbody></table>` : "";
    const mesure = el("div");
    mesure.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none";
    const styleHtml = `${A4.CSS}${this.CSS}.fpMes .pageA4{height:auto;overflow:visible}`;
    mesure.innerHTML = html`<style>${html.brut(styleHtml)}</style>\
<div class="fpMes">\
<section class="pageA4">${avant.map(bloc => html`<div data-bloc>${bloc}</div>`)}${tab(lignes)}${apres.map(bloc => html`<div data-bloc>${bloc}</div>`)}</section></div>`;
    document.body.append(mesure);
    /** Mesure la hauteur d'un élément. */
    const haut = x => {
      const rect = x.getBoundingClientRect(),
        styleCalcule = getComputedStyle(x.firstElementChild || x);
      return rect.height + (parseFloat(styleCalcule.marginBottom) || 0);
    };
    const hautBlocs = [...mesure.querySelectorAll("[data-bloc]")].map(haut),
      hautLignes = [...mesure.querySelectorAll(".fpTab tbody tr")].map(ligne => ligne.getBoundingClientRect().height),
      hautEntete = mesure.querySelector(".fpTab thead")?.getBoundingClientRect().height || 0;
    const pixelsParMm = 96 / 25.4,
      hauteurUtile = (297 - 22 - 7) * pixelsParMm; // hauteur utile : la page moins ses marges et le pied
    mesure.remove();
    const pages = [[]];
    let h = 0;
    const page = () => {
        pages.push([]);
        h = 0;
      },
      /** Place un bloc dans la page. */
      poser = (html, x) => {
        if (h && h + x > hauteurUtile) page();
        pages[pages.length - 1].push(html);
        h += x;
      };
    avant.forEach((bloc, i) => poser(bloc, hautBlocs[i]));
    let lot = [];
    /** Vide la page en cours. */
    const vider = () => {
      if (lot.length) {
        pages[pages.length - 1].push(tab(lot));
        lot = [];
        h += 3.5 * pixelsParMm;
      }
    };
    lignes.forEach((ligne, i) => {
      const besoin = hautLignes[i] + (lot.length ? 0 : hautEntete);
      if (h && h + besoin > hauteurUtile) {
        vider();
        page();
      }
      if (!lot.length) h += hautEntete;
      lot.push(ligne);
      h += hautLignes[i];
    });
    vider();
    apres.forEach((bloc, i) => poser(bloc, hautBlocs[avant.length + i]));
    const n = pages.length;
    return pages.map((page, i) =>
      A4.page(
        html`${page}<div class="a4Pied">Fiche de préparation${fiche.titre ? html` · ${fiche.titre}` : ""}${n > 1 ? ` · page ${i + 1} sur ${n}` : ""}</div>`
      )
    );
  },
  /* aperçu à l'échelle de la zone (chaque zone garde son propre suivi de taille) */
  apercu(zone, fiche) {
    const pages = this.pages(fiche);
    zone.classList.add("a4Zone");
    const styleHtml = A4.CSS + this.CSS,
      pagesHtml = pages.join("");
    zone.innerHTML = html`<style>${html.brut(styleHtml)}</style><div class="a4Pile">${html.brut(pagesHtml)}</div>`;
    const pile = $(".a4Pile", zone),
      ajuster = () => {
        if (!pile.isConnected) return zone._ro?.disconnect();
        pile.style.zoom = String(Math.max(0.2, Math.min(1.4, (zone.clientWidth - 40) / ((210 * 96) / 25.4))));
      };
    ajuster();
    zone._ro?.disconnect();
    zone._ro = new ResizeObserver(ajuster);
    zone._ro.observe(zone);
    return pages.length;
  },
  /** Redessine l'aperçu de la fiche. */
  majApercu(fiche = this.trouver(this.courante)) {
    const zone = this.zone && $("#fpApercu", this.zone);
    if (!zone || !fiche) return;
    const haut = zone.scrollTop,
      n = this.apercu(zone, fiche),
      total = this.total(fiche);
    zone.scrollTop = haut;
    $("#fpInfo", this.zone).textContent =
      `${(fiche.phases || []).length} phase${(fiche.phases || []).length > 1 ? "s" : ""}${total ? ` · ${fpMin(total)}` : ""} · ${n} page${n > 1 ? "s" : ""}`;
    const bouton = $("#fpImp", this.zone);
    if (bouton) bouton.dataset.pdfNom = fiche.titre || "Fiche de préparation";
  },
};
/* l'Accueil se redessine (chaque seconde quand il est affiché) : l'extrait de la fiche suit la phase en cours */
Crochets.sur("journee:rendu", e => FichesPrep.majAccueil(e));
/* une fiche ou un lien a changé : la fenêtre ouverte et la liste suivent */
Crochets.sur("edt:change", () => {
  FichesPrep.sig = "";
});

/* la visualisation (le titre d'une fiche jointe, l'ouvrir) et les consignes en autonomie (la consigne de la phase en
   cours) montrent les fiches sans importer Préparer */
Visu.declarerFiches(FichesPrep);
Autonomie.declarerFiches(FichesPrep);

export { fpMin, FichesPrep };
