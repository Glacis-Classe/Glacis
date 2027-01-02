/* Panneau « Élèves » : Tirage · Groupes · Métiers (l'appel a sa fenêtre à part).
   Couche : fonctions (eleves/). Emploie coeur/ (panneaux, préférences) et appel.js, tirage.js, metiers.js pour leurs
     onglets.
   Données : lit et écrit la section « groupes » des préférences (taille, élèves exclus, jamais ensemble) et la
     section « groupes » du fichier du jour (ecrireJour : groupes tirés).
   Accroches : Tirage.ouvrir ouvre ce panneau (panneauId « tirage ») ; rafraichirEleves est appelé après un changement
     d'absence ; choisirOngletEleves donne l'onglet à afficher sans qu'on écrive dans ce module.
   Pourquoi ainsi : boucle écrite avec tirage.js et appel.js : le panneau les affiche, et ils le redessinent. */

import { Crochets } from "../coeur/crochets.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Appel } from "./appel.js";
import {
  absents,
  badgeDuNiveau,
  coursDouble,
  ecrireJour,
  eleves,
  horsTirage,
  jour,
  niveauDe,
  niveauxClasse,
} from "./eleves-et-appel.js";
import { dessinerLesRegles } from "./groupes-regles.js";
import { repartirAuHasard } from "./melange.js";
import { Metiers } from "./metiers.js";
import { BULLE_DE_L_ORDRE, dessinerLeReglage, tiroirDeLOrdre } from "./ordre-des-prenoms-reglage.js";
import { prenomsRemplaces, PrenomsSuivis } from "./prenoms-suivis.js";
import { Tirage } from "./tirage.js";

/* les trois modes de la fenêtre Élèves, en icônes dans son en-tête (charte § 14, article 1), et ce que règle l'écrou de chacun */
const MODES_EL = [
  { id: "tirage", icone: "de", nom: "Tirage au sort", ecrou: "Ordre des prénoms", pour: "le tirage au sort" },
  { id: "groupes", icone: "groupe", nom: "Groupes", ecrou: "Règles des groupes", pour: "les groupes" },
  { id: "metiers", icone: "distrib", nom: "Métiers", ecrou: "Ordre des prénoms", pour: "les métiers" },
];
/** Le mode affiché. */
const modeAffiche = () => MODES_EL.find(({ id }) => id === ongletEleves) ?? MODES_EL[0];
/* l'appel a sa propre fenêtre, ouverte par le bouton des présents en haut de l'écran */
/** La fenêtre de l'appel (bouton des présents, en haut de l'écran). `PanneauAppel.ouvrir()` l'ouvre ou la ferme, `PanneauAppel.rendre()` la redessine. */
const PanneauAppel = {
  /** Ouvre la fenêtre de l'appel, ou la ferme si elle est déjà ouverte. */
  ouvrir() {
    if ($("#panneau-appel")) {
      Panneaux.fermer("appel");
      return;
    }
    const panneau = Panneaux.ouvrir(
      "appel",
      { titre: "Appel", icone: "eleves", largeur: 62, h: 42, agrandir: true },
      conteneur => {
        conteneur.innerHTML = html`<div class="elevesContenu" id="appelPanneauContenu"></div>`;
        this.rendre();
      }
    );
    Panneaux.tiroir(
      /** @type {HTMLElement} */ (panneau),
      tiroirDeLOrdre({ fonctionnalite: "appel", pour: "l'appel", avecDisposition: true })
    );
    /* le « ? » remplace la phrase d'aide sous la liste (charte § 14, article 7) */
    Panneaux.aide(/** @type {HTMLElement} */ (panneau), [
      {
        sur: "#appelNoms",
        texte:
          "Un clic sur un prénom : absent, puis présent. Le motif se note tout de suite ou plus tard, dans l'historique.",
      },
      { sur: "#appelPrevoir", texte: "Prévoir une absence connue d'avance (rendez-vous, voyage)." },
      { sur: "#boutonHistoriqueAppel", texte: "L'historique des absences, avec leurs motifs." },
      BULLE_DE_L_ORDRE,
    ]);
  },
  rendre() {
    const zone = $("#appelPanneauContenu");
    if (zone?.isConnected) Appel.rendre(zone);
  },
};
/* après un changement d'absence : l'appel et l'onglet ouvert des Élèves se mettent à jour */
/** Après un changement d'absence : redessine l'appel et l'onglet ouvert du panneau Élèves (sauf le tirage). */
function rafraichirEleves() {
  PanneauAppel.rendre();
  if (ongletEleves !== "tirage") afficherOngletEleves();
}
/** L'onglet affiché du panneau Élèves (« tirage », « groupes » ou « metiers ») ; se change par `choisirOngletEleves`, jamais en écrivant ici. */
let ongletEleves = "tirage";
/** Choisit l'onglet des Élèves (« tirage », « groupes », « metiers ») affiché à la prochaine ouverture ou au prochain
 *  rendu ; ne redessine rien. Les autres modules l'appellent au lieu d'écrire ongletEleves. */
