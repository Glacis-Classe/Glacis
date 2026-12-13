/* PRÉPARER › PLAN DE CLASSE, le formulaire : la liste des plans, la salle et ses meubles, les élèves à placer, les
   règles de placement (et leur phrase), les gauchers, l'écriture des étiquettes.
   Couche : fonctions (preparer/). Membres ajoutés à Plan (Plan.declarerPartie, preparer/plan-de-classe.js).
   Données : n'écrit rien elle-même : chaque changement passe par Plan.modifier (preparer/plans-de-classe.json).
   Accroches : aucune.
   Pourquoi ainsi : le formulaire est la plus grosse partie du plan de classe ; à part, chaque fichier reste lisible. */

import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { A4 } from "../documents/fiche-a4.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { PL_MEUBLES, PL_REGLES, PL_ZONES, Plan } from "./plan-de-classe.js";

/** Une règle en une phrase, selon son type (« fixe » : « garde sa place », dans Plan.texteRegle). */
const PHRASES_DES_REGLES = {
  separer: regle => `Séparer <b>${esc(regle.eleve)}</b> et <b>${esc(regle.autreEleve)}</b>`,
  ensemble: regle => `<b>${esc(regle.eleve)}</b> avec <b>${esc(regle.autreEleve)}</b>`,
  seul: regle => `<b>${esc(regle.eleve)}</b> seul à sa table`,
  zone: regle => `<b>${esc(regle.eleve)}</b> : ${PL_ZONES[regle.zone].toLowerCase()}`,
};

