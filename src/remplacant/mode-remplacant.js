/* Mode remplaçant de la classe : l'enseignant se fait remplacer dans SA classe, avec ses données ; un panneau de bienvenue et un
   bouton « Remplaçant » en haut de l'écran.
   Quatre onglets : « Pour commencer » (le mot de l'enseignant), « Notice de la classe » (le .docx de l'enseignant converti en
   page, sections confidentielles repliées), « Utiliser Glacis » (la visite guidée et un résumé écrit) et « Message pour
   l'enseignant » (ce qui a été fait, un incident…, retrouvé dans son rapport).
   Couche : fonctions (remplacant/). Emploie le socle (Panneaux, Visites, Store, IDB, Prefs, démarrage), eleves/eleves-et-appel.js
     (le jour, le nom de la classe), journee/deroule.js (l'état de la journée : fin ou non) et notice.js (le .docx en page).
   Données : écrit la notice (reglages/notice-remplacant.docx dans le dossier de la classe, copie dans IndexedDB « notice-remp »)
     et la section « notice » des préférences (nom du fichier, date) à l'import ; lit la section « infosRemplacant » (le mot de
     l'enseignant, écrit par Réglages) ; écrit dans le jour « remplacant » (vrai) et « messageRemplacant ».
   Accroches : ModeRemplacant.declarer(() => Remplacant.actif) (le socle, coeur/edition.js : modeRestreint ; la journée et
     les applis lisent ainsi le mode) ; le message à la fin de la journée, inscrit auprès du déroulé (EcranJournee.declarerFin,
     journee/deroule.js) ; le panneau « remp » ; le bouton #chipRemp. Appelé par demarrage/ (bouton du haut,
     « Je suis remplaçant·e »), preparer/apres-classe.js (notes du remplaçant) et accompagnement/reglages.js (importer la notice).
   Pourquoi ainsi : c'est un mode de la page de la classe (et non plus une édition à part, 12 novembre 2026) ; l'édition
     Remplaçant à part est mise de côté pour la 6.0 (22 novembre 2026, edition-remplacant.js). La notice contient des
     informations confidentielles (PAI, santé) : ses sections sensibles s'affichent repliées (notice.js) et un avertissement
     invite à la lire avec le vidéoprojecteur éteint ou figé. */
import { demarrer } from "../coeur/application.js";
import { EDITION, ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, majuscule } from "../coeur/temps.js";
import { Visites } from "../coeur/visites.js";
import { ecrireJour, jour, nomClasse } from "../eleves/eleves-et-appel.js";
import { EcranJournee, etatJournee } from "../journee/deroule.js";
import { docxVersHtml } from "./notice.js";

/** La couleur de la flèche du schéma : un rouge qui se voit sur tous les fonds. @type {Readonly<Record<string, string>>} */
const COULEURS_FLECHE_REMPLACANT = Object.freeze({ trait: "#d23b3b" });
/* la flèche du schéma de l'accueil : elle montre le bouton du haut */
const FLECHE_DU_SCHEMA = html`<svg class="remplacantFleche" viewBox="0 0 60 70"><path d="M30 66V12M14 28l16-18 16 18" fill="none" stroke="${COULEURS_FLECHE_REMPLACANT.trait}" \
stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/* sous le schéma de l'accueil : à quoi sert le bouton du haut */
const AIDE_DU_SCHEMA = html`<br>Cliquez dessus pour relire ces informations ou pour <b>écrire votre message à l'enseignant</b>, à tout moment \
et surtout en fin de journée.`;
/* l'avertissement en tête de la notice : elle parle d'élèves */
const ALERTE_DE_LA_NOTICE =
  "Cette notice contient des informations confidentielles sur des élèves : lisez-la de préférence avec le " +
  "vidéoprojecteur éteint ou figé (touche « Freeze » ou « Blank » de sa télécommande).";
/* le résumé écrit de l'onglet « Utiliser Glacis » : l'Accueil */
const ACCUEIL_DU_RESUME =
  "l'activité en cours et la suivante. Elle reste affichée jusqu'à ce que vous la validiez (« Valider ▶ » ou sa " +
  "case cochée) ; les récréations passent seules. Un clic sur une activité de la liste permet d'indiquer si elle a " +
  "été faite et d'ajouter une note.";
