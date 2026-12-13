/* Tutoriels de l'assistant, le moteur : le catalogue (TUTORIELS, rempli par les cinq modules tutoriels-*.js), ce qui
   concerne l'écran affiché (contexte, correspond, pourEcran), la liste de l'onglet « Apprendre » de l'assistant (rendre,
   avec les accès directs de la recherche commune) et le lancement d'un tutoriel (lancer : accompagnement/visites-guidees.js,
   Tour). Le moteur Tour garde la présentation commune avec la visite de découverte.
   Couche : haut (accompagnement/). Emploie recherche.js (Recherche.chercher), visites-guidees.js (Tour), demonstration.js
     (s'y inscrit), les écrans dont il lit l'état (vue, Tableau, rituels, Préparer, Applis, sites) et le socle ; l'assistant
     (accompagnement/assistant.js) s'y inscrit (declarerAssistant) ; employé par assistant.js et par les tutoriels-*.js.
   Données : aucune qui lui soit propre ; un tutoriel protégé demande le code (Code.exiger).
   Accroches : aucune (l'assistant redessine la liste : AideAssistant.rendre).
   Pourquoi ainsi : catalogue et moteur sont séparés (ensemble, une seule fonction de 3 065 lignes) ; le catalogue est
     coupé en cinq modules par domaine, chargés juste après celui-ci et dans l'ordre d'avant (l'ordre des tutoriels dans
     la liste) ; l'assistant s'inscrit au lieu d'être importé, pour que le moteur et lui ne forment pas de boucle. */

import { DEMO } from "../coeur/edition.js";
import { $, esc } from "../coeur/page.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { svg } from "../coeur/icones.js";
import { vue } from "../coeur/vues.js";
import { Sites } from "../coeur/liens-barre.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { OUTILS } from "../outils/outils.js";
import { Presentation } from "../documents/presentation.js";
import { Tableau, TYPES_TAB } from "../tableaux/tableaux.js";
import { Fluence } from "../tableaux/fluence.js";
import { ritPrefs } from "../rituels/rituels.js";
import { Preparer } from "../preparer/preparer.js";
import { Applis } from "../applis/applis.js";
import { Demonstration } from "./demonstration.js";
import { Tour } from "./visites-guidees.js";
import { Recherche } from "./recherche.js";

const CATEGORIES_TUTORIELS = {
  journee: "Accueil et journée",
  preparer: "Préparer",
  tableaux: "Tableaux",
  rituels: "Rituels",
  outils: "Outils",
  classe: "La classe",
  documents: "Documents et rappels",
  reglages: "Réglages",
  assistant: "L’assistant",
};
const TUTORIELS = [];
/* l'assistant (accompagnement/assistant.js), inscrit à son chargement (AideAssistant.declarerAssistant) : le moteur lit
   son onglet, sa recherche, son filtre et sa catégorie, et le rouvre à la fin d'un tutoriel */
let assistant = null;
/** Ajoute un tutoriel au catalogue (modules tutoriels-*.js, au chargement) : chaque ligne de `lignes` est une étape
 *  [cible, titre, texte, geste?, préparation?] ; `ouvrir` amène l'écran avant chaque étape.
 *  @param {string} id @param {string} nom @param {string} description @param {string} categorie (clé de CATEGORIES)
 *  @param {string} icone @param {string[]} contextes les écrans concernés (« journee », « tab:blanc », « classe-privee »…)
 *  @param {function(): *} ouvrir @param {Array[]} lignes @param {boolean} [protege] accès protégé par le code */
