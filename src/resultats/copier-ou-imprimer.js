/* Résultats · appréciations : « Copier » sous chaque champ, et le menu « Copier ou imprimer » (le bilan de l'élève affiché, ou toute la
   classe).
   Couche : fonctions (resultats/). Emploie coeur/ (menu, messages, tableau, verrou), eleves/ordre-des-prenoms.js et les deux modules du
     bilan d'un élève.
   Données : lit les résultats ; ce qui est copié ne va que dans le presse-papiers de cet ordinateur.
   Accroches : l'écran des appréciations dessine ces boutons et branche ce menu.
   Pourquoi ainsi : rien ne sort sans un geste de l'enseignant. Le droit de lire les résultats est redemandé au moment du geste : Glacis a
     pu se verrouiller, menu ouvert. */
import { Code } from "../coeur/code-protection.js";
import { svg } from "../coeur/icones.js";
import { ouvrirMenuFlottant } from "../coeur/menu-flottant.js";
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { texteAColler } from "../coeur/tableau-csv.js";
import { OrdreDesPrenoms } from "../eleves/ordre-des-prenoms.js";
import { imprimerLesBilans } from "./bilan-de-l-eleve-imprime.js";
import {
  bilanDeLEleve,
  bilanVide,
  deLEleve,
  lignesDuBilan,
  nomDeLaPeriode,
  tableauDesAppreciations,
} from "./bilan-de-l-eleve.js";

/** Une ligne du menu. @typedef {{icone: string, titre: string, precision: string, faire: () => unknown}} LigneDuMenu */

/** Le bouton du menu. */
const boutonCopierOuImprimerHtml = () =>
  html`<button class="btn mini actionPrincipale resultatsCopierOuImprimer" data-copier-ou-imprimer
    aria-haspopup="menu" aria-expanded="false">${svg("dupliquer")} Copier ou imprimer ${svg("bas")}</button>`;
/** Le bouton « Copier » d'un champ. */
const boutonCopierHtml = () =>
  html`<button class="btn mini resultatsCopier" title="Copier ce texte, à coller dans le livret ou ailleurs">${svg("dupliquer")} Copier</button>`;

/** Met un texte dans le presse-papiers, et sa version mise en forme si elle est donnée : le logiciel où l'on colle prend celle qu'il
 *  sait lire. @param {string} dit le message quand c'est fait @param {string} texte @param {MorceauHtml} [enForme] */
async function copier(dit, texte, enForme) {
  try {
    if (enForme && typeof ClipboardItem === "function") {
      const versions = { "text/plain": texte, "text/html": String(enForme) };
      await navigator.clipboard.write([
        new ClipboardItem(
          Object.fromEntries(Object.entries(versions).map(([type, contenu]) => [type, new Blob([contenu], { type })]))
        ),
      ]);
    } else await navigator.clipboard.writeText(texte);
    toast(dit);
  } catch {
    toast("Copie impossible dans ce navigateur.", "warn");
  }
}
/** Copie le bilan d'un élève. @param {string} eleve @param {number} numero la période */
function copierLeBilan(eleve, numero) {
  const bilan = bilanDeLEleve(eleve, numero);
  if (bilanVide(bilan)) return direQueRienNExiste(eleve, numero);
  const lignes = lignesDuBilan(bilan),
    enForme = lignes.map(({ texte, titre }) =>
      titre ? html`<p><b>${texte}</b></p>` : html`<p>${texte || html`<br>`}</p>`
    );
  return copier(
    `Bilan ${deLEleve(eleve)} copié : collez-le où vous voulez.`,
    lignes.map(({ texte }) => texte).join("\n"),
    html`${enForme}`
  );
}
/** Copie les appréciations de la classe en tableau. @param {number} numero la période */
function copierLesAppreciations(numero) {
  const lignes = tableauDesAppreciations(OrdreDesPrenoms.eleves("resultats"), numero);
  if (!lignes.length) return toast(`${nomDeLaPeriode(numero)} : aucune appréciation n'est encore écrite.`, "warn");
  // un texte qui commence par un tiret passerait pour un calcul dans Excel : la case est annoncée comme du texte
  const caseHtml = (/** @type {string} */ texte) =>
    html`<td style="mso-number-format:'\\@'">${texte.split("\n").map((ligne, rang) => html`${rang ? html`<br>` : ""}${ligne}`)}</td>`;
  const [titres, ...eleves] = lignes;
  return copier(
    "Appréciations de la classe copiées : collez-les dans un document ou un tableur.",
    texteAColler(lignes),
    html`<table border="1"><thead><tr>${titres.map(titre => html`<th>${titre}</th>`)}</tr></thead><tbody>${eleves.map(ligne => html`<tr>${ligne.map(caseHtml)}</tr>`)}</tbody></table>`
  );
}
/** Rien n'a été évalué ni écrit. @param {string} eleve vide : dans toute la classe @param {number} numero la période */
const direQueRienNExiste = (eleve, numero) =>
  toast(
    `${nomDeLaPeriode(numero)} : rien n'est encore évalué ni écrit ${eleve ? "pour " + eleve : "dans la classe"}.`,
    "warn"
  );
