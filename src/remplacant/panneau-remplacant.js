/* Le panneau du remplaçant, en quatre onglets : « Pour commencer » (arrivee.js), « Notice de la classe », « Utiliser Glacis »
   (cinq gestes, les visites guidées et un résumé écrit) et « Message pour l'enseignant » (message.js) ; et la bulle qui montre, à sa
   fermeture, le bouton où tout se retrouve.
   Couche : fonctions (remplacant/). Emploie le socle (panneaux, visites), la notice rangée et les modules de ses onglets ;
     employé par mode-remplacant.js.
   Données : n'écrit rien lui-même.
   Accroches : le panneau « remp », et « apercuRemplacant » pour l'enseignant qui le regarde depuis les Réglages : le même, dans une
     fenêtre que le verrou ferme ; le bouton #chipRemp de la barre de menus.
   Pourquoi ainsi : la notice contient des informations de santé. Ses parties sensibles restent repliées (notice.js) et un
     avertissement invite à la lire avec le vidéoprojecteur éteint ou figé, même quand le repère « santé » y conduit. */
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Visites } from "../coeur/visites.js";
import { nomClasse } from "../eleves/eleves-et-appel.js";
import { PanneauAppel } from "../eleves/panneau-eleves.js";
import { arriveeHtml, avecRetours } from "./arrivee.js";
import { montrerLeMessage } from "./message.js";
import { NoticeRangee } from "./notice-rangee.js";

/* l'avertissement en tête de la notice : elle parle d'élèves */
const ALERTE_DE_LA_NOTICE =
  "Cette notice contient des informations confidentielles sur des élèves : lisez-la de préférence avec le " +
  "vidéoprojecteur éteint ou figé (touche « Freeze » ou « Blank » de sa télécommande).";
/* le résumé écrit de l'onglet « Utiliser Glacis » : l'Accueil */
const ACCUEIL_DU_RESUME =
  "l'activité en cours et la suivante. Elle reste affichée jusqu'à ce que vous la validiez (« Valider » ou sa " +
  "case cochée) ; les récréations passent seules. La flèche à côté de « Valider », ou un clic sur une activité de la " +
  "liste, permet d'indiquer qu'elle est faite en partie, à revoir ou pas faite ; la liste permet aussi d'ajouter une note.";
/* le résumé écrit de l'onglet « Utiliser Glacis » : les rituels, les outils et les rappels */
const RITUELS_DU_RESUME = html`date, calcul mental, fluence, Flash Maths, nombre du jour, fleur des nombres, lecture flash, mot du jour, \
problèmes ; « Imprimer » donne une fiche élève. <b>Outils</b> : minuteur, chronomètre, calendrier, horloge, \
thermomètre, tableau de numération, tableau de conversion, droite graduée, fractions (et fractions décimales), \
monnaie, balance à plateaux, table de multiplication et les outils-images de la classe. <b>La cloche</b>, en haut : \
les rappels de l'enseignant.`;
/* le résumé écrit de l'onglet « Utiliser Glacis » : le bouton du haut */
const BOUTON_DU_RESUME =
  "la notice, le message à l'enseignant, et « Modifier la journée » pour ajouter ou déplacer une activité. Le programme " +
  "de l'enseignant n'est pas remplacé : il verra vos changements à son retour.";
/* le résumé écrit de l'onglet « Utiliser Glacis » */
const RESUME_ECRIT = html`<details class="remplacantResume"><summary>Résumé écrit</summary><ul class="remplacantModeEmploi">
  <li><b>Accueil</b> : ${ACCUEIL_DU_RESUME}</li>
  <li><b>22 présents</b> (en haut) : l'appel du matin et de l'après-midi ; cliquer sur un prénom le marque absent, puis « Valider l'appel ».</li>
  <li><b>Cantine</b> (en haut) : l'appel de la cantine, souvent déjà pré-rempli ; vérifier puis « Valider ».</li>
  <li><b>Remplaçant·e</b> (en haut) : ${BOUTON_DU_RESUME}</li>
  <li><b>Élèves</b> : tirage au sort, groupes et métiers de la semaine.</li>
  <li><b>Documents</b> (icône dossier, en haut à droite) : les fichiers de la classe ; « − » et « + » en bas (ou Ctrl + molette) règlent la taille, on se déplace en tirant le document.</li>
  <li><b>Fenêtres</b> (minuteur, calendrier, horloge…) : on les déplace par leur barre de titre et on change leur taille en tirant le coin en bas à droite.</li>
  <li><b>Tableaux</b> : tableau blanc, tableau avec lignages, numération, opérations et « Lecture » (un texte avec les syllabes en couleur).</li>
  <li><b>Rituels</b> : ${RITUELS_DU_RESUME}</li></ul></details>`;

