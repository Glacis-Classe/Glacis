/* Rituels, progression : les contrôles et la fiche pédagogique de l'objectif.
   · la liste des objectifs d'un domaine, la limite des nombres et la pratique (apprendre, s'entraîner, revoir) ;
   · la fiche repliable : prérequis, relance, objectifs déjà enseignés, tables construites, bilan collectif, anciennes séries.
   Couche : fonctions (rituels/). Partie de RitProgression (progression.js), ajoutée par RitProgression.declarerPartie.
   Données : lit et écrit prefs.rituels.progression (par RitProgression.modifier) ; lit les séries gardées (RitMemo).
   Accroches : aucune.
   Pourquoi ainsi : coupé de progression.js pour que chaque fichier se lise en entier ; la partie ajoute ses membres à
     RitProgression sans en remplacer un, comme les autres objets écrits en plusieurs fichiers. */
import { Dialogue } from "../coeur/dialogues.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RIT_MATHS, RitProgression } from "./progression.js";
import { nombreALaFrancaise, ritNiveau } from "./rituels-multi-niveaux.js";
import { ritPrefs } from "./rituels.js";

/** Un objectif de la banque : son nom, son prérequis et son conseil de relance. @typedef {{nom: string, pre: string, conseil?: string}} ObjectifDeLaBanque */
/** @typedef {import("./progression.js").ConfigDeProgression} ConfigDeProgression */
/** @typedef {import("./progression.js").MembresDeProgression} Progression */
/** Les membres que la fiche et les contrôles ajoutent à RitProgression.
 *  @typedef {{selectObjectif: (domaine: string) => MorceauHtml, brancherObjectif: (domaine: string) => void,
 *    nombrePropose: () => boolean, controles: () => void, fiche: (domaine: string) => void,
 *    brancherFiche: (zone: HTMLElement, domaine: string, bilanIds: string[], config: ConfigDeProgression) => void,
 *    anciennesSeries: () => void, vide: (domaine: string) => void}} MembresDeLaFiche */

/** L'état du bilan collectif quand il est le même pour tous les objectifs de la reprise, sinon null.
 *  @param {Record<string, {etat: string}>} bilans @param {string} domaine @param {string[]} bilanIds
 *  @returns {?string} */
function etatCommun(bilans, domaine, bilanIds) {
  const premier = bilans[domaine + ":" + bilanIds[0]]?.etat;
  const identique = bilanIds.every(bilanId => bilans[domaine + ":" + bilanId]?.etat === premier);
  return bilanIds.length && identique ? premier : null;
}

