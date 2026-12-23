/* Plafond collant (garde-fou G1, docs/REGLES_DU_CODE.md § 3) : un fichier ancien qu'on retouche ne garde pas un plafond
   au-dessus de sa taille réelle.

   Pourquoi : un plafond ne baisse que lorsqu'on lance « npm run plafonds ». Sans cela, un fichier gelé à 995 lignes,
   retouché puis ramené à 700, garde sa marge de 295 lignes et peut regrossir sans rien déclencher. Ici, la mesure du jour
   des seuls fichiers touchés par le commit remplace leur plafond quand elle est plus basse : le cliquet se resserre au
   fil des retouches, sans attendre une intégration.

   Les deux fonctions de calcul ne lisent ni ne touchent aucun fichier ; la lecture de Git est à part. Elles sont
   appelées par build/plafonds.mjs (--coller, et --verifier avec --fichiers ou --depuis). */
import { execFileSync } from "node:child_process";

/** Les marges laissées sur les fichiers touchés : un plafond plus haut que la mesure du jour.
 *  @param {Record<string, Record<string, number>>} enregistres « fichier » -> « règle » -> plafond gelé
 *  @param {Record<string, Record<string, number>>} mesures « fichier » -> « règle » -> valeur d'aujourd'hui
 *  @param {string[]} touches les fichiers modifiés
 *  @returns {{ fichier: string, regle: string, plafond: number, mesure: number }[]} */
function plafondsLaches(enregistres, mesures, touches) {
  const laches = [];
  for (const fichier of touches)
    for (const [regle, plafond] of Object.entries(enregistres[fichier] ?? {})) {
      const mesure = mesures[fichier]?.[regle] ?? 0;
      if (mesure < plafond) laches.push({ fichier, regle, plafond, mesure });
    }
  return laches;
}

/** Les plafonds où chaque marge des fichiers touchés est resserrée sur la mesure du jour : une règle revenue à zéro et un
 *  fichier sans plus aucune règle disparaissent de la liste. Un fichier non touché n'est jamais modifié.
 *  @param {Record<string, Record<string, number>>} enregistres les plafonds enregistrés (non modifiés)
 *  @param {{ fichier: string, regle: string, mesure: number }[]} laches ce que rend plafondsLaches
 *  @returns {Record<string, Record<string, number>>} */
function plafondsResserres(enregistres, laches) {
  const resserres = structuredClone(enregistres);
  for (const { fichier, regle, mesure } of laches) {
    if (mesure > 0) resserres[fichier][regle] = mesure;
    else delete resserres[fichier][regle];
    if (!Object.keys(resserres[fichier]).length) delete resserres[fichier];
  }
  return resserres;
}

/** Les fichiers modifiés selon Git : depuis la référence donnée, sinon depuis le dernier commit (indexés ou non). Un
 *  fichier renommé compte pour ses deux noms (l'ancien perd son plafond, le nouveau doit déjà tenir le sien).
 *  @param {string} racine le dossier du dépôt
 *  @param {string} [reference] une branche ou un commit (« origin/essai »)
 *  @returns {string[]} */
function fichiersModifies(racine, reference = "HEAD") {
  const sortie = execFileSync("git", ["diff", reference, "--name-only", "--no-renames"], {
    cwd: racine,
    encoding: "utf8",
  });
  return sortie.split("\n").filter(Boolean);
}

/** Met le fichier des plafonds dans l'index de Git : la garde avant commit l'a réécrit, il part avec le commit.
 *  @param {string} racine le dossier du dépôt
 *  @param {string} fichier le chemin du fichier des plafonds */
function indexer(racine, fichier) {
  execFileSync("git", ["add", fichier], { cwd: racine });
}

export { plafondsLaches, plafondsResserres, fichiersModifies, indexer };
