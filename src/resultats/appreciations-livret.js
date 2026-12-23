/* Résultats · informations du livret (LSU) : la fenêtre où l'on règle l'école (UAI), la classe, la direction,
   l'enseignant, le découpage et les dates des périodes, l'INE et les accompagnements (PAP, PPRE…) de chaque élève.
   Ce sont les informations qu'attend un import dans le LSU (notice « LSUN import bilan » V1.22).
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (dialogues, page, icônes,
     préférences, stockage), calendrier/ (les périodes) et eleves/ (la liste de la classe).
   Données : lit et écrit `resultats.lsu` (Resultats.lsu, Resultats.ecrire) ; la classe vient du livret, à défaut des
     préférences.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; le bouton « Livret (LSU) » de l'écran des
     appréciations appelle reglerLsu.
   Pourquoi ainsi : sortie de appreciations.js (plus de 400 lignes de code). */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { LSU_ACC } from "./appreciations.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").LivretLsu} LivretLsu */
/** @typedef {import("./resultats.js").PersonneDuLivret} PersonneDuLivret */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    reglerLsu: () => Promise<void>,
 *    lireLsu: (fenetre: ElementDePage, listeEleves: string[]) => Partial<LivretLsu>,
 *    fenetreLsuHtml: (livret: LivretLsu, listeEleves: string[], classe: string) => string,
 *    lsuEcoleHtml: (livret: LivretLsu, classe: string) => string,
 *    periodesLsuTexte: (livret: LivretLsu) => string}} MembresDuLivret */

/** Ce qu'attend le livret, en tête de sa fenêtre d'informations. */
const PRESENTATION_DU_LIVRET =
  "Ce qu'attend le livret scolaire unique pour recevoir les bilans de la classe. " +
  "L'UAI, l'identifiant de la classe et les INE se trouvent dans ONDE : demandez-les à la direction. " +
  "Ces données restent dans le dossier de la classe.";
/** L'aide de la partie « Élèves » de la fenêtre du livret. */
const AIDE_DES_ELEVES_DU_LIVRET =
  "INE : 11 caractères (sur la fiche de l'élève dans ONDE). Accompagnements : ils figurent dans le livret.";
/** Une personne de la fenêtre du livret (direction, enseignant) : civilité, nom, prénom (ids : les trois champs). */
function personneLsuHtml(
  /** @type {[string, string, string]} */ [idCivilite, idNom, idPrenom],
  /** @type {PersonneDuLivret} */ personne
) {
  const option = (/** @type {string} */ valeur, /** @type {string} */ affiche) =>
    html`<option value="${valeur}"${personne.civ === valeur ? html` selected` : ""}>${affiche}</option>`;
  const civilite = html`<select id="${idCivilite}">${option("MME", "Mme")}${option("M", "M.")}</select>`;
  const champNom = html`<input id="${idNom}" value="${personne.nom || ""}" placeholder="Nom">`,
    champPrenom = html`<input id="${idPrenom}" value="${personne.prenom || ""}" placeholder="Prénom">`;
  return html`<div class="resultatsChampsTroisColonnes">${civilite}${champNom}${champPrenom}</div>`;
}
/** Une ligne d'élève de la fenêtre du livret : son INE et ses accompagnements (boutons à bascule). */
function eleveLsuHtml(/** @type {string} */ eleve, /** @type {number} */ indice, /** @type {LivretLsu} */ livret) {
  const infos = livret.eleves[eleve] || {};
  const accompagnement = (/** @type {[string, string]} */ [code, libelle]) =>
    html`<button class="btn mini${infos.acc?.includes(code) ? " on" : ""}" data-acc="${code}" title="${libelle}">${code}</button>`;
  const ine = html`<input class="livretIdentifiantNational" value="${infos.ine || ""}" maxlength="11" placeholder="INE" style="text-transform:uppercase">`;
  return html`<tr data-rang-eleve="${indice}"><th>${eleve}</th><td>${ine}</td>
          <td class="livretAccompagnements">${LSU_ACC.map(accompagnement)}</td></tr>`;
}
/** Une personne du livret (direction, enseignant), lue dans la fenêtre des informations : civilité, nom, prénom. */
function personneDuLivret(
  /** @type {ElementDePage} */ fenetre,
  /** @type {string} */ champCivilite,
  /** @type {string} */ champNom,
  /** @type {string} */ champPrenom
) {
  return {
    civ: /** @type {HTMLInputElement} */ ($(champCivilite, fenetre)).value,
    nom: /** @type {HTMLInputElement} */ ($(champNom, fenetre)).value.trim(),
    prenom: /** @type {HTMLInputElement} */ ($(champPrenom, fenetre)).value.trim(),
  };
}

