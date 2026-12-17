/* Tutoriels de l'assistant, le moteur : le catalogue (TUTORIELS, rempli par les six modules tutoriels-*.js), ce qui
   concerne l'écran affiché (contexte, correspond, pourEcran), la liste de l'onglet « Apprendre » de l'assistant (rendre,
   avec les accès directs de la recherche commune) et le lancement d'un tutoriel (lancer : accompagnement/visites-guidees.js,
   Tour). Le moteur Tour garde la présentation commune avec la visite de découverte.
   Couche : haut (accompagnement/). Emploie recherche.js (Recherche.chercher), visites-guidees.js (Tour), demonstration.js
     (s'y inscrit), les écrans dont il lit l'état (vue, Tableau, rituels, Préparer, Applis, sites) et le socle ; l'assistant
     (accompagnement/assistant.js) s'y inscrit (declarerAssistant) ; employé par assistant.js et par les tutoriels-*.js.
   Données : aucune qui lui soit propre ; un tutoriel protégé demande le code (Code.exiger).
   Accroches : aucune (l'assistant redessine la liste : AideAssistant.rendre).
   Pourquoi ainsi : catalogue et moteur sont séparés (ensemble, une seule fonction de 3 065 lignes) ; le catalogue est
     coupé en six modules par domaine (« parties »), dont la place dans la liste est fixée ici (PARTIES_DU_CATALOGUE) :
     elle ne dépend pas de l'ordre où les modules se chargent ; l'assistant s'inscrit au lieu d'être importé, pour que le
     moteur et lui ne forment pas de boucle. */

import { Demonstration } from "./demonstration.js";
import { Recherche } from "./recherche.js";
import { Tour } from "./visites-guidees.js";
import { Applis } from "../applis/applis.js";
import { Code } from "../coeur/code-protection.js";
import { DEMO } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { Sites } from "../coeur/liens-barre.js";
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { Presentation } from "../documents/presentation.js";
import { OUTILS } from "../outils/outils.js";
import { Preparer } from "../preparer/preparer.js";
import { ritPrefs } from "../rituels/rituels.js";
import { Fluence } from "../tableaux/fluence.js";
import { Tableau, TYPES_TAB } from "../tableaux/tableaux.js";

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
/* les six parties du catalogue (un module tutoriels-*.js chacune), dans l'ordre de la liste « Apprendre » */
const PARTIES_DU_CATALOGUE = ["accueil", "tableaux", "atelier", "rituelsOutils", "classe", "reglages"];
/** @type {Array<{rang: number, id: string, etapes: Array<{titre: string, essai?: object}>} & Object<string, *>>} */
const TUTORIELS = [];
/* l'assistant (accompagnement/assistant.js), inscrit à son chargement (AideAssistant.declarerAssistant) : le moteur lit
   son onglet, sa recherche, son filtre et sa catégorie, et le rouvre à la fin d'un tutoriel */
let assistant = null;
/** Ajoute un tutoriel au catalogue, à la place de sa partie (après les tutoriels déjà ajoutés de la même partie) : chaque
 *  ligne de `lignes` est une étape [cible, titre, texte, geste?, préparation?] ; `ouvrir` amène l'écran avant chaque étape.
 *  @param {number} rang la place de la partie (PARTIES_DU_CATALOGUE)
 *  @param {string} id @param {string} nom @param {string} description @param {string} categorie (clé de CATEGORIES)
 *  @param {string} icone @param {string[]} contextes les écrans concernés (« journee », « tab:blanc », « classe-privee »…)
 *  @param {function(): *} ouvrir @param {Array[]} lignes @param {boolean} [protege] accès protégé par le code */
const ajouterAuCatalogue = (
  rang,
  id,
  nom,
  description,
  categorie,
  icone,
  contextes,
  ouvrir,
  lignes,
  protege = false
) => {
  const place = TUTORIELS.findLastIndex(tutoriel => tutoriel.rang <= rang) + 1;
  const tutoriel = {
    rang,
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
  };
  TUTORIELS.splice(place, 0, tutoriel);
  poserLesEssaisDe(tutoriel);
};
/** La façon d'ajouter un tutoriel dans une partie du catalogue : il se range à la place de la partie.
 *  @param {string} partie une partie de PARTIES_DU_CATALOGUE
 *  @returns {function(string, string, string, string, string, string[], function(): *, Array[], boolean=): void} */
const partieDuCatalogue = partie => {
  const rang = PARTIES_DU_CATALOGUE.indexOf(partie);
  if (rang < 0) throw new Error("Partie du catalogue inconnue : " + partie);
  return (id, nom, description, categorie, icone, contextes, ouvrir, lignes, protege = false) =>
    ajouterAuCatalogue(rang, id, nom, description, categorie, icone, contextes, ouvrir, lignes, protege);
};
/** Ajouter un tutoriel au catalogue (au chargement des modules tutoriels-*.js), une fonction par partie :
 *  `AjouterTutoriel.classe(id, nom, description, categorie, icone, contextes, ouvrir, lignes, protege?)`. Chaque
 *  tutoriel se range à la place de sa partie, dans l'ordre où son module l'ajoute, quel que soit l'ordre où les modules
 *  se chargent. */
