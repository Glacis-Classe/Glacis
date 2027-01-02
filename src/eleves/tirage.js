/* Tirage au sort.
   - tour équitable : chacun passe une fois avant que quelqu'un repasse ; en cours double, chaque niveau a le sien
   - absents exclus (réinitialisés chaque jour)
   - élèves « hors tirage » : jamais tirés au hasard, mais visibles parmi les autres ; clic droit ou appui long sur un
     prénom = « préparé » pour le prochain tirage (petit point discret)
   Couche : fonctions (eleves/). Emploie coeur/ (panneaux, lanceur) et panneau-eleves.js (la fenêtre où il s'affiche).
   Données : écrit tirage (reglages/tirage.json : passes du tour, nombre tiré) ; les absents viennent du fichier du
     jour.
   Accroches : déclare la fonction « Élèves » du lanceur (Lanceur.declarerFonction, f:tirage) et ses prénoms
     (PrenomsSuivis) ; écoute « eleve:efface » (l'élève préparé) ; retablir : on ne touche pas à son état de l'extérieur.
   Pourquoi ainsi : boucle écrite avec panneau-eleves.js et appel.js : le tirage s'ouvre dans le panneau, l'appel le
     met à jour. */
import { Crochets } from "../coeur/crochets.js";
import { melanger } from "../coeur/hasard.js";
import { svg } from "../coeur/icones.js";
import { Lanceur } from "../coeur/lanceur.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { son } from "../coeur/son-et-ecran.js";
import { Store } from "../coeur/stockage.js";
import { disposerLesPrenoms } from "./colonnes-de-prenoms.js";
import {
  absents,
  coursDouble,
  duNiveau,
  eleves,
  encoreUnEleve,
  horsTirage,
  niveauDe,
  niveauxClasse,
} from "./eleves-et-appel.js";
import { OrdreDesPrenoms } from "./ordre-des-prenoms.js";
import { afficherOngletEleves, choisirOngletEleves, monterEnTeteEleves, PanneauAppel } from "./panneau-eleves.js";
import { prenomsRemplaces, PrenomsSuivis } from "./prenoms-suivis.js";

/* les boutons « Combien ? » : tirer 1 à 4 élèves à la fois */
const COMBIEN_TIRER = [1, 2, 3, 4].map(
  combien => html`<button class="btn" data-nombre-tires="${combien}">${combien}</button>`
);
/** l'info-bulle du bouton d'un élève : absent, déjà tiré dans ce tour, ou rien
 *  @param {boolean} absent l'élève est absent @param {boolean} dejaPasse il est déjà passé dans ce tour @returns {string} */
function titreDuBouton(absent, dejaPasse) {
  if (absent) return "Absent·e à l'appel";
  return dejaPasse ? "Déjà tiré·e dans ce tour" : "";
}
/** L'état du tirage (reglages/tirage.json) : les élèves déjà passés dans le tour, le nombre à tirer, le niveau choisi.
 *  @typedef {{passes: string[], nombre?: number, niveau?: string}} EtatDuTirage */
