/* Effacement d'un élève, les données : ce qui porte son prénom, puis l'effacement, tout ou rien.
   Couche : fonctions (eleves/). Emploie coeur/stockage.js, prenoms-suivis.js (chaque module qui garde des prénoms sait les
     oublier) et fichiers-du-dossier.js ; employé par effacer-un-eleve.js, qui pose les questions et montre le résultat.
   Données : aucune à lui ; chaque module écrit les siennes, et classe.js la liste des élèves. Nettoie les copies « ….conflit-… »,
     que personne d'autre n'écrit une fois faites.
   Accroches : aucune.
   Pourquoi ainsi : un élève effacé à moitié serait pire que pas effacé du tout : on ne saurait plus où il reste. Tout est donc lu
     avant d'écrire ; si une écriture échoue, tout est remis ; puis tout est relu. La liste des élèves change en dernier : si
     l'ordinateur s'éteint en route, l'élève est encore parmi les anciens, et l'effacement se relance. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { eleveEfface } from "./classe-donnees.js";
import { eleves } from "./eleves-et-appel.js";
import { COPIE_D_UN_AUTRE_POSTE, fichiersDuDossier, texteDuFichier } from "./fichiers-du-dossier.js";
import { ecrireSiChange, PrenomsSuivis } from "./prenoms-suivis.js";

/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */
/** @typedef {import("./eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** @typedef {import("./prenoms-suivis.js").RemplacerPrenom} RemplacerPrenom */
/** Une journée qui porte le prénom : sa clé de Store, sa date AAAA-MM-JJ, et ce qui le porte (« Appel », « Cantine »…).
 *  @typedef {{cle: string, date: string, lieux: string[]}} JourneeTrouvee */
/** Tout ce que Glacis garde d'un élève, la liste de la classe mise à part : dans les fichiers de la classe (« Résultats »,
 *  « Plan de classe »…), puis jour par jour. @typedef {{lieux: string[], journees: JourneeTrouvee[]}} DonneesDUnEleve */
/** Une copie d'un fichier : son texte, et ce qu'il devient sans l'élève. @typedef {{chemin: string, avant: string, apres: string}} CopieSansLEleve */
/** Ce qui a été changé, et comment le remettre (faux : une partie n'a pas pu l'être).
 *  @typedef {{lieu: string, remettre: () => boolean | Promise<boolean>}} Annulation */
/** Ce que l'effacement demande à son appelant : le jour à partir duquel effacer (« » : tous), la fonction qui enregistre la liste
 *  des élèves, et celle qui dit où l'on en est.
 *  @typedef {{depuis?: string, enregistrerLaListe: (donnees: DonneesDesEleves) => void, suivre?: (etape: string) => void}} OptionsDEffacement */

/** Ce qui empêche d'effacer, écrit pour l'enseignant : le message se montre tel quel. */
class EffacementImpossible extends Error {}

/** Un autre poste peut écrire en même temps : ce qu'il ramène est effacé au passage suivant. */
const PASSAGES = 3;
const UN_AUTRE_POSTE_ECRIT = "Un autre poste écrit en ce moment dans le dossier : fermez Glacis sur cet autre poste.";

/** Le jour d'une clé « jour:AAAA-MM-JJ ». @param {string} cle */
const dateDeLaCle = cle => cle.slice("jour:".length);
/** Une journée, telle que l'enseignant la lit dans un message. @param {string} cle */
const nomDeLaJournee = cle => "la journée du " + dateTexte(dateDuTexte(dateDeLaCle(cle)));
/** Rend « personne » à la place de ce prénom. @param {string} prenom @returns {RemplacerPrenom} */
const sansLePrenom = prenom => prenomLu => (prenomLu === prenom ? null : prenomLu);

/** Le fichier d'un jour. Celui que la synchronisation est en train de remplacer est relu un peu plus tard ; s'il reste abîmé, il
 *  n'y a rien à y changer (null) : la recherche dans le dossier le montrera. @param {string} cle @returns {Promise<FichierDuJour|null>} */
async function fichierDuJour(cle) {
  for (let essai = 0; ; essai++) {
    try {
      return /** @type {FichierDuJour|null} */ (await Store.regarderCle(cle));
    } catch (erreur) {
      if (essai < Store.REPRISES.length) await new Promise(fin => setTimeout(fin, Store.REPRISES[essai]));
      else if (erreur instanceof SyntaxError) return null;
      else throw new EffacementImpossible(`Glacis n'arrive pas à lire ${nomDeLaJournee(cle)}.`);
    }
  }
}
/** Les endroits où ces données portent le prénom. @template {{lieu: string}} Inscrit @param {string} prenom @param {Inscrit[]} inscrits
 *  @param {(inscrit: Inscrit, noter: RemplacerPrenom) => void} lister @returns {string[]} */
