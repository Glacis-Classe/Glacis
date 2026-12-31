/* Élèves de la classe : le panneau pour les ajouter, renommer, ordonner, retirer, réintégrer, effacer.
   Couche : fonctions (eleves/). Emploie coeur/ (stockage, dialogues, application), calendrier/, classe-donnees.js (ce que
     chaque geste change), classe-arrivees.js (ajouter, coller une liste), prenoms-suivis.js (un prénom changé partout),
     effacer-un-eleve.js et recherche-d-un-prenom.js, cantine.js et metiers.js (un élève retiré).
   Données : écrit eleves (reglages/eleves.json : liste, hors tirage, niveaux, niveau de chacun, dates d'entrée et de
     sortie, élèves partis, prénoms oubliés) par Classe.enregistrer et Classe.modifier.
   Accroches : un renommage passe par PrenomsSuivis.renommer (chaque module qui garde des prénoms s'y est inscrit) ; un
     retrait appelle retirerEleve de Metiers et de Cantine ; toutRafraichir redessine l'appli ; émet « classe:niveaux »
     quand les niveaux de la classe changent (le fichier Excel de l'emploi du temps les suit : journee/edt-excel-export.js).
   Pourquoi ainsi : ce module est en haut du dossier : personne ne l'emploie dans eleves/ ; il n'emploie pas journee/
     (EdtNiveaux passe par l'accroche « classe:niveaux »). */
import { toutRafraichir } from "../coeur/application.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { DialogueProtege, garderLeTexte } from "../coeur/dialogue-protege.js";
import { DroitsAcces } from "../coeur/droits-acces.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { Cantine } from "./cantine.js";
import { ajouterUnEleve, remplacerLaListe } from "./classe-arrivees.js";
import { redessinerSansCouperLaSaisie, suivreLePrenom } from "./classe-curseur.js";
import { demanderLeDernierJour } from "./classe-depart.js";
import {
  dateEcrite,
  eleveReintegre,
  eleveRetire,
  prenomChange,
  prenomLaisseDeCote,
  prenomNettoye,
} from "./classe-donnees.js";
import { lignesDesEleves, tableauDesAnciens } from "./classe-lignes.js";
import { EffacerUnEleve } from "./effacer-un-eleve.js";
import { anciens, eleves, encoreUnEleve, horsTirage, NIVEAUX, niveauxClasse, oublies } from "./eleves-et-appel.js";
import { Metiers } from "./metiers.js";
import { PrenomsARattacher } from "./prenoms-a-rattacher.js";
import { memePrenom, PrenomsSuivis } from "./prenoms-suivis.js";
import { RechercheDUnPrenom } from "./recherche-d-un-prenom.js";

/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */

/* ce que dit la liste, sous les niveaux */
const AIDE_DE_LA_LISTE =
  "Dans l'ordre du cahier d'appel. Un prénom modifié est mis à jour partout. La date d'entrée sert à l'appel et aux statistiques du registre (un élève n'est compté qu'à partir de cette date).";
/** Les boutons des niveaux de la classe : cocher ou décocher un niveau (au moins un reste choisi).
 *  @param {HTMLElement} conteneur le tableau @param {(regle: (donnees: DonneesDesEleves) => unknown) => unknown} modifier */
function brancherChoixDesNiveaux(conteneur, modifier) {
  conteneur.querySelectorAll("[data-niv]").forEach(
    element =>
      (element.onclick = () => {
        modifier(e => {
          const niveauxChoisis = [...niveauxClasse()],
            niveau = /** @type {string} */ (element.dataset.niv),
            i = niveauxChoisis.indexOf(niveau);
          if (i >= 0) {
            if (niveauxChoisis.length === 1) return;
            niveauxChoisis.splice(i, 1);
          } else niveauxChoisis.push(niveau);
          e.niveaux = NIVEAUX.filter(niveau => niveauxChoisis.includes(niveau));
        });
        Crochets.annoncer("classe:niveaux"); // le fichier Excel de l'emploi du temps suit les niveaux
      })
  );
}
const ELEVES_DE_LA_CLASSE = declarerEcranProtege("Élèves de la classe", {
  fenetres: ["classe", "chercherPrenom"],
  saisies: "#classeNouvelEleve",
});

