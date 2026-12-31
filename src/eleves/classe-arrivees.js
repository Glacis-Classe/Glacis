/* Les arrivées dans la classe : ajouter un élève, coller toute une liste. Un prénom déjà connu est demandé avant d'entrer
   (meme-eleve.js) ; deux élèves du même prénom dans une liste collée ne se confondent pas.
   Couche : fonctions (eleves/), partie du panneau de classe.js. Emploie coeur/ (dialogues, messages), classe-donnees.js (ce que
     chaque arrivée change), meme-eleve.js, prenoms-suivis.js et effacement.js (ce qui porte encore un prénom).
   Données : aucune à lui ; écrit la liste des élèves par les gestes que classe.js lui donne.
   Accroches : aucune.
   Pourquoi ainsi : quand un nouvel élève porte un prénom connu, les données de l'autre changent de nom AVANT son arrivée. Si ce
     changement échoue, l'élève n'entre pas : il recevrait ce qui reste de l'autre. */
import { DialogueProtege, garderLeTexte } from "../coeur/dialogue-protege.js";
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { eleveAjoute, eleveMisAPart, eleveReintegre, listeRemplacee, prenomsDuTexteColle } from "./classe-donnees.js";
import { donneesDuPrenom } from "./effacement.js";
import { anciens, eleves } from "./eleves-et-appel.js";
import { demanderSiMemeEleve, prenomsDejaConnus } from "./meme-eleve.js";
import { memePrenom, prenomSimplifie, PrenomsSuivis } from "./prenoms-suivis.js";

/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */
/** @typedef {import("./meme-eleve.js").PrenomConnu} PrenomConnu */
/** Ce que classe.js donne : changer la liste sans redessiner, puis tout redessiner.
 *  @typedef {{changer: (modification: (donnees: DonneesDesEleves) => void) => void, redessiner: () => void}} GestesDeLaListe */

/** Vrai si Glacis peut encore lire des données à ce prénom, ou s'il n'arrive pas à le savoir. Un jour abîmé ne compte pas : personne
 *  n'en recevra rien, et il empêcherait pour toujours d'ajouter l'élève. @param {string} prenom */
async function resteDesDonnees(prenom) {
  const donnees = await donneesDuPrenom(prenom).catch(() => null);
  return !donnees || donnees.lieux.length + donnees.journees.length > 0;
}
/** Donne un nom à part à chaque élève dont un nouveau prend le prénom ; faux dès que l'un d'eux n'a pas pu changer partout.
 *  @param {PrenomConnu[]} connus @param {string} entree celle du nouvel élève, AAAA-MM-JJ @param {GestesDeLaListe} gestes */
async function mettreAPart(connus, entree, { changer, redessiner }) {
  for (const { connu, distinct } of connus) {
    const enPanne = await PrenomsSuivis.renommer(connu, distinct, {
      depuis: "", // tous les jours : aucun ne peut être au nouvel élève
      changerLaListe: () => changer(donnees => eleveMisAPart(donnees, connu, distinct, entree)),
      redessiner,
    });
    if (!enPanne.size || !(await resteDesDonnees(connu))) continue;
    toast(
      `Les données de l'autre « ${connu} » n'ont pas pu être mises à part (${[...enPanne].join(", ")}) : le nouvel élève n'est pas ajouté. Réessayez.`,
      "warn",
      12000
    );
    return false;
  }
  return true;
}
/** Demande si les prénoms connus sont les mêmes élèves, et met à part les autres. Rend le prénom à écrire pour chaque arrivant : celui
 *  des données pour un élève qui revient ; null si l'on renonce. @param {string[]} prenoms @param {string} entree
 *  @param {GestesDeLaListe} gestes @returns {Promise<string[]|null>} */
async function prenomsAEcrire(prenoms, entree, gestes) {
  const connus = await prenomsDejaConnus(prenoms, entree),
    memes = await demanderSiMemeEleve(connus);
  if (!memes) return null;
  const autres = connus.filter(({ connu }) => !memes.has(connu));
  if (!(await mettreAPart(autres, entree, gestes))) return null;
  return prenoms.map(
    prenom => connus.find(connu => connu.prenom === prenom && memes.has(connu.connu))?.connu ?? prenom
  );
}

