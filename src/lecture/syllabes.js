/* Syllabes : découpage d'un mot en syllabes (écrites ou orales) et repérage des lettres muettes, à la manière de LireCouleur.
   Un mot devient une suite d'unités : V voyelle (son), E « e » final qui ne s'entend pas (noyau des syllabes écrites),
   C consonne, S semi-voyelle (i de « lion », y de « crayon »), M lettre muette, P apostrophe, X lettre d'une notation.
   Les corrections de l'enseignant s'écrivent « to-ma-te », « tem(ps) » : tirets = coupures, parenthèses = lettres muettes.
   Couche : fonctions (lecture/). Emploie syllabes-donnees.js (les listes de mots à part et le dictionnaire des mots
     irréguliers) et syllabes-lexique.js (les mots qui échappent aux règles).
   Données : ne lit ni n'écrit rien : des mots en entrée, des syllabes en sortie (les corrections de l'enseignant arrivent en
     paramètre : tableaux/lecture.js les lit dans la section « syllabes » des préférences).
   Accroches : aucune ; employé par tableaux/lecture.js (colorier et découper un texte à lire).
   Pourquoi ainsi : (1) le calcul se fait en trois temps : lettres muettes de la fin du mot (finales), unités (unites), puis
     syllabes (syllaber) ; (2) l'objet est un ensemble de méthodes qui s'appellent par `Syllabes.nom`, sans fonction qui les
     enferme (les listes sont dans syllabes-donnees.js, une fonction ne dépasse pas 80 lignes). */
import {
  SYL_C_MUET,
  SYL_CLITIQUES,
  SYL_D_PRON,
  SYL_DICO,
  SYL_ENT_NOM,
  SYL_F_MUET,
  SYL_L_MUET,
  SYL_MOTS_EN_ES,
  SYL_ONSET1,
  SYL_P_PRON,
  SYL_PRE_NOM,
  SYL_PRON_ILS,
  SYL_S_PRON,
  SYL_T_PRON,
  SYL_VERBES_MENT,
  SYL_VOYL,
  SYL_X_PRON,
} from "./syllabes-donnees.js";
import { SYL_LEXIQUE } from "./syllabes-lexique.js";

/** Une lettre (ou un groupe de lettres) d'un mot : texte, ses lettres ; k, sa sorte (V voyelle, C consonne, S consonne qui ne se
 *  sépare pas, E « e » final, M lettre muette, P apostrophe, X inconnue), dbl (consonne double) et vaAvecLaSuivante (h muet) en option.
 *  @typedef {{texte: string, k: string, dbl?: number, vaAvecLaSuivante?: boolean}} Unite */
/** Une syllabe : ses unités. @typedef {Unite[]} Syllabe */
/** Les corrections de l'enseignant : le mot en minuscules → sa notation (« to-ma-te »). @typedef {Record<string, string>} Corrections */
/** Ce que sait la règle d'une consonne finale. @typedef {{mot: string, racine: string, avantDerniere: string, voy: boolean}} FinaleDuMot */
/** Les lettres imposées d'un mot : l'indice → « M » muette, « E » e final. @typedef {Record<number, string>} Imposees */
/** Le dictionnaire des notations. @typedef {Record<string, string>} Dictionnaire */

/* pour chaque consonne finale, vrai si elle est muette : racine = le mot sans son s ou son x muet, voy = une voyelle
   juste avant, avantDerniere = la lettre juste avant */