const AjouterTutoriel = Object.fromEntries(PARTIES_DU_CATALOGUE.map(partie => [partie, partieDuCatalogue(partie)]));
/** Les gestes à essayer posés avant leur tutoriel (essaiTutoriel), par tutoriel : posés quand il est ajouté.
 *  @type {Map<string, Array<[string, object]>>} */
const ESSAIS_EN_ATTENTE = new Map();
/** Pose les gestes à essayer qui attendaient ce tutoriel (ajouterAuCatalogue).
 *  @param {{id: string, etapes: Array<{titre: string, essai?: object}>}} tutoriel */
function poserLesEssaisDe(tutoriel) {
  for (const [titre, e] of ESSAIS_EN_ATTENTE.get(tutoriel.id) ?? []) {
    const etape = tutoriel.etapes.find(etapeDuTutoriel => etapeDuTutoriel.titre === titre);
    if (!etape) throw new Error("Essai sans étape : " + tutoriel.id + " · " + titre);
    etape.essai = e;
  }
  ESSAIS_EN_ATTENTE.delete(tutoriel.id);
}
/** Fait d'une étape d'un tutoriel un geste à essayer pour de vrai dans la classe de démonstration. Le tutoriel peut
 *  venir d'un autre module, chargé avant ou après : le geste attend qu'il soit ajouté.
 *  @param {string} id le tutoriel @param {string} titre l'étape
 *  @param {{consigne: string, zone?: string, debut?: function(): *, fait: function(*): boolean, faire: function(): void}} e */
const essaiTutoriel = (id, titre, e) => {
  if (!ESSAIS_EN_ATTENTE.has(id)) ESSAIS_EN_ATTENTE.set(id, []);
  ESSAIS_EN_ATTENTE.get(id).push([titre, e]);
  const dejaAjoute = TUTORIELS.find(tutoriel => tutoriel.id === id);
  if (dejaAjoute) poserLesEssaisDe(dejaAjoute);
};
/* les fenêtres que l'assistant reconnaît, par leur identifiant */
const NOMS_DES_PANNEAUX = new Map([
  ["appel", "Appel"],
  ["apHist", "Registre d’appel"],
  ["cantine", "Cantine"],
  ["tirage", "Élèves"],
  ["documents", "Documents"],
  ["rappels", "Rappels"],
  ["reglages", "Réglages"],
  ["outils", "Outils"],
]);

/* la fenêtre au premier plan, si c'est un outil ou une fenêtre que l'assistant connaît (null sinon) */
function contexteDuPanneau() {
  const panneau = [...document.querySelectorAll(".panel[id]:not(.reduit)")]
    .filter(element => element.getClientRects().length)
    .sort((premier, second) => +second.style.zIndex - +premier.style.zIndex)[0];
  if (!panneau) return null;
  const id = panneau.id.slice(2),
    outil = OUTILS.find(outil => outil.id === id);
  if (outil) return { cle: "outil:" + id, nom: outil.nom };
  if (NOMS_DES_PANNEAUX.get(id))
    return { cle: id === "outils" ? "outils" : "panneau:" + id, nom: NOMS_DES_PANNEAUX.get(id) };
  return null;
}

/* un site intégré, l'écran d'autonomie et les outils de Préparer autres que « Ma journée » sont des écrans à part : ils
   n'empruntent pas les tutoriels de l'Accueil ou de la journée (null pour les autres écrans) */
function contexteDUnEcranAPart() {
  if (vue === "site") return { cle: "site", nom: Sites.courant?.nom || "Site internet" };
  if (vue === "auto") return { cle: "auto", nom: "Écran d’autonomie" };
  if (vue === "atelier") return { cle: "atelier", nom: "Atelier" };
  if (vue === "prep" && Preparer.outil !== "journee")
    return { cle: "preparer:" + Preparer.outil, nom: Preparer.OUTILS[Preparer.outil]?.nom || "Préparer" };
  return null;
}

/* chaque mot cherché se trouve dans le nom, la description, les écrans, la catégorie ou le texte des étapes */
function correspondALaRecherche(tutoriel, recherche) {
  if (!recherche) return true;
  const texte = texteDeRecherche(
    tutoriel.nom +
      " " +
      tutoriel.description +
      " " +
      tutoriel.contextes.join(" ") +
      " " +
      CATEGORIES_TUTORIELS[tutoriel.categorie] +
      " " +
      tutoriel.etapes.map(etape => etape.texte).join(" ")
  );
  return recherche.split(" ").every(mot => texte.includes(mot));
}

/* « 2 accès directs · 5 tutoriels trouvés », « 12 tutoriels à explorer », « 3 tutoriels pour cet écran » */
function nombreDeResultats(acces, liste, recherche, tout) {
  let accesDirects = "";
  if (acces.length) accesDirects = `${acces.length} accès direct${acces.length > 1 ? "s" : ""} · `;
  let suite = " pour cet écran";
  if (recherche) suite = " trouvé" + (liste.length > 1 ? "s" : "");
  else if (tout) suite = " à explorer";
  return `${accesDirects}${liste.length} tutoriel${liste.length > 1 ? "s" : ""}${suite}`;
}