function choisirOngletEleves(/** @type {string} */ onglet) {
  ongletEleves = onglet;
}
/** Les commandes de l'en-tête de la fenêtre ouverte (modes, tiroir du mode affiché).
 *  @typedef {{modes: {choisir: (id: string) => void}, tiroir: {element: HTMLElement, bouton: HTMLElement,
 *    ouvrir: () => void, fermer: () => void}}} EnTeteDesEleves */
/** Les commandes de l'en-tête de la fenêtre ouverte (modes, tiroir du mode affiché) ; null quand elle est fermée.
 *  @type {?EnTeteDesEleves} */
let enTete = null;
/** Remplit le tiroir du mode affiché : l'ordre de ses prénoms, après les règles pour les groupes. @param {HTMLElement} zone */
function construireLeTiroir(zone) {
  const regles = el("div", { class: "reglesDesGroupes" }),
    ordre = el("div", {});
  zone.replaceChildren(...(ongletEleves === "groupes" ? [regles] : []), ordre);
  if (ongletEleves === "groupes") Groupes.dessinerRegles(regles);
  const fonctionnalite = /** @type {import("./ordre-des-prenoms.js").Fonctionnalite} */ (ongletEleves);
  dessinerLeReglage(ordre, {
    fonctionnalite,
    pour: modeAffiche().pour,
    avecDisposition: fonctionnalite === "tirage",
  });
}
/** Monte l'en-tête de la fenêtre Élèves (appelé par Tirage.ouvrir) : les modes en icônes, l'écrou du mode affiché (les règles
 *  des groupes, l'ordre des prénoms) et le « ? » des bulles. @param {HTMLElement} panneau la fenêtre */