/* le résumé écrit de l'onglet « Utiliser Glacis » : les rituels, les outils et les rappels */
const RITUELS_DU_RESUME = html`date, calcul mental, fluence, Flash Maths, nombre du jour, fleur des nombres, lecture flash, mot du jour, \
problèmes ; « 🖨 Imprimer » donne une fiche élève. <b>Outils</b> : minuteur, chronomètre, calendrier, horloge, \
thermomètre, tableau de numération, tableau de conversion, droite graduée, fractions (et fractions décimales), \
monnaie, balance à plateaux, table de multiplication et les outils-images de la classe. <b>« ! »</b> en haut : \
les rappels de l'enseignant.`;
/* un texte tapé par l'enseignant, ses retours à la ligne en <br> (chaque ligne échappée par html``) */
/** @param {string} texte */
const avecRetours = texte =>
  texte.split("\n").map((/** @type {string} */ ligne, /** @type {number} */ rang) => [rang ? html`<br>` : "", ligne]);
/** Le mode remplaçant de la classe : `Remplacant.actif` dit s'il est en cours ; `demarrer()` l'engage ;
 *  `infos(onglet)` ouvre le panneau de bienvenue (« accueil », « notice », « mode » ou « message ») ;
 *  `importerNotice(fichier)` range la notice .docx de l'enseignant. */
