/* Grille horaire de Préparer, le panneau d'édition unique d'une activité : titre, matière (et nouvelle matière),
   horaires, niveau, avec l'enseignant ou en autonomie, description, lieu et intervenant, semaine B, séance du jour et matériel (pour un jour), documents
   joints, domaine de « Questionner le monde », rituel rattaché, en même temps, scinder, fusionner, retirer. Ici : le
   dessin du panneau ; le branchement de ses champs est dans edt-grille-panneau-actions.js, la création d'une matière
   dans edt-grille-matiere.js.
   Couche : fonctions (preparer/). Membres ajoutés à EdtGrille (EdtGrille.declarerPartie) ; « Le jour »
     (apres-classe.js) ouvre le même panneau.
   Données : une activité s'écrit par l'ecrire(nv, msg) de sa colonne ; ce module ne fait que lire (Store « edt »).
   Accroches : aucune.
   Pourquoi ainsi : le panneau n'est pas reconstruit pendant qu'on y écrit ni pendant qu'on passe d'un champ à l'autre
     (edt-grille-panneau-curseur.js) ; les heures s'enregistrent en quittant les deux champs, voir saisieHeures. Si un autre
     poste retire l'activité pendant qu'on y écrit, le panneau reste ouvert jusqu'à la fin de la saisie, qui est alors
     rendue (edt-grille-ecriture.js). */
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { heureTexte, minutesDepuisMinuit } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { rangDeLActiviteAffichee } from "../journee/activite-affichee.js";
import { couleur } from "../journee/deroule.js";
import { typesActivites } from "../journee/edt-modele.js";
import { iconeDeRessourceHtml, Visu } from "../journee/visualisation.js";
import { changerLActivite } from "./edt-grille-ecriture.js";
import {
  brancherBoutons,
  brancherDomaine,
  brancherHeures,
  brancherMatieres,
  brancherNiveauDocuments,
  brancherSemaineB,
  brancherTextes,
  brancherTitre,
} from "./edt-grille-panneau-actions.js";
import { noterLHeureEnregistree, redessinerApresLeGeste } from "./edt-grille-panneau-curseur.js";
import { brancherPresence, presenceHtml } from "./edt-grille-presence.js";
import { EdtGrille } from "./edt-grille.js";
import { EdtHoraires } from "./edt-horaires.js";
import { EdtSemaine } from "./edt-semaine.js";
import { boutonDuPictogrammeHtml, brancherLesPictogrammes } from "./palette-des-pictogrammes.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").ColonneDeGrille} ColonneDeGrille */
/** @typedef {import("./edt-grille.js").Selection} Selection */
/** @typedef {import("./edt-grille.js").Ressource} Ressource */
/** @typedef {import("./edt-grille.js").ActiviteDeLaSemaineB} ActiviteDeLaSemaineB */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** Les matières (types d'activités) : leur code, et pour chacune son nom et son icône.
 *  @typedef {Object<string, {nom: string, icone: string, couleur?: string}>} Matieres */
/** Ce que le panneau d'une activité garde le temps où il est ouvert : l'activité telle qu'il la montre, sa colonne, ce qui
 *  entoure l'activité (matières, niveaux de la classe, début en minutes, durée, activité suivante), « actuel », qui relit
 *  l'activité (elle a pu changer depuis le dessin, ou disparaître), « maj », qui applique un changement
 *  (edt-grille-ecriture.js : changerLActivite), et « changesIci », les champs qu'il a changés depuis, par activité.
 *  @typedef {{panneau: HTMLElement, creneau: Creneau, colonne: ColonneDeGrille, selection: Selection,
 *    T: Matieres, niveaux: string[], deb: number, duree: number, suivante: Creneau | undefined,
 *    changesIci: Map<string, Partial<Creneau>>,
 *    actuel: () => Creneau | undefined,
 *    maj: (changer: import("./edt-grille-ecriture.js").ChangementDActivite,
 *      message?: import("./edt-grille-ecriture.js").MessageDuChangement,
 *      nature?: import("./edt-grille-ecriture.js").NatureDuChangement) => Promise<unknown>}} ContextePanneau */
/** Où se trouve l'activité choisie : sa colonne (et le rang de celle-ci), le plan de la colonne, son rang dans ce plan.
 *  @typedef {{colonne: ColonneDeGrille, numeroColonne: number, plan: Creneau[], i: number}} PlaceDeLActivite */
/** Les membres que cette partie ajoute à la grille (« this » y est la grille entière).
 *  @typedef {{
 *    saisieHeures: (boite: HTMLElement | null, action: () => void) => void,
 *    panneau: () => void,
 *    dessinerPanneau: (place: PlaceDeLActivite) => void,
 *    htmlPanneau: (contexte: ContextePanneau) => string,
 *    seanceDuJourHtml: (creneau: Creneau) => string,
 *    aideDesHorairesHtml: (creneau: Creneau) => string,
 *    matieresHtml: (creneau: Creneau, types: Matieres) => string,
 *    semaineBHtml: (creneau: Creneau, types: Matieres) => string,
 *    domaineHtml: (creneau: Creneau, types: Matieres) => string,
 *    compteHtml: (creneau: Creneau, types: Matieres) => string,
 *    brancherPanneau: (contexte: ContextePanneau) => void}} MembresDuPanneau */

/** Le rang de la colonne de l'activité choisie ; -1 si elle n'est plus affichée, ou hors de l'emploi du temps. « Le jour »
 *  (apres-classe.js) prend le même panneau (quoi « jour ») : dans Préparer, et sur l'Accueil après la classe.
 *  @param {GrilleEntiere} grille @returns {number} */
function colonneDeLActivite({ selection, colonnes, quoi }) {
  if (!selection?.cle || (vue !== "prep" && !(quoi === "jour" && vue === "journee"))) return -1;
  return colonnes.findIndex(colonne => colonne.cle === selection.cle);
}

/** L'activité choisie dans la grille telle qu'elle est maintenant ; rien si elle n'y est plus.
 *  @param {GrilleEntiere} grille @returns {PlaceDeLActivite | null} */
function placeDeLActivite(grille) {
  const numeroColonne = colonneDeLActivite(grille),
    colonne = grille.colonnes[numeroColonne];
  if (!colonne) return null;
  const { id, affichee } = /** @type {Selection} */ (grille.selection),
    plan = colonne.lire(),
    i = rangDeLActiviteAffichee(plan, { ...affichee, id });
  return i < 0 ? null : { colonne, numeroColonne, plan, i };
}

/** Ce qui distingue le panneau d'une activité de celui d'une autre. @param {PlaceDeLActivite} place @returns {string} */
const cleDeLActiviteOuverte = ({ plan, i }) => String(plan[i].id ?? i);

/** Remarque la carte de l'activité ouverte, dans la grille ou dans la liste du jour.
 *  @param {GrilleEntiere} grille @param {PlaceDeLActivite} place */
function marquerLaCarte(grille, { numeroColonne, plan, i }) {
  document
    .querySelectorAll(".grilleCarte.elementChoisi, .ligneJour.elementChoisi")
    .forEach(element => element.classList.remove("elementChoisi"));
  // une carte porte son rang parmi celles qui sont dessinées, une ligne du jour son rang dans la journée
  const rang = grille.quoi === "jour" ? i : rangDeLActiviteAffichee(grille.affichees[numeroColonne] || [], plan[i]);
  const carteGrille = `.grilleCarte[data-col="${numeroColonne}"][data-carte-rang="${rang}"]`;
  $(
    grille.quoi === "jour" ? `#apresClassePreparation .ligneJour[data-rang-creneau="${i}"]` : carteGrille
  )?.classList.add("elementChoisi");
}

/** l'activité qui suit juste celle-ci, au même niveau (pas une pause, ni une activité en parallèle) : « Fusionner »
 *  @param {Creneau[]} plan @param {Creneau} creneau @returns {Creneau | undefined} */
function activiteSuivante(plan, creneau) {
  return plan.find(
    autreCreneau =>
      autreCreneau !== creneau &&
      autreCreneau?.debut &&
      minutesDepuisMinuit(autreCreneau.debut) === minutesDepuisMinuit(creneau.fin) &&
      (autreCreneau.niveau || "") === (creneau.niveau || "") &&
      !autreCreneau.parallele &&
      autreCreneau.type !== "pause"
  );
}

/** en cours double : pour quel niveau est l'activité (ou toute la classe)
 *  @param {Creneau} creneau @param {string[]} niveaux @returns {string} */
function choixDuNiveauHtml(creneau, niveaux) {
  const bouton = (/** @type {string} */ valeur) =>
    html`<button class="btn${(creneau.niveau || "") === valeur ? " on" : ""}" data-niveau="${valeur}">\
${valeur || "Toute la classe"}</button>`;
  return html`<div class="grilleChamp">Niveau<span class="boutonsSegmentes grilleChoixDuNiveau">${["", ...niveaux].map(bouton)}</span></div>`;
}

/** le lieu et l'intervenant d'une activité
 *  @param {Creneau} creneau @returns {string} */
function lieuEtIntervenantHtml(creneau) {
  return html`<div class="grilleChamp grilleChampLieu"><label>Lieu<input id="grilleLieu" value="${creneau.lieu || ""}" \
placeholder="Gymnase, piscine, salle…" maxlength="40"></label>\
<label>Intervenant<input id="grilleIntervenant" value="${creneau.intervenant || ""}" \
placeholder="AESH, intervenant…" maxlength="40"></label></div>`;
}

/** les documents joints à l'activité (voir, retirer) et le bouton « Joindre »
 *  @param {Creneau} creneau @returns {string} */
function documentsJointsHtml(creneau) {
  const documentHtml = (/** @type {Ressource} */ ressource, /** @type {number} */ indice) =>
    html`<span class="grilleDocumentJoint"><button class="grilleDocumentOuvrir" data-ressource-ouvrir="${indice}" title="Voir">\
${iconeDeRessourceHtml(ressource)} ${Visu.libelle(ressource)}</button>\
<button class="grilleDocumentRetirer" data-ressource-retirer="${indice}" title="Retirer ce document" aria-label="Retirer">×</button></span>`;
  return html`<div class="grilleChamp">Documents joints<div class="grilleDocumentsJoints">${(creneau.ressources || []).map(documentHtml)}\
<button class="btn mini" data-joindre>${svg("ajouter")} Joindre</button></div></div>`;
}

/** le bouton « En même temps » : une autre activité au même moment
 *  @returns {string} */
function boutonEnMemeTempsHtml() {
  return html`<button class="btn" data-autre-activite-b title="Une autre activité au même moment (atelier, groupe ; un autre niveau en cours double)">∥ En même temps</button>`;
}

/** l'activité de la semaine B : son titre et sa matière
 *  @param {Creneau} creneau @param {Matieres} types @returns {string} */
function champsDeLaSemaineBHtml(creneau, types) {
  const semaineB = /** @type {ActiviteDeLaSemaineB} */ (creneau.enSemaineB);
  return html`<div class="grilleSemaineBChamps">${boutonDuPictogrammeHtml(semaineB, "B")}\
<input id="grilleSemaineBTitre" value="${semaineB.titre || ""}" placeholder="Activité de la semaine B" aria-label="Activité de la semaine B">\
<select id="grilleSemaineBMatiere" aria-label="Matière de la semaine B">${Object.entries(types)
    .filter(([cle]) => cle !== "pause")
    .map(
      ([cle, libelle]) =>
        html`<option value="${cle}"${semaineB.type === cle ? html` selected` : ""}>${libelle.nom}</option>`
    )}</select></div>`;
}

/** l'aide d'un bouton de domaine (Questionner le monde)
 *  @param {string} valeur @returns {string} */
function titreDuDomaine(valeur) {
  if (valeur === "") return "Deviné d'après le titre de l'activité (sinon la moitié dans chaque domaine)";
  if (valeur === "moitie") return "La moitié du temps en sciences, la moitié en histoire, géographie, EMC";
  return "Tout le temps de l'activité dans ce domaine";
}

EdtGrille.declarerPartie(
  /** @type {MembresDuPanneau & ThisType<GrilleEntiere>} */ ({
    /* Début et Fin tapés au clavier : le navigateur annonce « change » dès que l'heure est complète (08:04 après le 4) et l'enregistrement
     redessinait le panneau, ce qui coupait la saisie. L'heure s'enregistre donc en quittant les deux champs, ou par Entrée,
     qui garde le curseur (la suite de la frappe partirait en raccourcis) ; choisie à la souris ou dans la roue de l'iPad (champ qui n'a plus la main), tout de suite. */
    saisieHeures(boite, action) {
      if (!boite) return;
      let attente = false;
      /* Chrome lâche un instant la main en passant des heures aux minutes (au moment même de « change ») : on regarde
       où elle est juste après */
      const ensuite = () =>
        setTimeout(() => {
          if (!attente || !boite.isConnected) return;
          if (!boite.contains(document.activeElement)) {
            attente = false;
            action();
          }
        }, 0);
      boite.addEventListener("change", evenement => {
        if (/** @type {HTMLInputElement} */ (evenement.target).type !== "time") return;
        attente = true;
        ensuite();
      });
      boite.addEventListener("focusout", ensuite);
      boite.addEventListener("keydown", evenement => {
        const champ = /** @type {HTMLInputElement} */ (evenement.target);
        if (evenement.key !== "Enter" || champ.type !== "time") return;
        evenement.preventDefault();
        attente = false;
        noterLHeureEnregistree(champ);
        action();
      });
    },
    /** Ouvre, redessine ou ferme le panneau de l'activité choisie. */
    panneau() {
      const place = placeDeLActivite(this),
        ouvert = $("#panneauEdit");
      if (!place && (!ouvert || colonneDeLActivite(this) < 0)) return this.fermer();
      if (place) marquerLaCarte(this, place);
      if (place && ouvert?.dataset.act !== cleDeLActiviteOuverte(place)) return this.dessinerPanneau(place);
      /* déjà ouvert : on ne le redessine pas sous les doigts, et l'activité est relue à ce moment-là. Si elle a disparu, il
         se ferme de la même façon, une fois la saisie finie */
      redessinerApresLeGeste(() => {
        const placeActuelle = placeDeLActivite(this);
        if (placeActuelle) this.dessinerPanneau(placeActuelle);
        else this.fermer();
      });
    },
    /** Dessine le panneau d'une activité et branche ses champs. */
    dessinerPanneau(place) {
      const { colonne, plan, i } = place,
        selection = /** @type {Selection} */ (this.selection),
        creneau = plan[i],
        types = typesActivites(),
        niveaux = niveauxClasse(),
        duree = minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut),
        deb = minutesDepuisMinuit(creneau.debut);
      const suivante = activiteSuivante(plan, creneau);
      let panneau = $("#panneauEdit");
      if (!panneau) {
        panneau = el("div", {
          class: "grillePanneauDeModification",
          id: "panneauEdit",
          role: "dialog",
          "aria-label": "Modifier l'activité",
        });
        document.body.append(panneau);
      }
      panneau.dataset.act = cleDeLActiviteOuverte(place);
      const contexte = /** @type {ContextePanneau} */ ({
        panneau,
        creneau,
        colonne: colonne,
        selection: selection,
        T: types,
        niveaux: niveaux,
        deb,
        duree,
        suivante,
        changesIci: new Map(),
      });
      panneau.innerHTML = html`${this.htmlPanneau(contexte)}`;
      contexte.actuel = () => {
        const planActuel = colonne.lire();
        return planActuel[rangDeLActiviteAffichee(planActuel, { ...creneau, id: creneau.id || selection.id })];
      };
      contexte.maj = (changer, message, nature) => changerLActivite(this, contexte, changer, message, nature);
      this.brancherPanneau(contexte);
    },
    /* le contenu du panneau d'une activité */
    htmlPanneau(contexte) {
      const { creneau, colonne, selection, T: types, niveaux, deb, duree, suivante } = contexte;
      const pause = creneau.type === "pause";
      const titre = creneau.titre === "Nouvelle activité" && selection.nouveau ? "" : creneau.titre;
      const niveauxHtml = niveaux.length > 1 && !pause ? choixDuNiveauHtml(creneau, niveaux) : "";
      const fusion = suivante ? `Réunir avec « ${suivante.titre} »` : "Pas d'activité juste après";
      return html`<div class="grillePanneauEntete">${boutonDuPictogrammeHtml(creneau)}\
<b>${colonne.nomJour} · ${heureTexte(deb)} – ${heureTexte(minutesDepuisMinuit(creneau.fin))}</b>\
<button class="grillePanneauFermer" data-fermer-panneau title="Fermer (Échap)" aria-label="Fermer">${svg("fermer")}</button></div>
      <label class="grilleChamp">Titre<input id="grilleTitre" value="${titre}" placeholder="Nom de l'activité"></label>
      ${this.matieresHtml(creneau, types)}
      <div class="grilleChamp">Horaires<div class="grilleChampHeures"><input type="time" id="grilleDebut" value="${creneau.debut}" step="300" aria-label="Début"> – \
<input type="time" id="grilleFin" value="${creneau.fin}" step="300" aria-label="Fin"><span class="small">${EdtSemaine.duree(duree)}</span></div>
        ${this.aideDesHorairesHtml(creneau)}</div>
      ${niveauxHtml}
      ${presenceHtml(contexte)}
      <label class="grilleChamp">Description<textarea id="grilleDescription" rows="2" placeholder="Ce qui se fait en général (s'affiche sur l'Accueil)">${creneau.detail || ""}</textarea></label>
      ${pause ? "" : lieuEtIntervenantHtml(creneau)}
      ${this.semaineBHtml(creneau, types)}
      ${this.seanceDuJourHtml(creneau)}
      ${pause ? "" : documentsJointsHtml(creneau)}
      ${this.domaineHtml(creneau, types)}
      ${this.compteHtml(creneau, types)}
      <div class="grillePanneauBoutons">${pause ? "" : boutonEnMemeTempsHtml()}<button class="btn" \
data-scinder${duree >= 2 * this.PAS ? "" : html` disabled`} title="Couper en deux activités">Scinder</button>\
<button class="btn" data-fusionner${suivante ? "" : html` disabled`} title="${fusion}">Fusionner avec la suivante</button><span style="flex:1"></span>\
<button class="btn grilleBoutonRetirer" data-retirer-creneau>${svg("corbeille")} Retirer</button></div>`;
    },
    /* la séance du jour et le matériel : seulement pour un jour préparé (pas dans l'emploi du temps), sauf une pause */
    seanceDuJourHtml(creneau) {
      if (this.quoi === "type" || creneau.type === "pause") return "";
      return html`<label class="grilleChamp">Séance du jour<textarea id="grilleSeanceDuJour" rows="3"\
 placeholder="Ce que je fais ce jour-là (s'affiche sur l'Accueil)">${creneau.contenu || ""}</textarea></label>
        <label class="grilleChamp">Matériel<input id="grilleMateriel" value="${creneau.materiel || ""}" placeholder="Matériel à préparer"></label>`;
    },
    /* sous les horaires : pour une pause, ce qui suit ; sinon la case « Décaler la suite » */
    aideDesHorairesHtml(creneau) {
      if (creneau.type === "pause")
        return html`<span class="small">L'activité juste avant et celle juste après suivent.</span>`;
      return html`<label class="grilleCaseADecaler"><input type="checkbox" id="grilleDecaler"${this.decaler() ? html` checked` : ""}> \
Décaler la suite si la durée change</label>`;
    },
    /* les matières (et « Nouvelle matière »), sauf pour une pause */
    matieresHtml(creneau, types) {
      return creneau.type === "pause"
        ? ""
        : html`<div class="grilleChamp">Matière<div class="grilleChoixDeMatiere">${Object.entries(types).map(
            ([cle, libelle]) =>
              html`<button class="grilleMatiere${cle === creneau.type ? " on" : ""}" data-matiere="${cle}" \
style="--c:${couleur(cle)}">${svg(libelle.icone)}<span>${libelle.nom}</span></button>`
          )}<button class="grilleMatiere grilleMatiereAjout" data-mt-nv title="Créer une matière (nom, couleur, icône)">${svg("ajouter")}<span>Nouvelle matière</span></button></div></div>`;
    },
    /* semaines A et B : une autre activité en semaine B (emploi du temps, alternance active) */
    semaineBHtml(creneau, types) {
      if (!(creneau.type !== "pause" && this.quoi === "type" && Store.get("edt").alternance?.actif)) return "";
      return html`<div class="grilleChamp grilleSemainesAlternees">Semaines A et B<label class="grilleCaseADecaler">\
<input type="checkbox" id="grilleSemaineBActive"${creneau.enSemaineB ? html` checked` : ""}> Une autre activité en semaine B</label>
        ${creneau.enSemaineB ? champsDeLaSemaineBHtml(creneau, types) : ""}</div>`;
    },
    /* « Questionner le monde » dans une grille qui le partage : le domaine où l'activité compte */
    domaineHtml(creneau, types) {
      return this.quoi === "type" && EdtHoraires.estQlm(creneau) && EdtHoraires.partage()
        ? (() => {
            const choisi = creneau.domaine || "",
              matiere = EdtSemaine.matiereDe(creneau),
              devine = EdtHoraires.partQlm({ ...creneau, domaine: "" }, types[matiere]?.nom);
            const nom = { sci: "Sciences", hge: "Histoire-géo, EMC", moitie: "Moitié-moitié" };
            return html`<div class="grilleChamp">Compte en (horaires officiels)<span class="boutonsSegmentes grilleChoixDuDomaine">${[
              ["", `Selon le titre : ${nom[/** @type {"sci" | "hge" | "moitie"} */ (devine)]}`],
              ["sci", nom.sci],
              ["hge", nom.hge],
              ["moitie", nom.moitie],
            ].map(
              ([valeur, libelle]) =>
                html`<button class="btn${choisi === valeur ? " on" : ""}" data-dom="${valeur}" title="${titreDuDomaine(valeur)}">${libelle}</button>`
            )}</span></div>`;
          })()
        : "";
    },
    /* un rituel de l'emploi du temps : la matière à laquelle il est rattaché (volume horaire) */
    compteHtml(creneau, types) {
      return creneau.type === "rituel" && this.quoi === "type"
        ? html`<label class="grilleChamp">Rituel rattaché à (volume horaire)<select id="grilleRituelRattache"><option value="">Aucune matière</option>${Object.entries(
            types
          )
            .filter(([cle]) => cle !== "rituel" && cle !== "pause")
            .map(
              ([cle, libelle]) =>
                html`<option value="${cle}"${creneau.compte === cle ? html` selected` : ""}>${libelle.nom}</option>`
            )}</select></label>`
        : "";
    },
    /* les gestes du panneau, dans l'ordre où ils sont branchés */
    brancherPanneau(contexte) {
      elementExige("[data-fermer-panneau]", contexte.panneau).onclick = () => this.fermer();
      brancherLesPictogrammes(this, contexte);
      brancherTitre(this, contexte);
      brancherMatieres(this, contexte);
      brancherHeures(this, contexte);
      brancherNiveauDocuments(this, contexte);
      brancherPresence(contexte);
      brancherTextes(this, contexte);
      brancherSemaineB(this, contexte);
      brancherDomaine(this, contexte);
      brancherBoutons(this, contexte);
    },
  })
);
