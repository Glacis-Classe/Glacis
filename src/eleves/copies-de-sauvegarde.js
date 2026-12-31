/* Les sauvegardes et les élèves : lesquelles contiennent encore un prénom, quand elles partiront, les effacer, et prévenir
   quand on en restaure une qui ramène des élèves.
   Couche : fonctions (eleves/). Emploie coeur/sauvegardes.js et prenoms-suivis.js (où un prénom est rangé) ; employé par
     recherche-d-un-prenom.js.
   Données : lit le dossier « sauvegardes » ; en efface les copies que l'enseignant désigne.
   Accroches : Sauvegarde.declarerMiseEnGarde (ce qu'une restauration doit dire avant de demander).
   Pourquoi ainsi : une sauvegarde sert à revenir en arrière ; effacer un élève n'y touche donc pas tout seul. Glacis ne garde
     aucune trace d'un élève effacé, pas même pour cette mise en garde : il compare la copie à la classe d'aujourd'hui. Deux élèves
     du même prénom entrés le même jour y sont donc le même. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { html } from "../coeur/page.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { Store } from "../coeur/stockage.js";
import { anciens, eleves, inscription, oublies, rentree } from "./eleves-et-appel.js";
import { memePrenom, prenomSimplifie, PrenomsSuivis } from "./prenoms-suivis.js";

/** @typedef {import("../coeur/sauvegardes-menage.js").CopieDuDossier} CopieDeSauvegarde */
/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */

/** Un fichier d'une sauvegarde où Glacis range des élèves : sa clé de Store, son texte, et ses données (null : fichier abîmé).
 *  @typedef {{cle: string, texte: string, donnees: Record<string, unknown>|null}} FichierDeLaCopie */

/** Les clés de Store des fichiers d'une sauvegarde qui rangent des élèves : la liste de la classe d'abord, les jours à la fin.
 *  @param {string} nom celui de la sauvegarde */
async function clesDeLaCopie(nom) {
  const cles = PrenomsSuivis.clesDesFichiers();
  try {
    const suivi = await Store.sousDossier(["sauvegardes", nom, "suivi"], false, Store.dossierEntier());
    for await (const [fichier] of suivi.entries()) {
      const cle = PrenomsSuivis.cleDuFichier("suivi/" + fichier);
      if (cle?.startsWith("jour:")) cles.push(cle);
    }
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur; // aucun jour dans cette copie
  }
  return cles;
}
/** Lit un fichier d'une sauvegarde ; null s'il n'y est pas. @param {string} nom @param {string} cle @returns {Promise<FichierDeLaCopie|null>} */
async function fichierDeLaCopie(nom, cle) {
  const texte = await Store.lire(`sauvegardes/${nom}/${Store.chemin(cle)}`, true, Store.dossierEntier());
  if (!texte) return null;
  try {
    return { cle, texte, donnees: Store.convertir(cle, JSON.parse(texte)) };
  } catch {
    return { cle, texte, donnees: null };
  }
}
/** Vrai si cette sauvegarde garde des données de l'élève. @param {string} nom @param {string} depuis
 *  @param {(prenom: string) => boolean} estLui @param {string} cherche son prénom simplifié, pour un fichier abîmé */
async function copieQuiContient(nom, depuis, estLui, cherche) {
  for (const cle of await clesDeLaCopie(nom)) {
    if (cle.startsWith("jour:") && cle < "jour:" + depuis) continue;
    const fichier = await fichierDeLaCopie(nom, cle);
    if (!fichier) continue;
    if (!fichier.donnees) {
      if (` ${prenomSimplifie(fichier.texte)} `.includes(` ${cherche} `)) return true;
    } else if ([...PrenomsSuivis.prenomsDuFichier(cle, fichier.donnees, true)].some(estLui)) return true;
  }
  return false;
}
/** Les sauvegardes qui gardent des données d'un élève, là où Glacis range un élève (pas dans une phrase), de la plus récente à la plus
 *  ancienne. Une copie qui ne se lit pas est comptée : mieux vaut dire « peut-être » que « non ». Accents et majuscules ne comptent
 *  pas, sauf si l'autre prénom est celui d'un élève d'aujourd'hui. @param {string} prenom
 *  @param {string} [depuis] AAAA-MM-JJ : sans les jours d'avant, gardés pour un autre élève @returns {Promise<CopieDeSauvegarde[]>} */