const Remplacant = {
  /** Vrai quand le mode remplaçant de la classe est engagé. */
  actif: false,
  /** Le corps du panneau de bienvenue, une fois ouvert. @type {?HTMLElement} */
  corps: null,
  /** Une classe restreinte : l'édition Remplaçant ou le mode remplaçant de la classe (conseils, tutoriels et visites
   *  qui touchent la classe privée sont écartés). L'assistant (Assistant.restreint), les visites guidées et la prise en main la lisent ici. */
  restreint() {
    return EDITION === "remplacant" || this.actif;
  },
  /** Passe en mode remplaçant : la journée est marquée « remplaçant », le bouton d'informations apparaît en haut,
   *  puis le panneau de bienvenue s'ouvre. */
  demarrer() {
    this.actif = true;
    document.body.classList.add("modeRemp");
    ecrireJour({ remplacant: true });
    elementExige("#chipRemp").classList.remove("hidden");
    demarrer();
    setTimeout(() => this.infos("accueil"), 400);
  },
  /** Ouvre le panneau de bienvenue du remplaçant sur l'onglet demandé (ou le remet devant s'il est déjà ouvert). */
  /** @param {string} [onglet] */
  infos(onglet) {
    if (onglet) this.onglet = onglet;
    document.querySelector(".remplacantBulle")?.remove();
    $("#chipRemp")?.classList.remove("pulse");
    const fenetre = $("#panneau-remp");
    if (fenetre) {
      Panneaux.devant(fenetre);
      return this.rendre();
    }
    Panneaux.ouvrir(
      "remp",
      { titre: `Bienvenue dans la classe de ${nomClasse()}`, icone: "personne", largeur: 72, h: 48 },
      /** @param {HTMLElement} corps @param {HTMLElement} fenetre */
      (corps, fenetre) => {
        this.corps = corps;
        this.rendre();
        fenetre.addEventListener("fermeture", () => this.montrerBouton());
      }
    );
  },
  /* ----- (anciennement dans remplacant/notice.js) ----- */
  /** L'onglet montré : accueil, notice, mode ou message. */
  onglet: "accueil",
  /** La notice de la classe (un fichier Word) : celle du dossier de la classe si on peut la lire, sinon la copie
   *  gardée dans le navigateur ; null s'il n'y en a pas. */
  async notice() {
    let blob = null;
    if (Store.dir) {
      try {
        const dossier = await Store.sousDossier(["reglages"], false);
        const fichier = await dossier.getFileHandle("notice-remplacant.docx");
        blob = await fichier.getFile();
        DossierRetenu.set("notice-remp", blob);
      } catch {
        // pas de notice dans le dossier, ou dossier illisible : la copie gardée dans le navigateur prend le relais
      }
    }
    if (!blob) blob = await DossierRetenu.get("notice-remp");
    return blob || null;
  },
  /** Enregistre la notice choisie par l'enseignant : copie dans le navigateur et dans le dossier de la classe, nom
   *  et date notés dans les préférences. */
  /** @param {File} fichier */
  async importerNotice(fichier) {
    await DossierRetenu.set("notice-remp", fichier);
    if (Store.dir) {
      try {
        const acces = await (
          await Store.sousDossier(["reglages"], true)
        ).getFileHandle("notice-remplacant.docx", { create: true });
        const ecriture = await acces.createWritable();
        await ecriture.write(fichier);
        await ecriture.close();
      } catch (e) {
        JournalErreurs.rattrapee(e, "notice du remplaçant : copie dans le dossier");
      }
    }
    Prefs.ecrire({ notice: { nom: fichier.name, date: new Date().toISOString() } });
    toast("Notice du remplaçant importée.");
  },
  /** Dessine le panneau : les quatre onglets (pour commencer, notice, utiliser Glacis, message) et le contenu de
   *  l'onglet choisi. */
  async rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    // les quatre onglets ; le dernier est le message pour l'enseignant
    const onglets = [
      ["accueil", "Pour commencer"],
      ["notice", "Notice de la classe"],
      ["mode", "Utiliser Glacis"],
      ["message", "✉ Message pour l'enseignant"],
    ];
    const classesDeLOnglet = /** @param {string} cle */ cle =>
      (this.onglet === cle ? " on" : "") + (cle === "message" ? " msgT" : "");
    const boutons = onglets.map(
      ([cle, nom]) => html`<button class="btn${classesDeLOnglet(cle)}" data-onglet="${cle}">${nom}</button>`
    );
    corps.innerHTML = html`<div class="remplacantCorps"><div class="ongletsEnPiste">${boutons}</div><div class="remplacantContenu" id="contenuRemplacant"></div></div>`;
    corps.querySelectorAll("[data-onglet]").forEach(
      /** @param {HTMLElement} bouton */ bouton =>
        (bouton.onclick = () => {
          this.onglet = bouton.dataset.onglet ?? "accueil";
          this.rendre();
        })
    );
    const contenu = /** @type {ElementDePage} */ ($("#contenuRemplacant", corps)),
      motEnseignant = Prefs.lire().infosRemplacant || "";
    if (this.onglet === "accueil") this.ongletAccueil(contenu, motEnseignant);
    else if (this.onglet === "notice") {
      if (!(await this.ongletNotice(contenu, motEnseignant))) return;
    } else if (this.onglet === "mode") this.ongletMode(contenu);
    else this.ongletMessage(contenu);
    // les boutons de l'accueil : lire la notice, utiliser Glacis, ou fermer le panneau
    contenu.querySelectorAll("[data-aller]").forEach(
      /** @param {HTMLElement} bouton */ bouton =>
        (bouton.onclick = () => {
          if (bouton.dataset.aller === "ferme") return Panneaux.fermer("remp");
          this.onglet = bouton.dataset.aller ?? "accueil";
          this.rendre();
        })
    );
  },
  /** L'onglet « Pour commencer » : où retrouver ce panneau, le mot de l'enseignant, et la suite. */
  /** @param {HTMLElement} contenu @param {string} motEnseignant */
  ongletAccueil(contenu, motEnseignant) {
    // un schéma du bouton du haut, pour montrer au remplaçant où revenir à tout moment
    const barre = html`<div class="remplacantBarre"><span class="infoBarreSchema">${majuscule(dateTexte(maintenant()))}</span><span
        class="remplacantEtiquette">${svg("message")} Remplaçant·e : infos et message</span><span
        class="infoBarreSchema">22 présents</span></div>`;
    const schema = html`<div class="remplacantSchema">${barre}
        ${FLECHE_DU_SCHEMA}
        <p><b>Ce bouton reste en haut de l'écran toute la journée.</b>${AIDE_DU_SCHEMA}</p></div>`;
    const mot = motEnseignant
      ? html`<h3>Le mot de l'enseignant</h3><div class="motEnseignantRemplacant">${avecRetours(motEnseignant)}</div>`
      : "";
    const suite = html`<button class="btn" data-aller="mode">${svg("grille")} Utiliser Glacis</button><button
        class="btn actionPrincipale" data-aller="ferme">C'est parti !</button>`;
    contenu.innerHTML = html`${schema}
        ${mot}
        <div class="remplacantAller"><button class="btn" data-aller="notice">${svg("fichier")} Lire la notice de la classe</button>${suite}</div>`;
  },
  /** L'onglet « Notice de la classe » : la notice importée par l'enseignant (un .docx), avec un avertissement : elle
   *  parle d'élèves. Rend faux si le panneau a été fermé pendant la lecture. */
  /** @param {HTMLElement} contenu @param {string} motEnseignant */
  async ongletNotice(contenu, motEnseignant) {
    contenu.innerHTML = html`<div class="noticeDocument">Chargement de la notice…</div>`;
    // la notice importée par l'enseignant (un .docx), avec un avertissement : elle parle d'élèves
    const blob = await this.notice();
    if (!contenu.isConnected) return false;
    if (!blob) {
      const mot = motEnseignant ? html`<div class="motEnseignantRemplacant">${avecRetours(motEnseignant)}</div>` : "";
      contenu.innerHTML = html`<p class="small">L'enseignant n'a pas encore importé de notice.</p>${mot}`;
    } else {
      try {
        const noticeHtml = await docxVersHtml(await blob.arrayBuffer());
        contenu.innerHTML = html`<div class="noteAlerte">${ALERTE_DE_LA_NOTICE}</div><div class="noticeDocument">${html.brut(noticeHtml)}</div>`;
      } catch (e) {
        contenu.innerHTML = html`<p class="small">Notice illisible (${/** @type {Error} */ (e).message}).</p>`;
      }
    }
    return true;
  },
  /** L'onglet « Utiliser Glacis » : les visites guidées et un résumé écrit. */
  /** @param {HTMLElement} contenu */
  ongletMode(contenu) {
    contenu.innerHTML = html`<div id="zoneTelecommande"></div><details class="remplacantResume"><summary>Résumé écrit</summary><ul class="remplacantModeEmploi">
        <li><b>Accueil</b> : ${ACCUEIL_DU_RESUME}</li>
        <li><b>22 présents</b> (en haut) : l'appel du matin et de l'après-midi ; cliquer sur un prénom le marque absent, puis « Valider l'appel ».</li>
        <li><b>Cantine</b> (en haut) : l'appel de la cantine, souvent déjà pré-rempli ; vérifier puis « Valider ».</li>
        <li><b>Élèves</b> : tirage au sort, groupes et métiers de la semaine.</li>
        <li><b>Documents</b> (icône dossier, en haut à droite) : les fichiers de la classe ; « − » et « + » en bas (ou Ctrl + molette) règlent la taille, on se déplace en tirant le document.</li>
        <li><b>Fenêtres</b> (minuteur, calendrier, horloge…) : on les déplace par leur barre de titre et on change leur taille en tirant le coin en bas à droite.</li>
        <li><b>Tableaux</b> : tableau blanc, tableau avec lignages, numération, opérations et « Lecture » (un texte avec les syllabes en couleur).</li>
        <li><b>Rituels</b> : ${RITUELS_DU_RESUME}</li></ul></details>`;
    Visites.menu(/** @type {HTMLElement} */ ($("#zoneTelecommande", contenu)), () => Remplacant.infos("mode"));
  },
  /** L'onglet « Message pour l'enseignant ». */
  /** @param {HTMLElement} contenu */
  ongletMessage(contenu) {
    // l'onglet message : le texte est rangé dans la journée, l'enseignant le retrouve dans son rapport
    const message = jour().messageRemplacant || "",
      fini = etatJournee().type === "apres";
    const enregistrer = html`<span style="flex:1"></span><button class="btn actionPrincipale" id="boutonEnregistrerMessage">${svg("message")} Enregistrer le message</button>`;
    contenu.innerHTML = html`${fini ? html`<div class="remplacantFinDeJournee">La journée est terminée : merci ! Quelques mots pour l'enseignant ?</div>` : ""}
        <p>Ce qui a été fait, ce qui reste à faire, un élève à signaler, un incident… L'enseignant le retrouvera dans son rapport.</p>
        <textarea id="remplacantMessage" rows="7" placeholder="Ex. : dictée non faite ; un élève a eu mal au ventre l'après-midi ; les parents de … ont appelé.">${message}</textarea>
        <div class="boutonsDialogue"><span class="small" id="remplacantEtat">${message ? "Message déjà enregistré : vous pouvez le compléter." : ""}</span>${enregistrer}</div>`;
    elementExige("#boutonEnregistrerMessage", contenu).onclick = () => {
      const champMessage = /** @type {ElementDePage} */ ($("#remplacantMessage", contenu));
      ecrireJour({ messageRemplacant: (champMessage.value ?? "").trim() });
      Store.vider();
      toast("Message enregistré pour l'enseignant. Merci !");
      Panneaux.fermer("remp");
    };
    setTimeout(() => $("#remplacantMessage", contenu)?.focus(), 50);
  },
  /* à la fermeture du panneau : le bouton du haut clignote et une bulle le désigne */
  montrerBouton() {
    const pastille = $("#chipRemp");
    if (!pastille) return;
    pastille.classList.remove("pulse");
    void pastille.offsetWidth;
    pastille.classList.add("pulse");
    document.querySelector(".remplacantBulle")?.remove();
    const cadre = pastille.getBoundingClientRect();
    const bulle = el(
      "div",
      { class: "remplacantBulle" },
      html`Votre message pour l'enseignant : <b>c'est ici</b>, à tout moment.`
    );
    bulle.style.left = Math.max(8, cadre.left + cadre.width / 2 - 170) + "px";
    bulle.style.top = cadre.bottom + 14 + "px";
    document.body.append(bulle);
    setTimeout(() => {
      bulle.remove();
      pastille.classList.remove("pulse");
    }, 7000);
  },
};

ModeRemplacant.declarer(() => Remplacant.actif); // pour le socle (coeur/edition.js : modeRestreint)
/* la journée finie, le remplaçant reçoit le message de fin après chaque geste (journee/deroule.js, Deroule.modifier) ;
   la journée n'importe pas ce module : c'est lui qui s'inscrit auprès d'elle */
EcranJournee.declarerFin(() => {
  if (Remplacant.actif) setTimeout(() => Remplacant.infos("message"), 900);
});

export { Remplacant };
