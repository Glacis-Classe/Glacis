// couvre: coeur/sauvegardes.js coeur/sauvegardes-lecture.js coeur/sauvegardes-menage.js
/* Sauvegardes faites quand tout va mal : courant coupé avant chaque changement du dossier. Une sauvegarde
   de la liste est toujours entière ; celles qui servent encore restent ; les données de la classe ne bougent pas. Effacer et
   importer : epreuves-copies ; le disque qui refuse : epreuves-sauvegarde-refus-durable et -refus-passager ; la clé retirée : epreuves-sauvegarde-cle-retiree ; le ménage : epreuves-menage. */
import { couperPartout } from "./dossier-a-pannes.mjs";
import { classeEtHuitSauvegardes, sauvegarder, toutEstEntier } from "./sauvegardes-posees.mjs";
import { bloc, vrai } from "./verifications.mjs";

bloc(
  "sauvegarde : courant coupé à chaque étape, ménage compris : la liste ne montre que des copies entières",
  async () => {
    const essayees = await couperPartout({
      dossierDeDepart: classeEtHuitSauvegardes,
      geste: sauvegarder,
      /** Les huit d'avant, ou sept et la nouvelle ; aucune à moitié effacée. */
      constater: async (dossier, coupure) => {
        const liste = await toutEstEntier(dossier, coupure);
        vrai(liste.length >= 8, `${liste.length} sauvegardes, ${coupure}`);
      },
    });
    vrai(essayees > 30, "chaque étape est coupée, une par une");
  }
);
