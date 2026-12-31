/* Métiers de la semaine : qui fait quoi, rotation, remplacements du jour.
   Couche : fonctions (eleves/). Emploie coeur/, calendrier/ (lundiDe) et le tirage (élèves absents) ;
     Metiers.declarerPartie reçoit l'historique (metiers-historique.js). Les widgets de l'Accueil se redessinent par
     l'accroche « metiers:change » (ce module n'importe pas journee/, qui l'importe).
   Données : déclare et écrit metiers (reglages/metiers.json : postes, exclus, semaines) par Metiers.enregistrer ;
     écrit la section « remplacements » du fichier du jour (ecrireJour).
   Accroches : déclare l'action « Métiers de la semaine » de l'assistant (Actions.declarer : attribue la rotation le
     premier jour de classe de la semaine) et ses prénoms (PrenomsSuivis) ; Metiers.retirerEleve suit la classe ; une
     partie s'ajoute par declarerPartie, elle ne remplace aucun membre. */
import { lundiDe } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { CONSTRUCTION } from "../coeur/construction.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { melanger } from "../coeur/hasard.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerDonnee, Dossier, Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { absents, ecrireJour, eleves, encoreUnEleve, jour } from "./eleves-et-appel.js";
import { iconeDuMetier, imageDuMetier } from "./metiers-images.js";
import { OrdreDesPrenoms } from "./ordre-des-prenoms.js";
import { clesRemplacees, prenomsRemplaces, PrenomsSuivis } from "./prenoms-suivis.js";
import { Tirage } from "./tirage.js";

/** Ce que la proposition des métiers lit de la situation de l'assistant : la date, le dossier et la classe.
 *  @typedef {{date: string, dossier?: boolean,
 *    classe?: import("../accompagnement/assistant-conseils.js").SondeDeAssistant["classe"]}} SituationDesMetiers */
/** Un métier de la classe : son identifiant, son nom, le nombre d'élèves qui le tiennent, son icône (pictogramme ou « metier-… »).
 *  @typedef {{id: string, nom: string, nombre: number, icone: string}} PosteDeMetier */
/** Les métiers (reglages/metiers.json) : les métiers de la classe, les élèves sans métier, et pour chaque semaine (son lundi)
 *  les élèves de chaque métier.
 *  @typedef {{exclus: string[], semaines: Object<string, Object<string, string[]>>, postes: PosteDeMetier[]}} DonneesDesMetiers */
/** Les remplacements du jour : un élève absent → celui qui le remplace. @typedef {Object<string, string>} Remplacements */
/** Les membres que Metiers a dès ce module (les parties se décrivent dans leur module : MembresDeLHistorique).
 *  @typedef {{chg: ?string, conteneur?: ?HTMLElement, declarerPartie: (partie: object) => void,
 *    semaine: () => string, data: () => DonneesDesMetiers, enregistrer: (donnees: DonneesDesMetiers) => void,
 *    donnerLeMetier: (lundi: string, poste: string, remplace: ?string, prenom: string) => void,
 *    exclure: (n: string, oui: boolean) => void, retirerEleve: (n: string) => void,
 *    attribuer: () => void, remplacant: (exclure: string[]) => ?string, rendre: (conteneur?: HTMLElement) => void,
 *    changer: (poste: string, nom: string) => void, carteDuMetierHtml: (poste: PosteDeMetier, noms: string[], abs: string[], remplacements: Remplacements) => MorceauHtml,
 *    sansMetier: () => void, rendreSansMetier: () => void, suivreLOrdre: () => void}} MembresDuCoeurDeMetiers */
/** Metiers avec ses parties : ce qu'un module qui l'emploie y trouve, et ce que « this » désigne dans chaque méthode.
 *  @typedef {MembresDuCoeurDeMetiers & import("./metiers-edition.js").MembresDeLEdition &
 *    import("./metiers-historique.js").MembresDeLHistorique} MetiersComplet */

declarerDonnee("metiers", "reglages/metiers.json", {
  exclus: CONSTRUCTION.horsMetiers,
  semaines: {},
  postes: [
    { id: "distrib", nom: "Distributeurs", nombre: 2, icone: "distrib" },
    { id: "ramass", nom: "Ramasseurs", nombre: 2, icone: "panier" },
    { id: "rang", nom: "Chefs de rang", nombre: 2, icone: "rang" },
    { id: "effaceur", nom: "Effaceur du tableau", nombre: 1, icone: "gomme" },
    { id: "facteur", nom: "Facteurs", nombre: 2, icone: "lettre" },
    { id: "date", nom: "Date", nombre: 1, icone: "calendrier" },
  ],
});
/** Ce que disent le panneau et la carte de l'Accueil tant que le dossier de la classe n'est pas lu. @returns {string} */
const DOSSIER_ATTENDU = () =>
  `Les métiers et leur historique sont rangés dans le dossier « ${DOSSIER_NOM} », qui n'est pas encore relié : ceux de la semaine s'afficheront dès qu'il le sera.`;
