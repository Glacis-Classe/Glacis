/* « Chercher un prénom » : la fenêtre qui montre où un prénom est encore écrit dans le dossier de la classe : les phrases de
   l'enseignant, les copies de fichiers, les sauvegardes.
   Couche : fonctions (eleves/). Emploie prenom-dans-les-textes.js, copies-de-sauvegarde.js, effacement.js et coeur/ ; ouverte
     par classe.js, et par effacer-un-eleve.js une fois un élève effacé.
   Données : ne change aucune donnée de la classe ; efface les copies de fichiers, les sauvegardes et la fiche en cours de
     l'Atelier que l'enseignant désigne.
   Accroches : annonce « atelier:vider » (l'Atelier vide sa fiche en cours).
   Pourquoi ainsi : une fenêtre qui reste ouverte, pas une question : l'enseignant corrige une phrase dans le cahier journal, puis
     revient voir la suivante. Elle se rouvre depuis « Élèves de la classe » : Glacis ne retient pas qui a été effacé. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Crochets } from "../coeur/crochets.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { DroitsAcces } from "../coeur/droits-acces.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { effacerLesSauvegardes, sauvegardesQuiContiennent } from "./copies-de-sauvegarde.js";
import { donneesDuPrenom } from "./effacement.js";
import { anciens, eleves } from "./eleves-et-appel.js";
import {
  chercherDansLesTextes,
  FICHE_EN_COURS,
  FICHIER_DE_TEXTE,
  SUR_CET_ORDINATEUR,
} from "./prenom-dans-les-textes.js";
import { PrenomsSuivis } from "./prenoms-suivis.js";

/** @typedef {import("./effacement.js").DonneesDUnEleve} DonneesDUnEleve */
/** @typedef {import("./effacement.js").JourneeTrouvee} JourneeTrouvee */
/** @typedef {import("./prenom-dans-les-textes.js").TexteTrouve} TexteTrouve */
/** @typedef {import("./prenom-dans-les-textes.js").FichierAPart} FichierAPart */
/** @typedef {import("../coeur/sauvegardes-menage.js").CopieDuDossier} CopieDeSauvegarde */
/** Ce que la fenêtre montre d'un prénom : ses textes, ses données (« connu » : il en a encore, ou il est dans la liste), et s'il vient
 *  d'être effacé, les journées gardées, d'avant « depuis ».
 *  @typedef {import("./prenom-dans-les-textes.js").RechercheFaite & {donnees: DonneesDUnEleve, gardees: JourneeTrouvee[],
 *    depuis: string, connu: boolean, vientDEtreEfface: boolean}} PrenomTrouve */
/** Ce que l'appelant donne : de quoi effacer un élève ; s'il vient de l'être, le jour AAAA-MM-JJ à partir duquel (« » : tous).
 *  @typedef {{effacer: (prenom: string) => unknown, effaceDepuis?: string}} OptionsDeRecherche */

/** Le nombre de fichiers nommés dans une phrase, au plus. */
const FICHIERS_NOMMES = 5;
/** Les premiers chemins d'une liste, et combien d'autres. @param {string[]} chemins */
const quelquesUns = chemins =>
  chemins.slice(0, FICHIERS_NOMMES).join(", ") +
  (chemins.length > FICHIERS_NOMMES ? ` et ${chemins.length - FICHIERS_NOMMES} de plus` : "");
/** Un nombre et son mot, accordés. @param {number} nombre @param {string} singulier @param {string} pluriel */
const compte = (nombre, singulier, pluriel) => `${nombre} ${nombre > 1 ? pluriel : singulier}`;

/** Un texte trouvé : son jour, son titre, le passage. @param {TexteTrouve} texte */
function passageHtml({ jour, titre, avant, mot, apres }) {
  const reperes = [jour && dateTexte(dateDuTexte(jour)), titre && `« ${titre} »`].filter(Boolean).join(", ");
  return html`<li>${reperes ? html`<span class="small">${reperes} :</span> ` : ""}${avant}<b>${mot}</b>${apres}</li>`;
}
/** Le prénom seul, quand une initiale ou une précision le suit : une phrase dit « Emma », pas « Emma B. ». Rien sinon.
 *  @param {string} prenom @returns {string|undefined} */