/** Ajoute un élève à la classe ; vrai s'il y est. @param {string} prenom @param {string} entree AAAA-MM-JJ
 *  @param {GestesDeLaListe} gestes */
async function ajouterUnEleve(prenom, entree, gestes) {
  if (eleves().some(eleve => memePrenom(eleve, prenom))) {
    toast(`« ${prenom} » est déjà dans la liste.`, "warn");
    return false;
  }
  const ecrits = await prenomsAEcrire([prenom], entree, gestes);
  if (!ecrits) return false;
  const [ecrit] = ecrits;
  gestes.changer(donnees =>
    anciens().includes(ecrit) ? eleveReintegre(donnees, ecrit) : eleveAjoute(donnees, ecrit, entree)
  );
  gestes.redessiner();
  return true;
}

/** Vrai si cette liste est celle d'une autre classe : la moitié des élèves au moins s'en va, et d'autres arrivent. Un prénom des deux
 *  listes peut alors être celui de deux élèves. @param {string[]} prenoms */
function estUneAutreClasse(prenoms) {
  const ici = new Set(eleves().map(prenomSimplifie)),
    gardes = prenoms.filter(prenom => ici.has(prenomSimplifie(prenom))).length;
  return gardes > 0 && gardes < prenoms.length && (ici.size - gardes) * 2 >= ici.size;
}
/* le nom de cette liste, quand le verrou l'arrête en route et qu'elle est rendue après le code */
const NOUVELLE_LISTE = "Liste des élèves";
/* sous « Remplacer toute la liste » */
const AIDE_DE_LA_LISTE_COLLEE =
  "Un prénom par ligne, dans l'ordre du cahier d'appel (copier-coller depuis un tableur possible). " +
  "Les élèves absents de la nouvelle liste sont retirés ; leur historique est conservé.";
/** L'alerte des prénoms écrits deux fois. @param {string[]} doublons */
const alerteDesDoublons = doublons =>
  html`<b>Écrit deux fois : ${doublons.map(prenom => `« ${prenom} »`).join(", ")}.</b> Glacis reconnaît un élève à son
    prénom : ajoutez l'initiale du nom (Emma B., Emma T.), ou retirez la ligne en trop.`;
/** Demande la liste ; un prénom écrit deux fois la redemande, sans perdre le texte. @param {string} valeur
 *  @returns {Promise<string[]|null>} */
async function demanderLaListe(valeur) {
  let texte = valeur,
    /** @type {string} */
    alerte = "";
  for (;;) {
    const reponse = await DialogueProtege.saisir({
      titre: NOUVELLE_LISTE,
      multi: true,
      ok: "Remplacer la liste",
      valeur: texte,
      aide: alerte || AIDE_DE_LA_LISTE_COLLEE,
      dejaTape: !!alerte,
    });
    if (reponse === null) return null;
    const { prenoms, doublons } = prenomsDuTexteColle(reponse);
    if (!doublons.length) return prenoms;
    texte = reponse;
    alerte = alerteDesDoublons(doublons);
  }
}
/** Remplace toute la liste des élèves par celle qu'on colle : les absents de la nouvelle liste deviennent anciens élèves.
 *  @param {GestesDeLaListe} gestes */
async function remplacerLaListe(gestes) {
  const prenoms = await demanderLaListe(eleves().join("\n"));
  if (!prenoms) return;
  if (!prenoms.length) return toast("La liste est vide : rien n'a été changé.", "warn");
  const aujourdhui = texteDeLaDate(maintenant()),
    aDemander = estUneAutreClasse(prenoms) ? prenoms : prenoms.filter(prenom => !eleves().includes(prenom)),
    ecrits = await prenomsAEcrire(aDemander, aujourdhui, gestes);
  if (!ecrits) return garderLeTexte(NOUVELLE_LISTE, prenoms.join("\n"));
  const ecritDe = new Map(aDemander.map((prenom, rang) => [prenom, ecrits[rang]]));
  gestes.changer(donnees =>
    listeRemplacee(
      donnees,
      prenoms.map(prenom => ecritDe.get(prenom) ?? prenom),
      aujourdhui
    )
  );
  gestes.redessiner();
}

export { ajouterUnEleve, remplacerLaListe };