function monterEnTeteEleves(panneau) {
  const modes = Panneaux.modes(panneau, MODES_EL, ongletEleves, (/** @type {string} */ id) => {
    ongletEleves = id;
    afficherOngletEleves();
  });
  const seg = /** @type {HTMLElement} */ (panneau.querySelector(".panneauModes"));
  seg.id = "ongletsDeLaClasse"; // les tutoriels et les tests le visent par ce nom
  const tiroir = Panneaux.tiroir(panneau, { construire: construireLeTiroir, sansEffet: ".tag" });
  tiroir.element.dataset.tour = "corps.grRegles";
  Panneaux.aide(panneau, bullesEleves);
  enTete = { modes, tiroir };
  panneau.addEventListener("fermeture", () => (enTete = null));
}
/** Une bulle d'aide par commande du mode affiché (le « ? » de l'en-tête). */
function bullesEleves() {
  const bulles = [
    { sur: ".panneauModes", texte: "Tirage au sort, groupes ou métiers : un seul est affiché à la fois." },
  ];
  // étape 1 : le tirage au sort
  if (ongletEleves === "tirage")
    bulles.push(
      {
        sur: "#tirageEleves",
        texte:
          "Un clic sur un prénom le note « déjà passé » ; un clic droit ou un appui long le prépare pour le prochain tirage.",
      },
      {
        sur: "#tirageResultatsZone",
        texte: "Les absents se marquent avec le bouton des présents, en haut de l'écran : ils ne sont jamais tirés.",
      },
      { sur: "#btnTirer", texte: "Tire au sort parmi les présents : chacun passe une fois avant un nouveau tour." },
      { sur: "#tirageNouveauTour", texte: "Nouveau tour : tout le monde peut repasser." }
    );
  // étape 2 : les groupes
  else if (ongletEleves === "groupes")
    bulles.push(
      { sur: ".groupesBarre", texte: "La taille souhaitée des groupes ; les absents ne sont pas comptés." },
      { sur: "#groupesLancer", texte: "Répartit les présents au hasard, en respectant les règles." },
      {
        sur: ".boutonReglagesPanneau",
        texte: "Les règles : élèves placés à la main, élèves à ne jamais mettre ensemble ; et l'ordre des prénoms.",
      },
      {
        sur: "#groupesResultatZone",
        texte: "Un clic sur deux prénoms les échange ; un prénom puis un titre de groupe l'y déplace.",
      }
    );
  // étape 3 : les métiers
  else
    bulles.push(
      {
        sur: ".metiersGrille",
        texte: "Les métiers de la semaine, en rotation équitable. Un clic sur un prénom le change.",
      },
      { sur: "#metiersRefaireTirage", texte: "Refait le tirage des métiers de cette semaine." },
      { sur: "#metiersModifier", texte: "Créer, renommer ou supprimer les métiers de la classe." },
      { sur: "#metiersHistorique", texte: "L'historique des métiers, semaine par semaine et élève par élève." },
      { sur: "#metiersElevesSansMetier", texte: "Les élèves qui n'ont pas de métier." }
    );
  return ongletEleves === "groupes" ? bulles : [...bulles, BULLE_DE_L_ORDRE];
}
/** L'écrou suit le mode affiché : son nom, et un tiroir ouvert sur un autre mode se referme. @param {EnTeteDesEleves} enTeteOuvert */
function accorderLEcrou({ tiroir: { element, bouton, fermer } }) {
  if (element.dataset.mode !== ongletEleves) fermer();
  element.dataset.mode = ongletEleves;
  for (const piece of [element, bouton]) piece.setAttribute("aria-label", modeAffiche().ecrou);
  bouton.title = modeAffiche().ecrou;
}
/** Dessine le contenu du mode choisi (rien si la fenêtre est fermée) et ajuste l'en-tête : mode allumé, écrou des règles. */
function afficherOngletEleves() {
  const zone = $("#elevesOngletContenu");
  if (!zone) return;
  if (!MODES_EL.some(mode => mode.id === ongletEleves)) ongletEleves = "tirage";
  enTete?.modes.choisir(ongletEleves);
  if (enTete) accorderLEcrou(enTete);
  Panneaux.capsule(/** @type {HTMLElement} */ ($("#panneau-tirage")), ""); // chaque mode pose la sienne
  if (ongletEleves === "tirage") Tirage.construire(zone);
  else if (ongletEleves === "groupes") Groupes.rendre(zone);
  else Metiers.rendre(zone);
}

/* ---------- Groupes ---------- */
/** Les réglages des groupes : la taille voulue, les élèves placés à la main (null : ceux « hors tirage »), les couples à
 *  séparer, le choix « par niveau » en cours double.
 *  @typedef {{taille: number, exclus: string[], jamais: Array<[string, string]>, parNiveau?: boolean}} ReglagesDesGroupes */
/** Les groupes du jour : les groupes tirés et les élèves « à placer » à la main.
 *  @typedef {{groupes: string[][], aPlacer: string[]}} GroupesDuJour */