const prenomSeulDe = prenom => /^(.+?)(?: \p{L}{1,2}\.?| \(.*\)?)$/u.exec(prenom)?.[1];
/** Les textes, rangés par endroit. @param {string} prenom @param {TexteTrouve[]} textes */
function textesHtml(prenom, textes) {
  const court = prenomSeulDe(prenom),
    chercherLeCourt = court
      ? html`<p class="small">Une phrase peut dire seulement « ${court} ».
          <button class="btn mini" data-chercher="${court}">Chercher « ${court} »</button></p>`
      : "";
  if (!textes.length) return html`<p>Aucune phrase ne cite « ${prenom} ».</p>${chercherLeCourt}`;
  const vider = html`<p class="small">Elle n'est que dans ce navigateur, même si vous ne l'avez pas enregistrée.
    <button class="btn mini" data-vider-la-fiche>Vider la fiche en cours…</button></p>`;
  const parLieu = new Map(textes.map(({ lieu }) => [lieu, /** @type {Map<string, string>} */ (new Map())]));
  for (const texte of textes) {
    const ligne = passageHtml(texte);
    parLieu.get(texte.lieu)?.set(String(ligne), ligne); // la même phrase, au même endroit, ne se montre qu'une fois
  }
  const lieux = [...parLieu].map(
    ([lieu, lignes]) =>
      html`<details open><summary><b>${lieu}</b> (${lignes.size})</summary><ul>${[...lignes.values()]}</ul>
        ${lieu === FICHE_EN_COURS + SUR_CET_ORDINATEUR && vider}</details>`
  );
  return html`<p>Glacis ne change pas vos phrases : ouvrez chaque endroit et corrigez ce que vous voulez, puis cherchez à nouveau.</p>${lieux}${chercherLeCourt}`;
}
/** Le bouton qui propose d'effacer ce que Glacis garde encore à ce prénom. */
const BOUTON_EFFACER = html`<button class="btn mini" data-effacer-ces-donnees>Effacer…</button>`;
/** L'élève vient d'être effacé : c'est fait, sauf les journées d'avant son entrée, si l'enseignant les a gardées.
 *  @param {JourneeTrouvee[]} gardees @param {boolean} toutEstLu faux si des données ne se lisent pas en ce moment */
function effaceHtml(gardees, toutEstLu) {
  const cestFait = toutEstLu
      ? "C'est fait : Glacis n'a plus de données de cet élève."
      : "C'est fait, dans tout ce que Glacis arrive à lire en ce moment.",
    fait = html`<p><b>${cestFait}</b> Voici où son prénom est encore écrit.</p>`;
  if (!gardees.length) return fait;
  const portent = gardees.length > 1 ? "portent" : "porte";
  return html`${fait}<p>${compte(gardees.length, "journée", "journées")} d'avant son entrée ${portent} encore ce prénom, comme vous
    l'avez demandé : c'est peut-être celui d'un autre élève. ${BOUTON_EFFACER}</p>`;
}
/** Les données que Glacis garde encore à ce prénom. @param {string} prenom @param {DonneesDUnEleve} donnees */
function donneesHtml(prenom, { lieux, journees }) {
  if (!lieux.length && !journees.length) return "";
  const endroits = [...lieux, ...(journees.length ? [compte(journees.length, "journée", "journées")] : [])].join(", ");
  if (eleves().includes(prenom))
    return html`<p>« ${prenom} » est dans la classe. Ses données : ${endroits}. Seules les phrases sont montrées ici.</p>`;
  return html`<p class="reglagesAlerte">Glacis a encore des données à ce prénom : ${endroits}.
    ${BOUTON_EFFACER}</p>`;
}
/** Les données qui ne se lisent pas en ce moment : on ne sait pas si le prénom y est. @param {FichierAPart[]} donnees */
function donneesIllisiblesHtml(donnees) {
  if (!donnees.length) return "";
  return html`<p class="reglagesAlerte">Glacis n'arrive pas à lire en ce moment : ${quelquesUns(donnees.map(({ chemin }) => chemin))}.
    Ce prénom y est peut-être : cherchez à nouveau dans une minute. Si cela dure, un fichier est abîmé : une sauvegarde peut le
    ramener (Réglages, Sauvegardes).</p>`;
}
/** Les fichiers à part, chacun avec un bouton pour le supprimer. @param {FichierAPart[]} aPart */
function fichiersAPartHtml(aPart) {
  if (!aPart.length) return "";
  const lignes = aPart.map(({ chemin, sorte }, rang) => {
    const raison =
      sorte === "abime"
        ? "Fichier abîmé ou écriture inachevée ; ce prénom y est écrit."
        : "Copie faite quand deux postes ont écrit en même temps ; ce prénom y est écrit.";
    return html`<li><b>${chemin}</b><br><span class="small">${raison}</span> <button class="btn mini" data-supprimer-fichier="${rang}">Supprimer…</button></li>`;
  });
  return html`<h4>Fichiers à part</h4><ul>${lignes}</ul>`;
}
/** Ce que Glacis n'a pas regardé dans les sauvegardes. */
const LIMITES_DES_SAUVEGARDES = html`<p class="small">Une sauvegarde garde aussi vos phrases et ce que vos applis ont enregistré :
  Glacis n'y cherche pas ce prénom.</p>`;
