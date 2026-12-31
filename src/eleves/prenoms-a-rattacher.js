/* Prénoms à rattacher : la partie du panneau « Élèves de la classe » qui montre les prénoms encore écrits dans des données
   (résultats, appel, plan de classe…) alors qu'aucun élève ne les porte, et qui propose de les rendre à leur élève, de les
   effacer ou de les laisser de côté.
   Couche : fonctions (eleves/). Emploie coeur/ (page, dialogues) et prenoms-suivis.js ; employé par classe.js, qui lui passe
     ce qu'il faut faire pour chaque bouton.
   Données : aucune ; garde en mémoire les prénoms trouvés à la dernière recherche.
   Accroches : aucune.
   Pourquoi ainsi : jusqu'à la version 6.1, un prénom modifié ne l'était pas dans toutes les données ; celles qui restent à
     l'ancien prénom ne sont pas perdues, mais seul l'enseignant sait à quel élève les rendre. Et « Effacer » ne retirait que le
     nom de la liste : les données de ces élèves sont encore là, « laissées de côté », et s'effacent d'ici. */
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { elementExige, esc, html } from "../coeur/page.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { oublies } from "./eleves-et-appel.js";
import { PrenomsSuivis } from "./prenoms-suivis.js";

/** Ce que font les boutons d'une ligne : réunir ces données à celles d'un élève, les effacer, ou ne plus proposer ce prénom.
 *  @typedef {{rattacher: (prenom: string, eleve: string) => unknown, effacer: (prenom: string) => unknown,
 *    laisserDeCote: (prenom: string) => unknown}} GestesDeRattachement */

/** Le nombre de lettres à changer, ajouter ou retirer pour passer d'un texte à l'autre (« lea » → « leo » : 1).
 *  @param {string} premier @param {string} second */
function lettresDEcart(premier, second) {
  let ligne = Array.from({ length: second.length + 1 }, (_, rang) => rang);
  for (let i = 1; i <= premier.length; i++) {
    const suite = [i];
    for (let j = 1; j <= second.length; j++)
      suite[j] = Math.min(ligne[j] + 1, suite[j - 1] + 1, ligne[j - 1] + (premier[i - 1] === second[j - 1] ? 0 : 1));
    ligne = suite;
  }
  return ligne[second.length];
}
/** L'élève dont le prénom ressemble assez pour être proposé d'avance (une ou deux lettres d'écart, ou un prénom complété :
 *  « Alice » et « Alice B. ») ; rien si aucun ne ressemble, ou si deux élèves conviennent aussi bien.
 *  @param {string} prenom @param {string[]} noms les élèves de la classe @returns {string|undefined} */
function eleveRessemblant(prenom, noms) {
  const cherche = texteDeRecherche(prenom);
  const ecart = (/** @type {string} */ eleve) => {
    const nom = texteDeRecherche(eleve);
    return nom.startsWith(cherche + " ") || cherche.startsWith(nom + " ") ? 1 : lettresDEcart(cherche, nom);
  };
  const proches = noms
    .map(eleve => ({ eleve, ecart: ecart(eleve) }))
    .sort((premier, second) => premier.ecart - second.ecart);
  const [meilleur, suivant] = proches;
  if (!meilleur || meilleur.ecart > 2 || meilleur.ecart >= cherche.length / 2) return undefined;
  return suivant?.ecart === meilleur.ecart ? undefined : meilleur.eleve;
}

