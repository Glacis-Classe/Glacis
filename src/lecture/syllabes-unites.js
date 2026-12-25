/* Syllabes, les unités : le découpage d'un mot en unités (consonnes, voyelles, nasales, graphies, semi-voyelles), pas à pas
   (partie de Syllabes).
   Couche : fonctions (lecture/). Emploie syllabes.js (Syllabes, auquel ce fichier ajoute des membres) et syllabes-donnees.js
     (les voyelles nasales et les graphies de voyelles) ; aucun autre module.
   Données : ne lit ni n'écrit rien : des mots en entrée, des unités en sortie.
   Accroches : aucune ; Syllabes.unites (syllabes.js) appelle ces membres.
   Pourquoi ainsi : Syllabes tient en deux fichiers pour rester lisible (une fonction ne dépasse pas 80 lignes, un fichier
     400) ; ses membres s'appellent par « Syllabes.nom », jamais par une importation de ce module (il se charge après
     syllabes.js). */
import { SYL_NASALES, SYL_VGRAPH } from "./syllabes-donnees.js";
import { Syllabes } from "./syllabes.js";

/** @typedef {import("./syllabes.js").CalculDesSyllabes} CalculDesSyllabes */
/** @typedef {import("./syllabes.js").Unite} Unite */
/** @typedef {import("./syllabes.js").Imposees} Imposees */
/** Les membres que les unités ajoutent au découpage en syllabes.
 *  @typedef {{uniteSimple: (unites: Unite[], mot: string, imposees: Imposees, i: number, bout: number) => number,
 *    uniteDUneLettre: (lettre: string, imposee: string|undefined) => ?Unite,
 *    consonneAPlusieursLettres: (reste: string, imposeeSuivante: string|undefined) => ?string,
 *    uniteVoyelle: (unites: Unite[], mot: string, imposees: Imposees, i: number, bout: number) => number,
 *    voyelleSuivieDeIl: (mot: string, i: number) => ?RegExpExecArray,
 *    eMuetInterieur: (mot: string, i: number) => boolean, semiVoyelle: (mot: string, imposees: Imposees, i: number) => boolean, apresDeuxConsonnesLiees: (mot: string, i: number) => boolean,
 *    voyelleNasale: (mot: string, imposees: Imposees, i: number, bout: number) => ?string,
 *    nasaleFermee: (nasale: string, suivant: string, i: number) => boolean,
 *    graphieEcartee: (mot: string, graphie: string, i: number, bout: number) => boolean, voyelleGraphie: (mot: string, imposees: Imposees, i: number, bout: number) => ?string}} MembresDesUnites */
