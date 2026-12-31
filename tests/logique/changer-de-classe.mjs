/* Choisir un dossier de la classe, comme l'enseignant : la fenêtre du système rend ce dossier, les questions de Glacis reçoivent
   leur réponse et, pour une autre classe, la page se rouvre (coeur/stockage-autre-classe.js).

   - nouvellePage() : la mémoire repart de zéro ; ne restent que le dossier et ce que garde le navigateur ;
   - ouvrirLaPage(repondre) : une page neuve, sur le dossier retenu ; ce que rend le branchement, et les questions posées ;
   - choisirLeDossier(dossier, reponse, options) : ce que rend Dossier.choisir(), et les questions posées ;
   - premiereClasse(fichiers) : la classe d'avant, ouverte et enregistrée ; dossierParti() : son dossier ne répond plus ;
     disqueLent(liste) : il n'a pas fini d'écrire cette liste d'élèves, « finir » le fait finir ; SECONDE : les fichiers d'une autre
     classe ; restesDeLaPremiere(dossier) : où se lit encore quelque chose de la première ;
   - lireLaListe(dossier) : ses élèves ; aCote(fichiers) : les copies « .conflit- » ; TROIS : une liste qui tient dans un navigateur
     réduit à PLACE caractères par valeur, TROP_LONGUE : une qui n'y tient pas ;
   - attendre : le vrai setTimeout. Ici, les trois secondes laissées aux dernières écritures passent en
     soixante millièmes : assez pour qu'une machine lente les finisse. */