/** Les sauvegardes qui contiennent le prénom, et quand il en aura disparu. @param {string} prenom @param {CopieDeSauvegarde[]} copies
 *  @param {boolean} connu vrai si Glacis a encore cet élève ou ses données : les prochaines sauvegardes les prendront aussi */
function sauvegardesHtml(prenom, copies, connu) {
  if (!Store.dossierEntier()) return html`<p>Sans dossier de la classe, Glacis ne fait pas de sauvegardes.</p>`;
  if (!copies.length)
    return html`<p>Aucune sauvegarde ne contient les données de « ${prenom} ».</p>${LIMITES_DES_SAUVEGARDES}`;
  const combien = html`${compte(copies.length, "sauvegarde contient", "sauvegardes contiennent")}`;
  if (connu)
    return html`<p>${combien} ses données. Les prochaines les prendront aussi, tant que Glacis les garde.</p>${LIMITES_DES_SAUVEGARDES}`;
  const departs = copies.flatMap(({ depart }) => depart ?? []),
    quiRestent = copies.filter(({ depart }) => depart === null).map(({ nom }) => `« ${Sauvegarde.libelle(nom)} »`),
    dernier = new Date(Math.max(Date.now(), ...departs));
  const quand = departs.length
    ? html` Glacis en fait une par semaine et efface les plus anciennes. Si vous l'ouvrez chaque semaine, la dernière qui
        contient ce prénom partira vers le ${dateTexte(dernier)}.`
    : "";
  const restent = quiRestent.length ? html` Sans limite de temps, Glacis garde aussi ${quiRestent.join(", ")}.` : "";
  return html`<p>${combien} encore ses données.${quand}${restent}</p>
    <p><button class="btn" data-effacer-les-copies>Effacer aussi les copies…</button></p>${LIMITES_DES_SAUVEGARDES}`;
}

