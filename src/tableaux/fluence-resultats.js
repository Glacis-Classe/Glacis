/* Fluence (Tableau › Lecture), les résultats : la fenêtre « Résultats de la classe », élève par élève (mesures sur des
   textes, puis sur des syllabes), leur courbe, la suppression d'une mesure et l'export en tableur (CSV).
   Fichier : suivi/fluence.json (propriétaire : tableaux/fluence.js, qui range les mesures).
   Couche : fonctions (tableaux/) ; lit les prénoms et les niveaux (eleves/) et le calendrier (calendrier/).
   Données : lit suivi/fluence.json et le réécrit seulement pour retirer une mesure que l'enseignant supprime (donnée « fluence »,
     déclarée dans tableaux/fluence.js).
   Accroches : aucune ; ouverte par la fluence (bouton « Résultats de la classe ») et par le comptage en une minute.
   Pourquoi ainsi : ces fonctions sont sorties de fluence.js pour que chaque fichier reste sous 400 lignes ; elles ne
     dépendent pas de l'état du chronomètre, seulement des mesures rangées. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { elementExige, esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { badgeDuNiveau, coursDouble, eleves } from "../eleves/eleves-et-appel.js";

/** @typedef {import("./fluence.js").MesureDeFluence} MesureDeFluence */

/* l'écart entre la première et la dernière mesure, en vert s'il monte (« +12 »), en rouge s'il descend */
/** Le texte de l'écart (« +12 » en vert, « -3 » en rouge). @param {number} ecart @returns {string} */
const ecartHtml = ecart =>
  `<span class="${ecart >= 0 ? "fluenceEcartPositif" : "fluenceEcartNegatif"}">${ecart >= 0 ? "+" : ""}${ecart}</span>`;

/** Les mesures d'un élève, une pastille chacune (date et score ; clic pour la supprimer).
 *  @param {import("./fluence.js").MesureDeFluence[]} liste @returns {string} */
function boutonsDeMesures(liste) {
  return liste
    .map(
      mesure =>
        `<button class="fluenceSupprimerMesure" data-del="${mesure.id}" title="${esc(mesure.texte)} ` +
        `· ${mesure.mots} ${mesure.unite === "syllabes" ? "syllabes" : "mots"}, ${mesure.erreurs} ` +
        `erreur${mesure.erreurs > 1 ? "s" : ""}, ${mesure.secondes} s${mesure.prepare ? " · texte préparé" : ""} — ` +
        `clic pour supprimer">${dateDuTexte(mesure.date).getDate()}/${dateDuTexte(mesure.date).getMonth() + 1} · ` +
        `<b>${mesure.mclm}</b>${mesure.prepare ? svg("etoile", "iconeSvg iconeDansTexte") : ""}</button>`
    )
    .join("");
}
/** La petite courbe et l'écart entre la première et la dernière mesure.
 *  @param {import("./fluence.js").MesureDeFluence[]} liste
 *  @param {(liste: import("./fluence.js").MesureDeFluence[]) => string} courbe dessine la courbe @returns {string} */
