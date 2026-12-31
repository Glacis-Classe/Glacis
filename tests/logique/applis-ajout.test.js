// couvre: applis/applis-ajout.js
/* Ajouter une appli reçue (Explorer › Applis) : ce qui est copié dans « Applis », et ce qui ne l'est jamais. Appli fictive. */
import { fichiersDuDossier, lireFichier, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Applis } from "../../src/applis/applis.js";
import "../../src/applis/applis-ajout.js";

/** Les fichiers d'un dossier choisi par l'enseignant. */
const choisis = chemins =>
  chemins.map(chemin =>
    Object.assign(new File([`neuf : ${chemin}`], chemin.split("/").at(-1)), { webkitRelativePath: chemin })
  );

bloc("les données de la classe restent, même si l'appli copiée écrit « Donnees » ou « DONNEES. »", async () => {
  relierUnDossier({ "Applis/jeu/index.html": "ancien", "Applis/jeu/donnees/scores.json": { classe: 12 } });
  const { nom, liste } = Applis.fichiersAImporter(
    choisis([
      "jeu/index.html",
      "jeu/images/a.svg",
      "jeu/donnees/scores.json",
      "jeu/Donnees/scores.json",
      "jeu/DONNEES./x.json",
    ]),
    true
  );
  egal([nom, liste.map(({ parts }) => parts.join("/"))], ["jeu", ["index.html", "images/a.svg"]]);
  await Applis.copierLesFichiers(await Store.sousDossier(["Applis", nom], true), liste);
  egal(await fichiersDuDossier(), [
    "Applis/jeu/donnees/scores.json",
    "Applis/jeu/images/a.svg",
    "Applis/jeu/index.html",
  ]);
  egal(await lireFichier("Applis/jeu/donnees/scores.json"), { classe: 12 });
});
bloc("un dossier sans page est refusé, une page seule est rangée dans un dossier à son nom", () => {
  vrai(
    /aucune page HTML/.test(Applis.fichiersAImporter(choisis(["jeu/script.js", "jeu/donnees/a.html"]), true).refus[0])
  );
  const { nom, liste } = Applis.fichiersAImporter([new File([""], "Donnees.html")], false);
  egal([nom, liste.length, liste[0].parts], ["Donnees", 1, ["Donnees.html"]]);
});