Plan.declarerPartie({
  /** Dessine le formulaire de réglages du plan. */
  formulaire() {
    const formulaire = $("#plForm", this.zone),
      donnees = this.data(),
      plan = this.courant();
    if (!plan) return;
    const sansPlace = this.nonPlaces(plan),
      listeEleves = eleves();
    formulaire.innerHTML = this.htmlFormulaire(donnees, plan, sansPlace, listeEleves);
    this.brancherPlans(formulaire, plan);
    this.brancherSalle(formulaire, plan);
    this.brancherRegles(formulaire, plan);
    this.brancherListes(formulaire);
  },
  /* le formulaire : le plan, la salle, les élèves, les règles, les gauchers, l'écriture */
  htmlFormulaire(donnees, plan, sansPlace, listeEleves) {
    return [
      this.htmlChoixDuPlan(donnees, plan),
      this.htmlSalle(plan),
      this.htmlEleves(plan, sansPlace, listeEleves),
      this.htmlRegles(plan, listeEleves),
      this.htmlGauchersEtEcriture(plan, listeEleves),
    ].join("\n      ");
  },
  /** Le choix du plan et ses boutons (nouveau, dupliquer, renommer, supprimer), puis la mention d'enregistrement. */
  htmlChoixDuPlan(donnees, plan) {
    const options = donnees.plans
      .map(
        autrePlan =>
          `<option value="${autrePlan.id}"${autrePlan.id === plan.id ? " selected" : ""}>${esc(autrePlan.nom)}</option>`
      )
      .join("");
    const bouton = (id, titre, icone, classe = "btnIc") =>
      `<button type="button" class="${classe}" id="${id}" title="${esc(titre)}" aria-label="${esc(titre)}">${svg(icone)}</button>`;
    const boutons = [
      bouton("planNouveau", "Nouveau plan", "ajouter"),
      bouton("planDupliquer", "Dupliquer ce plan", "dupliquer"),
      bouton("planRenommer", "Renommer", "crayonEdit"),
      bouton("planSupprimer", "Supprimer ce plan", "corbeille", "btnIc danger"),
    ].join("");
    return `<div class="editeurLigne"><select id="planChoisir" aria-label="Plan de classe" style="flex:1">${options}</select>
        ${boutons}</div>
      <p class="small plAuto">Enregistré automatiquement${Store.dir ? " dans Glacis/preparer" : ""}.</p>`;
  },
  /** La salle : largeur et profondeur en mètres, modèle de disposition, meubles à ajouter. */
  htmlSalle(plan) {
    // une mesure en mètres ; « debut » : les premiers attributs du champ, dans l'ordre où la page les a toujours eus
    const mesure = (libelle, debut, id, valeur) =>
      `<span>${esc(libelle)}</span><input ${debut} step="0.1" min="3" max="20" id="${id}" value="${valeur}" style="width:5rem"> m`;
    const dimensions =
      mesure("Largeur", 'aria-label="Largeur" type="number"', "planLargeur", plan.salle.largeur / 100) +
      ' <span style="width:.5rem"></span>' +
      mesure("Profondeur", 'type="number" aria-label="Profondeur"', "planProfondeur", plan.salle.profondeur / 100);
    const modeles = [
      ["", "Choisir un modèle…"],
      ["doubles", "Rangées de tables doubles"],
      ["simples", "Tables simples"],
      ["ilots", "Îlots de 4"],
      ["u", "En U"],
      ["evaluation", "Évaluation (tables écartées)"],
      ["ateliers", "Ateliers"],
    ]
      .map(([valeur, libelle]) => `<option value="${valeur}">${esc(libelle)}</option>`)
      .join("");
    return `<h3>La salle</h3>
      <div class="editeurLigne">${dimensions}</div>
      <div class="editeurLigne"><span>Disposition</span><select aria-label="Disposition" id="planDisposition">${modeles}</select></div>
      <div class="plAdd">${Object.entries(PL_MEUBLES)
        .map(([cle, type]) => `<button class="btn mini" data-add="${cle}">+ ${esc(type.nom)}</button>`)
        .join("")}</div>`;
  },
  /** Les élèves pas encore placés (à glisser sur une place), le placement automatique et « Vider les places ». */
  htmlEleves(plan, sansPlace, listeEleves) {
    const gauchers = plan.gauchers || [];
    const puce = eleve =>
      `<span class="plChip${gauchers.includes(eleve) ? " g" : ""}" data-eleve-plan="${esc(eleve)}">${esc(eleve)}</span>`;
    const toutLeMonde = listeEleves.length ? `<span class="small">Tout le monde est placé.</span>` : "";
    const aucunEleve = `<p class="small">Aucun élève : ajoutez-les dans Réglages › Élèves de la classe.</p>`;
    const boutons =
      `<button class="btn actionPrincipale" id="plAutoB">${svg("eclair", "iconeSvg iconeDansTexte")}Placement automatique</button>` +
      `<button class="btn" id="plVide">Vider les places</button>`;
    return `<h3>Les élèves <span class="small">(${listeEleves.length})</span></h3>
      ${listeEleves.length ? "" : aucunEleve}
      <div class="planListeEleves" id="planElevesNonPlaces">${sansPlace.map(puce).join("") || toutLeMonde}</div>
      <div class="editeurLigne">${boutons}</div>
      <p class="small">Le placement automatique suit les règles ci-dessous et évite de remettre côte à côte des élèves déjà voisins dans les plans précédents.</p>`;
  },
  /** Les règles du plan (chacune avec sa force et son bouton pour la retirer) et la ligne pour en ajouter une. */
  htmlRegles(plan, listeEleves) {
    // une règle : sa phrase, sa force, le bouton qui la retire
    const regleHtml = (regle, i) => {
      const obligatoire = regle.force === "obligatoire";
      return (
        `<div class="plR${obligatoire ? " ob" : ""}"><span>${this.texteRegle(regle)}</span>` +
        `<span class="small">${obligatoire ? "obligatoire" : "souhaitée"}</span>` +
        `<button class="btn mini" data-supprimer-regle="${i}">${svg("fermer")}</button></div>`
      );
    };
    const options = table =>
      Object.entries(table).map(([cle, texte]) => `<option value="${cle}">${esc(texte)}</option>`);
    const prenoms = listeEleves.map(eleve => `<option>${esc(eleve)}</option>`).join("");
    const forces = `<option value="obligatoire">Obligatoire</option><option value="souhaitee">Souhaitée</option>`;
    return `<h3>Les règles</h3>
      <div class="planRegles">${(plan.regles || []).map(regleHtml).join("") || `<p class="small">Aucune règle.</p>`}</div>
      <div class="planRegleAjout"><select id="planRegleType">${options(PL_REGLES).join("")}</select>
        <select id="planRegleEleveA">${prenoms}</select><select id="planRegleEleveB">${prenoms}</select>
        <select id="planRegleZone">${options(PL_ZONES).join("")}</select>
        <select id="planRegleForce">${forces}</select><button class="btn" id="plRAdd">Ajouter</button></div>`;
  },
  /** Les gauchers (placés à gauche des tables doubles) et l'écriture des étiquettes (script ou cursive). */
  htmlGauchersEtEcriture(plan, listeEleves) {
    const gauchers = plan.gauchers || [];
    const caseGaucher = eleve => {
      const coche = gauchers.includes(eleve);
      return `<label class="pastilleChoix${coche ? " on" : ""}"><input type="checkbox" data-gaucher="${esc(eleve)}"${coche ? " checked" : ""}>${esc(eleve)}</label>`;
    };
    const sommaireHtml = `<summary>Gauchers <span class="small">(placés à gauche des tables doubles)</span></summary>`;
    return `<details class="planGauchers">${sommaireHtml}<div class="planListeEleves">${listeEleves.map(caseGaucher).join("")}</div></details>
      <div class="editeurLigne"><span>Écriture</span>${A4.seg("police", plan.police || "script", [
        ["script", "Script"],
        ["cursive", "Cursive"],
      ])}</div>`;
  },
  /* choisir, créer, dupliquer, renommer, supprimer un plan */
  brancherPlans(formulaire, plan) {
    formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
    // changer de plan : il devient le plan courant, et on oublie le meuble sélectionné
    $("#planChoisir", formulaire).onchange = evenement => {
      const copieDonnees = structuredClone(this.data());
      copieDonnees.courant = evenement.target.value;
      this.sauver(copieDonnees);
      this.meubleChoisi = null;
      this.rendreTout();
    };
    // nouveau plan : on demande son nom (annuler ne crée rien)
    $("#planNouveau", formulaire).onclick = async () => {
      const nom = await Dialogue.saisir({ titre: "Nouveau plan", valeur: `Plan ${this.data().plans.length + 1}` });
      if (nom === null) return;
      this.nouveau(nom.trim() || "Plan");
      this.rendreTout();
    };
    // dupliquer : copie du plan courant avec un identifiant neuf, qui devient le plan courant
    $("#planDupliquer", formulaire).onclick = () => {
      const copieDonnees = structuredClone(this.data()),
        copie = { ...structuredClone(plan), id: this.id(), nom: plan.nom + " (copie)" };
      copieDonnees.plans.push(copie);
      copieDonnees.courant = copie.id;
      this.sauver(copieDonnees);
      this.rendreTout();
    };
    $("#planRenommer", formulaire).onclick = async () => {
      const nom = await Dialogue.saisir({ titre: "Nom du plan", valeur: plan.nom });
      if (nom === null || !nom.trim()) return;
      this.modifier(brouillon => {
        brouillon.nom = nom.trim();
      });
    };
    // supprimer après confirmation ; le premier plan restant devient le courant
    $("#planSupprimer", formulaire).onclick = async () => {
      if (!(await Dialogue.confirmer(`Supprimer le plan « ${esc(plan.nom)} » ?`, { ok: "Supprimer", danger: true })))
        return;
      const copieDonnees = structuredClone(this.data());
      copieDonnees.plans = copieDonnees.plans.filter(autrePlan => autrePlan.id !== plan.id);
      copieDonnees.courant = copieDonnees.plans[0]?.id || null;
      this.sauver(copieDonnees);
      this.rendreTout();
    };
  },
  /* les dimensions de la salle, un modèle de disposition, ajouter un meuble */
  brancherSalle(formulaire, plan) {
    /** Lit une dimension saisie de la salle, en centimètres. */
    const lire = (champ, defaut) => Math.round(Math.max(3, Math.min(20, +$(champ, formulaire).value || defaut)) * 100);
    /** Enregistre les dimensions saisies de la salle. */
    const dim = () =>
      this.modifier(brouillon => {
        brouillon.salle.largeur = lire("#planLargeur", 9);
        brouillon.salle.profondeur = lire("#planProfondeur", 7);
      });
    for (const champ of ["#planLargeur", "#planProfondeur"]) $(champ, formulaire).onchange = dim;
    $("#planDisposition", formulaire).onchange = async evenement => {
      const valeur = evenement.target.value;
      if (!valeur) return;
      if (
        plan.meubles.length > 4 &&
        !(await Dialogue.confirmer("Remplacer la disposition actuelle (les élèves seront à replacer) ?", {
          ok: "Remplacer",
        }))
      ) {
        evenement.target.value = "";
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
            const gabarit = PL_MEUBLES[bouton.dataset.add],
              meuble = {
                id: this.id(),
                type: bouton.dataset.add,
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
  /* placement automatique, vider les places, ajouter une règle */
  brancherRegles(formulaire, plan) {
    $("#plAutoB", formulaire).onclick = () => this.auto();
    $("#plVide", formulaire).onclick = () =>
      this.modifier(brouillon =>
        brouillon.meubles.forEach(meuble => {
          meuble.places = meuble.places.map(() => null);
        })
      );
    /** Lit le type de règle choisi. */
    const typeR = () => {
      const type = $("#planRegleType", formulaire).value;
      $("#planRegleEleveB", formulaire).classList.toggle("hidden", !["separer", "ensemble"].includes(type));
      $("#planRegleZone", formulaire).classList.toggle("hidden", type !== "zone");
    };
    $("#planRegleType", formulaire).onchange = typeR;
    typeR();
    $("#plRAdd", formulaire).onclick = () => {
      const regle = {
        type: $("#planRegleType", formulaire).value,
        eleve: $("#planRegleEleveA", formulaire).value,
        force: $("#planRegleForce", formulaire).value,
      };
      if (!regle.eleve) return;
      if (["separer", "ensemble"].includes(regle.type)) {
        regle.autreEleve = $("#planRegleEleveB", formulaire).value;
        if (regle.autreEleve === regle.eleve) return toast("Choisissez deux élèves différents.", "warn");
      }
      if (regle.type === "zone") regle.zone = $("#planRegleZone", formulaire).value;
      if (regle.type === "fixe") {
        const place = this.places(plan).find(place => place.nom === regle.eleve);
        if (!place) return toast(`Placez d'abord ${esc(regle.eleve)} à sa place, puis ajoutez la règle.`, "warn");
        regle.meuble = place.meuble.id;
        regle.rang = place.i;
      }
      this.modifier(brouillon => {
        brouillon.regles = [...(brouillon.regles || []), regle];
      });
    };
  },
  /** Écrit une règle en une phrase (du HTML : les prénoms en gras). */
  texteRegle(regle) {
    const phrase = Object.hasOwn(PHRASES_DES_REGLES, regle.type) ? PHRASES_DES_REGLES[regle.type] : null;
    return phrase ? phrase(regle) : `<b>${esc(regle.eleve)}</b> garde sa place`;
  },
});
