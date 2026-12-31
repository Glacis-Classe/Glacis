/* PDF, les polices : retrouver la lettre et la largeur de chaque signe écrit par le document.
   Couche : fonctions (lecture/). Emploie pdf-bibliotheque.js.
   Données : aucune.
   Accroches : aucune ; employé par pdf-signes.js.
   Pourquoi ainsi : un PDF n'écrit pas des lettres mais des numéros de signes, propres à chaque police. La table
     « ToUnicode » du fichier dit quelle lettre est derrière chaque numéro ; à défaut, l'encodage de la police. Quand
     rien ne le dit, le signe est rendu illisible (null) : on ne devine jamais, le mot restera comme il est. */
import { elementsLus, lireCle, lireDictionnaire, nombreLu, nomLu, texteDuFlux } from "./pdf-bibliotheque.js";

/** Une police du document : combien d'octets prend un signe, sa lettre (ou plusieurs : « ff » d'un seul signe ; null si
 *  illisible), sa largeur pour un corps de 1, celle d'une lettre seule (undefined si la police ne l'a pas). dessinee : vrai
 *  si ses signes sont de petits dessins (Type 3), dont on ne peut pas tracer le contour.
 *  @typedef {{octetsParSigne: 1 | 2, composee: boolean, dessinee: boolean, lettres: (numero: number) => string | null,
 *    largeur: (numero: number) => number, largeurDeLettre: (lettre: string) => number | undefined}} PoliceDuPdf */

/** Les accents, tels que les noms de signes les écrivent (« eacute »). @type {Record<string, string>} */
const ACCENTS = {
  acute: "\u0301",
  grave: "\u0300",
  circumflex: "\u0302",
  dieresis: "\u0308",
  cedilla: "\u0327",
  tilde: "\u0303",
};
/** Les noms de signes qui ne s'écrivent pas comme leur lettre : « nom caractère », deux par deux. */
const NOMS_DE_SIGNES = new Map(
  (
    "zero 0 one 1 two 2 three 3 four 4 five 5 six 6 seven 7 eight 8 nine 9 oe œ OE Œ ae æ AE Æ dotlessi ı " +
    "quoteright ’ quoteleft ‘ quotesingle ' quotedbl \" quotedblleft “ quotedblright ” quotedblbase „ quotesinglbase ‚ " +
    "guillemotleft « guillemotright » guilsinglleft ‹ guilsinglright › hyphen - minus − endash – emdash — underscore _ " +
    "period . comma , colon : semicolon ; exclam ! question ? ellipsis … bullet • periodcentered · slash / backslash \\ " +
    "parenleft ( parenright ) bracketleft [ bracketright ] braceleft { braceright } plus + equal = multiply × divide ÷ " +
    "less < greater > asterisk * percent % ampersand & at @ numbersign # degree ° Euro € bar | asciitilde ~"
  )
    .split(" ")
    .flatMap((nom, rang, suite) => (rang % 2 ? [] : [/** @type {[string, string]} */ ([nom, suite[rang + 1]])]))
    .concat([
      ["space", " "],
      ["nbspace", " "],
    ])
);

/** Le caractère d'un numéro Unicode écrit en hexadécimal, ou null s'il n'existe pas. @param {string} hexa */
function caractereHexa(hexa) {
  const numero = parseInt(hexa, 16);
  return numero > 0 && numero <= 0x10ffff ? String.fromCodePoint(numero) : null;
}

/** La lettre d'une partie de nom de signe (« eacute », « uni00E9 », « fi »), ou null. @param {string} nom */
function lettreSimple(nom) {
  const connue = NOMS_DE_SIGNES.get(nom);
  if (connue) return connue;
  if (/^([A-Za-z]|ff|fi|fl|ffi|ffl)$/.test(nom)) return nom;
  const accentuee = /^([A-Za-z])(acute|grave|circumflex|dieresis|cedilla|tilde)$/.exec(nom);
  if (accentuee) return (accentuee[1] + ACCENTS[accentuee[2]]).normalize("NFC");
  const unicode = /^(?:uni([\dA-F]{4})|u([\dA-F]{4,6}))$/.exec(nom);
  return unicode ? caractereHexa(unicode[1] ?? unicode[2]) : null;
}

