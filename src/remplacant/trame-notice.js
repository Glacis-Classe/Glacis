/* La trame de la notice : un document Word à remplir, avec les rubriques dont un remplaçant a besoin. L'enseignant la complète
   dans Word, puis l'importe dans les Réglages : elle devient la notice de la classe.
   Couche : fonctions (remplacant/). Emploie le socle (fichiers-word.js, téléchargement), les morceaux Word du cahier journal
     (journee/cahier-journal-word.js) et l'emploi du temps ; employé par reglages-remplacant.js.
   Données : lit la liste des élèves (leur nombre) et l'emploi du temps (les horaires) ; n'écrit rien dans le dossier.
   Accroches : aucune.
   Pourquoi ainsi : une page blanche ne se remplit pas. Chaque titre est de niveau 1, comme l'attend la lecture d'une notice
     (notice.js), et la partie santé porte le mot « PAI » : Glacis la replie et la dit confidentielle. */
import { paquetWord, W_NS } from "../coeur/fichiers-word.js";
import { toast } from "../coeur/messages.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { heureTexte, maintenant } from "../coeur/temps.js";
import { eleves, nomClasse } from "../eleves/eleves-et-appel.js";
import { CahierJournalWord } from "../journee/cahier-journal-word.js";
import { prochainJourDeClasse } from "../journee/edt-modele.js";
import { horaires } from "./arrivee.js";

/** Le nom du fichier proposé. */
const NOM_DE_LA_TRAME = "Notice du remplaçant.docx";
/** Les largeurs du tableau des PAI : élève, geste, trousse (vingtièmes de point, 170 mm en tout). */
const LARGEURS_DES_PAI = [2400, 4400, 2840];
const LIGNES_DES_PAI = 4;

/** Une rubrique de la notice : son titre, une aide pour la remplir, ses lignes.
 *  @typedef {{titre: string, aide: string, lignes: string[]}} Rubrique */

/** Les deux premières rubriques : Glacis y remplit ce qu'il sait. @returns {Rubrique[]} */
function rubriquesConnues() {
  const jour = prochainJourDeClasse(maintenant()),
    { debut, fin } = jour ? horaires(jour) : { debut: null, fin: null };
  return [
    {
      titre: "La classe",
      aide: "",
      lignes: [
        `Classe : ${nomClasse()}`,
        `Nombre d'élèves : ${eleves().length || ""}`,
        "Direction, téléphone :",
        "Collègue à qui demander de l'aide :",
      ],
    },
    {
      titre: "Horaires et services",
      aide: "Ce que l'on ne devine pas en arrivant.",
      lignes: [
        `Accueil des élèves : ${debut ? heureTexte(debut) : ""}`,
        `Sortie : ${fin ? heureTexte(fin) : ""}`,
        "Mes surveillances (jours, heures, lieu) :",
        "Cantine, étude, bus :",
        "Sortie des élèves : par quelle porte, avec qui :",
      ],
    },
  ];
}
/** Les rubriques que seul l'enseignant peut remplir. @type {ReadonlyArray<Rubrique>} */
const RUBRIQUES_A_REMPLIR = Object.freeze([
  {
    titre: "Matériel et lieux",
    aide: "",
    lignes: [
      "Registre d'appel :",
      "Clés :",
      "Photocopieur :",
      "Vidéoprojecteur et ordinateur :",
      "Cahiers et manuels :",
      "Matériel de mathématiques et de sport :",
    ],
  },
  {
    titre: "Habitudes de la classe",
    aide: "Ce qui rassure les élèves quand vous n'êtes pas là.",
    lignes: [
      "Pour obtenir le silence :",
      "Pour aller aux toilettes :",
      "Métiers et responsabilités :",
      "Quand un élève a fini son travail :",
      "Ce qui calme la classe :",
    ],
  },
]);
/** Un titre de niveau 1. @param {string} texte */
const titreXml = texte => `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>${CahierJournalWord.run(texte)}</w:p>`;
/** L'aide d'une rubrique, en gris et en italique. @param {string} texte */
const aideXml = texte =>
  texte ? CahierJournalWord.paragraphe(texte, { i: 1, couleur: "5A6470", espaceApres: 80 }) : "";
/** @param {Rubrique} rubrique */
const rubriqueXml = ({ titre, aide, lignes }) =>
  titreXml(titre) +
  aideXml(aide) +
  lignes.map(ligne => CahierJournalWord.paragraphe(ligne, { espaceApres: 120 })).join("");
/** La partie santé : ce qu'il faut savoir, et rien de plus. */
function santeXml() {
  const cellules = LARGEURS_DES_PAI.map(largeur => CahierJournalWord.cell(largeur, "")).join(""),
    ligne = `<w:tr><w:trPr><w:trHeight w:val="700" w:hRule="atLeast"/></w:trPr>${cellules}</w:tr>`,
    titres = ["Élève", "Ce qu'il faut faire", "Où est la trousse"];
  return (
    titreXml("PAI et santé (confidentiel)") +
    aideXml(
      "Seulement l'utile : le prénom, le geste, la trousse. Le document PAI complet reste à sa place, avec les autres. " +
        "Aucun PAI cette année ? Écrivez-le : le remplaçant n'aura pas à chercher."
    ) +
    CahierJournalWord.debutDuTableau(LARGEURS_DES_PAI, titres) +
    ligne.repeat(LIGNES_DES_PAI) +
    "</w:tbl>" +
    CahierJournalWord.paragraphe("En cas d'urgence : le 15 ou le 112, puis la direction.", {
      gras: 1,
      espaceAvant: 160,
    })
  );
}
/** La trame, au format Word (A4 portrait). @returns {Blob} */
function trameDeLaNotice() {
  const entete = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    corps = [...rubriquesConnues(), ...RUBRIQUES_A_REMPLIR].map(rubriqueXml).join("") + santeXml(),
    page =
      `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>` +
      `<w:pgMar w:top="900" w:right="1130" w:bottom="900" w:left="1130" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>`,
    police = `<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/>`;
  return paquetWord({
    documentXml: `${entete}<w:document xmlns:w="${W_NS}"><w:body>${corps}${page}</w:body></w:document>`,
    stylesXml:
      `${entete}<w:styles xmlns:w="${W_NS}"><w:docDefaults><w:rPrDefault><w:rPr>${police}<w:sz w:val="24"/>` +
      `<w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault></w:docDefaults>` +
      `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>` +
      `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/>` +
      `<w:pPr><w:keepNext/><w:spacing w:before="320" w:after="100"/><w:outlineLvl w:val="0"/></w:pPr>` +
      `<w:rPr><w:b/><w:color w:val="2F4FA8"/><w:sz w:val="32"/></w:rPr></w:style></w:styles>`,
  });
}
/** Télécharge la trame et dit quoi en faire. */
function telechargerLaTrame() {
  telechargerFichier(trameDeLaNotice(), NOM_DE_LA_TRAME);
  toast(
    `« ${NOM_DE_LA_TRAME} » téléchargé. Une fois rempli, importez-le ici : il devient la notice de la classe.`,
    "",
    9000
  );
}

export { telechargerLaTrame };