/** @type {{taille: number, exclus: ?string[], jamais: Array<[string, string]>}} */
const GROUPES_DEFAUT = { taille: 3, exclus: null, jamais: [] };
/* la barre des groupes : un bouton par taille possible (2 à 6), la taille choisie allumée */
/** @param {number} tailleChoisie @returns {string} HTML */
function taillesHtml(tailleChoisie) {
  const bouton = (/** @type {number} */ taille) =>
    html`<button class="btn${tailleChoisie === taille ? " on" : ""}" data-taille-groupe="${taille}">${taille}</button>`;
  return html`${[2, 3, 4, 5, 6].map(bouton)}`;
}
/* la barre des groupes, en cours double : « mélangés » ou « par niveau » */
/** @param {boolean|undefined} parNiveau @returns {string} HTML */
function melangesOuParNiveauHtml(parNiveau) {
  const melanges = html`<button class="btn${parNiveau ? "" : " on"}" data-groupes-par-niveau="0">mélangés</button>`,
    niveaux = html`<button class="btn${parNiveau ? " on" : ""}" data-groupes-par-niveau="1">par niveau</button>`;
  return html`<span class="boutonsSegmentes">${melanges}${niveaux}</span>`;
}
/** Le nombre de groupes pour un effectif : l'effectif divisé par la taille voulue, arrondi, un groupe au moins.
 *  @param {number} effectif @param {number} taille @returns {number} */
const nombreDeGroupes = (effectif, taille) => Math.max(1, Math.round(effectif / taille));
/** Le nombre de couples « à ne jamais mettre ensemble » qui se retrouvent dans un même groupe.
 *  @param {string[][]} groupes @param {Array<[string, string]>} jamais @returns {number} */
function conflitsDesGroupes(groupes, jamais) {
  return groupes.reduce(
    (total, groupe) =>
      total + jamais.filter(([premier, second]) => groupe.includes(premier) && groupe.includes(second)).length,
    0
  );
}
/** Les groupes du jour : au hasard, en évitant les couples à séparer (le meilleur de 400 essais au plus, on s'arrête
 *  dès qu'il n'y a plus de conflit).
 *  @param {string[]} liste les élèves présents et répartis au hasard @param {number} taille la taille voulue
 *  @param {Array<[string, string]>} jamais les couples à séparer @returns {{groupes: string[][], conflits: number}} */
function groupesSansConflit(liste, taille, jamais) {
  const nombre = nombreDeGroupes(liste.length, taille);
  let meilleur = null,
    conflits = 1e9;
  for (let essai = 0; essai < 400 && conflits > 0; essai++) {
    const groupes = repartirAuHasard(liste, nombre),
      nombreConflits = conflitsDesGroupes(groupes, jamais);
    if (nombreConflits < conflits) {
      conflits = nombreConflits;
      meilleur = groupes;
    }
  }
  return { groupes: meilleur || [], conflits };
}
/** Les groupes d'un seul niveau, faits niveau par niveau (un niveau sans élève n'a pas de groupe), en évitant aussi les
 *  couples à séparer.
 *  @param {string[]} liste les élèves présents @param {number} taille @param {Array<[string, string]>} jamais
 *  @param {string[]} niveaux @param {function(string): string} niveauDeLEleve
 *  @returns {{groupes: string[][], conflits: number}} */
function groupesParNiveau(liste, taille, jamais, niveaux, niveauDeLEleve) {
  const parNiveau = niveaux
    .map(niveau => liste.filter(eleve => niveauDeLEleve(eleve) === niveau))
    .filter(elevesDuNiveau => elevesDuNiveau.length)
    .map(elevesDuNiveau => groupesSansConflit(elevesDuNiveau, taille, jamais));
  return {
    groupes: parNiveau.flatMap(({ groupes }) => groupes),
    conflits: parNiveau.reduce((total, { conflits }) => total + conflits, 0),
  };
}
/** La liste où se trouve un prénom : son groupe, ou « à placer ». On la cherche au moment du geste, jamais avant : les groupes ont
 *  pu être refaits depuis, ici ou sur un autre poste.
 *  @param {GroupesDuJour} etat @param {string} prenom @returns {string[]|undefined} */
const listeDuPrenom = (etat, prenom) => [...etat.groupes, etat.aPlacer].find(liste => liste.includes(prenom));
/** Deux prénoms échangent leur place (modifiés en place) ; rien ne bouge si l'un des deux n'est plus dans les groupes.
 *  @param {GroupesDuJour} etat @param {string} premier @param {string} second */