/** Les fichiers d'un type que Glacis ne lit pas, comptés par type : « 3 .pdf, 1 .doc ». @param {string[]} chemins */
function parType(chemins) {
  /** @type {Map<string, number>} */
  const nombres = new Map();
  for (const chemin of chemins) {
    const type = /\.[^./]+$/.exec(chemin)?.[0].toLowerCase() ?? "sans type";
    nombres.set(type, (nombres.get(type) ?? 0) + 1);
  }
  return [...nombres].map(([type, nombre]) => `${nombre} ${type}`).join(", ");
}
/** Ce que la recherche ne voit pas. @param {string[]} nonLus les chemins des fichiers laissés de côté */
function limitesDeLaRecherche(nonLus) {
  const autres = nonLus.filter(chemin => !FICHIER_DE_TEXTE.test(chemin)),
    refuses = nonLus.filter(chemin => FICHIER_DE_TEXTE.test(chemin));
  return [
    "Glacis lit ses propres fichiers, les textes, et les documents Word (.docx), Excel (.xlsx) et LibreOffice (.odt, .ods).",
    autres.length && `Il n'a pas lu les autres fichiers de la classe : ${parType(autres)}.`,
    refuses.length && `Il n'a pas réussi à lire : ${quelquesUns(refuses)}.`,
    "Un autre ordinateur, ou un autre navigateur, garde sa propre fiche en cours de l'Atelier : cherchez aussi là-bas.",
    "Glacis ne voit pas ce que vous avez imprimé, envoyé ou copié hors du dossier de la classe.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** La fenêtre « Chercher un prénom ». */
const RechercheDUnPrenom = {
  /** @type {?HTMLElement} */
  corps: null,
  /** @type {OptionsDeRecherche} */
  options: { effacer: () => {} },
  /** L'élève qu'on vient d'effacer, tant que la fenêtre est ouverte, et le jour AAAA-MM-JJ à partir duquel (« » : tous).
   *  @type {?{prenom: string, depuis: string}} */
  efface: null,
  /** Le numéro de la dernière recherche lancée : une plus ancienne qui finit après elle n'affiche rien. */
  numero: 0,
  /** Ouvre la fenêtre, et cherche ce prénom s'il est donné. @param {string} prenom @param {OptionsDeRecherche} options */
  ouvrir(prenom, options) {
    if (!DroitsAcces.enregistrable("eleves")) return Store.refuser("eleves"); // mode remplaçant
    this.options = options;
    this.efface = options.effaceDepuis === undefined ? null : { prenom, depuis: options.effaceDepuis };
    Panneaux.ouvrir("chercherPrenom", { titre: "Chercher un prénom", icone: "loupe", largeur: 48, h: 42 }, corps => {
      this.corps = corps;
      corps.innerHTML = html`<div class="chercherPrenom"><div class="ligne"><label>Prénom <input type="text" id="chercherPrenomChamp" maxlength="40"></label>
        <button class="btn actionPrincipale" id="chercherPrenomBouton">Chercher</button></div><div id="chercherPrenomReponse"></div></div>`;
      const champ = this.champ();
      elementExige("#chercherPrenomBouton", corps).onclick = () => this.chercher(champ.value.trim());
      champ.onkeydown = evenement => {
        if (evenement.key === "Enter") this.chercher(champ.value.trim());
      };
    });
    if (!prenom) return this.champ().focus();
    return this.chercher(prenom);
  },
  /** Le champ du prénom. */
  champ() {
    return /** @type {HTMLInputElement} */ (
      elementExige("#chercherPrenomChamp", /** @type {HTMLElement} */ (this.corps))
    );
  },
  /** Cherche partout et montre la réponse : d'abord les textes, puis les sauvegardes, plus longues à lire.
   *  @param {string} saisi le prénom ; ses accents et ses majuscules peuvent manquer */
  async chercher(saisi) {
    if (!saisi) return;
    this.champ().value = saisi;
    const numero = ++this.numero,
      zone = elementExige("#chercherPrenomReponse", /** @type {HTMLElement} */ (this.corps)),
      perimee = () => numero !== this.numero || !zone.isConnected;
    /** Dit où l'on en est, sans rien montrer d'une recherche dépassée. @param {string} etape */
    const suivre = etape => {
      if (!perimee()) zone.innerHTML = html`<p role="status">Recherche de « ${saisi} »… ${etape}</p>`;
    };
    suivre("");
    try {
      if (Dossier.enAttente()) throw new Error("Le dossier de la classe n'est pas relié en ce moment.");
      const prenom = saisi === this.efface?.prenom ? saisi : await PrenomsSuivis.prenomConnu(saisi),
        trouve = await this.toutTrouver(prenom, suivre);
      if (perimee()) return;
      this.montrer(zone, prenom, trouve);
      const copies = await sauvegardesQuiContiennent(prenom, trouve.depuis);
      if (perimee()) return;
      const sauvegardes = elementExige("#chercherPrenomSauvegardes", zone);
      sauvegardes.innerHTML = html`${sauvegardesHtml(prenom, copies, trouve.connu)}`;
      sauvegardes
        .querySelector("[data-effacer-les-copies]")
        ?.addEventListener("click", () => this.effacerLesCopies(prenom, copies));
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "chercher un prénom");
      if (perimee()) return;
      zone.innerHTML = html`<p class="reglagesAlerte">La recherche s'est arrêtée : ${/** @type {Error} */ (erreur).message}
        Vérifiez que le dossier de la classe est accessible, puis cherchez à nouveau.</p>`;
    }
  },
  /** Tout ce que Glacis trouve d'un prénom, sauvegardes mises à part. Après un effacement, les journées gardées parce qu'elles sont
   *  d'avant l'entrée de l'élève sont comptées à part. @param {string} prenom @param {(etape: string) => void} suivre
   *  @returns {Promise<PrenomTrouve>} */
  async toutTrouver(prenom, suivre) {
    const efface = this.efface?.prenom === prenom ? this.efface : null,
      depuis = efface?.depuis ?? "",
      { lieux, journees } = await donneesDuPrenom(prenom),
      siennes = journees.filter(({ date }) => date >= depuis),
      connu = lieux.length > 0 || siennes.length > 0 || [...eleves(), ...anciens()].includes(prenom),
      textes = await chercherDansLesTextes(prenom, { prenomSeul: !connu && !journees.length, suivre });
    return {
      ...textes,
      donnees: { lieux, journees: siennes },
      gardees: journees.filter(({ date }) => date < depuis),
      depuis,
      connu,
      vientDEtreEfface: !!efface && !connu,
    };
  },
  /** Montre ce qui a été trouvé ; la place des sauvegardes est remplie ensuite. @param {HTMLElement} zone @param {string} prenom
   *  @param {PrenomTrouve} trouve */
  montrer(zone, prenom, { textes, aPart, nonLus, donnees, gardees, vientDEtreEfface }) {
    const illisibles = aPart.filter(({ sorte }) => sorte === "donnees"),
      inutiles = aPart.filter(({ sorte }) => sorte !== "donnees");
    zone.innerHTML = html`${vientDEtreEfface ? effaceHtml(gardees, !illisibles.length) : donneesHtml(prenom, donnees)}${donneesIllisiblesHtml(illisibles)}
      <h4>Vos phrases</h4>${textesHtml(prenom, textes)}${fichiersAPartHtml(inutiles)}
      <h4>Sauvegardes</h4><div id="chercherPrenomSauvegardes" role="status">Lecture des sauvegardes…</div>
      <p class="small">${limitesDeLaRecherche(nonLus)}</p>`;
    zone.querySelector("[data-effacer-ces-donnees]")?.addEventListener("click", () => this.options.effacer(prenom));
    const court = /** @type {ElementDePage|null} */ (zone.querySelector("[data-chercher]"));
    court?.addEventListener("click", () => this.chercher(/** @type {string} */ (court.dataset.chercher)));
    zone.querySelector("[data-vider-la-fiche]")?.addEventListener("click", () => this.viderLaFicheEnCours(prenom));
    this.brancherLesFichiers(zone, prenom, inutiles);
  },
  /** Les boutons « Supprimer… » des fichiers à part. @param {HTMLElement} zone @param {string} prenom @param {FichierAPart[]} aPart */
  brancherLesFichiers(zone, prenom, aPart) {
    zone.querySelectorAll("[data-supprimer-fichier]").forEach(
      (/** @type {ElementDePage} */ bouton) =>
        (bouton.onclick = async () => {
          const { chemin } = aPart[Number(bouton.dataset.supprimerFichier)],
            question = html`Supprimer « ${chemin} » ?<br><span class="small">Glacis ne se sert pas de ce fichier, mais il peut
              contenir du travail sur d'autres élèves qui n'est nulle part ailleurs.</span>`;
          if (!(await DialogueProtege.confirmer(question, { ok: "Supprimer", danger: true }))) return;
          const dossiers = chemin.split("/"),
            nom = /** @type {string} */ (dossiers.pop());
          try {
            await (await Store.sousDossier(dossiers, false, Store.dossierEntier())).removeEntry(nom);
          } catch (erreur) {
            JournalErreurs.rattrapee(erreur, "supprimer une copie : " + chemin);
            toast(`« ${nom} » n'a pas pu être supprimé.`, "warn");
          }
          this.chercher(prenom);
        })
    );
  },
  /** Vide la fiche en cours de l'Atelier, une fois confirmé, puis cherche à nouveau. @param {string} prenom */
  async viderLaFicheEnCours(prenom) {
    const question = html`Vider la fiche en cours de l'Atelier ?<br><span class="small">Ce que vous n'avez pas enregistré dans
      « Mes fiches » sera perdu. Vos fiches enregistrées restent.</span>`;
    if (!(await DialogueProtege.confirmer(question, { ok: "Vider", danger: true }))) return;
    await Crochets.attendre("atelier:vider");
    await this.chercher(prenom);
  },
  /** Efface les sauvegardes qui contiennent l'élève, une fois confirmé. @param {string} prenom @param {CopieDeSauvegarde[]} copies */
  async effacerLesCopies(prenom, copies) {
    const lesquelles =
        copies.length > 1 ? `les ${copies.length} sauvegardes qui contiennent` : "la sauvegarde qui contient",
      question = html`Effacer ${lesquelles} « ${prenom} » ?<br><span class="small">Glacis fait d'abord une sauvegarde neuve,
        sans cet élève. Ensuite, vous ne pourrez plus revenir à un jour d'avant.</span>`;
    const accord = copies.length > 1 ? "Effacer ces copies" : "Effacer cette copie";
    if (!(await DialogueProtege.confirmer(question, { ok: accord, danger: true }))) return;
    const zone = this.corps?.querySelector("#chercherPrenomSauvegardes");
    if (zone) zone.innerHTML = html`Effacement des copies…`;
    const restantes = await effacerLesSauvegardes(copies);
    if (!restantes) toast("La sauvegarde neuve n'a pas pu être faite : aucune copie n'a été effacée.", "warn", 9000);
    else if (restantes.length)
      toast(
        `${compte(restantes.length, "copie n'a pas pu être effacée", "copies n'ont pas pu être effacées")}. Fermez les fichiers ouverts dans un autre logiciel, puis recommencez.`,
        "warn",
        9000
      );
    if (this.corps?.isConnected) await this.chercher(prenom);
  },
};

export { RechercheDUnPrenom };