/** @type {Map<string, (finale: FinaleDuMot) => boolean>} */
const CONSONNE_FINALE_MUETTE = new Map([
  [
    "t",
    ({ mot, racine, avantDerniere, voy }) =>
      !SYL_T_PRON.has(racine) && !SYL_T_PRON.has(mot) && (voy || avantDerniere === "r" || avantDerniere === "n"),
  ],
  [
    "d",
    ({ racine, avantDerniere, voy }) =>
      !SYL_D_PRON.has(racine) && (voy || avantDerniere === "r" || avantDerniere === "n"),
  ],
  ["p", ({ racine, avantDerniere, voy }) => !SYL_P_PRON.has(racine) && (voy || avantDerniere === "m")],
  ["c", ({ racine, avantDerniere }) => SYL_C_MUET.has(racine) || (avantDerniere === "n" && racine !== "zinc")],
  ["g", ({ racine, avantDerniere }) => avantDerniere === "n" && !racine.endsWith("ing") && racine !== "gang"],
  ["z", ({ avantDerniere }) => avantDerniere === "i"],
  ["l", ({ mot, racine }) => SYL_L_MUET.has(mot) || SYL_L_MUET.has(racine)],
  ["f", ({ mot }) => SYL_F_MUET.has(mot)],
  ["b", ({ racine }) => racine === "plomb"],
]);
/** La notation d'un mot qui échappe aux règles : la correction de l'enseignant, sinon celle des listes. Un mot n'est cherché que
 *  parmi les entrées écrites : tout objet JavaScript répond aussi à « constructor ».
 *  @param {string} mot @param {Corrections} corrections @returns {string | undefined} */
function notationConnue(mot, corrections) {
  if (Object.hasOwn(corrections, mot)) return corrections[mot];
  if (Object.hasOwn(SYL_DICO, mot)) return /** @type {Dictionnaire} */ (SYL_DICO)[mot];
  return SYL_LEXIQUE.get(mot);
}
/** Rend à des unités (modifiées en place) les lettres du texte d'origine, majuscules et accents compris : chacune en prend autant
 *  qu'elle en a (« qu » : deux), à la suite.
 *  @param {Unite[]} unites @param {string} original @returns {Unite[]} */
function avecLesLettresDOrigine(unites, original) {
  let depart = 0;
  for (const unite of unites) {
    unite.texte = original.slice(depart, depart + unite.texte.length);
    depart += unite.texte.length;
  }
  return unites;
}
/** Un mot élidé (l'école, c'est, qu'il, jusqu'à) : null s'il ne l'est pas ; sinon { pre, corps } (les unités avant
 *  l'apostrophe, apostrophe comprise, et le reste du mot), avec « syllabes » déjà faites si le reste est au dictionnaire
 *  ou dans les corrections. Les paramètres sont ceux de Syllabes.mot (mot : déjà passé par Syllabes.normal). */
/** @param {string} mot @param {string} original @param {boolean} oral @param {Corrections} corrections
 *  @returns {?{pre: Unite[], corps: string, syllabes?: Syllabe[]}} */
function elision(mot, original, oral, corrections) {
  const apostrophe = mot.indexOf("'"); // la première : « qu'aujourd'hui »
  if (!(
    apostrophe > 0 && /^(l|d|j|m|n|s|t|c|qu|jusqu|quelqu|lorsqu|puisqu|quoiqu|presqu)$/.test(mot.slice(0, apostrophe))
  ))
    return null;
  /** @type {Unite[]} */
  const pre = Syllabes.unites(mot.slice(0, apostrophe) + "e", {}).slice(0, -1);
  pre.push({ texte: "'", k: "P" }); // « qu » devant e : une consonne
  const corps = mot.slice(apostrophe + 1);
  const notationCorrigee = notationConnue(corps, corrections);
  if (!notationCorrigee || notationCorrigee.replace(/[-/·()]/g, "").length !== corps.length) return { pre, corps };
  let syllabes = Syllabes.depuisNotation(notationCorrigee, original.slice(apostrophe + 1));
  if (oral) syllabes = Syllabes.oraliser(syllabes);
  // seuls la dernière consonne et l'apostrophe passent dans la syllabe suivante : « jus-qu'au-tomne »
  const debut = avecLesLettresDOrigine(pre, original).slice(0, -2);
  syllabes[0] = pre.slice(-2).concat(syllabes[0]);
  if (debut.length) syllabes.unshift(debut);
  return { pre, corps, syllabes };
}
/** Découpage en syllabes écrites ou orales et lettres muettes : `Syllabes.texte(texte, { oral, corrections })`
 *  découpe un texte, `Syllabes.mot(mot, précédents, oral, corrections)` un mot, `Syllabes.versNotation(syllabes)` en
 *  donne la notation (« to-ma-te »). */