function lieuxDuPrenom(prenom, inscrits, lister) {
  /** @type {Set<string>} */
  const lieux = new Set();
  for (const inscrit of inscrits)
    lister(inscrit, prenomLu => {
      if (prenomLu === prenom) lieux.add(inscrit.lieu);
      return prenomLu;
    });
  return [...lieux];
}
/** Tout ce que Glacis garde d'un prénom, à partir d'un jour. @param {string} prenom @param {string} [depuis] AAAA-MM-JJ ; tous par défaut
 *  @returns {Promise<DonneesDUnEleve>} */
async function donneesDuPrenom(prenom, depuis = "") {
  const lieux = lieuxDuPrenom(prenom, PrenomsSuivis.sources, ({ lister }, noter) => lister(noter)),
    /** @type {JourneeTrouvee[]} */
    journees = [];
  let cles;
  try {
    cles = await Store.clesDesJours();
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "effacer un élève : lecture des jours");
    throw new EffacementImpossible("Glacis n'arrive pas à lire les journées du dossier de la classe.");
  }
  for (const cle of cles.filter(cleDuJour => dateDeLaCle(cleDuJour) >= depuis)) {
    const jourLu = await fichierDuJour(cle),
      lieuxDuJour = jourLu
        ? lieuxDuPrenom(prenom, PrenomsSuivis.sections, ({ lister }, noter) => lister(jourLu, noter))
        : [];
    if (lieuxDuJour.length) journees.push({ cle, date: dateDeLaCle(cle), lieux: lieuxDuJour });
  }
  return { lieux, journees };
}

/** Les copies « ….conflit-… » qui portent le prénom, avec ce qu'elles deviennent sans lui. Une copie que Glacis ne comprend pas est
 *  laissée : la recherche dans le dossier la montrera. @param {string} prenom @param {string} depuis @returns {Promise<CopieSansLEleve[]>} */
async function copiesSansLEleve(prenom, depuis) {
  /** @type {CopieSansLEleve[]} */
  const copies = [];
  for (const fichier of (await fichiersDuDossier()).filter(({ chemin }) => COPIE_D_UN_AUTRE_POSTE.test(chemin))) {
    const cle = PrenomsSuivis.cleDuFichier(fichier.chemin.split(COPIE_D_UN_AUTRE_POSTE)[0]);
    if (!cle || (cle.startsWith("jour:") && dateDeLaCle(cle) < depuis)) continue;
    const avant = await texteDuFichier(fichier);
    try {
      const contenu = Store.convertir(cle, JSON.parse(avant)),
        copie = PrenomsSuivis.copieRemplacee(cle, contenu, sansLePrenom(prenom), { effacement: true });
      if (cle === "eleves") eleveEfface(/** @type {DonneesDesEleves} */ (copie), prenom);
      const apres = JSON.stringify(copie, null, 2);
      if (apres !== JSON.stringify(contenu, null, 2)) copies.push({ chemin: fichier.chemin, avant, apres });
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "effacer un élève : copie " + fichier.chemin);
    }
  }
  return copies;
}

/** Attend que ces données soient dans leur fichier ; une écriture qui échoue arrête tout. @param {string[]} cles */
async function attendreLEcriture(cles) {
  await Store.vider();
  if (Store.lectureSeule)
    throw new EffacementImpossible("Ce dossier vient d'être ouvert par une version plus récente de Glacis.");
  const enEchec = cles.find(cle => Store.aReprendre.has(cle));
  if (enEchec) throw new EffacementImpossible(`Glacis n'arrive pas à écrire dans « ${Store.chemin(enEchec)} ».`);
}

/** Vrai si le fichier de cette donnée, tel que Glacis l'a lu ou écrit en dernier, dit la même chose que la mémoire. @param {string} cle */
const dejaDansLeDossier = cle =>
  cle in Store.connus && JSON.stringify(JSON.parse(Store.connus[cle])) === JSON.stringify(Store.memoire[cle]);
