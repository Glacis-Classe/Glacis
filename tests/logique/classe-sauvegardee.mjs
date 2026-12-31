/* Une classe qui a une sauvegarde et qui a changé depuis, pour les épreuves de la restauration : les deux états possibles du
   dossier (celui d'avant, celui de la sauvegarde), et de quoi reconnaître dans lequel il est. Le dossier et ses pannes :
   dossier-a-pannes.mjs. L'enseignant répond oui à toutes les questions ; « questions » les garde. */
import {
  Store,
  allumerGlacis,
  couperPartout,
  departRejouable,
  messages,
  photo,
  refuserPartout,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";
import { maintenant } from "../../src/coeur/temps.js";

/** L'état de la sauvegarde, puis celui que la restauration va remplacer. */
const ANCIEN = {
    "reglages/eleves.json": { liste: ["Alice"], horsTirage: [] },
    "reglages/tirage.json": { passes: ["Alice"], nombre: 1 },
    "suivi/2026-10-01.json": { date: "2026-10-01", absents: ["Alice"] },
    "rapports/P1.md": "# Période 1",
    "themes/mer.json": { format: "ma-classe-themes", nom: "La mer" },
    "Applis/jeu/donnees/scores/manche-1.txt": "Alice : 3",
  },
  ACTUEL = {
    "reglages/eleves.json": { liste: ["Alice", "Bruno"], horsTirage: [] },
    "reglages/tirage.json": { passes: ["Bruno"], nombre: 1 },
    "suivi/2026-11-04.json": { date: "2026-11-04", absents: ["Bruno"] },
    "themes/mer.json": { format: "ma-classe-themes", nom: "La mer, la nuit" },
    "Applis/jeu/donnees/scores/manche-1.txt": "Bruno : 5",
  };
const CHEMINS = [...new Set([...Object.keys(ANCIEN), ...Object.keys(ACTUEL)])];
const JOUR_GARDE = "suivi/2026-11-04.json"; // un jour que la sauvegarde ne connaît pas : il reste
const enTexte = valeur => (typeof valeur === "string" ? valeur : JSON.stringify(valeur, null, 2));
const pareil = (premier, second) => JSON.stringify(premier) === JSON.stringify(second);
/** L'enseignant répond oui à toutes les questions ; les questions posées sont notées. */
const questions = [];
Dialogue.confirmer = async texte => (questions.push(texte), true);

/** Une classe qui a une sauvegarde, puis a changé. */
const classeSauvegardee = departRejouable(async () => {
  const dossier = unDossier(ANCIEN);
  await allumerGlacis(dossier);
  Store.memoire.prefs.derniereSauvegarde = maintenant().toISOString(); // pas de sauvegarde automatique au milieu
  Store.set("prefs", Store.get("prefs"));
  vrai(await Sauvegarde.faire("2026-11-04_10-00-00-000_aaaaa"), "la sauvegarde est faite : " + messages);
  dossier.retirer("suivi/2026-10-01.json");
  dossier.retirer("rapports/P1.md");
  for (const [chemin, valeur] of Object.entries(ACTUEL)) dossier.poser(chemin, enTexte(valeur));
  return dossier;
});
/** Ce que le dossier contient des fichiers suivis. */
async function donneesDe(dossier) {
  const fichiers = await photo(dossier);
  return Object.fromEntries(CHEMINS.map(chemin => [chemin, fichiers[chemin] ?? null]));
}
const attendues = etat =>
  Object.fromEntries(CHEMINS.map(chemin => [chemin, etat[chemin] ? enTexte(etat[chemin]) : null]));
const AVANT = attendues(ACTUEL),
  APRES = attendues({ ...ANCIEN, [JOUR_GARDE]: ACTUEL[JOUR_GARDE] });
/** Le dossier est tout entier dans un des deux états : rend lequel. */
async function etatEntier(dossier, moment) {
  const donnees = await donneesDe(dossier);
  const etat = Object.entries({ avant: AVANT, après: APRES }).find(([, attendu]) => pareil(donnees, attendu))?.[0];
  vrai(etat, `moitié avant, moitié après, ${moment} : ${JSON.stringify(donnees)}`);
  return etat;
}
/** Une copie « avant restauration » contient tout l'état remplacé. */
async function lEtatRemplaceEstGarde(dossier, moment) {
  const fichiers = await photo(dossier),
    copies = new Set(
      Object.keys(fichiers)
        .filter(chemin => /^sauvegardes\/avant-restauration_.*\/_sauvegarde\.json$/.test(chemin))
        .map(chemin => chemin.split("/")[1])
    );
  vrai(
    [...copies].some(nom =>
      Object.entries(ACTUEL).every(([chemin, valeur]) => fichiers[`sauvegardes/${nom}/${chemin}`] === enTexte(valeur))
    ),
    "l'état remplacé est gardé, " + moment
  );
}
const preparations = async dossier =>
  Object.keys(await photo(dossier)).filter(chemin => /_restauration\//.test(chemin));
const RIEN_A_CHOISIR = "aucune sauvegarde dans la liste";
/** Restaure la seule sauvegarde ordinaire du dossier. */
async function restaurer(dossier) {
  await allumerGlacis(dossier);
  const nom = (await Sauvegarde.liste()).find(sauvegarde => !sauvegarde.startsWith("avant"));
  return nom ? Sauvegarde.restaurer(nom) : RIEN_A_CHOISIR; // le dossier est parti avant que l'enseignant choisisse
}
/** Une épreuve rejoue la restauration cent fois : une étape sur deux par fichier d'essai. @param {1|2} depuis */
const nomDesEtapes = depuis => `à chaque étape ${depuis === 1 ? "impaire" : "paire"}`;
/** La restauration, coupée à une étape sur deux. @param {1|2} depuis la première étape coupée */
function eprouverLesCoupures(depuis) {
  const etapes = nomDesEtapes(depuis);
  bloc(`restauration : courant coupé ${etapes}, au réveil tout est d'avant ou tout est restauré`, async () => {
    const etats = new Set();
    const essayees = await couperPartout({
      depuis,
      pas: 2,
      dossierDeDepart: classeSauvegardee,
      geste: restaurer,
      /** Un seul état, le même à l'écran ; la sauvegarde restaurée sert encore. */
      constater: async (dossier, coupure) => {
        const etat = await etatEntier(dossier, coupure);
        etats.add(etat);
        egal(
          enTexte(Store.get("eleves")),
          (await donneesDe(dossier))["reglages/eleves.json"],
          "l'écran dit pareil, " + coupure
        );
        if (etat === "après") await lEtatRemplaceEstGarde(dossier, coupure);
        egal(await preparations(dossier), [], "rien ne reste de la préparation, " + coupure);
        const nom = (await Sauvegarde.liste()).find(sauvegarde => !sauvegarde.startsWith("avant"));
        egal((await Sauvegarde.contenu(nom)).length >= 4, true, "la sauvegarde reste entière, " + coupure);
      },
    });
    vrai(essayees > 30, "les étapes sont coupées une par une : " + essayees);
    egal([...etats].sort(), ["après", "avant"]);
  });
}
/** La restauration, refusée à une étape sur deux : un seul état, et ce que dit Glacis est vrai. Deux fichiers d'essai par sorte de
 *  refus. @param {string} titre @param {{durable?: boolean, parti?: boolean, depuis: 1|2}} sorte
 *  durable : le refus dure ; parti : la clé est retirée ; ni l'un ni l'autre : il passe ; depuis : la première étape refusée */
function eprouverLesRefus(titre, sorte) {
  bloc(
    `restauration : ${titre}, ${nomDesEtapes(sorte.depuis)} : un seul état, et ce que dit Glacis est vrai`,
    async () => {
      const issues = new Set();
      await refuserPartout({
        ...sorte,
        pas: 2,
        dossierDeDepart: classeSauvegardee,
        geste: restaurer,
        /** Le message ne ment pas, et le dossier rebranché est entier. */
        constater: async (dossier, refus, rendu, dits) => {
          const branche = !!Store.dir,
            texte = dits.join(" | ");
          if (rendu === true) {
            egal(await etatEntier(dossier, refus), "après", "« restaurée », " + refus);
            issues.add("restaurée");
          } else if (rendu === RIEN_A_CHOISIR) vrai(sorte.parti, "la liste est vide, " + refus);
          else if (branche) {
            egal(await etatEntier(dossier, refus), "avant", "« impossible », " + refus);
            vrai(/impossible|n'a pas pu/i.test(texte), `l'échec est dit (${texte}), ${refus}`);
            issues.add("remise");
          } else {
            vrai(texte.includes("Dossier déconnecté"), `le débranchement est dit (${texte}), ${refus}`);
            issues.add("débranchée");
          }
          egal(await allumerGlacis(dossier), undefined, refus);
          await etatEntier(dossier, "rebranché, " + refus);
          egal(await preparations(dossier), [], refus);
        },
      });
      vrai(issues.has(sorte.parti ? "débranchée" : "remise"), "ce qui arrive : " + [...issues]);
    }
  );
}

export {
  ACTUEL,
  ANCIEN,
  classeSauvegardee,
  donneesDe,
  enTexte,
  eprouverLesCoupures,
  eprouverLesRefus,
  etatEntier,
  lEtatRemplaceEstGarde,
  preparations,
  questions,
  restaurer,
};
