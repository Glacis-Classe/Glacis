/* Tableau « Lecture », vue « Document » : enregistrer le document colorié, et dire avant ce qui changera.
   Couche : fonctions (tableaux/) ; reçoit l'objet Lecture (tableaux/lecture.js) en premier argument.
   Données : écrit un fichier neuf dans le dossier « documents » de la classe (par Store.sousDossier), à côté de
     l'original ; ne remplace jamais un fichier.
   Accroches : aucune.
   Pourquoi ainsi : Word et LibreOffice ne savent pas garder un pont arrondi. L'enseignant le lit au moment où il coche
     « ponts », puis avant d'enregistrer : il ne le découvre pas une fois le document imprimé. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { genesDesCouleurs } from "./lecture-couleurs.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture-document.js").DocumentAffiche} DocumentAffiche */

/** Le type de chaque sorte de document. @type {Readonly<Record<string, string>>} */
const TYPES_DE_DOCUMENT = Object.freeze({
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  odt: "application/vnd.oasis.opendocument.text",
});
/** Le logiciel d'une sorte de document qui ne sait pas garder les ponts. @type {Readonly<Record<string, string>>} */
const LOGICIELS_SANS_PONT = Object.freeze({ docx: "Word", odt: "LibreOffice" });
/** Combien d'essais pour trouver un nom de fichier libre. */
const NOMS_ESSAYES = 200;

/** Prévient, quand l'enseignant coche « ponts », que son document n'en gardera pas ; rien pour un PDF.
 *  @param {Lecture} lecture */
function prevenirPourLesPonts(lecture) {
  const extension = String(lecture.reglages().source?.nom ?? "").match(/\.(docx|odt)$/i)?.[1] ?? "",
    message = messageDesPonts(extension.toLowerCase());
  if (message && lecture.reglages().ponts) toast(message, "warn", 12000);
}

/** Ce que deviennent les ponts dans un document enregistré, ou rien. @param {string} extension @returns {string} */
function messageDesPonts(extension) {
  const logiciel = LOGICIELS_SANS_PONT[extension];
  if (!logiciel) return "";
  return (
    `Les ponts arrondis se voient seulement à l'écran : ${logiciel} ne sait pas les garder. Dans le document enregistré, ` +
    `chaque syllabe aura un trait droit de sa couleur. Pour de vrais ponts, enregistrez d'abord votre document en PDF ` +
    `depuis ${logiciel}, puis ouvrez ce PDF ici.`
  );
}

/** Ce que l'enseignant doit savoir avant d'enregistrer. @param {Lecture} lecture @param {DocumentAffiche} affiche
 *  @returns {string[]} */
function avertissements(lecture, { extension, bilan }) {
  const reglages = lecture.reglages(),
    { illisibles = 0, sansPont = 0 } = bilan,
    messages = genesDesCouleurs(reglages);
  if (reglages.ponts) messages.unshift(messageDesPonts(extension));
  if (reglages.ponts && extension === "odt")
    messages.push(
      "Avec les traits, LibreOffice peut passer un mot à la ligne suivante quand une ligne est très pleine."
    );
  if (LOGICIELS_SANS_PONT[extension])
    messages.push(
      `L'aperçu de Glacis est approximatif ; le document enregistré garde sa mise en page dans ${LOGICIELS_SANS_PONT[extension]}.`
    );
  if (illisibles)
    messages.push(
      `Signes que Glacis n'a pas pu lire : ${illisibles}. Leurs mots sont restés comme ils étaient, à vérifier.`
    );
  if (sansPont) messages.push(`Syllabes sans pont, coupées par la fin d'une ligne : ${sansPont}.`);
  return messages.filter(Boolean);
}

/** Ouvre la fenêtre d'enregistrement, puis télécharge le document ou le range dans le dossier de la classe.
 *  @param {Lecture} lecture @param {?DocumentAffiche} affiche le document à l'écran
 *  @param {() => Promise<{octets: Uint8Array}>} colorier refait le document à enregistrer */
async function enregistrerLeDocument(lecture, affiche, colorier) {
  if (!affiche) return toast("Le document n'est pas encore colorié : attendez qu'il s'affiche.", "warn");
  const { source } = lecture.reglages(),
    nom = affiche.nom.replace(/\.[^.]+$/, "") + " - syllabes",
    dossier = ["documents", ...(source?.chemin ?? [])],
    messages = avertissements(lecture, affiche);
  const choix = await Dialogue.ouvrir(
    html`<h3>Enregistrer le document colorié</h3>
      <p>Une copie est faite : <b>${nom}.${affiche.extension}</b>. L'original ne change pas.</p>
      ${messages.length > 0 && html`<ul class="lectureAvertissements">${messages.map(message => html`<li>${message}</li>`)}</ul>`}
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><span style="flex:1"></span>${
        Store.dir &&
        !Store.dir.lectureSeule &&
        html`<button class="btn" id="lectureRanger">${svg("dossier", "iconeSvg iconeDansTexte")}Ranger dans « ${dossier.join("/")} »</button>`
      }<button class="btn actionPrincipale" id="lectureTelecharger">${svg("enregistrer", "iconeSvg iconeDansTexte")}Télécharger</button></div>`,
    (
      /** @type {HTMLElement} */ dialogue,
      /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<"ranger" | "telecharger">} */ fermer
    ) => {
      elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
      elementExige("#lectureTelecharger", dialogue).onclick = () => fermer("telecharger");
      $("#lectureRanger", dialogue)?.addEventListener("click", () => fermer("ranger"));
    }
  );
  if (!choix) return;
  try {
    const { octets } = await colorier(),
      fichier = new Blob([/** @type {BlobPart} */ (octets)], { type: TYPES_DE_DOCUMENT[affiche.extension] });
    if (choix === "telecharger") telechargerFichier(fichier, `${nom}.${affiche.extension}`);
    else await rangerLeDocument(dossier, nom, affiche.extension, fichier);
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "lecture : document colorié non enregistré");
    toast(`Document non enregistré : ${/** @type {Error} */ (erreur).message}`, "warn");
  }
}

/** Écrit le document dans le dossier de la classe, sous un nom encore libre, et le dit.
 *  @param {string[]} chemin @param {string} nom @param {string} extension @param {Blob} fichier */
async function rangerLeDocument(chemin, nom, extension, fichier) {
  const dossier = await Store.sousDossier(chemin, true),
    /** @type {Set<string>} */
    pris = new Set();
  for await (const [existant] of dossier.entries()) pris.add(existant.toLowerCase());
  const libre = Array.from({ length: NOMS_ESSAYES }, (_, rang) =>
    rang ? `${nom} (${rang + 1}).${extension}` : `${nom}.${extension}`
  ).find(essai => !pris.has(essai.toLowerCase()));
  if (!libre) throw new Error("trop de copies du même nom dans le dossier");
  const ecriture = await (await dossier.getFileHandle(libre, { create: true })).createWritable();
  await ecriture.write(fichier);
  await ecriture.close();
  await Dialogue.ouvrir(
    html`<p>Le document est rangé : <b>${chemin.join("/")}/${libre}</b></p>
      <div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>D'accord</button></div>`,
    (dialogue, fermer) => {
      const bouton = elementExige("[data-ok]", dialogue);
      bouton.onclick = () => fermer(null);
      bouton.focus();
    }
  );
}

export { prevenirPourLesPonts, enregistrerLeDocument };
