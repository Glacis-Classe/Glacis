/* L'ONGLET RITUELS : la barre des onglets (un par rituel), le niveau ou les profils du cours double, les paliers de
   différenciation, la roue qui choisit les rituels affichés, puis le rituel choisi, qui dessine sa propre zone.
   Couche : fonctions (rituels/).
   Données : lit et écrit les réglages des rituels (onglet, niveau, palier, rituels masqués : par ritPrefs, ritRegler et
     ritMasquer) ; rien d'autre.
   Accroches : écoute « profils:change » (redessine l'onglet), « volet:ouvert » (replie les réglages) et « resize » de la
     fenêtre ; émet « rituels:rendu » après chaque rendu ; s'inscrit comme vue « rit ».
   Pourquoi ainsi : tous les rituels appellent Rituels.rendre pour redessiner l'onglet ; s'il les importait aussi, ils
     formeraient une boucle (15 modules jusqu'en décembre 2026). L'onglet n'importe donc aucun rituel : ce qu'il appelle
     lui est inscrit au chargement, comme un écran auprès du socle, en un seul endroit : la fin de rituels-registre.js
     (les onglets, l'organisation et la progression appelées à chaque rendu, les minuteurs des cartes et de la lecture à
     couper avant de redessiner, les tirages du nombre et du problème à oublier quand la période change). Les rituels
     Flash Maths et Mot et phrase du jour ajoutent leurs membres à Rituels (rituel-flash.js, rituel-mot.js, par
     declarerPartie). */

