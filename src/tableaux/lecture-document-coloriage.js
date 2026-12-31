/* Tableau « Lecture », vue « Document » : colorier le document choisi, selon les réglages du tableau et le texte choisi.
   Couche : fonctions (tableaux/) ; colorie par lecture/ (pdf-colorier.js, word-colorier.js, odt-colorier.js) ; reçoit
     l'objet Lecture (tableaux/lecture.js) en premier argument.
   Données : lit le document (par lecture.fichierSource) et les réglages du tableau Lecture ; n'écrit rien.
   Accroches : aucune ; employé par lecture-document.js.
   Pourquoi ainsi : l'aperçu et le fichier à garder passent par la même fonction : ce qui est montré est ce qui sera
     imprimé. Seuls les ponts changent : un PDF les garde ; Word et LibreOffice ne savent faire que des traits droits, et
     l'aperçu les dessine par-dessus la feuille. Le fichier est relu à chaque fois : l'enseignant peut l'avoir modifié
     entre-temps, et les mots choisis y auraient changé de place. */
import { Empreinte } from "../coeur/empreinte.js";
import { toast } from "../coeur/messages.js";
import { colorierOdt } from "../lecture/odt-colorier.js";
import { colorierPdf } from "../lecture/pdf-colorier.js";
import { colorierWord } from "../lecture/word-colorier.js";
import { encresDuDocument } from "./lecture-couleurs.js";
import { cleDuDocument, enChoix, motsChoisis, oublierSiLeFichierAChange } from "./lecture-document-choix.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("../lecture/document-colorie.js").BilanDuDocument} BilanDuDocument */
/** @typedef {import("../lecture/pdf-colorier.js").BilanDuColoriage} BilanDuColoriage */
/** @typedef {import("../lecture/pdf-mots.js").ZoneDuPdf} ZoneDuPdf */
/** Ce que le coloriage d'un document a fait ; ce qui ne concerne que les PDF manque aux autres.
 *  @typedef {Omit<BilanDuDocument, "mots"> & Partial<Omit<BilanDuColoriage, "mots">>
 *    & {mots: import("../lecture/mots-choisis.js").MotDuDocument[]}} BilanDuDocumentLu */
/** Le document colorié à l'écran : son nom, sa sorte (« pdf », « docx » ou « odt »), l'empreinte du fichier d'origine
 *  (vide si toute la fiche est coloriée), son bilan.
 *  @typedef {{nom: string, extension: string, empreinte: string, bilan: BilanDuDocumentLu}} DocumentAffiche */
/** Ce qu'il ne faut pas colorier : des rectangles d'un PDF, des paragraphes d'un autre document.
 *  @typedef {{zones: ZoneDuPdf[], paragraphes: number[]}} PartiesEpargnees */
/** Un document colorié : ses octets, et pour un PDF la place de ses mots.
 *  @typedef {{octets: Uint8Array, affiche: DocumentAffiche, motsDuPdf: import("../lecture/pdf-mots.js").MotDuPdf[]}} DocumentColorie */

/** Les sortes de documents que Glacis sait colorier. */
const DOCUMENT_COLORIABLE = /\.(pdf|docx|odt)$/i;

/** Les couleurs, le découpage et les mots à colorier, pour le coloriage. Quand l'enseignant choisit son texte, chaque mot
 *  porte sa pose : les couleurs et les ponts sont toujours calculés, et ne restent que sur ces mots.
 *  @param {Lecture} lecture */
function couleursDemandees(lecture) {
  const reglages = lecture.reglages(),
    { syllabes, muettes, ponts } = encresDuDocument(reglages),
    auChoix = enChoix();
  return {
    syllabes: auChoix || reglages.couleurs ? syllabes : [],
    encreDesPonts: ponts,
    muette: reglages.muettes ? muettes : null,
    eFinal: reglages.eFinal,
    oral: reglages.mode === "orales",
    blocs: reglages.blocs,
    corrections: lecture.corrections(),
    ponts: auChoix || reglages.ponts,
    choisis: auChoix ? motsChoisis(String(cleDuDocument(reglages.source))) : null,
  };
}

/** L'empreinte du fichier où l'enseignant choisit son texte. Si le fichier a changé, les mots choisis désigneraient
 *  d'autres mots : ils sont oubliés, et rien n'est enregistré à son insu. @param {Lecture} lecture
 *  @param {ArrayBuffer} octets @param {boolean} enregistrer @returns {Promise<string>} */
async function empreinteDuFichier(lecture, octets, enregistrer) {
  if (!enChoix()) return "";
  const empreinte = await Empreinte.sha256(octets);
  if (!oublierSiLeFichierAChange(String(cleDuDocument(lecture.reglages().source)), empreinte)) return empreinte;
  if (!enregistrer) {
    toast("Ce document a changé depuis vos choix : ils ont été retirés. Choisissez de nouveau votre texte.", "warn");
    return empreinte;
  }
  lecture.rafraichir();
  throw new Error("il a changé depuis vos choix. Le voici de nouveau : choisissez votre texte, puis enregistrez.");
}

/** Colorie le document choisi. @param {Lecture} lecture @param {PartiesEpargnees} epargnees
 *  @param {boolean} enregistrer vrai pour le fichier à garder, où les ponts d'un document Word ou LibreOffice deviennent
 *    des traits ; l'aperçu, lui, les dessine @returns {Promise<DocumentColorie>} */
async function colorierLeDocument(lecture, epargnees, enregistrer) {
  const { source } = lecture.reglages(),
    fichier = source && (await lecture.fichierSource(source));
  if (!source || !fichier) throw new Error("fichier introuvable : rouvrez-le avec « Document… »");
  const nom = source.nom ?? fichier.name,
    extension = String(DOCUMENT_COLORIABLE.exec(nom)?.[1]).toLowerCase(),
    octets = await fichier.arrayBuffer(),
    empreinte = await empreinteDuFichier(lecture, octets, enregistrer),
    { ponts, ...couleurs } = couleursDemandees(lecture),
    { zones, paragraphes } = enChoix() ? { zones: [], paragraphes: [] } : epargnees;
  if (extension === "pdf") {
    const { octets: colories, bilan } = await colorierPdf(new Uint8Array(octets), {
      ...couleurs,
      ponts,
      epargnes: zones,
    });
    return { octets: colories, affiche: { nom, extension, empreinte, bilan }, motsDuPdf: bilan.mots };
  }
  const colorier = extension === "odt" ? colorierOdt : colorierWord,
    resultat = await colorier(octets, { ...couleurs, traits: ponts && enregistrer, epargnes: paragraphes });
  return { octets: resultat.octets, affiche: { nom, extension, empreinte, bilan: resultat.bilan }, motsDuPdf: [] };
}

export { DOCUMENT_COLORIABLE, couleursDemandees, colorierLeDocument };
