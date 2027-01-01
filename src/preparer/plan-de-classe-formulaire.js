/* PRÉPARER › PLAN DE CLASSE, le formulaire : la liste des plans, la salle et ses meubles, les élèves à placer, les
   règles de placement (et leur phrase), les gauchers, l'écriture des étiquettes.
   Couche : fonctions (preparer/). Membres ajoutés à Plan (Plan.declarerPartie, preparer/plan-de-classe.js).
   Données : n'écrit rien elle-même : chaque changement passe par Plan.modifier (preparer/plans-de-classe.json).
   Accroches : aucune.
   Pourquoi ainsi : le formulaire est la plus grosse partie du plan de classe ; à part, chaque fichier reste lisible. Comme dans les
     Groupes (eleves/groupes-regles.js), qui séparer de qui est l'affaire de l'enseignant : pendant un remplacement, les règles
     s'appliquent sans se montrer. */

import { Dialogue } from "../coeur/dialogues.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { A4 } from "../documents/fiche-a4.js";
import { eleves, encoreUnEleve } from "../eleves/eleves-et-appel.js";
import { PL_MEUBLES, PL_REGLES, PL_ZONES } from "./plan-de-classe-donnees.js";
import { Plan } from "./plan-de-classe.js";

/** @typedef {import("./plan-de-classe.js").PlanDeClasse} PlanDeClasse */
/** @typedef {import("./plan-de-classe.js").RegleDePlacement} RegleDePlacement */
/** @typedef {import("./plan-de-classe.js").DonneesDesPlans} DonneesDesPlans */
/** @typedef {import("./plan-de-classe.js").PlanEntier} PlanEntier */
/** Les membres du plan écrits dans ce fichier (« this » y est le plan entier, avec ses parties).
 *  @typedef {{
 *    formulaire: () => void,
 *    htmlFormulaire: (donnees: DonneesDesPlans, plan: PlanDeClasse, sansPlace: string[], listeEleves: string[]) => string,
 *    htmlChoixDuPlan: (donnees: DonneesDesPlans, plan: PlanDeClasse) => string,
 *    htmlSalle: (plan: PlanDeClasse) => string,
 *    htmlEleves: (plan: PlanDeClasse, sansPlace: string[], listeEleves: string[]) => string,
 *    htmlRegles: (plan: PlanDeClasse, listeEleves: string[]) => string,
 *    htmlGauchersEtEcriture: (plan: PlanDeClasse, listeEleves: string[]) => string,
 *    brancherPlans: (formulaire: ElementDePage, plan: PlanDeClasse) => void,
 *    brancherSalle: (formulaire: ElementDePage, plan: PlanDeClasse) => void,
 *    brancherRegles: (formulaire: ElementDePage, plan: PlanDeClasse) => void,
 *    texteRegle: (regle: RegleDePlacement) => string}} MembresDuFormulaire */

/** Une règle en une phrase, selon son type (« fixe » : « garde sa place », dans Plan.texteRegle). */
/** @type {Object<string, (regle: RegleDePlacement) => string>} */
const PHRASES_DES_REGLES = {
  separer: regle => html`Séparer <b>${regle.eleve}</b> et <b>${regle.autreEleve}</b>`,
  ensemble: regle => html`<b>${regle.eleve}</b> avec <b>${regle.autreEleve}</b>`,
  seul: regle => html`<b>${regle.eleve}</b> seul à sa table`,
  zone: regle => html`<b>${regle.eleve}</b> : ${PL_ZONES[/** @type {string} */ (regle.zone)].toLowerCase()}`,
};

