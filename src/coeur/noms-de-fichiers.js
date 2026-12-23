/* Noms de fichiers sûrs : la seule fonction qui nettoie un nom avant d'écrire ou de proposer un fichier.
   Couche : socle (coeur/). N'emploie aucun autre module ; employée par les séances enregistrées des tableaux
     (tableaux/pages-enregistrees.js), les collections de thèmes (themes/themes-dossier.js, themes/themes-importes.js),
     la sortie Word de l'Atelier (atelier/atelier-word.js), le dossier d'une appli ajoutée (applis/applis-reglages.js)
     et l'export PDF (documents/export-pdf.js).
   Données : aucune ; un texte en entrée, un texte en sortie.
   Accroches : aucune.
   Pourquoi ainsi : six modules recopiaient chacun leur nettoyage, et l'un d'eux oubliait une branche (un fichier de
     thèmes sans « .json » gardait ses caractères interdits). Ici, une seule règle : les caractères que Windows
     refuse dans un nom (\ / : * ? " < > |) et les caractères de contrôle sont remplacés, un nom vide devient le nom de
     secours, les espaces de bord sont retirés. Le remplacement se choisit à l'appel (« - » par défaut) : il reste celui
     que chaque module employait, pour ne pas changer le nom d'un fichier déjà enregistré. */

/** Les caractères interdits dans un nom de fichier, une suite comptant pour un seul. */
const CARACTERES_INTERDITS = /[\\/:*?"<>|\x00-\x1f]+/g;

/** Un nom de fichier sûr : caractères interdits remplacés, espaces de bord retirés, le secours si rien ne reste.
 *  @param {unknown} nom le nom proposé (tout autre type que du texte est écrit en texte ; vide si absent)
 *  @param {string} secours le nom rendu quand il ne reste rien
 *  @param {string} [remplacement] ce qui remplace chaque suite de caractères interdits (« - » par défaut)
 *  @returns {string} */
function nomDeFichierSur(nom, secours, remplacement = "-") {
  const texte = nom === null || nom === undefined ? "" : String(nom);
  // les espaces de bord partent d'abord (une tabulation en bout de nom n'est pas un caractère à remplacer), puis encore après
  return texte.trim().replace(CARACTERES_INTERDITS, remplacement).trim() || secours;
}

export { nomDeFichierSur };
