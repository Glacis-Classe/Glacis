// couvre: coeur/page.js coeur/temps.js coeur/noms-des-formats.js coeur/empreinte.js coeur/conversion-noms.js
/* Conversion des noms des tableaux : une donnée écrite avec les anciens noms courts (réglages « tableau » du dossier,
   séance de tableau enregistrée) est relue avec les noms entiers de la vraie table (coeur/noms-des-formats.js), une
   forme après l'autre ; idempotente, et sans toucher ce que la forme ne désigne pas. Les anciennes données s'écrivent
   ici comme dans leur fichier, en texte JSON : leurs noms courts ne sont pas ceux du code. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";

const ancienne = texte => JSON.parse(texte);
const convertir = (source, valeur) => ConversionNoms.convertir(source, valeur);
/** Vérifie une conversion (ancien texte JSON → nouvelle donnée), puis son idempotence. */
function verifierConversion(source, avant, apres, message) {
  const { valeur, change } = convertir(source, ancienne(avant));
  vrai(change, message + " : quelque chose a changé");
  const { versionDesNoms, ...sansMarque } = valeur;
  vrai(/^\d{4}-\d{2}-\d{2}$/.test(versionDesNoms), message + " : la marque de version");
  egal(sansMarque, apres, message);
  const encore = convertir(source, valeur);
  egal([encore.change, encore.valeur], [false, valeur], message + " : idempotente");
}

bloc("passage de gomme locale : trajet, rayonX, rayonY (figures, marques et bandes ; réglages et séance)", () => {
  const passage = '{"p": [[0.1, 0.2]], "rx": 0.014, "ry": 0.024}',
    nouveau = { trajet: [[0.1, 0.2]], rayonX: 0.014, rayonY: 0.024 };
  verifierConversion(
    "dossier:prefs",
    `{"tableau": {"geometrie": {"figures": [{"id": "a", "effacements": [${passage}]}]},
      "lignes": {"marques": [{"effacements": [${passage}]}], "effacements": {"r:m12": [${passage}]}}}}`,
    {
      tableau: {
        geometrie: { figures: [{ id: "a", effacements: [nouveau] }] },
        lignes: { marques: [{ effacements: [nouveau] }], effacements: { "r:m12": [nouveau] } },
      },
    },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-tableau",
    `{"type": "lignes", "prefs": {"lignes": {"effacements": {"l:3": [${passage}]}}}}`,
    { type: "lignes", prefs: { lignes: { effacements: { "l:3": [nouveau] } } } },
    "séance"
  );
});

bloc("trait d'encre : outil, couleur, epaisseur, valeursParPoint, points (réglages et séance)", () => {
  const trait = '{"o":"s","c":"#1d2733","e":3.5,"k":3,"p":"10,20,50"}',
    nouveau = { outil: "s", couleur: "#1d2733", epaisseur: 3.5, valeursParPoint: 3, points: "10,20,50" };
  verifierConversion(
    "dossier:prefs",
    `{"tableau": {"type": "blanc", "blanc": {"encre": [${trait}]}, "geometrie": {"encre": [${trait}]}}}`,
    { tableau: { type: "blanc", blanc: { encre: [nouveau] }, geometrie: { encre: [nouveau] } } },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-tableau",
    `{"type": "maths", "prefs": {"maths": {"encre": [${trait}]}, "lecture": {"encre": [${trait}]}}}`,
    { type: "maths", prefs: { maths: { encre: [nouveau] }, lecture: { encre: [nouveau] } } },
    "séance"
  );
});

bloc("réglage des outils d'encre de ce poste : couleur et épaisseur du stylo et du surligneur", () => {
  verifierConversion(
    "navigateur:encre",
    '{"mine": "stylo", "stylo": {"c": "#d23b3b", "e": 2}, "surligneur": {"c": "#fff3a3", "e": 0}, "gomme": 1}',
    {
      mine: "stylo",
      stylo: { couleur: "#d23b3b", epaisseur: 2 },
      surligneur: { couleur: "#fff3a3", epaisseur: 0 },
      gomme: 1,
    },
    "encre"
  );
});

