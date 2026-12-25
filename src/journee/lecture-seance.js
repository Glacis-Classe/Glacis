/* Lire une séance du cahier journal : son objectif, ses étapes numérotées (titre, durée, avec qui, détail) et le texte qui
   les entoure ; lire son matériel : ce qu'il faut sortir, les documents cités, les outils de Glacis. Écrire dans une étape
   si elle se fait avec l'enseignant ou en autonomie.
   Couche : fonctions (journee/). N'emploie rien : employé par la séance d'une activité (seance-preparee.js), les
     documents liés à une activité (rapport.js), la carte « En ce moment » et le panneau d'une activité (preparer/).
   Données : aucune ; le texte vient du cahier journal (contenu, materiel). Seule la parenthèse d'une étape, « (8 min, avec
     l'enseignant) », peut être réécrite (avecQuiDansLEtape) ; tout le reste est rendu tel quel.
   Accroches : aucune.
   Pourquoi ainsi : la séance s'écrit librement (Glacis, Word). Ce qui n'est pas reconnu reste affiché tel quel, à sa
     place : rien ne se perd, et une séance sans numéros se lit comme avant. */

/** Une étape numérotée d'une séance ; minutes : sa durée écrite « (10 min) », 0 si elle n'est pas dite ; avec : avec
 *  l'enseignant ou en autonomie, si l'étape le dit elle-même. Une phase d'une fiche de préparation (seance-preparee.js) a en
 *  plus sa modalité (« Binômes ») et la consigne des élèves ; son détail est ce que fait l'enseignant.
 *  @typedef {{titre: string, detail: string, minutes: number, avec?: boolean, modalite?: string, consigne?: string}}
 *  EtapeDeSeance */
/** Une séance lue : avant et apres sont les lignes sans numéro, avant la première étape et après la dernière.
 *  @typedef {{objectif: string, avant: string[], etapes: EtapeDeSeance[], apres: string[]}} SeanceLue */

/** La durée d'une étape, et avec qui elle se fait : « (10 min) », « (env. 10 min.) », « (10 min, autonomie) »,
 *  « (avec l'enseignant) ». Une parenthèse qui dit autre chose reste dans le texte. */
const MINUTES = String.raw`(?:env\.?\s*)?\d+\s*min\.?`,
  QUI = String.raw`(?:en )?autonomie|avec (?:l['’]enseignante?|(?:le |la )?ma[iî]tre(?:sse)?|moi)`,
  DUREE_ET_QUI = new RegExp(
    String.raw`\s*\((?:(${MINUTES})(?:\s*,\s*(${QUI}))?|(${QUI})(?:\s*,\s*(${MINUTES}))?)\)\s*`,
    "i"
  );
/** Là où une séance écrite sur une seule ligne se coupe : « · » devant un numéro, un objectif ou un critère ; la suite
 *  reportée d'un autre jour est suivie de « · puis : » (preparer/apres-classe-reports.js). */
const COUPURE = /\n|\s·\s(?:puis\s*:\s*)?(?=\d+\s*[.)]\s|objectifs?\s*:|réussite\s*:|critères?\b)/i;
/** Au-delà, ce n'est plus un titre d'étape : on cherche un « : » pour le couper. */
const TITRE_LE_PLUS_LONG = 60;

/** Le début d'une étape : son numéro, puis son texte. */
const NUMERO = /^(\d+)\s*[.)]\s*([\s\S]+)$/;

/** Ce que dit la parenthèse d'une étape : sa durée telle qu'elle est écrite, et avec qui.
 *  @param {?RegExpMatchArray} parenthese @returns {{duree: string, avec: boolean|undefined}} */
function lireLaParenthese(parenthese) {
  const [, dureeDAbord, quiEnsuite, quiDAbord, dureeEnsuite] = parenthese || [],
    qui = quiEnsuite || quiDAbord;
  return { duree: dureeDAbord || dureeEnsuite || "", avec: qui ? !/autonomie/i.test(qui) : undefined };
}

/** Une étape sans son numéro, coupée en titre, durée, avec qui et détail. @param {string} texte @returns {EtapeDeSeance} */
function lireEtape(texte) {
  const parenthese = texte.match(DUREE_ET_QUI),
    { duree, avec } = lireLaParenthese(parenthese);
  let titre = texte,
    detail = "";
  if (parenthese) {
    const debut = /** @type {number} */ (parenthese.index);
    titre = texte.slice(0, debut);
    detail = texte.slice(debut + parenthese[0].length).replace(/^[\s:.;,]+/, "");
  }
  const deuxPoints = titre.search(/\s:\s/);
  if ((!detail || titre.length > TITRE_LE_PLUS_LONG) && deuxPoints > 2 && deuxPoints <= TITRE_LE_PLUS_LONG) {
    detail = [titre.slice(deuxPoints + 3), detail].filter(Boolean).join(" ; ");
    titre = titre.slice(0, deuxPoints);
  }
  return {
    titre: titre.trim().replace(/[.;,]$/, ""),
    detail: detail.trim(),
    minutes: Number(duree.match(/\d+/)?.[0] ?? 0),
    ...(avec === undefined ? {} : { avec }),
  };
}

