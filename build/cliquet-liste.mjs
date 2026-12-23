/* Ce que partagent les cliquets de build/noms.mjs, build/echappement.mjs et build/types-vagues.mjs : leur liste de plafonds (une ligne
   « fichier mesure nombre » par couple, « # » pour un commentaire), la recherche des dépassements, le résumé par dossier
   et le détail d'un fichier. Ce fichier ne mesure rien : chaque outil donne ses mesures, { fichier → { mesure → [{ nom,
   ligne }] } }, et ses propres mots. */
import fs from "node:fs";
import path from "node:path";

/** La liste des plafonds : Map « fichier mesure » → nombre (vide si la liste manque). */
function lirePlafonds(liste) {
  const plafonds = new Map();
  if (!fs.existsSync(liste)) return plafonds;
  for (const ligne of fs.readFileSync(liste, "utf8").split("\n")) {
    if (!ligne.trim() || ligne.startsWith("#")) continue;
    const [fichier, mesure, nombre] = ligne.trim().split(/\s+/);
    plafonds.set(`${fichier} ${mesure}`, Number(nombre));
  }
  return plafonds;
}

/** Les dépassements (une phrase par couple au-delà de son plafond, avec trois exemples) et le nombre de plafonds qui
 *  pourraient baisser, pour les mesures données. */
function depassements(mesures, nomsDesMesures, plafonds) {
  const trop = [];
  let allegeables = 0;
  for (const [fichier, resultat] of mesures)
    for (const mesure of nomsDesMesures) {
      const actuel = resultat[mesure].length;
      const permis = plafonds.get(`${fichier} ${mesure}`) ?? 0;
      if (actuel > permis) {
        const exemples = resultat[mesure]
          .slice(-3)
          .map(trouve => `« ${trouve.nom} » ligne ${trouve.ligne}`)
          .join(", ");
        trop.push(`${fichier} : ${actuel} ${mesure}, ${permis} permis (par exemple ${exemples})`);
      }
      if (actuel < permis) allegeables++;
    }
  return { trop, allegeables };
}

/** Réécrit une liste de plafonds : chaque nombre devient le plus petit entre le permis et l'actuel ; un couple sans plafond
 *  reçoit le nombre d'aujourd'hui seulement si « semer(fichier, mesure) » répond vrai (accord). */
function abaisserPlafonds(liste, entete, mesures, nomsDesMesures, semer) {
  const plafonds = lirePlafonds(liste);
  const lignes = [];
  let baisses = 0;
  for (const [fichier, resultat] of mesures)
    for (const mesure of nomsDesMesures) {
      const actuel = resultat[mesure].length;
      const cle = `${fichier} ${mesure}`;
      const permis = plafonds.get(cle) ?? (semer(fichier, mesure) ? actuel : 0);
      const nouveau = Math.min(actuel, permis);
      if (nouveau < permis) baisses++;
      if (nouveau) lignes.push(`${cle} ${nouveau}`);
    }
  fs.writeFileSync(liste, entete + lignes.join("\n") + "\n");
  const nom = `build/${path.basename(liste)}`;
  console.log(`${nom} réécrit : ${lignes.length} lignes, ${baisses} plafond(s) abaissé(s).`);
}

/** Vérifie les plafonds d'un outil (« node build/OUTIL.mjs --verifier ») et le dit : au moindre dépassement, les fichiers
 *  en cause, ce que chaque mesure demande à la place (« conseils »), et la sortie en erreur. */
function verifierPlafonds({ titre, outil, liste, mesures, nomsDesMesures, conseils, regles }) {
  const { trop, allegeables } = depassements(mesures, nomsDesMesures, lirePlafonds(liste));
  if (!trop.length) {
    const conseil = allegeables ? ` ; ${allegeables} plafond(s) à abaisser : node build/${outil}.mjs --abaisser` : "";
    return console.log(`${titre} : aucun fichier au-delà de son plafond${conseil}.`);
  }
  console.error(`${titre} : ${trop.length} dépassement(s) :`);
  for (const phrase of trop) console.error("  - " + phrase);
  console.error(`Que faire (voir docs/REGLES_DU_CODE.md ${regles}) :`);
  for (const [mesure, conseil] of Object.entries(conseils))
    if (trop.some(phrase => phrase.includes(` ${mesure}, `))) console.error(`  - ${mesure} : ${conseil}.`);
  process.exit(1);
}

/** Affiche le résumé : le total, puis une ligne par dossier (« dossierDe » le donne), du plus touché au moins touché. */
function afficherResume(mesures, nomsDesMesures, dossierDe, largeur) {
  const dossiers = new Map();
  const total = Object.fromEntries(nomsDesMesures.map(mesure => [mesure, 0]));
  for (const [fichier, resultat] of mesures) {
    const compte = dossiers.get(dossierDe(fichier)) || Object.fromEntries(nomsDesMesures.map(mesure => [mesure, 0]));
    for (const mesure of nomsDesMesures) {
      compte[mesure] += resultat[mesure].length;
      total[mesure] += resultat[mesure].length;
    }
    dossiers.set(dossierDe(fichier), compte);
  }
  const somme = compte => nomsDesMesures.reduce((cumul, mesure) => cumul + compte[mesure], 0);
  const colonnes = compte => nomsDesMesures.map(mesure => String(compte[mesure]).padStart(largeur)).join("");
  console.log(`  ${"".padEnd(24)} ${nomsDesMesures.map(mesure => mesure.padStart(largeur)).join("")}`);
  for (const [dossier, compte] of [
    ["(total)", total],
    ...[...dossiers].sort((premier, second) => somme(second[1]) - somme(premier[1])),
  ])
    console.log(`  ${dossier.padEnd(24)} ${colonnes(compte)}`);
}

/** Affiche le détail d'un fichier : chaque mesure, puis chaque nom ou ligne trouvé. */
function afficherDetail(resultat, nomsDesMesures) {
  for (const mesure of nomsDesMesures) {
    console.log(`${mesure} : ${resultat[mesure].length}`);
    for (const trouve of resultat[mesure]) console.log(`  ligne ${trouve.ligne} : ${trouve.nom}`);
  }
}

export { lirePlafonds, depassements, abaisserPlafonds, verifierPlafonds, afficherResume, afficherDetail };
