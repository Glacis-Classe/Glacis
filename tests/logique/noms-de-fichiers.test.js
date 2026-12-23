// couvre: coeur/noms-de-fichiers.js
/* Le nom de fichier sûr (coeur/noms-de-fichiers.js) : les caractères interdits, le nom vide, les espaces de bord, et
   les six façons de l'appeler qui doivent rendre les mêmes noms qu'avant (remplacement « - », vide ou espace). */
import { bloc, egal } from "./verifications.mjs";
import { nomDeFichierSur } from "../../src/coeur/noms-de-fichiers.js";

bloc("nom sûr : chaque caractère interdit est remplacé, une suite compte pour un seul", () => {
  for (const interdit of ["\\", "/", ":", "*", "?", '"', "<", ">", "|", "\u0000", "\u001f"]) {
    egal(nomDeFichierSur(`a${interdit}b`, "x"), "a-b", `le caractère ${JSON.stringify(interdit)} est remplacé`);
  }
  egal(nomDeFichierSur('a/\\:*?"<>|b', "x"), "a-b", "une suite de caractères interdits donne un seul remplacement");
});

bloc("nom sûr : le remplacement se choisit (vide, espace) et reste celui de chaque appelant", () => {
  egal(nomDeFichierSur("Les thèmes: 2/3", "x", ""), "Les thèmes 23", "remplacement vide (thèmes)");
  egal(nomDeFichierSur("Fiche: a/b", "x", " "), "Fiche  a b", "remplacement par une espace (Word)");
  egal(nomDeFichierSur("Séance 1/2", "x"), "Séance 1-2", "remplacement par défaut « - » (séances, PDF)");
});

bloc("nom sûr : espaces de bord retirés, nom vide ou absent remplacé par le secours", () => {
  egal(nomDeFichierSur("  Ma fiche \t", "x"), "Ma fiche", "espaces de bord retirés");
  egal(nomDeFichierSur("", "Fiche"), "Fiche", "vide");
  egal(nomDeFichierSur("   ", "Fiche"), "Fiche", "espaces seuls");
  egal(nomDeFichierSur(undefined, "Fiche"), "Fiche", "absent");
  egal(nomDeFichierSur(null, "Fiche"), "Fiche", "null");
  egal(nomDeFichierSur("/:/", "Fiche", ""), "Fiche", "rien ne reste après le retrait des caractères interdits");
  egal(nomDeFichierSur(12, "x"), "12", "un nombre est écrit en texte");
});

bloc("nom sûr : un nom déjà sûr ne change pas (accents, points, tirets)", () => {
  egal(nomDeFichierSur("Évaluation fin P2.tableau", "x"), "Évaluation fin P2.tableau", "inchangé");
});
