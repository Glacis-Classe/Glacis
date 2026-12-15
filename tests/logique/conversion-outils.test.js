// couvre: coeur/page.js coeur/temps.js coeur/noms-des-formats.js coeur/empreinte.js coeur/conversion-noms.js
/* Conversion des noms des outils à manipuler (droite graduée, comparer des nombres, balance, triangle, réglettes,
   jetons libres) : une donnée écrite avec les anciens noms courts (section « droite », « comparer » ou « manipuler »
   des préférences du dossier) est relue avec les noms entiers de la vraie table (coeur/noms-des-formats.js) ;
   idempotente, et sans toucher ce que la forme ne désigne pas. Les anciennes données s'écrivent ici comme dans leur
   fichier, en texte JSON : leurs noms courts ne sont pas ceux du code. */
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

bloc("droite graduée : nb devient graduations", () => {
  verifierConversion(
    "dossier:prefs",
    '{"droite": {"debut": 0, "pas": 1, "nb": 20, "nombres": "tous", "mode": "nombres"}}',
    {
      droite: { debut: 0, pas: 1, graduations: 20, nombres: "tous", mode: "nombres" },
    },
    "droite"
  );
});

bloc("comparer des nombres : a et b deviennent premier et second", () => {
  verifierConversion(
    "dossier:prefs",
    '{"comparer": {"a": 7, "b": 12, "mode": "barres", "max": 20, "signe": true, "ecart": false}}',
    { comparer: { premier: 7, second: 12, mode: "barres", max: 20, signe: true, ecart: false } },
    "comparer"
  );
});

bloc("balance des outils à manipuler : g et d deviennent gauche et droite", () => {
  verifierConversion(
    "dossier:prefs",
    '{"manipuler": {"balance": {"g": [3, 5], "d": [8], "cale": false, "voir": true}}}',
    { manipuler: { balance: { gauche: [3, 5], droite: [8], cale: false, voir: true } } },
    "balance"
  );
});

bloc("triangle des opérations : v, r et f deviennent valeurs, rotation et estRetourne", () => {
  verifierConversion(
    "dossier:prefs",
    '{"manipuler": {"triangle": {"ops": "add", "v": [8, 5, null], "r": 1, "f": 0, "autre": ""}}}',
    { manipuler: { triangle: { ops: "add", valeurs: [8, 5, null], rotation: 1, estRetourne: 0, autre: "" } } },
    "triangle"
  );
});

bloc(
  "tapis des réglettes et réglettes posées : r, nb, k et v deviennent reglettes, afficherNombres, numero, longueur",
  () => {
    verifierConversion(
      "dossier:prefs",
      '{"manipuler": {"reglettes": {"r": [{"k": 1, "v": 3, "x": 0, "y": 0}, {"k": 2, "v": 5, "x": 3, "y": 0}], "gamme": 10, "nb": false, "unites": true}}}',
      {
        manipuler: {
          reglettes: {
            reglettes: [
              { numero: 1, longueur: 3, x: 0, y: 0 },
              { numero: 2, longueur: 5, x: 3, y: 0 },
            ],
            gamme: 10,
            afficherNombres: false,
            unites: true,
          },
        },
      },
      "réglettes"
    );
  }
);

bloc("jetons libres des boîtes : c devient couleur", () => {
  verifierConversion(
    "dossier:prefs",
    '{"manipuler": {"boites": {"n": 2, "libres": [{"x": 0.5, "y": 0.25, "c": 3}], "cases": [[0, null]]}}}',
    { manipuler: { boites: { n: 2, libres: [{ x: 0.5, y: 0.25, couleur: 3 }], cases: [[0, null]] } } },
    "jetons libres"
  );
});
