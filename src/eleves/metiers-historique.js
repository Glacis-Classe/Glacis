/* Historique des métiers (par élève · par semaine, modifiable).
   Couche : fonctions (eleves/), partie de Metiers (voir metiers.js). Emploie coeur/, calendrier/ (lundiDe) et
     eleves-et-appel.js.
   Données : lit et corrige les semaines de metiers (reglages/metiers.json) par Metiers.enregistrer ; rien d'autre.
   Accroches : ajoute ses membres à Metiers (declarerPartie) ; Metiers.rendreHist ouvre la fenêtre, la classe la
     redessine après un renommage. */
import { dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { texteDeLaDate } from "../coeur/temps.js";
import { eleves } from "./eleves-et-appel.js";
import { Metiers } from "./metiers.js";

/** @typedef {import("./metiers.js").PosteDeMetier} PosteDeMetier */
/** @typedef {import("./metiers.js").DonneesDesMetiers} DonneesDesMetiers */
/** @typedef {import("./metiers.js").MetiersComplet} MetiersComplet */
/** Un métier tenu par un élève une semaine : le lundi de la semaine et l'identifiant du métier. @typedef {{w: string, poste: string}} Attribution */
/** Les membres que cette partie ajoute à Metiers (historique par élève et par semaine).
 *  @typedef {{hOnglet: string, hSel?: ?string, hCorps?: ?HTMLElement, historique: () => void, courte: (w: string) => string,
 *    rendreHist: () => void,
 *    corpsHistEleve: (donnees: DonneesDesMetiers, sem: string[], postes: PosteDeMetier[], pNom: (id: string) => string) => string,
 *    ligneHistEleveHtml: (eleve: string, h: Attribution[], donnees: DonneesDesMetiers, postes: PosteDeMetier[],
 *      pNom: (id: string) => string) => string,
 *    corpsHistSemaine: (donnees: DonneesDesMetiers, sem: string[], postes: PosteDeMetier[], courant: string) => string,
 *    ligneHistSemaineHtml: (semaine: string, semaineNoms: Object<string, string[]>, postes: PosteDeMetier[],
 *      courant: string) => string,
 *    brancherHist: (conteneur: HTMLElement, courant: string) => void, majVues: () => void,
 *    choisir: (w: string, poste: string, nom: ?string) => void}} MembresDeLHistorique */

/* l'invitation à ajouter une semaine d'avant Glacis, en tête de l'historique par semaine */
const AJOUTER_UNE_SEMAINE = "Ajouter une semaine passée (pour noter les métiers d'avant l'utilisation de Glacis) :";
/* l'info-bulle d'un élève qui a déjà un métier cette semaine-là, ou rien */
const dejaPris = (/** @type {string|undefined} */ metier) => (metier ? "Déjà : " + metier : "");
/* le métier déjà tenu cette semaine-là, en petit après le prénom, ou rien */
const metierDejaPris = (/** @type {string|undefined} */ metier) => (metier ? html` <small>· ${metier}</small>` : "");
/* le mode d'emploi de l'historique par semaine */
const AIDE_DES_SEMAINES =
  "Cliquez sur un prénom pour le remplacer ou le retirer, sur « + » pour ajouter un élève. Ces corrections comptent pour l'équité des prochains tirages.";
/** Les semaines enregistrées jusqu'à la semaine en cours comprise, de la plus récente à la plus ancienne.
 *  @param {{semaines?: Object<string, object>}} donnees les métiers @param {string} courant le lundi de la semaine en cours
 *  @returns {string[]} les lundis, AAAA-MM-JJ */
function semainesJusquaCourante(donnees, courant) {
  return Object.keys(donnees.semaines || {})
    .filter(cle => cle <= courant)
    .sort()
    .reverse();
}
/** Pour chaque élève, les métiers qu'il a tenus, semaine après semaine.
 *  @param {{semaines: Object<string, Object<string, string[]>>}} donnees les métiers @param {string[]} semaines les lundis à lire, dans l'ordre voulu
 *  @returns {Object<string, Array<{w: string, poste: string}>>} par prénom, la semaine et l'identifiant du métier */
function metiersParEleve(donnees, semaines) {
  /** @type {Object<string, Array<{w: string, poste: string}>>} */
  const par = {};
  for (const semaine of semaines)
    for (const [poste, noms] of Object.entries(donnees.semaines[semaine]))
      for (const nom of noms) (par[nom] ||= []).push({ w: semaine, poste });
  return par;
}
/** @type {MembresDeLHistorique & ThisType<MetiersComplet>} */
const membresDeLHistorique = {
  hOnglet: "eleve",
  /** Ouvre la fenêtre de l'historique des métiers. */
  historique() {
    Panneaux.basculer(
      "mtHist",
      { titre: "Historique des métiers", icone: "groupe", largeur: 84, h: 48, agrandir: true },
      conteneur => {
        this.hCorps = conteneur;
        this.rendreHist();
      }
    );
  },
  courte: w => dateDuTexte(w).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }),
  /** Redessine l'historique (par élève ou par semaine, selon l'onglet) et rebranche ses boutons. */
  rendreHist() {
    const conteneur = this.hCorps;
    if (!conteneur?.isConnected) return;
    const donnees = this.data(),
      courant = this.semaine(),
      sem = semainesJusquaCourante(donnees, courant);
    const postes = donnees.postes,
      pNom = (/** @type {string} */ id) => postes.find(poste => poste.id === id)?.nom || id;
    const onglet = (/** @type {string} */ cle, /** @type {string} */ texteDuBouton) =>
        html`<button class="btn${this.hOnglet === cle ? " on" : ""}" data-onglet-historique="${cle}">${texteDuBouton}</button>`,
      pluriel = sem.length > 1 ? "s" : "";
    const tabs = html`<div class="ongletsEnPiste">${onglet("eleve", "Par élève")}${onglet("semaine", "Par semaine (modifiable)")}
      <span style="flex:1"></span><span class="small">${sem.length} semaine${pluriel} enregistrée${pluriel}</span></div>`;
    const corps =
      this.hOnglet === "eleve"
        ? this.corpsHistEleve(donnees, sem, postes, pNom)
        : this.corpsHistSemaine(donnees, sem, postes, courant);
    conteneur.innerHTML = html`<div class="historiqueDesMetiers">${tabs}<div class="metiersHistoriqueCorps">${corps}</div></div>`;
    this.brancherHist(conteneur, courant);
  },
  /* historique par élève : combien de fois chaque élève a tenu chaque métier, et ses dernières semaines */
  corpsHistEleve(donnees, sem, postes, pNom) {
    const par = metiersParEleve(donnees, sem);
    const noms = [...eleves(), ...Object.keys(par).filter(cle => !eleves().includes(cle))];
    const colonne = (/** @type {PosteDeMetier} */ poste) =>
      html`<th title="${poste.nom}"><span class="metiersHistoriqueIcone">${svg(poste.icone)}</span>${poste.nom}</th>`;
    return html`<table class="tableauRegistre"><thead><tr><th>Élève</th>${postes.map(colonne)}<th>Total</th><th>Dernières semaines</th></tr></thead><tbody>
        ${noms.map(eleve => this.ligneHistEleveHtml(eleve, par[eleve] || [], donnees, postes, pNom))}
        </tbody></table>`;
  },
  /* une ligne de l'historique par élève : prénom (ancien élève, sans métier), nombre de fois par métier, total, dernières semaines */
  ligneHistEleveHtml(eleve, h, donnees, postes, pNom) {
    const ancien = !eleves().includes(eleve),
      sans = (donnees.exclus || []).includes(eleve);
    let mention = "";
    if (ancien) mention = html` <span class="small">(ancien élève)</span>`;
    else if (sans) mention = html` <span class="small">(sans métier)</span>`;
    const fois = (/** @type {PosteDeMetier} */ poste) => {
      const k = h.filter(attribution => attribution.poste === poste.id).length;
      return html`<td class="celluleNombreRegistre${k ? "" : " zero"}">${k || "·"}</td>`;
    };
    const semaine = (/** @type {Attribution} */ attribution) => {
      const date = this.courte(attribution.w);
      return html`<button class="metiersHistoriqueSemaine" data-semaine-aller="${attribution.w}" title="Voir la semaine du ${date}">${date} · ${pNom(attribution.poste)}</button>`;
    };
    return html`<tr class="${ancien ? "ancien" : ""}"><td><b>${eleve}</b>${mention}</td>
            ${postes.map(fois)}
            <td class="celluleNombreRegistre"><b>${h.length}</b></td>
            <td class="metiersHistoriqueSemainesBoutons">${h.slice(0, 6).map(semaine)}${h.length > 6 ? html`<span class="small">+${h.length - 6}</span>` : ""}</td></tr>`;
  },
  /* historique par semaine : un prénom par métier, modifiable (remplacer, retirer, ajouter, supprimer la semaine) */
  corpsHistSemaine(donnees, sem, postes, courant) {
    const colonne = (/** @type {PosteDeMetier} */ poste) =>
      html`<th><span class="metiersHistoriqueIcone">${svg(poste.icone)}</span>${poste.nom}</th>`;
    const lignesDesSemaines = sem.map(semaine =>
      this.ligneHistSemaineHtml(semaine, donnees.semaines[semaine] || {}, postes, courant)
    );
    const lignes = lignesDesSemaines.length
      ? lignesDesSemaines
      : html`<tr><td colspan="${postes.length + 2}" class="small">Aucune semaine enregistrée.</td></tr>`;
    return html`<div class="ligne"><span class="small">${AJOUTER_UNE_SEMAINE}</span><input type="date" id="metiersHistoriqueDate" max="${courant}"><button class="btn"
          id="metiersHistoriqueAjouter">Ajouter</button></div>
        <p class="small" style="margin:.2rem 0 .6rem">${AIDE_DES_SEMAINES}</p>
        <table class="tableauRegistre tableauRegistreSemaines"><thead><tr><th>Semaine</th>${postes.map(colonne)}<th></th></tr></thead><tbody>
        ${lignes}
        </tbody></table>`;
  },
  /* une ligne de l'historique par semaine : la date, les prénoms de chaque métier (avec « + » s'il reste une place), supprimer */
  ligneHistSemaineHtml(semaine, semaineNoms, postes, courant) {
    // une case : les prénoms qui tiennent ce métier, et « + » s'il reste une place
    const metier = (/** @type {PosteDeMetier} */ poste) => {
      const noms = semaineNoms[poste.id] || [];
      const prenom = (/** @type {string} */ eleve) =>
        html`<button class="tag mini" data-semaine-metier="${semaine}" data-poste-metier="${poste.id}" data-eleve-metier="${eleve}">${eleve}</button>`;
      const plus =
        noms.length < poste.nombre
          ? html`<button class="metiersHistoriqueAjoutEleve" data-semaine-metier="${semaine}" data-poste-metier="${poste.id}" title="Ajouter un élève">${svg("ajouter")}</button>`
          : "";
      return html`<td>${noms.map(prenom)}${plus}</td>`;
    };
    const enCours = semaine === courant ? html` <span class="etiquetteEnCours">en cours</span>` : "";
    return html`<tr id="mhw-${semaine}" class="${this.hSel === semaine ? "elementChoisi" : ""}"><td><b>${this.courte(semaine)}</b>${enCours}</td>
            ${postes.map(metier)}
            <td><button class="btn mini" data-sup="${semaine}" title="Supprimer cette semaine de l'historique">${svg("fermer")}</button></td></tr>`;
  },
  /* gestes de l'historique : onglets, aller à une semaine, choisir un élève, supprimer une semaine, ajouter une semaine passée */
  brancherHist(conteneur, courant) {
    // les onglets : changer d'onglet oublie l'élève choisi
    conteneur.querySelectorAll("[data-onglet-historique]").forEach(
      element =>
        (element.onclick = () => {
          this.hOnglet = /** @type {string} */ (element.dataset.ongletHistorique);
          this.hSel = null;
          this.rendreHist();
        })
    );
    // aller à une semaine : ouvre l'onglet « semaine » et fait défiler jusqu'à elle
    conteneur.querySelectorAll("[data-semaine-aller]").forEach(
      element =>
        (element.onclick = () => {
          this.hOnglet = "semaine";
          this.hSel = element.dataset.semaineAller;
          this.rendreHist();
          $(`#mhw-${element.dataset.semaineAller}`)?.scrollIntoView({ block: "center" });
        })
    );
    conteneur
      // une case d'une semaine : ouvre le choix pour remplacer, retirer ou ajouter un élève
      .querySelectorAll("[data-semaine-metier]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.choisir(
              /** @type {string} */ (element.dataset.semaineMetier),
              /** @type {string} */ (element.dataset.posteMetier),
              element.dataset.eleveMetier || null
            ))
      );
    // supprimer une semaine, après confirmation ; pour la semaine en cours, un nouveau tirage sera fait
    conteneur.querySelectorAll("[data-sup]").forEach(
      element =>
        (element.onclick = async () => {
          const semaineASupprimer = /** @type {string} */ (element.dataset.sup),
            nouveauTirage = " Un nouveau tirage sera fait pour cette semaine.";
          if (
            !(await Dialogue.confirmer(
              `Supprimer la semaine du ${this.courte(semaineASupprimer)} de l'historique ?${semaineASupprimer === courant ? nouveauTirage : ""}`,
              { ok: "Supprimer" }
            ))
          )
            return;
          const copie = structuredClone(this.data());
          delete copie.semaines[semaineASupprimer];
          this.enregistrer(copie);
          this.majVues();
        })
    );
    // ajouter une semaine passée : on prend le lundi de la date saisie ; une semaine déjà présente est seulement ouverte, une neuve démarre avec tous les métiers vides
    $("#metiersHistoriqueAjouter", conteneur)?.addEventListener("click", () => {
      const dateSaisie = /** @type {HTMLInputElement} */ ($("#metiersHistoriqueDate", conteneur)).value;
      if (!dateSaisie) return toast("Choisissez une date.", "warn");
      const w = texteDeLaDate(lundiDe(dateDuTexte(dateSaisie)));
      if (w > courant) return toast("Choisissez une semaine passée.", "warn");
      const copie = structuredClone(this.data());
      if (copie.semaines[w]) {
        this.hSel = w;
        this.rendreHist();
        return toast("Cette semaine existe déjà.");
      }
      copie.semaines[w] = Object.fromEntries(copie.postes.map(poste => [poste.id, []]));
      this.enregistrer(copie);
      this.hSel = w;
      this.majVues();
      $(`#mhw-${w}`)?.scrollIntoView({ block: "center" });
    });
  },
  majVues() {
    this.rendreHist();
    if (this.conteneur?.isConnected) this.rendre();
  },
  /* remplacer, retirer ou ajouter un élève dans une semaine de l'historique */
  choisir(w, poste, nom) {
    const donnees = this.data(),
      semaineNoms = donnees.semaines[w] || {},
      nomPoste = donnees.postes.find(unPoste => unPoste.id === poste)?.nom || poste,
      occ = /** @type {Object<string, string>} */ ({});
    for (const [idPoste, noms] of Object.entries(semaineNoms))
      for (const eleve of noms) occ[eleve] = donnees.postes.find(poste => poste.id === idPoste)?.nom || idPoste;
    Panneaux.fermer("mtPick");
    Panneaux.ouvrir(
      "mtPick",
      {
        titre: nom ? `${nomPoste} : remplacer ${nom}` : `${nomPoste} : ajouter un élève`,
        icone: "groupe",
        largeur: 46,
        h: 30,
      },
      conteneur => {
        const echange = nom ? " Si l'élève choisi avait déjà un métier cette semaine-là, les deux sont échangés." : "";
        conteneur.innerHTML = html`<p class="small" style="margin-top:0">Semaine du ${this.courte(w)}.${echange}</p>
        <div class="tags">${eleves()
          .filter(eleve => eleve !== nom)
          .map(
            eleve =>
              html`<button class="tag${occ[eleve] ? " vu" : ""}" data-eleve-metier="${eleve}" title="${dejaPris(occ[eleve])}">${eleve}${metierDejaPris(occ[eleve])}</button>`
          )}</div>
        ${nom ? html`<div class="boutonsDialogue"><button class="btn" id="metiersHistoriqueRetirer">Retirer ${nom} de ce métier</button></div>` : ""}`;
        conteneur.querySelectorAll("[data-eleve-metier]").forEach(
          element =>
            (element.onclick = () => {
              const copie = structuredClone(this.data()),
                semaineCopie = (copie.semaines[w] ||= {}),
                autre = /** @type {string} */ (element.dataset.eleveMetier);
              semaineCopie[poste] ||= [];
              const posteOccupe = Object.keys(semaineCopie).find(cle => semaineCopie[cle].includes(autre));
              if (nom) {
                if (posteOccupe) {
                  const i = semaineCopie[posteOccupe].indexOf(autre);
                  semaineCopie[posteOccupe][i] = nom;
                } // échange
                semaineCopie[poste][semaineCopie[poste].indexOf(nom)] = autre;
              } else {
                if (posteOccupe) semaineCopie[posteOccupe] = semaineCopie[posteOccupe].filter(eleve => eleve !== autre); // déplacé depuis son autre métier
                semaineCopie[poste].push(autre);
              }
              this.enregistrer(copie);
              Panneaux.fermer("mtPick");
              this.hSel = w;
              this.majVues();
            })
        );
        $("#metiersHistoriqueRetirer", conteneur)?.addEventListener("click", () => {
          const copie = structuredClone(this.data()),
            semaineCopie = copie.semaines[w];
          semaineCopie[poste] = semaineCopie[poste].filter(eleve => eleve !== nom);
          this.enregistrer(copie);
          Panneaux.fermer("mtPick");
          this.hSel = w;
          this.majVues();
        });
      }
    );
  },
};
Metiers.declarerPartie(membresDeLHistorique);

export { semainesJusquaCourante, metiersParEleve };
