/* Grille horaire de Préparer, la création d'une matière : une boîte de dialogue (nom, couleur, icône) puis l'écriture du
   nouveau type d'activité dans l'emploi du temps.
   Couche : fonctions (preparer/).
   Données : Store « edt », champ « types » (EdtDonnees.ecrireEdt) ; rend le code de la matière créée.
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille-panneau.js pour tenir le plafond de taille de ce fichier. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { EDT_COULEURS } from "../journee/edt-excel.js";
import { EdtDonnees, typesActivites } from "../journee/edt-modele.js";
import { nomALEcran } from "./palette-des-pictogrammes.js";

/** Une matière que l'enseignant crée : son nom, sa couleur et son icône.
 *  @typedef {{nom: string, couleur: string, icone: string}} NouvelleMatiere */

/** Les icônes proposées pour une nouvelle matière. */
const ICONES_DE_MATIERE = [
  "matiere-livre",
  "matiere-crayon",
  "matiere-oral",
  "matiere-vocabulaire",
  "matiere-bibliotheque",
  "matiere-calcul",
  "matiere-compas",
  "matiere-programmation",
  "matiere-temps",
  "matiere-espace",
  "matiere-sciences",
  "matiere-vivant",
  "matiere-ordinateur",
  "matiere-monde",
  "matiere-ensemble",
  "matiere-debat",
  "matiere-langues",
  "matiere-ballon",
  "matiere-natation",
  "matiere-danse",
  "matiere-velo",
  "matiere-palette",
  "matiere-theatre",
  "matiere-note",
  "matiere-chant",
  "matiere-date",
  "matiere-etoile",
  "ecole",
  "groupe",
  "bus",
];

/** Propose de créer une nouvelle matière (nom, couleur, icône) ; rend son code, ou null si on annule.
 *  @returns {Promise<string | null>} */
async function nouvelleMatiere() {
  const couleurs = Object.entries(EDT_COULEURS);
  const ressource = /** @type {NouvelleMatiere | null} */ (
    await Dialogue.ouvrir(
      html`<h3>Nouvelle matière</h3><label class="grilleChamp">Nom<input id="grilleMatiereNom" placeholder="Ex. : Piscine, Chorale, Informatique" maxlength="40"></label>
  <div class="grilleChamp">Couleur<div class="grilleNouvelleMatiereCouleurs">\
${couleurs.map(
  ([nom, teinte], indice) =>
    html`<button class="grilleNouvelleMatiereCouleur${indice === 6 ? " on" : ""}" data-teinte-matiere="${teinte}" title="${nom}"\
 aria-label="${nom}" style="--c:${teinte}"></button>`
)}</div></div>
  <div class="grilleChamp">Icône<div class="grilleNouvelleMatiereIcones">\
${ICONES_DE_MATIERE.map(
  (icone, indice) => html`<button class="grilleNouvelleMatiereIcone${indice === 0 ? " on" : ""}" \
data-icone-matiere="${icone}" title="${nomALEcran(icone)}" aria-label="${nomALEcran(icone)}">${svg(icone)}</button>`
)}</div></div>
  <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><span style="flex:1"></span><button class="btn actionPrincipale" data-ok>Créer</button></div>`,
      (/** @type {HTMLElement} */ dialogue, /** @type {(matiere: NouvelleMatiere | null) => void} */ fermer) => {
        dialogue.classList.add("grilleNouvelleMatiereDialogue");
        let teinte = couleurs[6][1],
          icone = ICONES_DE_MATIERE[0];
        dialogue.querySelectorAll("[data-teinte-matiere]").forEach(
          bouton =>
            (bouton.onclick = () => {
              teinte = /** @type {string} */ (bouton.dataset.teinteMatiere);
              dialogue
                .querySelectorAll("[data-teinte-matiere]")
                .forEach(element => element.classList.toggle("on", element === bouton));
              dialogue.style.setProperty("--egnm", teinte);
            })
        );
        dialogue.querySelectorAll("[data-icone-matiere]").forEach(
          bouton =>
            (bouton.onclick = () => {
              icone = /** @type {string} */ (bouton.dataset.iconeMatiere);
              dialogue
                .querySelectorAll("[data-icone-matiere]")
                .forEach(element => element.classList.toggle("on", element === bouton));
            })
        );
        dialogue.style.setProperty("--egnm", teinte);
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        /** Valide la nouvelle matière. */
        const valider = () => {
          const nom = /** @type {HTMLInputElement} */ ($("#grilleMatiereNom", dialogue)).value.trim();
          if (!nom) return toast("Écrivez le nom de la matière.", "warn");
          fermer({ nom, couleur: teinte, icone: icone });
        };
        elementExige("[data-ok]", dialogue).onclick = valider;
        elementExige("#grilleMatiereNom", dialogue).addEventListener("keydown", evenement => {
          if (evenement.key === "Enter") valider();
        });
        setTimeout(() => elementExige("#grilleMatiereNom", dialogue).focus(), 30);
      }
    )
  );
  if (!ressource) return null;
  const types = typesActivites(),
    deja = Object.entries(types).find(([, type]) => texteDeRecherche(type.nom) === texteDeRecherche(ressource.nom));
  if (deja) return deja[0];
  let code = "x-" + (texteDeRecherche(ressource.nom).replace(/ /g, "-") || "matiere");
  while (types[code]) code += "-2";
  const e = structuredClone(Store.get("edt"));
  e.types = {
    ...(e.types || {}),
    [code]: { nom: ressource.nom, icone: ressource.icone, couleur: ressource.couleur },
  };
  EdtDonnees.ecrireEdt(e);
  return code;
}

export { nouvelleMatiere };