/** Le tirage au sort des élèves : tour équitable, absents exclus, élèves hors tirage, élève « préparé ». `Tirage.ouvrir(onglet)` ouvre le panneau Élèves. */
const Tirage = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {{prepare?: ?string}} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Remet le tirage à zéro (nouvelle classe de l'édition Remplaçant). @param {object} etat */
  enregistrer(etat) {
    Store.set("tirage", etat);
  },
  /** @type {?string} l'élève préparé pour le prochain tirage */
  prepare: null,
  enCours: false,
  /** L'état du tirage, sans les élèves qui ne sont plus dans la classe. @returns {EtatDuTirage} */
  etat() {
    const etat = Store.get("tirage");
    return { ...etat, passes: (etat.passes || []).filter((/** @type {string} */ eleve) => eleves().includes(eleve)) };
  },
  /* le panneau Élèves (onglets Tirage, Groupes, Métiers ; l'appel a le sien) : panneau-eleves.js */
  /** Ouvre ou ferme le panneau Élèves. @param {string} [onglet] l'onglet à montrer ; sans lui, le panneau bascule */
  ouvrir(onglet) {
    if (onglet === "appel") return PanneauAppel.ouvrir();
    if (onglet) choisirOngletEleves(onglet);
    const panneau = $("#panneau-tirage");
    if (panneau && !onglet) {
      Panneaux.fermer("tirage");
      return;
    }
    if (panneau) {
      Panneaux.devant(panneau);
      afficherOngletEleves();
      return;
    }
    Panneaux.ouvrir(
      "tirage",
      { titre: "Élèves", icone: "de", largeur: 62, h: 42, agrandir: true },
      (/** @type {HTMLElement} */ conteneur, panneauOuvert) => {
        conteneur.innerHTML = html`<div class="elevesContenu" id="elevesOngletContenu"></div>`;
        monterEnTeteEleves(panneauOuvert); // les modes en icônes, l'écrou des règles, le « ? » : dans l'en-tête
        afficherOngletEleves();
      }
    );
  },
  /* en cours double : tirer parmi tous ou parmi les élèves d'un niveau */
  /** Le niveau parmi lequel on tire (null : toute la classe). @returns {?string} */
  niveauTire() {
    const { niveau } = this.etat();
    return coursDouble() && niveau && niveauxClasse().includes(niveau) ? niveau : null;
  },
  /** Les élèves déjà passés qui le restent quand un nouveau tour commence : ceux des autres niveaux, quand on tire parmi
   *  un seul. @param {string[]} passes @returns {string[]} */
  passesGardes(passes) {
    const niveau = this.niveauTire();
    return niveau ? passes.filter(eleve => niveauDe(eleve) !== niveau) : [];
  },
  /** Les boutons « Parmi tous / les CP / les CE1 » du cours double. @returns {string} HTML */
  parmiHtml() {
    const niveauChoisi = this.niveauTire() ?? "tous";
    const bouton = (/** @type {string} */ niveau) =>
      html`<button class="btn${niveauChoisi === niveau ? " on" : ""}" data-tirage-niveau="${niveau}">${niveau === "tous" ? "tous" : "les " + niveau}</button>`;
    return html`<div class="boutonsSegmentes">Parmi ${["tous", ...niveauxClasse()].map(bouton)}</div>`;
  },
  /* l'onglet Tirage du panneau Élèves */
  /** Dessine l'onglet Tirage. @param {HTMLElement} conteneur la zone de l'onglet */
  construire(conteneur) {
    conteneur.innerHTML = html`<div class="colonnePleineHauteur">
      <div class="tirageResultats vide" id="tirageResultatsZone"></div>
      <div class="tirageReglages" data-tour="tirage.reglages">${coursDouble() ? this.parmiHtml() : ""}<div class="boutonsSegmentes">Combien ? ${COMBIEN_TIRER}</div></div>
      <div class="tags" id="tirageEleves"></div>
    </div>`;
    /* l'action principale et « Nouveau tour » : la capsule en bas de la fenêtre (charte § 14, article 5) */
    Panneaux.capsule(
      /** @type {HTMLElement} */ (conteneur.closest(".panel")),
      html`<button class="btn actionPrincipale" id="btnTirer">${svg("de")}Tirer au sort</button><span class="filet"></span><button
        type="button" class="boutonPictogramme" id="tirageNouveauTour">${svg("actualiser")}</button>`
    );
    conteneur.querySelectorAll("[data-nombre-tires]").forEach(
      element =>
        (element.onclick = () => {
          const etat = this.etat();
          etat.nombre = +(/** @type {string} */ (element.dataset.nombreTires));
          Store.set("tirage", etat);
          this.rendreNombre();
        })
    );
    conteneur.querySelectorAll("[data-tirage-niveau]").forEach(
      element =>
        (element.onclick = () => {
          const etat = this.etat();
          etat.niveau = element.dataset.tirageNiveau;
          Store.set("tirage", etat);
          conteneur
            .querySelectorAll("[data-tirage-niveau]")
            .forEach(voisin => voisin.classList.toggle("on", voisin === element));
          this.nommerLeNouveauTour();
          this.rendreTags();
        })
    );
    elementExige("#btnTirer").onclick = () => this.tirer();
    elementExige("#tirageNouveauTour").onclick = () => {
      const etat = this.etat();
      etat.passes = this.passesGardes(etat.passes);
      Store.set("tirage", etat);
      this.rendreTags();
    };
    this.nommerLeNouveauTour();
    this.rendreNombre();
    this.dire("Qui va être choisi ?");
    this.rendreTags();
  },
  /** Le bouton « Nouveau tour » dit qui peut repasser : toute la classe, ou le niveau choisi. */
  nommerLeNouveauTour() {
    const niveau = this.niveauTire(),
      nom = niveau ? `Nouveau tour : les ${niveau} peuvent repasser` : "Nouveau tour : tout le monde peut repasser",
      bouton = elementExige("#tirageNouveauTour");
    bouton.title = nom;
    bouton.setAttribute("aria-label", nom);
  },
  /** Un message à la place des prénoms tirés ; dans une classe sans élèves, il le dit et propose d'en ajouter.
   *  @param {string} message */
  dire(message) {
    const resultat = /** @type {ElementDePage} */ ($("#tirageResultatsZone")),
      sansEleves = !eleves().length;
    resultat.className = "tirageResultats vide";
    resultat.innerHTML = sansEleves
      ? html`<div class="tirageEmplacement"><div>Aucun élève dans la classe.
          <button class="btn actionPrincipale" id="tirageAjouterEleves">${svg("eleves")}Ajouter les élèves</button></div></div>`
      : html`<div class="tirageEmplacement">${message}</div>`;
    const ajout = $("#tirageAjouterEleves");
    if (ajout) ajout.onclick = () => Crochets.annoncer("classe:ouvrir");
    elementExige("#btnTirer").disabled = sansEleves;
  },
  /** Allume le bouton du nombre d'élèves à tirer (1 à 4) choisi dans les réglages du tirage. */
  rendreNombre() {
    const n = this.etat().nombre || 1;
    document
      .querySelectorAll("#panneau-tirage [data-nombre-tires]")
      .forEach(element => element.classList.toggle("on", +(/** @type {string} */ (element.dataset.nombreTires)) === n));
  },
  /** Dessine les prénoms du tirage, un bouton par élève. */
  rendreTags() {
    const zoneTags = $("#tirageEleves");
    if (!zoneTags) return;
    // les premiers prénoms viennent d'être ajoutés : le tirage s'ouvre
    if ($("#tirageAjouterEleves") && eleves().length) this.dire("Qui va être choisi ?");
    zoneTags.replaceChildren(...OrdreDesPrenoms.eleves("tirage").map(nom => this.boutonDUnEleve(nom)));
    this.marquerLesPrenoms();
    disposerLesPrenoms(zoneTags, "tirage");
  },
  /** Le bouton d'un élève. Un clic, Entrée ou Espace : il est passé dans ce tour, ou ne l'est plus. Un appui long ou un
   *  clic droit : il est préparé pour le prochain tirage. @param {string} nom @returns {HTMLElement} */
  boutonDUnEleve(nom) {
    const bouton = el("button", { class: "tag", type: "button" }, html`${nom}`);
    /** @type {ReturnType<typeof setTimeout>|undefined} */
    let minut;
    let long = false; // cet appui a déjà préparé l'élève : le clic qui le termine ne compte pas
    const abandonner = () => clearTimeout(minut);
    bouton.addEventListener("pointerdown", evenement => {
      long = false;
      if (evenement.button !== 0) return;
      minut = setTimeout(() => {
        long = true;
        this.preparer(nom);
      }, 650);
    });
    bouton.addEventListener("keydown", evenement => {
      long = false; // la touche Menu ouvre le même menu, sans appui avant elle
      if (evenement.repeat && evenement.key === "Enter") evenement.preventDefault(); // Entrée gardée enfoncée : un seul geste
    });
    for (const fin of ["pointerup", "pointerleave", "pointercancel"]) bouton.addEventListener(fin, abandonner);
    bouton.addEventListener("click", evenement => {
      const auClavier = evenement.detail === 0;
      if (auClavier || !long) this.basculerLePassage(nom);
    });
    // au doigt, l'appui long ouvre aussi le menu du clic droit : il ne prépare pas l'élève une seconde fois
    bouton.addEventListener("contextmenu", evenement => {
      evenement.preventDefault();
      abandonner();
      if (!long) this.preparer(nom);
      long = true;
    });
    return bouton;
  },
  /** Marque chaque prénom affiché : hors du niveau choisi, absent, déjà passé dans ce tour, préparé. Les boutons restent
   *  en place : celui qu'on tient encore ne doit pas être remplacé sous le doigt. */
  marquerLesPrenoms() {
    const { passes } = this.etat(),
      niveau = this.niveauTire(),
      listeDesAbsents = absents();
    document.querySelectorAll("#tirageEleves .tag").forEach(bouton => {
      const nom = /** @type {string} */ (bouton.textContent),
        absent = listeDesAbsents.includes(nom),
        passe = passes.includes(nom);
      bouton.classList.toggle("horsDuNiveau", !!niveau && niveauDe(nom) !== niveau);
      bouton.classList.toggle("absent", absent);
      bouton.classList.toggle("dejaPasse", passe);
      bouton.classList.toggle("prepare", this.prepare === nom);
      bouton.title = titreDuBouton(absent, passe);
    });
  },
  /** L'élève est passé dans ce tour, ou ne l'est plus ; sans effet sur un absent. @param {string} nom */
  basculerLePassage(nom) {
    if (absents().includes(nom) || !encoreUnEleve(nom)) return;
    const etat = this.etat();
    etat.passes = etat.passes.includes(nom) ? etat.passes.filter(eleve => eleve !== nom) : [...etat.passes, nom];
    Store.set("tirage", etat);
    this.marquerLesPrenoms();
  },
  /** Prépare un élève (il sera tiré en premier) ; un second appel sur le même prénom l'annule. @param {string} nom */
  preparer(nom) {
    if (absents().includes(nom)) return;
    this.prepare = this.prepare === nom ? null : nom;
    this.marquerLesPrenoms();
  },
  /** Choisit les élèves du tirage au sort : le préparé d'abord, puis au hasard parmi ceux qui ne sont pas encore
   *  passés. */
  choisir() {
    const etat = this.etat(),
      abs = absents(),
      hors = horsTirage();
    const presents = duNiveau(eleves(), this.niveauTire()).filter(eleve => !abs.includes(eleve));
    const eligibles = presents.filter(eleve => !hors.includes(eleve));
    const voulu = Math.min(etat.nombre || 1, presents.length);
    /** @type {string[]} */
    const choix = [];
    if (this.prepare && presents.includes(this.prepare)) choix.push(this.prepare);
    const hasard = (/** @type {string[]} */ liste) => liste[Math.floor(Math.random() * liste.length)];
    let passes = [...etat.passes];
    while (choix.length < voulu) {
      let pool = eligibles.filter(eleve => !passes.includes(eleve) && !choix.includes(eleve));
      if (!pool.length) {
        passes = [...new Set([...this.passesGardes(passes), ...choix])];
        pool = eligibles.filter(eleve => !choix.includes(eleve));
      } // tout le monde est passé : nouveau tour (en cours double, du seul niveau choisi)
      if (!pool.length) break;
      choix.push(hasard(pool));
    }
    for (const eleve of choix) if (!passes.includes(eleve)) passes.push(eleve);
    etat.passes = passes;
    Store.set("tirage", etat);
    this.prepare = null;
    return { choix: melanger(choix), presents };
  },
  /** Tire au sort et anime le résultat : des prénoms défilent dans chaque case, puis le prénom choisi s'affiche. */
  tirer() {
    if (this.enCours) return;
    const resultat = /** @type {ElementDePage} */ ($("#tirageResultatsZone"));
    const { choix, presents } = this.choisir();
    if (!choix.length)
      return this.dire(presents.length ? "Les élèves présents sont tous hors tirage." : "Personne n'est présent.");
    this.enCours = true;
    elementExige("#btnTirer").disabled = true;
    resultat.className = "tirageResultats";
    resultat.innerHTML = html`${choix.map(() => html`<div class="tirageEmplacement tirageEmplacementTourne"></div>`)}`;
    const slots = [...resultat.children];
    let finis = 0;
    slots.forEach((fente, i) => {
      const duree = 1500 + i * 450;
      const debut = performance.now();
      let dernier = "";
      /** Un pas de l'animation : change le prénom affiché, ou affiche le prénom choisi quand la durée est écoulée. */
      const pas = () => {
        const e = performance.now() - debut;
        if (e >= duree) {
          fente.textContent = choix[i];
          fente.className = "tirageEmplacement tirageEmplacementApparu";
          if (++finis === slots.length) {
            this.enCours = false;
            const boutonTirer = $("#btnTirer");
            if (boutonTirer) boutonTirer.disabled = false;
            this.rendreTags();
            son([
              [660, 0, 0.15, 0.12],
              [990, 0.1, 0.25, 0.12],
            ]);
          }
          return;
        }
        let n;
        do {
          n = presents[Math.floor(Math.random() * presents.length)];
        } while (presents.length > 1 && n === dernier);
        dernier = n;
        fente.textContent = n;
        setTimeout(pas, 50 + 220 * Math.pow(e / duree, 2.2));
      };
      pas();
    });
  },
};

Lanceur.declarerFonction({
  cle: "f:tirage",
  act: "tirage",
  nom: "Élèves",
  icone: "eleves",
  desc: "L'appel, le tirage au sort, les groupes, les métiers",
  ouvrir: () => Tirage.ouvrir(),
  rang: 1,
  panneauId: "tirage",
});

PrenomsSuivis.declarer({
  lieu: "Tirage au sort",
  cle: "tirage",
  lire: () => /** @type {EtatDuTirage} */ (Store.get("tirage")),
  remplacer: (etat, remplacer) => ({ ...etat, passes: prenomsRemplaces(etat.passes, remplacer) }),
  ecrire: etat => Tirage.enregistrer(etat),
});

Crochets.sur("eleve:efface", prenom => {
  if (Tirage.prepare === prenom) Tirage.retablir({ prepare: null });
});

export { titreDuBouton, Tirage };
