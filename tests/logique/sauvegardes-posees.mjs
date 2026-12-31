/* Une classe et ses sauvegardes, déjà rangées dans le dossier, pour les épreuves de la sauvegarde, de l'effacement et du ménage :
   entières, abîmées, interrompues, ou anciennes (sans manifeste), faites il y a tant de jours. Le dossier et ses pannes :
   dossier-a-pannes.mjs. L'enseignant répond non aux questions : rien n'est restauré. */
import { Store, allumerGlacis, departRejouable, photo, refuserPartout, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Empreinte } from "../../src/coeur/empreinte.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";
import { maintenant } from "../../src/coeur/temps.js";

const CLASSE = {
  "reglages/eleves.json": { liste: ["Alice", "Bruno"], horsTirage: [] },
  "suivi/2026-11-04.json": { date: "2026-11-04", absents: ["Alice"] },
};
const JOUR = 86400000;
Dialogue.confirmer = async () => false;

/** Le nom d'une copie faite il y a tant de jours. */
function nomDuJour(jours, prefixe = "") {
  const date = new Date(maintenant().getTime() - jours * JOUR),
    deux = nombre => String(nombre).padStart(2, "0");
  return `${prefixe}${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}_${deux(date.getHours())}-${deux(date.getMinutes())}-00-000_abcde`;
}
/** Pose dans le dossier une sauvegarde déjà faite. @param {"entiere"|"abimee"|"securite"|"ancienne"|"interrompue"|"coupee"} sorte */
async function poser(dossier, nom, sorte = "entiere") {
  const texte = JSON.stringify(CLASSE["reglages/eleves.json"]),
    chemins = [
      "reglages/eleves.json",
      "suivi/2026-11-04.json",
      ...(sorte === "abimee" ? [] : ["reglages/tirage.json"]),
    ],
    fichiers = await Promise.all(
      chemins.map(async chemin => ({ chemin, taille: texte.length, sha256: await Empreinte.sha256(texte) }))
    ),
    manifeste = { version: 1, date: "2026-10-01T08:00:00.000Z", restaurable: sorte !== "securite", fichiers };
  if (sorte === "abimee") manifeste.illisibles = [{ chemin: "reglages/tirage.json", taille: 1, sha256: "" }];
  if (sorte !== "ancienne") dossier.poser(`sauvegardes/${nom}/_en-cours.json`, JSON.stringify({ version: 1 }));
  for (const { chemin } of fichiers) dossier.poser(`sauvegardes/${nom}/${chemin}`, texte);
  if (!["ancienne", "interrompue"].includes(sorte))
    dossier.poser(
      `sauvegardes/${nom}/_sauvegarde.json`,
      JSON.stringify(manifeste).slice(0, sorte === "coupee" ? 40 : undefined)
    );
}
/** Les données de la classe n'ont pas bougé, et chaque sauvegarde proposée se relit en entier. */
async function toutEstEntier(dossier, moment) {
  const fichiers = await photo(dossier);
  for (const [chemin, valeur] of Object.entries(CLASSE))
    egal(JSON.parse(fichiers[chemin]), valeur, chemin + ", " + moment);
  const liste = await Sauvegarde.liste();
  for (const nom of liste) vrai((await Sauvegarde.contenu(nom)).length >= 2, `${nom} est entière, ${moment}`);
  return liste;
}
/** Attend que la sauvegarde du démarrage soit finie : elle écrit encore quand le dossier est branché, et ce qu'on effacerait
 *  avant reviendrait. */
async function finDeLaSauvegardeDuDemarrage() {
  for (let essai = 0; Sauvegarde.autoFaite !== Store.dir; essai++) {
    if (essai > 2000) throw new Error("la sauvegarde du démarrage ne finit pas");
    await new Promise(fin => setTimeout(fin, 1));
  }
  Sauvegarde.autoFaite = null; // le même dossier peut se rouvrir : sa prochaine ouverture en fera une autre
}
/** Une classe et huit sauvegardes hebdomadaires, dont la plus ancienne n'a pas de manifeste. */
const classeEtHuitSauvegardes = departRejouable(async () => {
  const dossier = unDossier(CLASSE);
  await allumerGlacis(dossier);
  await finDeLaSauvegardeDuDemarrage();
  Store.set("prefs", { ...Store.get("prefs"), derniereSauvegarde: maintenant().toISOString() });
  await Store.vider();
  dossier.contenu.delete("sauvegardes"); // celle que Glacis vient de faire tout seul
  for (let semaine = 1; semaine <= 8; semaine++)
    await poser(dossier, nomDuJour(7 * semaine), semaine === 8 ? "ancienne" : "entiere");
  return dossier;
});
/** Allume Glacis sur ce dossier et fait une sauvegarde. */
async function sauvegarder(dossier) {
  await allumerGlacis(dossier);
  return Sauvegarde.faire();
}

/** Une sauvegarde refusée par le disque à chaque étape : entière et dans la liste, ou Glacis dit qu'elle a échoué ; les anciennes sont
 *  là. @param {boolean} durable le refus dure, ou passe */
function eprouverLaSauvegardeRefusee(durable) {
  bloc(`sauvegarde : le disque refuse ${durable ? "tout à partir de là" : "un instant"}, à chaque étape`, async () => {
    await refuserPartout({
      durable,
      dossierDeDepart: classeEtHuitSauvegardes,
      geste: sauvegarder,
      /** Vrai : elle est dans la liste. Faux : c'est dit, et les anciennes sont là. */
      constater: async (dossier, refus, rendu, dits) => {
        const liste = await toutEstEntier(dossier, refus);
        vrai(liste.length >= 8, `${liste.length} sauvegardes, ${refus}`);
        const nouvelle = liste.some(nom => !nom.includes("-00-000_abcde"));
        egal(nouvelle, rendu, "ce que rend la sauvegarde, " + refus);
        if (!rendu)
          vrai(
            dits.some(texte => texte.includes("Sauvegarde impossible")),
            refus + " : " + dits
          );
      },
    });
  });
}

export {
  CLASSE,
  JOUR,
  classeEtHuitSauvegardes,
  eprouverLaSauvegardeRefusee,
  finDeLaSauvegardeDuDemarrage,
  nomDuJour,
  poser,
  sauvegarder,
  toutEstEntier,
};
