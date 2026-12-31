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
import { POSES } from "../lecture/mots-choisis.js";
import { combienDeTeintes, genesDesCouleurs } from "./lecture-couleurs.js";
import { cleDuDocument, enChoix, motsChoisis, poseEnCours } from "./lecture-document-choix.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture-document-coloriage.js").DocumentAffiche} DocumentAffiche */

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

/** Le dernier document dont l'enseignant sait que ses ponts ne seront pas gardés. @type {?string} */
let documentPrevenu = null;

/** Prévient, quand l'enseignant pose des ponts, que son document n'en gardera pas ; une fois par document, car il change
 *  souvent de pose en choisissant son texte. Rien pour un PDF. @param {Lecture} lecture */
function prevenirPourLesPonts(lecture) {
  const { source, ponts } = lecture.reglages(),
    logiciel = LOGICIELS_SANS_PONT[/\.(docx|odt)$/i.exec(source?.nom ?? "")?.[1].toLowerCase() ?? ""],
    cle = cleDuDocument(source);
  if (!logiciel || !ponts || cle === documentPrevenu) return;
  documentPrevenu = cle;
  toast(
    `Les ponts arrondis se voient seulement à l'écran : ${logiciel} ne sait pas les garder. Dans la copie, chaque syllabe aura un trait droit.`,
    "warn",
    7000
  );
}

/** Ce que deviennent les ponts dans un document enregistré, ou rien. @param {string} extension @returns {string} */
function messageDesPonts(extension) {
  const logiciel = LOGICIELS_SANS_PONT[extension];
  if (!logiciel) return "";
  return (
    `Les ponts arrondis se voient seulement à l'écran : ${logiciel} ne sait pas les garder. Dans le document enregistré, ` +
    `chaque syllabe aura un trait droit de sa couleur, séparé du suivant par un petit vide, sauf sous un texte déjà ` +
    `souligné. Pour de vrais ponts, enregistrez d'abord votre document en PDF depuis ${logiciel}, puis ouvrez ce PDF ici.`
  );
}

/** Ce que la copie aura : des couleurs (ou leurs lettres en noir et blanc), des ponts, sur toute la fiche ou sur les mots
 *  choisis. @param {import("./lecture.js").ReglagesDeLecture} reglages */
function posesDeLaCopie(reglages) {
  const choisis = Object.values(motsChoisis(String(cleDuDocument(reglages.source)))).flatMap(mots =>
      Object.values(mots)
    ),
    // « muettes seules » ne pose rien quand les lettres muettes ne sont pas grisées
    poses = (enChoix() ? choisis : [poseEnCours(reglages)])
      .filter(nom => nom !== "muettes" || reglages.muettes)
      .map(nom => POSES[nom]);
  return {
    vide: !poses.length,
    couleurs: poses.some(({ couleurs }) => couleurs),
    ponts: poses.some(({ ponts }) => ponts),
  };
}

/** Ce qui gênera à l'impression en noir et blanc : des couleurs qui donnent le même gris, des lettres grasses qui poussent
 *  les autres, des lettres qui n'ont pu changer. @param {import("./lecture.js").ReglagesDeLecture} reglages
 *  @param {string} extension @param {boolean} ponts vrai si la copie en aura @param {number} [sansTrace] les lettres
 *  restées en noir ordinaire @returns {string[]} */
function genesDuNoirEtBlanc(reglages, extension, ponts, sansTrace = 0) {
  const messages = genesDesCouleurs(reglages),
    logiciel = LOGICIELS_SANS_PONT[extension],
    aTrois = combienDeTeintes(reglages) === 3;
  if (logiciel && reglages.impression === "noir")
    messages.push(
      `${aTrois ? "Une syllabe sur trois" : "Une syllabe sur deux"} est écrite sur un fond gris clair, d'une autre nuance dans une ` +
        "case déjà colorée. Ce fond remplace la couleur d'un coup de surligneur."
    );
  if (logiciel && reglages.impression === "noir" && aTrois)
    messages.push(
      `Les lettres grasses sont plus larges : dans ${logiciel}, un mot peut passer à la ligne suivante.` +
        (ponts ? "" : " Avec « noir, fond gris », la mise en page ne bouge pas.")
    );
  if (sansTrace)
    messages.push(
      `Lettres restées en noir ordinaire, car leur police ne peut être ni grasse ni creuse : ${sansTrace}.`
    );
  return messages;
}

/** Ce que l'enseignant doit savoir avant d'enregistrer. @param {Lecture} lecture @param {DocumentAffiche} affiche
 *  @returns {string[]} */
function avertissements(lecture, { extension, bilan }) {
  const reglages = lecture.reglages(),
    { illisibles = 0, sansPont = 0 } = bilan,
    copie = posesDeLaCopie(reglages),
    messages = copie.couleurs ? genesDuNoirEtBlanc(reglages, extension, copie.ponts, bilan.sansTrace) : [];
  if (copie.ponts) messages.unshift(messageDesPonts(extension));
  if (copie.vide)
    messages.unshift("Rien n'est encore colorié, ni souligné d'un pont : la copie sera pareille à l'original.");
  if (copie.ponts && LOGICIELS_SANS_PONT[extension])
    messages.push(
      `Les petits vides élargissent un peu les mots : ${LOGICIELS_SANS_PONT[extension]} peut en passer un à la ligne suivante ` +
        "quand une ligne est très pleine. Un mot ainsi séparé ne se trouve plus par une recherche, et le correcteur ne le relit pas."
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
    enNoir = lecture.reglages().impression === "noir",
    nom = affiche.nom.replace(/\.[^.]+$/, "") + (enNoir ? " - syllabes, noir et blanc" : " - syllabes"),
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