Syllabes.declarerPartie(
  /** @type {Partial<CalculDesSyllabes> & ThisType<CalculDesSyllabes>} */ ({
    /* une unité qui n'est pas une voyelle ou que F impose (lettre muette, apostrophe, h, consonne simple, double ou à
     plusieurs lettres) : le nombre de lettres prises, 0 devant une voyelle */
    uniteSimple(unites, mot, imposees, i, bout) {
      const lettre = mot[i];
      const uneLettre = Syllabes.uniteDUneLettre(lettre, imposees[i]);
      if (uneLettre) {
        unites.push(uneLettre);
        return 1;
      }
      const graphie = Syllabes.consonneAPlusieursLettres(mot.slice(i), imposees[i + 1]);
      if (graphie) {
        unites.push({ texte: graphie, k: "C" });
        return graphie.length;
      }
      if (Syllabes.eMuetInterieur(mot, i)) {
        unites.push({ texte: "e", k: "M" });
        return 1;
      }
      if (!Syllabes.estVoy(lettre)) {
        if (mot[i + 1] === lettre && imposees[i + 1] !== "M" && i + 1 < bout) {
          // consonne double
          const ceDoux = lettre === "c" && "eiyéèê".includes(mot[i + 2] || "");
          unites.push({ texte: lettre, k: "C", dbl: ceDoux ? 0 : 1 }, { texte: lettre, k: "C", dbl: ceDoux ? 0 : 2 });
          return 2;
        }
        unites.push({ texte: lettre, k: "C" });
        return 1;
      }
      return 0;
    },
    /* le « e » muet d'une finale ajoutée après une voyelle : paie-ment, oublie-ra, tue-rie */
    eMuetInterieur(mot, i) {
      return (
        mot[i] === "e" &&
        /[iuï]/.test(mot[i - 1] || "") &&
        !/[qg]u$/.test(mot.slice(0, i)) &&
        /^e(ment|ments|rai|ras?|rais|rait|raient|rons|rez|ront|rions|riez|ries?)$/.test(mot.slice(i))
      );
    },
    /* une lettre qui fait une unité à elle seule : imposée par F, apostrophe, signe qui n'est pas une lettre, h muet ;
     sinon null */
    uniteDUneLettre(lettre, imposee) {
      if (imposee) return { texte: lettre, k: imposee };
      if (lettre === "'" || lettre === "’") return { texte: lettre, k: "P" };
      if (!/[a-zà-ÿœæ]/.test(lettre)) return { texte: lettre, k: "P" };
      if (lettre === "h") return { texte: lettre, k: "M", vaAvecLaSuivante: true };
      return null;
    },
    /* une consonne à plusieurs lettres au début de « reste » (sch, ch, ph…, qu, gu, ge devant a, o, u), ou null ;
     imposeeSuivante : ce que F impose à la lettre suivante */
    consonneAPlusieursLettres(reste, imposeeSuivante) {
      if (/^sch/.test(reste)) return "sch";
      if (/^(ch|ph|th|gn|rh|sh|ck|kh)/.test(reste)) return reste.slice(0, 2);
      if (/^qu[aeiouyéèêëàâîïôû]/.test(reste)) return "qu";
      if (/^gu[eiyéèêë]/.test(reste)) return "gu";
      if (/^gu[aoâ]/.test(reste)) return "gu"; // distinguait, fatigua (« ja-guar » : liste à part)
      if (/^ge[aoâôu]/.test(reste) && !imposeeSuivante) return "ge";
      return null;
    },
    /* une voyelle, une nasale, une graphie de voyelle ou une semi-voyelle : le nombre de lettres prises */
    uniteVoyelle(unites, mot, imposees, i, bout) {
      const lettre = mot[i];
      /* voyelles */
      const trouveIl = Syllabes.voyelleSuivieDeIl(mot, i);
      if (trouveIl) {
        /* « ill » se coupe comme une consonne double : feuil-le, cail-lou (d'un seul tenant à l'oral) */
        unites.push({ texte: trouveIl[1], k: "V" }, { texte: "il", k: "C", dbl: 1 });
        if (trouveIl[2] === "ill") unites.push({ texte: "l", k: "C", dbl: 2 });
        return trouveIl[0].length;
      }
      if (/^ï[aeou]/.test(mot.slice(i)) && i > 0) {
        unites.push({ texte: "ï", k: "S" });
        return 1;
      } // pa-ïen, a-ïeul
      if (lettre === "i" && mot.startsWith("ll", i + 1) && i > 0 && !Syllabes.estVoy(mot[i - 1])) {
        unites.push({ texte: "i", k: "V" });
        return 1;
      } // fi-lle → fil-le
      const trouve = Syllabes.voyelleNasale(mot, imposees, i, bout) || Syllabes.voyelleGraphie(mot, imposees, i, bout);
      if (trouve) {
        unites.push({ texte: trouve, k: "V" });
        return trouve.length;
      }
      unites.push({ texte: lettre, k: Syllabes.semiVoyelle(mot, imposees, i) ? "S" : "V" });
      return 1;
    },
    /* « ail », « eil », « ouill »… : la voyelle et son « il » / « ill » (pas « ue » sauf après c ou g), ou null */
    voyelleSuivieDeIl(mot, i) {
      const trouveIl = /^(oeu|œu|eu|ou|ue|oe|œ|a|â|e)(ill|il(?![aeiouyéèêàâîïôû]))/.exec(mot.slice(i));
      if (!trouveIl || (trouveIl[1] === "ue" && !"cg".includes(mot[i - 1] || ""))) return null;
      return trouveIl;
    },
    /* semi-voyelles : i / y / u devant une voyelle (pas i après deux consonnes comme « tr », « bl » : « tri-er ») */
    semiVoyelle(mot, imposees, i) {
      const lettre = mot[i],
        apres = mot[i + 1];
      const suivant =
        i + 1 < mot.length && Syllabes.estVoy(apres) && imposees[i + 1] !== "M" && "aeiouyéèêàâôûî".includes(apres);
      if (!suivant || Syllabes.eMuetInterieur(mot, i + 1)) return false;
      if ((lettre === "i" || lettre === "y") && apres !== "y" && !Syllabes.apresDeuxConsonnesLiees(mot, i)) return true;
      /* « u » fait sa propre syllabe devant une voyelle (nu-a-ge, tu-er, glu-ant), sauf devant i (nuit, pluie) */
      return lettre === "u" && i > 0 && !"qg".includes(mot[i - 1]) && "iî".includes(apres);
    },
    /* deux consonnes avant la lettre i, la seconde l ou r (« bl », « tr »… ; pas une consonne double) */
    apresDeuxConsonnesLiees(mot, i) {
      const premiere = mot[i - 2],
        seconde = mot[i - 1];
      return i >= 2 && !Syllabes.estVoy(seconde) && "lr".includes(seconde) && "bcdfgptv".includes(premiere);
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
    /* une graphie qui, dans ce mot, s'écrit pareil mais se lit en deux sons : co-o-pé-rer, vo-yiez */
    graphieEcartee(mot, graphie, i, bout) {
      if (graphie === "oo") return /^(micro|auto|radio)?(coo[pr]|zoo)/.test(mot);
      return (graphie === "ey" || graphie === "ay") && i + 2 !== bout && Syllabes.estVoy(mot[i + 2]);
    },
    /* « er » ou « ez » de fin de mot, ou une graphie de voyelle (eau, ou, oi…) à la lettre i, ou null */
    voyelleGraphie(mot, imposees, i, bout) {
      const reste = mot.slice(i);
      if ((reste.startsWith("er") || reste.startsWith("ez")) && i + 2 === bout && i > 0) return reste.slice(0, 2);
      else
        for (const graphie of SYL_VGRAPH) {
          if (!reste.startsWith(graphie) || Syllabes.graphieEcartee(mot, graphie, i, bout)) continue;
          if (graphie.length > 1 && [...graphie].slice(1).some((lettre, indice) => imposees[i + 1 + indice])) continue;
          return graphie;
        }
      return null;
    },
  })
);
