/* Les documents qu'une séance cite par leur nom : reconnaître, dans le matériel et le déroulement, le nom d'un fichier du
   dossier « documents ».
   · nomDeDocumentCite(nom) : le nom de recherche d'un document cité ;
   · seRelieALaSeance(document, seance) : vrai si le texte de la séance parle de ce document.
   Couche : fonctions (journee/). Emploie texteDeRecherche (socle) ; employé par les documents liés à une séance (rapport.js).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : un fichier nommé d'un mot courant (« Problèmes ») se reliait à toute séance où ce mot paraissait. Un tel nom
     doit être cité comme un document ; un nom plus précis (« Lire v », « S12 ») ne se confond pas avec une phrase. */
import { texteDeRecherche } from "../coeur/temps.js";

/** Les fichiers qu'une séance peut citer, par leur extension. */
const EXTENSIONS = "pdf|docx|png|jpe?g|gif|webp|svg",
  EXTENSION_FINALE = new RegExp(String.raw`\.(${EXTENSIONS})\s*$`, "i"),
  /* un mot suivi de son extension, au milieu d'une phrase */
  MOT_AVEC_EXTENSION = new RegExp(String.raw`[^\s«»“”",;:()]+\.(?:${EXTENSIONS})(?![\p{L}\d])`, "giu"),
  ENTRE_GUILLEMETS = /«([^»]*)»|“([^”]*)”|"([^"]*)"/g,
  /* dans un nom de recherche (sans accent ni majuscule) : le mot qui annonce un document */
  ANNONCE_D_UN_DOCUMENT = /^(?:fiche|feuille|document|affiche|image|photo)s? /;

/** Le nom de recherche d'un document cité, sans les remarques entre parenthèses (« (capture à ajouter) ») ni l'extension.
 *  @param {string} nom @returns {string} */
const nomDeDocumentCite = nom => texteDeRecherche(nom.replace(/\([^)]*\)/g, "").replace(EXTENSION_FINALE, ""));

/** Vrai pour un nom d'un seul mot qui se lit aussi dans une phrase : des lettres seules, ou un nombre seul.
 *  @param {string} base un nom de recherche */
const estUnMotCourant = base => /^(?:[a-z]+|\d+)$/.test(base);

/** Les noms que la séance cite comme des documents : entre guillemets, avec leur extension, ou seuls dans la liste du
 *  matériel, annoncés ou non (« Fiche Problèmes »).
 *  @param {string} materiel @param {string} contenu @returns {string[]} des noms de recherche */
function nomsCites(materiel, contenu) {
  const texte = `${materiel}\n${contenu}`,
    entreGuillemets = [...texte.matchAll(ENTRE_GUILLEMETS)].map(
      ([, francais, anglais, droits]) => francais ?? anglais ?? droits
    ),
    avecExtension = texte.match(MOT_AVEC_EXTENSION) ?? [],
    duMateriel = materiel.split(/[·,;\n](?![^(\n]*\))/).map(nomDeDocumentCite);
  return [
    ...[...entreGuillemets, ...avecExtension].map(nomDeDocumentCite),
    ...duMateriel,
    ...duMateriel.map(nom => nom.replace(ANNONCE_D_UN_DOCUMENT, "")),
  ];
}

/** Vrai si une séance parle de ce document : son nom paraît dans le matériel ou le déroulement ; un mot courant doit y être
 *  cité comme un document. @param {{base: string}} document son nom de recherche
 *  @param {{materiel?: string|null, contenu?: string|null}} seance @returns {boolean} */
function seRelieALaSeance({ base }, seance) {
  const materiel = seance.materiel || "",
    contenu = seance.contenu || "";
  if (base.length < 3) return false;
  if (estUnMotCourant(base)) return nomsCites(materiel, contenu).includes(base);
  return ` ${texteDeRecherche(`${materiel} ${contenu}`)} `.includes(` ${base} `);
}

export { nomDeDocumentCite, seRelieALaSeance };