/** Les élèves de la classe : ajouter, renommer, ordonner, retirer, niveaux, élèves partis. `Classe.enregistrer` et `Classe.modifier` écrivent reglages/eleves.json. */
const Classe = {
  /** @type {?HTMLElement} la zone du panneau, tant qu'il est ouvert */
  corps: null,
  /** Ouvre le panneau « Élèves de la classe » (ou le ferme) : changer la liste demande le code, d'où qu'on vienne. */
  async ouvrir() {
    if (!(await Code.exiger(ELEVES_DE_LA_CLASSE))) return;
    Panneaux.basculer(
      "classe",
      { titre: "Élèves de la classe", icone: "eleves", largeur: 62, h: 46 },
      (/** @type {HTMLElement} */ conteneur) => {
        this.corps = conteneur;
        this.rendre();
        this.chercherLesPrenomsSansEleve();
      }
    );
  },
  /** Redessine le panneau, s'il est ouvert ; le prénom que l'on est en train d'écrire n'est pas coupé. */
  rendre() {
    const conteneur = this.corps;
    if (conteneur?.isConnected) redessinerSansCouperLaSaisie(conteneur, () => this.dessiner(conteneur));
  },
  /** Dessine le tableau des élèves, la liste des anciens élèves et branche leurs boutons.
   *  @param {HTMLElement} conteneur la zone du panneau */
  dessiner(conteneur) {
    const noms = eleves(),
      elevesHorsTirage = horsTirage(),
      sansMetier = Metiers.data().exclus || [],
      anc = anciens().filter(eleve => !noms.includes(eleve));
    const niveaux = niveauxClasse(),
      dbl = niveaux.length > 1;
    // les morceaux de l'écran : niveaux, en-têtes du tableau, champ d'ajout
    const boutonNiveau = (/** @type {string} */ niveau) =>
      html`<button class="btn mini${niveaux.includes(niveau) ? " on" : ""}" data-niv="${niveau}">${niveau}</button>`;
    const boutonsDesNiveaux = NIVEAUX.map(boutonNiveau),
      aideNiveaux = dbl
        ? "Cours double : chaque élève a son niveau."
        : "Cliquez sur un second niveau pour un cours double.";
    const enTetes = html`<th></th><th>Prénom</th>${dbl ? html`<th>Niveau</th>` : ""}<th title="Premier jour dans la classe">Entrée</th><th
      title="Peut être désigné par le tirage au sort">Tirage</th><th title="Reçoit un métier dans la rotation">Métiers</th><th></th>`;
    const ajouter = html`<input type="text" id="classeNouvelEleve" aria-label="Prénom du nouvel élève"
      placeholder="Prénom du nouvel élève" maxlength="30"><label class="small">entré·e le <input type="date" id="classeNouvelEleveDate"
      value="${texteDeLaDate(maintenant())}"></label><button class="btn actionPrincipale" id="classeAjouter">Ajouter</button>`;
    conteneur.innerHTML = html`<div class="classeEcran">
      <div class="ligne classeNiveaux"><b>Niveaux de la classe :</b>${boutonsDesNiveaux}<span class="small">${aideNiveaux}</span></div>
      <p class="small" style="margin-top:0">${AIDE_DE_LA_LISTE}</p>
      ${PrenomsARattacher.html(noms)}<table class="classeTableau"><thead><tr>${enTetes}</tr></thead><tbody>
      ${lignesDesEleves(noms, elevesHorsTirage, sansMetier, niveaux, dbl)}
      </tbody></table>
      <div class="ligne">${ajouter}
        <span style="flex:1"></span><span class="small">${noms.length} élève${noms.length > 1 ? "s" : ""}</span></div>
      <div class="ligne"><button class="btn" id="classeTrierAlphabetique">Trier par ordre alphabétique</button><button
          class="btn" id="classeRemplacerListe">Remplacer toute la liste (nouvelle année)…</button><button
          class="btn" id="classeChercherPrenom">Chercher un prénom…</button></div>
      ${tableauDesAnciens(anc)}</div>`;
    this.brancherLignes(conteneur, noms);
    this.brancherAnciens(conteneur);
    PrenomsARattacher.brancher(conteneur, {
      rattacher: (prenom, eleve) => this.changerPrenom(prenom, eleve, `« ${prenom} » est rattaché à « ${eleve} ».`),
      laisserDeCote: prenom => this.modifier(e => prenomLaisseDeCote(e, prenom)),
      effacer: prenom => EffacerUnEleve.demander(prenom),
    });
    this.brancherAjout(conteneur);
    elementExige("#classeChercherPrenom", conteneur).onclick = () =>
      RechercheDUnPrenom.ouvrir("", { effacer: prenom => EffacerUnEleve.demander(prenom) });
  },
  /* date d'entrée ou de sortie d'un élève ; une sortie effacée retire la date. Le panneau montre déjà la date : il n'est
   pas redessiné, ce qui couperait l'année en train d'être tapée */
  /** @param {string} n le prénom @param {"entree"|"sortie"} champ @param {string} valeur la date AAAA-MM-JJ */
  dater(n, champ, valeur) {
    if (!encoreUnEleve(n)) return this.rendre();
    const donnees = structuredClone(Store.get("eleves"));
    dateEcrite(donnees, n, champ, valeur);
    this.enregistrer(donnees);
    toutRafraichir();
  },
  /* gestes du tableau des élèves : prénom, entrée, niveau, tirage, métiers, monter / descendre, retirer */
  /** @param {HTMLElement} conteneur le tableau @param {string[]} noms les prénoms, dans l'ordre des lignes */
  brancherLignes(conteneur, noms) {
    conteneur.querySelectorAll("[data-nom]").forEach((/** @type {ElementDePage} */ element) => {
      let ancien = noms[+(/** @type {string} */ (element.dataset.nom))];
      suivreLePrenom(/** @type {HTMLInputElement} */ (/** @type {unknown} */ (element)), saisi => {
        this.renommer(ancien, saisi);
        ancien = prenomNettoye(saisi) || ancien; // la suite, tapée avant que la fenêtre soit redessinée, part de ce prénom
      });
    });
    conteneur.querySelectorAll("[data-date-entree]").forEach(
      (/** @type {ElementDePage} */ element) =>
        (element.onchange = () => {
          if (element.value) this.dater(/** @type {string} */ (element.dataset.dateEntree), "entree", element.value);
        })
    );
    conteneur.querySelectorAll("[data-niveau-eleve]").forEach(
      (/** @type {ElementDePage} */ element) =>
        (element.onchange = () => {
          const n = /** @type {string} */ (element.dataset.niveauEleve);
          if (!encoreUnEleve(n)) return this.rendre();
          this.modifier(e => void (e.niveau = { ...(e.niveau || {}), [n]: /** @type {string} */ (element.value) }));
        })
    );
    brancherChoixDesNiveaux(conteneur, regle => this.modifier(regle));
    conteneur
      .querySelectorAll("[data-date-sortie]")
      .forEach(
        (/** @type {ElementDePage} */ element) =>
          (element.onchange = () =>
            this.dater(
              /** @type {string} */ (element.dataset.dateSortie),
              "sortie",
              /** @type {string} */ (element.value)
            ))
      );
    conteneur.querySelectorAll("[data-tirage-exclu]").forEach(
      (/** @type {ElementDePage} */ element) =>
        (element.onchange = () => {
          const n = noms[+(/** @type {string} */ (element.dataset.tirageExclu))];
          if (!encoreUnEleve(n)) return this.rendre();
          this.modifier(e => {
            const hors = new Set(e.horsTirage || []);
            element.checked ? hors.delete(n) : hors.add(n);
            e.horsTirage = [...hors];
          });
        })
    );
    conteneur.querySelectorAll("[data-metier-exclu]").forEach(
      (/** @type {ElementDePage} */ element) =>
        (element.onchange = () => {
          Metiers.exclure(noms[+(/** @type {string} */ (element.dataset.metierExclu))], !element.checked);
          this.apres();
        })
    );
    conteneur.querySelectorAll("[data-monter-eleve]").forEach(
      element =>
        (element.onclick = () =>
          this.modifier(e => {
            const i = +(/** @type {string} */ (element.dataset.monterEleve));
            [e.liste[i - 1], e.liste[i]] = [e.liste[i], e.liste[i - 1]];
          }))
    );
    conteneur.querySelectorAll("[data-descendre-eleve]").forEach(
      element =>
        (element.onclick = () =>
          this.modifier(e => {
            const i = +(/** @type {string} */ (element.dataset.descendreEleve));
            [e.liste[i + 1], e.liste[i]] = [e.liste[i], e.liste[i + 1]];
          }))
    );
    conteneur
      .querySelectorAll("[data-del]")
      .forEach(element => (element.onclick = () => this.retirer(noms[+(/** @type {string} */ (element.dataset.del))])));
  },
  /* gestes des anciens élèves : date de sortie, réintégrer, effacer */
  /** @param {HTMLElement} conteneur la zone du panneau */
  brancherAnciens(conteneur) {
    conteneur.querySelectorAll("[data-rei]").forEach(
      element =>
        (element.onclick = () => {
          const n = /** @type {string} */ (element.dataset.rei);
          this.modifier(e => eleveReintegre(e, n));
          toast(`${n} est de retour dans la classe.`);
        })
    );
    conteneur
      .querySelectorAll("[data-oub]")
      .forEach(
        element => (element.onclick = () => EffacerUnEleve.demander(/** @type {string} */ (element.dataset.oub)))
      );
  },
  /* ajout d'un élève (bouton ou Entrée), tri alphabétique, remplacement de toute la liste */
  /** @param {HTMLElement} conteneur la zone du panneau */
  brancherAjout(conteneur) {
    /** Ajoute l'élève tapé (prénom et date d'entrée) ; s'il n'entre pas dans la classe, son prénom revient dans le champ. */
    const ajouter = async () => {
      const champ = /** @type {HTMLInputElement} */ (
          /** @type {unknown} */ (elementExige("#classeNouvelEleve", conteneur))
        ),
        n = prenomNettoye(champ.value),
        dateEntree =
          /** @type {HTMLInputElement} */ ($("#classeNouvelEleveDate", conteneur)).value || texteDeLaDate(maintenant());
      if (!n) return;
      champ.value = ""; // prêt pour l'élève suivant, curseur compris
      champ.focus();
      let ajoute = false;
      await this.aSonTour(async () => {
        ajoute = await ajouterUnEleve(n, dateEntree, this.gestesDeLaListe());
      });
      if (ajoute) return;
      garderLeTexte("Nouvel élève", n);
      const champActuel = /** @type {HTMLInputElement|null} */ ($("#classeNouvelEleve", conteneur));
      if (champActuel && !champActuel.value) champActuel.value = n;
    };
    elementExige("#classeAjouter", conteneur).onclick = ajouter;
    elementExige("#classeNouvelEleve", conteneur).onkeydown = evenement => {
      if (evenement.key === "Enter") ajouter();
    };
    elementExige("#classeTrierAlphabetique", conteneur).onclick = async () => {
      if (await DialogueProtege.confirmer("Ranger les élèves par ordre alphabétique ?", { ok: "Trier" }))
        this.modifier(e => e.liste.sort((premier, second) => premier.localeCompare(second, "fr")));
    };
    elementExige("#classeRemplacerListe", conteneur).onclick = () =>
      this.aSonTour(() => remplacerLaListe(this.gestesDeLaListe()));
  },
  /** De quoi changer la liste sans redessiner (les autres données n'ont pas encore suivi), puis tout redessiner. */
  gestesDeLaListe() {
    return {
      changer: (/** @type {(donnees: DonneesDesEleves) => void} */ modification) =>
        this.modifier(modification, { redessiner: false }),
      redessiner: () => this.apres(),
    };
  },
  /** Enregistre la liste des élèves (reglages/eleves.json) sans rien redessiner : seul point d'écriture de ce fichier ;
   *  la configuration de la classe et l'édition Remplaçant y passent. @param {DonneesDesEleves} e */
  enregistrer(e) {
    Store.set("eleves", e);
  },
  /** Applique une modification à la liste des élèves, l'enregistre et redessine.
   *  @param {(donnees: DonneesDesEleves) => void} modification @param {{redessiner?: boolean}} [options] */
  modifier(modification, { redessiner = true } = {}) {
    const donnees = structuredClone(Store.get("eleves"));
    modification(donnees);
    this.enregistrer(donnees);
    if (redessiner) this.apres();
  },
  /** Rafraîchit tout ce qui dépend de la liste des élèves, puis ce panneau. */
  apres() {
    toutRafraichir();
    this.rendre();
    if ($("#panneau-mtHist")) Metiers.rendreHist();
  },
  /** Retire un élève de la classe : il devient « ancien élève », avec sa date de sortie, et son historique est
   *  conservé. @param {string} n le prénom */
  async retirer(n) {
    const sortie = await demanderLeDernierJour(n);
    if (!sortie) return;
    this.modifier(e => eleveRetire(e, n, sortie));
    Metiers.retirerEleve(n);
    Cantine.retirerEleve(n);
    this.apres();
    toast(`${n} a été retiré·e de la classe.`);
  },
  /** Renomme un élève partout, une fois le nouveau prénom contrôlé. @param {string} ancien @param {string} nouveau */
  async renommer(ancien, nouveau) {
    nouveau = prenomNettoye(nouveau);
    const dejaPris = (/** @type {string} */ eleve) => eleve !== ancien && memePrenom(eleve, nouveau);
    if (!nouveau || nouveau === ancien) return this.rendre();
    if (eleves().some(dejaPris)) toast(`« ${nouveau} » est déjà dans la liste.`, "warn");
    else if ([...anciens(), ...oublies()].some(dejaPris))
      toast(`« ${nouveau} » est le prénom d'un ancien élève : ajoutez une initiale pour ne pas les confondre.`, "warn");
    else if (await PrenomsARattacher.memeEleve(ancien, nouveau))
      return this.changerPrenom(ancien, nouveau, `« ${ancien} » s'appelle maintenant « ${nouveau} » partout.`);
    else garderLeTexte(`Nouveau prénom de « ${ancien} »`, nouveau);
    this.rendre();
  },
  /** Le changement en cours (un prénom changé, un élève effacé, une arrivée) : le suivant attend qu'il soit fini.
   *  @type {Promise<unknown>} */
  changementEnCours: Promise.resolve(),
  /** Fait ce travail quand le précédent est fini, même s'il a échoué. @param {() => Promise<void>} travail @returns {Promise<void>} */
  aSonTour(travail) {
    const promesse = this.changementEnCours.then(travail, travail);
    this.changementEnCours = promesse.catch(() => {}); // l'échec est rendu à qui l'a demandé
    return promesse;
  },
  /** Change un prénom dans la liste et dans toutes les données qui le portent, puis dit ce qui est fait.
   *  @param {string} ancien @param {string} nouveau @param {string} message */
  async changerPrenom(ancien, nouveau, message) {
    if (!DroitsAcces.enregistrable("eleves")) {
      Store.refuser("eleves"); // mode remplaçant : un prénom changé à moitié séparerait l'élève de ses données
      return this.rendre();
    }
    return this.aSonTour(async () => {
      const enPanne = await PrenomsSuivis.renommer(ancien, nouveau, {
        changerLaListe: () => this.modifier(e => prenomChange(e, ancien, nouveau), { redessiner: false }),
        redessiner: () => this.apres(),
      });
      toutRafraichir(); // l'appel et la cantine du jour viennent de changer aussi
      await this.chercherLesPrenomsSansEleve();
      if (enPanne.size) toast(`« ${ancien} » n'a pas pu être changé dans : ${[...enPanne].join(", ")}.`, "warn");
      else toast(message);
    });
  },
  /** Cherche les prénoms écrits dans les données sans être dans la classe ; redessine seulement si la réponse a changé
   *  (un champ en cours de saisie ne doit pas être effacé pour rien). */
  async chercherLesPrenomsSansEleve() {
    if (await PrenomsARattacher.chercher()) this.rendre();
  },
};

EffacerUnEleve.declarerLaClasse({
  enregistrerLaListe: donnees => Classe.enregistrer(donnees),
  aSonTour: travail => Classe.aSonTour(travail),
  /** Montre la classe sans l'élève effacé, et cherche s'il reste des prénoms sans élève. */
  redessiner() {
    Classe.apres();
    Classe.chercherLesPrenomsSansEleve();
  },
});
Crochets.sur("classe:ouvrir", () => Classe.ouvrir());

export { Classe };
