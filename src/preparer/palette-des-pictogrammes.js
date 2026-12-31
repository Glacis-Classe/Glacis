/* La palette des pictogrammes : changer celui d'une activité de l'emploi du temps ou de la journée préparée. « Automatique »
   d'abord (le dessin suit le titre), puis ceux de la matière, puis tous les autres.
   Couche : fonctions (preparer/). Emploie l'arbre des matières, le pictogramme d'une activité (journee/) et l'écriture
     d'un geste de la grille ; employé par les panneaux de la grille et par « Nouvelle matière ».
   Données : écrit « icone » d'une activité, par la colonne de la grille ; « Automatique » l'efface.
   Accroches : aucune.
   Pourquoi ainsi : l'enseignant n'a rien à choisir d'ordinaire. La palette s'ouvre du pictogramme lui-même, et propose de
     changer d'un coup les activités du même titre : une dictée revient plusieurs fois dans la semaine. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { ARBRE_DES_MATIERES } from "../journee/arbre-des-matieres.js";
import { couleur } from "../journee/deroule.js";
import { typeDeBase } from "../journee/edt-modele.js";
import {
  nomDuPictogramme,
  pictogrammeAutomatique,
  pictogrammeChoisi,
  pictogrammeDuCreneau,
  poserLePictogramme,
} from "../journee/pictogramme-du-creneau.js";
import { ecrireEnsemble, peutEcrire } from "./edt-grille-ecriture.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** @typedef {import("./edt-grille-panneau.js").ContextePanneau} ContextePanneau */
/** @typedef {import("../journee/pictogramme-du-creneau.js").ActiviteADessiner} ActiviteADessiner */
/** Un pictogramme de la palette, et son nom à l'écran. @typedef {{icone: string, nom: string}} PictogrammeNomme */
/** Une famille de la palette : son titre, le type qui lui donne sa couleur, ses pictogrammes.
 *  @typedef {{titre: string, type: string, pictogrammes: PictogrammeNomme[]}} FamilleDePictogrammes */
/** La réponse de la palette : l'icône ("" : automatique), et s'il faut l'appliquer aux activités du même titre.
 *  @typedef {{icone: string, partout: boolean}} ReponseDeLaPalette */

/** Les familles de la palette : les matières de l'arbre, puis ce qui n'est d'aucune. @type {FamilleDePictogrammes[]} */
const FAMILLES = [
  ...ARBRE_DES_MATIERES.map(matiere => ({
    titre: matiere.titre,
    type: matiere.type,
    pictogrammes: [matiere, ...matiere.domaines.flatMap(domaine => [domaine, ...(domaine.sousDomaines ?? [])])].flatMap(
      ({ dessin, titre }) => (dessin ? [{ icone: nomDuPictogramme(dessin), nom: titre }] : [])
    ),
  })),
  {
    titre: "Autres",
    type: "rituel",
    pictogrammes: [
      { icone: nomDuPictogramme("etoile"), nom: "Étoile" },
      { icone: "ecole", nom: "École" },
      { icone: "bus", nom: "Sortie" },
      { icone: "groupe", nom: "Groupes" },
      { icone: "horloge", nom: "Horloge" },
      { icone: "cible", nom: "Objectif" },
    ],
  },
];

/** Le nom de chaque pictogramme de la palette ; un dessin de deux matières garde le premier. @type {Map<string, string>} */
const NOMS = new Map(
  FAMILLES.flatMap(({ pictogrammes }) =>
    pictogrammes.map(({ icone, nom }) => /** @type {const} */ ([icone, nom]))
  ).reverse()
);

/** Le nom d'un pictogramme à l'écran ; "" s'il n'est pas dans la palette. @param {string} icone */
const nomALEcran = icone => NOMS.get(icone) ?? "";

/** Les familles, celles de cette matière d'abord, à sa couleur ; chaque dessin une seule fois. @param {string} matiere
 *  @returns {FamilleDePictogrammes[]} */
function famillesPour(matiere) {
  const vus = new Set(),
    estDeLaMatiere = (/** @type {FamilleDePictogrammes} */ { type }) => type === typeDeBase(matiere);
  return [
    ...FAMILLES.filter(estDeLaMatiere).map(famille => ({ ...famille, type: matiere })),
    ...FAMILLES.filter(famille => !estDeLaMatiere(famille)),
  ].map(famille => ({
    ...famille,
    pictogrammes: famille.pictogrammes.filter(({ icone }) => !vus.has(icone) && vus.add(icone)),
  }));
}

/** Une tuile de la palette. @param {string} valeur ce qu'elle choisit ("" : automatique) @param {string} icone
 *  @param {string} nom @param {boolean} choisie */
const tuileHtml = (valeur, icone, nom, choisie) =>
  html`<button class="tuileDePictogramme${choisie ? " on" : ""}" data-pictogramme-choisi="${valeur}" aria-pressed="${choisie}" \
title="${nom}"><i class="grilleIcone">${svg(icone)}</i><span>${nom}</span></button>`;

/** Le contenu de la palette. @param {ActiviteADessiner} activite @param {number} autres le nombre d'activités du même titre */
function paletteHtml(activite, autres) {
  const { titre = "", type = "" } = activite,
    choisi = pictogrammeChoisi(activite),
    accord = autres > 1 ? `aux ${autres} autres` : "à l'autre";
  const partout = html`<label class="grilleCaseADecaler"><input type="checkbox" data-pictogramme-partout> \
Appliquer aussi ${accord} « ${titre} »</label>`;
  return html`<h3>Pictogramme de « ${titre || "l'activité"} »</h3>
  ${autres ? partout : ""}
  <div class="palettePictogrammes"><section style="--c:${couleur(type)}">\
${tuileHtml("", pictogrammeAutomatique({ ...activite, icone: undefined }), "Automatique, d'après le titre", !choisi)}\
${choisi && !NOMS.has(choisi) ? tuileHtml(choisi, choisi, "Celui d'aujourd'hui", true) : ""}</section>\
${famillesPour(type)
  .filter(({ pictogrammes }) => pictogrammes.length)
  .map(
    famille => html`<section style="--c:${couleur(famille.type)}"><h4>${famille.titre}</h4>\
${famille.pictogrammes.map(({ icone, nom }) => tuileHtml(icone, icone, nom, icone === choisi))}</section>`
  )}</div>
  <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`;
}