import { AideBulles } from "../coeur/aide-bulles.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Volet } from "../coeur/volet.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { coursDouble, NIVEAUX } from "../eleves/eleves-et-appel.js";
import { bullesRituel } from "./aide.js";
import { Profils } from "./profils-niveaux.js";
import { PALIERS, ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { ritMasquer, ritPrefs, ritRegler } from "./rituels.js";

/** Un rituel de la barre des onglets : son identifiant, son nom, sa description, son rendu et, selon lui, sa touche
 *  du clavier, ses paliers de différenciation et son test de disponibilité.
 *  @typedef {{id: string, nom: string, desc: string, rendre: () => unknown, touche?: (avant: boolean) => unknown,
 *    ajuster?: () => unknown, paliers?: boolean, disponible?: () => boolean}} DefinitionDeRituel */
/** Ce que l'onglet emploie de l'organisation des rituels (organisation.js, qui l'importe : l'onglet ne l'importe pas).
 *  @typedef {{migrer: () => void, flashVisible: () => boolean, vueNombre: () => string}} OrganisationInscrite */
/** Ce que l'onglet emploie de la progression des rituels (progression.js, qui l'importe : l'onglet ne l'importe pas).
 *  @typedef {{appliquer: () => void, controles: () => void, sauvegarder: () => void,
 *    retablir: (etat: {actif?: ?string}) => void, enseignements: (domaine: string) => string[], scope: (id: string) => string}} ProgressionInscrite */
/** Ce que les modules des rituels inscrivent auprès de l'onglet (voir « inscrits »).
 *  @typedef {{onglets: DefinitionDeRituel[], organisation: OrganisationInscrite, progression: ProgressionInscrite,
 *    arrets: Array<() => void>, oublis: Record<string, () => void>}} Inscrits */
/** Les membres de l'onglet Rituels ; ceux que les rituels Flash Maths et Mot et phrase du jour ajoutent par
 *  declarerPartie y sont déclarés aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, inscrits: Inscrits,
 *    inscrire: <N extends "onglets"|"organisation"|"progression">(nom: N, valeur: Inscrits[N]) => void,
 *    inscrireArret: (arreter: () => void) => void, inscrireOubli: (nom: string, oublier: () => void) => void,
 *    oublierTirage: (nom: "nombre"|"probleme"|"phaseDuProbleme") => void, retablir: (etat: EtatDe<MembresDeRituels>) => void,
 *    ouvrir: (onglet?: string) => void, rendre: () => unknown, dessiner: () => void,
 *    definition: () => DefinitionDeRituel|undefined, toucheOnglet: (avancer: boolean) => boolean,
 *    liste: () => DefinitionDeRituel[], choisir: () => Promise<void>, changerNiveau: (niveau: string) => void} & import("./rituel-flash.js").MembresDuFlash
 *    & import("./rituel-mot.js").MembresDuMot} MembresDeRituels */

/** L'onglet Rituels : choix et rendu du rituel affiché ; les rituels s'y inscrivent (voir l'en-tête). */
const Rituels = /** @type {MembresDeRituels & ThisType<MembresDeRituels>} */ ({
  /** Un rituel écrit dans un autre fichier (Flash Maths, présents, mot du jour) ajoute ses membres ici, sans en
   *  remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Rituels.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Ce que l'onglet appelle sans l'importer, inscrit au chargement par ceux qui l'importent (voir l'en-tête) :
   *  onglets (la liste des rituels, dans l'ordre de la barre), organisation (migrer, flashVisible, vueNombre),
   *  progression (appliquer, controles, sauvegarder, retablir), arrets (minuteurs à couper avant de redessiner), oublis
   *  (tirages en cours que la progression fait oublier quand ses réglages changent : nombre, probleme, phaseDuProbleme). */
  inscrits: /** @type {Inscrits} */ (
    /** @type {unknown} */ ({ onglets: [], organisation: null, progression: null, arrets: [], oublis: {} })
  ),
  /** Inscrit ce que l'onglet appelle.
   *  @template {"onglets"|"organisation"|"progression"} N @param {N} nom @param {Inscrits[N]} valeur */
  inscrire(nom, valeur) {
    this.inscrits[nom] = valeur;
  },
  /** Inscrit un minuteur à couper avant chaque dessin de l'onglet. @param {() => void} arreter */
  inscrireArret(arreter) {
    this.inscrits.arrets.push(arreter);
  },
  /** Inscrit un tirage en cours à oublier (voir « inscrits »). @param {string} nom @param {() => void} oublier */
  inscrireOubli(nom, oublier) {
    this.inscrits.oublis[nom] = oublier;
  },
  /** Oublie un tirage en cours : il sera refait au prochain rendu. @param {"nombre"|"probleme"|"phaseDuProbleme"} nom */
  oublierTirage(nom) {
    this.inscrits.oublis[nom]();
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDeRituels>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Ouvre l'onglet Rituels, sur un rituel si on en donne un. @param {string} [onglet] */
  ouvrir(onglet) {
    if (onglet) ritRegler(prefs => (prefs.onglet = onglet));
    afficherVue("rit");
  },
  /* L'onglet Rituels : registre (organisation), période et objectifs du niveau (progression), puis le dessin ;
     ensuite les contrôles de progression et l'accroche « rituels:rendu » (onglets, séances, commandes). */
  rendre() {
    const { organisation, progression } = this.inscrits;
    organisation.migrer();
    progression.appliquer();
    const resultat = this.dessiner();
    progression.controles();
    Crochets.annoncer("rituels:rendu");
    return resultat;
  },
  /** Dessine l'onglet Rituels : barre d'onglets, niveau, puis le rituel choisi. */
  dessiner() {
    const conteneur = $("#vueRituels");
    if (!conteneur || conteneur.classList.contains("hidden")) return;
    // couper les minuteurs de cartes et de lecture avant de redessiner l'onglet
    for (const arreter of this.inscrits.arrets) arreter();
    // si l'onglet mémorisé n'est plus affiché (masqué par l'enseignant), on prend le premier
    const liste = this.liste();
    if (!liste.some(rituel => rituel.id === ritPrefs().onglet)) ritRegler(x => (x.onglet = liste[0].id));
    const prefs = ritPrefs(),
      definition = this.definition(),
      niveau = ritNiveau();
    // la barre : onglets, roue des rituels, niveau (ou profils en cours double), paliers de différenciation si le rituel en a
    conteneur.innerHTML = html`<div class="barreDesTableaux"><div class="ongletsDeLaBarre">${liste.map(rituel => html`<button class="btn${rituel.id === prefs.onglet ? " on" : ""}" data-onglet-rituel="${rituel.id}" title="${rituel.desc}">${rituel.nom}</button>`)}
        <button class="btn rouageDesTableaux" id="engrenageRituels" title="Choisir les rituels affichés">${svg("rouage")}</button>
        <span class="rituelNiveau">${coursDouble() ? Profils.html() : html`<label title="Niveau des élèves : les contenus des rituels s'adaptent">Niveau <select id="niveauDesRituels">${NIVEAUX.map(niveauPropose => html`<option${niveauPropose === niveau ? html` selected` : ""}>${niveauPropose}</option>`)}</select></label>`}
        ${definition?.paliers ? html`<span class="boutonsSegmentes rituelPalier" title="Différenciation">${PALIERS.map(([cle, numero, libelle]) => html`<button class="btn${ritPalier() === cle ? " on" : ""}" data-pal="${cle}" title="${libelle}">${numero}</button>`)}</span>` : ""}</span></div>
        <button type="button" class="boutonPictogramme rituelAide" id="aideDuRituel" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>
        <div class="optionsDuTableau" id="optionsDuRituel"></div></div><div class="rituelZone" id="zoneDuRituel"></div>`;
    // le bouton d'aide affiche une bulle par commande
    const aide = /** @type {HTMLElement} */ ($("#aideDuRituel", conteneur));
    aide.onclick = () =>
      aide.setAttribute(
        "aria-pressed",
        String(AideBulles.basculer(conteneur, bullesRituel(ritPrefs().onglet, this.inscrits.organisation.vueNombre())))
      );
    if (!conteneur.dataset.aide) {
      conteneur.dataset.aide = "1";
      conteneur.addEventListener("aide:retiree", () => $("#aideDuRituel")?.setAttribute("aria-pressed", "false"));
    }
    // les clics : onglet, palier, roue, niveau
    conteneur.querySelectorAll("[data-onglet-rituel]").forEach(
      bouton =>
        (bouton.onclick = () => {
          ritRegler(x => (x.onglet = /** @type {string} */ (bouton.dataset.ongletRituel)));
          this.rendre();
        })
    );
    conteneur.querySelectorAll("[data-pal]").forEach(
      bouton =>
        (bouton.onclick = () => {
          ritRegler(x => (x.palier = bouton.dataset.pal));
          this.rendre();
        })
    );
    elementExige("#engrenageRituels", conteneur).onclick = () => this.choisir();
    $("#niveauDesRituels", conteneur)?.addEventListener("change", evenement =>
      this.changerNiveau(/** @type {HTMLSelectElement} */ (evenement.target).value)
    );
    Profils.brancher(conteneur.querySelector(".rituelNiveau"));
    // enfin le rituel choisi dessine sa propre zone
    definition?.rendre();
  },
  /** La définition du rituel affiché, ou rien s'il n'y en a pas. */
  definition() {
    return this.inscrits.onglets.find(rituel => rituel.id === ritPrefs().onglet);
  },
  /** Transmet une touche du clavier (suivant ou précédent) au rituel affiché ; dit s'il l'a prise. @param {boolean} avancer */
  toucheOnglet(avancer) {
    const definition = this.definition();
    if (!definition?.touche) return false;
    definition.touche(avancer);
    return true;
  },
  /** Les rituels visibles : tous sauf ceux que l'enseignant a masqués (au moins « problèmes »). */
  liste() {
    const masques = Prefs.lire().rituelsMasques || [];
    const liste = this.inscrits.onglets.filter(
      rituel =>
        (!rituel.disponible || rituel.disponible()) &&
        (rituel.id === "flash" ? this.inscrits.organisation.flashVisible() : !masques.includes(rituel.id))
    );
    return liste.length ? liste : this.inscrits.onglets.filter(rituel => rituel.id === "pb");
  },
  /** Ouvre la fenêtre où l'enseignant choisit les rituels affichés. */
  async choisir() {
    const visibles = this.liste().map(rituel => rituel.id),
      niveau = ritNiveau();
    // la fenêtre : une case par rituel disponible, cochée s'il est affiché ; au moins un doit rester coché
    const choix = /** @type {?string[]} */ (
      await Dialogue.ouvrir(
        html`<h3>Rituels affichés</h3><p class="small">Calcul et fluence sont réunis. Explorer un nombre propose les cartes et la fleur. Les activités de date s'ouvrent depuis la date, en haut de l'écran.</p>
      <div class="listeReglagesOutils">${this.inscrits.onglets
        .filter(rituel => !rituel.disponible || rituel.disponible())
        .map(
          rituel =>
            html`<label class="ligneOutil"><input type="checkbox" data-rituel-visible="${rituel.id}"${visibles.includes(rituel.id) ? html` checked` : ""}><span class="texteReglageOutil"><b>${rituel.nom}</b><span class="small">${rituel.id === "flash" ? `Visible pour le ${niveau} : surtout utile en GS/CP, à activer ailleurs pour un objectif précis.` : rituel.desc}</span></span></label>`
        )}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
        (/** @type {HTMLElement} */ boite, /** @type {(reponse: ?string[]) => void} */ fermer) => {
          elementExige("[data-annuler]", boite).onclick = () => fermer(null);
          elementExige("[data-ok]", boite).onclick = () => {
            const ids = [...boite.querySelectorAll("[data-rituel-visible]:checked")].map(
              caseCochee => /** @type {string} */ (/** @type {HTMLElement} */ (caseCochee).dataset.rituelVisible)
            );
            if (!ids.length) {
              toast("Gardez au moins un rituel affiché.", "warn");
              return;
            }
            fermer(ids);
          };
        }
      )
    );
    if (!choix) return;
    // les rituels décochés sont masqués ; Flash Maths est réglé à part, pour le niveau affiché
    ritMasquer(
      this.inscrits.onglets
        .filter(
          rituel =>
            rituel.id !== "flash" &&
            (rituel.disponible && !rituel.disponible()
              ? (Prefs.lire().rituelsMasques || []).includes(rituel.id)
              : !choix.includes(rituel.id))
        )
        .map(rituel => rituel.id)
    );
    ritRegler(prefs => (prefs.flashNiveaux = { ...(prefs.flashNiveaux || {}), [niveau]: choix.includes("flash") }));
    this.rendre();
  },
  /* les réglages et les séries suivent le niveau, même en cours double ou triple */
  /** Change le niveau des rituels et redessine l'onglet. @param {string} niveauChoisi */
  changerNiveau(niveauChoisi) {
    if (!NIVEAUX.includes(niveauChoisi) || niveauChoisi === ritNiveau()) return;
    const { progression } = this.inscrits;
    progression.sauvegarder();
    progression.retablir({ actif: null });
    ritRegler(prefs => (prefs.niveau = niveauChoisi));
    progression.appliquer();
    this.rendre();
  },
});

/* le cours double change de niveau (journee/cours-double.js) : les rituels se redessinent s'ils sont ouverts */
Crochets.sur("profils:change", () => {
  if (vue === "rit") Rituels.rendre();
});

/** La minuterie qui attend la fin d'un changement de largeur. @type {number} */
let minuterieDeLargeur = 0;
/* fenêtre redimensionnée, volet ouvert ou fermé à côté : un rituel qui dessine à la mesure de l'écran refait son dessin */
addEventListener("resize", () => {
  clearTimeout(minuterieDeLargeur);
  minuterieDeLargeur = setTimeout(() => {
    if (vue === "rit") Rituels.definition()?.ajuster?.();
  }, 60);
});

/** Le volet ouvert à côté, la ligne des réglages se replie d'office : le rituel garde sa hauteur sur deux tiers de page. On
 *  peut la déplier ; le choix fait en pleine page, gardé dans les réglages, ne change pas. */
let repliesPresDuVolet = true;
Crochets.sur("volet:ouvert", () => {
  repliesPresDuVolet = true;
});

declarerVue("rit", {
  rendre: () => Rituels.rendre(),
  quitter: () => clearTimeout(Rituels.flash.minut),
  accueilleLeVolet: 2,
  encre: () => "rit|" + (ritPrefs().onglet || ""), // chaque rituel a son encre (tableaux/surcouche.js)
  /* la ligne des réglages, repliable (coeur/onglets.js) */
  reglages: {
    replies: () => (Volet.montree === "ouvert" ? repliesPresDuVolet : !!ritPrefs().optionsRepliees),
    basculer: () => {
      if (Volet.montree === "ouvert") repliesPresDuVolet = !repliesPresDuVolet;
      else ritRegler(prefs => (prefs.optionsRepliees = !prefs.optionsRepliees));
    },
    niveau: () => ritNiveau(),
  },
});

export { Rituels };
