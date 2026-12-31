// couvre: remplacant/notice.js
/* La notice du remplaçant, coupée en sections : celle qui parle de santé ou des besoins d'un élève reste fermée et le dit,
   où que le mot soit dans son texte. Les textes sont fictifs. */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { docxSections } from "../../src/remplacant/notice.js";

const titre = texte => `<h3 class="titreSectionNotice">${texte}</h3>`;
/** Les sections d'une notice : leur titre, si elle est ouverte, si elle est dite confidentielle. */
const sections = html =>
  [...docxSections(html).matchAll(/<details class="sectionNotice( conf)?"( open)?><summary>([^<]*)(<span)?/g)].map(
    ([, conf, ouverte, nom, avertie]) => ({ nom: nom.trim(), ouverte: !!ouverte, confidentielle: !!conf && !!avertie })
  );
/** Vrai si une section dont voici le texte est fermée et dite confidentielle. @param {string} corps */
const fermee = corps => {
  const [{ ouverte, confidentielle }] = sections(titre("Organisation") + `<p>${corps}</p>`);
  return !ouverte && confidentielle;
};

bloc("notice : la section est lue en entier, le mot peut être tout à la fin", () => {
  const long = "Le matin, les élèves rangent leurs affaires. ".repeat(40);
  egal(fermee(long), false, "une longue section ordinaire reste ouverte");
  egal(fermee(long + "Un élève a un PAI."), true);
  egal(sections(titre("La classe") + "<p>Rien.</p>" + titre("PAP de la classe") + "<p>Voir la direction.</p>"), [
    { nom: "La classe", ouverte: true, confidentielle: false },
    { nom: "PAP de la classe", ouverte: false, confidentielle: true },
  ]);
});

bloc(
  "notice : PAI, PAP, PPS, allergie, traitement, au singulier et au pluriel, accents et mise en forme compris",
  () => {
    const projets = "un PAI|deux PAIs|un PAP|les PAPs|un PPS|partie confidentielle",
      sante = "la santé|informations médicales|un médicament|un traitement le midi|les traitements",
      besoins = "allergie au lait|des allergies|allergique|un besoin particulier|besoins éducatifs particuliers",
      mots = `${projets}|${sante}|${besoins}|besoins particuliers`;
    egal(
      mots.split("|").filter(mot => !fermee(`Pour cet élève : ${mot}.`)),
      [],
      "mots qui laissent la section ouverte"
    );
    egal(fermee("aller<b>gie</b> aux arachides"), true, "un mot à moitié en gras");
    egal(fermee("besoins\u00a0particuliers"), true, "une espace insécable");
    egal(fermee("sante\u0301"), true, "un accent écrit à part, comme sur un Mac");
    egal(fermee("<table><tr><td>Élève</td><td>P.A.I.</td></tr></table>"), true, "un sigle écrit avec des points");
  }
);

bloc("notice : un mot ordinaire ne ferme pas une section", () => {
  const ordinaires =
    "le traitement de texte de l'ordinateur|payer la cantine|un papier|le pain du goûter|les appareils";
  egal(
    ordinaires.split("|").filter(texte => fermee(texte)),
    []
  );
});

bloc("notice : le texte d'avant le premier titre se replie aussi quand il parle de santé", () => {
  egal(docxSections("<p>Bienvenue.</p>").includes("noticeIntroduction"), true);
  egal(sections("<p>Un élève a un traitement.</p>" + titre("Divers") + "<p>Les clés.</p>"), [
    { nom: "Début de la notice", ouverte: false, confidentielle: true },
    { nom: "Divers", ouverte: true, confidentielle: false },
  ]);
});