Plan.declarerPartie(
  /** @type {MembresDuFormulaire & ThisType<PlanEntier>} */ ({
    /** Dessine le formulaire de réglages du plan. */
    formulaire() {
      const formulaire = /** @type {ElementDePage} */ (
          $("#planClasseFormulaire", /** @type {ElementDePage} */ (this.zone))
        ),
        donnees = this.data(),
        plan = this.courant();
      if (!plan) return;
      const sansPlace = this.nonPlaces(plan),
        listeEleves = eleves();
      formulaire.innerHTML = html`${this.htmlFormulaire(donnees, plan, sansPlace, listeEleves)}`;
      this.brancherPlans(formulaire, plan);
      this.brancherSalle(formulaire, plan);
      this.brancherRegles(formulaire, plan);
      this.brancherListes(formulaire);
    },
    /** le formulaire : le plan, la salle, les élèves, les règles, les gauchers, l'écriture
     *  @param {DonneesDesPlans} donnees @param {PlanDeClasse} plan @param {string[]} sansPlace @param {string[]} listeEleves */
    htmlFormulaire(donnees, plan, sansPlace, listeEleves) {
      return html`${this.htmlChoixDuPlan(donnees, plan)}
      ${this.htmlSalle(plan)}
      ${this.htmlEleves(plan, sansPlace, listeEleves)}
      ${this.htmlRegles(plan, listeEleves)}
      ${this.htmlGauchersEtEcriture(plan, listeEleves)}`;
    },
    /** Le choix du plan et ses boutons (nouveau, dupliquer, renommer, supprimer), puis la mention d'enregistrement. @param {DonneesDesPlans} donnees @param {PlanDeClasse} plan */
    htmlChoixDuPlan(donnees, plan) {
      const options = donnees.plans.map(
        autrePlan =>
          html`<option value="${autrePlan.id}"${autrePlan.id === plan.id ? html` selected` : ""}>${autrePlan.nom}</option>`
      );
      /** @param {string} id @param {string} titre @param {string} icone @param {string} [classe] */
      const bouton = (id, titre, icone, classe = "boutonPictogramme") =>
        html`<button type="button" class="${classe}" id="${id}" title="${titre}" aria-label="${titre}">${svg(icone)}</button>`;
      const boutons = [
        bouton("planNouveau", "Nouveau plan", "ajouter"),
        bouton("planDupliquer", "Dupliquer ce plan", "dupliquer"),
        bouton("planRenommer", "Renommer", "crayonEdit"),
        bouton("planSupprimer", "Supprimer ce plan", "corbeille", "boutonPictogramme danger"),
      ];
      return html`<div class="editeurLigne"><select id="planChoisir" aria-label="Plan de classe" style="flex:1">${options}</select>
        ${boutons}</div>
      <p class="small planEnregistrementAuto">Enregistré automatiquement${Store.dir ? " dans Glacis/preparer" : ""}.</p>`;
    },
    /** La salle : largeur et profondeur en mètres, modèle de disposition, meubles à ajouter. @param {PlanDeClasse} plan */
    htmlSalle(plan) {
      // une mesure en mètres ; « debutHtml » : les premiers attributs du champ, dans l'ordre où la page les a toujours eus
      /** @param {string} libelle @param {string} debutHtml @param {string} id @param {number} valeur */
      const mesure = (libelle, debutHtml, id, valeur) =>
        html`<span>${libelle}</span><input ${debutHtml} step="0.1" min="3" max="20" id="${id}" value="${valeur}" style="width:5rem"> m`;
      const dimensions = html`${mesure("Largeur", html`aria-label="Largeur" type="number"`, "planLargeur", plan.salle.largeur / 100)} <span style="width:.5rem">\
</span>${mesure("Profondeur", html`type="number" aria-label="Profondeur"`, "planProfondeur", plan.salle.profondeur / 100)}`;
      const modeles = [
        ["", "Choisir un modèle…"],
        ["doubles", "Rangées de tables doubles"],
        ["simples", "Tables simples"],
        ["ilots", "Îlots de 4"],
        ["u", "En U"],
        ["evaluation", "Évaluation (tables écartées)"],
        ["ateliers", "Ateliers"],
      ].map(([valeur, libelle]) => html`<option value="${valeur}">${libelle}</option>`);
      const meubles = Object.entries(PL_MEUBLES).map(
        ([cle, type]) => html`<button class="btn mini" data-add="${cle}">+ ${type.nom}</button>`
      );
      return html`<h3>La salle</h3>
      <div class="editeurLigne">${dimensions}</div>
      <div class="editeurLigne"><span>Disposition</span><select aria-label="Disposition" id="planDisposition">${modeles}</select></div>
      <div class="planAjouterMeubles">${meubles}</div>`;
    },
    /** Les élèves pas encore placés (à glisser sur une place), le placement automatique et « Vider les places ».
     *  @param {PlanDeClasse} plan @param {string[]} sansPlace @param {string[]} listeEleves */
    htmlEleves(plan, sansPlace, listeEleves) {
      const gauchers = plan.gauchers || [];
      /** @param {string} eleve */
      const puce = eleve =>
        html`<span class="planPastilleEleve${gauchers.includes(eleve) ? " g" : ""}" data-eleve-plan="${eleve}">${eleve}</span>`;
      const toutLeMonde = listeEleves.length ? html`<span class="small">Tout le monde est placé.</span>` : "";
      const aucunEleve = html`<p class="small">Aucun élève : ajoutez-les dans Réglages › La classe.</p>`;
      const boutons = html`<button class="btn actionPrincipale" id="planPlacementAutomatique">${svg("eclair", "iconeSvg iconeDansTexte")}Placement automatique</button><button class="btn" \
id="planViderLesPlaces">Vider les places</button>`;
      return html`<h3>Les élèves <span class="small">(${listeEleves.length})</span></h3>
      ${listeEleves.length ? "" : aucunEleve}
      <div class="planListeEleves" id="planElevesSansPlace">${sansPlace.length ? sansPlace.map(puce) : toutLeMonde}</div>
      <div class="editeurLigne">${boutons}</div>
      <p class="small">Le placement automatique suit les règles ci-dessous et évite de remettre côte à côte des élèves déjà voisins dans les plans précédents.</p>`;
    },
    /** Les règles du plan (chacune avec sa force et son bouton pour la retirer) et la ligne pour en ajouter une ; pour un remplaçant,
     *  seulement ce qu'elles font. @param {PlanDeClasse} plan @param {string[]} listeEleves */
    htmlRegles(plan, listeEleves) {
      if (ModeRemplacant.actif())
        return html`<h3>Les règles</h3>
      <p class="small">Réservé à l'enseignant. Ses règles s'appliquent au placement automatique.</p>`;
      // une règle : sa phrase, sa force, le bouton qui la retire
      /** @param {RegleDePlacement} regle @param {number} i */
      const regleHtml = (regle, i) => {
        const obligatoire = regle.force === "obligatoire";
        const phraseHtml = this.texteRegle(regle);
        return html`<div class="reglePlanDeClasse${obligatoire ? " regleObligatoire" : ""}"><span>${phraseHtml}</span><span \
          class="small">${obligatoire ? "obligatoire" : "souhaitée"}</span><button class="btn mini" \
data-supprimer-regle="${i}">${svg("fermer")}</button></div>`;
      };
      /** @param {Object<string, string>} table */
      const options = table =>
        Object.entries(table).map(([cle, texte]) => html`<option value="${cle}">${texte}</option>`);
      const prenoms = listeEleves.map(eleve => html`<option>${eleve}</option>`);
      const forces = html`<option value="obligatoire">Obligatoire</option><option value="souhaitee">Souhaitée</option>`;
      const regles = (plan.regles || []).map(regleHtml);
      return html`<h3>Les règles</h3>
      <div class="planRegles">${regles.length ? regles : html`<p class="small">Aucune règle.</p>`}</div>
      <div class="planRegleAjout"><select id="planRegleType">${options(PL_REGLES)}</select>
        <select id="planRegleEleveUn">${prenoms}</select><select id="planRegleEleveDeux">${prenoms}</select>
        <select id="planRegleZone">${options(PL_ZONES)}</select>
        <select id="planRegleForce">${forces}</select><button class="btn" id="planAjouterRegle">Ajouter</button></div>`;
    },
    /** Les gauchers (placés à gauche des tables doubles) et l'écriture des étiquettes (script ou cursive). @param {PlanDeClasse} plan @param {string[]} listeEleves */
    htmlGauchersEtEcriture(plan, listeEleves) {
      const gauchers = plan.gauchers || [];
      /** @param {string} eleve */
      const caseGaucher = eleve => {
        const coche = gauchers.includes(eleve);
        return html`<label class="pastilleChoix${coche ? " on" : ""}"><input type="checkbox" data-gaucher="${eleve}"${coche ? html` checked` : ""}>${eleve}</label>`;
      };
      const policeHtml = A4.seg("police", plan.police || "script", [
        ["script", "Script"],
        ["cursive", "Cursive"],
      ]);
      return html`<details class="planGauchers"${this.gauchersOuverts ? html` open` : ""}><summary>Gauchers <span class="small">(placés à gauche des tables doubles)</span></summary>\
<div class="planListeEleves">${listeEleves.map(caseGaucher)}</div></details>
      <div class="editeurLigne"><span>Écriture</span>${html.brut(policeHtml)}</div>`;
    },
    /** choisir, créer, dupliquer, renommer, supprimer un plan @param {ElementDePage} formulaire @param {PlanDeClasse} plan */
    brancherPlans(formulaire, plan) {
      formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
      // changer de plan : il devient le plan courant, et on oublie le meuble sélectionné
      elementExige("#planChoisir", formulaire).onchange = evenement => {
        const copieDonnees = structuredClone(this.data());
        copieDonnees.courant = /** @type {HTMLInputElement} */ (evenement.target).value;
        this.sauver(copieDonnees);
        this.meubleChoisi = null;
        this.rendreTout();
      };
      // nouveau plan : on demande son nom (annuler ne crée rien)
      elementExige("#planNouveau", formulaire).onclick = async () => {
        const nom = await Dialogue.saisir({ titre: "Nouveau plan", valeur: `Plan ${this.data().plans.length + 1}` });
        if (nom === null) return;
        this.nouveau(nom.trim() || "Plan");
        this.rendreTout();
      };
      // dupliquer : copie du plan courant avec un identifiant neuf, qui devient le plan courant
      elementExige("#planDupliquer", formulaire).onclick = () => {
        const copieDonnees = structuredClone(this.data()),
          copie = { ...structuredClone(plan), id: this.id(), nom: plan.nom + " (copie)" };
        copieDonnees.plans.push(copie);
        copieDonnees.courant = copie.id;
        this.sauver(copieDonnees);
        this.rendreTout();
      };
      elementExige("#planRenommer", formulaire).onclick = async () => {
        const nom = await Dialogue.saisir({ titre: "Nom du plan", valeur: plan.nom });
        if (nom === null || !nom.trim()) return;
        this.modifier(brouillon => {
          brouillon.nom = nom.trim();
        });
      };
      // supprimer après confirmation ; le premier plan restant devient le courant
      elementExige("#planSupprimer", formulaire).onclick = async () => {
        if (!(await Dialogue.confirmer(html`Supprimer le plan « ${plan.nom} » ?`, { ok: "Supprimer", danger: true })))
          return;
        const copieDonnees = structuredClone(this.data());
        copieDonnees.plans = copieDonnees.plans.filter(autrePlan => autrePlan.id !== plan.id);
        copieDonnees.courant = copieDonnees.plans[0]?.id || null;
        this.sauver(copieDonnees);
        this.rendreTout();
      };
    },
    /** les dimensions de la salle, un modèle de disposition, ajouter un meuble @param {ElementDePage} formulaire @param {PlanDeClasse} plan */
    brancherSalle(formulaire, plan) {
      /** Lit une dimension saisie de la salle, en centimètres. */
      /** @param {string} champ @param {number} defaut */
      const lire = (champ, defaut) =>
        Math.round(
          Math.max(3, Math.min(20, +(/** @type {HTMLInputElement} */ ($(champ, formulaire)).value) || defaut)) * 100
        );
      /** Enregistre les dimensions saisies de la salle. */
      const dim = () =>
        this.modifier(brouillon => {
          brouillon.salle.largeur = lire("#planLargeur", 9);
          brouillon.salle.profondeur = lire("#planProfondeur", 7);
        });
      for (const champ of ["#planLargeur", "#planProfondeur"]) elementExige(champ, formulaire).onchange = dim;
      elementExige("#planDisposition", formulaire).onchange = async evenement => {
        const valeur = /** @type {HTMLInputElement} */ (evenement.target).value;
        if (!valeur) return;
        if (
          plan.meubles.length > 4 &&
          !(await Dialogue.confirmer("Remplacer la disposition actuelle (les élèves seront à replacer) ?", {
            ok: "Remplacer",
          }))
        ) {
          /** @type {HTMLInputElement} */ (evenement.target).value = "";
          return;
        }
        this.modifier(brouillon => {
          brouillon.meubles = this.modele(valeur, brouillon.salle, eleves().length || 22);
        });
      };
      formulaire.querySelectorAll("[data-add]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.modifier(brouillon => {
              const gabarit = PL_MEUBLES[/** @type {string} */ (bouton.dataset.add)],
                meuble = {
                  id: this.id(),
                  type: /** @type {string} */ (bouton.dataset.add),
                  x: Math.round(brouillon.salle.largeur / 2),
                  y: Math.round(brouillon.salle.profondeur / 2),
                  rotation: 0,
                  places: Array(gabarit.places.length).fill(null),
                };
              brouillon.meubles.push(meuble);
              this.meubleChoisi = meuble.id;
              this.mode = "meubles";
            }))
      );
    },
    /** placement automatique, vider les places, ajouter une règle @param {ElementDePage} formulaire @param {PlanDeClasse} plan */
    brancherRegles(formulaire, plan) {
      elementExige("#planPlacementAutomatique", formulaire).onclick = () => this.auto();
      elementExige("#planViderLesPlaces", formulaire).onclick = () =>
        this.modifier(brouillon =>
          brouillon.meubles.forEach(meuble => {
            meuble.places = meuble.places.map(() => null);
          })
        );
      if (!$("#planAjouterRegle", formulaire)) return; // pour un remplaçant, les règles ne se montrent pas
      /** Lit le type de règle choisi. */
      const typeR = () => {
        const type = /** @type {HTMLInputElement} */ ($("#planRegleType", formulaire)).value;
        elementExige("#planRegleEleveDeux", formulaire).classList.toggle(
          "hidden",
          !["separer", "ensemble"].includes(type)
        );
        elementExige("#planRegleZone", formulaire).classList.toggle("hidden", type !== "zone");
      };
      elementExige("#planRegleType", formulaire).onchange = typeR;
      typeR();
      elementExige("#planAjouterRegle", formulaire).onclick = () => {
        /** @type {RegleDePlacement} */
        const regle = {
          type: /** @type {HTMLInputElement} */ ($("#planRegleType", formulaire)).value,
          eleve: /** @type {HTMLInputElement} */ ($("#planRegleEleveUn", formulaire)).value,
          force: /** @type {HTMLInputElement} */ ($("#planRegleForce", formulaire)).value,
        };
        if (!regle.eleve) return;
        if (["separer", "ensemble"].includes(regle.type)) {
          regle.autreEleve = /** @type {HTMLInputElement} */ ($("#planRegleEleveDeux", formulaire)).value;
          if (regle.autreEleve === regle.eleve) return toast("Choisissez deux élèves différents.", "warn");
        }
        if (regle.type === "zone") regle.zone = /** @type {HTMLInputElement} */ ($("#planRegleZone", formulaire)).value;
        if (regle.type === "fixe") {
          const place = this.places(plan).find(place => place.nom === regle.eleve);
          if (!place) return toast(html`Placez d'abord ${regle.eleve} à sa place, puis ajoutez la règle.`, "warn");
          regle.meuble = place.meuble.id;
          regle.rang = place.i;
        }
        if (![regle.eleve, regle.autreEleve || regle.eleve].every(encoreUnEleve)) return this.rendreTout();
        this.modifier(brouillon => {
          brouillon.regles = [...(brouillon.regles || []), regle];
        });
      };
    },
    /** Écrit une règle en une phrase (du HTML : les prénoms en gras). @param {RegleDePlacement} regle @returns {string} */
    texteRegle(regle) {
      const phrase = Object.hasOwn(PHRASES_DES_REGLES, regle.type) ? PHRASES_DES_REGLES[regle.type] : null;
      return phrase ? phrase(regle) : html`<b>${regle.eleve}</b> garde sa place`;
    },
  })
);
