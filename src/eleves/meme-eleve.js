/* « Est-ce le même élève ? » : un prénom que Glacis connaît déjà arrive dans la classe (ajout d'un élève, liste collée). S'il
   revient, il retrouve ses données ; si c'est un autre, il commence avec un dossier vide.
   Couche : fonctions (eleves/). Emploie coeur/ (dialogues), eleves-et-appel.js et prenoms-suivis.js ; employé par
     classe-arrivees.js.
   Données : aucune ; lit les fichiers des jours pour y trouver les prénoms sans élève.
   Accroches : aucune.
   Pourquoi ainsi : dans les fichiers, un élève n'est reconnu que par son prénom. Une nouvelle Emma recevrait sans qu'on le dise
     les notes et les absences de l'ancienne. Glacis ne peut pas deviner : il demande, et ne propose aucune réponse d'avance. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { elementExige, html } from "../coeur/page.js";
import { dateTexte } from "../coeur/temps.js";
import { anciens, eleves, inscription, oublies } from "./eleves-et-appel.js";
import { memePrenom, PrenomsSuivis } from "./prenoms-suivis.js";

/** Un prénom qui arrive et que Glacis connaît : tel qu'il est écrit dans les données, ce qu'on en sait, et le nom que l'autre élève
 *  prendra si ce n'est pas le même. @typedef {{prenom: string, connu: string, precision: string, distinct: string}} PrenomConnu */

/** Une date AAAA-MM-JJ écrite JJ/MM/AAAA. @param {string} date */
const dateEnChiffres = date => date.split("-").reverse().join("/");
/** Un nom que personne ne porte encore. @param {string} nom @param {Set<string>} pris */
function nomLibre(nom, pris) {
  let libre = nom;
  for (let rang = 2; pris.has(libre); rang++) libre = `${nom} ${rang}`;
  pris.add(libre);
  return libre;
}

/** Parmi des prénoms qui arrivent, ceux que Glacis connaît déjà (accents et majuscules ne comptent pas) : élèves de la classe qu'on
 *  remplace, anciens élèves, prénoms encore écrits dans des données. @param {string[]} prenoms @param {string} entree leur date
 *  d'entrée, AAAA-MM-JJ @returns {Promise<PrenomConnu[]>} */
async function prenomsDejaConnus(prenoms, entree) {
  const sansEleve = await PrenomsSuivis.sansEleve(""),
    pris = new Set([...eleves(), ...anciens(), ...sansEleve.keys(), ...oublies()]);
  const enDonnees = [...sansEleve].map(([connu, lieux]) => ({
    connu,
    precision: `des données sont encore à ce prénom (${[...lieux].join(", ")})`,
    nom: `${connu} (avant le ${dateEnChiffres(entree)})`,
  }));
  const partis = anciens().map(connu => {
    const { sortie } = inscription(connu);
    return {
      connu,
      precision: "ancien élève" + (sortie ? `, sorti·e le ${dateTexte(dateDuTexte(sortie))}` : ""),
      nom: sortie ? `${connu} (jusqu'au ${dateEnChiffres(sortie)})` : `${connu} (ancien élève)`,
    };
  });
  const deLaClasse = eleves().map(connu => ({
    connu,
    precision: "élève de la classe jusqu'à aujourd'hui",
    nom: `${connu} (jusqu'au ${dateEnChiffres(entree)})`,
  }));
  const tousLesConnus = [...deLaClasse, ...partis, ...enDonnees];
  return prenoms.flatMap(prenom =>
    tousLesConnus
      .filter(({ connu }) => memePrenom(connu, prenom))
      .map(({ connu, precision, nom }) => ({ prenom, connu, precision, distinct: nomLibre(nom, pris) }))
  );
}

/** Une ligne de la question. @param {PrenomConnu} connu @param {number} rang */
const ligneHtml = ({ connu, precision, distinct }, rang) =>
  html`<fieldset class="memeEleveLigne"><legend><b>${connu}</b> : ${precision}</legend>
    <label><input type="radio" name="memeEleve${rang}" value="oui"> Oui, le même élève : il ou elle retrouve ses données</label>
    <label><input type="radio" name="memeEleve${rang}" value="non"> Non, un nouvel élève : son dossier commence vide
      <span class="small">(l'autre garde ses données, sous le nom « ${distinct} »)</span></label></fieldset>`;
/** Demande, pour chaque prénom connu, si c'est le même élève. @param {PrenomConnu[]} connus
 *  @returns {Promise<Set<string>|null>} ceux dont c'est le retour (« connu ») ; null si l'on renonce */
async function demanderSiMemeEleve(connus) {
  if (!connus.length) return new Set();
  const raccourcis = html`<p class="memeEleveRaccourcis">
    <button class="btn mini" data-tous="oui">Tous les mêmes élèves</button>
    <button class="btn mini" data-tous="non">Tous de nouveaux élèves</button></p>`;
  return DialogueProtege.ouvrir(
    html`<h3>Est-ce le même élève ?</h3>
      <p>Glacis connaît déjà ${connus.length > 1 ? "ces prénoms" : "ce prénom"}.</p>
      ${connus.length > 1 ? raccourcis : ""}
      <div class="memeEleveLignes">${connus.map(ligneHtml)}</div>
      <div class="boutonsDialogue memeEleveBoutons"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok disabled>Continuer</button></div>`,
    (fenetre, fermer) => {
      const continuer = /** @type {HTMLButtonElement} */ (elementExige("[data-ok]", fenetre)),
        /** Les réponses, dans l'ordre des lignes. @returns {(string|undefined)[]} */
        reponses = () =>
          connus.map(
            (_, rang) =>
              /** @type {HTMLInputElement|null} */ (fenetre.querySelector(`[name="memeEleve${rang}"]:checked`))?.value
          );
      const suivre = () => (continuer.disabled = reponses().includes(undefined));
      fenetre.addEventListener("change", suivre);
      fenetre.querySelectorAll("[data-tous]").forEach(
        (/** @type {ElementDePage} */ bouton) =>
          (bouton.onclick = () => {
            fenetre
              .querySelectorAll(`[type="radio"][value="${bouton.dataset.tous}"]`)
              .forEach((/** @type {ElementDePage} */ choix) => (choix.checked = true));
            suivre();
          })
      );
      elementExige("[data-annuler]", fenetre).onclick = () => fermer(null);
      continuer.onclick = () => {
        const donnees = reponses();
        fermer(new Set(connus.filter((_, rang) => donnees[rang] === "oui").map(({ connu }) => connu)));
      };
    }
  );
}

export { prenomsDejaConnus, demanderSiMemeEleve };
