/* FICHES DE PRÉPARATION : LA LISTE (cartes, recherche, filtre par matière)
   La liste des fiches de Préparer : une carte par fiche (matière, titre, phases, durée, activités liées, Dupliquer,
   Supprimer), la recherche et le filtre par matière.
   Couche : fonctions (preparer/) ; emploie le socle et Préparer (redessiner) ; reçoit les fiches de préparation
     (FichesPrep) en premier argument : il n'importe pas fiches-preparation.js (qui l'emploie).
   Données : aucune en propre ; lit les fiches par FichesPrep ; garde le filtre dans FichesPrep (filtre, filtreMat).
   Accroches : aucune.
   Pourquoi ainsi : sorti de fiches-preparation.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; les fonctions reçoivent FichesPrep au lieu de « this » pour rester des fonctions libres, typées sans objet-partie. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { couleur } from "../journee/deroule.js";
import { typesActivites } from "../journee/edt-modele.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./fiches-preparation.js").Fiche} Fiche */
/** @typedef {import("./fiches-preparation.js").UsageDeFiche} UsageDeFiche */
/** @typedef {import("./fiches-preparation.js").MembresDeFichesPrep} MembresDeFichesPrep */

/** « · 3 phases » sur la carte d'une fiche (rien sans phase). @param {number} n @returns {string} */
function nombreDePhasesTexte(n) {
  if (!n) return "";
  return ` · ${n} phase${n > 1 ? "s" : ""}`;
}

/** Vrai si la fiche est de la matière choisie (s'il y en a une) et contient le texte cherché (titre, objectif,
 *  séance, matériel). @param {MembresDeFichesPrep} fiches les fiches de préparation @param {Fiche} fiche
 *  @param {string} requete @returns {boolean} */
function passeLeFiltre(fiches, fiche, requete) {
  const texte = texteDeRecherche([fiche.titre, fiche.objectif, fiche.seance, fiche.materiel].join(" "));
  return (!fiches.filtreMat || fiche.type === fiches.filtreMat) && (!requete || texte.includes(requete));
}

/** La carte d'une fiche dans la liste : matière, titre, séance, phases, durée, activités liées, Dupliquer et Supprimer.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {Fiche} fiche @returns {string} */
function carteDeFicheHtml(fiches, fiche) {
  const usages = fiches.usages(fiche.id),
    total = fiches.total(fiche),
    n = (fiche.phases || []).length;
  return html`<div class="ficheCartePreparation" data-identifiant-fiche="${fiche.id}" style="--c:${couleur(fiche.type)}" tabindex="0" role="button" aria-label="Ouvrir \
la fiche ${fiche.titre || "sans titre"}">
        <span class="ficheCarteIcone">${svg(fiches.matiere(fiche).icone)}</span>
        <div class="ficheCarteTitre"><b>${fiche.titre || "Sans titre"}</b>\
<span>${fiches.matiere(fiche).nom}${fiche.seance ? html` · ${fiche.seance}` : ""}${nombreDePhasesTexte(n)}${total ? ` · ${fiches.dureeTexte(total)}` : ""}</span>
          <small class="${usages.length ? "lie" : ""}">${liensDeLaFicheHtml(fiches, usages)}</small></div>
        <span class="ficheCarteActions">\
<button type="button" class="btn mini" data-dup title="Dupliquer cette fiche" aria-label="Dupliquer">${svg("dupliquer")}</button>\
<button type="button" class="btn mini" data-sup title="Supprimer cette fiche" aria-label="Supprimer">${svg("corbeille")}</button></span></div>`;
}

/** Les activités où la fiche est liée (la première, puis combien d'autres).
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {UsageDeFiche[]} usages @returns {string} */
function liensDeLaFicheHtml(fiches, usages) {
  if (!usages.length) return "Pas encore liée à une activité";
  const autres = usages.length > 1 ? ` (+ ${usages.length - 1})` : "";
  return html`${svg("lien")} ${fiches.usageTexte(usages[0])}${autres}`;
}

/** Dessine la liste des fiches. @param {MembresDeFichesPrep} fiches les fiches de préparation
 *  @param {ElementDePage} zone @param {ElementDePage} barre */