/* l'icône d'un métier (image ou pictogramme), prête à poser dans un gabarit */
/** @param {string} icone @returns {string} */
const iconeDuMetierHtml = icone => iconeDuMetier(icone);
/* la petite flèche devant le prénom du remplaçant d'un élève absent */
const flecheDuRemplacant = () => svg("flecheCoude", "iconeSvg iconeDansTexte");
/** Les élèves d'un métier où « autre » prend la place de « nom » ; « nom » prend celle d'« autre », s'il avait un métier.
 *  null si « nom » n'a plus ce métier : la semaine a été retirée au sort, ou a changé, depuis que le panneau est ouvert.
 *  @param {Object<string, string[]>|undefined} semaine @param {string} poste @param {string} nom @param {string} autre
 *  @returns {?Object<string, string[]>} */
function semaineAvecEchange(semaine, poste, nom, autre) {
  if (!semaine?.[poste]?.includes(nom)) return null;
  const echange = Object.fromEntries(
    Object.entries(semaine).map(([id, noms]) => [id, noms.map(eleve => (eleve === autre ? nom : eleve))])
  );
  echange[poste][semaine[poste].indexOf(nom)] = autre;
  return echange;
}
/** Les métiers de la classe : postes, rotation de la semaine, remplacements du jour. `Metiers.enregistrer` écrit reglages/metiers.json ; l'historique s'y ajoute (metiers-historique.js). */
const Metiers = /** @type {MetiersComplet & ThisType<MetiersComplet>} */ ({
  chg: null, // prénom pour lequel le panneau « Remplacer » est ouvert
  /** Une partie de Metiers écrite dans un autre module (eleves/metiers-historique.js) y ajoute ses membres ; elle ne peut pas en remplacer un
   *  (règle « chacun chez soi » : jamais Object.assign(Metiers, …)). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Metiers.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  semaine() {
    return texteDeLaDate(lundiDe(maintenant()));
  },
  data() {
    return Store.get("metiers");
  },
  /** Enregistre les métiers (reglages/metiers.json) : seul point d'écriture de ce fichier ; l'historique
   *  (eleves/metiers-historique.js) et la liste des élèves y passent. @param {object} donnees */
  enregistrer(donnees) {
    Store.set("metiers", donnees);
  },
  /** Donne un métier d'une semaine à cet élève : à la place d'un autre (les deux s'échangent), ou en plus. La fenêtre est
   *  peut-être ouverte depuis un moment : un élève effacé ne revient pas, un élève qui n'a plus ce métier ne se remplace pas.
   *  @param {string} lundi @param {string} poste @param {?string} remplace @param {string} prenom */
  donnerLeMetier(lundi, poste, remplace, prenom) {
    if (!encoreUnEleve(prenom)) return;
    const donnees = structuredClone(this.data()),
      semaine = donnees.semaines[lundi] || {};
    if (remplace) {
      const echange = semaineAvecEchange(semaine, poste, remplace, prenom);
      if (!echange)
        return toast(`${remplace} n'a plus ce métier : la semaine a changé entre-temps. Rien n'est remplacé.`, "warn");
      donnees.semaines[lundi] = echange;
    } else {
      const sansLui = Object.fromEntries(
        Object.entries(semaine).map(([id, noms]) => [id, noms.filter(eleve => eleve !== prenom)])
      );
      donnees.semaines[lundi] = { ...sansLui, [poste]: [...(sansLui[poste] || []), prenom] };
    }
    this.enregistrer(donnees);
  },
  /** Un élève sans métier, ou de nouveau avec (eleves/classe.js). @param {string} n @param {boolean} oui vrai : sans métier */
  exclure(n, oui) {
    if (oui && !encoreUnEleve(n)) return;
    const donnees = structuredClone(this.data()),
      exclus = new Set(donnees.exclus || []);
    oui ? exclus.add(n) : exclus.delete(n);
    donnees.exclus = [...exclus];
    this.enregistrer(donnees);
  },
  /** Un élève quitte la classe : il sort des métiers de la semaine et de la liste des élèves sans métier. @param {string} n */
  retirerEleve(n) {
    const donnees = structuredClone(this.data()),
      semaineNoms = donnees.semaines[this.semaine()];
    if (semaineNoms)
      for (const poste of Object.keys(semaineNoms))
        semaineNoms[poste] = semaineNoms[poste].filter((/** @type {string} */ eleve) => eleve !== n);
    donnees.exclus = (donnees.exclus || []).filter((/** @type {string} */ eleve) => eleve !== n);
    this.enregistrer(donnees);
  },
  /** Attribue les métiers de la semaine en cours : les élèves tournent, en évitant de répéter la semaine
   *  précédente. */
  attribuer() {
    const donnees = structuredClone(this.data()),
      lundi = this.semaine();
    const passees = Object.keys(donnees.semaines)
        .filter(cle => cle < lundi)
        .sort(),
      derniere = donnees.semaines[passees[passees.length - 1]] || {};
    const compte = /** @type {Object<string, number>} */ ({}),
      total = /** @type {Object<string, number>} */ ({});
    for (const k of passees)
      for (const [poste, noms] of Object.entries(donnees.semaines[k]))
        for (const eleve of noms) {
          compte[poste + eleve] = (compte[poste + eleve] || 0) + 1;
          total[eleve] = (total[eleve] || 0) + 1;
        }
    const eligibles = eleves().filter(eleve => !donnees.exclus.includes(eleve));
    const poids = (/** @type {PosteDeMetier} */ poste, /** @type {string} */ n) =>
      (compte[poste.id + n] || 0) * 10 + (total[n] || 0) + ((derniere[poste.id] || []).includes(n) ? 100 : 0);
    /* Un tirage remplit les postes un par un ; quand il y a presque autant de places que d'élèves, le dernier poste
       peut revenir à celui qui l'avait la semaine d'avant. On fait donc plusieurs tirages (ordre des postes mêlé)
       et on garde celui qui répète le moins la semaine précédente. */
    const tirer = (/** @type {PosteDeMetier[]} */ postes) => {
      /** @type {Set<string>} */
      const pris = new Set();
      /** @type {Object<string, string[]>} */
      const tirage = {};
      for (const poste of postes) {
        tirage[poste.id] = [];
        for (let k = 0; k < poste.nombre; k++) {
          const cands = eligibles.filter(eleve => !pris.has(eleve));
          if (!cands.length) break;
          const cles = new Map(cands.map(eleve => [eleve, poids(poste, eleve) + Math.random()]));
          cands.sort(
            (premier, second) => /** @type {number} */ (cles.get(premier)) - /** @type {number} */ (cles.get(second))
          );
          tirage[poste.id].push(cands[0]);
          pris.add(cands[0]);
        }
      }
      return tirage;
    };
    /** Combien de places sont données à un élève qui avait déjà le même poste la semaine précédente. */
    const repetes = (/** @type {Object<string, string[]>} */ tirage) =>
      Object.entries(tirage).reduce(
        (somme, [id, noms]) =>
          somme + noms.filter((/** @type {string} */ eleve) => (derniere[id] || []).includes(eleve)).length,
        0
      );
    let resultat = tirer(donnees.postes),
      score = repetes(resultat);
    for (let essai = 0; essai < 30 && score > 0; essai++) {
      const ordre = melanger(donnees.postes),
        tirage = tirer(ordre),
        nouveauScore = repetes(tirage);
      if (nouveauScore < score) {
        resultat = Object.fromEntries(donnees.postes.map(poste => [poste.id, tirage[poste.id]]));
        score = nouveauScore;
      }
    }
    donnees.semaines[lundi] = resultat;
    Store.set("metiers", donnees);
  },
  /** Un élève au hasard pour en remplacer un autre (ni absent, ni déjà en poste, ni sans métier, ni dans « exclure
   *  »), sinon null. */
  remplacant(exclure) {
    const donnees = this.data(),
      semaineNoms = donnees.semaines[this.semaine()] || {},
      occupes = new Set(Object.values(semaineNoms).flat()),
      abs = absents();
    const candidats = eleves().filter(
      eleve =>
        !donnees.exclus.includes(eleve) && !abs.includes(eleve) && !occupes.has(eleve) && !exclure.includes(eleve)
    );
    return candidats[Math.floor(Math.random() * candidats.length)] || null;
  },
  /** Dessine les métiers de la semaine : un bloc par poste, avec les élèves en place et les remplacements du jour. */
  rendre(conteneur) {
    this.conteneur = conteneur = conteneur || /** @type {HTMLElement} */ (this.conteneur);
    if (!conteneur?.isConnected) return;
    if (!this.data().semaines[this.semaine()]) {
      /* dossier de la classe pas encore lu : un tirage fait maintenant partirait dans le dossier à son retour et
         remplacerait l'historique des métiers (Dossier.enAttente) ; il se fera quand le dossier sera relié */
      if (Dossier.enAttente()) {
        conteneur.innerHTML = html`<div class="metiersEcran"><p>${DOSSIER_ATTENDU()}</p></div>`;
        return;
      }
      /* Glacis ouvert sur un autre poste : pas de tirage tout seul (deux tirages différents avant la synchronisation
         du dossier, chantier du 14 novembre 2026) ; un clic le fait ici */
      const autre = Dossier.autrePoste();
      if (autre) {
        const explication = `Glacis est aussi ouvert sur « ${autre.poste} » : les métiers de cette semaine ne sont pas tirés tout seuls ici, pour ne pas en tirer deux fois.`;
        conteneur.innerHTML = html`<div class="metiersEcran"><p>${explication}</p><button class="btn primary" id="metiersAttribuerMaintenant">Attribuer les métiers ici</button></div>`;
        elementExige("#metiersAttribuerMaintenant", conteneur).onclick = () => {
          this.attribuer();
          this.rendre();
          Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
        };
        return;
      }
      this.attribuer();
    }
    const donnees = this.data(),
      semaineNoms = donnees.semaines[this.semaine()],
      abs = absents(),
      remplacements = jour().remplacements || {};
    conteneur.innerHTML = html`<div class="metiersEcran"><div class="groupesBarre"><b>Semaine du ${dateTexte(lundiDe(maintenant()))}</b></div>
      <div class="metiersGrille" data-tour="metiers.grille">${donnees.postes.map(poste =>
        this.carteDuMetierHtml(poste, semaineNoms[poste.id] || [], abs, remplacements)
      )}</div>
</div>`;
    /* l'action principale (nouveau tirage) et les autres commandes : la capsule en bas de la fenêtre (charte § 14, article 5) */
    Panneaux.capsule(
      /** @type {HTMLElement} */ (conteneur.closest(".panel")),
      html`<button class="btn actionPrincipale" id="metiersRefaireTirage"
       title="Nouveau tirage des métiers : refait la semaine">${svg("de")}Nouveau tirage</button><span class="filet"></span>
       <button type="button" class="boutonPictogramme" id="metiersModifier"
       title="Les métiers de la classe : créer, renommer, supprimer" aria-label="Les métiers de la classe">${svg("crayonEdit")}</button>
       <button type="button" class="boutonPictogramme" id="metiersHistorique" title="Historique des métiers" aria-label="Historique des métiers">${svg("historique")}</button>
       <button type="button" class="boutonPictogramme" id="metiersElevesSansMetier" title="Élèves sans métier" aria-label="Élèves sans métier">${svg("personne")}</button>`
    );
    elementExige("#metiersRefaireTirage").onclick = async () => {
      if (await Dialogue.confirmer("Refaire le tirage des métiers de cette semaine ?", { ok: "Refaire" })) {
        this.attribuer();
        this.rendre();
        Crochets.annoncer("metiers:change"); // les widgets de l'Accueil suivent le nouveau tirage
      }
    };
    elementExige("#metiersElevesSansMetier").onclick = () => this.sansMetier();
    elementExige("#metiersHistorique").onclick = () => this.historique();
    elementExige("#metiersModifier").onclick = () => this.editer();
    conteneur.querySelectorAll("[data-eleve-a-remplacer]").forEach(
      corps =>
        (corps.onclick = () => {
          const n = /** @type {string} */ (corps.dataset.eleveARemplacer),
            choisi = this.remplacant(Object.values(remplacements));
          if (!encoreUnEleve(n)) return this.rendre();
          if (!choisi) return toast("Personne de disponible pour remplacer.", "warn");
          ecrireJour({ remplacements: { ...structuredClone(jour().remplacements || {}), [n]: choisi } });
          this.rendre();
        })
    );
    conteneur
      .querySelectorAll("[data-poste]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            this.changer(/** @type {string} */ (bouton.dataset.poste), /** @type {string} */ (bouton.dataset.eleve)))
      );
  },
  /** Ouvre le panneau « Remplacer » : la liste des élèves qui peuvent prendre la place de « nom » au poste « poste
   *  ». */
  changer(poste, nom) {
    /* le panneau est ouvert pour un autre prénom : on le rouvre pour celui-ci (basculer le fermait, sans effet : 26 novembre 2026) ;
       un second clic sur le même prénom le ferme toujours */
    const autreNom = document.getElementById("panneau-remplacementMetier") && this.chg !== nom;
    if (autreNom) Panneaux.fermer("remplacementMetier");
    this.chg = nom;
    Panneaux.basculer(
      "remplacementMetier",
      { titre: `Remplacer ${nom}`, icone: "groupe", largeur: 40, h: 26 },
      corps => {
        const donnees = this.data();
        corps.innerHTML = html`<div class="tags" data-choix-d-un-eleve>${OrdreDesPrenoms.eleves("metiers")
          .filter(eleve => !donnees.exclus.includes(eleve) && eleve !== nom)
          .map(eleve => html`<button class="tag" data-eleve="${eleve}">${eleve}</button>`)}</div>`;
        corps.querySelectorAll("[data-eleve]").forEach(
          element =>
            (element.onclick = () => {
              this.donnerLeMetier(this.semaine(), poste, nom, /** @type {string} */ (element.dataset.eleve));
              Panneaux.fermer("remplacementMetier");
              this.rendre();
              Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
            })
        );
      }
    );
  },
  /* une carte de la grille : icône, nom du métier, élèves (un absent montre son remplaçant ou le bouton « Remplacer ») */
  carteDuMetierHtml(poste, noms, abs, remplacements) {
    const prenom = (/** @type {string} */ eleve) =>
      html`<span class="tag" data-poste="${poste.id}" data-eleve="${eleve}">${eleve}</span>`;
    // un élève absent : son nom barré, puis son remplaçant du jour ou le bouton « Remplacer »
    const absent = (/** @type {string} */ eleve) => {
      const remplacant = remplacements[eleve]
        ? html`<span class="tag remplacantDuJour" data-poste="${poste.id}" data-eleve="${eleve}" title="Remplace ${eleve} aujourd'hui">${flecheDuRemplacant()}${remplacements[eleve]}</span>`
        : html`<button class="btn mini" data-eleve-a-remplacer="${eleve}">Remplacer</button>`;
      return html`<span class="tag absent" data-poste="${poste.id}" data-eleve="${eleve}">${eleve}</span>${remplacant}`;
    };
    const icone = html`<div class="metierIcone${imageDuMetier(poste.icone) ? " metiersImage" : ""}">${iconeDuMetierHtml(poste.icone)}</div>`;
    return html`<div class="metierCarte">${icone}<div class="metierNom">${poste.nom}</div>
        <div class="metierEleves">${noms.map(eleve => (abs.includes(eleve) ? absent(eleve) : prenom(eleve)))}</div></div>`;
  },
  /** Ouvre le panneau « Élèves sans métier » : un clic sur un prénom le met dans la liste ou l'en retire. */
  sansMetier() {
    Panneaux.basculer(
      "mtSans",
      { titre: "Élèves sans métier", icone: "groupe", largeur: 40, h: 28 },
      corps => (corps.id = "elevesSansMetier")
    );
    this.rendreSansMetier();
  },
  /** L'ordre des prénoms des métiers vient de changer : les listes ouvertes le suivent. */
  suivreLOrdre() {
    this.rendreSansMetier();
    this.rendreHist();
    // « Remplacer » et le choix d'un élève dans l'historique : les mêmes boutons, remis dans l'ordre
    const rangs = OrdreDesPrenoms.eleves("metiers"),
      rang = (/** @type {HTMLElement} */ { dataset }) => rangs.indexOf(dataset.eleve ?? dataset.eleveMetier ?? "");
    document.querySelectorAll("[data-choix-d-un-eleve]").forEach(liste => {
      const boutons = [.../** @type {NodeListOf<HTMLElement>} */ (liste.querySelectorAll(":scope > button"))];
      liste.append(...boutons.sort((premier, second) => rang(premier) - rang(second)));
    });
  },
  /** Dessine la liste des élèves sans métier (rien si sa fenêtre est fermée), ceux qui n'en ont jamais étant marqués. */
  rendreSansMetier() {
    const corps = $("#elevesSansMetier");
    if (!corps) return;
    const donnees = this.data();
    corps.innerHTML = html`<p class="small" style="margin-top:0">Ces élèves ne reçoivent jamais de métier.</p><div class="tags">${OrdreDesPrenoms.eleves(
      "metiers"
    ).map(
      eleve =>
        html`<button class="tag${donnees.exclus.includes(eleve) ? " vu" : ""}" data-eleve="${eleve}">${eleve}</button>`
    )}</div>`;
    corps.querySelectorAll("[data-eleve]").forEach(
      element =>
        (element.onclick = () => {
          const n = /** @type {string} */ (element.dataset.eleve);
          this.exclure(n, !(this.data().exclus || []).includes(n));
          this.rendreSansMetier();
        })
    );
  },
});

