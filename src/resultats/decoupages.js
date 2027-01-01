/* Résultats · les découpages de l'année (5 périodes, 3 trimestres, 2 semestres) et l'appréciation que chacun range.
   Couche : fonctions (resultats/). N'emploie rien : des calculs sur les résultats reçus en argument.
   Données : change la copie des résultats qu'on lui donne (`lsu.nombrePeriodes`, `reglages.calquer`, `appr`), sans
     l'enregistrer.
   Accroches : aucune ; Resultats.donnees() range chaque copie de travail par ici.
   Pourquoi ainsi : une appréciation appartient à la période où elle a été écrite, pas à son numéro. Celles du découpage
     choisi sont sous leur numéro (« 1 »), celles des autres sous leur nom (« P1 », « T1 », « S1 ») : une version de Glacis
     qui ne connaît que les numéros les garde, et y change ou y efface un prénom comme ailleurs. Chacune porte aussi la
     lettre de son découpage : si un autre poste en change au même moment, elle est remise à sa place, jamais lue pour une
     autre période. */

/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */
/** @typedef {import("./resultats.js").ReglagesDeNotation} ReglagesDeNotation */
/** Un découpage de l'année dans le livret. @typedef {{lettre: string, n: string, periodes: number[][]}} DecoupageLsu */
/** Un texte écrit dans une période d'un autre découpage. @typedef {{periode: string, texte: string}} TexteDUneAutrePeriode */

/** Les découpages de l'année dans le livret (5 périodes, 3 trimestres, 2 semestres) et les périodes de l'appli (P1 à P5) qui composent chacun.
 *  @type {Record<number, DecoupageLsu>} */
const LSU_DECOUPE = {
  5: { lettre: "P", n: "5 périodes", periodes: [[1], [2], [3], [4], [5]] },
  3: { lettre: "T", n: "3 trimestres", periodes: [[1, 2], [3], [4, 5]] },
  2: {
    lettre: "S",
    n: "2 semestres",
    periodes: [
      [1, 2, 3],
      [4, 5],
    ],
  },
};
/** Le découpage d'une classe qui n'a encore aucun résultat, et celui des classes commencées avant qu'il soit toujours écrit. */
const DECOUPAGE_D_UNE_CLASSE_NEUVE = 2,
  DECOUPAGE_D_AVANT = 5;

/** La lettre du découpage choisi. @param {Donnees} donnees */
const lettreDuDecoupage = donnees => LSU_DECOUPE[donnees.lsu.nombrePeriodes].lettre;
/** Le nom sous lequel ces résultats rangent une période : son numéro dans le découpage choisi, son nom entier dans un autre.
 *  @param {Donnees} donnees @param {string} lettre @param {number} numero */
const cleDeLaPeriode = (donnees, lettre, numero) =>
  lettre === lettreDuDecoupage(donnees) ? String(numero) : lettre + numero;

/** Vrai si rien n'a encore été noté, écrit ni prévu dans ces résultats. @param {Donnees} donnees */
const sansAucunResultat = ({ competences, evals, appr }) =>
  !competences?.length && !Object.keys(evals || {}).length && !Object.keys(appr || {}).length;
/** Vrai si un texte rangé sous un numéro n'a pas été écrit dans un semestre. Sans lettre, il vient d'une version de Glacis qui
 *  lisait cinq périodes là où aucun découpage n'est écrit. @param {Donnees} donnees */
const aDesTextesHorsDesSemestres = ({ appr }) =>
  Object.entries(appr || {}).some(
    ([cle, appreciations]) =>
      /^\d$/.test(cle) &&
      Object.values(appreciations).some(
        ({ decoupage }) => decoupage !== LSU_DECOUPE[DECOUPAGE_D_UNE_CLASSE_NEUVE].lettre
      )
  );
/** Vrai si ces semestres supposés sont bien ceux de cette classe : aucun texte écrit ailleurs que dans un semestre, aucune compétence
 *  venue d'une classe déjà commencée ou d'une version qui lit cinq périodes. @param {Donnees} donnees @param {string[]} connues */
const semestresConfirmes = (donnees, connues) =>
  !aDesTextesHorsDesSemestres(donnees) && donnees.competences.every(({ id }) => connues.includes(id));