/** Imprime le bilan d'un élève, ou de chaque élève qui en a un. @param {string[]} listeEleves @param {string} titre @param {number} numero */
function imprimer(listeEleves, titre, numero) {
  const bilans = listeEleves.map(eleve => bilanDeLEleve(eleve, numero)),
    remplis = bilans.filter(bilan => !bilanVide(bilan)),
    vides = bilans.filter(bilanVide).map(({ eleve }) => eleve);
  if (!remplis.length) return direQueRienNExiste(listeEleves.length === 1 ? listeEleves[0] : "", numero);
  if (vides.length) toast(`Sans bilan, donc sans page : ${vides.join(", ")}.`, "warn");
  imprimerLesBilans(titre, remplis);
}

/** Les lignes du menu : celles de l'élève affiché, s'il y en a un, et celles de la classe. @param {?string} eleve @param {number} numero
 *  @returns {LigneDuMenu[]} */
function lignesDuMenu(eleve, numero) {
  const bilan = eleve ? `le bilan ${deLEleve(eleve)}` : "",
    titre = eleve ? `Bilan ${deLEleve(eleve)}` : "",
    listeEleves = OrdreDesPrenoms.eleves("resultats");
  const copies = {
    eleve: {
      icone: "dupliquer",
      titre: `Copier ${bilan}`,
      precision: "Tout le texte, à coller dans un courriel ou un document",
      faire: () => copierLeBilan(/** @type {string} */ (eleve), numero),
    },
    classe: {
      icone: "dupliquer",
      titre: "Copier les appréciations de la classe",
      precision: "Un tableau, à coller dans un traitement de texte ou un tableur",
      faire: () => copierLesAppreciations(numero),
    },
  };
  const impressions = {
    eleve: {
      icone: "imprimer",
      titre: `Imprimer ${bilan}`,
      precision: "Une page A4, pour la famille",
      faire: () => imprimer([/** @type {string} */ (eleve)], titre, numero),
    },
    classe: {
      icone: "imprimer",
      titre: "Imprimer les bilans de la classe",
      precision: "Une page par élève",
      faire: () => imprimer(listeEleves, `Bilans de la classe, ${nomDeLaPeriode(numero).toLowerCase()}`, numero),
    },
  };
  return eleve
    ? [copies.eleve, copies.classe, impressions.eleve, impressions.classe]
    : [copies.classe, impressions.classe];
}
/** Une ligne du menu, à l'écran. @param {LigneDuMenu} ligne @param {number} rang */
const ligneDuMenuHtml = ({ icone, titre, precision }, rang) =>
  html`<button type="button" class="ligneDeMenu" role="menuitem" data-rang="${rang}">${svg(icone)}<span><b>${titre}</b><small>${precision}</small></span></button>`;
/** Branche le bouton « Copier ou imprimer ». @param {ElementDePage} bouton @param {?string} eleve celui de l'écran « Par élève »
 *  @param {number} numero la période affichée */
function brancherCopierOuImprimer(bouton, eleve, numero) {
  bouton.onclick = () => {
    const lignes = lignesDuMenu(eleve, numero);
    const menu = ouvrirMenuFlottant({
      classe: "menuCopierOuImprimer",
      nom: "Copier ou imprimer",
      contenu: html`${lignes.map(ligneDuMenuHtml)}`,
      repere: bouton.getBoundingClientRect(),
      bouton,
    });
    menu.addEventListener("click", evenement => {
      const ligne = /** @type {?HTMLElement} */ (/** @type {HTMLElement} */ (evenement.target).closest(".ligneDeMenu"));
      if (!ligne) return;
      menu.hidePopover();
      bouton.focus();
      if (Code.permet()) lignes[Number(ligne.dataset.rang)].faire();
    });
  };
}
/** Branche le bouton « Copier » d'un champ. @param {ElementDePage} bouton @param {HTMLTextAreaElement} zoneTexte */
function brancherCopier(bouton, zoneTexte) {
  bouton.onclick = () => {
    if (Code.permet()) copier("Appréciation copiée.", zoneTexte.value.trim());
  };
}

export { boutonCopierOuImprimerHtml, boutonCopierHtml, brancherCopierOuImprimer, brancherCopier };