/** La lettre d'un nom de signe, ou null s'il ne dit rien. Selon la règle d'Adobe, ce qui suit un point dit seulement la
 *  forme (« e.fin », « e.debut » : les cursives scolaires en ont une par liaison) et « _ » joint des lettres liées.
 *  @param {string} nom */
function lettreDuNom(nom) {
  const lettres = nom.split(".", 1)[0].split("_").map(lettreSimple);
  return lettres.includes(null) ? null : lettres.join("");
}

/** Le texte d'une suite d'unités UTF-16 écrites en hexadécimal (« 00660069 » : « fi »). @param {string} hexa */
const texteUtf16 = hexa =>
  (hexa.replace(/\s/g, "").padStart(4, "0").match(/.{4}/g) ?? [])
    .map(unite => String.fromCharCode(parseInt(unite, 16)))
    .join("");

/** Lit une table « ToUnicode » : numéro de signe → lettres. @param {string} source @returns {Map<number, string>} */
function lireTableDesLettres(source) {
  /** @type {Map<number, string>} */
  const table = new Map();
  for (const [, bloc] of source.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const [, numero, lettres] of bloc.matchAll(/<([\da-f\s]+)>\s*<([\da-f\s]*)>/gi))
      table.set(parseInt(numero.replace(/\s/g, ""), 16), texteUtf16(lettres));
  for (const [, bloc] of source.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
    for (const [, premier, dernier, suite, liste] of bloc.matchAll(
      /<([\da-f]+)>\s*<([\da-f]+)>\s*(?:<([\da-f\s]+)>|\[([^\]]*)\])/gi
    )) {
      const debut = parseInt(premier, 16),
        combien = Math.min(parseInt(dernier, 16) - debut + 1, 65536),
        unParUn = [...(liste ?? "").matchAll(/<([\da-f\s]+)>/gi)].map(trouve => texteUtf16(trouve[1])),
        depart = suite ? texteUtf16(suite) : "";
      for (let i = 0; i < combien; i++)
        table.set(
          debut + i,
          suite
            ? depart.slice(0, -1) + String.fromCharCode(depart.charCodeAt(depart.length - 1) + i)
            : (unParUn[i] ?? "")
        );
    }
  return table;
}

/** Les largeurs d'une police composée (clé « W » : des groupes « premier [l1 l2 …] » ou « premier dernier largeur »).
 *  @param {DictionnairePdf | undefined} descendante @returns {Map<number, number>} */
function largeursComposees(descendante) {
  const elements = elementsLus(lireCle(descendante, "W")),
    largeurs = new Map();
  for (let i = 0; i < elements.length;) {
    const premier = nombreLu(elements[i]) ?? 0,
      suite = elements[i + 1];
    if (suite instanceof EcriturePdf.PDFArray) {
      elementsLus(suite).forEach((largeur, rang) => largeurs.set(premier + rang, nombreLu(largeur) ?? 0));
      i += 2;
    } else {
      const dernier = Math.min(nombreLu(suite) ?? premier, premier + 65535);
      for (let numero = premier; numero <= dernier; numero++) largeurs.set(numero, nombreLu(elements[i + 2]) ?? 0);
      i += 3;
    }
  }
  return largeurs;
}

/** Les signes qu'une police simple nomme elle-même (« Differences » : un numéro, puis les noms des signes qui suivent).
 *  @param {ObjetPdf | undefined} encodage @returns {Map<number, string | null>} */
function signesNommes(encodage) {
  const nommes = new Map();
  if (!(encodage instanceof EcriturePdf.PDFDict)) return nommes;
  let numero = 0;
  for (const element of elementsLus(lireCle(encodage, "Differences"))) {
    const nom = nomLu(element);
    if (nom === undefined) numero = nombreLu(element) ?? numero;
    else nommes.set(numero++, lettreDuNom(nom));
  }
  return nommes;
}

/** Comment une police simple sans table lit ses numéros : par l'encodage nommé (Windows ou Mac) ; sans encodage, les
 *  lettres sans accent seulement, et rien du tout si la police se dit faite de symboles.
 *  @param {DictionnairePdf} police @returns {(numero: number) => string | null} */