/** Les prénoms sans élève : `chercher` les trouve, `html` et `brancher` les montrent dans le panneau de la classe. */
const PrenomsARattacher = {
  /** Les prénoms trouvés et les endroits où ils sont écrits. @type {Map<string, Set<string>>} */
  trouves: new Map(),
  /** Relit les données ; vrai si la réponse a changé depuis la dernière fois. */
  async chercher() {
    const avant = [...this.trouves.keys()].join("|");
    this.trouves = await PrenomsSuivis.sansEleve();
    return [...this.trouves.keys()].join("|") !== avant;
  },
  /** L'encadré des prénoms sans élève, puis ceux que l'enseignant a laissés de côté, repliés (vide s'il n'y en a pas).
   *  @param {string[]} noms les élèves de la classe */
  html(noms) {
    if (!noms.length) return "";
    const deCote = oublies(),
      aRattacher = [...this.trouves]
        .filter(([prenom]) => !deCote.includes(prenom))
        .map(([prenom, lieux]) => this.ligneHtml(prenom, lieux, noms));
    // tous, même sans donnée depuis la rentrée : leur prénom est encore écrit ici, et ne s'efface que d'ici
    const laissesDeCote = deCote.map(prenom =>
      this.ligneHtml(prenom, this.trouves.get(prenom) ?? new Set(["rien depuis la rentrée"]), noms)
    );
    const encadre = html`<div class="reglagesAlerte" id="prenomsARattacher"><b>Des données sont encore à un prénom qui n'est plus dans la liste.</b>
      <p>Si un prénom a été modifié, rendez ses données à l'élève : elles sont réunies à celles qu'il a déjà. Si l'élève est parti, vous pouvez les effacer.</p>
      <table class="classeTableau"><tbody>${aRattacher}</tbody></table></div>`;
    const replies = html`<details id="prenomsLaissesDeCote"><summary>Prénoms laissés de côté (${laissesDeCote.length}) : encore écrits dans le dossier</summary>
      <table class="classeTableau"><tbody>${laissesDeCote}</tbody></table></details>`;
    return html`${aRattacher.length ? encadre : ""}${laissesDeCote.length ? replies : ""}`;
  },
  /** Une ligne : le prénom trouvé, où il est écrit, l'élève à choisir et les boutons.
   *  @param {string} prenom @param {Set<string>} lieux @param {string[]} noms */
  ligneHtml(prenom, lieux, noms) {
    const propose = eleveRessemblant(prenom, noms);
    const option = (/** @type {string} */ eleve) =>
      html`<option${eleve === propose ? html` selected` : ""}>${eleve}</option>`;
    const laisser = html`<button class="btn mini" data-laisser-de-cote title="Ne plus proposer ce prénom">Laisser de côté</button>`;
    return html`<tr data-prenom-sans-eleve="${prenom}"><td><b>${prenom}</b><br><span class="small">${[...lieux].join(", ")}</span></td>
      <td><label>C'est maintenant <select><option value="">choisir…</option>${noms.map(option)}</select></label></td>
      <td class="classeActionsLigne"><button class="btn mini" data-rattacher${propose ? "" : html` disabled`}>Rattacher</button>${oublies().includes(prenom) ? "" : laisser}<button
        class="btn mini" data-effacer-les-donnees>Effacer…</button></td></tr>`;
  },
  /** Branche les boutons de l'encadré. @param {HTMLElement} conteneur le panneau @param {GestesDeRattachement} gestes */
  brancher(conteneur, gestes) {
    conteneur.querySelectorAll("[data-prenom-sans-eleve]").forEach((/** @type {ElementDePage} */ ligne) => {
      const prenom = /** @type {string} */ (ligne.dataset.prenomSansEleve),
        choix = /** @type {HTMLSelectElement} */ (elementExige("select", ligne)),
        rattacher = /** @type {HTMLButtonElement} */ (elementExige("[data-rattacher]", ligne));
      choix.onchange = () => (rattacher.disabled = !choix.value);
      rattacher.onclick = async () => {
        const eleve = choix.value,
          question = `Réunir les données de « ${esc(prenom)} » à celles de « ${esc(eleve)} » ? Vérifiez qu'il s'agit bien du même élève : on ne pourra plus les séparer.`;
        if (await DialogueProtege.confirmer(question, { ok: "Rattacher" })) gestes.rattacher(prenom, eleve);
      };
      elementExige("[data-effacer-les-donnees]", ligne).onclick = () => gestes.effacer(prenom);
      const laisser = /** @type {HTMLElement|null} */ (ligne.querySelector("[data-laisser-de-cote]"));
      if (!laisser) return;
      laisser.onclick = async () => {
        const question = `Ne plus proposer « ${esc(prenom)} » ? Ses données restent dans le dossier de la classe.`;
        if (await DialogueProtege.confirmer(question, { ok: "Laisser de côté" })) gestes.laisserDeCote(prenom);
      };
    });
  },
  /** Avant de donner à un élève un prénom déjà écrit dans des données : est-ce bien lui ? Vrai s'il n'y a rien à demander.
   *  @param {string} ancien @param {string} nouveau */
  async memeEleve(ancien, nouveau) {
    const lieux = this.trouves.get(nouveau);
    if (!lieux) return true;
    return DialogueProtege.confirmer(
      `Des données sont déjà au prénom « ${esc(nouveau)} » (${esc([...lieux].join(", "))}). Est-ce le même élève que « ${esc(ancien)} » ? Elles seront réunies.`,
      { ok: "Oui, le même élève" }
    );
  },
};

export { eleveRessemblant, PrenomsARattacher };
