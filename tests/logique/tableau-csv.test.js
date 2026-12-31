// couvre: coeur/tableau-csv.js
/* Les tableaux .csv (appel, cantine, résultats, fluence) : ce qu'un tableur relit est ce que Glacis a écrit, case par case ; aucun
   texte n'y devient une formule. */
import "./page-vide.mjs";
import { auHasard } from "./au-hasard.mjs";
import { bloc, egal } from "./verifications.mjs";
import { texteCsv } from "../../src/coeur/tableau-csv.js";

/** Lit le fichier comme un tableur : point-virgule entre les cases, guillemets doublés dans un texte. */
function relire(contenu) {
  const lignes = [[]],
    cases = /(?:"((?:[^"]|"")*)"|([^";\r\n]*))(;|\r\n|$)/gy;
  for (let trouve; (trouve = cases.exec(contenu));) {
    lignes.at(-1).push(trouve[1]?.replaceAll('""', '"') ?? trouve[2]);
    if (!trouve[3]) return lignes;
    if (trouve[3] === "\r\n") lignes.push([]);
  }
  throw new Error("fichier illisible : " + contenu);
}

bloc("au hasard : point-virgule, guillemet, retour à la ligne, chaque texte revient dans sa case", () => {
  auHasard(500, ({ choisir, entier }) => {
    const texte = () =>
        Array.from({ length: entier(0, 6) }, () => choisir(["é", "a", " ", ";", '"', "\n", "\r\n", ","])).join(""),
      lignes = Array.from({ length: entier(1, 4) }, () => ["Alice", texte(), entier(-20, 20), texte()]);
    egal(
      relire(texteCsv(lignes).slice(1)),
      lignes.map(ligne => ligne.map(String))
    );
  });
});
bloc("un texte qu'Excel calculerait est montré tel quel ; un nombre, un code ou des signes ne changent pas", () => {
  const ecrit = valeur => relire(texteCsv([[valeur]]).slice(1))[0][0];
  for (const formule of ["=1+1", "+Lire", "- le son [ou]", "@classe", " =A1", "\t=A1", "+-A1", "-1+A1"])
    egal(ecrit(formule), "'" + formule);
  for (const valeur of ["-12", "+3,5", "-5 %", "+", "--", "+/-", "A+", "Lire = comprendre", ""])
    egal(ecrit(valeur), valeur);
  egal([ecrit(-12), ecrit(null), ecrit(undefined)], ["-12", "", ""]);
  egal(texteCsv([["É"], [], ["b", 2]]), '\ufeff"É"\r\n\r\n"b";2');
});
