/* Couleurs du texte : pour chaque caractère d'un texte, la couleur de sa syllabe ou celle des lettres muettes.
   Couche : fonctions (lecture/). Emploie syllabes-blocs.js.
   Données : aucune : un texte et des couleurs en entrée.
   Accroches : aucune ; employé par les coloriages et par mots-choisis.js.
   Pourquoi ainsi : le texte d'un fichier n'est pas celui d'un clavier : accents écrits à part de leur lettre, « ﬀ » d'un
     seul caractère, coupures invisibles. Il est d'abord remis en lettres ordinaires pour le découpage ; chaque lettre
     garde la place du caractère d'où elle vient. Un mot collé à un signe illisible n'est jamais
     colorié, une adresse de site non plus. */
import { syllabesDuTexte } from "./syllabes-blocs.js";

/** Comment colorier. syllabes : les couleurs des syllabes, employées l'une après l'autre (aucune : l'écriture garde son
 *  encre, seules les lettres muettes changent) ; encreDesPonts : la couleur des ponts dans ce cas ; muette : celle des lettres
 *  muettes (null : la couleur de leur syllabe) ; eFinal : vrai pour donner au « e » final la couleur des muettes ; oral,
 *  blocs, corrections : voir syllabesDuTexte (syllabes-blocs.js). Une couleur s'écrit « #rrggbb », ou comme le dit teintes.js.
 *  @typedef {{syllabes: string[], encreDesPonts?: string, muette?: ?string, eFinal?: boolean, oral?: boolean, blocs?: boolean,
 *    corrections?: import("./syllabes.js").Corrections}} ReglagesDesCouleurs */
/** Une syllabe : ses caractères, lettres muettes du bord non comprises (« fin » exclue), et la couleur de son pont ;
 *  coloriee : vrai si ses lettres la prennent aussi. @typedef {{debut: number, fin: number, teinte: string, coloriee: boolean}} SyllabeColoriee */

/** Un mot du texte et sa place. @typedef {{mot: string, debut: number, fin: number}} MotDuTexte */

const ACCENT_SEPARE = /[\u0300-\u036f]/;
const COUPURE_INVISIBLE = /^[\u00ad\u200b-\u200d\u2060\ufeff]$/;
/** Le petit vide entre deux ponts d'une copie (document-colorie.js) : deux espaces fines insécables entre deux lettres. Une
 *  seule sépare deux mots, comme dans « Louis XIV ». */
const VIDE_DANS_UN_MOT = /(?<=\p{L}\p{M}*)\u202f{2}(?=\p{L})/gu;
const LETTRES_LIEES = /[\ufb00-\ufb06]/;
const ILLISIBLE = "\ufffd";
/** Une adresse de site ou de messagerie : elle se recopie, elle ne se lit pas en syllabes. */
const ADRESSE = /\S*:\/\/\S*|\bwww\.\S+|\S+@\S+\.\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:fr|com|org|net|eu|be|ch)\b\S*/g;

/** Remet un texte de fichier en lettres ordinaires. places : pour chaque caractère rendu, le début et la fin de ceux d'où
 *  il vient. @param {string} brut @returns {{texte: string, places: Array<[number, number]>}} */
function lettresOrdinaires(brut) {
  let texte = "";
  /** @type {Array<[number, number]>} */
  const places = [],
    vides = new Set([...brut.matchAll(VIDE_DANS_UN_MOT)].flatMap(({ index }) => [index, index + 1]));
  for (let debut = 0, fin; debut < brut.length; debut = fin) {
    fin = debut + 1;
    while (fin < brut.length && ACCENT_SEPARE.test(brut[fin])) fin++;
    let lettres = brut.slice(debut, fin);
    if (vides.has(debut) || COUPURE_INVISIBLE.test(lettres)) lettres = "";
    else lettres = LETTRES_LIEES.test(lettres) ? lettres.normalize("NFKC") : lettres.normalize("NFC");
    texte += lettres;
    for (let i = 0; i < lettres.length; i++) places.push([debut, fin]);
  }
  return { texte, places };
}

/** Donne sa couleur à chaque caractère d'un texte (null : on n'y touche pas).
 *  @param {string} brut @param {ReglagesDesCouleurs} reglages
 *  @returns {{teintes: Array<?string>, syllabes: SyllabeColoriee[], mots: MotDuTexte[], illisibles: number}} illisibles :
 *    les signes sans lettre connue, hors des adresses */
function couleursDuTexte(
  brut,
  {
    syllabes: couleurs,
    encreDesPonts = "",
    muette = null,
    eFinal = false,
    oral = false,
    blocs = false,
    corrections = {},
  }
) {
  const { texte, places } = lettresOrdinaires(brut),
    teintes = /** @type {Array<?string>} */ (Array(brut.length).fill(null));
  /** @type {SyllabeColoriee[]} */
  const syllabes = [];
  /** @type {MotDuTexte[]} */
  const mots = [];
  const adresses = [...texte.matchAll(ADRESSE)].map(({ 0: adresse, index }) => [index, index + adresse.length]);
  let place = 0;
  for (const jeton of syllabesDuTexte(texte, { oral, blocs, corrections })) {
    if ("sep" in jeton) {
      place += jeton.sep.length;
      continue;
    }
    const debutDuMot = place;
    place += jeton.mot.length;
    if (texte[debutDuMot - 1] === ILLISIBLE || texte[place] === ILLISIBLE) continue;
    if (adresses.some(([debut, fin]) => debutDuMot >= debut && debutDuMot < fin)) continue;
    mots.push({ mot: jeton.mot, debut: places[debutDuMot][0], fin: places[place - 1][1] });
    let i = debutDuMot;
    jeton.syl.forEach((syllabe, rang) => {
      const teinte = couleurs.length ? couleurs[rang % couleurs.length] : null,
        sonores = [];
      for (const unite of syllabe) {
        const grisee = unite.k === "M" || (eFinal && unite.k === "E"),
          suivantes = places.slice(i, (i += unite.texte.length));
        for (const [debut, fin] of suivantes)
          // « ﬀ » d'un seul caractère à cheval sur deux syllabes : il garde la couleur de la première
          if (!teintes[debut]) teintes.fill((grisee && muette) || teinte, debut, fin);
        if (unite.k !== "M") sonores.push(...suivantes);
      }
      if (sonores.length)
        syllabes.push({
          debut: sonores[0][0],
          fin: sonores[sonores.length - 1][1],
          teinte: teinte ?? encreDesPonts,
          coloriee: teinte !== null,
        });
    });
  }
  const illisibles = texte.replace(ADRESSE, "").split(ILLISIBLE).length - 1;
  return { teintes, syllabes, mots, illisibles };
}

export { VIDE_DANS_UN_MOT, couleursDuTexte };