import { baseDuNavigateur, remplirLeNavigateur } from "./base-en-memoire.mjs";
import {
  Dossier,
  Store,
  allumerGlacis,
  eteindreGlacis,
  finDesSuites,
  messages,
  photo,
  surveiller,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { evenementDeLaFenetre } from "./page-vide.mjs";
import { egal } from "./verifications.mjs";
import { AppliBureau } from "../../src/coeur/appli-bureau.js";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { finirLOubli } from "../../src/coeur/oubli-de-la-classe.js";
import { DossierRetenu } from "../../src/coeur/stockage-navigateur.js";
import { CHEMINS, declarerDonnee } from "../../src/coeur/stockage.js";

if (!CHEMINS.sons) declarerDonnee("sons", "reglages/sons.json", { liste: [] }, { gros: true });
if (!CHEMINS.atelier) declarerDonnee("atelier", "atelier/fiches.json", { fiches: [] }, { gros: true });
const HIER = "jour:2026-11-04",
  TROIS = ["Alice", "Bruno", "Chloé"],
  TROP_LONGUE = Array.from({ length: 200 }, (_, rang) => "Élève " + rang),
  PLACE = 1000;
const attendre = globalThis.setTimeout;
globalThis.setTimeout = (faire, delai, ...suite) => attendre(faire, delai === 3000 ? 60 : delai, ...suite);
/** Tout ce qui vient de la première classe porte l'un de ces mots. */
const DE_LA_PREMIERE = /Alice|Bruno|de la premiere/;
const PREMIERE = {
    "reglages/eleves.json": { liste: ["Alice", "Bruno"] },
    "reglages/preferences.json": { codeHash: "code de la premiere" },
    "suivi/2026-11-04.json": { appel: { Alice: "absent" } },
  },
  SECONDE = {
    "reglages/eleves.json": { liste: ["Zohra"] },
    "reglages/preferences.json": { liens: ["seconde"] },
    "suivi/2026-11-04.json": { appel: { Zohra: "retard" } },
  };

/** Une page neuve : elle fait d'abord l'oubli que la page d'avant a laissé, comme coeur/stockage.js à son chargement. */
function nouvellePage() {
  eteindreGlacis();
  Object.assign(DossierRetenu, { base: null, _ouverture: null, muette: false });
  Object.assign(Dossier, { handle: null, choixEnCours: null, supporte: true });
  finirLOubli();
}
/** Un navigateur neuf, qui n'a jamais vu Glacis. */
function navigateurNeuf() {
  remplirLeNavigateur();
  localStorage.clear();
  baseDuNavigateur.contenu.clear();
  baseDuNavigateur.panne = null;
  nouvellePage();
}
/** Une page qui s'ouvre se branche sur le dossier retenu (demarrage/demarrage-dossier.js). */
async function seBrancher() {
  nouvellePage();
  await Store.prechargerGros();
  Dossier.handle = (await (AppliBureau.actif ? AppliBureau.dossierRetenu() : DossierRetenu.aRouvrir())) ?? null;
  messages.length = 0;
  return !!Dossier.handle && (await Dossier.brancher(Dossier.handle));
}
/** Fait ce geste, et autant de pages neuves qu'il en ouvre ; chaque question reçoit sa réponse. demandes : combien de fois le
 *  navigateur a demandé s'il fallait quitter la page.
 *  @param {() => Promise<boolean>} geste @param {(question: string) => unknown} repondre null : Échap
 *  @param {() => void} [avantDeRouvrir] ce que fait encore une page qui se ferme
 *  @returns {Promise<{issue: boolean|"rouverte", questions: string[], demandes: number}>} */
async function repondreAuxQuestions(geste, repondre, avantDeRouvrir) {
  const questions = [],
    ouvrir = Dialogue.ouvrir;
  let demandes = 0,
    branche,
    rouverte = false,
    page = geste;
  Dialogue.ouvrir = async question => {
    questions.push(String(question));
    return repondre(String(question));
  };
  for (;;) {
    const seRouvre = new Promise(fin => (location.reload = () => fin("se rouvre")));
    branche = await Promise.race([page(), seRouvre]);
    if (branche !== "se rouvre") break;
    rouverte = true;
    avantDeRouvrir?.();
    evenementDeLaFenetre("beforeunload", () => demandes++);
    evenementDeLaFenetre("pagehide");
    page = seBrancher;
  }
  Dialogue.ouvrir = ouvrir;
  if (branche) await finDesSuites();
  return { issue: branche && rouverte ? "rouverte" : branche, questions, demandes };
}
/** Une page neuve, sur le dossier retenu. @param {(question: string) => unknown} [repondre] */
const ouvrirLaPage = (repondre = () => null) => repondreAuxQuestions(seBrancher, repondre);
/** L'enseignant choisit ce dossier, et répond ainsi à la question « même classe ? ». Si la page se rouvre, elle s'ouvre sur le
 *  dossier que le navigateur a retenu.
 *  @param {object} dossier @param {string|null|(() => unknown)} [reponse] null : la question est fermée par Échap
 *  @param {{neuve?: string, avantDeRouvrir?: () => void}} [options] neuve : la réponse quand le dossier n'a pas de classe */
function choisirLeDossier(dossier, reponse, { neuve = "neuve", avantDeRouvrir } = {}) {
  window.showDirectoryPicker = async () => dossier;
  const repondre = question => {
    if (/pas encore de classe/.test(question)) return neuve;
    return typeof reponse === "function" ? reponse() : reponse;
  };
  return repondreAuxQuestions(() => Dossier.choisir(), repondre, avantDeRouvrir);
}

/** La première classe, ouverte, hier relu, et tout enregistré. */
async function premiereClasse(fichiers = PREMIERE) {
  navigateurNeuf();
  const vraiDossier = unDossier(fichiers),
    panne = { regle: null },
    { dossier } = surveiller(vraiDossier, acces => panne.regle?.(acces));
  egal(await allumerGlacis(dossier), undefined);
  Dossier.handle = dossier;
  await DossierRetenu.set("dossier", dossier);
  await Store.lireCle(HIER);
  await finDesSuites();
  return { vraiDossier, dossier, panne };
}
/** Le dossier ne répond plus, en pleine séance. */
const dossierParti = () => Dossier.debrancher(new DOMException("parti", "NotFoundError"));
/** Le disque de la première classe n'a pas fini d'écrire la liste des élèves. @param {string[]} [liste] */
async function disqueLent(liste = TROIS) {
  const classe = await premiereClasse();
  let finir;
  const lenteur = new Promise(fin => (finir = fin));
  classe.panne.regle = ({ geste, chemin }) =>
    geste === "remplir" && chemin === "reglages/eleves.json" ? lenteur : undefined;
  Store.set("eleves", { liste });
  return { ...classe, finir };
}
/** Les copies gardées à côté de ces fichiers. @param {Record<string, string>} fichiers */
const aCote = fichiers => Object.keys(fichiers).filter(chemin => chemin.includes(".conflit-"));
/** Les élèves de ce dossier. */
const lireLaListe = async dossier => JSON.parse((await photo(dossier))["reglages/eleves.json"]).liste;
/** Ce qui reste de la première classe : dans ces fichiers, le navigateur, sa base et la mémoire. */
async function restesDeLaPremiere(dossier) {
  const fichiers = await photo(dossier),
    dansLeDossier = Object.keys(fichiers).filter(chemin => DE_LA_PREMIERE.test(fichiers[chemin])),
    ailleurs = { ...localStorage, ...Object.fromEntries(baseDuNavigateur.contenu), memoire: Store.memoire };
  delete ailleurs.dossier; // un dossier choisi, pas une copie
  return [...dansLeDossier, ...Object.keys(ailleurs).filter(cle => DE_LA_PREMIERE.test(JSON.stringify(ailleurs[cle])))];
}

export {
  HIER,
  PLACE,
  SECONDE,
  TROIS,
  TROP_LONGUE,
  aCote,
  attendre,
  choisirLeDossier,
  disqueLent,
  dossierParti,
  lireLaListe,
  navigateurNeuf,
  nouvellePage,
  ouvrirLaPage,
  premiereClasse,
  restesDeLaPremiere,
};
