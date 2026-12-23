/* Élèves de la classe : ajouter, renommer, ordonner, retirer (un changement de prénom est reporté dans les métiers,
   groupes, cantine, tirage).
   Couche : fonctions (eleves/). Emploie coeur/ (stockage, dialogues, application, norm), calendrier/ et tous les
     modules d'eleves/, pour y reporter un renommage.
   Données : écrit eleves (reglages/eleves.json : liste, hors tirage, niveaux, niveau de chacun, dates d'entrée et de
     sortie, élèves partis) par Classe.enregistrer et Classe.modifier ; les fichiers du jour gardent les anciens
     prénoms (historique).
   Accroches : un renommage appelle renommerEleve de Metiers, Cantine, Tirage, Groupes et Appel ; un retrait appelle
     retirerEleve de Metiers et de Cantine ; toutRafraichir redessine l'appli ; émet « classe:niveaux » quand les niveaux
     de la classe changent (le fichier Excel de l'emploi du temps les suit : journee/edt-excel-export.js).
   Pourquoi ainsi : ce module est en haut du dossier : il emploie tous les autres et personne ne l'emploie ; il
     n'emploie pas journee/ (norm vient du socle, EdtNiveaux passe par l'accroche « classe:niveaux »). */
import { ajouterJours, dateDuTexte } from "../calendrier/calendrier.js";
import { toutRafraichir } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { Appel } from "./appel.js";
import { Cantine } from "./cantine.js";
import {
  anciens,
  eleves,
  horsTirage,
  inscription,
  niveauDe,
  NIVEAUX,
  niveauxClasse,
  rentree,
} from "./eleves-et-appel.js";
import { Metiers } from "./metiers.js";
import { Groupes } from "./panneau-eleves.js";
import { Tirage } from "./tirage.js";

/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */

/** Un prénom nettoyé : espaces au début et à la fin retirés, espaces multiples ramenés à un seul.
 *  @param {string|null|undefined} texte @returns {string} */
const prenomNettoye = texte =>
  String(texte || "")
    .trim()
    .replace(/\s+/g, " ");
/** Une liste où l'ancien prénom est remplacé par le nouveau (une valeur qui n'est pas une liste est rendue telle quelle).
 *  @template T @param {T} liste @param {string} ancien @param {string} nouveau @returns {T} */
const listeRenommee = (liste, ancien, nouveau) =>
  Array.isArray(liste) ? /** @type {T} */ (liste.map(valeur => (valeur === ancien ? nouveau : valeur))) : liste;
/** Les prénoms d'un texte collé (un par ligne, séparés aussi par « ; » ou une tabulation) : nettoyés, sans doublon
 *  (accents et majuscules ne comptent pas), les lignes vides écartées.
 *  @param {string} texte @returns {string[]} */
function prenomsDuTexteColle(texte) {
  /** @type {Set<string>} */
  const vus = new Set();
  return texte
    .split(/\r?\n|;|\t/)
    .map(prenomNettoye)
    .filter(nom => nom && !vus.has(texteDeRecherche(nom)) && vus.add(texteDeRecherche(nom)));
}
/** Une date d'entrée ou de sortie écrite dans les données des élèves (modifiées en place) ; une sortie effacée retire la
 *  date, une entrée effacée est gardée telle quelle.
 *  @param {DonneesDesEleves} donnees les données des élèves @param {string} nom @param {"entree"|"sortie"} champ @param {string} valeur */
function dateEcrite(donnees, nom, champ, valeur) {
  donnees.dates ||= {};
  donnees.dates[nom] = { ...inscription(nom), ...(donnees.dates[nom] || {}) };
  if (valeur) donnees.dates[nom][champ] = valeur;
  else if (champ === "sortie") delete donnees.dates[nom].sortie;
}
/** Un prénom changé dans les données des élèves (modifiées en place) : liste, hors tirage, anciens et dates.
 *  @param {DonneesDesEleves} donnees @param {string} ancien @param {string} nouveau */
function prenomChange(donnees, ancien, nouveau) {
  donnees.liste = listeRenommee(donnees.liste, ancien, nouveau);
  donnees.horsTirage = listeRenommee(donnees.horsTirage || [], ancien, nouveau);
  donnees.anciens = listeRenommee(donnees.anciens || [], ancien, nouveau);
  if (donnees.dates?.[ancien]) {
    donnees.dates[nouveau] = donnees.dates[ancien];
    delete donnees.dates[ancien];
  }
}
/** Un élève retiré de la classe dans les données des élèves (modifiées en place) : il devient « ancien élève », avec
 *  sa date de sortie.
 *  @param {DonneesDesEleves} donnees @param {string} nom @param {string} sortie dernier jour dans la classe, AAAA-MM-JJ */