RitProgression.declarerPartie({
  /** La liste déroulante des objectifs d'un domaine.
   *  @this {Progression} @param {string} domaine « calcul » ou « problemes » @returns {string} un morceau html */
  selectObjectif(domaine) {
    const config = this.config(),
      cat = this.catalogue(domaine),
      id = this.objectif(domaine);
    return html`<label>Objectif <select id="progressionObjectif">${this.annee()[
      /** @type {import("./progression-banque.js").DomaineDeProgression} */ (domaine)
    ].map(
      (ids, indice) =>
        html`<optgroup label="Conseillés en période ${indice + 1}${indice + 1 === config.periode ? " · période en cours" : ""}">${ids.map((/** @type {string} */ idPropose) => html`<option value="${idPropose}"${idPropose === id ? html` selected` : ""}>${cat[idPropose].nom}</option>`)}</optgroup>`
    )}</select></label>`;
  },
  /** Branche la liste des objectifs : un choix change l'objectif et redessine.
   *  @this {Progression} @param {string} domaine */
  brancherObjectif(domaine) {
    $("#progressionObjectif")?.addEventListener("change", evenement => {
      this.modifier(config => {
        config.choix = {
          ...(config.choix || {}),
          [domaine]: /** @type {HTMLSelectElement} */ (evenement.target).value,
        };
      });
      Rituels.rendre();
    });
  },
  /** Dit si « Explorer un nombre » montre un nombre proposé par Glacis (ni choisi, ni celui des jours d'école) : lui seul
   *  suit la limite des nombres. @this {Progression} */
  nombrePropose() {
    const prefs = ritPrefs(),
      source = this.config().explorerVue === "fleur" ? prefs.sourceDeLaFleur : prefs.sourceDuNombre;
    return prefs.onglet === "nombre" && (source || "auto") === "auto";
  },
  /** Les contrôles de la progression : limite des nombres et mode d'entraînement.
   *  @this {Progression} */
  controles() {
    if (!RIT_MATHS.includes(ritPrefs().onglet)) return;
    const zone = $("#optionsDuRituel"),
      config = this.config();
    if (!zone) return;
    // la limite des nombres ne concerne que le calcul et les problèmes ; le conseil de la période sert de repère
    const lim = ["calcul", "pb"].includes(ritPrefs().onglet) || this.nombrePropose(),
      annee = this.annee(),
      conseil = ritPrefs().onglet === "pb" ? annee.pb[config.periode - 1] : annee.n[config.periode - 1];
    // le champ « Nombres jusqu'à » et le choix « Pratique » (absent en fluence)
    zone.insertAdjacentHTML(
      "afterbegin",
      html`${lim ? html`<label title="Les calculs, les problèmes et le nombre proposé restent sous ce nombre. Vide : conseil de la période en cours (${nombreALaFrancaise(conseil)}).">Nombres jusqu'à <input type="number" id="progressionLimite" min="5" max="999999999" step="1" inputmode="numeric" value="${this.limite() ?? ""}" placeholder="${nombreALaFrancaise(conseil)}" style="width:6.5rem"></label>` : ""}
      ${
        ["calcul", "pb"].includes(ritPrefs().onglet) &&
        !(ritPrefs().onglet === "calcul" && config.calcFormat === "fluence")
          ? html`<label>Pratique <select id="progressionMode">${[
              ["apprendre", "Apprendre"],
              ["entrainer", "S'entraîner"],
              ["revoir", "Revoir"],
            ].map(
              ([valeur, libelle]) =>
                html`<option value="${valeur}"${config.mode === valeur ? html` selected` : ""}>${libelle}</option>`
            )}</select></label>`
          : ""
      }`
    );
    const champLimite = $("#progressionLimite");
    if (champLimite) {
      champLimite.addEventListener("keydown", evenement => evenement.stopPropagation());
      // une limite valide (5 ou plus) est gardée, sinon on la retire et le conseil de la période s'applique ; les séries sont oubliées pour être refaites
      champLimite.addEventListener("change", () => {
        const saisie = Math.floor(+(/** @type {HTMLInputElement} */ (champLimite).value));
        this.modifier(x => {
          if (Number.isFinite(saisie) && saisie >= 5) x.limite = saisie;
          else delete x.limite;
        });
        RitMemo.oublier("calcul");
        RitMemo.oublier("fluence");
        RitMemo.oublier("pb");
        Rituels.oublierTirage("probleme");
        Rituels.rendre();
      });
    }
    $("#progressionMode")?.addEventListener("change", evenement => {
      this.modifier(config => (config.mode = /** @type {HTMLSelectElement} */ (evenement.target).value));
      Rituels.rendre();
    });
  },
  /** Dessine la fiche de progression d'un domaine : objectifs, enseignés, tables, bilans.
   *  @this {Progression} @param {string} domaine */
  fiche(domaine) {
    const zone = $("#zoneDuRituel"),
      cat = this.catalogue(domaine),
      id = this.objectif(domaine),
      config = this.config(),
      objectif = cat[id],
      key = domaine + ":" + id;
    if (!zone) return;
    // la fiche reste ouverte ou fermée comme avant le redessin
    const ouvert = !!zone.querySelector(".progressionFiche[open]");
    zone.querySelectorAll(".progressionFiche,.progressionBilan").forEach(element => element.remove());
    zone.classList.add("progressif");
    // en « Revoir », le bilan porte sur tous les objectifs de la reprise, sinon sur l'objectif courant ; l'état n'est montré que s'il est le même pour tous
    const types = this.ids(domaine),
      bilanIds = config.mode === "revoir" ? this.candidats(domaine) : [id],
      etat = etatCommun(config.bilans, domaine, bilanIds);
    // la fiche pédagogique repliable, puis la ligne du bilan collectif
    zone.insertAdjacentHTML(
      "beforeend",
      html`<details class="progressionFiche"${ouvert ? html` open` : ""}><summary>Progression · ${ritNiveau()} · conseils de la période ${config.periode} · fiche pédagogique</summary>
      <p>Repères proposés à ajuster aux apprentissages de la classe. La période en cours (d'après le calendrier) n'est qu'un conseil et ne valide aucun acquis : tous les objectifs restent sélectionnables. « Nombres jusqu'à » limite les nombres pour s'adapter au groupe.</p>
      <p><b>Prérequis :</b> ${objectif.pre} <b>Relance :</b> ${objectif.conseil || (domaine === "calcul" ? "Faire expliquer un calcul choisi, puis vérifier par une autre démarche." : "Faire reformuler la relation entre les quantités avant de choisir un calcul.")}</p>
      <p><b>Point de vigilance :</b> ${domaine === "calcul" ? "Distinguer fait non mémorisé, erreur de numération et procédure encore fragile." : "Distinguer compréhension de l'histoire, relation construite, calcul et interprétation du résultat."}</p>
      <p>« Revoir » propose jusqu'à trois objectifs déjà enseignés, en donnant priorité à ceux à reprendre puis aux bilans les plus anciens. Le bilan collectif porte sur les objectifs de la reprise.</p>
      ${ritPrefs().progressionAvant?.niveau === ritNiveau() ? html`<p class="small">Réglage Flash avant cet essai : de ${/** @type {{flash: {min: number}}} */ (ritPrefs().progressionAvant).flash.min} à ${/** @type {{flash: {max: number}}} */ (ritPrefs().progressionAvant).flash.max}. Le réglage actuel reste modifiable dans Flash Maths.</p>` : ""}
      ${Object.entries(RitMemo.verrous()).some(([cle, verrou]) => !cle.startsWith("[") && verrou.niveau === ritNiveau()) ? html`<button class="btn" id="progressionAnciennes">Consulter les anciennes séries gardées</button>` : ""}
      <div class="progressionDejaEnseignes"><b>Objectifs déjà enseignés · utilisés dans « Revoir »</b>${types.map(type => html`<label class="caseACocher"><input type="checkbox" data-enseigne="${type}"${config.enseignes[domaine + ":" + type] ? html` checked` : ""}>${cat[type].nom}</label>`)}</div>
      ${domaine === "calcul" ? html`<fieldset class="progressionTables"><legend>Tables déjà construites pour les révisions</legend>${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(table => html`<label class="caseACocher"><input type="checkbox" data-table="${table}"${config.tables.includes(table) ? html` checked` : ""}>${table}</label>`)}</fieldset>` : ""}
      </details><div class="progressionBilan"><span title="${bilanIds.map(bilanId => cat[bilanId].nom).join(" · ")}">Bilan collectif · ${config.mode === "revoir" ? `${bilanIds.length} objectif(s) de cette reprise` : objectif.nom}</span>${[
        ["reprendre", "À reprendre"],
        ["consolider", "À consolider"],
        ["aise", "À l'aise"],
      ].map(
        ([valeur, libelle]) =>
          html`<button class="btn mini${etat === valeur ? " on" : ""}" data-bilan="${valeur}"${bilanIds.length ? "" : html` disabled`}>${libelle}</button>`
      )}${config.bilans[key] ? html`<span class="small">${config.bilans[key].date}</span>` : ""}</div>`
    );
    this.brancherFiche(zone, domaine, bilanIds, config);
  },
  /** Branche les cases « déjà enseigné », les tables, les boutons de bilan collectif et les anciennes séries de la fiche.
   *  @this {Progression} @param {HTMLElement} zone @param {string} domaine @param {string[]} bilanIds les objectifs du bilan
   *  @param {ConfigDeProgression} config */
  brancherFiche(zone, domaine, bilanIds, config) {
    // une case « déjà enseigné » : en « Revoir », la liste des reprises change tout de suite
    zone.querySelectorAll("[data-enseigne]").forEach(
      caseObjectif =>
        (caseObjectif.onchange = () => {
          this.modifier(
            config =>
              (config.enseignes[domaine + ":" + caseObjectif.dataset.enseigne] = /** @type {HTMLInputElement} */ (
                caseObjectif
              ).checked)
          );
          if (config.mode === "revoir") Rituels.rendre();
        })
    );
    // une table au moins doit rester cochée : la dernière est recochée d'office
    zone.querySelectorAll("[data-table]").forEach(
      caseTable =>
        (caseTable.onchange = () => {
          const tables = [...zone.querySelectorAll("[data-table]:checked")].map(
            caseCochee => +(caseCochee.dataset.table ?? 0)
          );
          if (!tables.length) {
            caseTable.checked = true;
            return;
          }
          this.modifier(config => (config.tables = tables));
          Rituels.rendre();
        })
    );
    // un bilan s'applique à tous les objectifs de la reprise et les compte comme enseignés ; la série est tirée à nouveau
    zone.querySelectorAll("[data-bilan]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.modifier(config => {
            bilanIds.forEach(bilanId => {
              const k = domaine + ":" + bilanId;
              config.bilans[k] = {
                etat: bouton.dataset.bilan ?? "",
                date: texteDeLaDate(maintenant()),
                periode: config.periode,
              };
              config.enseignes[k] = true;
            });
          });
          RitMemo.oublier(domaine === "calcul" ? "calcul" : "pb");
          if (domaine === "problemes") Rituels.oublierTirage("probleme");
          Rituels.rendre();
        })
    );
    $("#progressionAnciennes")?.addEventListener("click", () => this.anciennesSeries());
  },
  /** Ouvre la fenêtre qui consulte les séries gardées avant la nouvelle progression (même niveau).
   *  @this {Progression} */
  anciennesSeries() {
    const anciennes = Object.entries(RitMemo.verrous()).filter(
      ([cle, verrou]) => !cle.startsWith("[") && verrou.niveau === ritNiveau()
    );
    Dialogue.ouvrir(
      `<h3>Anciennes séries · ${ritNiveau()}</h3><p>Elles sont conservées ici. Elles ne remplacent pas les séries de la nouvelle progression.</p>${anciennes
        .map(([ancienne, verrou]) => {
          const serie = verrou.data,
            /** @type {Array<{question: string, reponse: string}>} */
            cartes = Array.isArray(serie) ? serie : serie.cartes || [];
          return `<details><summary>${esc(serie.nom || ancienne)}</summary>${cartes.length ? cartes.map(carte => `<p>${carte.question} · ${carte.reponse}</p>`).join("") : `<p>${esc(serie.n != null ? nombreALaFrancaise(serie.n) : (serie.mots || []).join(", "))}</p>`}</details>`;
        })
        .join("")}<div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>Fermer</button></div>`,
      (/** @type {HTMLElement} */ boite, /** @type {(ok: boolean) => void} */ fermer) => {
        elementExige("[data-ok]", boite).onclick = () => fermer(true);
      }
    );
  },
  /** Message affiché quand aucun objectif n'est coché (la fiche s'ouvre pour en choisir).
   *  @this {Progression} @param {string} domaine */
  vide(domaine) {
    elementExige("#zoneDuRituel").innerHTML =
      html`<div class="messageSansObjectif">Choisis dans la fiche les objectifs déjà enseignés pour préparer leurs reprises.</div>`;
    this.fiche(domaine);
  },
});
