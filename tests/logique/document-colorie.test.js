// couvre: lecture/document-colorie.js lecture/encre-sombre.js lecture/couleurs-du-texte.js
/* Les copies Word et LibreOffice (lecture/document-colorie.js) : où passent les petits vides entre deux ponts, quels mots
   sont soustraits au correcteur, et quel fond reçoit une syllabe en noir et blanc. */
import "./page-vide.mjs";
import "../../src/lecture/syllabes-unites.js";
import { bloc, egal, vrai } from "./verifications.mjs";
import { couleursDuTexte } from "../../src/lecture/couleurs-du-texte.js";
import { couperSelonLesCouleurs, fondDeLaSyllabe, nouveauBilan } from "../../src/lecture/document-colorie.js";

const REGLAGES = { syllabes: [], encreDesPonts: "#000000", traits: true };

/** Un paragraphe fait de ces textes ; « _ainsi_ » est souligné par l'enseignant, « (ainsi) » est écrit trop clair.
 *  @param {string[]} ecrits */
function paragrapheDe(ecrits) {
  let paragraphe = "";
  const textes = ecrits.map(ecrit => {
    const texte = ecrit.replace(/[_()]/g, ""),
      debut = paragraphe.length;
    paragraphe += texte;
    return {
      noeud: null,
      texte,
      debut,
      recoloriable: !ecrit.startsWith("("),
      souligne: ecrit.startsWith("_"),
      fond: null,
      fondDuPassage: false,
    };
  });
  return { paragraphe, textes };
}

/** Coupe un paragraphe fait de ces textes (paragrapheDe). Rend ses morceaux : « | » pour un petit vide, « = » devant un
 *  morceau avec un trait, « ~ » après un morceau soustrait au correcteur.
 *  @param {string[]} ecrits @param {object} [reglages] */
function couper(ecrits, reglages = {}) {
  const { paragraphe, textes } = paragrapheDe(ecrits);
  return couperSelonLesCouleurs(paragraphe, textes, { ...REGLAGES, ...reglages }, nouveauBilan(), 0)
    .flatMap(({ source, morceaux }) =>
      morceaux.map(
        ({ debut, fin, trait, vide, sansCorrecteur }) =>
          (vide ? "|" : "") + (trait ? "=" : "") + source.texte.slice(debut, fin) + (sansCorrecteur ? "~" : "")
      )
    )
    .join(" ");
}

bloc("un petit vide entre deux syllabes, jamais au milieu, même quand le mot change d'écriture en route", () => {
  egal(couper(["la salade"]), "=la   =sa~ |=la~ |=de~");
  egal(couper(["la", "p", "in"]), "=la~ |=p~ =in~");
  egal(couper(["midi"]), "=mi~ |=di~", "le vide est tout près de la fin");
  egal(couper(["le", " ", "chat"]), "=le =cha t", "une seule syllabe : rien à séparer");
});

bloc("un texte souligné par l'enseignant garde son trait, sans vide", () => {
  egal(couper(["_lapin_"]), "");
  egal(couper(["la", "_pin_"]), "=la", "le trait de l'enseignant touche le nôtre : rien entre les deux");
  egal(couper(["lapin"], { traits: false, syllabes: ["#ff0000", "#0000ff"] }), "la pin", "sans ponts : aucun vide");
});

/** Les mots d'un paragraphe fait de ces textes ; un mot trop clair pour être choisi entre parenthèses. */
function motsDe(ecrits, lieu = 4) {
  const { paragraphe, textes } = paragrapheDe(ecrits),
    bilan = nouveauBilan();
  couperSelonLesCouleurs(paragraphe, textes, REGLAGES, bilan, lieu);
  bilan.mots.forEach((mot, rang) => egal([mot.lieu, mot.rang], [lieu, rang], `la place de « ${mot.mot} »`));
  return bilan.mots.map(({ mot, clair }) => (clair ? `(${mot})` : mot)).join(" ");
}