/** Lit la séance d'une activité. Les étapes se suivent à partir de 1 ; une ligne sans numéro entre deux étapes appartient
 *  à celle qui la précède. @param {string|null|undefined} contenu @returns {SeanceLue} */
function lireSeance(contenu) {
  /** @type {SeanceLue} */
  const seance = { objectif: "", avant: [], etapes: [], apres: [] };
  // un objectif collé à la fin d'une phrase commence une ligne
  const texte = String(contenu || "").replace(/([.!?])\s+(?=Objectifs?\s*:)/g, "$1\n");
  for (const ligne of texte.split(COUPURE).map(morceau => morceau.trim())) {
    if (!ligne) continue;
    const objectif = ligne.match(/^objectifs?\s*:\s*([\s\S]+)$/i),
      etape = ligne.match(NUMERO),
      derniere = seance.etapes.at(-1);
    if (objectif && !seance.objectif) seance.objectif = objectif[1].replace(/\s·\s?$/, "");
    else if (etape && Number(etape[1]) === seance.etapes.length + 1) {
      if (derniere) derniere.detail = [derniere.detail, ...seance.apres].filter(Boolean).join("\n");
      seance.apres = [];
      seance.etapes.push(lireEtape(etape[2]));
    } else (derniere ? seance.apres : seance.avant).push(ligne);
  }
  if (!seance.etapes.length) seance.avant = seance.avant.flatMap(ligne => ligne.split(/\s·\s/));
  return seance;
}

/** Ce qui s'écrit dans une étape. @param {boolean} avec */
const motDeLaPresence = avec => (avec ? "avec l'enseignant" : "autonomie");

/** Une étape où la parenthèse dit avec qui elle se fait ; la durée et le reste du texte ne bougent pas.
 *  @param {string} texte sans son numéro @param {boolean|undefined} avec undefined : plus rien n'est dit @returns {string} */
function etapeAvecQui(texte, avec) {
  const parenthese = texte.match(DUREE_ET_QUI),
    { duree } = lireLaParenthese(parenthese),
    dits = [duree, avec === undefined ? "" : motDeLaPresence(avec)].filter(Boolean),
    ecrite = dits.length ? ` (${dits.join(", ")})` : "";
  // sans parenthèse, elle se place à la fin du titre, avant les deux-points
  const finDuTitre = texte.search(/\s:\s/),
    place = parenthese?.index ?? (finDuTitre > 0 ? finDuTitre : texte.length),
    ancienne = parenthese ? parenthese[0].trimEnd() : "";
  return `${texte.slice(0, place)}${ecrite}${texte.slice(place + ancienne.length)}`;
}

/** Le texte d'une séance où une étape dit qu'elle se fait avec l'enseignant (true) ou en autonomie (false), ou ne le dit plus
 *  (undefined). @param {string} contenu @param {number} rangDeLEtape 0 : la première @param {boolean|undefined} avec
 *  @returns {string} */
function avecQuiDansLEtape(contenu, rangDeLEtape, avec) {
  const separateurs = contenu.match(new RegExp(COUPURE, "gi")) || [];
  let numero = 0;
  return contenu
    .split(COUPURE)
    .map((morceau, rang) => {
      const etape = morceau.trim().match(NUMERO);
      if (etape && Number(etape[1]) === numero + 1) numero++;
      if (!etape || numero !== rangDeLEtape + 1 || Number(etape[1]) !== numero) return [morceau, separateurs[rang]];
      const texte = etape[2],
        debut = morceau.lastIndexOf(texte);
      return [`${morceau.slice(0, debut)}${etapeAvecQui(texte, avec)}`, separateurs[rang]];
    })
    .flat()
    .join("");
}

/** Lit le matériel d'une activité, une chose par ligne ou séparées par « · » : « Documents : … » et « Outils Glacis : … »
 *  à part. @param {string|null|undefined} texte @returns {{materiel: string[], documents: string[], outils: string[]}} */
function lireMateriel(texte) {
  /** @type {{materiel: string[], documents: string[], outils: string[]}} */
  const ressources = { materiel: [], documents: [], outils: [] };
  for (const morceau of String(texte || "").split(/\s·\s|\n/)) {
    const [, genre, noms] = morceau.match(/^\s*(documents?|outils? glacis)\s*:\s*(.*)$/i) || [];
    // la virgule d'une parenthèse ne sépare pas deux noms : « Horloge (demi-heures, quarts d'heure) »
    if (genre) ressources[/^d/i.test(genre) ? "documents" : "outils"].push(...noms.split(/[,;]\s*(?![^(]*\))/));
    else ressources.materiel.push(morceau);
  }
  for (const liste of Object.values(ressources))
    liste.splice(0, liste.length, ...liste.map(nom => nom.trim()).filter(Boolean));
  return ressources;
}

export { lireSeance, avecQuiDansLEtape, lireMateriel };