/* l'essentiel, en tête de l'onglet « Utiliser Glacis » : cinq gestes, dans l'ordre d'une journée */
const CINQ_GESTES = html`<h3>L'essentiel en 5 gestes</h3><ol class="remplacantGestes">
  <li><b>Lancer une activité</b> : touchez-la dans la journée, sur l'Accueil.</li>
  <li><b>La valider</b> : « Valider » passe à la suivante ; la flèche à côté dit « en partie » ou « pas faite ».</li>
  <li><b>Afficher une fiche</b> : l'icône dossier, en haut à droite, ou le document joint à l'activité.</li>
  <li><b>Régler le minuteur</b> : la languette « Outils », à gauche, puis « Minuteur ».</li>
  <li><b>Laisser un message</b> : le bouton « Remplaçant·e », en haut.</li></ol>
  <p><button class="btn actionPrincipale" id="montrerLesGestes">${svg("lectureMedia")} Montrez-moi ces gestes</button></p>`;

/** La notice en page : le document de l'enseignant et son avertissement ; sans notice, son mot. */
async function pageDeLaNotice() {
  try {
    const notice = await NoticeRangee.enPage();
    if (notice) {
      const { pageHtml } = notice;
      return html`<div class="noteAlerte">${ALERTE_DE_LA_NOTICE}</div><div class="noticeDocument">${html.brut(pageHtml)}</div>`;
    }
  } catch (e) {
    JournalErreurs.rattrapee(e, "remplaçant : notice de la classe");
    return html`<p class="small">Notice illisible (${/** @type {Error} */ (e).message}).</p>`;
  }
  const mot = Prefs.lire().infosRemplacant,
    motHtml = mot ? html`<div class="motEnseignantRemplacant">${avecRetours(mot)}</div>` : "";
  return html`<p class="small">L'enseignant n'a pas encore importé de notice.</p>${motHtml}`;
}

/** Les quatre onglets, dans l'ordre : identifiant et nom. */
const ONGLETS = Object.freeze({
  accueil: "Pour commencer",
  notice: "Notice de la classe",
  mode: "Utiliser Glacis",
  message: "Message pour l'enseignant",
});

const APERCU_DU_PANNEAU = declarerEcranProtege("Aperçu du panneau du remplaçant", { fenetres: ["apercuRemplacant"] });