/** Ouvre la palette ; null si on la ferme sans choisir. @param {ActiviteADessiner} activite
 *  @param {number} [autres] le nombre d'activités du même titre @returns {Promise<ReponseDeLaPalette | null>} */
const ouvrirLaPalette = (activite, autres = 0) =>
  Dialogue.ouvrir(paletteHtml(activite, autres), (dialogue, fermer) => {
    dialogue.classList.add("dialogueDesPictogrammes");
    const caseCochee = () =>
      !!(/** @type {HTMLInputElement | null} */ ($("[data-pictogramme-partout]", dialogue))?.checked);
    dialogue
      .querySelectorAll(/** @type {"button"} */ ("[data-pictogramme-choisi]"))
      .forEach(
        tuile =>
          (tuile.onclick = () =>
            fermer({ icone: /** @type {string} */ (tuile.dataset.pictogrammeChoisi), partout: caseCochee() }))
      );
    elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
    setTimeout(() => $(".tuileDePictogramme.on", dialogue)?.focus(), 30);
  });

/** Les activités de ce titre dans une liste ; celles de la semaine B si les semaines alternent. @param {Creneau[]} plan
 *  @param {string} titre @returns {ActiviteADessiner[]} */
const activitesDuTitre = (plan, titre) =>
  plan
    .flatMap(creneau => (Store.get("edt").alternance?.actif ? [creneau, creneau?.enSemaineB] : [creneau]))
    .flatMap(activite =>
      activite && texteDeRecherche(activite.titre ?? "") === texteDeRecherche(titre) ? [activite] : []
    );

/** Combien d'autres activités de l'emploi du temps ont ce titre. 0 dans « La semaine » : un pictogramme n'y change que son
 *  jour, les autres continuent de suivre l'emploi du temps. @param {GrilleEntiere} grille @param {string} titre */
const autresDuTitre = (grille, titre) =>
  titre && grille.quoi === "type"
    ? Math.max(0, grille.colonnes.flatMap(colonne => activitesDuTitre(colonne.lire(), titre)).length - 1)
    : 0;

/** Le bouton du pictogramme d'une activité, qui ouvre la palette. @param {ActiviteADessiner} activite
 *  @param {string} [semaine] B pour le contenu de cette semaine-là */
const boutonDuPictogrammeHtml = (activite, semaine = "") => {
  const nom = "Changer le pictogramme" + (semaine && ` de la semaine ${semaine}`);
  return html`<button class="grilleIcone grilleIconeAChanger" data-changer-pictogramme="${semaine}" \
style="--c:${couleur(activite.type)}" title="${nom}" aria-label="${nom}">\
${svg(pictogrammeDuCreneau(activite))}<i class="crayonDeLaTuile">${svg("crayonEdit")}</i></button>`;
};

/** Ce que dit « Annuler » d'un pictogramme changé. @param {string} titre @param {string} icone @param {string} [portee] */
const messageDuPictogramme = (titre, icone, portee = "") =>
  html`« ${titre} »${portee} : pictogramme ${icone ? html`« ${nomALEcran(icone)} »` : "automatique"}`;

/** Donne un pictogramme à toutes les activités de ce titre, dans tous les jours affichés, en un seul geste d'« Annuler ».
 *  @param {GrilleEntiere} grille @param {string} titre @param {string} icone */
async function poserPartout(grille, titre, icone) {
  if (!(await peutEcrire(grille.colonnes))) return Preparer.rendre();
  const jours = grille.colonnes.flatMap(colonne => {
    const plan = structuredClone(colonne.lire()),
      activites = activitesDuTitre(plan, titre);
    activites.forEach(activite => poserLePictogramme(activite, icone));
    return activites.length ? [{ colonne, plan }] : [];
  });
  await ecrireEnsemble(jours, messageDuPictogramme(titre, icone, ", partout"));
  if (grille.selection) grille.panneau();
}

/** Les boutons du pictogramme dans le panneau d'une activité : le sien, et celui de sa semaine B.
 *  @param {GrilleEntiere} grille @param {ContextePanneau} contexte */
function brancherLesPictogrammes(grille, { panneau, creneau, maj }) {
  panneau.querySelectorAll(/** @type {"button"} */ ("[data-changer-pictogramme]")).forEach(bouton =>
    bouton.addEventListener("click", async () => {
      const enSemaineB = bouton.dataset.changerPictogramme === "B",
        activite = (enSemaineB && creneau.enSemaineB) || creneau,
        titre = activite.titre ?? "",
        reponse = await ouvrirLaPalette(activite, autresDuTitre(grille, titre));
      if (!reponse) return;
      if (reponse.partout) return poserPartout(grille, titre, reponse.icone);
      maj(
        changee => {
          const voulue = enSemaineB ? changee.enSemaineB : changee;
          if (!voulue) return false;
          poserLePictogramme(voulue, reponse.icone);
        },
        messageDuPictogramme(titre, reponse.icone)
      );
    })
  );
}

export { nomALEcran, ouvrirLaPalette, boutonDuPictogrammeHtml, messageDuPictogramme, brancherLesPictogrammes };
