/* L'ONGLET RITUELS : la barre des onglets (un par rituel), le niveau ou les profils du cours double, les paliers de
   différenciation, la roue qui choisit les rituels affichés, puis le rituel choisi, qui dessine sa propre zone.
   Couche : fonctions (rituels/).
   Données : lit et écrit les réglages des rituels (onglet, niveau, palier, rituels masqués : par ritPrefs, ritRegler et
     ritMasquer) ; rien d'autre.
   Accroches : écoute « appel:ecrit » et « profils:change » (redessine l'onglet) ; émet « rituels:rendu » après chaque
     rendu ; s'inscrit comme vue « rit ».
   Pourquoi ainsi : tous les rituels appellent Rituels.rendre pour redessiner l'onglet ; s'il les importait aussi, ils
     formeraient une boucle (15 modules jusqu'en décembre 2026). L'onglet n'importe donc aucun rituel : ce qu'il appelle
     lui est inscrit au chargement, comme un écran auprès du socle, en un seul endroit : la fin de rituels-registre.js
     (les onglets, l'organisation et la progression appelées à chaque rendu, les minuteurs des cartes et de la lecture à
     couper avant de redessiner, les tirages du nombre et du problème à oublier quand la période change). Les rituels
     Flash Maths, Les présents et Mot et phrase du jour ajoutent leurs membres à Rituels (rituel-flash.js,
     rituel-presents.js, rituel-mot.js, par declarerPartie). */

