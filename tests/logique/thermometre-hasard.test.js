// couvre: outils/thermometre.js coeur/nombres-en-lettres.js
/* Le thermomètre, au hasard : on change de plage, de bornes et de graduations, on glisse le liquide, on tourne la molette, on monte
   et on descend. À chaque geste, le nombre écrit et sa lecture en lettres sont ceux de la graduation où s'arrête le liquide. */
import { fabriquerElement } from "./page-vide.mjs";
import { auHasard } from "./au-hasard.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { enLettres } from "../../src/coeur/nombres-en-lettres.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { Thermometre } from "../../src/outils/thermometre.js";

/** Une fenêtre et un tiroir faits de leurs seuls éléments utiles, rangés par sélecteur. */
const pieces = { "#thermometreMinimum": { value: "0" }, "#thermometreMaximum": { value: "0" } };
for (const nom of [
  "#thermometreDessinSvg",
  "#thermometreNombre",
  "#thermometreMotsZone",
  "#thermometrePlage",
  "#thermometrePas",
])
  pieces[nom] = fabriquerElement("div");
for (const nom of ["#thermometreMinimum", "#thermometreMaximum", "#thermometrePas"])
  pieces[nom].addEventListener = (_type, change) => (pieces[nom].change = change);
const page = { isConnected: true, querySelector: selecteur => pieces[selecteur] || null };

/** Remet le thermomètre à neuf, tel qu'on l'ouvre. @param {object} [reglages] */
function ouvrir(reglages) {
  Prefs.ecrire({ thermo: reglages });
  Object.assign(Thermometre, { corps: page, valeurProvisoire: null, construire: () => Thermometre.dessiner() });
  Thermometre.brancherReglages(page);
  Thermometre.dessiner();
}
/** Choisit une plage dans le tiroir. @param {string} cle */
function choisirLaPlage(cle) {
  pieces["#thermometrePlage"].value = cle;
  pieces["#thermometrePlage"].onchange();
}
/** Saisit des bornes et des graduations dans le tiroir. */
function choisirLEchelle(minimum, maximum, pas) {
  pieces["#thermometreMinimum"].value = String(minimum);
  pieces["#thermometreMaximum"].value = String(maximum);
  pieces["#thermometrePas"].value = String(pas);
  pieces["#thermometrePas"].change();
}
/** Le nombre écrit à côté du thermomètre. */
const nombreEcrit = () => pieces["#thermometreNombre"].textContent;

/** Compare ce qui est écrit à la hauteur du liquide, lue dans le dessin. */
function verifierLaLecture() {
  const { min, max } = Thermometre.prefs(),
    hauteur = +/y="([^"]+)" [^>]*class="thermometreLiquide"/.exec(String(pieces["#thermometreDessinSvg"].innerHTML))[1],
    dessine = min + ((Thermometre.Y1 - hauteur) / (Thermometre.Y1 - Thermometre.Y0)) * (max - min),
    ecrit = nombreEcrit();
  vrai(/^−?\d+(,\d)? °C$/.test(ecrit) && !/^−0(,0)? /.test(ecrit), `« ${ecrit} »`);
  const temperature = parseFloat(ecrit.replace("−", "-").replace(",", "."));
  vrai(Math.abs(temperature - dessine) < 1e-6, `${ecrit} est écrit, le liquide est à ${dessine}`);
  const [entier, dixiemes] = ecrit.replace("−", "").replace(" °C", "").split(",").map(Number);
  egal(
    pieces["#thermometreMotsZone"].textContent,
    (temperature < 0 ? "moins " : "") +
      enLettres(entier) +
      (dixiemes ? " virgule " + enLettres(dixiemes) : "") +
      (Math.abs(temperature) >= 2 ? " degrés" : " degré")
  );
}

bloc("au hasard : le nombre écrit et sa lecture en lettres sont ceux du liquide", () => {
  auHasard(200, ({ choisir, entier, hasard }) => {
    ouvrir();
    /** Une température quelconque, un peu au-delà de l'échelle, comme un doigt qui la dépasse. */
    const quelquePart = ({ min, max }) => min - 5 + hasard() * (max - min + 10);
    const gestes = [
      () => choisirLaPlage(choisir(["classe", "meteo", "eau", "corps", "perso"])),
      () => choisirLEchelle(entier(-30, 40), entier(-30, 120), choisir([0.1, 0.5, 1, 2, 5, 10])),
      () => Thermometre.poser(quelquePart(Thermometre.prefs()), "geste"),
      () => Thermometre.enregistrer(),
      () => Thermometre.poser(Thermometre.prefs().valeur + choisir([-1, 1]) * Thermometre.prefs().pas),
    ];
    for (let geste = 0; geste < 30; geste++) {
      choisir(gestes)();
      verifierLaLecture();
    }
  });
});
bloc("la température garde sa précision : 36,7 °C se montre 37 °C dans « Météo », et revient dans « Le corps »", () => {
  ouvrir({ preset: "corps", min: 35, max: 42, pas: 0.1, valeur: 36.7 });
  egal(nombreEcrit(), "36,7 °C");
  choisirLaPlage("meteo");
  egal(nombreEcrit(), "37 °C");
  verifierLaLecture();
  choisirLaPlage("corps");
  egal(nombreEcrit(), "36,7 °C");
  choisirLaPlage("meteo");
  Thermometre.poser(38);
  choisirLaPlage("corps");
  egal(nombreEcrit(), "38,0 °C");
});