/* ---------- action de l'assistant (registre coeur/actions.js) : les métiers de la nouvelle semaine ---------- */
Actions.declarer({
  id: "metiers",
  rang: 60,
  nom: "Métiers de la semaine",
  icone: "groupe",
  priorite: 50,
  niveaux: ["proposer", "auto"],
  description:
    "Le premier jour de classe de la semaine : attribue les métiers selon la rotation habituelle (élèves sans métier respectés), sans attendre l’ouverture de l’onglet Métiers.",
  /** La proposition de la journée : attribuer les métiers en début de semaine, si la rotation n'est pas encore
   *  faite. */
  quand(/** @type {SituationDesMetiers} */ situation) {
    if (!situation.dossier || Dossier.enAttente() || !(/** @type {{ecole: boolean}} */ (situation.classe).ecole))
      return null;
    const donnees = Metiers.data(),
      sem = Metiers.semaine();
    if (donnees.semaines[sem] || !donnees.postes.length || !eleves().some(eleve => !donnees.exclus.includes(eleve)))
      return null;
    return {
      cle: "metiers:" + sem,
      titre: "Attribuer les métiers de la semaine",
      bouton: "Attribuer les métiers",
      raison:
        "Nouvelle semaine : la rotation n’est pas encore faite. Elle tient compte des semaines passées et des élèves sans métier ; l’onglet Métiers permet ensuite de changer un prénom.",
      gestes: [{ nom: "Ouvrir les métiers", faire: () => Tirage.ouvrir("metiers") }],
    };
  },
  /** Fait la proposition : attribue les métiers et prévient l'Accueil. */
  async faire() {
    const sem = Metiers.semaine();
    if (Metiers.data().semaines[sem] || Dossier.enAttente()) return null;
    Metiers.attribuer();
    Metiers.rendre();
    Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
    return { texte: "Métiers de la semaine attribués", donnees: { semaine: sem } };
  },
  /** Annule la proposition : efface les métiers attribués cette semaine-là. */
  async annuler(/** @type {{semaine: string}} */ x) {
    const donnees = structuredClone(Metiers.data());
    delete donnees.semaines[x.semaine];
    Store.set("metiers", donnees);
    Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
  },
});

