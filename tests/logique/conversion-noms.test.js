// couvre: coeur/noms-des-formats.js coeur/conversion-noms.js
/* Conversion des noms (coeur/conversion-noms.js) : une donnée écrite avec les anciens noms courts est relue avec les
   noms entiers de la table ; idempotente (une donnée convertie ne change plus), rien de perdu (une propriété inconnue
   est gardée, dans le même ordre), copie de sauvegarde avant de réécrire un fichier du dossier. Les formes d'essai
   sont fabriquées ici ; la vraie table (coeur/noms-des-formats.js) est seulement contrôlée (noms permis, chemins). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { NOMS_DES_FORMATS } from "../../src/coeur/noms-des-formats.js";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";

const ESSAI = {
  outil: {
    description: "essai",
    sources: { "navigateur:essai": ["stylo", "surligneur"], seance: ["reglages.outils[]"] },
    autrefois: { couleur: "c", epaisseur: "e" },
    modules: [],
    applique: "2026-12-04",
  },
  poste: {
    description: "essai",
    sources: { "dossier:metiers": ["postes[]"], "dossier:jour": ["metiers.*.postes[]"] },
    autrefois: { nombre: "nb", elements: "els" },
    modules: [],
    applique: "2026-12-05",
  },
  element: {
    description: "essai : dans un objet renommé plus haut (« els » devenu « elements »)",
    sources: { "dossier:metiers": ["postes[].elements[]"] },
    autrefois: { texte: "t" },
    modules: [],
    applique: "2026-12-05",
  },
  operation: {
    description: "essai : seulement pour un type",
    sources: { "dossier:metiers": ["postes[].elements[]"] },
    quand: { type: "operation" },
    autrefois: { premier: "a" },
    modules: [],
    applique: "2026-12-05",
  },
  propose: {
    description: "essai : pas encore appliquée",
    sources: { "dossier:metiers": ["postes[]"] },
    autrefois: { identifiant: "id" },
    modules: [],
  },
};
const convertir = (source, valeur) => ConversionNoms.convertir(source, valeur, ESSAI);
// une donnée ancienne s'écrit ici comme dans son fichier, en texte JSON : ses noms courts ne sont pas ceux du code
const donneeAncienne = texte => JSON.parse(texte);

bloc("une donnée ancienne est relue avec les nouveaux noms, dans le même ordre, sans perdre l'inconnu", () => {
  const ancienne = donneeAncienne(
    '{"mine": "stylo", "stylo": {"c": "#123456", "e": 2, "inconnu": 1}, "surligneur": {"e": 0}}'
  );
  const { valeur, change } = convertir("navigateur:essai", ancienne);
  vrai(change, "quelque chose a changé");
  egal(valeur, {
    mine: "stylo",
    stylo: { couleur: "#123456", epaisseur: 2, inconnu: 1 },
    surligneur: { epaisseur: 0 },
    versionDesNoms: "2026-12-05",
  });
  egal(Object.keys(valeur.stylo), ["couleur", "epaisseur", "inconnu"], "l'ordre des propriétés est gardé");
  egal(
    ancienne.stylo,
    donneeAncienne('{"c": "#123456", "e": 2, "inconnu": 1}'),
    "la donnée lue n'est pas modifiée (copie)"
  );
});
bloc("idempotente : une donnée déjà convertie ne change plus", () => {
  const une = convertir("navigateur:essai", donneeAncienne('{"stylo": {"c": "#fff", "e": 1}}')).valeur;
  const deux = convertir("navigateur:essai", une);
  egal(deux.change, false);
  egal(deux.valeur, une);
  egal(convertir("navigateur:essai", { stylo: { couleur: "#fff" } }).change, false, "écrite avec les nouveaux noms");
});
bloc("chemins : listes, clés libres, formes imbriquées, condition « quand »", () => {
  const metiers = donneeAncienne(`{"postes": [
    {"id": "distrib", "nb": 2, "els": [{"t": "a", "type": "operation", "a": 3}, {"t": "b", "type": "texte", "a": 4}]},
    {"id": "date", "nb": 1}]}`);
  const { valeur } = convertir("dossier:metiers", metiers);
  egal(valeur.postes[0], {
    id: "distrib",
    nombre: 2,
    elements: [
      { texte: "a", type: "operation", premier: 3 },
      { texte: "b", type: "texte", ...donneeAncienne('{"a": 4}') },
    ],
  });
  egal(valeur.postes[1], { id: "date", nombre: 1 }, "la forme proposée (id) n'est pas appliquée");
  const jour = convertir(
    "dossier:jour",
    donneeAncienne('{"metiers": {"lundi": {"postes": [{"nb": 3}]}, "mardi": {"postes": []}}}')
  ).valeur;
  egal(jour.metiers.lundi.postes, [{ nombre: 3 }], "« * » : chaque valeur d'un objet aux clés libres");
  egal(
    convertir("seance", donneeAncienne('{"reglages": {"outils": [{"c": "rouge"}, "texte", null]}}')).valeur.reglages
      .outils,
    [{ couleur: "rouge" }, "texte", null]
  );
});
bloc(
  "l'ancien et le nouveau nom ensemble : la valeur de l'ancien l'emporte (écrite par un poste resté en arrière)",
  () => {
    const { valeur } = convertir("navigateur:essai", donneeAncienne('{"stylo": {"couleur": "#000", "c": "#fff"}}'));
    egal(valeur.stylo, { couleur: "#fff" });
  }
);
bloc("rien à faire : la même valeur, sans marque", () => {
  const liste = [1, 2];
  egal(convertir("dossier:prefs", liste).valeur, liste, "aucune forme appliquée pour cette source");
  egal(convertir("navigateur:essai", null).valeur, null);
  egal(convertir("navigateur:essai", { mine: "stylo" }), { valeur: { mine: "stylo" }, change: false });
});
bloc(
  "sources : une clé de Store devient « dossier:… », celle du jour « dossier:jour » ; version : la date la plus récente d'une forme appliquée",
  () => {
    egal(ConversionNoms.sourceDeCle("jour:2026-11-09"), "dossier:jour");
    egal(ConversionNoms.sourceDeCle("metiers"), "dossier:metiers");
    egal(ConversionNoms.version(ESSAI), "2026-12-05");
  }
);
bloc(
  "dossier : copie de sauvegarde d'abord (restaurable), puis fichiers réécrits ; une seconde fois, rien",
  async () => {
    const ecrits = [],
      ecrire = async (chemin, texte) => void ecrits.push([chemin, texte]);
    const chemin = cle => ({ metiers: "reglages/metiers.json", eleves: "reglages/eleves.json" })[cle];
    const ancien = JSON.stringify(donneeAncienne('{"postes": [{"id": "a", "nb": 2}]}'), null, 2);
    const textes = { metiers: ancien, eleves: '{"liste":[]}', absent: null, illisible: "{" };
    const resultat = await ConversionNoms.convertirDossier(textes, { chemin, ecrire, table: ESSAI });
    egal(resultat.convertis, ["metiers"]);
    egal(resultat.erreur, null);
    const dossier = "sauvegardes/" + resultat.sauvegarde + "/";
    vrai(resultat.sauvegarde.startsWith("avant-conversion-des-noms_2026-11-05_"), resultat.sauvegarde);
    egal(
      ecrits.map(([chemin]) => chemin),
      [
        dossier + "_en-cours.json",
        dossier + "reglages/metiers.json",
        dossier + "_sauvegarde.json",
        "reglages/metiers.json",
      ],
      "l'ordre : copie, manifeste en dernier, puis le fichier converti"
    );
    egal(ecrits[1][1], ancien, "la copie est le texte d'origine, octet pour octet");
    const manifeste = JSON.parse(ecrits[2][1]);
    egal([manifeste.version, manifeste.restaurable, manifeste.fichiers.length], [1, true, 1]);
    egal(manifeste.fichiers[0].sha256.length, 64);
    egal(JSON.parse(textes.metiers).postes, [{ id: "a", nombre: 2 }], "le texte rendu au stockage est converti");
    egal(textes.eleves, '{"liste":[]}', "un fichier sans ancien nom n'est pas touché");
    ecrits.length = 0;
    const encore = await ConversionNoms.convertirDossier(textes, { chemin, ecrire, table: ESSAI });
    egal([encore.convertis, ecrits.length], [[], 0], "déjà converti : ni copie ni écriture");
  }
);
bloc("dossier : si la copie échoue, rien n'est réécrit, mais les données rendues sont converties", async () => {
  const textes = { metiers: '{"postes":[{"nb":1}]}' };
  const resultat = await ConversionNoms.convertirDossier(textes, {
    chemin: () => "reglages/metiers.json",
    ecrire: async () => {
      throw new Error("disque plein");
    },
    table: ESSAI,
  });
  egal([resultat.sauvegarde, resultat.erreur?.message], [null, "disque plein"]);
  egal(JSON.parse(textes.metiers).postes, [{ nombre: 1 }]);
});
bloc("la vraie table : chaque forme est complète, ses noms nouveaux sont entiers et ne reprennent aucun ancien", () => {
  const identifiant = /^[a-zA-Z][a-zA-Z0-9]*$/,
    chemin = /^(|\[\]|(\*|[a-zA-Z][a-zA-Z0-9-]*)(\[\])?(\.(\*|[a-zA-Z][a-zA-Z0-9-]*)(\[\])?)*)$/;
  for (const [nom, forme] of Object.entries(NOMS_DES_FORMATS)) {
    vrai(typeof forme.description === "string" && forme.description.length > 10, nom + " : description");
    vrai(Object.keys(forme.sources).length > 0, nom + " : au moins une source");
    for (const [source, chemins] of Object.entries(forme.sources))
      for (const unChemin of chemins) vrai(chemin.test(unChemin), `${nom} : chemin « ${unChemin} » de ${source}`);
    const anciens = Object.values(forme.autrefois);
    vrai(anciens.length > 0, nom + " : au moins un nom");
    egal(new Set(anciens).size, anciens.length, nom + " : un ancien nom donné deux fois");
    for (const [nouveau, ancien] of Object.entries(forme.autrefois)) {
      vrai(identifiant.test(nouveau) && nouveau.length > 3, `${nom} : « ${nouveau} » n'est pas un nom entier`);
      vrai(!anciens.includes(nouveau), `${nom} : « ${nouveau} » est aussi un ancien nom (pas idempotent)`);
      vrai(ancien !== nouveau, nom + " : " + ancien);
    }
    vrai(Array.isArray(forme.modules) && forme.modules.length > 0, nom + " : modules");
    vrai(forme.applique === undefined || /^\d{4}-\d{2}-\d{2}$/.test(forme.applique), nom + " : date « applique »");
  }
});
bloc("la vraie table : deux formes au même endroit ne donnent pas deux noms à la même propriété", () => {
  const vus = new Map();
  for (const [nom, forme] of Object.entries(NOMS_DES_FORMATS))
    for (const [source, chemins] of Object.entries(forme.sources))
      for (const unChemin of chemins)
        for (const [nouveau, ancien] of Object.entries(forme.autrefois)) {
          const cle = `${source} ${unChemin} ${ancien} ${JSON.stringify(forme.quand || {})}`;
          vrai(!vus.has(cle) || vus.get(cle) === nouveau, `${nom} : ${cle} (${vus.get(cle)} / ${nouveau})`);
          vus.set(cle, nouveau);
        }
});
