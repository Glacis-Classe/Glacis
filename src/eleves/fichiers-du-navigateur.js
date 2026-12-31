/* Ce que ce navigateur garde hors du dossier de la classe et qui peut citer un élève, présenté comme des fichiers : de quoi y
   chercher un prénom comme dans le dossier.
   Couche : socle de ce dossier (eleves/). Emploie coeur/ (clés du navigateur, stockage) ; employé par prenom-dans-les-textes.js.
   Données : lit le stockage local et la base du navigateur ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : la fiche en cours de l'Atelier, une appli ouverte sans dossier, une donnée que le disque a refusée ne sont dans
     aucun fichier. Chacune prend ici le chemin qu'elle aurait dans le dossier : l'endroit se nomme alors de la même façon, et ce
     qui est aussi dans le dossier ne se montre pas deux fois. */
import { ClesDuNavigateur } from "../coeur/cles-du-navigateur.js";
import { PREFIXE_DES_CLES } from "../coeur/edition.js";
import { DossierRetenu, objetDuNavigateur } from "../coeur/stockage-navigateur.js";
import { Store } from "../coeur/stockage.js";

/** @typedef {import("./fichiers-du-dossier.js").FichierTrouve} FichierTrouve */

/** La fiche en cours de l'Atelier, dans la base du navigateur. */
const FICHE_EN_COURS = "atelier:brouillon";
/** Les noms de ce qui n'est jamais dans le dossier (les endroits : prenom-dans-les-textes.js, LIEUX). */
const CHEMIN_DE_LA_FICHE_EN_COURS = "atelier/fiche-en-cours.json",
  JOURNAL_DES_ERREURS = "journal-des-erreurs.json";
const DONNEE_DE_LA_CLASSE = PREFIXE_DES_CLES + ":",
  DONNEE_D_UNE_APPLI = PREFIXE_DES_CLES + "-appli:";

/** Le fichier qui contient cette donnée dans le dossier. @param {string} cle une clé de Store */
const cheminDe = cle => Store.chemin(cle) ?? `reglages/${cle}.json`;
/** Une donnée en JSON, où un texte qui en contient une autre est déplié (la fiche en cours garde ainsi ce qu'elle disait à son
 *  dernier enregistrement), et sans les images. @param {unknown} donnee */
const enJson = donnee =>
  JSON.stringify(donnee, (_, valeur) => {
    if (typeof valeur !== "string") return valeur;
    if (valeur.startsWith("data:")) return undefined;
    return /^[{[]/.test(valeur) ? (donneeDuTexte(valeur) ?? valeur) : valeur;
  }) ?? "null";
/** Un texte JSON, lu ; null s'il n'en est pas un. @param {string} texte @returns {unknown} */
function donneeDuTexte(texte) {
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}
/** Un fichier fait d'un texte ou d'un document. @param {string} chemin @param {string|Blob} contenu @returns {FichierTrouve} */
const fichier = (chemin, contenu) => ({ chemin, ici: true, lire: async () => new Blob([contenu]) });

/** Une clé du stockage local, en fichiers. @param {string} cle @returns {FichierTrouve[]} */
function fichiersDUneCleLocale(cle) {
  const texte = localStorage.getItem(cle) ?? "";
  if (cle.startsWith(DONNEE_D_UNE_APPLI)) {
    const [appli, ...chemin] = cle.slice(DONNEE_D_UNE_APPLI.length).split(":");
    return [fichier(`Applis/${appli}/donnees/${chemin.join(":")}`, texte)];
  }
  if (cle === PREFIXE_DES_CLES + "-departs")
    return Object.entries(objetDuNavigateur(cle)).map(([donnee, depart]) => fichier(cheminDe(donnee), enJson(depart)));
  const donnee = donneeDuTexte(texte);
  let chemin = cle.includes("-erreurs") ? JOURNAL_DES_ERREURS : cle + ".json";
  if (cle.startsWith(DONNEE_DE_LA_CLASSE)) chemin = cheminDe(cle.slice(DONNEE_DE_LA_CLASSE.length));
  return [donnee === null ? fichier(chemin.replace(/json$/, "txt"), texte) : fichier(chemin, enJson(donnee))];
}
/** L'extension d'une image ou d'un document gardé tel quel (« .png »). @param {Blob} blob */
const extensionDe = blob =>
  /\.\w+$/.exec(/** @type {Partial<File>} */ (blob).name ?? "")?.[0] ?? "." + (blob.type.split("/")[1] || "png");
/** Le chemin qu'une valeur de la base aurait dans le dossier. @param {string} cle @param {unknown} valeur */
function cheminDansLeDossier(cle, valeur) {
  if (cle === FICHE_EN_COURS) return CHEMIN_DE_LA_FICHE_EN_COURS;
  if (cle.startsWith("notice-")) return "reglages/notice-remplacant.docx";
  if (valeur instanceof Blob) return `reglages/outils/${cle.replace(/^outil-/, "")}${extensionDe(valeur)}`;
  return cheminDe(cle.slice(cle.indexOf(":") + 1));
}
/** Une valeur de la base, en fichier ; aucun si elle a été vidée. @param {string} cle @returns {Promise<FichierTrouve[]>} */
async function fichiersDUneCleDeLaBase(cle) {
  const valeur = await DossierRetenu.get(cle);
  if (DossierRetenu.illisible(cle)) throw new Error("La base du navigateur ne se lit pas.");
  if (valeur == null) return [];
  return [fichier(cheminDansLeDossier(cle, valeur), valeur instanceof Blob ? valeur : enJson(valeur))];
}
/** Tout ce que ce navigateur garde et qui peut citer un élève. Si sa base ne se lit pas, la fiche en cours de l'Atelier est
 *  rendue comme un fichier illisible : la recherche le dira. @returns {Promise<FichierTrouve[]>} */
async function fichiersDuNavigateur() {
  const trouves = ClesDuNavigateur.locales().flatMap(fichiersDUneCleLocale);
  try {
    for (const cle of await ClesDuNavigateur.deLaBase()) trouves.push(...(await fichiersDUneCleDeLaBase(cle)));
  } catch (erreur) {
    trouves.push({ chemin: CHEMIN_DE_LA_FICHE_EN_COURS, ici: true, lire: () => Promise.reject(erreur) });
  }
  return trouves;
}

export { fichiersDuNavigateur };