function eleveRetire(donnees, nom, sortie) {
  donnees.liste = donnees.liste.filter(eleve => eleve !== nom);
  donnees.horsTirage = (donnees.horsTirage || []).filter(eleve => eleve !== nom);
  donnees.anciens = [...new Set([...(donnees.anciens || []), nom])];
  donnees.dates ||= {};
  donnees.dates[nom] = { ...inscription(nom), ...(donnees.dates[nom] || {}), sortie };
}
/** Toute la liste des élèves remplacée dans les données (modifiées en place) : ceux qui manquent à la nouvelle liste
 *  deviennent anciens élèves, sortis aujourd'hui ; les nouveaux entrent aujourd'hui (et ne sont plus anciens).
 *  @param {DonneesDesEleves} donnees @param {string[]} nouvelleListe @param {string} aujourdhui AAAA-MM-JJ */
function listeRemplacee(donnees, nouvelleListe, aujourdhui) {
  const avant = donnees.liste;
  donnees.dates ||= {};
  for (const nom of avant.filter(eleve => !nouvelleListe.includes(eleve))) {
    donnees.anciens = [...new Set([...(donnees.anciens || []), nom])];
    donnees.dates[nom] = { ...inscription(nom), ...(donnees.dates[nom] || {}), sortie: aujourdhui };
  }
  for (const nom of nouvelleListe.filter(eleve => !avant.includes(eleve))) {
    donnees.anciens = (donnees.anciens || []).filter(eleve => eleve !== nom);
    donnees.dates[nom] = { entree: aujourdhui };
  }
  donnees.liste = nouvelleListe;
  donnees.horsTirage = (donnees.horsTirage || []).filter(eleve => nouvelleListe.includes(eleve));
}

/** Ce qu'une ligne du tableau des élèves doit savoir de la classe : les élèves hors tirage, ceux sans métier, les niveaux.
 *  @typedef {{elevesHorsTirage: string[], sansMetier: string[], niveaux: string[], dbl: boolean}} ContexteDeLigne */
/** Une ligne par élève : prénom, niveau (cours double), entrée, tirage, métiers, monter, descendre, retirer.
   @param {string[]} noms @param {string[]} elevesHorsTirage @param {string[]} sansMetier @param {string[]} niveaux
   @param {boolean} dbl @returns {string[]} */
const clLignes = (noms, elevesHorsTirage, sansMetier, niveaux, dbl) =>
  noms.map((eleve, i) => ligneEleveHtml(eleve, i, noms.length, { elevesHorsTirage, sansMetier, niveaux, dbl }));
/* une ligne du tableau : numéro, prénom, niveau (cours double), entrée, tirage, métiers, boutons (monter, descendre, retirer) */
/** @param {string} eleve @param {number} i son rang @param {number} nombre les élèves de la classe @param {ContexteDeLigne} contexte
 *  @returns {string} HTML */
function ligneEleveHtml(eleve, i, nombre, { elevesHorsTirage, sansMetier, niveaux, dbl }) {
  const option = (/** @type {string} */ niveau) =>
    html`<option ${niveauDe(eleve) === niveau ? html`selected` : ""}>${niveau}</option>`;
  const niveau = dbl ? html`<td><select data-niveau-eleve="${eleve}">${niveaux.map(option)}</select></td>` : "";
  const bascule = (/** @type {string} */ attribut, /** @type {boolean} */ coche) =>
    html`<td><label class="boutonBascule"><input type="checkbox" ${attribut}="${i}" ${coche ? html`checked` : ""}></label></td>`;
  const monter = html`<button class="btn mini" data-monter-eleve="${i}" ${i ? "" : html`disabled`} title="Monter">${svg("haut")}</button>`,
    descendre = html`<button class="btn mini" data-descendre-eleve="${i}" ${i < nombre - 1 ? "" : html`disabled`} title="Descendre">${svg("bas")}</button>`,
    retirer = html`<button class="btn mini" data-del="${i}" title="Retirer de la classe">${svg("fermer")}</button>`;
  return html`<tr><td class="small">${i + 1}</td><td><input type="text" data-nom="${i}" value="${eleve}" maxlength="30"></td>
        ${niveau}
        <td><input type="date" data-date-entree="${eleve}" value="${inscription(eleve).entree}"></td>
        ${bascule(html`data-tirage-exclu`, !elevesHorsTirage.includes(eleve))}
        ${bascule(html`data-metier-exclu`, !sansMetier.includes(eleve))}
        <td class="classeActionsLigne">${monter}${descendre}${retirer}</td></tr>`;
}
/* une ligne du tableau des anciens élèves : prénom, entrée, sortie, réintégrer, oublier */
/** @param {string} eleve @returns {string} HTML */
function ligneAncienHtml(eleve) {
  const entree = html`<input type="date" data-date-entree="${eleve}" value="${inscription(eleve).entree}">`,
    sortie = html`<input type="date" data-date-sortie="${eleve}" value="${inscription(eleve).sortie || ""}">`;
  const oublier = html`<button class="btn mini" data-oub="${eleve}" title="Effacer de la liste des anciens élèves">${svg("fermer")}</button>`;
  return html`<tr><td>${eleve}</td><td>${entree}</td><td>${sortie}</td>
          <td class="classeActionsLigne"><button class="btn mini" data-rei="${eleve}">Réintégrer</button>${oublier}</td></tr>`;
}
/* ce que dit la liste, sous les niveaux */
const AIDE_DE_LA_LISTE =
  "Dans l'ordre du cahier d'appel. Un prénom modifié est mis à jour partout. La date d'entrée sert à l'appel et aux statistiques du registre (un élève n'est compté qu'à partir de cette date).";
