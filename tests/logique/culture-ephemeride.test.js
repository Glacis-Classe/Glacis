// couvre: journee/culture-ephemeride.js
/* « Ce jour-là » : chaque date a un fait qui se lit bien, et les faits corrigés le 27 décembre 2026 (vérifiés en ligne)
   ne reviennent pas à leur ancienne forme. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CULTURE_FAITS } from "../../src/journee/culture-ephemeride.js";

/** Les textes d'une date, à la suite. @param {string} jour « MM-JJ » */
const textesDu = jour => CULTURE_FAITS[jour].map(([annee, , texte]) => `${annee} : ${texte}`).join(" | ");
/** Les dates où un nom paraît. @param {string} nom */
const joursDe = nom => Object.keys(CULTURE_FAITS).filter(jour => textesDu(jour).includes(nom));

bloc("chaque texte suit la date (« Le 4 janvier 1809, … ») : une phrase finie, sans majuscule de début inutile", () => {
  const maladroits = Object.entries(CULTURE_FAITS).flatMap(([jour, faits]) =>
    faits.filter(([, , texte]) => !/[.!?]$/.test(texte) || /^(Le|La|Les|Un|Une|Au|En) /.test(texte)).map(() => jour)
  );
  egal(maladroits, []);
});
bloc("les faits corrigés : la bonne date", () => {
  egal(joursDe("Maryam Mirzakhani"), ["05-12"]);
  egal(joursDe("Surveyor 7"), ["01-10"]);
  egal(joursDe("Ségur"), [], "sa date de naissance n'est pas sûre : 19 juillet ou 1er août selon les sources");
});
bloc("les faits corrigés : le bon lieu et la bonne chose", () => {
  vrai(/pays de Galles/.test(textesDu("02-21")) && !/Angleterre/.test(textesDu("02-21")));
  vrai(/chambre où repose/.test(textesDu("02-16")) && !/trésor/.test(textesDu("02-16")));
  vrai(/anneau de fer/.test(textesDu("08-29")) && !/aimant/.test(textesDu("08-29")));
  vrai(/animal adulte/.test(textesDu("07-05")));
  vrai(/en Grande-Bretagne/.test(textesDu("09-02")), "le Royaume-Uni n'existe qu'à partir de 1801");
  vrai(/semblable au Soleil/.test(textesDu("10-06")));
  vrai(/éruption solaire/.test(textesDu("09-01")) && !/taches/.test(textesDu("09-01")));
});
