/* Syllabes : découpage d'un mot en syllabes (écrites ou orales) et repérage des lettres muettes, à la manière de LireCouleur.
   Un mot devient une suite d'unités : V voyelle (son), E « e » final qui ne s'entend pas (noyau des syllabes écrites),
   C consonne, S semi-voyelle (i de « lion », y de « crayon »), M lettre muette, P apostrophe, X lettre d'une notation.
   Les corrections de l'enseignant s'écrivent « to-ma-te », « tem(ps) » : tirets = coupures, parenthèses = lettres muettes.
   Couche : fonctions (lecture/). Emploie syllabes-donnees.js (les listes de mots à part et le dictionnaire des mots
     irréguliers) ; aucun autre module.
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
  SYL_NASALES,
  SYL_ONSET1,
  SYL_P_PRON,
  SYL_PRE_NOM,
  SYL_PRON_ILS,
  SYL_S_PRON,
  SYL_T_PRON,
  SYL_VERBES_MENT,
  SYL_VGRAPH,
  SYL_VOYL,
  SYL_X_PRON,
} from "./syllabes-donnees.js";

/* pour chaque consonne finale, vrai si elle est muette : racine = le mot sans son s ou son x muet, voy = une voyelle
   juste avant, avantDerniere = la lettre juste avant */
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
/** Un mot élidé (l'école, c'est, qu'il, jusqu'à) : null s'il ne l'est pas ; sinon { pre, corps } (les unités avant
 *  l'apostrophe, apostrophe comprise, et le reste du mot), avec « syllabes » déjà faites si le reste est au dictionnaire
 *  ou dans les corrections. Les paramètres sont ceux de Syllabes.mot (mot : déjà passé par Syllabes.normal). */
function elision(mot, original, oral, corrections) {
  const apostrophe = mot.lastIndexOf("'");
  if (!(apostrophe > 0 && /^(l|d|j|m|n|s|t|c|qu|jusqu|lorsqu|puisqu|quoiqu|presqu)$/.test(mot.slice(0, apostrophe))))
    return null;
  const pre = Syllabes.unites(mot.slice(0, apostrophe) + "e", {}).slice(0, -1);
  pre.push({ t: "'", k: "P" }); // « qu » devant e : une consonne
  const corps = mot.slice(apostrophe + 1);
  const notationCorrigee = corrections[corps] ?? SYL_DICO[corps];
  if (!notationCorrigee || notationCorrigee.replace(/[-/·()]/g, "").length !== corps.length) return { pre, corps };
  let syllabes = Syllabes.depuisNotation(notationCorrigee, original.slice(apostrophe + 1));
  if (oral) syllabes = Syllabes.oraliser(syllabes);
  syllabes[0] = pre.map((unite, indice) => ({ ...unite, t: original[indice] ?? unite.t })).concat(syllabes[0]);
  return { pre, corps, syllabes };
}
/** Découpage en syllabes écrites ou orales et lettres muettes : `Syllabes.texte(texte, { oral, corrections })`
 *  découpe un texte, `Syllabes.mot(mot, précédents, oral, corrections)` un mot, `Syllabes.versNotation(syllabes)` en
 *  donne la notation (« to-ma-te »). */