bloc("un mot est trop clair pour être choisi quand aucune de ses lettres ne se recolorie", () => {
  egal(motsDe(["la ", "(salade)", " du ", "_lapin_"]), "la (salade) du lapin");
  egal(motsDe(["(sa)", "la", "(de verte)"]), "salade (verte)", "un mot à cheval sur trois textes");
  egal(motsDe(["(sal)", "e", " ", "s", "(ale)"]), "sale sale", "une seule lettre suffit, la première ou la dernière");
  egal(motsDe(["(sa)", "", "(lade)"]), "(salade)", "un texte vide n'a aucune lettre");
  egal(motsDe(["la salade"], null), "", "un en-tête : rien ne s'y choisit");
});

bloc("dans un long paragraphe, chaque mot a les morceaux qu'il aurait seul", () => {
  const groupes = [
      ["la "],
      ["sala", "de "],
      ["(lapin)", " "],
      ["_midi_", " "],
      ["é", "co", "le "],
      ["le ", "", "chat "],
    ],
    /** Les groupes, chacun à son tour, dans un ordre qui varie. */
    suite = Array.from({ length: 600 }, (_, rang) => groupes[(rang * rang + (rang >> 3)) % groupes.length]);
  for (const reglages of [{}, { syllabes: ["#c00000", "#0000c0"] }])
    egal(
      couper(suite.flat(), reglages),
      suite
        .map(groupe => couper(groupe, reglages))
        .filter(Boolean)
        .join(" ")
    );
  egal(motsDe(suite.flat()), suite.map(groupe => motsDe(groupe)).join(" "));
});

/** Le fond donné sur celui de la case, ou sur celui du passage. */
const surUneCase = (trace, fond) => fondDeLaSyllabe(trace, { fond, fondDuPassage: false }),
  surLePassage = (trace, fond) => fondDeLaSyllabe(trace, { fond, fondDuPassage: true });

bloc("en noir et blanc, le fond qui se voit le mieux ; celui d'un ancien coloriage se reconnaît", () => {
  egal(surUneCase("fond", null), "dadada");
  egal(surUneCase("fond", "ffffff"), "dadada", "une case blanche est du papier");
  egal(surUneCase("fond", "fff2cc"), "bebebe", "une case jaune pâle : un gris plus soutenu");
  egal(surUneCase("fond", "f2f2f2"), "bebebe", "un gris très pâle");
  egal(surUneCase("fond", "d9d9d9"), "fefefe", "une case grise");
  egal(surUneCase("fond", "ffff00"), "bebebe", "un coup de surligneur jaune");
  for (let gris = 140; gris < 256; gris++)
    vrai(surUneCase("fond", gris.toString(16).repeat(3)), `une case de gris ${gris} : la syllabe s'y voit`);
  for (const fond of ["dadada", "fefefe", "bebebe"]) {
    egal(surLePassage("fond", fond), fond);
    egal(surLePassage("plein", fond), "");
    vrai(surUneCase("fond", fond) !== fond, `une case ${fond} n'est pas un ancien coloriage`);
    egal(surUneCase("plein", fond), null);
  }
  egal(surUneCase("gras", null), null);
  egal(surLePassage("gras", "d9d9d9"), null, "le fond de l'enseignant reste");
});

bloc("un mot séparé par de petits vides se relit entier ; l'espace fine de l'enseignant reste", () => {
  const relire = texte =>
    couleursDuTexte(texte, { syllabes: ["#ff0000", "#0000ff"] })
      .mots.map(({ mot, debut, fin }) => `${mot} ${debut}-${fin}`)
      .join(", ");
  egal(relire("le la\u202f\u202fpin"), "le 0-2, lapin 3-10");
  egal(relire("Louis\u202fXIV"), "Louis 0-5, XIV 6-9");
  egal(relire("lapin\u202f!"), "lapin 0-5");
});
