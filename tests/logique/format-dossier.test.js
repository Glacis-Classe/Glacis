// couvre: coeur/format-dossier.js
/* Numéro de format du dossier de la classe (coeur/format-dossier.js) : lecture du numéro (absent, illisible, non
   valable), dossier plus récent, texte écrit, migrations rangées par numéro et passées dans l'ordre. Le dossier en
   lecture seule et les dossiers témoins 6.0.0 et 6.0.1 sont vérifiés dans la page (tests/format_dossier.py). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { FormatDossier } from "../../src/coeur/format-dossier.js";

bloc("numéro lu : absent ou non valable → 1 ; illisible → null ; un entier de 1 ou plus est gardé", () => {
  egal(FormatDossier.numero(null), 1, "fichier absent : format 1 (Glacis 6.0.1 ou avant)");
  egal(FormatDossier.numero('{"formatVersion": 2}'), 2, "numéro 2");
  egal(FormatDossier.numero('{"formatVersion": 7}'), 7, "numéro 7");
  egal(FormatDossier.numero("{}"), 1, "pas de numéro");
  egal(FormatDossier.numero('{"formatVersion": "3"}'), 1, "un texte n'est pas un numéro");
  egal(FormatDossier.numero('{"formatVersion": 0}'), 1, "zéro n'est pas un numéro");
  egal(FormatDossier.numero('{"formatVersion": 2.5}'), 1, "un nombre à virgule n'est pas un numéro");
  egal(FormatDossier.numero('{"formatVer'), null, "fichier à moitié écrit : illisible");
});

bloc("plus récent : seulement un numéro plus grand que celui de cette version", () => {
  vrai(!FormatDossier.plusRecent(FormatDossier.ACTUEL), "le numéro actuel");
  vrai(!FormatDossier.plusRecent(1), "un numéro plus petit");
  vrai(!FormatDossier.plusRecent(null), "illisible");
  vrai(FormatDossier.plusRecent(FormatDossier.ACTUEL + 1), "un numéro plus grand");
});

bloc("texte écrit : le numéro actuel, relu tel quel", () => {
  egal(FormatDossier.texte(), '{\n  "formatVersion": 2\n}', "texte du fichier");
  egal(FormatDossier.numero(FormatDossier.texte()), FormatDossier.ACTUEL, "relu");
});

bloc(
  "migrations rangées par numéro, sans trou, jusqu'au format actuel ; la conversion des noms est la migration 1",
  () => {
    FormatDossier.MIGRATIONS.forEach((migration, i) => {
      egal(migration.depuis, i + 1, `migration ${i + 1} : depuis`);
      egal(migration.vers, i + 2, `migration ${i + 1} : vers`);
    });
    egal(FormatDossier.MIGRATIONS.at(-1).vers, FormatDossier.ACTUEL, "la dernière mène au format actuel");
    vrai(/conversion des noms/.test(FormatDossier.MIGRATIONS[0].nom), "migration 1 : conversion des noms");
    vrai(FormatDossier.MIGRATIONS[0].aChaqueLecture, "migration 1 refaite à chaque lecture (postes restés en 6.0.0)");
    egal(FormatDossier.migrationsAFaire(1).length, FormatDossier.MIGRATIONS.length, "format 1 : toutes");
    egal(
      FormatDossier.migrationsAFaire(FormatDossier.ACTUEL),
      FormatDossier.MIGRATIONS.filter(migration => migration.aChaqueLecture),
      "format actuel : celles de chaque lecture"
    );
  }
);

bloc("migrer : un dossier au format 1 est converti, copie restaurable d'abord ; une seconde fois, rien", async () => {
  const ecrits = [],
    acces = {
      chemin: cle => "reglages/" + cle + ".json",
      ecrire: async (chemin, texte) => ecrits.push({ chemin, texte }),
    };
  const ancien = '{"postes": [{"id": "date", "nom": "Date", "nb": 1}]}'; // l'ancien nom « nb »
  const textes = { metiers: ancien, eleves: null };
  const resultats = await FormatDossier.migrer(textes, 1, acces);
  egal(resultats.length, 1, "une migration passée");
  egal(resultats[0].convertis, ["metiers"], "le fichier ancien est converti");
  vrai(resultats[0].sauvegarde?.startsWith("avant-conversion-des-noms_"), "copie avant la conversion");
  vrai(
    ecrits[0].chemin.endsWith("_en-cours.json") && ecrits.at(-1).chemin === "reglages/metiers.json",
    "copie d'abord, fichier ensuite"
  );
  egal(JSON.parse(textes.metiers).postes[0].nombre, 1, "texte remplacé sur place par sa nouvelle forme");
  const encore = await FormatDossier.migrer(textes, FormatDossier.ACTUEL, acces);
  egal(encore[0].convertis, [], "une seconde fois : rien à convertir");
});
