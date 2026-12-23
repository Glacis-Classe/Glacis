/* Panneau « Élèves » : Tirage · Groupes · Métiers (l'appel a sa fenêtre à part).
   Couche : fonctions (eleves/). Emploie coeur/ (panneaux, préférences) et appel.js, tirage.js, metiers.js pour leurs
     onglets.
   Données : lit et écrit la section « groupes » des préférences (taille, élèves exclus, jamais ensemble) et la
     section « groupes » du fichier du jour (ecrireJour : groupes tirés).
   Accroches : Tirage.ouvrir ouvre ce panneau (panneauId « tirage ») ; rafraichirEleves est appelé après un changement
     d'absence ; choisirOngletEleves donne l'onglet à afficher sans qu'on écrive dans ce module.
   Pourquoi ainsi : boucle écrite avec tirage.js et appel.js : le panneau les affiche, et ils le redessinent. */

import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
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
import { repartirAuHasard } from "./melange.js";
import { Metiers } from "./metiers.js";
import { Tirage } from "./tirage.js";

/* les trois modes de la fenêtre Élèves, en icônes dans son en-tête (charte § 14, article 1) */
const MODES_EL = [
  { id: "tirage", icone: "de", nom: "Tirage au sort" },
  { id: "groupes", icone: "groupe", nom: "Groupes" },
  { id: "metiers", icone: "distrib", nom: "Métiers" },
];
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
    /* le « ? » remplace la phrase d'aide sous la liste (charte § 14, article 7) */
    Panneaux.aide(/** @type {HTMLElement} */ (panneau), [
      {
        sur: "#appelNoms",
        texte:
          "Un clic sur un prénom : absent, puis présent. Le motif se note tout de suite ou plus tard, dans l'historique.",
      },
      { sur: "#appelPrevoir", texte: "Prévoir une absence connue d'avance (rendez-vous, voyage)." },
      { sur: "#boutonHistoriqueAppel", texte: "L'historique des absences, avec leurs motifs." },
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
/** Les commandes de l'en-tête de la fenêtre ouverte (modes, tiroir des règles).
 *  @typedef {{modes: {choisir: (id: string) => void}, tiroir: {element: HTMLElement, bouton: HTMLElement,
 *    ouvrir: () => void, fermer: () => void}}} EnTeteDesEleves */
/** Les commandes de l'en-tête de la fenêtre ouverte (modes, tiroir des règles) ; null quand elle est fermée.
 *  @type {?EnTeteDesEleves} */
let enTete = null;
/** Monte l'en-tête de la fenêtre Élèves (appelé par Tirage.ouvrir) : les modes en icônes, l'écrou des règles des groupes
 *  (visible avec les groupes seulement) et le « ? » des bulles. @param {HTMLElement} panneau la fenêtre */
function monterEnTeteEleves(panneau) {
  const modes = Panneaux.modes(panneau, MODES_EL, ongletEleves, (/** @type {string} */ id) => {
    ongletEleves = id;
    afficherOngletEleves();
  });
  const seg = /** @type {HTMLElement} */ (panneau.querySelector(".panneauModes"));
  seg.id = "ongletsDeLaClasse"; // les tutoriels et les tests le visent par ce nom
  const tiroir = Panneaux.tiroir(panneau, {
    nom: "Règles des groupes",
    construire: (/** @type {HTMLElement} */ zoneRegles) => Groupes.dessinerRegles(zoneRegles),
  });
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
        texte: "Les règles : élèves placés à la main, élèves à ne jamais mettre ensemble.",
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
  return bulles;
}
/** Dessine le contenu du mode choisi (rien si la fenêtre est fermée) et ajuste l'en-tête : mode allumé, écrou des règles. */
function afficherOngletEleves() {
  const zone = $("#elevesOngletContenu");
  if (!zone) return;
  if (!MODES_EL.some(mode => mode.id === ongletEleves)) ongletEleves = "tirage";
  enTete?.modes.choisir(ongletEleves);
  if (enTete) {
    enTete.tiroir.bouton.hidden = ongletEleves !== "groupes";
    if (ongletEleves !== "groupes") enTete.tiroir.fermer();
  }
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
/** Les groupes d'un seul niveau, faits niveau par niveau (un niveau sans élève n'a pas de groupe).
 *  @param {string[]} liste les élèves présents @param {number} taille @param {string[]} niveaux
 *  @param {function(string): string} niveauDeLEleve @returns {string[][]} */
function groupesParNiveau(liste, taille, niveaux, niveauDeLEleve) {
  const tous = [];
  for (const niveau of niveaux) {
    const elevesDuNiveau = liste.filter(eleve => niveauDeLEleve(eleve) === niveau);
    if (!elevesDuNiveau.length) continue;
    tous.push(...repartirAuHasard(elevesDuNiveau, nombreDeGroupes(elevesDuNiveau.length, taille)));
  }
  return tous;
}
/** Deux prénoms qui échangent leur place dans les groupes (modifiés en place) : `groupes` et « à placer » sont des listes,
 *  l'index -1 désigne « à placer ».
 *  @param {{groupes: string[][], aPlacer: string[]}} etat @param {{n: string, indexGroupe: number}} choisi le premier prénom
 *  @param {string} autre le second prénom @param {number} indexAutre son groupe */
function prenomsEchanges(etat, choisi, autre, indexAutre) {
  const liste = (/** @type {number} */ rang) => (rang < 0 ? etat.aPlacer : etat.groupes[rang]),
    listeChoisi = liste(choisi.indexGroupe),
    listeAutre = liste(indexAutre);
  listeChoisi[listeChoisi.indexOf(choisi.n)] = autre;
  listeAutre[listeAutre.indexOf(autre)] = choisi.n;
}
/** Un prénom déplacé dans un autre groupe (modifié en place), retiré de sa liste d'origine (l'index -1 : « à placer »).
 *  @param {{groupes: string[][], aPlacer: string[]}} etat @param {{n: string, indexGroupe: number}} choisi @param {number} indexGroupe le groupe d'arrivée */
function prenomDeplace(etat, choisi, indexGroupe) {
  const origine = choisi.indexGroupe < 0 ? etat.aPlacer : etat.groupes[choisi.indexGroupe];
  origine.splice(origine.indexOf(choisi.n), 1);
  etat.groupes[indexGroupe].push(choisi.n);
}
/* le tiroir des règles : ce que veut dire « placé à la main » */
const AIDE_PLACES_A_LA_MAIN = "Ils ne sont pas répartis au hasard : ils apparaissent dans « À placer ».";
/** Les membres de Groupes. @typedef {{eleveChoisi: ?{n: string, indexGroupe: number}, conteneur?: ?HTMLElement,
 *    prefs: () => ReglagesDesGroupes, regler: (modification: (prefs: ReglagesDesGroupes) => unknown) => void,
 *    renommerEleve: (remplacer: (liste: string[]) => string[]) => void, etat: () => ?GroupesDuJour,
 *    ecrire: (e: GroupesDuJour) => void, faire: () => void, rendre: (zone?: HTMLElement) => void,
 *    clic: (n: string, indexGroupe: number) => void, deplacer: (indexGroupe: number) => void, regles: () => void,
 *    fermerRegles: () => void, dessinerRegles: (zoneRegles: HTMLElement) => void}} MembresDesGroupes */
/** Les groupes de travail : taille, élèves exclus, élèves qui ne vont pas ensemble, groupes du jour. `Groupes.renommerEleve` suit un changement de prénom. */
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
  /** Un élève renommé (eleves/classe.js) : son nom change dans les réglages des groupes et dans les groupes du jour.
   *  @param {(l: string[]) => string[]} remplacer remplace l'ancien nom par le nouveau dans une liste */
  renommerEleve(remplacer) {
    const prefsGroupes = Prefs.lire().groupes;
    if (prefsGroupes)
      Prefs.ecrire({
        groupes: {
          ...prefsGroupes,
          exclus: remplacer(prefsGroupes.exclus),
          jamais: (prefsGroupes.jamais || []).map(remplacer),
        },
      });
    const groupesDuJour = jour().groupes;
    if (groupesDuJour)
      ecrireJour({
        groupes: {
          ...structuredClone(groupesDuJour),
          groupes: (groupesDuJour.groupes || []).map(remplacer),
          aPlacer: remplacer(groupesDuJour.aPlacer || []),
        },
      });
  },
  etat() {
    return jour().groupes || null;
  },
  ecrire(e) {
    ecrireJour({ groupes: e });
  },
  /** Fait les groupes du jour : au hasard parmi les présents, en évitant les couples à séparer (au mieux sur 400
   *  essais). */
  faire() {
    const prefsGroupes = this.prefs(),
      abs = absents();
    const liste = eleves().filter(eleve => !abs.includes(eleve) && !prefsGroupes.exclus.includes(eleve));
    const aPlacer = eleves().filter(eleve => !abs.includes(eleve) && prefsGroupes.exclus.includes(eleve));
    if (coursDouble() && prefsGroupes.parNiveau) {
      // groupes d'un seul niveau : on fait les groupes niveau par niveau
      this.ecrire({ groupes: groupesParNiveau(liste, prefsGroupes.taille, niveauxClasse(), niveauDe), aPlacer });
      return;
    }
    const { groupes, conflits } = groupesSansConflit(liste, prefsGroupes.taille, prefsGroupes.jamais);
    this.ecrire({ groupes, aPlacer });
    if (conflits > 0)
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
    const chip = (/** @type {string} */ n, /** @type {number} */ indexGroupe) =>
      html`<button class="tag${this.eleveChoisi?.n === n ? " elementChoisi" : ""}${abs.includes(n) ? " absent" : ""}" data-eleve="${n}" data-groupe="${indexGroupe}">${n}${badgeDuNiveau(n)}</button>`;
    // un cadre par groupe, puis « À placer » pour les élèves placés à la main (règles)
    const cadres = e.groupes.map(
      (groupe, i) =>
        html`<div class="groupeCadre"><button class="groupeTitre" data-groupe-tirage="${i}">Groupe ${i + 1}</button><div class="groupeEleves">${groupe.map(eleve => chip(eleve, i))}</div></div>`
    );
    const aPlacer = e.aPlacer?.length
      ? html`<div class="groupeCadre groupeAPlacer"><div class="groupeTitre">À placer</div><div class="groupeEleves">${e.aPlacer.map(eleve => chip(eleve, -1))}</div></div>`
      : "";
    resultat.innerHTML = html`${cadres}${aPlacer}`;
    resultat
      // un clic sur un prénom le choisit ou l'échange ; un clic sur le titre d'un groupe y déplace le prénom choisi
      .querySelectorAll("[data-eleve]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            this.clic(/** @type {string} */ (bouton.dataset.eleve), +(/** @type {string} */ (bouton.dataset.groupe))))
      );
    resultat
      .querySelectorAll("[data-groupe-tirage]")
      .forEach(
        bouton => (bouton.onclick = () => this.deplacer(+(/** @type {string} */ (bouton.dataset.groupeTirage))))
      );
  },
  /** Un clic sur un prénom : le choisir, puis un second clic sur un autre prénom échange leurs places. */
  clic(n, indexGroupe) {
    if (!this.eleveChoisi) {
      this.eleveChoisi = { n, indexGroupe: indexGroupe };
      return this.rendre();
    }
    if (this.eleveChoisi.n === n) {
      this.eleveChoisi = null;
      return this.rendre();
    }
    const e = structuredClone(/** @type {GroupesDuJour} */ (this.etat()));
    prenomsEchanges(e, this.eleveChoisi, n, indexGroupe);
    this.eleveChoisi = null;
    this.ecrire(e);
    this.rendre();
  },
  /** Déplace le prénom choisi dans le groupe dont on a cliqué le titre. */
  deplacer(indexGroupe) {
    if (!this.eleveChoisi) return;
    const e = structuredClone(/** @type {GroupesDuJour} */ (this.etat()));
    prenomDeplace(e, this.eleveChoisi, indexGroupe);
    this.eleveChoisi = null;
    this.ecrire(e);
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
  /** Le contenu du tiroir : élèves placés à la main, élèves à ne jamais mettre ensemble. @param {HTMLElement} zoneRegles le tiroir */
  dessinerRegles(zoneRegles) {
    const prefsGroupes = this.prefs();
    // le tiroir : un bouton par élève pour le placer à la main, les paires à ne jamais mettre ensemble, et une ligne pour en ajouter
    const regle = (/** @type {[string, string]} */ [premier, second], /** @type {number} */ i) => {
      const retirer = html`<button type="button" class="boutonPictogramme" data-rang-regle="${i}" title="Retirer cette règle" aria-label="Retirer la règle ${premier} \
        et ${second}">${svg("fermer")}</button>`;
      return html`<div class="ligne"><span>${premier} et ${second}</span>${retirer}</div>`;
    };
    zoneRegles.innerHTML = html`<div class="contenuDeReglages"><h3 class="titreDeGroupe">Élèves placés à la main</h3><p class="small" style="margin-top:0">${AIDE_PLACES_A_LA_MAIN}</p>
          <div class="tags">${eleves().map(
            eleve =>
              html`<button class="tag${prefsGroupes.exclus.includes(eleve) ? " vu" : ""}" data-eleve-exclu="${eleve}">${eleve}</button>`
          )}</div>
          <h3 class="titreDeGroupe" style="margin-top:1rem">Ne jamais mettre ensemble</h3>
          ${prefsGroupes.jamais.length ? prefsGroupes.jamais.map(regle) : html`<p class="small">Aucune règle.</p>`}
          <div class="ligne"><select id="groupesRegleElevePremier">${eleves().map(
            eleve => html`<option>${eleve}</option>`
          )}</select> et <select id="groupesRegleEleveSecond">${eleves().map(
            eleve => html`<option>${eleve}</option>`
          )}</select><button class="btn" id="groupesRegleAjouter">${svg("ajouter")}Ajouter</button></div></div>`;
    // un clic sur un prénom le met ou le retire des élèves placés à la main
    zoneRegles.querySelectorAll("[data-eleve-exclu]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(prefs => {
            const ensemble = new Set(prefs.exclus);
            ensemble.has(/** @type {string} */ (element.dataset.eleveExclu))
              ? ensemble.delete(/** @type {string} */ (element.dataset.eleveExclu))
              : ensemble.add(/** @type {string} */ (element.dataset.eleveExclu));
            prefs.exclus = [...ensemble];
          });
          this.dessinerRegles(zoneRegles);
        })
    );
    // retirer une règle « ne jamais mettre ensemble »
    zoneRegles.querySelectorAll("[data-rang-regle]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(prefs => prefs.jamais.splice(+(/** @type {string} */ (element.dataset.rangRegle)), 1));
          this.dessinerRegles(zoneRegles);
        })
    );
    // ajouter une règle ; refusée si le même prénom est choisi deux fois
    elementExige("#groupesRegleAjouter", zoneRegles).onclick = () => {
      const premier = /** @type {HTMLSelectElement} */ ($("#groupesRegleElevePremier", zoneRegles)).value,
        second = /** @type {HTMLSelectElement} */ ($("#groupesRegleEleveSecond", zoneRegles)).value;
      if (premier === second) return;
      this.regler(prefs => prefs.jamais.push([premier, second]));
      this.dessinerRegles(zoneRegles);
    };
  },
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