function prenomsEchanges(etat, premier, second) {
  const listePremier = listeDuPrenom(etat, premier),
    listeSecond = listeDuPrenom(etat, second);
  if (!listePremier || !listeSecond) return;
  const rangPremier = listePremier.indexOf(premier),
    rangSecond = listeSecond.indexOf(second);
  listePremier[rangPremier] = second;
  listeSecond[rangSecond] = premier;
}
/** Un prénom passe dans un autre groupe (modifié en place) ; rien ne bouge si le prénom ou le groupe n'existe plus.
 *  @param {GroupesDuJour} etat @param {string} prenom @param {number} indexGroupe le groupe d'arrivée */
function prenomDeplace(etat, prenom, indexGroupe) {
  const origine = listeDuPrenom(etat, prenom),
    arrivee = etat.groupes[indexGroupe];
  if (!origine || !arrivee) return;
  origine.splice(origine.indexOf(prenom), 1);
  arrivee.push(prenom);
}
/** Les groupes du jour, complétés : un élève présent qui n'est nulle part (arrivé après le tirage) est « à placer ».
 *  @param {GroupesDuJour} etat @param {string[]} presents @returns {GroupesDuJour} */
function groupesAvecLesArrives(etat, presents) {
  const complets = { ...etat, aPlacer: etat.aPlacer || [] },
    arrives = presents.filter(eleve => !listeDuPrenom(complets, eleve));
  return { ...complets, aPlacer: [...complets.aPlacer, ...arrives] };
}
/** Les élèves présents en ce moment. @returns {string[]} */
const elevesPresents = () => eleves().filter(eleve => !absents().includes(eleve));
/* le tiroir des règles : ce que veut dire « placé à la main » */
/** Les membres de Groupes. @typedef {{eleveChoisi: ?string, conteneur?: ?HTMLElement,
 *    prefs: () => ReglagesDesGroupes, regler: (modification: (prefs: ReglagesDesGroupes) => unknown) => void,
 *    etat: () => ?GroupesDuJour,
 *    ecrire: (e: GroupesDuJour) => void, faire: () => void, rendre: (zone?: HTMLElement) => void,
 *    clic: (prenom: string) => void, deplacer: (indexGroupe: number) => void, regles: () => void,
 *    fermerRegles: () => void, dessinerRegles: (zoneRegles: HTMLElement) => void}} MembresDesGroupes */