/* une description d'accès direct de plus de 70 caractères est coupée (« … ») */
function descriptionCourte(texte) {
  return texte.length > 70 ? texte.slice(0, 68).trimEnd() + "…" : texte;
}

/* les accès directs trouvés par la recherche commune, puis le titre « Tutoriels » s'il y en a (rien sans accès) */
function accesDirectsHtml(acces, liste) {
  if (!acces.length) return "";
  return html`<div class="asAcces" role="group" aria-label="Aller à"><h3>Aller \
à</h3>${acces.map(
    (acces, i) =>
      html`<button class="asAller" data-as-acces="${i}">${html.brut(svg(acces.icone || "loupe"))}<span><strong>${acces.nom}</strong>\
<small>${acces.source}${acces.desc ? " · " + descriptionCourte(acces.desc) : ""}</small></span></button>`
  )}</div>${liste.length ? html`<h3 class="asTitreListe">Tutoriels</h3>` : ""}`;
}

/* « à essayer » : un tutoriel dont une étape se fait pour de vrai (ici, ou dans la classe de démonstration) */
function aEssayerTexte(tutoriel) {
  if (!tutoriel.etapes.some(etape => etape.essai)) return "";
  return DEMO ? " · à essayer ici" : " · à essayer en démonstration";
}

/* le bouton d'un tutoriel : nom, description, nombre d'étapes, accès protégé, à essayer */
function boutonDuTutorielHtml(tutoriel) {
  return html`<button class="asGuide" data-as-guide="${tutoriel.id}">${html.brut(svg(tutoriel.icone))}<span>\
<strong>${tutoriel.nom}</strong><small>${tutoriel.description}</small><em>${tutoriel.etapes.length} \
étapes${tutoriel.protege ? " · accès protégé" : ""}${aEssayerTexte(tutoriel)}</em></span></button>`;
}

/* la liste des tutoriels, ou une phrase quand rien ne correspond (rien si seuls des accès directs sont trouvés) */
function tutorielsTrouvesHtml(acces, liste, recherche, tout) {
  if (acces.length && !liste.length) return "";
  if (liste.length) return html`${liste.map(boutonDuTutorielHtml)}`;
  if (recherche || tout) return html`<p>Rien ne correspond. Essayez un autre mot ou « Tout explorer ».</p>`;
  return html`<p>Pas encore de tutoriel pour cet écran. « Tout explorer » montre tous les autres.</p>`;
}

/** Les tutoriels de l'assistant : le catalogue (guides, CATEGORIES), l'écran affiché (contexte, pourEcran), la liste
 *  de l'onglet « Apprendre » (rendre), aller à un accès direct, lancer un tutoriel. */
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
    const panneau = contexteDuPanneau();
    if (panneau) return panneau;
    if (vue === "appli")
      return { cle: "appli", nom: (typeof Applis !== "undefined" && Applis.scene?.appli.nom) || "Appli" };
    const ecran = contexteDUnEcranAPart();
    if (ecran) return ecran;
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
        correspondALaRecherche(tutoriel, recherche) &&
        (tout
          ? !assistant.categorie || tutoriel.categorie === assistant.categorie
          : this.correspond(tutoriel, contexte))
    );
    /* recherche commune (accompagnement/recherche.js) : écrans, outils, sites, réglages et actions s'ouvrent directement */
    const acces = (this.acces = recherche ? Recherche.chercher(assistant.recherche, { max: 6 }) : []);
    $("#asNombre").textContent = nombreDeResultats(acces, liste, recherche, tout);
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
    zone.innerHTML = html`${this.priseEnMainHtml(recherche)}${accesDirectsHtml(acces, liste)}${tutorielsTrouvesHtml(
      acces,
      liste,
      recherche,
      tout
    )}`;
    zone
      .querySelectorAll("[data-as-acces]")
      .forEach(bouton => (bouton.onclick = () => this.aller(+bouton.dataset.asAcces)));
    zone
      .querySelectorAll("[data-as-guide]")
      .forEach(bouton => (bouton.onclick = () => this.lancer(bouton.dataset.asGuide)));
    const boutonPriseEnMain = zone.querySelector("[data-as-pem]");
    if (boutonPriseEnMain) boutonPriseEnMain.onclick = () => this.priseEnMain.ouvrir();
  },
  /* la prise en main (accompagnement/prise-en-main.js, inscrite par declarerPriseEnMain), en tête de la liste sans recherche */
  priseEnMainHtml(recherche) {
    if (recherche || !this.priseEnMain) return "";
    return html`<button class="asGuide asPem" data-as-pem>${html.brut(svg("ampoule"))}<span><strong>Prise en main</strong>\
<small>Les premières étapes : dossier, élèves, emploi du temps, apparence, mode TBI, code.</small>\
<em>${this.priseEnMain.reste()} à faire</em></span></button>`;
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

export { AjouterTutoriel, essaiTutoriel, AideAssistant };