/** Le panneau du remplaçant : ouvrir(onglet), apercevoir(onglet) pour l'enseignant, rendre ; montrerBouton (la bulle de la fermeture). */
const PanneauRemplacant = {
  /** L'onglet montré, un de ceux d'ONGLETS. @type {string} */
  onglet: "accueil",
  /** Le corps du panneau, une fois ouvert. @type {?HTMLElement} */
  corps: null,
  /** Ouvre le panneau sur l'onglet demandé, ou le remet devant s'il est déjà ouvert.
   *  @param {string} [onglet] @param {{sante?: boolean}} [options] sante : la partie confidentielle de la notice */
  ouvrir(onglet, options) {
    if (onglet) this.onglet = onglet;
    document.querySelector(".remplacantBulle")?.remove();
    $("#chipRemp")?.classList.remove("pulse");
    const fenetre = $("#panneau-remp");
    if (fenetre) {
      Panneaux.devant(fenetre);
      return this.rendre(options);
    }
    Panneaux.ouvrir("remp", this.cadre(), (corps, panneau) => {
      this.revenir = () => this.ouvrir("mode");
      this.remplir(corps, options);
      panneau.addEventListener("fermeture", () => this.montrerBouton());
    });
  },
  /** Le même panneau, que l'enseignant regarde depuis les Réglages : la notice et le message du jour sont derrière son code.
   *  @param {string} onglet */
  async apercevoir(onglet) {
    if (!(await Code.exiger(APERCU_DU_PANNEAU))) return;
    this.onglet = onglet;
    Panneaux.fermer("apercuRemplacant");
    Panneaux.ouvrir("apercuRemplacant", this.cadre(), corps => {
      this.revenir = () => this.apercevoir("mode");
      this.remplir(corps);
    });
  },
  /** La fenêtre, la même pour le remplaçant et pour l'aperçu. */
  cadre: () => ({ titre: `Bienvenue dans la classe de ${nomClasse()}`, icone: "personne", largeur: 72, h: 48 }),
  /** Rouvre le panneau où il était, au retour d'une visite guidée. */
  revenir: () => {},
  /** @param {HTMLElement} corps @param {{sante?: boolean}} [options] voir ouvrir */
  remplir(corps, options) {
    this.corps = corps;
    this.rendre(options);
  },
  fermer() {
    Panneaux.fermer("remp");
    Panneaux.fermer("apercuRemplacant");
  },
  /** Dessine les onglets et le contenu de celui qui est choisi. @param {{sante?: boolean}} [options] voir ouvrir */
  async rendre(options) {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const boutons = Object.entries(ONGLETS).map(
      ([cle, nom]) =>
        html`<button class="btn${this.onglet === cle ? " on" : ""}" data-onglet="${cle}" aria-pressed="${this.onglet === cle}">${nom}</button>`
    );
    corps.innerHTML = html`<div class="remplacantCorps"><div class="ongletsEnPiste">${boutons}</div><div class="remplacantContenu" id="contenuRemplacant"></div></div>`;
    corps
      .querySelectorAll("[data-onglet]")
      .forEach(/** @param {HTMLElement} bouton */ bouton => (bouton.onclick = () => this.aller(bouton.dataset.onglet)));
    const contenu = /** @type {HTMLElement} */ ($("#contenuRemplacant", corps));
    if (this.onglet === "accueil") await this.ongletAccueil(contenu);
    else if (this.onglet === "notice") await this.ongletNotice(contenu, options?.sante);
    else if (this.onglet === "mode") this.ongletMode(contenu);
    else montrerLeMessage(contenu, () => this.fermer());
    contenu
      .querySelectorAll("[data-aller]")
      .forEach(/** @param {HTMLElement} bouton */ bouton => (bouton.onclick = () => this.aller(bouton.dataset.aller)));
  },
  /** Le geste d'un bouton du panneau : un onglet, l'appel, la partie santé de la notice, ou fermer.
   *  @param {string} [geste] */
  aller(geste = "accueil") {
    if (geste === "ferme") return this.fermer();
    if (geste === "appel") return PanneauAppel.ouvrir();
    this.onglet = geste === "sante" ? "notice" : geste;
    this.rendre({ sante: geste === "sante" });
  },
  /** @param {HTMLElement} contenu */
  async ongletAccueil(contenu) {
    const notice = await NoticeRangee.enPage().catch(() => null); // notice illisible : l'onglet « Notice » le dit
    if (contenu.isConnected) contenu.innerHTML = html`${arriveeHtml(!!notice?.confidentielle)}`;
  },
  /** L'onglet « Notice de la classe ». @param {HTMLElement} contenu
   *  @param {boolean} [sante] aller à la partie confidentielle, qui reste repliée */
  async ongletNotice(contenu, sante) {
    contenu.innerHTML = html`<div class="noticeDocument">Chargement de la notice…</div>`;
    const noticeHtml = await pageDeLaNotice();
    if (!contenu.isConnected) return;
    contenu.innerHTML = html`${noticeHtml}`;
    const partieSante = sante ? $(".sectionNotice.conf > summary", contenu) : null;
    partieSante?.scrollIntoView({ block: "center" });
    partieSante?.focus({ preventScroll: true });
  },
  /** L'onglet « Utiliser Glacis » : les cinq gestes, les autres visites guidées et un résumé écrit.
   *  @param {HTMLElement} contenu */
  ongletMode(contenu) {
    contenu.innerHTML = html`${CINQ_GESTES}<details class="remplacantResume"><summary>Toutes les visites guidées</summary><div id="zoneTelecommande"></div></details>${RESUME_ECRIT}`;
    const { revenir } = this;
    elementExige("#montrerLesGestes", contenu).onclick = () => Visites.lancer("essentiel", revenir);
    Visites.menu(/** @type {HTMLElement} */ ($("#zoneTelecommande", contenu)), revenir);
  },
  /** À la fermeture du panneau : le bouton du haut clignote et une bulle le désigne. */
  montrerBouton() {
    const pastille = $("#chipRemp");
    if (!pastille || pastille.classList.contains("hidden")) return;
    pastille.classList.remove("pulse");
    void pastille.offsetWidth;
    pastille.classList.add("pulse");
    document.querySelector(".remplacantBulle")?.remove();
    const cadre = pastille.getBoundingClientRect(),
      texte = html`La notice et votre message pour l'enseignant : <b>c'est ici</b>, à tout moment.`,
      bulle = el("div", { class: "remplacantBulle" }, texte);
    bulle.style.left = Math.max(8, cadre.left + cadre.width / 2 - 170) + "px";
    bulle.style.top = cadre.bottom + 14 + "px";
    document.body.append(bulle);
    setTimeout(() => {
      bulle.remove();
      pastille.classList.remove("pulse");
    }, 7000);
  },
};

export { PanneauRemplacant };
