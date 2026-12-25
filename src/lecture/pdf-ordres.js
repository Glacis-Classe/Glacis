/* PDF, les ordres : découpe le contenu d'une page en ordres de dessin (« écris ces lettres », « change de couleur »…).
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune ; un texte en entrée (un caractère par octet), des ordres en sortie.
   Accroches : aucune ; employé par pdf-signes.js.
   Pourquoi ainsi : un PDF écrit ses valeurs avant l'ordre qui les emploie : « 12 0 0 rg », « (Le lapin) Tj ». Chaque ordre
     garde sa place dans le texte (debut, fin) : la réécriture ne remplace que les ordres d'écriture, tout le reste du
     flux est recopié à l'identique. */

/** Une valeur donnée à un ordre : un nombre, une chaîne d'octets, un nom, une liste (dictionnaire compris) ou un mot.
 *  @typedef {{nombre?: number, chaine?: string, nom?: string, liste?: ValeurPdf[], mot?: string}} ValeurPdf */
/** Un ordre : son nom, ses valeurs, sa place dans le flux (valeurs comprises).
 *  @typedef {{nom: string, valeurs: ValeurPdf[], debut: number, fin: number}} OrdrePdf */
/** L'avancée de la lecture. @typedef {{source: string, place: number}} Lecture */

const FIN_DE_MOT = /[\0\t\n\f\r ()<>[\]{}/%]/;
/** Les caractères écrits par une barre oblique et une lettre dans une chaîne. */
const ECHAPPES = new Map([
  ["n", "\n"],
  ["r", "\r"],
  ["t", "\t"],
  ["b", "\b"],
  ["f", "\f"],
]);

/** Passe les blancs et les commentaires. @param {Lecture} lecture */
function passerLesBlancs(lecture) {
  const motif = /(?:[\0\t\n\f\r ]|%[^\n\r]*)*/y;
  motif.lastIndex = lecture.place;
  motif.exec(lecture.source);
  lecture.place = motif.lastIndex;
}

/** Lit le caractère écrit après une barre oblique : « \351 » (octal), « \n », « \( », ou une fin de ligne ignorée.
 *  @param {Lecture} lecture @returns {string} */
function lireEchappe(lecture) {
  const suite = /(?:([0-7]{1,3})|(\r\n|[\r\n])|([\s\S]))/y;
  suite.lastIndex = lecture.place + 1;
  const trouve = suite.exec(lecture.source);
  lecture.place = trouve ? suite.lastIndex : lecture.source.length;
  if (!trouve || trouve[2]) return "";
  return trouve[1] ? String.fromCharCode(parseInt(trouve[1], 8) & 255) : (ECHAPPES.get(trouve[3]) ?? trouve[3]);
}

/** Lit une chaîne entre parenthèses (elles peuvent s'emboîter). @param {Lecture} lecture @returns {ValeurPdf} */
function lireChaine(lecture) {
  const { source } = lecture;
  let chaine = "",
    profondeur = 1;
  lecture.place++;
  while (lecture.place < source.length) {
    const caractere = source[lecture.place];
    if (caractere === "\\") {
      chaine += lireEchappe(lecture);
      continue;
    }
    lecture.place++;
    if (caractere === "(") profondeur++;
    if (caractere === ")" && --profondeur === 0) break;
    chaine += caractere;
  }
  return { chaine };
}

/** Lit une chaîne écrite en hexadécimal : « <00A4> ». @param {Lecture} lecture @returns {ValeurPdf} */
function lireChaineHexa(lecture) {
  const place = lecture.source.indexOf(">", lecture.place),
    fin = place < 0 ? lecture.source.length : place;
  let hexa = lecture.source.slice(lecture.place + 1, fin).replace(/[^\da-f]/gi, "");
  if (hexa.length % 2) hexa += "0"; // le dernier chiffre peut être omis : il vaut zéro
  lecture.place = fin + 1;
  return { chaine: hexa.replace(/../g, octet => String.fromCharCode(parseInt(octet, 16))) };
}

/** Lit les éléments d'une liste ou d'un dictionnaire, jusqu'à sa fin. @param {Lecture} lecture @param {string} fin
 *  @returns {ValeurPdf} */
function lireListe(lecture, fin) {
  /** @type {ValeurPdf[]} */
  const liste = [];
  lecture.place += fin.length;
  for (;;) {
    passerLesBlancs(lecture);
    if (lecture.place >= lecture.source.length) break;
    if (lecture.source.startsWith(fin, lecture.place)) {
      lecture.place += fin.length;
      break;
    }
    liste.push(lireValeur(lecture));
  }
  return { liste };
}

/** Lit un nom, un nombre ou un mot (un ordre, « true »…). @param {Lecture} lecture @returns {ValeurPdf} */
function lireMot(lecture) {
  const { source, place } = lecture;
  let fin = place + 1; // toujours un caractère au moins : un signe perdu ne bloque pas la lecture
  while (fin < source.length && !FIN_DE_MOT.test(source[fin])) fin++;
  lecture.place = fin;
  const mot = source.slice(place, fin);
  if (mot.startsWith("/")) {
    const nom = mot.slice(1).replace(/#([\da-f]{2})/gi, (_, octet) => String.fromCharCode(parseInt(octet, 16)));
    return { nom };
  }
  return /^[+\-.\d]*\d[+\-.\d]*$/.test(mot) ? { nombre: parseFloat(mot) || 0 } : { mot };
}

/** Lit la valeur ou le mot qui commence ici. @param {Lecture} lecture @returns {ValeurPdf} */
function lireValeur(lecture) {
  const deux = lecture.source.slice(lecture.place, lecture.place + 2);
  if (deux === "<<") return lireListe(lecture, ">>");
  if (deux[0] === "[") return lireListe(lecture, "]");
  if (deux[0] === "(") return lireChaine(lecture);
  return deux[0] === "<" ? lireChaineHexa(lecture) : lireMot(lecture);
}

/** Passe une image écrite dans le flux (BI … ID octets EI). « EI » peut se trouver par hasard dans les octets de l'image :
 *  la vraie fin est suivie d'un texte ordinaire. @param {Lecture} lecture */
function passerImage(lecture) {
  const debut = /[^A-Za-z]ID\s/g,
    fin = /\sEI(?=[\t\n\r\x20-\x7e]{10}|[\t\n\r\x20-\x7e]*$)(?=\s|$)/g;
  debut.lastIndex = lecture.place;
  fin.lastIndex = debut.exec(lecture.source) ? debut.lastIndex - 1 : lecture.source.length;
  lecture.place = fin.exec(lecture.source) ? fin.lastIndex : lecture.source.length;
}

/** Découpe un flux en ordres, dans l'ordre du fichier. @param {string} source @returns {Generator<OrdrePdf>} */
function* ordresDuFlux(source) {
  /** @type {Lecture} */
  const lecture = { source, place: 0 };
  /** @type {ValeurPdf[]} */
  let valeurs = [];
  let debut = -1;
  for (;;) {
    passerLesBlancs(lecture);
    if (lecture.place >= source.length) return;
    if (debut < 0) debut = lecture.place;
    const valeur = lireValeur(lecture);
    if (valeur.mot === undefined || ["true", "false", "null"].includes(valeur.mot)) {
      valeurs.push(valeur);
      continue;
    }
    if (valeur.mot === "BI") passerImage(lecture);
    yield { nom: valeur.mot, valeurs, debut, fin: lecture.place };
    valeurs = [];
    debut = -1;
  }
}

export { ordresDuFlux };