/* le tableau des anciens élèves (entrée, sortie, réintégrer, oublier) ; rien s'il n'y en a pas */
/** @param {string[]} anc les anciens élèves @returns {string} HTML */
const clAnciens = anc =>
  anc.length
    ? html`<h4 style="margin:1rem 0 .3rem">Anciens élèves <span class="small">(gardés pour l'historique et les statistiques)</span></h4>
        <table class="classeTableau"><thead><tr><th>Prénom</th><th>Entrée</th><th title="Dernier jour dans la classe">Sortie</th><th></th></tr></thead><tbody>
        ${anc.map(ligneAncienHtml)}</tbody></table>`
    : "";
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
/** Les élèves de la classe : ajouter, renommer, ordonner, retirer, niveaux, élèves partis. `Classe.enregistrer` et `Classe.modifier` écrivent reglages/eleves.json. */
const Classe = {
  /** @type {?HTMLElement} la zone du panneau, tant qu'il est ouvert */
  corps: null,
  /** Ouvre le panneau « Élèves de la classe ». */
  ouvrir() {
    Panneaux.basculer(
      "classe",
      { titre: "Élèves de la classe", icone: "eleves", largeur: 62, h: 46 },
      (/** @type {HTMLElement} */ conteneur) => {
        this.corps = conteneur;
        this.rendre();
      }
    );
  },
  /** Dessine le tableau des élèves, la liste des anciens élèves et branche leurs boutons. */
  rendre() {
    const conteneur = this.corps;
    if (!conteneur?.isConnected) return;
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
    const ajouter = html`<input type="text" id="classeNouvelEleve" placeholder="Prénom du nouvel élève" maxlength="30"><label class="small">entré·e le <input type="date" id="classeNouvelEleveDate"
      value="${texteDeLaDate(maintenant())}"></label><button class="btn actionPrincipale" id="classeAjouter">Ajouter</button>`;
    conteneur.innerHTML = html`<div class="classeEcran">
      <div class="ligne classeNiveaux"><b>Niveaux de la classe :</b>${boutonsDesNiveaux}<span class="small">${aideNiveaux}</span></div>
      <p class="small" style="margin-top:0">${AIDE_DE_LA_LISTE}</p>
      <table class="classeTableau"><thead><tr>${enTetes}</tr></thead><tbody>
      ${clLignes(noms, elevesHorsTirage, sansMetier, niveaux, dbl)}
      </tbody></table>
      <div class="ligne">${ajouter}
        <span style="flex:1"></span><span class="small">${noms.length} élève${noms.length > 1 ? "s" : ""}</span></div>
      <div class="ligne"><button class="btn" id="classeTrierAlphabetique">Trier par ordre alphabétique</button><button
          class="btn" id="classeRemplacerListe">Remplacer toute la liste (nouvelle année)…</button></div>
      ${clAnciens(anc)}</div>`;
    this.brancherLignes(conteneur, noms);
    this.brancherAnciens(conteneur);
    this.brancherAjout(conteneur);
  },
  /* date d'entrée ou de sortie d'un élève ; une sortie effacée retire la date */
  /** @param {string} n le prénom @param {"entree"|"sortie"} champ @param {string} valeur la date AAAA-MM-JJ */
  dater(n, champ, valeur) {
    return this.modifier(e => dateEcrite(e, n, champ, valeur));
  },
  /* gestes du tableau des élèves : prénom, entrée, niveau, tirage, métiers, monter / descendre, retirer */
  /** @param {HTMLElement} conteneur le tableau @param {string[]} noms les prénoms, dans l'ordre des lignes */
  brancherLignes(conteneur, noms) {
    conteneur.querySelectorAll("[data-nom]").forEach((/** @type {ElementDePage} */ element) => {
      element.onchange = () =>
        this.renommer(noms[+(/** @type {string} */ (element.dataset.nom))], /** @type {string} */ (element.value));
      element.onkeydown = evenement => {
        if (evenement.key === "Enter") element.blur();
      };
    });
    conteneur.querySelectorAll("[data-date-entree]").forEach(
      (/** @type {ElementDePage} */ element) =>
        (element.onchange = () => {
          if (element.value) this.dater(/** @type {string} */ (element.dataset.dateEntree), "entree", element.value);
        })
    );
    conteneur.querySelectorAll("[data-niveau-eleve]").forEach(
      (/** @type {ElementDePage} */ element) =>
        (element.onchange = () =>
          this.modifier(e => {
            e.niveau = {
              ...(e.niveau || {}),
              [/** @type {string} */ (element.dataset.niveauEleve)]: /** @type {string} */ (element.value),
            };
          }))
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
        (element.onchange = () =>
          this.modifier(e => {
            const n = noms[+(/** @type {string} */ (element.dataset.tirageExclu))],
              hors = new Set(e.horsTirage || []);
            element.checked ? hors.delete(n) : hors.add(n);
            e.horsTirage = [...hors];
          }))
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
  /* gestes des anciens élèves : date de sortie, réintégrer, oublier */
  /** @param {HTMLElement} conteneur la zone du panneau */
  brancherAnciens(conteneur) {
    conteneur.querySelectorAll("[data-rei]").forEach(
      element =>
        (element.onclick = () => {
          const n = /** @type {string} */ (element.dataset.rei);
          this.modifier(e => {
            e.liste.push(n);
            e.anciens = (e.anciens || []).filter(eleve => eleve !== n);
            e.dates ||= {};
            e.dates[n] = { ...(e.dates[n] || {}), entree: e.dates[n]?.entree || rentree() };
            delete e.dates[n].sortie;
          });
          toast(`${esc(n)} est de retour dans la classe.`);
        })
    );
    conteneur.querySelectorAll("[data-oub]").forEach(
      element =>
        (element.onclick = async () => {
          const n = /** @type {string} */ (element.dataset.oub);
          if (
            !(await Dialogue.confirmer(
              `Effacer ${esc(n)} de la liste des anciens élèves ? Ses absences ne seront plus comptées dans les statistiques.`,
              { ok: "Effacer" }
            ))
          )
            return;
          this.modifier(e => {
            e.anciens = (e.anciens || []).filter(eleve => eleve !== n);
            if (e.dates) delete e.dates[n];
          });
        })
    );
  },
  /* ajout d'un élève (bouton ou Entrée), tri alphabétique, remplacement de toute la liste */
  /** @param {HTMLElement} conteneur la zone du panneau */
  brancherAjout(conteneur) {
    /** Ajoute l'élève tapé (prénom et date d'entrée) à la classe, sauf s'il y est déjà. */
    const ajouter = () => {
      const n = /** @type {HTMLInputElement} */ ($("#classeNouvelEleve", conteneur)).value.trim().replace(/\s+/g, " "),
        dateEntree =
          /** @type {HTMLInputElement} */ ($("#classeNouvelEleveDate", conteneur)).value || texteDeLaDate(maintenant());
      if (!n) return;
      if (eleves().some(eleve => texteDeRecherche(eleve) === texteDeRecherche(n)))
        return toast(`« ${esc(n)} » est déjà dans la liste.`, "warn");
      this.modifier(e => {
        e.liste.push(n);
        e.anciens = (e.anciens || []).filter(eleve => eleve !== n);
        e.dates ||= {};
        e.dates[n] = { entree: dateEntree };
      });
      toast(`${esc(n)} ajouté·e à la classe (entrée le ${dateTexte(dateDuTexte(dateEntree))}).`);
      setTimeout(() => $("#classeNouvelEleve", /** @type {HTMLElement} */ (this.corps))?.focus(), 50);
    };
    elementExige("#classeAjouter", conteneur).onclick = ajouter;
    elementExige("#classeNouvelEleve", conteneur).onkeydown = evenement => {
      if (evenement.key === "Enter") ajouter();
    };
    elementExige("#classeTrierAlphabetique", conteneur).onclick = async () => {
      if (await Dialogue.confirmer("Ranger les élèves par ordre alphabétique ?", { ok: "Trier" }))
        this.modifier(e => e.liste.sort((premier, second) => premier.localeCompare(second, "fr")));
    };
    elementExige("#classeRemplacerListe", conteneur).onclick = () => this.remplacerTout();
  },
  /** Enregistre la liste des élèves (reglages/eleves.json) sans rien redessiner : seul point d'écriture de ce fichier ;
   *  la configuration de la classe et l'édition Remplaçant y passent. @param {DonneesDesEleves} e */
  enregistrer(e) {
    Store.set("eleves", e);
  },
  /** Applique une modification à la liste des élèves, l'enregistre et redessine.
   *  @param {(donnees: DonneesDesEleves) => void} modification */
  modifier(modification) {
    const e = structuredClone(Store.get("eleves"));
    modification(e);
    this.enregistrer(e);
    this.apres();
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
    const sortieSaisie = await Dialogue.saisir({
      titre: `Retirer ${esc(n)} de la classe`,
      ok: "Retirer",
      valeur:
        texteDeLaDate(ajouterJours(maintenant(), -1)) < inscription(n).entree
          ? texteDeLaDate(maintenant())
          : texteDeLaDate(maintenant()),
      aide: "Dernier jour dans la classe (AAAA-MM-JJ). Son historique (appel, métiers, cantine, rapports) est conservé ; il apparaît dans « Anciens élèves ».",
    });
    if (sortieSaisie === null) return;
    const sortie = /^\d{4}-\d{2}-\d{2}$/.test(sortieSaisie.trim()) ? sortieSaisie.trim() : texteDeLaDate(maintenant());
    this.modifier(e => eleveRetire(e, n, sortie));
    Metiers.retirerEleve(n);
    Cantine.retirerEleve(n);
    this.apres();
    toast(`${esc(n)} a été retiré·e de la classe.`);
  },
  /** Renomme un élève partout : liste, métiers, cantine, tirage, groupes et appel. @param {string} ancien @param {string} nouveau */
  renommer(ancien, nouveau) {
    nouveau = prenomNettoye(nouveau);
    if (!nouveau || nouveau === ancien) return this.rendre();
    if (eleves().some(eleve => eleve !== ancien && texteDeRecherche(eleve) === texteDeRecherche(nouveau))) {
      toast(`« ${esc(nouveau)} » est déjà dans la liste.`, "warn");
      return this.rendre();
    }
    const remplacer = (/** @type {string[]} */ liste) => listeRenommee(liste, ancien, nouveau);
    this.modifier(e => prenomChange(e, ancien, nouveau));
    /* chaque fichier par son propriétaire (un seul module écrit chaque donnée) */
    Metiers.renommerEleve(remplacer, ancien, nouveau);
    Cantine.renommerEleve(remplacer);
    Tirage.renommerEleve(remplacer);
    Groupes.renommerEleve(remplacer);
    Appel.renommerEleve(remplacer);
    this.apres();
    toast(`« ${esc(ancien)} » s'appelle maintenant « ${esc(nouveau)} » partout.`);
  },
  /** Remplace toute la liste des élèves par celle qu'on colle : les absents de la nouvelle liste deviennent anciens
   *  élèves. */
  async remplacerTout() {
    const texte = await Dialogue.saisir({
      titre: "Liste des élèves",
      multi: true,
      ok: "Remplacer la liste",
      valeur: eleves().join("\n"),
      aide: "Un prénom par ligne, dans l'ordre du cahier d'appel (copier-coller depuis un tableur possible). Les élèves absents de la nouvelle liste sont retirés ; leur historique est conservé.",
    });
    if (texte === null) return;
    const nouvelleListe = prenomsDuTexteColle(texte);
    if (!nouvelleListe.length) return toast("La liste est vide : rien n'a été changé.", "warn");
    this.modifier(e => listeRemplacee(e, nouvelleListe, texteDeLaDate(maintenant())));
    toast(`Nouvelle liste : ${nouvelleListe.length} élèves. Les dates d'entrée se modifient dans le tableau.`);
  },
};

Crochets.sur("classe:ouvrir", () => Classe.ouvrir());

export {
  prenomNettoye,
  listeRenommee,
  prenomsDuTexteColle,
  dateEcrite,
  prenomChange,
  eleveRetire,
  listeRemplacee,
  Classe,
};