async function sauvegardesQuiContiennent(prenom, depuis = "") {
  if (!Store.dossierEntier()) return []; // sans dossier, il n'y a pas de sauvegardes
  const aujourdhui = new Set([...eleves(), ...anciens()]),
    estLui = (/** @type {string} */ autre) => autre === prenom || (memePrenom(autre, prenom) && !aujourdhui.has(autre)),
    trouvees = [];
  for (const copie of await Sauvegarde.copies()) {
    const contient = await copieQuiContient(copie.nom, depuis, estLui, prenomSimplifie(prenom)).catch(erreur => {
      JournalErreurs.rattrapee(erreur, "chercher un prénom : sauvegarde " + copie.nom);
      return true;
    });
    if (contient) trouvees.push(copie);
  }
  return trouvees;
}
/** Efface ces sauvegardes, après en avoir fait une neuve : la classe n'est jamais sans copie. Rend celles qui n'ont pas pu
 *  l'être, ou null si la sauvegarde neuve a échoué (rien n'est alors effacé). @param {CopieDeSauvegarde[]} copies */
async function effacerLesSauvegardes(copies) {
  if (!(await Sauvegarde.faire())) return null;
  /** @type {CopieDeSauvegarde[]} */
  const restantes = [];
  for (const copie of copies)
    await Sauvegarde.effacer(copie.nom).catch(erreur => {
      if (erreur.name === "NotFoundError") return; // la sauvegarde neuve vient de prendre la place de la plus ancienne
      restantes.push(copie);
      JournalErreurs.rattrapee(erreur, "effacer une sauvegarde : " + copie.nom);
    });
  return restantes;
}

/** Ce qu'une sauvegarde ramènerait : les prénoms que Glacis ne connaît plus nulle part, et ceux d'aujourd'hui qui y ont une autre date
 *  d'entrée : peut-être un autre élève, effacé depuis. @param {string} nom @returns {Promise<{disparus: string[], autreEntree: string[]}>} */
async function prenomsRamenes(nom) {
  const cles = await clesDeLaCopie(nom),
    [sansEleve, ...fichiers] = await Promise.all([
      PrenomsSuivis.sansEleve(""),
      ...cles.map(cle => fichierDeLaCopie(nom, cle)),
    ]),
    deLaClasse = new Set([...eleves(), ...anciens()]),
    connus = new Set([...deLaClasse, ...oublies(), ...sansEleve.keys()]),
    /** @type {Set<string>} */
    dansLaCopie = new Set();
  /** @type {Partial<DonneesDesEleves>} */
  let listeDeLaCopie = {};
  for (const fichier of fichiers) {
    if (!fichier?.donnees) continue; // absent, ou abîmé : restaurer le dira
    if (fichier.cle === "eleves") listeDeLaCopie = fichier.donnees;
    for (const prenom of PrenomsSuivis.prenomsDuFichier(fichier.cle, fichier.donnees, false)) dansLaCopie.add(prenom);
  }
  const { liste = [], anciens: partis = [], dates = {} } = listeDeLaCopie;
  return {
    disparus: [...dansLaCopie].filter(prenom => !connus.has(prenom)),
    autreEntree: [...liste, ...partis].filter(
      prenom => deLaClasse.has(prenom) && (dates[prenom]?.entree || rentree()) !== inscription(prenom).entree
    ),
  };
}
Sauvegarde.declarerMiseEnGarde(async nom => {
  const { disparus, autreEntree } = await prenomsRamenes(nom),
    phrases = [];
  if (disparus.length)
    phrases.push(html`Cette sauvegarde ramène des prénoms qui ne sont plus dans Glacis : <b>${disparus.join(", ")}</b>. Si vous
      avez effacé l'un de ces élèves, ses données reviendront : il faudra l'effacer à nouveau.`);
  if (autreEntree.length)
    phrases.push(html`Dans cette sauvegarde, la date d'entrée n'est pas la même qu'aujourd'hui pour
      <b>${autreEntree.join(", ")}</b> : c'est peut-être un autre élève du même prénom, que vous avez effacé depuis.`);
  return phrases.length ? html`${phrases.map((phrase, rang) => html`${rang ? html`<br><br>` : ""}${phrase}`)}` : "";
});

export { sauvegardesQuiContiennent, effacerLesSauvegardes };