const ajouterTutoriel = (id, nom, description, categorie, icone, contextes, ouvrir, lignes, protege = false) => {
  TUTORIELS.push({
    id,
    nom,
    description,
    categorie,
    icone,
    contextes,
    protege,
    classe: contextes.includes("classe-privee"),
    etapes: lignes.map(([cible, titre, texte, geste, prep]) => ({
      avant: prep
        ? async () => {
            await ouvrir();
            await prep();
          }
        : ouvrir,
      cible,
      titre,
      texte,
      geste,
    })),
  });
};
/** Fait d'une étape déjà ajoutée un geste à essayer pour de vrai dans la classe de démonstration.
 *  @param {string} id le tutoriel @param {string} titre l'étape
 *  @param {{consigne: string, zone?: string, debut?: function(): *, fait: function(*): boolean, faire: function(): void}} e */
const essaiTutoriel = (id, titre, e) => {
  const x = TUTORIELS.find(tutoriel => tutoriel.id === id)?.etapes.find(etape => etape.titre === titre);
  if (!x) throw new Error("Essai sans étape : " + id + " · " + titre);
  x.essai = e;
};
/** Les tutoriels de l'assistant : le catalogue (guides, CATEGORIES), l'écran affiché (contexte, pourEcran), la liste de l'onglet « Apprendre » (rendre), aller à un accès direct, lancer un tutoriel. */
const AideAssistant = {
  CATEGORIES: CATEGORIES_TUTORIELS,
  guides: TUTORIELS,
  acces: [],
  /** L'assistant s'inscrit (accompagnement/assistant.js, au chargement). @param {object} assistantObjet l'objet Assistant */
  declarerAssistant(assistantObjet) {
    assistant = assistantObjet;
  },
  /* un accès direct trouvé par la recherche commune : l'assistant se range, l'écran s'ouvre */
  aller(i) {
    const acces = this.acces[i];
    if (!acces) return;
    assistant.retablir({ retour: false });
    Panneaux.fermer("assistant");
    acces.ouvrir();
  },
  disponibles() {
    return TUTORIELS.filter(tutoriel => !(assistant.restreint() && (tutoriel.classe || tutoriel.protege)));
  },
  /** L'écran affiché (outil ouvert, onglet, vue) : sert à filtrer les tutoriels « Cet écran ». */
  contexte() {
    /* le panneau Applis passe devant tout ; une appli lancée occupe la vue « appli » (application Windows) */
    if (typeof Applis !== "undefined" && Applis.ouvert) return { cle: "applis", nom: "Explorer" };
    const panneau = [...document.querySelectorAll(".panel[id]:not(.reduit)")]
      .filter(element => element.getClientRects().length)
      .sort((premier, second) => +second.style.zIndex - +premier.style.zIndex)[0];
    if (panneau) {
      const id = panneau.id.slice(2),
        outil = OUTILS.find(outil => outil.id === id);
      if (outil) return { cle: "outil:" + id, nom: outil.nom };
      const noms = {
        appel: "Appel",
        apHist: "Registre d’appel",
        cantine: "Cantine",
        tirage: "Élèves",
        documents: "Documents",
        rappels: "Rappels",
        reglages: "Réglages",
        outils: "Outils",
      };
      if (noms[id]) return { cle: id === "outils" ? "outils" : "panneau:" + id, nom: noms[id] };
    }
    if (vue === "appli")
      return { cle: "appli", nom: (typeof Applis !== "undefined" && Applis.scene?.appli.nom) || "Appli" };
    /* un site intégré, l'écran d'autonomie et les outils de Préparer autres que « Ma journée » sont des écrans à part :
         ils n'empruntent plus les tutoriels de l'Accueil ou de la journée (audit de l'assistant, 12 novembre 2026) */
    if (vue === "site") return { cle: "site", nom: Sites.courant?.nom || "Site internet" };
    if (vue === "auto") return { cle: "auto", nom: "Écran d’autonomie" };
    if (vue === "atelier") return { cle: "atelier", nom: "Atelier" };
    if (vue === "prep" && Preparer.outil !== "journee")
      return { cle: "preparer:" + Preparer.outil, nom: Preparer.OUTILS[Preparer.outil]?.nom || "Préparer" };
    if (vue === "tab")
      return { cle: "tab:" + Tableau.prefs().type, nom: TYPES_TAB[Tableau.prefs().type] || "Tableaux" };
    if (vue === "rit")
      return { cle: "rit:" + (ritPrefs().onglet === "fluence" ? "calcul" : ritPrefs().onglet), nom: "Rituels" };
    return {
      cle: { prep: "preparer", res: "res", doc: "documents", visu: "documents" }[vue] || "journee",
      nom: { prep: "Préparer", res: "Résultats", doc: "Document", visu: "Document" }[vue] || "Accueil",
    };
  },
  /* un tutoriel concerne l'écran affiché (filtre « Cet écran ») */
  correspond(tutoriel, contexte) {
    return (
      tutoriel.contextes.includes(contexte.cle) ||
      (contexte.cle.startsWith("tab:") && tutoriel.contextes.includes("tab")) ||
      (contexte.cle.startsWith("rit:") && tutoriel.contextes.includes("rit"))
    );
  },
  pourEcran() {
    const contexte = this.contexte();
    return this.disponibles().filter(tutoriel => this.correspond(tutoriel, contexte));
  },
  /** Dessine la liste des tutoriels et des accès directs, selon l'écran, la recherche et la catégorie. */
  rendre() {
    const zone = $("#asGuides");
    if (!zone || assistant.onglet !== "apprendre") return;
    const contexte = this.contexte(),
      recherche = texteDeRecherche(assistant.recherche),
      tout = assistant.filtre === "tout" || !!recherche;
    $("#asSituation").textContent = "Vous êtes dans « " + contexte.nom + " ».";
    document.querySelectorAll("[data-as-filtre]").forEach(bouton => {
      const actif = bouton.dataset.asFiltre === (tout ? "tout" : "contexte");
      bouton.classList.toggle("on", actif);
      bouton.setAttribute("aria-pressed", String(actif));
    });
    $("#asCategorieLabel").hidden = !tout;
    const liste = this.disponibles().filter(
      tutoriel =>
        (!recherche ||
          recherche
            .split(" ")
            .every(mot =>
              texteDeRecherche(
                tutoriel.nom +
                  " " +
                  tutoriel.description +
                  " " +
                  tutoriel.contextes.join(" ") +
                  " " +
                  CATEGORIES_TUTORIELS[tutoriel.categorie] +
                  " " +
                  tutoriel.etapes.map(etape => etape.texte).join(" ")
              ).includes(mot)
            )) &&
        (tout
          ? !assistant.categorie || tutoriel.categorie === assistant.categorie
          : this.correspond(tutoriel, contexte))
    );
    /* recherche commune (accompagnement/recherche.js) : écrans, outils, sites, réglages et actions s'ouvrent directement */
    const acces = (this.acces = recherche ? Recherche.chercher(assistant.recherche, { max: 6 }) : []);
    $("#asNombre").textContent =
      `${acces.length ? `${acces.length} accès direct${acces.length > 1 ? "s" : ""} · ` : ""}${liste.length} tutoriel${liste.length > 1 ? "s" : ""}${recherche ? " trouvé" + (liste.length > 1 ? "s" : "") : tout ? " à explorer" : " pour cet écran"}`;
    const signature = JSON.stringify([
      contexte.cle,
      recherche,
      tout,
      assistant.categorie,
      liste.map(tutoriel => tutoriel.id),
      acces.map(acces => acces.cle),
    ]);
    if (zone.dataset.signature === signature) return;
    zone.dataset.signature = signature;
    const court = texte => (texte.length > 70 ? texte.slice(0, 68).trimEnd() + "…" : texte);
    /* la prise en main (accompagnement/prise-en-main.js, inscrite par declarerPriseEnMain), en tête de la liste sans recherche */
    const pem =
      !recherche && this.priseEnMain
        ? `<button class="asGuide asPem" data-as-pem>${svg("ampoule")}<span><strong>Prise en main</strong><small>Les premières étapes : dossier, élèves, emploi du temps, apparence, mode TBI, code.</small><em>${this.priseEnMain.reste()} à faire</em></span></button>`
        : "";
    zone.innerHTML =
      pem +
      (acces.length
        ? `<div class="asAcces" role="group" aria-label="Aller à"><h3>Aller à</h3>${acces.map((acces, i) => `<button class="asAller" data-as-acces="${i}">${svg(acces.icone || "loupe")}<span><strong>${esc(acces.nom)}</strong><small>${esc(acces.source)}${acces.desc ? " · " + esc(court(acces.desc)) : ""}</small></span></button>`).join("")}</div>${liste.length ? `<h3 class="asTitreListe">Tutoriels</h3>` : ""}`
        : "") +
      (acces.length && !liste.length
        ? ""
        : liste
            .map(
              tutoriel =>
                `<button class="asGuide" data-as-guide="${tutoriel.id}">${svg(tutoriel.icone)}<span><strong>${esc(tutoriel.nom)}</strong><small>${esc(tutoriel.description)}</small><em>${tutoriel.etapes.length} étapes${tutoriel.protege ? " · accès protégé" : ""}${tutoriel.etapes.some(etape => etape.essai) ? (DEMO ? " · à essayer ici" : " · à essayer en démonstration") : ""}</em></span></button>`
            )
            .join("") ||
          (recherche || tout
            ? `<p>Rien ne correspond. Essayez un autre mot ou « Tout explorer ».</p>`
            : `<p>Pas encore de tutoriel pour cet écran. « Tout explorer » montre tous les autres.</p>`));
    zone
      .querySelectorAll("[data-as-acces]")
      .forEach(bouton => (bouton.onclick = () => this.aller(+bouton.dataset.asAcces)));
    zone
      .querySelectorAll("[data-as-guide]")
      .forEach(bouton => (bouton.onclick = () => this.lancer(bouton.dataset.asGuide)));
    const boutonPriseEnMain = zone.querySelector("[data-as-pem]");
    if (boutonPriseEnMain) boutonPriseEnMain.onclick = () => this.priseEnMain.ouvrir();
  },
  /** La prise en main s'inscrit (accompagnement/prise-en-main.js) : ouvrir(), reste(). @param {object} priseEnMain */
  declarerPriseEnMain(priseEnMain) {
    this.priseEnMain = priseEnMain;
  },
  /** Lance le tutoriel choisi (refusé tant qu'une boîte de dialogue ou une présentation est ouverte). */
  async lancer(id) {
    const tutoriel = this.disponibles().find(disponible => disponible.id === id);
    if (!tutoriel) return;
    if (document.querySelector(".dlgFond") || Presentation.actif) {
      if ($("#asMessage"))
        $("#asMessage").textContent = "Fermez la boîte de dialogue ou la présentation avant de lancer le tutoriel.";
      return;
    }
    if (Fluence.actif && Fluence.etat === "run") {
      if ($("#asMessage")) $("#asMessage").textContent = "Terminez la mesure de fluence avant de lancer un tutoriel.";
      return;
    }
    if (tutoriel.protege && !(await Code.exiger("Tutoriel : " + tutoriel.nom))) return;
    assistant.retablir({ retour: false });
    Panneaux.fermer("assistant");
    Tour.lancer({ titre: tutoriel.nom, etapes: tutoriel.etapes, id: tutoriel.id }, () => {
      if ($("#p-assistant")) Panneaux.fermer("assistant"); // ouvert par le tutoriel de l'assistant
      assistant.retablir({ onglet: "apprendre" });
      assistant.ouvrir();
      document.querySelector(`[data-as-guide="${tutoriel.id}"]`)?.focus({ preventScroll: true });
    });
  },
};

/* la classe de démonstration lance le tutoriel demandé dans son adresse (« ?tuto= ») : inscription */
Demonstration.declarerTutoriels(AideAssistant);

export { ajouterTutoriel, essaiTutoriel, AideAssistant };