/** Les groupes de travail : taille, élèves exclus, élèves qui ne vont pas ensemble, groupes du jour. */
const Groupes = /** @type {MembresDesGroupes & ThisType<MembresDesGroupes>} */ ({
  eleveChoisi: null,
  /** Les réglages des groupes (taille, élèves placés à la main, couples à séparer), complétés par les valeurs par
   *  défaut. */
  prefs() {
    const prefsGroupes = { ...GROUPES_DEFAUT, ...(Prefs.lire().groupes || {}) };
    if (!prefsGroupes.exclus) prefsGroupes.exclus = [...horsTirage()];
    return prefsGroupes;
  },
  /** Applique une modification aux réglages des groupes et les enregistre. */
  regler(modification) {
    const prefsGroupes = this.prefs();
    modification(prefsGroupes);
    Prefs.ecrire({ groupes: prefsGroupes });
  },
  /** Les groupes du jour (null tant qu'ils ne sont pas faits) ; un élève arrivé depuis y est « à placer ». */
  etat() {
    const { groupes } = jour();
    return groupes ? groupesAvecLesArrives(groupes, elevesPresents()) : null;
  },
  ecrire(e) {
    ecrireJour({ groupes: e });
  },
  /** Fait les groupes du jour : au hasard parmi les présents (niveau par niveau si on l'a choisi), en évitant les couples à
   *  séparer (au mieux sur 400 essais) ; le dit quand c'est impossible, sauf à un remplaçant. Le prénom choisi avant ne l'est plus : sa place a changé. */
  faire() {
    this.eleveChoisi = null;
    const prefsGroupes = this.prefs(),
      presents = elevesPresents();
    const liste = presents.filter(eleve => !prefsGroupes.exclus.includes(eleve));
    const aPlacer = presents.filter(eleve => prefsGroupes.exclus.includes(eleve));
    const { taille, jamais } = prefsGroupes,
      { groupes, conflits } =
        coursDouble() && prefsGroupes.parNiveau
          ? groupesParNiveau(liste, taille, jamais, niveauxClasse(), niveauDe)
          : groupesSansConflit(liste, taille, jamais);
    this.ecrire({ groupes, aPlacer });
    if (conflits > 0 && !ModeRemplacant.actif())
      toast("Impossible de respecter toutes les règles « pas ensemble » : vérifiez les groupes.", "warn");
  },
  /** Dessine l'onglet Groupes : taille, mode, groupes du jour et bouton « Faire les groupes ». */
  rendre(zone) {
    this.conteneur = zone = zone || /** @type {HTMLElement} */ (this.conteneur);
    if (!zone?.isConnected) return;
    // les réglages choisis (taille, mélangés ou par niveau) et les groupes déjà tirés aujourd'hui
    const prefsGroupes = this.prefs(),
      e = this.etat();
    // la barre : taille des groupes, et « mélangés / par niveau » seulement s'il y a un cours double
    zone.innerHTML = html`<div class="groupesEcran">
      <div class="groupesBarre" data-tour="groupes.barre"><span class="boutonsSegmentes">Groupes de ${taillesHtml(prefsGroupes.taille)}</span>
        ${coursDouble() ? melangesOuParNiveauHtml(prefsGroupes.parNiveau) : ""}</div>
      <div class="groupesResultat" id="groupesResultatZone"></div></div>`;
    // le bouton « Faire les groupes » est posé dans la capsule du panneau
    Panneaux.capsule(
      /** @type {HTMLElement} */ (zone.closest(".panel")),
      html`<button class="btn actionPrincipale" id="groupesLancer">${svg("de")}${e ? "Refaire les groupes" : "Faire les groupes"}</button>`
    );
    zone.querySelectorAll("[data-taille-groupe]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.taille = +(/** @type {string} */ (bouton.dataset.tailleGroupe))));
          this.rendre();
        })
    );
    elementExige("#groupesLancer").onclick = () => {
      this.faire();
      this.rendre();
    };
    zone.querySelectorAll("[data-groupes-par-niveau]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.parNiveau = bouton.dataset.groupesParNiveau === "1"));
          this.rendre();
        })
    );
    const resultat = /** @type {HTMLElement} */ ($("#groupesResultatZone", zone));
    // aucun groupe tiré : on invite à en faire
    if (!e) {
      resultat.innerHTML = html`<div class="small"
        style="text-align:center;padding:2rem">Choisissez la taille des groupes puis cliquez sur « Faire les groupes ». Les absents ne sont pas comptés.</div>`;
      return;
    }
    // un absent reste dans son groupe, marqué « absent »
    const abs = absents();
    const chip = (/** @type {string} */ prenom) =>
      html`<button class="tag${this.eleveChoisi === prenom ? " elementChoisi" : ""}${abs.includes(prenom) ? " absent" : ""}" data-eleve="${prenom}">${prenom}${badgeDuNiveau(prenom)}</button>`;
    // un cadre par groupe, puis « À placer » pour les élèves placés à la main (règles)
    const cadres = e.groupes.map(
      (groupe, i) =>
        html`<div class="groupeCadre"><button class="groupeTitre" data-groupe-tirage="${i}">Groupe ${i + 1}</button><div class="groupeEleves">${groupe.map(chip)}</div></div>`
    );
    const aPlacer = e.aPlacer.length
      ? html`<div class="groupeCadre groupeAPlacer"><div class="groupeTitre">À placer</div><div class="groupeEleves">${e.aPlacer.map(chip)}</div></div>`
      : "";
    resultat.innerHTML = html`${cadres}${aPlacer}`;
    resultat
      // un clic sur un prénom le choisit ou l'échange ; un clic sur le titre d'un groupe y déplace le prénom choisi
      .querySelectorAll("[data-eleve]")
      .forEach(bouton => (bouton.onclick = () => this.clic(/** @type {string} */ (bouton.dataset.eleve))));
    resultat
      .querySelectorAll("[data-groupe-tirage]")
      .forEach(
        bouton => (bouton.onclick = () => this.deplacer(+(/** @type {string} */ (bouton.dataset.groupeTirage))))
      );
  },
  /** Un clic sur un prénom : le choisir, puis un second clic sur un autre prénom échange leurs places. */
  clic(prenom) {
    const etat = this.etat(),
      premier = etat && this.eleveChoisi && listeDuPrenom(etat, this.eleveChoisi) ? this.eleveChoisi : null;
    this.eleveChoisi = premier ? null : prenom;
    if (etat && premier && premier !== prenom) {
      const nouveau = structuredClone(etat);
      prenomsEchanges(nouveau, premier, prenom);
      this.ecrire(nouveau);
    }
    this.rendre();
  },
  /** Déplace le prénom choisi dans le groupe dont on a cliqué le titre. */
  deplacer(indexGroupe) {
    const etat = this.etat();
    if (!etat || !this.eleveChoisi) return;
    const nouveau = structuredClone(etat);
    prenomDeplace(nouveau, this.eleveChoisi, indexGroupe);
    this.eleveChoisi = null;
    this.ecrire(nouveau);
    this.rendre();
  },
  /** Ouvre le tiroir des règles, dans la fenêtre Élèves (mode Groupes). */
  regles() {
    if (ongletEleves !== "groupes") choisirOngletEleves("groupes");
    afficherOngletEleves();
    enTete?.tiroir.ouvrir();
  },
  /** Referme le tiroir des règles. */
  fermerRegles() {
    enTete?.tiroir.fermer();
  },
  /** Le contenu du tiroir (groupes-regles.js). @param {HTMLElement} zoneRegles le tiroir */
  dessinerRegles(zoneRegles) {
    dessinerLesRegles(zoneRegles, this);
  },
});