const Syllabes = {
  /* une lettre est-elle une voyelle ? */
  estVoy(lettre) {
    return !!lettre && SYL_VOYL.includes(lettre);
  },
  /* nombre de groupes de voyelles (le u de « qu », « gu » ne compte pas) */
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
  finales(mot, prev) {
    const n = mot.length,
      imposees = {};
    const voyA = j => Syllabes.estVoy(mot[j]) && !(mot[j] === "u" && j > 0 && "qg".includes(mot[j - 1]));
    const mono = mot => !Syllabes.grappes(mot);
    if (Syllabes.entVerbe(mot, prev)) {
      if (voyA(n - 4)) imposees[n - 3] = "M";
      else imposees[n - 3] = "E";
      imposees[n - 2] = imposees[n - 1] = "M";
      return imposees;
    }
    if (mot === "est") {
      imposees[1] = imposees[2] = "M";
      return imposees;
    }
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
    if (regle && regle({ mot, racine, avantDerniere, voy })) imposees[fin - 1] = "M";
    return imposees;
  },
  /* découpe en unités ; F impose certaines lettres (muettes, e de fin) */
  unites(mot, imposees) {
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
  /* une unité qui n'est pas une voyelle ou que F impose (lettre muette, apostrophe, h, consonne simple, double ou à
     plusieurs lettres) : le nombre de lettres prises, 0 devant une voyelle */
  uniteSimple(unites, mot, imposees, i, bout) {
    const lettre = mot[i];
    const uneLettre = Syllabes.uniteDUneLettre(lettre, imposees[i]);
    if (uneLettre) {
      unites.push(uneLettre);
      return 1;
    }
    const g = Syllabes.consonneAPlusieursLettres(mot.slice(i), imposees[i + 1]);
    if (g) {
      unites.push({ t: g, k: "C" });
      return g.length;
    }
    if (!Syllabes.estVoy(lettre)) {
      if (mot[i + 1] === lettre && imposees[i + 1] !== "M" && i + 1 < bout) {
        // consonne double
        const ceDoux = lettre === "c" && "eiyéèê".includes(mot[i + 2] || "");
        unites.push({ t: lettre, k: "C", dbl: ceDoux ? 0 : 1 }, { t: lettre, k: "C", dbl: ceDoux ? 0 : 2 });
        return 2;
      }
      unites.push({ t: lettre, k: "C" });
      return 1;
    }
    return 0;
  },
  /* une lettre qui fait une unité à elle seule : imposée par F, apostrophe, signe qui n'est pas une lettre, h muet ;
     sinon null */
  uniteDUneLettre(lettre, imposee) {
    if (imposee) return { t: lettre, k: imposee };
    if (lettre === "'" || lettre === "’") return { t: lettre, k: "P" };
    if (!/[a-zà-ÿœæ]/.test(lettre)) return { t: lettre, k: "P" };
    if (lettre === "h") return { t: lettre, k: "M", av: true };
    return null;
  },
  /* une consonne à plusieurs lettres au début de « reste » (sch, ch, ph…, qu, gu, ge devant a, o, u), ou null ;
     imposeeSuivante : ce que F impose à la lettre suivante */
  consonneAPlusieursLettres(reste, imposeeSuivante) {
    if (/^sch/.test(reste)) return "sch";
    if (/^(ch|ph|th|gn|rh|sh|ck|kh)/.test(reste)) return reste.slice(0, 2);
    if (/^qu[aeiouyéèêëàâîïôû]/.test(reste)) return "qu";
    if (/^gu[eiyéèêë]/.test(reste)) return "gu";
    if (/^ge[aoâôu]/.test(reste) && !imposeeSuivante) return "ge";
    return null;
  },
  /* une voyelle, une nasale, une graphie de voyelle ou une semi-voyelle : le nombre de lettres prises */
  uniteVoyelle(unites, mot, imposees, i, bout) {
    const lettre = mot[i];
    /* voyelles */
    const trouveIl = Syllabes.voyelleSuivieDeIl(mot, i);
    if (trouveIl) {
      unites.push({ t: trouveIl[1], k: "V" }, { t: trouveIl[2], k: "C" });
      return trouveIl[0].length;
    }
    if (lettre === "i" && mot.startsWith("ll", i + 1) && i > 0 && !Syllabes.estVoy(mot[i - 1])) {
      unites.push({ t: "i", k: "V" });
      return 1;
    } // fi-lle → fil-le
    const trouve = Syllabes.voyelleNasale(mot, imposees, i, bout) || Syllabes.voyelleGraphie(mot, imposees, i, bout);
    if (trouve) {
      unites.push({ t: trouve, k: "V" });
      return trouve.length;
    }
    unites.push({ t: lettre, k: Syllabes.semiVoyelle(mot, imposees, i) ? "S" : "V" });
    return 1;
  },
  /* « ail », « eil », « ouill »… : la voyelle et son « il » / « ill » (pas « ue » sauf après c ou g), ou null */
  voyelleSuivieDeIl(mot, i) {
    const trouveIl = /^(oeu|œu|eu|ou|ue|oe|œ|a|e)(ill|il(?![aeiouyéèêàâîïôû]))/.exec(mot.slice(i));
    if (!trouveIl || (trouveIl[1] === "ue" && !"cg".includes(mot[i - 1] || ""))) return null;
    return trouveIl;
  },
  /* semi-voyelles : i / y / u devant une voyelle (pas i après deux consonnes comme « tr », « bl » : « tri-er ») */
  semiVoyelle(mot, imposees, i) {
    const lettre = mot[i],
      apres = mot[i + 1];
    const suivant =
      i + 1 < mot.length && Syllabes.estVoy(apres) && imposees[i + 1] !== "M" && "aeiouyéèêàâôû".includes(apres);
    if (!suivant) return false;
    if ((lettre === "i" || lettre === "y") && apres !== "y" && !Syllabes.apresDeuxConsonnesLiees(mot, i)) return true;
    return lettre === "u" && i > 0 && !"qg".includes(mot[i - 1]) && apres !== "e" && apres !== "y";
  },
  /* deux consonnes avant la lettre i, la seconde l ou r (« bl », « tr »… ; pas une consonne double) */
  apresDeuxConsonnesLiees(mot, i) {
    const premiere = mot[i - 2],
      seconde = mot[i - 1];
    return (
      i >= 2 &&
      !Syllabes.estVoy(seconde) &&
      "lr".includes(seconde) &&
      !Syllabes.estVoy(premiere) &&
      premiere !== seconde
    );
  },
  /* une voyelle nasale (an, on, in, ien…) à la lettre i, ou null */
  voyelleNasale(mot, imposees, i, bout) {
    const reste = mot.slice(i);
    for (const nasale of SYL_NASALES) {
      if (!reste.startsWith(nasale)) continue;
      if (nasale === "ien" && (i === 0 || Syllabes.estVoy(mot[i - 1]))) continue;
      const apres = i + nasale.length;
      if (apres < bout && imposees[apres] !== "M" && !Syllabes.nasaleFermee(nasale, mot[apres] || "", i)) continue;
      if (
        nasale
          .slice(0, -1)
          .split("")
          .some((lettre, indice) => imposees[i + indice])
      )
        continue;
      return nasale;
    }
    return null;
  },
  /* une nasale suivie d'une lettre prononcée reste nasale si cette lettre ne la rouvre pas : ni voyelle, ni h, ni sa
     propre consonne doublée (sauf « enn », « emm » en début de mot), ni « mn » / « nm » (sauf « enm ») */
  nasaleFermee(nasale, suivant, i) {
    const dernier = nasale.at(-1);
    if (Syllabes.estVoy(suivant) || suivant === "h") return false;
    if (suivant === dernier) return i === 0 && (nasale === "en" || nasale === "em");
    if (suivant === "n" && dernier === "m") return false;
    return !(suivant === "m" && dernier === "n" && nasale !== "en");
  },
  /* « er » ou « ez » de fin de mot, ou une graphie de voyelle (eau, ou, oi…) à la lettre i, ou null */
  voyelleGraphie(mot, imposees, i, bout) {
    const reste = mot.slice(i);
    if ((reste.startsWith("er") || reste.startsWith("ez")) && i + 2 === bout && i > 0) return reste.slice(0, 2);
    else
      for (const graphie of SYL_VGRAPH) {
        if (!reste.startsWith(graphie)) continue;
        if ((graphie === "ey" || graphie === "ay") && i + 2 !== bout && Syllabes.estVoy(mot[i + 2])) continue;
        if (graphie.length > 1 && [...graphie].slice(1).some((lettre, indice) => imposees[i + 1 + indice])) continue;
        return graphie;
      }
    return null;
  },
  /** Deux consonnes qui ne se séparent pas (« tr », « pl »…) : elles passent ensemble dans la syllabe suivante. */
  inseparables(x, y, oral) {
    return (
      y.k === "S" ||
      (oral && x.dbl === 1 && y.dbl === 2) ||
      (SYL_ONSET1.has(x.t) &&
        (y.t === "l" || y.t === "r") &&
        !(x.t === "d" && y.t === "l") &&
        !(x.t === "t" && y.t === "l"))
    );
  },
  /* regroupe les unités en syllabes */
  syllaber(unites, oral) {
    const noyau = x => x.k === "V" || (!oral && x.k === "E");
    const noyaux = unites.map((unite, i) => (noyau(unite) ? i : -1)).filter(i => i >= 0);
    if (noyaux.length < 2) return [unites];
    const debuts = [0];
    for (let k = 1; k < noyaux.length; k++) {
      const noyauAvant = noyaux[k - 1];
      let debut = Syllabes.coupureEntre(unites, noyauAvant, noyaux[k], oral);
      while (debut - 1 > noyauAvant && (unites[debut - 1].av || unites[debut - 1].k === "P")) debut--; // h muet et apostrophe vont avec la syllabe suivante
      debuts.push(debut);
    }
    return debuts.map((debut, indice) => unites.slice(debut, debuts[indice + 1] ?? unites.length));
  },
  /* entre deux noyaux, où commence la syllabe suivante : avant la dernière consonne, ou avant les deux dernières si
     elles ne se séparent pas */
  coupureEntre(unites, noyauAvant, noyauApres, oral) {
    const consonnes = [];
    for (let j = noyauAvant + 1; j < noyauApres; j++) if (unites[j].k === "C" || unites[j].k === "S") consonnes.push(j);
    if (!consonnes.length) return noyauApres;
    if (consonnes.length === 1) return consonnes[0];
    const x = unites[consonnes.at(-2)],
      y = unites[consonnes.at(-1)];
    return Syllabes.inseparables(x, y, oral) ? consonnes.at(-2) : consonnes.at(-1);
  },
  /* notation de l'enseignant → syllabes écrites */
  depuisNotation(texte, original) {
    const syl = [];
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
      courant.push({ t: lettreOrigine, k: muet ? "M" : "X" });
    }
    if (courant.length) syl.push(courant);
    if (syl.length > 1) Syllabes.marquerLeEFinal(syl.at(-1));
    return syl;
  },
  /* e final après consonne (lettres muettes mises à part) : « e » qu'on n'entend pas */
  marquerLeEFinal(derniereSyllabe) {
    const apresMuettes = derniereSyllabe.filter(unite => unite.k !== "M");
    const e = apresMuettes.at(-1),
      avantDerniere = apresMuettes.at(-2);
    if (e && /^e$/i.test(e.t) && avantDerniere && !Syllabes.estVoy(avantDerniere.t.toLowerCase())) e.k = "E";
  },
  voyelleProno(syllabe) {
    return syllabe.some(unite => unite.k === "V" || (unite.k === "X" && Syllabes.estVoy(unite.t.toLowerCase())));
  },
  /** Passe les syllabes à l'oral : retire les lettres muettes et rend la prononciation de chaque voyelle. */
  oraliser(syl) {
    // pour une notation : fusionne les syllabes sans voyelle prononcée
    const out = [];
    for (const syllabe of syl) {
      if (out.length && !Syllabes.voyelleProno(syllabe)) out[out.length - 1] = out.at(-1).concat(syllabe);
      else out.push(syllabe);
    }
    if (out.length > 1 && !Syllabes.voyelleProno(out[0])) out.splice(0, 2, out[0].concat(out[1]));
    return out;
  },
  normal(chaine) {
    return chaine.toLowerCase().replace(/’/g, "'");
  },
  /* ----- un mot ----- */
  mot(original, prev = [], oral = false, corrections = {}) {
    const mot = Syllabes.normal(original);
    if (mot.length !== original.length || /\d/.test(mot)) return [[{ t: original, k: "X" }]];
    const notation = corrections[mot] ?? SYL_DICO[mot];
    if (notation && notation.replace(/[-/·()]/g, "").length === original.length) {
      const syllabes = Syllabes.depuisNotation(notation, original);
      return oral ? Syllabes.oraliser(syllabes) : syllabes;
    }
    const elide = elision(mot, original, oral, corrections);
    if (elide?.syllabes) return elide.syllabes;
    const pre = elide?.pre ?? [],
      corps = elide?.corps ?? mot;
    const unites = pre.concat(Syllabes.unites(corps, Syllabes.finales(corps, prev)));
    let depart = 0;
    for (const x of unites) {
      x.t = original.slice(depart, depart + x.t.length);
      depart += x.t.length;
    } // lettres d'origine (majuscules, accents)
    return Syllabes.syllaber(unites, oral);
  },
  /* syllabes → notation modifiable */
  versNotation(syl) {
    return syl
      .map(syllabe =>
        syllabe
          .map(unite => (unite.k === "M" ? `(${unite.t})` : unite.t))
          .join("")
          .replace(/\)\(/g, "")
      )
      .join("-");
  },
  /* ----- un texte : jetons mots / séparateurs, avec le contexte (mots précédents de la phrase) ----- */
  texte(chaine, { oral = false, corrections = {} } = {}) {
    const out = [],
      prev = [];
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
};

export { Syllabes };