/** @type {MembresDuLivret & ThisType<ResultatsComplet>} */
const membresDuLivret = {
  /* ---------- INFORMATIONS DU LIVRET ---------- */
  async reglerLsu() {
    // la classe vient du livret ; à défaut, des préférences
    const livret = this.lsu(),
      listeEleves = eleves(),
      classe = livret.classe || Prefs.lire().classe || "";
    const reponse = await Dialogue.ouvrir(
      this.fenetreLsuHtml(livret, listeEleves, classe),
      (/** @type {ElementDePage} */ fenetre, /** @type {(reponse: Partial<LivretLsu> | null) => void} */ fermer) => {
        fenetre.classList.add("resultatsDialogue", "resultatsLivretDialogue");
        // les touches tapées dans la fenêtre ne remontent pas aux raccourcis de la page, sauf Échap qui la ferme
        fenetre.addEventListener(
          "keydown",
          /** @type {KeyboardEvent} */ evenement => {
            if (evenement.key !== "Escape") evenement.stopPropagation();
          }
        );
        fenetre
          .querySelectorAll("[data-acc]")
          .forEach((/** @type {ElementDePage} */ bouton) => (bouton.onclick = () => bouton.classList.toggle("on")));
        elementExige("[data-annuler]", fenetre).onclick = () => fermer(null);
        elementExige("[data-ok]", fenetre).onclick = () => fermer(this.lireLsu(fenetre, listeEleves));
      }
    );
    if (!reponse) return;
    // fusionner : un élève qui n'est plus dans la liste garde ses informations
    Object.assign(livret, reponse, { eleves: { ...livret.eleves, ...reponse.eleves } });
    if (!livret.idBe) delete livret.idBe;
    // enregistrer, puis dire ce qui reste à compléter
    this.ecrire(true);
    const manques = this.lsuManque();
    if (manques.length)
      toast(`Informations du livret enregistrées. Reste à compléter : ${esc(manques.join(", "))}.`, "warn", 7000);
    else toast("Informations du livret complètes.", undefined, 7000);
    this.rendre();
  },
  /* Enregistrer : relire tous les champs de la fenêtre du livret (UAI et INE en majuscules) */
  lireLsu(fenetre, listeEleves) {
    // un élève : son INE et ses accompagnements, relus sur sa ligne
    const eleveLu = (/** @type {string} */ eleve, /** @type {number} */ indice) => {
      const ligne = /** @type {ElementDePage} */ ($(`tr[data-rang-eleve="${indice}"]`, fenetre));
      return [
        eleve,
        {
          ine: /** @type {HTMLInputElement} */ ($(".livretIdentifiantNational", ligne)).value.trim().toUpperCase(),
          acc: [...ligne.querySelectorAll("[data-acc].on")].map(bouton => /** @type {string} */ (bouton.dataset.acc)),
        },
      ];
    };
    return {
      ecole: /** @type {HTMLInputElement} */ ($("#livretEcoleNom", fenetre)).value.trim(),
      uai: /** @type {HTMLInputElement} */ ($("#livretCodeEtablissement", fenetre)).value.trim().toUpperCase(),
      classe: /** @type {HTMLInputElement} */ ($("#livretClasseNom", fenetre)).value.trim(),
      idBe: /** @type {HTMLInputElement} */ ($("#livretIdentifiantClasse", fenetre)).value.trim(),
      direction: personneDuLivret(fenetre, "#lsDc", "#lsDn", "#lsDp"),
      enseignant: personneDuLivret(fenetre, "#lsEc2", "#lsEn", "#lsEp"),
      eleves: Object.fromEntries(listeEleves.map(eleveLu)),
    };
  },
  /* la fenêtre du livret : ce qui manque, école et classe, direction, enseignant, périodes (en lecture seule), élèves */
  fenetreLsuHtml(livret, listeEleves, classe) {
    const manque = this.lsuManque();
    const etat = manque.length
      ? html`<p class="resultatsLivretManque">À compléter : ${manque.join(", ")}.</p>`
      : html`<p class="resultatsInformationsCompletes">Informations complètes</p>`;
    return html`<h3>${svg("livre")} Livret scolaire (LSU) : informations</h3>
      <p class="small">${PRESENTATION_DU_LIVRET}</p>
      ${etat}
      ${this.lsuEcoleHtml(livret, classe)}
      <fieldset class="resultatsGroupeChamps"><legend>Directeur ou directrice</legend>${personneLsuHtml(["lsDc", "lsDn", "lsDp"], livret.direction)}</fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Enseignant ou enseignante</legend>${personneLsuHtml(["lsEc2", "lsEn", "lsEp"], livret.enseignant)}</fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Périodes du livret</legend><p class="small">${this.periodesLsuTexte(livret)}</p></fieldset>
      <fieldset class="resultatsGroupeChamps"><legend>Élèves</legend><p class="small">${AIDE_DES_ELEVES_DU_LIVRET}</p>
        <table class="resultatsLivretEleves"><tbody>${listeEleves.map((eleve, indice) => eleveLsuHtml(eleve, indice, livret))}</tbody></table></fieldset>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`;
  },
  /* fenêtre du livret, partie « École et classe » : école, UAI, classe, identifiant de la classe */
  lsuEcoleHtml(livret, classe) {
    const champ = (/** @type {string} */ libelleHtml, /** @type {string} */ champHtml) =>
      html`<label class="resultatsChamp"><span>${libelleHtml}</span>${champHtml}</label>`;
    const majuscules = html` style="text-transform:uppercase"`,
      identifiant = String(livret.idBe || "");
    return html`<fieldset class="resultatsGroupeChamps"><legend>École et classe</legend><div class="resultatsChampsDeuxColonnes">
        ${champ("École", html`<input id="livretEcoleNom" value="${livret.ecole || ""}" placeholder="Nom de l'école">`)}
        ${champ(html`UAI (RNE) <small>7 chiffres et une lettre</small>`, html`<input id="livretCodeEtablissement" value="${livret.uai || ""}" maxlength="8" placeholder="0570000A"${majuscules}>`)}
        ${champ("Classe", html`<input id="livretClasseNom" value="${classe}" placeholder="CP">`)}
        ${champ(html`Identifiant de la classe <small>dans ONDE</small>`, html`<input id="livretIdentifiantClasse" value="${identifiant}" inputmode="numeric" placeholder="123456">`)}</div></fieldset>`;
  },
  /* fenêtre du livret : le découpage et, s'il y en a, les dates de la première à la dernière période */
  periodesLsuTexte(livret) {
    const dates = livret.dates.length
      ? ` · du ${this.dateFr(livret.dates[0].debut)} au ${this.dateFr(/** @type {{fin?: string}} */ (livret.dates.at(-1)).fin)}`
      : " · dates à régler";
    return html`${this.decoupe().n}${dates}. Le découpage et les dates se règlent dans les <b>Réglages des résultats</b> (le rouage, en haut à droite).`;
  },
};

Resultats.declarerPartie(membresDuLivret);