/* un ordre change : ce que la fenêtre montre de cette fonctionnalité se redessine (les groupes déjà tirés ne bougent pas) */
Crochets.sur("ordre:change", fonctionnalite => {
  if (fonctionnalite === "tirage") Tirage.rendreTags();
  if (fonctionnalite === "metiers") Metiers.suivreLOrdre();
  const regles = $("#panneau-tirage .reglesDesGroupes");
  if (fonctionnalite === "groupes" && regles) Groupes.dessinerRegles(regles);
});

PrenomsSuivis.declarer({
  lieu: "Règles des groupes",
  cle: "prefs",
  section: "groupes",
  lire: () => Prefs.lire().groupes,
  remplacer: (/** @type {ReglagesDesGroupes} */ reglages, remplacer) => ({
    ...reglages,
    exclus: prenomsRemplaces(reglages.exclus, remplacer),
    jamais: reglages.jamais?.map(couple => prenomsRemplaces(couple, remplacer)).filter(couple => couple.length > 1),
  }),
  ecrire: groupes => Prefs.ecrire({ groupes }),
});
PrenomsSuivis.declarerDuJour({
  lieu: "Groupes",
  section: "groupes",
  /** Les groupes du jour, et les élèves à placer. */
  remplacer: (tirage, remplacer) => ({
    ...tirage,
    groupes: tirage.groupes
      ?.map(groupe => prenomsRemplaces(groupe, remplacer))
      .filter((groupe, rang) => groupe.length || !tirage.groupes[rang].length), // un groupe d'un seul élève part avec lui
    aPlacer: prenomsRemplaces(tirage.aPlacer, remplacer),
  }),
  ecrire: (groupes, date) => ecrireJour({ groupes }, date),
});

export {
  PanneauAppel,
  rafraichirEleves,
  ongletEleves,
  choisirOngletEleves,
  monterEnTeteEleves,
  afficherOngletEleves,
  nombreDeGroupes,
  conflitsDesGroupes,
  groupesSansConflit,
  groupesParNiveau,
  prenomsEchanges,
  prenomDeplace,
  Groupes,
};