import { Crochets } from "../coeur/crochets.js";
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { coursDouble, NIVEAUX } from "../eleves/eleves-et-appel.js";
import { ritMasquer, ritPrefs, ritRegler } from "./rituels.js";
import { Profils } from "./profils-niveaux.js";
import { bullesRituel } from "./aide.js";
import { PALIERS, ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";

/** L'onglet Rituels : choix et rendu du rituel affiché ; les rituels s'y inscrivent (voir l'en-tête). */
const Rituels = {
  /** Un rituel écrit dans un autre fichier (Flash Maths, présents, mot du jour) ajoute ses membres ici, sans en
   *  remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Rituels.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  /** Ce que l'onglet appelle sans l'importer, inscrit au chargement par ceux qui l'importent (voir l'en-tête) :
   *  onglets (la liste des rituels, dans l'ordre de la barre), organisation (migrer, flashVisible, vueNombre),
   *  progression (appliquer, controles, sauvegarder, retablir), arrets (minuteurs à couper avant de redessiner), oublis
   *  (tirages en cours que la progression fait oublier quand ses réglages changent : nombre, probleme, phaseDuProbleme). */
  inscrits: { onglets: [], organisation: null, progression: null, arrets: [], oublis: {} },
  /** Inscrit ce que l'onglet appelle. @param {"onglets"|"organisation"|"progression"} nom @param {*} valeur */
  inscrire(nom, valeur) {
    this.inscrits[nom] = valeur;
  },
  /** Inscrit un minuteur à couper avant chaque dessin de l'onglet. @param {Function} arreter */
  inscrireArret(arreter) {
    this.inscrits.arrets.push(arreter);
  },
  /** Inscrit un tirage en cours à oublier (voir « inscrits »). @param {string} nom @param {Function} oublier */
  inscrireOubli(nom, oublier) {
    this.inscrits.oublis[nom] = oublier;
  },
  /** Oublie un tirage en cours : il sera refait au prochain rendu. @param {"nombre"|"probleme"|"phaseDuProbleme"} nom */
  oublierTirage(nom) {
    this.inscrits.oublis[nom]();
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  ouvrir(onglet) {
    if (onglet) ritRegler(prefs => (prefs.onglet = onglet));
    afficherVue("rit");
  },
  /* L'onglet Rituels : registre (organisation), période et objectifs du niveau (progression), puis le dessin ;
     ensuite les contrôles de progression et l'accroche « rituels:rendu » (onglets, séances, commandes). */
  rendre(...suite) {
    const { organisation, progression } = this.inscrits;
    organisation.migrer();
    progression.appliquer();
    const resultat = this.dessiner(...suite);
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
      definition = this.def(),
      niveau = ritNiveau();
    // la barre : onglets, roue des rituels, niveau (ou profils en cours double), paliers de différenciation si le rituel en a
    conteneur.innerHTML = `<div class="tbBar"><div class="tbTabs">${liste.map(rituel => `<button class="btn${rituel.id === prefs.onglet ? " on" : ""}" data-o="${rituel.id}" title="${esc(rituel.desc)}">${esc(rituel.nom)}</button>`).join("")}
        <button class="btn tbGear" id="ritGear" title="Choisir les rituels affichés">${svg("rouage")}</button>
        <span class="ritNiv">${coursDouble() ? Profils.html() : `<label title="Niveau des élèves : les contenus des rituels s'adaptent">Niveau <select id="ritNivS">${NIVEAUX.map(niveauPropose => `<option${niveauPropose === niveau ? " selected" : ""}>${niveauPropose}</option>`).join("")}</select></label>`}
        ${definition?.paliers ? `<span class="boutonsSegmentes ritPal" title="Différenciation">${PALIERS.map(([cle, numero, libelle]) => `<button class="btn${ritPalier() === cle ? " on" : ""}" data-pal="${cle}" title="${esc(libelle)}">${numero}</button>`).join("")}</span>` : ""}</span></div>
        <button type="button" class="btnIc ritAide" id="ritAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>
        <div class="tbOpts" id="ritOpts"></div></div><div class="ritZone" id="ritZone"></div>`;
    // le bouton d'aide affiche une bulle par commande
    const aide = $("#ritAide", conteneur);
    aide.onclick = () =>
      aide.setAttribute(
        "aria-pressed",
        String(AideBulles.basculer(conteneur, bullesRituel(ritPrefs().onglet, this.inscrits.organisation.vueNombre())))
      );
    if (!conteneur.dataset.aide) {
      conteneur.dataset.aide = "1";
      conteneur.addEventListener("aide:retiree", () => $("#ritAide")?.setAttribute("aria-pressed", "false"));
    }
    // les clics : onglet, palier, roue, niveau
    conteneur.querySelectorAll("[data-o]").forEach(
      bouton =>
        (bouton.onclick = () => {
          ritRegler(x => (x.onglet = bouton.dataset.o));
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
    $("#ritGear", conteneur).onclick = () => this.choisir();
    $("#ritNivS", conteneur)?.addEventListener("change", evenement => this.changerNiveau(evenement.target.value));
    Profils.brancher(conteneur.querySelector(".ritNiv"));
    // enfin le rituel choisi dessine sa propre zone
    definition?.rendre();
  },
  def() {
    return this.inscrits.onglets.find(rituel => rituel.id === ritPrefs().onglet);
  },
  /** Transmet une touche du clavier (suivant ou précédent) au rituel affiché ; dit s'il l'a prise. */
  toucheOnglet(avancer) {
    const definition = this.def();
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
    const choix = await Dialogue.ouvrir(
      `<h3>Rituels affichés</h3><p class="small">Calcul et fluence sont réunis. Explorer un nombre propose les cartes et la fleur. Les activités de date s'ouvrent depuis la date, en haut de l'écran.</p>
      <div class="outRL">${this.inscrits.onglets
        .filter(rituel => !rituel.disponible || rituel.disponible())
        .map(
          rituel =>
            `<label class="ligneOutil"><input type="checkbox" data-rituel-visible="${rituel.id}"${visibles.includes(rituel.id) ? " checked" : ""}><span class="outRT"><b>${esc(rituel.nom)}</b><span class="small">${esc(rituel.id === "flash" ? `Visible pour le ${niveau} : surtout utile en GS/CP, à activer ailleurs pour un objectif précis.` : rituel.desc)}</span></span></label>`
        )
        .join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
      (boite, fermer) => {
        $("[data-annuler]", boite).onclick = () => fermer(null);
        $("[data-ok]", boite).onclick = () => {
          const ids = [...boite.querySelectorAll("[data-rituel-visible]:checked")].map(
            caseCochee => caseCochee.dataset.rituelVisible
          );
          if (!ids.length) {
            toast("Gardez au moins un rituel affiché.", "warn");
            return;
          }
          fermer(ids);
        };
      }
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
  changerNiveau(n) {
    if (!NIVEAUX.includes(n) || n === ritNiveau()) return;
    const { progression } = this.inscrits;
    progression.sauvegarder();
    progression.retablir({ actif: null });
    ritRegler(prefs => (prefs.niveau = n));
    progression.appliquer();
    this.rendre();
  },
};

/* l'appel du jour change (eleves/appel.js) : l'onglet « présents » se redessine s'il est ouvert */
Crochets.sur("appel:ecrit", () => {
  if (vue === "rit" && ritPrefs().onglet === "presents") Rituels.rendre();
});
/* le cours double change de niveau (journee/cours-double.js) : les rituels se redessinent s'ils sont ouverts */
Crochets.sur("profils:change", () => {
  if (vue === "rit") Rituels.rendre();
});

declarerVue("rit", {
  rendre: () => Rituels.rendre(),
  quitter: () => clearTimeout(Rituels.flash.minut),
  encre: () => "rit|" + (ritPrefs().onglet || ""), // chaque rituel a son encre (tableaux/surcouche.js)
  /* la ligne des réglages, repliable (coeur/onglets.js) */
  reglages: {
    replies: () => !!ritPrefs().optionsRepliees,
    basculer: () => ritRegler(prefs => (prefs.optionsRepliees = !prefs.optionsRepliees)),
    niveau: () => ritNiveau(),
  },
});

export { Rituels };