/** Les membres du découpage ; ceux que les unités (syllabes-unites.js) ajoutent par declarerPartie y sont déclarés aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, estVoy: (lettre: string) => boolean, grappes: (mot: string) => number,
 *    entVerbe: (mot: string, prev: string[]) => boolean, finales: (mot: string, prev: string[]) => Imposees,
 *    consonnesFinales: (mot: string, imposees: Imposees, voyA: (indice: number) => boolean) => Imposees,
 *    unites: (mot: string, imposees: Imposees) => Unite[], inseparables: (x: Unite, y: Unite, oral: boolean) => boolean,
 *    syllaber: (unites: Unite[], oral: boolean) => Syllabe[],
 *    coupureEntre: (unites: Unite[], noyauAvant: number, noyauApres: number, oral: boolean) => number,
 *    depuisNotation: (texte: string, original: string) => Syllabe[], marquerLeEFinal: (derniereSyllabe: Syllabe) => void,
 *    voyelleProno: (syllabe: Syllabe) => boolean, oraliser: (syl: Syllabe[]) => Syllabe[], normal: (chaine: string) => string,
 *    mot: (original: string, prev?: string[], oral?: boolean, corrections?: Corrections) => Syllabe[],
 *    versNotation: (syl: Syllabe[]) => string,
 *    texte: (chaine: string, options?: {oral?: boolean, corrections?: Corrections}) => Array<{mot: string, syl: Syllabe[]} | {sep: string}>,
 *    DICO: typeof import("./syllabes-donnees.js").SYL_DICO} & import("./syllabes-unites.js").MembresDesUnites} CalculDesSyllabes */
