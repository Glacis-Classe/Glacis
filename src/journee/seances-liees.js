/* SÉANCES LIÉES ET PIÈCES JOINTES
   · Une séance enregistrée d'un tableau (Documents › tableaux, PagesTab) ou des rituels (Documents › rituels, RitSeances)
     se joint à une activité comme un document : « Joindre › Séance » dans Préparer (le jour, l'emploi du temps).
     Elle est rangée dans la liste des pièces jointes de l'activité (s.ress) : {type:"seance", outil:"tableau"|"rituels",
     id, fichier, nom, couleur}. Un clic l'ouvre là où elle a été préparée (le tableau ou les rituels, tels qu'enregistrés).
   · « En ce moment » montre déjà les pièces jointes de l'activité en cours (journee/visualisation.js) : les séances liées
     y apparaissent avec elles.
   · Widget « Journée » : un bouton au bout de chaque activité qui a des pièces jointes ouvre, au-dessus ou au-dessous
     selon la place, la liste de ses documents, consignes, sites et séances (et ceux des activités du même moment).
   Couche : fonctions (journee/). Emploie les séances enregistrées des tableaux (PagesTab, TYPES_TAB) et des rituels
     (RitSeances, Rituels) et le socle.
   Données : lit les séances enregistrées (documents/tableaux, documents/rituels) ; n'écrit rien.
   Accroches : aucune ; la visualisation, les pièces jointes et Préparer (ressources.js) l'appellent.
   Pourquoi ainsi : le bouton et la liste des pièces jointes du widget Journée sont dans pieces-jointes.js (ils employaient la visualisation, qui emploie ce module). */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, esc, html } from "../coeur/page.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { RitSeances } from "../rituels/seances.js";
import { PagesTab } from "../tableaux/pages-enregistrees.js";
import { TYPES_TAB } from "../tableaux/tableaux.js";

/** Une séance enregistrée (un tableau ou les rituels) qu'on peut joindre à une activité.
 *  @typedef {{outil: string, id: string, fichier: *, nom: string, couleur?: string, groupe?: string}} SeanceLiee */

/** Un groupe de séances à choisir (un titre, puis un bouton par séance du groupe ; numero = rang dans toute la liste).
 *  @param {string} groupe @param {SeanceLiee[]} seances */
function groupeDeSeancesHtml(groupe, seances) {
  const boutons = seances.map((/** @type {SeanceLiee} */ seance, /** @type {number} */ numero) =>
    seance.groupe !== groupe
      ? ""
      : html`<button type="button" class="slChoix" data-numero-seance="${numero}">\
<i style="--c:${seance.couleur || "var(--rf-sel)"}">${html.brut(SeancesLiees.iconeHtml(seance))}</i>\
<span>${seance.nom}</span></button>`
  );
  return html`<div class="slGroupe"><h4>${groupe}</h4>${boutons}</div>`;
}

/** Les séances enregistrées (tableaux, rituels) qu'on joint à une activité : liste, choisir, ouvrir, icone. */
const SeancesLiees = {
  /* les séances des rituels sont lues dans rituels/seances.js (RitSeances) : la journée emploie les rituels, qui ne
     l'emploient pas (les rituels ne se déclarent pas ici et n'importent pas ce module) */
  /** Les séances enregistrées, des tableaux puis des rituels. @returns {SeanceLiee[]} */
  liste() {
    const pages = (typeof PagesTab !== "undefined" ? PagesTab.liste() : []).map(
      (/** @type {{id: string, fichier: *, nom: string, couleur?: string, type: string}} */ page) => ({
        outil: "tableau",
        id: page.id,
        fichier: page.fichier,
        nom: page.nom,
        couleur: page.couleur,
        groupe: /** @type {Object<string, string>} */ (TYPES_TAB)[page.type] || "Tableau",
      })
    );
    const rituels = RitSeances.liste().map((/** @type {*} */ rituel) => ({
      outil: "rituels",
      id: rituel.id,
      fichier: rituel.fichier,
      nom: rituel.nom,
      couleur: rituel.couleur,
      groupe: "Rituels" + (rituel.niveau ? " · " + rituel.niveau : ""),
    }));
    return [...pages, ...rituels];
  },
  /** @param {{outil?: string}} seance */
  iconeHtml(seance) {
    return svg(seance.outil === "rituels" ? "rituel" : "tableau");
  },
  /** Choisit une séance à joindre à l'activité ; rend la pièce jointe, ou null.
   *  @param {{titre: string}} creneau */
  async choisir(creneau) {
    // sans conséquence si la relecture échoue : la liste garde les séances déjà connues
    const relire = async () => {
      await PagesTab.retrouver?.();
      await RitSeances.retrouver?.();
    };
    await relire().catch(() => null);
    const seances = this.liste();
    if (!seances.length) {
      await Dialogue.ouvrir(
        html`<h3>Lier une séance : ${creneau.titre}</h3><p>Aucune séance enregistrée pour l'instant.</p>
      <p class="small">Préparez un tableau ou les rituels, puis enregistrez-les avec l'icône d'enregistrement \
de la barre de menus (menu « Séances ») : ils pourront ensuite être liés à une activité.</p>
      <div class="boutonsDialogue"><button class="btn actionPrincipale" data-annuler>OK</button></div>`,
        (/** @type {HTMLElement} */ dialogue, /** @type {Function} */ fermer) => {
          /** @type {ElementDePage} */ ($("[data-annuler]", dialogue)).onclick = () => fermer(null);
        }
      );
      return null;
    }
    // les séances rangées par groupe ; un clic en choisit une
    const groupes = [...new Set(seances.map(seance => /** @type {string} */ (seance.groupe)))];
    const k = await Dialogue.ouvrir(
      html`<h3>Lier une séance : ${creneau.titre}</h3>
      <p class="small">Sur l'Accueil, « En ce moment » et le widget « Journée » l'ouvriront d'un clic, telle qu'elle a été préparée.</p>
      <div class="slListe">${groupes.map(groupe => groupeDeSeancesHtml(groupe, seances))}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
      (/** @type {HTMLElement} */ dialogue, /** @type {Function} */ fermer) => {
        /** @type {ElementDePage} */ ($("[data-annuler]", dialogue)).onclick = () => fermer(null);
        dialogue
          .querySelectorAll("[data-numero-seance]")
          .forEach(bouton => (bouton.onclick = () => fermer(+(bouton.dataset.numeroSeance ?? 0))));
      }
    );
    if (k == null || !seances[k]) return null;
    const x = seances[k];
    return { type: "seance", outil: x.outil, id: x.id, fichier: x.fichier, nom: x.nom, couleur: x.couleur };
  },
  /** Ouvre une séance liée : le tableau ou les rituels, tels qu'enregistrés. @param {{outil: string, id: string,
   *  fichier?: *, nom?: string}} seance */
  async ouvrir(seance) {
    /** @type {Array<{id: string, fichier: *}>} */
    const seances = seance.outil === "rituels" ? RitSeances.liste() : PagesTab.liste(),
      x = seances.find(page => page.id === seance.id) || seances.find(page => page.fichier === seance.fichier);
    if (!x)
      return toast(
        `Séance « ${esc(seance.nom || "")} » introuvable : elle a peut-être été supprimée du menu « Séances ».`,
        "warn"
      );
    $("#pjPop")?.matches(":popover-open") && $("#pjPop")?.hidePopover();
    if (seance.outil === "rituels") {
      Rituels.ouvrir();
      await RitSeances.ouvrir(x.id);
    } else await PagesTab.ouvrir(x.id);
  },
};

export { SeancesLiees };