/** Les identifiants des compétences. @param {Donnees} donnees */
const identifiants = donnees => donnees.competences.map(({ id }) => id);
/** Ce qu'on sait du dossier de la classe : `enAttente`, il existe mais n'est pas encore lu ; `resultatsLus`, son fichier des
 *  résultats a été lu ou écrit. @typedef {{enAttente: boolean, resultatsLus: boolean}} EtatDuDossier */
/** Donne un découpage aux résultats qui n'en ont pas : deux semestres, montrés partout, pour une classe neuve. Un choix déjà écrit
 *  ne change jamais ; une classe dont le dossier n'est pas encore là n'est pas une classe neuve. Tant que le fichier des résultats
 *  n'est pas connu, les semestres sont seulement supposés (`semestresSupposes`, avec les compétences d'alors) : ce fichier peut encore arriver, et dire le sien.
 *  @param {Donnees} donnees @param {EtatDuDossier} dossier */
function choisirUnDecoupage(donnees, { enAttente, resultatsLus }) {
  const supposes = donnees.semestresSupposes;
  delete donnees.semestresSupposes;
  const livret = (donnees.lsu ||= /** @type {Donnees["lsu"]} */ ({}));
  if (LSU_DECOUPE[livret.nombrePeriodes]) return;
  const neuve = supposes ? semestresConfirmes(donnees, supposes) : !enAttente && sansAucunResultat(donnees);
  livret.nombrePeriodes = neuve ? DECOUPAGE_D_UNE_CLASSE_NEUVE : DECOUPAGE_D_AVANT;
  if (!neuve) return;
  if (enAttente || !resultatsLus) donnees.semestresSupposes = identifiants(donnees);
  donnees.reglages = /** @type {ReglagesDeNotation} */ ({ calquer: true, ...donnees.reglages });
}
/** Retire de résultats à enregistrer un découpage que personne n'a choisi, tant que ceux du dossier ne sont pas connus : il
 *  passerait pour un choix, et prendrait la place du leur. @param {Donnees} donnees
 *  @param {Donnees} enregistrees ce qui est déjà enregistré @param {boolean} enAttente le dossier n'est pas encore lu */
function oublierLeDecoupageSuppose(donnees, enregistrees, enAttente) {
  const cinqSupposees =
    enAttente && !LSU_DECOUPE[enregistrees.lsu?.nombrePeriodes] && donnees.lsu?.nombrePeriodes === DECOUPAGE_D_AVANT;
  if (donnees.semestresSupposes && donnees.lsu?.nombrePeriodes) donnees.semestresSupposes = identifiants(donnees);
  if (cinqSupposees || donnees.semestresSupposes) donnees.lsu = { ...enregistrees.lsu };
  if (donnees.semestresSupposes && donnees.reglages?.calquer) {
    const { calquer: _suppose, ...reglages } = donnees.reglages;
    donnees.reglages = /** @type {ReglagesDeNotation} */ (reglages);
  }
}

/** Deux textes d'une même appréciation : l'un sous l'autre, sauf s'il en manque un ou s'ils disent la même chose.
 *  @param {string|undefined} ancien @param {string|undefined} actuel */
const textesReunis = (ancien, actuel) => [...new Set([ancien, actuel])].filter(Boolean).join("\n");
/** Deux appréciations d'une même période : aucun texte n'est perdu ; pour le reste, l'actuelle l'emporte.
 *  @param {Appreciation} ancienne @param {Appreciation} actuelle @returns {Appreciation} */
function appreciationsReunies(ancienne, actuelle) {
  const disciplines = { ...ancienne.disciplines, ...actuelle.disciplines };
  for (const discipline of Object.keys(disciplines))
    disciplines[discipline] = textesReunis(ancienne.disciplines?.[discipline], actuelle.disciplines?.[discipline]);
  return {
    ...ancienne,
    ...actuelle,
    generale: textesReunis(ancienne.generale, actuelle.generale),
    disciplines,
    positionnements: { ...ancienne.positionnements, ...actuelle.positionnements },
  };
}

/** Une appréciation qui n'est pas sous le bon nom, et celui qu'il lui faut (`place`).
 *  @typedef {{cle: string, place: string, eleve: string, appreciation: Appreciation}} AppreciationARanger */
/** Les appréciations d'une période qui n'y sont pas à leur place. @param {Donnees} donnees @param {string} cle le nom sous lequel elles sont
 *  @returns {AppreciationARanger[]} */