/** Un effacement en cours : ce qu'il a déjà changé, et de quoi le remettre. */
class Effacement {
  /** @param {string} prenom @param {OptionsDEffacement} options */
  constructor(prenom, { depuis = "", enregistrerLaListe, suivre = () => {} }) {
    this.prenom = prenom;
    this.depuis = depuis;
    this.enregistrerLaListe = enregistrerLaListe;
    this.suivre = suivre;
    /** @type {Annulation[]} */
    this.annulations = [];
  }
  /** Retient de quoi défaire un changement (null : rien n'a changé). @param {string} lieu @param {(() => boolean)|null} remettre */
  noter(lieu, remettre) {
    if (remettre) this.annulations.push({ lieu, remettre });
  }
  /** Les fichiers de la classe (résultats, plan…) d'abord, puis ce qui s'écrit avec eux : le classeur Excel, resté ouvert dans Excel,
   *  est ce qui a le plus de chances d'échouer. */
  async lesFichiersDeLaClasse() {
    this.suivre("Fichiers de la classe…");
    for (const { lieu, changer } of PrenomsSuivis.sources)
      this.noter(lieu, changer(sansLePrenom(this.prenom), { effacement: true }));
    await attendreLEcriture(PrenomsSuivis.sources.map(({ cle }) => cle));
    for (const { apresEffacement } of PrenomsSuivis.sources)
      if (apresEffacement && !(await apresEffacement()))
        throw new EffacementImpossible(
          "Le classeur Excel des résultats n'a pas pu être réécrit. S'il est ouvert dans Excel, fermez-le."
        );
  }
  /** Les journées, une par une. @param {JourneeTrouvee[]} journees */
  async lesJournees(journees) {
    for (const [rang, { cle, date }] of journees.entries()) {
      this.suivre(`Journée ${rang + 1} sur ${journees.length}…`);
      if (!(await Store.lireCle(cle)))
        throw new EffacementImpossible(`Glacis n'arrive pas à lire ${nomDeLaJournee(cle)}.`);
      for (const { changer } of PrenomsSuivis.sections)
        this.noter(nomDeLaJournee(cle), changer(dateDuTexte(date), sansLePrenom(this.prenom)));
      await attendreLEcriture([cle]);
    }
  }
  /** Les copies faites quand deux postes ont écrit en même temps. @param {CopieSansLEleve[]} copies */
  async lesCopies(copies) {
    for (const { chemin, avant, apres } of copies) {
      this.annulations.push({ lieu: chemin, remettre: () => Store.ecrireSur(chemin, avant).then(() => true) });
      await Store.ecrireSur(chemin, apres).catch(() => {
        throw new EffacementImpossible(`Glacis n'arrive pas à écrire dans « ${chemin} ».`);
      });
    }
  }
  /** La liste des élèves : son prénom, ses dates, son niveau. Relue après chaque écriture : un autre poste a pu l'y remettre. */
  async laListe() {
    const sansLui = (/** @type {DonneesDesEleves} */ donnees) => {
      eleveEfface(donnees, this.prenom);
      return donnees;
    };
    for (let passage = 1; ; passage++) {
      const remettre = ecrireSiChange(() => Store.get("eleves"), sansLui, this.enregistrerLaListe);
      if (!remettre) return;
      this.noter("Élèves de la classe", remettre);
      if (passage > PASSAGES) throw new EffacementImpossible(UN_AUTRE_POSTE_ECRIT);
      await attendreLEcriture(["eleves"]);
    }
  }
  /** Efface tout, dans l'ordre. */
  async faire() {
    this.suivre("Lecture du dossier…");
    for (const { avant } of PrenomsSuivis.sources) await avant?.();
    if (eleves().includes(this.prenom))
      throw new EffacementImpossible(`« ${this.prenom} » est encore dans la classe : retirez d'abord cet élève.`);
    const copies = await copiesSansLEleve(this.prenom, this.depuis);
    let reste = await donneesDuPrenom(this.prenom, this.depuis);
    for (let passage = 1; passage === 1 || reste.lieux.length || reste.journees.length; passage++) {
      if (passage > PASSAGES) throw new EffacementImpossible(UN_AUTRE_POSTE_ECRIT);
      await this.lesFichiersDeLaClasse();
      await this.lesJournees(reste.journees);
      reste = await donneesDuPrenom(this.prenom, this.depuis);
    }
    await this.lesCopies(copies);
    await this.laListe();
  }
  /** Remet tout comme avant, en commençant par la fin, et dit où l'on en est, écrit pour l'enseignant. */
  async defaire() {
    const nonRemis = [];
    for (const { lieu, remettre } of this.annulations.reverse())
      if (!(await Promise.resolve(remettre()).catch(() => false))) nonRemis.push(lieu);
    await Store.vider();
    const aEcrire = [...Store.aReprendre].filter(cle => !dejaDansLeDossier(cle)).map(cle => Store.chemin(cle)),
      phrases = [];
    if (nonRemis.length) phrases.push(`Tout a été remis comme avant, sauf : ${[...new Set(nonRemis)].join(", ")}.`);
    if (aEcrire.length)
      phrases.push(
        `L'effacement est annulé, mais Glacis n'a pas pu tout remettre dans le dossier (${quelquesUns(aEcrire)}). ` +
          "Laissez Glacis ouvert : il le fera dès qu'il pourra y écrire."
      );
    return phrases.join(" ") || "Rien n'a été effacé : tout est comme avant.";
  }
}
/** Les premiers d'une liste, et combien d'autres. @param {string[]} noms */
const quelquesUns = noms => noms.slice(0, 3).join(", ") + (noms.length > 3 ? ` et ${noms.length - 3} autres` : "");
/** Efface un élève de toutes les données de Glacis : tout, ou rien. Un échec est une erreur EffacementImpossible, dont le message se
 *  montre à l'enseignant. @param {string} prenom @param {OptionsDEffacement} options */
async function effacerLesDonnees(prenom, options) {
  const effacement = new Effacement(prenom, options);
  try {
    await effacement.faire();
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "effacer un élève");
    const cause = erreur instanceof EffacementImpossible ? erreur.message : "Une erreur est survenue.";
    throw new EffacementImpossible(`${cause} ${await effacement.defaire()}`);
  }
}

export { donneesDuPrenom, effacerLesDonnees };