/** Les élèves de chaque métier d'une semaine, chaque prénom passé par « remplacer ».
 *  @param {Object<string, string[]>} semaine @param {import("./prenoms-suivis.js").RemplacerPrenom} remplacer */
const semaineRemplacee = (semaine, remplacer) =>
  Object.fromEntries(Object.entries(semaine).map(([poste, noms]) => [poste, prenomsRemplaces(noms, remplacer)]));
PrenomsSuivis.declarer({
  lieu: "Métiers",
  cle: "metiers",
  lire: () => Metiers.data(),
  /** Les élèves sans métier, et les métiers de toutes les semaines. */
  remplacer: (donnees, remplacer) => ({
    ...donnees,
    exclus: prenomsRemplaces(donnees.exclus, remplacer),
    semaines: Object.fromEntries(
      Object.entries(donnees.semaines || {}).map(([lundi, semaine]) => [lundi, semaineRemplacee(semaine, remplacer)])
    ),
  }),
  ecrire: donnees => Metiers.enregistrer(donnees),
});
PrenomsSuivis.declarerDuJour({
  lieu: "Métiers",
  section: "remplacements",
  // un élève absent (la clé) et celui qui le remplace (la valeur) ; un remplaçant effacé laisse la place vide
  remplacer: (remplacements, remplacer) =>
    Object.fromEntries(
      Object.entries(clesRemplacees(remplacements, remplacer)).flatMap(([absent, nom]) => {
        const remplacant = remplacer(nom);
        return remplacant === null ? [] : [[absent, remplacant]];
      })
    ),
  ecrire: (remplacements, date) => ecrireJour({ remplacements }, date),
});

export { DOSSIER_ATTENDU, iconeDuMetierHtml, semaineAvecEchange, Metiers };