function lectureParEncodage(police) {
  const encodage = lireCle(police, "Encoding"),
    base = nomLu(encodage) ?? nomLu(lireCle(lireDictionnaire(police, "Encoding"), "BaseEncoding")),
    drapeaux = nombreLu(lireCle(lireDictionnaire(police, "FontDescriptor"), "Flags")) ?? 0;
  if (!base) return numero => (drapeaux & 4 || numero < 32 || numero > 126 ? null : String.fromCharCode(numero));
  const decodeur = new TextDecoder(base === "MacRomanEncoding" ? "macintosh" : "windows-1252");
  // dans l'encodage Windows d'un PDF, le numéro 173 est un vrai trait d'union, pas une coupure invisible
  return numero => (numero === 173 && base !== "MacRomanEncoding" ? "-" : decodeur.decode(new Uint8Array([numero])));
}

/** Une police composée (deux octets par signe). Sans numérotation ordinaire (« Identity »), ses numéros ne veulent rien
 *  dire : null, son texte ne sera pas lu.
 *  @param {DictionnairePdf} police @param {?Map<number, string>} table @returns {?PoliceDuPdf} */
function policeComposee(police, table) {
  if (nomLu(lireCle(police, "Encoding")) !== "Identity-H") return null;
  const [premiere] = elementsLus(lireCle(police, "DescendantFonts")),
    descendante = premiere instanceof EcriturePdf.PDFDict ? premiere : undefined;
  return avecLargeurs(largeursComposees(descendante), nombreLu(lireCle(descendante, "DW")) ?? 1000, 0.001, {
    octetsParSigne: 2,
    composee: true,
    dessinee: false,
    lettres: numero => table?.get(numero) ?? null,
  });
}

/** Une police simple (un octet par signe). @param {DictionnairePdf} police @param {?Map<number, string>} table
 *  @returns {PoliceDuPdf} */
function policeSimple(police, table) {
  const premier = nombreLu(lireCle(police, "FirstChar")) ?? 0,
    liste = elementsLus(lireCle(police, "Widths")),
    largeurs = new Map(liste.map((largeur, rang) => [premier + rang, nombreLu(largeur) ?? 0])),
    absente = nombreLu(lireCle(lireDictionnaire(police, "FontDescriptor"), "MissingWidth")) ?? 0,
    [echelle] = elementsLus(lireCle(police, "FontMatrix")), // polices dessinées (Type 3) : leur propre unité
    nommes = signesNommes(lireCle(police, "Encoding")),
    parEncodage = lectureParEncodage(police);
  return avecLargeurs(largeurs, liste.length ? absente : 556, Math.abs(nombreLu(echelle) ?? 0.001), {
    octetsParSigne: 1,
    composee: false,
    dessinee: nomLu(lireCle(police, "Subtype")) === "Type3",
    lettres: numero => {
      if (table?.has(numero)) return table.get(numero) ?? null;
      return nommes.has(numero) ? (nommes.get(numero) ?? null) : parEncodage(numero);
    },
  });
}

/** Ajoute à une police ses deux fonctions de largeur.
 *  @param {Map<number, number>} largeurs @param {number} ordinaire largeur d'un signe absent de la liste
 *  @param {number} unite ce que vaut une unité de largeur, pour un corps de 1
 *  @param {Omit<PoliceDuPdf, "largeur" | "largeurDeLettre">} police @returns {PoliceDuPdf} */
function avecLargeurs(largeurs, ordinaire, unite, police) {
  /** @type {?Map<string, number>} */
  let parLettre = null;
  return {
    ...police,
    largeur: numero => (largeurs.get(numero) ?? ordinaire) * unite,
    /** La table des lettres se fait à la première demande : elle ne sert qu'aux signes de plusieurs lettres. */
    largeurDeLettre(lettre) {
      if (!parLettre) {
        parLettre = new Map();
        for (const [numero, largeur] of largeurs) parLettre.set(police.lettres(numero) ?? "", largeur * unite);
      }
      return parLettre.get(lettre);
    },
  };
}

/** Lit une police du document ; null si ses numéros de signes ne se lisent pas.
 *  @param {DictionnairePdf} police @returns {?PoliceDuPdf} */
function lirePolice(police) {
  const source = texteDuFlux(lireCle(police, "ToUnicode")),
    table = source ? lireTableDesLettres(source) : null;
  return nomLu(lireCle(police, "Subtype")) === "Type0" ? policeComposee(police, table) : policeSimple(police, table);
}

export { lirePolice };
