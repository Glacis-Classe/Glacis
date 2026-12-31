// couvre: coeur/sauvegardes.js coeur/sauvegardes-lecture.js coeur/sauvegardes-menage.js coeur/sauvegardes-import.js
/* Une sauvegarde qu'on efface ou qu'on importe, courant coupé avant chaque changement du dossier : ce que montre la liste est
   toujours entier. Les sauvegardes qu'on fait : epreuves-sauvegarde. */
import { allumerGlacis, couperPartout, photo, unDossier } from "./dossier-a-pannes.mjs";
import { classeEtHuitSauvegardes, nomDuJour, poser, toutEstEntier } from "./sauvegardes-posees.mjs";
import { bloc, vrai } from "./verifications.mjs";
import { importerSauvegarde } from "../../src/coeur/sauvegardes-import.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";

/** Le dossier d'une sauvegarde rangée sur une clé. */
async function surLaCle(nom) {
  const cle = unDossier();
  await poser(cle, nom);
  return Object.entries(await photo(cle)).map(([chemin, texte]) =>
    Object.assign(new File([texte], chemin.split("/").pop()), { webkitRelativePath: "cle/" + chemin })
  );
}

bloc("effacer une copie, coupé à chaque étape : elle reste entière, ou elle n'est plus proposée", async () => {
  for (const sorte of ["entiere", "ancienne"]) {
    const nom = nomDuJour(3);
    await couperPartout({
      /** Une neuvième sauvegarde, à effacer. */
      dossierDeDepart: async () => {
        const dossier = await classeEtHuitSauvegardes();
        await poser(dossier, nom, sorte);
        return dossier;
      },
      /** Efface la copie. */
      geste: async dossier => {
        await allumerGlacis(dossier);
        await Sauvegarde.effacer(nom);
      },
      /** Effacée au bout ; coupée avant, jamais à moitié là. */
      constater: async (dossier, coupure) => {
        const liste = await toutEstEntier(dossier, coupure);
        if (coupure === "au bout") vrai(!Object.keys(await photo(dossier)).some(chemin => chemin.includes(nom)));
        vrai(liste.length >= 8, coupure);
      },
    });
  }
});

bloc("importer, coupé à chaque étape : rien d'incomplet dans la liste, rien n'est remplacé", async () => {
  const nom = "2026-09-04_14h05",
    choisis = await surLaCle(nom);
  let faite = false;
  await couperPartout({
    dossierDeDepart: classeEtHuitSauvegardes,
    /** Importe la sauvegarde de la clé. */
    geste: async dossier => {
      await allumerGlacis(dossier);
      await importerSauvegarde(choisis);
    },
    /** Toutes les sauvegardes proposées sont entières. */
    constater: async (dossier, coupure) => {
      faite = (await toutEstEntier(dossier, coupure)).includes(nom);
    },
  });
  vrai(faite, "menée au bout, elle est dans la liste");
});