function evolutionHtml(liste, courbe) {
  const ecart = liste.length > 1 ? /** @type {MesureDeFluence} */ (liste.at(-1)).mclm - liste[0].mclm : null;
  return `${courbe(liste)}${ecart != null ? ecartHtml(ecart) : ""}`;
}
/** Le tableau des résultats : une ligne par élève, ses mesures (textes, puis syllabes) et leur évolution. @returns {string} */
function htmlDesResultats() {
  const mesures = /** @type {MesureDeFluence[]} */ (Store.get("fluence").mesures || [])
    .slice()
    .sort((premier, second) => premier.date.localeCompare(second.date) || premier.id.localeCompare(second.id));
  const elevesMesures = new Set(mesures.map(({ eleve }) => eleve));
  const noms = [...eleves(), ...[...elevesMesures].filter(nom => !eleves().includes(nom))];
  /** Dessine la petite courbe des mesures d'un élève. @param {MesureDeFluence[]} liste */
  const spark = liste => {
    if (liste.length < 2) return "";
    const maximum = Math.max(...liste.map(mesure => mesure.mclm), 10),
      largeur = 90,
      hauteur = 26;
    const pts = liste
      .map(
        (mesure, rang) =>
          `${((rang / (liste.length - 1)) * largeur).toFixed(1)},${(hauteur - (mesure.mclm / maximum) * hauteur).toFixed(1)}`
      )
      .join(" ");
    return `<svg class="fluenceMiniCourbe" viewBox="-2 -2 ${largeur + 4} ${hauteur + 4}"><polyline points="${pts}"/></svg>`;
  };
  const sans = noms.filter(eleve => !mesures.some(mesure => mesure.eleve === eleve)),
    avec = noms.filter(eleve => mesures.some(mesure => mesure.eleve === eleve));
  if (!avec.length) return `<p>Aucune mesure enregistrée pour l'instant.</p>`;
  return `<table class="fluenceTableau"><thead><tr><th>Élève</th><th>Mesures (date · MCLM, puis syllabes · SCLM)</th><th>Évolution</th></tr></thead><tbody>${avec
    .map(eleve => {
      const mesuresEleve = mesures.filter(mesure => mesure.eleve === eleve);
      const textes = mesuresEleve.filter(mesure => mesure.unite !== "syllabes"),
        syllabes = mesuresEleve.filter(mesure => mesure.unite === "syllabes");
      const enSyllabes = syllabes.length
        ? `<div class="fluenceSyllabes"><span class="small">syllabes</span>${boutonsDeMesures(syllabes)}</div>`
        : "";
      return (
        `<tr><td><b>${esc(eleve)}</b> ${coursDouble() ? badgeDuNiveau(eleve) : ""}</td>` +
        `<td class="fluenceCelluleMesures">${textes.length ? boutonsDeMesures(textes) : '<span class="small">—</span>'}${enSyllabes}</td>
        <td>${evolutionHtml(textes, spark)}${syllabes.length > 1 ? `<div>${evolutionHtml(syllabes, spark)}</div>` : ""}</td></tr>`
      );
    })
    .join("")}</tbody></table>
      ${sans.length ? `<p class="small">Pas encore de mesure : ${sans.map(esc).join(", ")}.</p>` : ""}`;
}
/** Ouvre la fenêtre des résultats de fluence, élève par élève. @param {import("./fluence.js").MembresDeFluence} fluence la
 *  fluence, propriétaire des mesures (on lui demande d'en supprimer une) */
async function ouvrirLesResultats(fluence) {
  const rendre = () => htmlDesResultats();
  await Dialogue.ouvrir(
    `<h3>Fluence : résultats de la classe</h3>
      <p class="small">MCLM : mots correctement lus par minute ; SCLM : syllabes correctement lues par minute ` +
      `(syllabaire, « Une minute »). ★ : texte préparé. Clic sur une mesure pour la supprimer (erreur de saisie).</p>
      <div class="fluenceTableauDesMesures" id="fluenceTableauMesures">${rendre()}</div>
      <div class="boutonsDialogue"><button class="btn" id="fluenceExportTableur">Exporter (tableur CSV)</button><span style="flex:1"></span><button class="btn actionPrincipale"
        data-annuler>Fermer</button></div>`,
    (
      /** @type {HTMLElement} */ dialogue,
      /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<null>} */ fermer
    ) => {
      dialogue.classList.add("dialogueLarge");
      elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
      /** Branche les boutons de la fenêtre des résultats. */
      const brancher = () =>
        /** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll("[data-del]")).forEach(
          bouton =>
            (bouton.onclick = async () => {
              if (!(await Dialogue.confirmer("Supprimer cette mesure de fluence ?", { ok: "Supprimer", danger: true })))
                return ouvrirLesResultats(fluence);
              fluence.supprimerMesure(/** @type {string} */ (bouton.dataset.del));
              ouvrirLesResultats(fluence);
            })
        );
      brancher();
      elementExige("#fluenceExportTableur", dialogue).onclick = () => {
        const mesures = /** @type {MesureDeFluence[]} */ (Store.get("fluence").mesures || []);
        const csv =
          "﻿Date;Élève;Niveau;Texte;Lus;Unité;Erreurs;Secondes;Par minute;Préparé\n" +
          mesures
            .map(({ date, eleve, niveau, texte, mots, unite, erreurs, secondes, mclm, prepare }) =>
              [date, eleve, niveau, texte, mots, unite || "mots", erreurs, secondes, mclm, prepare ? "oui" : "non"]
                .map(valeur => `"${String(valeur).replace(/"/g, '""')}"`)
                .join(";")
            )
            .join("\n");
        telechargerFichier(new Blob([csv], { type: "text/csv" }), "fluence.csv");
      };
    }
  );
}

export { ouvrirLesResultats };
