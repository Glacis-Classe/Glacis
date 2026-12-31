/* Oublier la classe d'avant : quand le dossier choisi est celui d'une autre classe, le navigateur n'en garde plus rien.
   Couche : socle (coeur/). Emploie les clés du navigateur et sa base ; employé par stockage-autre-classe.js, et par stockage.js
     au début de la page.
   Données : efface les clés du navigateur qui ne valent que pour une classe (cles-du-navigateur.js) ; clé PREFIXE_DES_CLES +
     « -classe-a-oublier » (Oubli), écrite par la page qui se ferme, retirée par la suivante ; « -base-a-oublier », quand la base
     n'a pas répondu de la séance : la suivante l'efface d'abord.
   Accroches : aucune.
   Pourquoi ainsi : la base du navigateur s'efface en une seule opération, qui retient aussi le dossier choisi : l'un ne va jamais
     sans l'autre. Pour une autre classe, elle se ferme aussitôt : un module de la page qui se ferme n'y range plus rien. Le stockage
     local, lui, ne se ferme pas : c'est donc la page suivante qui l'efface, avant qu'aucun module le lise. */
import { ClesDeLaClasse } from "./cles-du-navigateur.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { DossierRetenu, FichiersConnus, objetDuNavigateur, siLeNavigateurLePermet } from "./stockage-navigateur.js";

/** Un oubli à faire : le nom du dossier choisi, et les clés à garder (le travail qui attend d'y être enregistré).
 *  @typedef {{dossier: string, garder: string[]}} Oubli */

const CLE_DE_L_OUBLI = PREFIXE_DES_CLES + "-classe-a-oublier",
  CLE_DE_LA_BASE = PREFIXE_DES_CLES + "-base-a-oublier";

/** Laisse l'oubli à la page suivante ; faux si le navigateur refuse de le noter. @param {Oubli} oubli */
function noterLOubli(oubli) {
  let note = false;
  siLeNavigateurLePermet(() => {
    localStorage.setItem(CLE_DE_L_OUBLI, JSON.stringify(oubli));
    note = true;
  });
  return note;
}
/** Le dossier n'a pas changé, finalement. */
const annulerLOubli = () => siLeNavigateurLePermet(() => localStorage.removeItem(CLE_DE_L_OUBLI));

/** Efface du stockage local la classe d'avant, et ce que ce poste savait des fichiers d'un dossier du même nom : « Glacis », le plus
 *  souvent, d'une classe à l'autre. @param {Oubli} oubli */
function oublierDuStockageLocal({ dossier, garder }) {
  siLeNavigateurLePermet(() => {
    for (const cle of ClesDeLaClasse.locales(garder)) localStorage.removeItem(cle);
  });
  FichiersConnus.oublier(dossier);
}
/** Efface de la base du navigateur la classe d'avant ; faux si elle refuse ou ne répond pas : l'appelant fait sans elle.
 *  @param {string[]} garder @param {{dossier?: ?DossierChoisi, clore?: boolean}} [options] ceux de DossierRetenu.effacer */
const oublierDeLaBase = (garder, options) =>
  DossierRetenu.effacer(cle => ClesDeLaClasse.estDansLaBase(cle, garder), options);
/** L'enseignant l'a dit : la base oublie toute la classe d'avant. Une base muette ne range plus rien de la séance : elle ne garde donc
 *  que cette classe-là, et la prochaine page l'efface avant qu'aucun module y lise. @returns {Promise<void>} */
async function oublierLaBaseOuPlusTard() {
  const reste = !(await oublierDeLaBase([])) && DossierRetenu.muette;
  siLeNavigateurLePermet(() =>
    reste ? localStorage.setItem(CLE_DE_LA_BASE, "1") : localStorage.removeItem(CLE_DE_LA_BASE)
  );
}
/** Au tout début d'une page : fait l'oubli que la précédente a laissé. */
function finirLOubli() {
  siLeNavigateurLePermet(() => {
    if (localStorage.getItem(CLE_DE_LA_BASE)) oublierLaBaseOuPlusTard();
  });
  const { dossier, garder } = objetDuNavigateur(CLE_DE_L_OUBLI);
  if (typeof dossier !== "string" || !Array.isArray(garder)) return;
  oublierDuStockageLocal({ dossier, garder });
  annulerLOubli();
}

export { noterLOubli, annulerLOubli, oublierDuStockageLocal, oublierDeLaBase, oublierLaBaseOuPlusTard, finirLOubli };