function appreciationsARanger(donnees, cle) {
  const [, nommee, chiffre] = /^([PTS]?)(\d)$/.exec(cle) || [];
  if (!chiffre) return [];
  const { lettre: choisi, periodes } = LSU_DECOUPE[donnees.lsu.nombrePeriodes],
    numero = Number(chiffre),
    // un numéro que le découpage choisi n'a pas : écrit avant un changement, par une version qui ne le notait pas
    parDefaut = numero <= periodes.length ? choisi : LSU_DECOUPE[DECOUPAGE_D_AVANT].lettre;
  return Object.entries(donnees.appr[cle] || {})
    .map(([eleve, appreciation]) => {
      const lettre = nommee || appreciation?.decoupage || parDefaut;
      return { cle, place: cleDeLaPeriode(donnees, lettre, numero), eleve, appreciation };
    })
    .filter(({ place }) => place !== cle);
}
/** Remet chaque appréciation dans sa période : celles qui sont sous un numéro mais viennent d'un autre découpage vont sous leur nom,
 *  celles du découpage choisi reviennent sous leur numéro. Ne change rien quand tout est déjà à sa place. @param {Donnees} donnees */
function rangerLesAppreciations(donnees) {
  donnees.appr ||= {};
  const aRanger = Object.keys(donnees.appr).flatMap(cle => appreciationsARanger(donnees, cle));
  for (const { cle, eleve } of aRanger) {
    delete donnees.appr[cle][eleve];
    if (!Object.keys(donnees.appr[cle]).length) delete donnees.appr[cle];
  }
  for (const { place, eleve, appreciation } of aRanger) {
    const periode = (donnees.appr[place] ||= {}),
      presente = periode[eleve];
    // sous un numéro, elle vient d'être écrite ; sous un nom, elle attendait
    const [ancienne, actuelle] = /^\d/.test(place) ? [appreciation, presente] : [presente, appreciation];
    periode[eleve] = presente ? appreciationsReunies(ancienne, actuelle) : appreciation;
  }
}

/** Passe à un autre découpage : chaque appréciation reste dans la période où elle a été écrite, et celles du nouveau découpage
 *  reviennent. @param {Donnees} donnees @param {number} nombrePeriodes */
function changerDeDecoupage(donnees, nombrePeriodes) {
  const lettre = lettreDuDecoupage(donnees);
  for (const saisie of donnees.suiviDuClasseur?.aVerifier || []) saisie.decoupage ||= lettre;
  for (const [cle, appreciations] of Object.entries(donnees.appr || {}))
    if (/^\d/.test(cle)) for (const appreciation of Object.values(appreciations)) appreciation.decoupage ||= lettre;
  donnees.lsu.nombrePeriodes = nombrePeriodes;
  delete donnees.semestresSupposes;
  rangerLesAppreciations(donnees);
}

/** Ce qui a été écrit pour un élève, dans les autres découpages, sur les mêmes semaines qu'une période du découpage choisi.
 *  @param {Donnees} donnees @param {number} numero la période du découpage choisi @param {string} eleve
 *  @param {string} champ « g » (générale) ou une discipline @returns {TexteDUneAutrePeriode[]} */
function textesDesAutresDecoupages(donnees, numero, eleve, champ) {
  const { lettre: choisi, periodes } = LSU_DECOUPE[donnees.lsu.nombrePeriodes],
    couvertes = periodes[numero - 1] || [];
  return Object.values(LSU_DECOUPE)
    .filter(({ lettre }) => lettre !== choisi)
    .reverse() // les périodes, puis les trimestres, puis les semestres
    .flatMap(({ lettre, periodes: autres }) =>
      autres.flatMap((groupe, rang) => {
        const appreciation = donnees.appr?.[lettre + (rang + 1)]?.[eleve],
          texte = (champ === "g" ? appreciation?.generale : appreciation?.disciplines?.[champ])?.trim();
        return texte && groupe.some(periode => couvertes.includes(periode))
          ? [{ periode: lettre + (rang + 1), texte }]
          : [];
      })
    );
}

export {
  LSU_DECOUPE,
  lettreDuDecoupage,
  cleDeLaPeriode,
  choisirUnDecoupage,
  oublierLeDecoupageSuppose,
  appreciationsReunies,
  rangerLesAppreciations,
  changerDeDecoupage,
  textesDesAutresDecoupages,
};