bloc("marque à main levée des lignages : outil, couleur, points (réglages et séance)", () => {
  const marque = '{"k": "surl", "c": "#ffdd33", "p": [[0.2, 0.3], [0.8, 0.3]]}',
    nouveau = {
      outil: "surl",
      couleur: "#ffdd33",
      points: [
        [0.2, 0.3],
        [0.8, 0.3],
      ],
    };
  verifierConversion(
    "dossier:prefs",
    `{"tableau": {"lignes": {"marques": [${marque}]}}}`,
    { tableau: { lignes: { marques: [nouveau] } } },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-tableau",
    `{"type": "lignes", "prefs": {"lignes": {"marques": [${marque}]}}}`,
    { type: "lignes", prefs: { lignes: { marques: [nouveau] } } },
    "séance"
  );
});

bloc("style des boîtes de numération : couleursDesRangs (réglages et séance)", () => {
  const rangs = '{"u": "#2a8f51", "d": "#d23b3b"}';
  verifierConversion(
    "dossier:prefs",
    `{"tableau": {"maths": {"boitesStyle": {"repr": "barre", "coulR": ${rangs}}}}}`,
    { tableau: { maths: { boitesStyle: { repr: "barre", couleursDesRangs: ancienne(rangs) } } } },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-tableau",
    `{"type": "maths", "prefs": {"maths": {"boitesStyle": {"coulR": null}}}}`,
    { type: "maths", prefs: { maths: { boitesStyle: { couleursDesRangs: null } } } },
    "séance"
  );
});

bloc("opérations posées : operation, premier, second, chiffresPremier, chiffresSecond (racine et liste)", () => {
  verifierConversion(
    "dossier:prefs",
    `{"tableau": {"ops": {"op": "add", "a": "478", "b": "356", "ca": 3, "cb": 2, "dec": 0, "sel": 1,
      "liste": [{"op": "mul", "a": "12", "b": "3", "prec": 0}, {"op": "div", "a": "9", "b": "2"}]}}}`,
    {
      tableau: {
        ops: {
          operation: "add",
          premier: "478",
          second: "356",
          chiffresPremier: 3,
          chiffresSecond: 2,
          decimales: 0,
          operationChoisie: 1,
          liste: [
            { operation: "mul", premier: "12", second: "3", decimalesDuQuotient: 0 },
            { operation: "div", premier: "9", second: "2" },
          ],
        },
      },
    },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-tableau",
    `{"type": "ops", "prefs": {"ops": {"liste": [{"op": "cas", "a": "52", "b": "17"}]}}}`,
    { type: "ops", prefs: { ops: { liste: [{ operation: "cas", premier: "52", second: "17" }] } } },
    "séance"
  );
});

bloc("réglages de numération : flechesHautBas, flechesGaucheDroite (préférences et profils des niveaux)", () => {
  verifierConversion(
    "dossier:prefs",
    `{"numeration": {"rang": "c", "chiffres": "d", "hb": "c", "gd": "u", "cl": {"CP": true}},
      "profils": {"ce1": {"numeration": {"rang": "m", "hb": "c", "gd": "d"}, "problemes": {}}}}`,
    {
      numeration: { rang: "c", chiffres: "d", flechesHautBas: "c", flechesGaucheDroite: "u", classes: { CP: true } },
      profils: { ce1: { numeration: { rang: "m", flechesHautBas: "c", flechesGaucheDroite: "d" }, problemes: {} } },
    },
    "préférences"
  );
});

bloc("élément du matériel de numération : rang, numero, couleur, couleurs (réglages et séance)", () => {
  const unite = '{"id": "e0", "r": "u", "x": 0.1, "y": 0.2, "k": 3, "c": "#2a8f51"}',
    dizaine = '{"id": "e1", "r": "d", "x": 0.3, "y": 0.2, "cs": ["#d23b3b", null], "sens": "h"}';
  const attendu = [
    { id: "e0", rang: "u", x: 0.1, y: 0.2, numero: 3, couleur: "#2a8f51" },
    { id: "e1", rang: "d", x: 0.3, y: 0.2, couleurs: ["#d23b3b", null], sens: "h" },
  ];
  verifierConversion(
    "dossier:prefs",
    `{"tableau": {"maths": {"manip": {"items": [${unite}, ${dizaine}]}}}}`,
    { tableau: { maths: { manip: { items: attendu } } } },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-tableau",
    `{"type": "maths", "prefs": {"maths": {"manip": {"items": [${unite}, ${dizaine}]}}}}`,
    { type: "maths", prefs: { maths: { manip: { items: attendu } } } },
    "séance"
  );
});
