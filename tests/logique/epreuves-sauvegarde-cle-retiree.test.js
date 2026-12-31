// couvre: coeur/sauvegardes.js coeur/sauvegardes-menage.js coeur/sauvegardes-lecture.js
/* La clé USB est retirée pendant une sauvegarde ou un effacement, à chaque étape : plus rien ne répond, et tout parait absent. */
import { allumerGlacis, refuserPartout } from "./dossier-a-pannes.mjs";
import { classeEtHuitSauvegardes, nomDuJour, sauvegarder, toutEstEntier } from "./sauvegardes-posees.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";

bloc(
  "sauvegarde ou effacement, la clé retirée à chaque étape : jamais « faite » à tort, rien d'incomplet au retour",
  async () => {
    const ancienne = nomDuJour(56);
    /** Efface la plus ancienne ; rend vrai si c'est fait. */
    const effacer = async dossier => {
      await allumerGlacis(dossier);
      return Sauvegarde.effacer(ancienne).then(() => true);
    };
    for (const geste of [sauvegarder, effacer])
      await refuserPartout({
        parti: true,
        dossierDeDepart: classeEtHuitSauvegardes,
        geste,
        /** La clé remise, les sauvegardes de la liste sont entières, et ce qui a été dit fait l'est. */
        constater: async (dossier, refus, rendu) => {
          egal(await allumerGlacis(dossier), undefined);
          const liste = await toutEstEntier(dossier, refus);
          if (geste === sauvegarder) vrai(liste.length >= 8, `${liste.length} sauvegardes, ${refus}`);
          if (rendu !== true) return;
          if (geste === effacer) vrai(!liste.includes(ancienne), "effacée, " + refus);
          else
            vrai(
              liste.some(nom => !nom.includes("-00-000_abcde")),
              "elle y est, " + refus
            );
        },
      });
  }
);
