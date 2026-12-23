/* Outils personnels, éditeur : le formulaire (nom, description, icône, onglets, images, liens), sa lecture, sa validation
   et la suppression d'un outil.
   Couche : fonctions (outils/). Emploie coeur/page.js, coeur/panneaux.js, coeur/messages.js, coeur/icones.js,
     coeur/stockage.js et outils-perso.js (par l'objet qui se donne en paramètre) ; employé par outils/outils-perso.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie les outils personnels de l'objet OutilsPerso qui se
     donne à lui (liste enregistrée, images).
   Accroches : aucune.
   Pourquoi ainsi : sorti de outils-perso.js (affichage des outils, images, liens) ; l'OutilsPerso se passe lui-même en
     paramètre. */

import { Dialogue } from "../coeur/dialogues.js";
import { ICONES, svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, esc, html } from "../coeur/page.js";
import { panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { Outils } from "./outils.js";

/** Les outils personnels qui se donnent à ce module. @typedef {typeof import("./outils-perso.js").OutilsPerso} LesOutilsPerso */
/** @typedef {import("./outils-perso.js").OutilPersonnel} OutilPersonnel */
/** @typedef {import("./outils-perso.js").OngletDOutil} OngletDOutil */

/** Les pictogrammes proposés pour un outil personnel (noms de coeur/icones.js). */
const ICONES_OUTILS = [
  "image",
  "piano",
  "livre",
  "abc",
  "lettre",
  "crayon",
  "ardoise",
  "nombres",
  "regle",
  "horloge",
  "calendrier",
  "globe",
  "carte",
  "loupe",
  "soleil",
  "fleur",
  "ampoule",
  "note",
  "palette",
  "ballon",
  "coeur",
  "etoile",
  "cible",
  "bulle",
  "grille",
  "de",
  "eleves",
  "fichier",
];

/** L'élément du formulaire trouvé par son sélecteur : il existe tant que le formulaire est ouvert.
 *  @param {string} selecteur @param {ParentNode} racine @returns {ElementDePage} */
const trouver = (selecteur, racine) => /** @type {ElementDePage} */ ($(selecteur, racine));
/** Le champ de saisie du formulaire trouvé par son sélecteur.
 *  @param {string} selecteur @param {ParentNode} racine @returns {HTMLInputElement} */
const champ = (selecteur, racine) => /** @type {HTMLInputElement} */ ($(selecteur, racine));

/** Dessine le formulaire de création ou de modification d'un outil.
 *  @param {LesOutilsPerso} outilsPerso */
async function rendreEd(outilsPerso) {
  for (const adresse of adressesDesVignettes.splice(0)) URL.revokeObjectURL(adresse);
  const corps = outilsPerso.corpsEd,
    outil = /** @type {OutilPersonnel} */ (outilsPerso.brouillon);
  if (!corps?.isConnected) return;
  if (outil.faces.length === 1) delete outil.faces[0].verrou;
  corps.innerHTML = html`${formulaireHtml(outilsPerso, outil, await vignettes(outilsPerso, outil))}`;
  brancherEd(outilsPerso, corps, outil);
  if (!outil.nom) setTimeout(() => $("#editeurOutilNom", corps)?.focus(), 50);
}

/** Les adresses temporaires des vignettes du formulaire affiché : rendues au navigateur au prochain dessin du formulaire.
 *  @type {string[]} */
const adressesDesVignettes = [];

/** l'adresse temporaire de l'image de chaque onglet (fichier choisi, ou image déjà enregistrée)
 *  @param {LesOutilsPerso} outilsPerso @param {OutilPersonnel} outil */
async function vignettes(outilsPerso, outil) {
  /** @type {Record<string, ?string>} */
  const vig = {};
  for (const onglet of outil.faces) {
    if (outilsPerso.attente[onglet.id]) {
      vig[onglet.id] = URL.createObjectURL(outilsPerso.attente[onglet.id]);
      adressesDesVignettes.push(/** @type {string} */ (vig[onglet.id]));
    } else vig[onglet.id] = outilsPerso.nouveau ? null : await outilsPerso.image(outil.id, onglet.id);
  }
  return vig;
}

/** le nom d'un onglet et sa case « Verrouillé » (seulement s'il y a plusieurs onglets)
 *  @param {OngletDOutil} onglet @param {number} i */
function nomEtVerrouHtml(onglet, i) {
  return html`<input type="text" data-onglet-nom="${i}" placeholder="Nom de l'onglet ${i + 1}" value="${onglet.nom}"><label class="small editeurOutilVerrou" title="Onglet verrouillé : il ne \
s'ouvre pas tant qu'il n'est pas déverrouillé (ou clic droit sur l'onglet)"><input type="checkbox"
data-onglet-verrou="${i}" ${onglet.verrou ? html`checked` : ""}>${svg("verrou", "iconeSvg iconeDansTexte")}Verrouillé</label>`;
}

/** Le formulaire : nom, description, icône, une image par onglet, boutons.
 *  @param {LesOutilsPerso} outilsPerso @param {OutilPersonnel} outil @param {Record<string, ?string>} vig */
function formulaireHtml(outilsPerso, outil, vig) {
  const plusieurs = outil.faces.length > 1;
  return html`<div class="editeurOutil">
    <div><h4>Nom affiché</h4><input type="text" id="editeurOutilNom" maxlength="40" placeholder="Ex. Affiche des sons, Frise du temps, Carte de France…" value="${outil.nom}"></div>
    <div><h4>Description <span class="small">(sous le nom, dans Outils)</span></h4><input type="text" id="outilPersoDescription" maxlength="60" placeholder="Ex. Les sons de la période 2"
      value="${outil.desc || ""}"></div>
    <div><h4>Icône</h4><div class="editeurOutilIcones">${ICONES_OUTILS.filter(icone => ICONES[icone]).map(
      icone =>
        html`<button class="${outil.icone === icone ? "on" : ""}" data-icone-choisie="${icone}" title="${icone}">${svg(icone)}</button>`
    )}</div></div>
    <div><h4>Image${plusieurs ? "s (une par onglet)" : ""}</h4>
      <div class="editeurOutil" style="gap:.45rem">${outil.faces.map(
        (onglet, i) => html`<div class="editeurOutilOnglet">
        <span class="vignetteImage" style="${vig[onglet.id] ? `background-image:url('${vig[onglet.id]}')` : ""}">${vig[onglet.id] ? "" : "aucune"}</span>
        ${plusieurs ? nomEtVerrouHtml(onglet, i) : html`<span style="flex:1"></span>`}
        <button class="btn" data-img="${i}">${vig[onglet.id] ? "Changer…" : "Choisir l'image…"}</button>
        ${plusieurs ? html`<button class="btn" data-del="${i}" title="Retirer cet onglet" aria-label="Retirer cet onglet">${svg("corbeille", "iconeSvg")}</button>` : ""}</div>`
      )}</div>
      <div class="editeurOutilBoutons" style="margin-top:.45rem"><button class="btn"
        id="outilPersoAjouterFace">+ Ajouter une autre image (onglet)</button><span class="small">Plusieurs pages ou faces. Cadenas \
: onglet verrouillé.</span></div>
      <input type="file" id="editeurOutilImage" accept="image/*" class="hidden"></div>
    <div class="editeurOutilBoutons">${
      outilsPerso.nouveau ? "" : html`<button class="btn" id="editeurOutilSupprimer">Supprimer l'outil</button>`
    }<span style="flex:1"></span>
      <button class="btn" id="editeurOutilAnnuler">Annuler</button><button class="btn actionPrincipale"
        id="editeurOutilValider">${outilsPerso.nouveau ? "Créer l'outil" : "Enregistrer"}</button></div></div>`;
}

/** recopie les champs du formulaire dans le brouillon, avant tout redessin
 *  @param {HTMLElement} corps @param {OutilPersonnel} outil */
function lireFormulaire(corps, outil) {
  outil.nom = champ("#editeurOutilNom", corps).value;
  outil.desc = champ("#outilPersoDescription", corps).value.trim();
  corps.querySelectorAll("input").forEach(element => {
    const { ongletNom, ongletVerrou } = element.dataset;
    if (ongletNom !== undefined) outil.faces[+ongletNom].nom = element.value;
    if (ongletVerrou === undefined) return;
    const onglet = outil.faces[+ongletVerrou];
    if (element.checked) onglet.verrou = true;
    else delete onglet.verrou;
  });
  if (outil.faces.length && outil.faces.every(onglet => onglet.verrou)) delete outil.faces[0].verrou;
}

/** Branche le formulaire : icône, choix des images, onglets en plus ou en moins, annuler, supprimer, valider.
 *  @param {LesOutilsPerso} outilsPerso @param {HTMLElement} corps @param {OutilPersonnel} outil */
function brancherEd(outilsPerso, corps, outil) {
  // avant chaque geste, les champs saisis sont recopiés dans le brouillon : la plupart des gestes redessinent le formulaire
  const lire = () => lireFormulaire(corps, outil);
  // choix de l'icône : seul le bouton choisi reste allumé
  corps.querySelectorAll("[data-icone-choisie]").forEach(
    element =>
      (element.onclick = () => {
        lire();
        outil.icone = /** @type {string} */ (element.dataset.iconeChoisie);
        corps
          .querySelectorAll("[data-icone-choisie]")
          .forEach(voisin => voisin.classList.toggle("on", voisin === element));
      })
  );
  // un seul champ fichier caché sert à tous les onglets ; « cible » dit pour lequel on choisit
  let cible = 0;
  corps.querySelectorAll("[data-img]").forEach(
    element =>
      (element.onclick = () => {
        lire();
        cible = +(/** @type {string} */ (element.dataset.img));
        trouver("#editeurOutilImage", corps).click();
      })
  );
  // le fichier choisi attend la validation (outilsPerso.attente) ; si l'outil n'a pas encore de nom, il prend celui du fichier
  trouver("#editeurOutilImage", corps).onchange = clic => {
    const fichierChoisi = /** @type {HTMLInputElement} */ (clic.target).files?.[0];
    if (!fichierChoisi) return;
    outilsPerso.attente[outil.faces[cible].id] = fichierChoisi;
    if (!outil.nom.trim())
      outil.nom = fichierChoisi.name
        .replace(/\.[^.]+$/, "")
        .replace(/[_-]+/g, " ")
        .slice(0, 40);
    rendreEd(outilsPerso);
  };
  // retirer un onglet : son image n'est effacée qu'à la validation
  corps.querySelectorAll("[data-del]").forEach(
    element =>
      (element.onclick = () => {
        lire();
        const onglet = outil.faces.splice(+(/** @type {string} */ (element.dataset.del)), 1)[0];
        delete outilsPerso.attente[onglet.id];
        (outilsPerso.retires ||= []).push(onglet.id);
        rendreEd(outilsPerso);
      })
  );
  // ajouter un onglet « Image N » (identifiant libre « f » + numéro) ; le premier, s'il n'a pas de nom, devient « Image 1 »
  trouver("#outilPersoAjouterFace", corps).onclick = () => {
    lire();
    let n = 1;
    while (outil.faces.some(onglet => onglet.id === "f" + n)) n++;
    outil.faces.push({ id: "f" + n, nom: "" });
    if (outil.faces.length === 2 && !outil.faces[0].nom) outil.faces[0].nom = "Image 1";
    outil.faces[outil.faces.length - 1].nom = "Image " + outil.faces.length;
    rendreEd(outilsPerso);
  };
  trouver("#editeurOutilAnnuler", corps).onclick = () => Panneaux.fermer("editionOutilPerso");
  trouver("#editeurOutilSupprimer", corps)?.addEventListener("click", () => supprimer(outilsPerso, outil.id));
  trouver("#editeurOutilValider", corps).onclick = () => validerEd(outilsPerso, corps, outil);
}

/** Valide le formulaire : enregistre les images et l'outil, ferme le formulaire et ouvre l'outil.
 *  @param {LesOutilsPerso} outilsPerso @param {HTMLElement} corps @param {OutilPersonnel} outil */
async function validerEd(outilsPerso, corps, outil) {
  lireFormulaire(corps, outil);
  outil.nom = outil.nom.trim();
  if (!outil.nom) {
    toast("Donnez un nom à l'outil.", "warn");
    return champ("#editeurOutilNom", corps).focus();
  }
  if (outilsPerso.nouveau && !outilsPerso.attente[outil.faces[0].id]) {
    toast("Choisissez une image.", "warn");
    return;
  }
  if (!outil.desc) delete outil.desc;
  for (const [idOnglet, fichier] of Object.entries(outilsPerso.attente))
    await outilsPerso.ecrireImage(outil.id, idOnglet, fichier);
  for (const idOnglet of outilsPerso.retires || [])
    if (!outil.faces.some(face => face.id === idOnglet)) await outilsPerso.effacerImage(outil.id, idOnglet);
  outilsPerso.retires = [];
  outilsPerso.attente = {};
  const liste = outilsPerso.liste();
  const i = liste.findIndex(outilPerso => outilPerso.id === outil.id);
  if (i >= 0) liste[i] = outil;
  else liste.push(outil);
  outilsPerso.enregistrer(liste);
  Store.vider?.();
  Panneaux.fermer("editionOutilPerso");
  toast(outilsPerso.nouveau ? `Outil « ${esc(outil.nom)} » ajouté dans Outils.` : "Outil enregistré.");
  if (panneauOuvert("o-" + outil.id)) Panneaux.fermer("o-" + outil.id);
  outilsPerso.ouvrir(outil.id);
  if ($("#panneau-outils")) Outils.rendre?.();
}

/** Supprime un outil et ses images, après confirmation.
 *  @param {LesOutilsPerso} outilsPerso @param {string} id */
async function supprimer(outilsPerso, id) {
  const outil = outilsPerso.get(id);
  if (!outil) return;
  if (!(await Dialogue.confirmer(`Supprimer l'outil « ${esc(outil.nom)} » et ses images ?`, { ok: "Supprimer" })))
    return;
  for (const onglet of outil.faces) await outilsPerso.effacerImage(id, onglet.id);
  outilsPerso.enregistrer(outilsPerso.liste().filter(outilPerso => outilPerso.id !== id));
  delete outilsPerso.etat[id];
  Panneaux.fermer("editionOutilPerso");
  Panneaux.fermer("o-" + id);
  toast("Outil supprimé.");
  if ($("#panneau-outils")) Outils.rendre();
}

export { rendreEd };