function rendreListe(fiches, zone, barre) {
  const tous = fiches.liste(),
    types = typesActivites();
  barre.innerHTML = html`<button class="btn actionPrincipale" id="nouvelleFichePreparation">${svg("ajouter", "iconeSvg iconeDansTexte")}Nouvelle fiche</button>`;
  elementExige("#nouvelleFichePreparation", barre).onclick = () => fiches.creer();
  if (!tous.length) {
    zone.innerHTML = html`<div class="card ficheListeVide"><span class="ficheListeVideIcone">${svg("fichePrep")}</span><h2>Pas encore de fiche de préparation</h2>
      <p>Une fiche décrit une séance : son objectif, le matériel, les phases avec leur durée et la consigne des élèves, la différenciation et le bilan.</p>
      <p class="small">Liée à une activité, elle s'affiche dans « En ce moment » sur l'Accueil, phase par phase, et le bouton « Consignes » montre en grand la consigne de la phase en cours. \
Elle s'imprime ou s'enregistre en PDF.</p>
      <button class="btn actionPrincipale" id="ficheEcrireLaPremiere">${svg("ajouter", "iconeSvg iconeDansTexte")}Écrire ma première fiche</button></div>`;
    elementExige("#ficheEcrireLaPremiere", zone).onclick = () => fiches.creer();
    return;
  }
  const presents = [...new Set(tous.map(fiche => fiche.type))].filter(type => types[type]);
  if (fiches.filtreMat && !presents.includes(fiches.filtreMat)) fiches.filtreMat = "";
  const matieres = presents.map(
    type => html`<option value="${type}"${fiches.filtreMat === type ? html` selected` : ""}>${types[type].nom}</option>`
  );
  zone.innerHTML = html`<div class="ficheListeEntete"><h2>Fiches de préparation <small>${tous.length}</small></h2><span style="flex:1"></span>
      <input type="search" id="ficheRecherche" placeholder="Chercher une fiche" aria-label="Chercher une fiche" value="${fiches.filtre}">
      <select id="ficheFiltreMatiere" aria-label="Matière"><option value="">Toutes les matières</option>${matieres}</select></div>
    <div class="ficheGrillePreparation" id="ficheGrilleZone"></div>`;
  /** Dessine les cartes des fiches selon le filtre. */
  const dessiner = () => {
    const requete = texteDeRecherche(fiches.filtre), // filtrer par matière et par texte, puis les dernières modifiées d'abord
      liste = tous
        .filter(fiche => passeLeFiltre(fiches, fiche, requete))
        .sort((premiere, seconde) => (seconde.modifie || 0) - (premiere.modifie || 0));
    const cartes = /** @type {ElementDePage} */ ($("#ficheGrilleZone", zone));
    cartes.innerHTML = liste.length
      ? html`${liste.map(fiche => carteDeFicheHtml(fiches, fiche))}`
      : html`<p class="small ficheAucuneTrouvee">Aucune fiche ne correspond.</p>`;
    cartes.querySelectorAll(".ficheCartePreparation").forEach(carte => {
      const id = /** @type {string} */ (carte.dataset.identifiantFiche),
        ouvrir = () => {
          fiches.courante = id;
          Preparer.rendre();
        };
      carte.onclick = evenement => {
        if (!(/** @type {HTMLElement} */ (evenement.target).closest("button"))) ouvrir();
      };
      carte.onkeydown = evenement => {
        if ((evenement.key === "Enter" || evenement.key === " ") && evenement.target === carte) {
          evenement.preventDefault();
          ouvrir();
        }
      };
      elementExige("[data-dup]", carte).onclick = () => {
        fiches.dupliquer(id);
        Preparer.rendre();
      };
      elementExige("[data-sup]", carte).onclick = async () => {
        if (await fiches.supprimer(id)) Preparer.rendre();
      };
    });
  };
  dessiner();
  const champ = /** @type {HTMLInputElement} */ ($("#ficheRecherche", zone));
  champ.oninput = () => {
    fiches.filtre = champ.value;
    dessiner();
  };
  champ.onkeydown = evenement => evenement.stopPropagation();
  elementExige("#ficheFiltreMatiere", zone).onchange = evenement => {
    fiches.filtreMat = /** @type {HTMLSelectElement} */ (evenement.target).value;
    dessiner();
  };
}

export { rendreListe };