const Syllabes = /** @type {CalculDesSyllabes} */ ({
  /** Une partie de l'objet écrite dans un autre module (syllabes-unites.js) : elle ajoute ses membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`Syllabes.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  /* une lettre est-elle une voyelle ? */
  /** @param {string} lettre */
  estVoy(lettre) {
    return !!lettre && SYL_VOYL.includes(lettre);
  },
  /* nombre de groupes de voyelles (le u de « qu », « gu » ne compte pas) */
  /** @param {string} mot */
  grappes(mot) {
    let n = 0,
      dans = false;
    for (let j = 0; j < mot.length; j++) {
      const estVoyelle = Syllabes.estVoy(mot[j]) && !(mot[j] === "u" && j > 0 && "qg".includes(mot[j - 1]));
      if (estVoyelle && !dans) n++;
      dans = estVoyelle;
    }
    return n;
  },
  /* le mot ressemble-t-il à un verbe conjugué à « ils / elles » ? */
  /** @param {string} mot @param {string[]} prev */
  entVerbe(mot, prev) {
    if (!mot.endsWith("ent") || mot.length < 4 || !Syllabes.grappes(mot.slice(0, -3))) return false;
    let k = prev.length - 1; // « ils le mangent », « elles ne voient »
    while (k >= 0 && SYL_CLITIQUES.has(prev[k])) k--;
    if (k >= 0 && SYL_PRON_ILS.has(prev[k])) return true;
    if (/[vt]ient$/.test(mot)) return false; // il vient, il tient
    if (SYL_ENT_NOM.has(mot)) return false;
    if (mot.endsWith("ment")) return !(mot.length >= 7 && !SYL_VERBES_MENT.has(mot));
    if (prev.length && SYL_PRE_NOM.has(prev[prev.length - 1])) return false;
    return true;
  },
  /* lettres muettes et « e » de fin, sans regarder le reste du mot : {indice: "M" | "E" | "V"} */
  /** @param {string} mot @param {string[]} prev @returns {Imposees} */
  finales(mot, prev) {
    const n = mot.length,
      /** @type {Imposees} */
      imposees = {};
    const voyA = /** @param {number} j */ j =>
      Syllabes.estVoy(mot[j]) && !(mot[j] === "u" && j > 0 && "qg".includes(mot[j - 1]));
    const mono = /** @param {string} mot */ mot => !Syllabes.grappes(mot);
    if (Syllabes.entVerbe(mot, prev)) {
      if (voyA(n - 4)) imposees[n - 3] = "M";
      else imposees[n - 3] = "E";
      imposees[n - 2] = imposees[n - 1] = "M";
      return imposees;
    }
    if (SYL_MOTS_EN_ES.has(mot)) return imposees; // « des », « est », « et » : tout le mot écrit le son é ou è
    if (n >= 2 && mot.endsWith("es")) {
      if (mono(mot.slice(0, -2))) {
        imposees[n - 1] = "M";
        return imposees;
      }
      imposees[n - 2] = voyA(n - 3) ? "M" : "E";
      imposees[n - 1] = "M";
      return imposees;
    }
    if (n >= 2 && mot.endsWith("e") && !mono(mot.slice(0, -1))) {
      imposees[n - 1] = voyA(n - 2) ? "M" : "E";
      return imposees;
    }
    return Syllabes.consonnesFinales(mot, imposees, voyA);
  },
  /* consonnes muettes de fin de mot : la suite de finales */
  /** @param {string} mot @param {Imposees} imposees @param {(indice: number) => boolean} voyA */
  consonnesFinales(mot, imposees, voyA) {
    const n = mot.length;
    /* un h final est muet ; un s ou un x final aussi, sauf dans les mots où il se prononce */
    let fin = n;
    const lettre = mot[n - 1];
    if (lettre === "h" && n > 1) {
      imposees[n - 1] = "M";
      return imposees;
    }
    const sOuXMuet = (lettre === "s" && !SYL_S_PRON.has(mot)) || (lettre === "x" && !SYL_X_PRON.has(mot));
    if (sOuXMuet && n > 1) {
      imposees[n - 1] = "M";
      fin = n - 1;
    }
    if (fin < 2) return imposees;
    /* la consonne d'avant (t, d, p, c, g, z, l, f, b) : muette selon sa règle */
    const racine = mot.slice(0, fin),
      avantDerniere = mot[fin - 2],
      voy = voyA(fin - 2);
    const regle = CONSONNE_FINALE_MUETTE.get(mot[fin - 1]);
    if (avantDerniere === "e" && "tdf".includes(mot[fin - 1])) return imposees; // « et », « ed », « ef » écrivent le son é ou è : jouet, pied(s), clef
    if (regle && regle({ mot, racine, avantDerniere, voy })) imposees[fin - 1] = "M";
    return imposees;
  },
  /* découpe en unités ; F impose certaines lettres (muettes, e de fin) */
  /** @param {string} mot @param {Imposees} imposees @returns {Unite[]} */
  unites(mot, imposees) {
    /** @type {Unite[]} */
    const unites = [],
      n = mot.length;
    let bout = n;
    while (bout > 0 && imposees[bout - 1] === "M") bout--; // fin du mot « prononcé »
    let i = 0;
    while (i < n)
      i +=
        Syllabes.uniteSimple(unites, mot, imposees, i, bout) || Syllabes.uniteVoyelle(unites, mot, imposees, i, bout);
    return unites;
  },
  /** Deux consonnes qui ne se séparent pas (« tr », « pl »…) : elles passent ensemble dans la syllabe suivante. */
  /** @param {Unite} x @param {Unite} y @param {boolean} oral */
  inseparables(x, y, oral) {
    return (
      (oral && x.dbl === 1 && y.dbl === 2) ||
      (SYL_ONSET1.has(x.texte) &&
        (y.texte === "l" || y.texte === "r") &&
        !(x.texte === "d" && y.texte === "l") &&
        !(x.texte === "t" && y.texte === "l"))
    );
  },
  /* regroupe les unités en syllabes */
  /** @param {Unite[]} unites @param {boolean} oral @returns {Syllabe[]} */
  syllaber(unites, oral) {
    const noyau = /** @param {Unite} x */ x => x.k === "V" || (!oral && x.k === "E");
    const noyaux = unites.map((unite, i) => (noyau(unite) ? i : -1)).filter(i => i >= 0);
    if (noyaux.length < 2) return [unites];
    const debuts = [0];
    for (let k = 1; k < noyaux.length; k++) {
      const noyauAvant = noyaux[k - 1];
      let debut = Syllabes.coupureEntre(unites, noyauAvant, noyaux[k], oral);
      while (debut - 1 > noyauAvant && (unites[debut - 1].vaAvecLaSuivante || unites[debut - 1].k === "P")) debut--; // h muet et apostrophe vont avec la syllabe suivante
      debuts.push(debut);
    }
    return debuts.map((debut, indice) => unites.slice(debut, debuts[indice + 1] ?? unites.length));
  },
  /* entre deux noyaux, où commence la syllabe suivante : avant la dernière consonne, ou avant les deux dernières si
     elles ne se séparent pas */
  /** @param {Unite[]} unites @param {number} noyauAvant @param {number} noyauApres @param {boolean} oral */
  coupureEntre(unites, noyauAvant, noyauApres, oral) {
    /** Les consonnes entre les deux noyaux ; une semi-voyelle collée au second noyau (« ui », « ion ») va avec lui.
     *  @type {number[]} */
    const consonnes = [];
    for (let j = noyauAvant + 1; j < noyauApres; j++)
      if (unites[j].k === "C" || (!oral && unites[j].vaAvecLaSuivante)) consonnes.push(j);
    const semi = unites[noyauApres - 1].k === "S" && noyauApres - 1 > noyauAvant ? noyauApres - 1 : noyauApres;
    if (!consonnes.length) return semi;
    if (consonnes.length === 1) return consonnes[0];
    const x = unites[/** @type {number} */ (consonnes.at(-2))],
      y = unites[/** @type {number} */ (consonnes.at(-1))];
    return Syllabes.inseparables(x, y, oral) ? consonnes.at(-2) : consonnes.at(-1);
  },
  /* notation de l'enseignant → syllabes écrites */
  /** @param {string} texte @param {string} original @returns {Syllabe[]} */
  depuisNotation(texte, original) {
    /** @type {Syllabe[]} */
    const syl = [];
    /** @type {Syllabe} */
    let courant = [],
      muet = false,
      position = 0;
    for (const caractere of texte) {
      if (caractere === "-" || caractere === "/" || caractere === "·") {
        if (courant.length) syl.push(courant);
        courant = [];
        continue;
      }
      if (caractere === "(") {
        muet = true;
        continue;
      }
      if (caractere === ")") {
        muet = false;
        continue;
      }
      const lettreOrigine = original[position] ?? caractere;
      position++;
      courant.push({ texte: lettreOrigine, k: muet ? "M" : "X" });
    }
    if (courant.length) syl.push(courant);
    if (syl.length > 1) Syllabes.marquerLeEFinal(/** @type {Syllabe} */ (syl.at(-1)));
    return syl;
  },
  /* e final après consonne (lettres muettes mises à part) : « e » qu'on n'entend pas */
  /** @param {Syllabe} derniereSyllabe */
  marquerLeEFinal(derniereSyllabe) {
    const apresMuettes = derniereSyllabe.filter(/** @param {Unite} unite */ unite => unite.k !== "M");
    const e = apresMuettes.at(-1),
      avantDerniere = apresMuettes.at(-2);
    const muettes = derniereSyllabe
      .slice(derniereSyllabe.indexOf(/** @type {Unite} */ (e)) + 1)
      .map(unite => unite.texte)
      .join("");
    if (!/^(s|nt)?$/i.test(muettes)) return; // « respe(ct) » : ce e-là s'entend
    if (e && /^e$/i.test(e.texte) && avantDerniere && !Syllabes.estVoy(avantDerniere.texte.toLowerCase())) e.k = "E";
  },
  /** @param {Syllabe} syllabe */
  voyelleProno(syllabe) {
    return syllabe.some(
      /** @param {Unite} unite */ unite =>
        unite.k === "V" || (unite.k === "X" && Syllabes.estVoy(unite.texte.toLowerCase()))
    );
  },
  /** Passe les syllabes à l'oral : retire les lettres muettes et rend la prononciation de chaque voyelle. */
  /** @param {Syllabe[]} syl @returns {Syllabe[]} */
  oraliser(syl) {
    // pour une notation : fusionne les syllabes sans voyelle prononcée
    /** @type {Syllabe[]} */
    const out = [];
    for (const syllabe of syl) {
      if (out.length && !Syllabes.voyelleProno(syllabe))
        out[out.length - 1] = /** @type {Syllabe} */ (out.at(-1)).concat(syllabe);
      else out.push(syllabe);
    }
    if (out.length > 1 && !Syllabes.voyelleProno(out[0])) out.splice(0, 2, out[0].concat(out[1]));
    return out;
  },
  /** @param {string} chaine */
  normal(chaine) {
    return chaine.toLowerCase().replace(/’/g, "'");
  },
  /* ----- un mot ----- */
  /** @param {string} original @param {string[]} [prev] @param {boolean} [oral] @param {Corrections} [corrections]
   *  @returns {Syllabe[]} */
  mot(original, prev = [], oral = false, corrections = {}) {
    const mot = Syllabes.normal(original);
    if (mot.length !== original.length || /\d/.test(mot)) return [[{ texte: original, k: "X" }]];
    const notation = notationConnue(mot, corrections);
    if (notation && notation.replace(/[-/·()]/g, "").length === original.length) {
      const syllabes = Syllabes.depuisNotation(notation, original);
      return oral ? Syllabes.oraliser(syllabes) : syllabes;
    }
    const elide = elision(mot, original, oral, corrections);
    if (elide?.syllabes) return elide.syllabes;
    const pre = elide?.pre ?? /** @type {Unite[]} */ ([]),
      corps = elide?.corps ?? mot;
    const unites = pre.concat(Syllabes.unites(corps, Syllabes.finales(corps, prev)));
    return Syllabes.syllaber(avecLesLettresDOrigine(unites, original), oral);
  },
  /* syllabes → notation modifiable */
  /** @param {Syllabe[]} syl */
  versNotation(syl) {
    return syl
      .map(
        /** @param {Syllabe} syllabe */ syllabe =>
          syllabe
            .map(/** @param {Unite} unite */ unite => (unite.k === "M" ? `(${unite.texte})` : unite.texte))
            .join("")
            .replace(/\)\(/g, "")
      )
      .join("-");
  },
  /* ----- un texte : jetons mots / séparateurs, avec le contexte (mots précédents de la phrase) ----- */
  /** @param {string} chaine @param {{oral?: boolean, corrections?: Corrections}} [options]
   *  @returns {Array<{mot: string, syl: Syllabe[]} | {sep: string}>} */
  texte(chaine, { oral = false, corrections = {} } = {}) {
    /** @type {Array<{mot: string, syl: Syllabe[]} | {sep: string}>} */
    const out = [];
    /** @type {string[]} */
    const prev = [];
    const motif = /([A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]+)*)|([^A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]+)/g;
    let trouve;
    while ((trouve = motif.exec(chaine))) {
      if (trouve[1]) {
        out.push({ mot: trouve[1], syl: Syllabes.mot(trouve[1], prev.slice(-4), oral, corrections) });
        prev.push(Syllabes.normal(trouve[1]));
      } else {
        out.push({ sep: trouve[2] });
        if (/[.!?;:\n]/.test(trouve[2])) prev.length = 0;
      }
    }
    return out;
  },
  DICO: SYL_DICO,
});

export { Syllabes };
