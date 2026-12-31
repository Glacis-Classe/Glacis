/* PDF, les signes : suit les ordres d'une page et relève chaque lettre écrite, avec sa place, sa police et son encre.
   Couche : fonctions (lecture/). Emploie pdf-bibliotheque.js, pdf-encres.js, pdf-etat.js, pdf-ordres.js, pdf-polices.js.
   Données : aucune.
   Accroches : aucune ; employé par pdf-colorier.js.
   Pourquoi ainsi : (1) un relevé garde, pour chaque ordre d'écriture, la suite de ses signes : la réécriture
     (pdf-reecriture.js) n'a plus qu'à regarder la couleur donnée à chacun ; (2) un « dessin réutilisé » (Form XObject : un
     bloc que la page pose, parfois plusieurs fois) est lu à chaque endroit où il est posé. S'il écrit du texte, chaque pose
     après la première reçoit sa copie : le même mot peut être colorié ici et pas là ; (3) quand le logiciel qui a fait
     le PDF a noté le vrai texte de quelques signes (« ActualText » : cursives à traits de liaison, coupures de fin de
     ligne), ce texte l'emporte sur les lettres des signes. */
import { estSombre } from "./encre-sombre.js";
import { elementsLus, lireCle, lireDictionnaire, nombreLu, nomLu, texteDuFlux } from "./pdf-bibliotheque.js";
import { allerALaLigne, CHANGEMENTS, composer, deplacer, etatDeDepart, suiviDuFlux, SUR_PLACE } from "./pdf-etat.js";
import { ordresDuFlux } from "./pdf-ordres.js";
import { lirePolice } from "./pdf-polices.js";

/** @typedef {import("./pdf-etat.js").EtatDuDessin} EtatDuDessin */
/** @typedef {import("./pdf-etat.js").Matrice} Matrice */
/** @typedef {import("./pdf-etat.js").Suivi} Suivi */
/** @typedef {import("./pdf-ordres.js").OrdrePdf} OrdrePdf */
/** @typedef {import("./pdf-polices.js").PoliceDuPdf} PoliceDuPdf */
/** Un signe écrit. octets : son numéro, tel que le document l'écrit ; texte : sa lettre (ou plusieurs ; SIGNE_ILLISIBLE si
 *  on ne sait pas) ; (x, y) et (x2, y2) : où il commence et finit sur la page ; hauteur : le corps vu sur la page ;
 *  recoloriable : écriture sombre et visible ; teinte : la couleur que le coloriage lui donne ; suitDe : la lettre dont il est
 *  le trait de liaison ; parts : les couleurs des lettres suivantes, quand il en porte plusieurs (« ff ») de plusieurs
 *  syllabes (debut et fin : de 0 à 1 dans la largeur du signe) ; crayon : la matrice du texte au moment de l'écrire ;
 *  ecriture : de quoi le redessiner (repère, largeur, état).
 *  @typedef {{octets: string, texte: string, police: PoliceDuPdf, x: number, y: number, x2: number, y2: number,
 *    hauteur: number, recoloriable: boolean, teinte: ?string, suitDe: ?SigneDuPdf,
 *    parts: Array<{teinte: string, debut: number, fin: number}>, crayon: Matrice,
 *    ecriture: {repere: readonly number[], largeur: number, etat: EtatDuDessin}}} SigneDuPdf */
/** Un ordre d'écriture relevé : l'ordre, son état, et la suite de ses signes, décalages et octets non lus.
 *  ligne : la matrice du début de sa ligne ; crayon : celle où il laisse le crayon.
 *  @typedef {{ordre: OrdrePdf, etat: EtatDuDessin, suite: Array<SigneDuPdf | number | string>, ligne: Matrice,
 *    crayon: Matrice}} EcritureRelevee */
/** Un dessin réutilisé posé une nouvelle fois : l'ordre qui le pose, et le nom de sa copie dans les ressources.
 *  @typedef {{ordre: OrdrePdf, nom: string}} PoseDUneCopie */
/** Un flux relevé : son texte, ses ordres d'écriture, les copies qu'il pose, combien de « q » y restent ouverts à la fin, et
 *  si lui ou les dessins qu'il pose écrivent quelque chose ; ordres : ceux qui comptent pour le relevé (ni traits, ni images).
 *  @typedef {{source: string, ordres: OrdrePdf[], ecritures: EcritureRelevee[], copies: PoseDUneCopie[], ouverts: number, ecrit: boolean}} FluxReleve */
/** Un dessin réutilisé relevé. copie : pour une copie, son nom et les ressources où elle est rangée.
 *  @typedef {FluxReleve & {flux: FluxPdf, copie?: {poses: DictionnairePdf, nom: string}}} DessinReleve */
/** Le relevé d'un document. signes : ceux de la page en cours ; illisibles : les octets écrits avec une police illisible ;
 *  dessins : les dessins réutilisés déjà lus, et leurs copies ; combienDeCopies : de quoi leur donner un nom à elles.
 *  @typedef {{contexte: ContextePdf, polices: Map<ObjetPdf, ?PoliceDuPdf>, signes: SigneDuPdf[], illisibles: number,
 *    dessins: Map<RenvoiPdf, DessinReleve>, enCours: Set<RenvoiPdf>,
 *    combienDeCopies: number}} ReleveDuPdf */

/** Au-delà, un dessin posé de nouveau n'est plus copié : des dessins emboîtés à l'infini rempliraient la mémoire. */
const COPIES_AU_PLUS = 2000;
/** Les ordres d'écriture. */
const ECRITURES = new Set(["Tj", "TJ", "'", '"']);
/** Les autres ordres que suit le relevé, en plus des changements d'état. */
const AUTRES_SUIVIS = new Set(["Tf", "Do", "BMC", "BDC", "EMC"]);
/** Le texte d'un signe dont on ne sait pas la lettre. */
const SIGNE_ILLISIBLE = "\ufffd";

/** La police que nomme l'ordre « Tf » (« /F1 12 Tf »). @param {ReleveDuPdf} releve @param {Suivi} suivi @param {OrdrePdf} ordre */
function choisirPolice(releve, suivi, ordre) {
  const [nom, corps] = ordre.valeurs,
    police = lireDictionnaire(lireDictionnaire(suivi.ressources, "Font"), nom?.nom ?? "");
  if (police && !releve.polices.has(police)) releve.polices.set(police, lirePolice(police));
  Object.assign(suivi.etat, {
    police: police ? releve.polices.get(police) : null,
    nomDePolice: suivi.source.slice(ordre.debut, ordre.fin).split(/[\s\0]/, 1)[0],
    corps: corps?.nombre ?? 1,
  });
}

/** Relève un signe et avance le crayon. @param {ReleveDuPdf} releve @param {Suivi} suivi @param {PoliceDuPdf} police
 *  @param {string} octets @returns {SigneDuPdf} */
function releverSigne(releve, suivi, police, octets) {
  const { etat, crayon } = suivi,
    numero = octets.length === 2 ? octets.charCodeAt(0) * 256 + octets.charCodeAt(1) : octets.charCodeAt(0),
    lettres = police.lettres(numero)?.replace(/[\ufb00-\ufb06]/g, liees => liees.normalize("NFKC")),
    largeur = police.largeur(numero) * etat.corps * etat.etirement,
    debut = deplacer(0, etat.decalage, composer(crayon, etat.page)),
    fin = deplacer(largeur, 0, debut),
    entreMots = numero === 32 && !police.composee ? etat.entreMots : 0;
  // ni caractère de commande, ni lettre d'un alphabet privé à la police : on ne sait pas ce qui est écrit
  const lisible = lettres && !/[\0-\x08\ufffd\ue000-\uf8ff]/.test(lettres);
  /** @type {SigneDuPdf} */
  const signe = {
    octets,
    texte: lisible ? lettres : SIGNE_ILLISIBLE,
    police,
    x: debut[4],
    y: debut[5],
    x2: fin[4],
    y2: fin[5],
    hauteur: Math.hypot(debut[2], debut[3]) * Math.abs(etat.corps),
    recoloriable: estSombre(etat.remplissage.rvb) && [0, 2].includes(etat.mode),
    teinte: null,
    suitDe: null,
    parts: [],
    crayon,
    ecriture: { repere: composer(crayon, etat.flux), largeur, etat: { ...etat } },
  };
  suivi.crayon = deplacer(largeur + (etat.entreLettres + entreMots) * etat.etirement, 0, crayon);
  releve.signes.push(signe);
  return signe;
}

/** Ce que « ' » et « " » font avant d'écrire : régler les écarts, aller à la ligne. @param {Suivi} suivi @param {OrdrePdf} ordre */
function preparerLaLigne(suivi, ordre) {
  if (ordre.nom !== '"' && ordre.nom !== "'") return;
  if (ordre.nom === '"') {
    suivi.etat.entreMots = ordre.valeurs[0]?.nombre ?? 0;
    suivi.etat.entreLettres = ordre.valeurs[1]?.nombre ?? 0;
  }
  allerALaLigne(suivi, 0, -suivi.etat.interligne);
}

/** Un ordre d'écriture : relève ses signes un par un. @param {ReleveDuPdf} releve @param {Suivi} suivi @param {OrdrePdf} ordre
 *  @returns {EcritureRelevee} */
function releverEcriture(releve, suivi, ordre) {
  preparerLaLigne(suivi, ordre);
  const { etat } = suivi,
    { police } = etat,
    morceaux = ordre.nom === "TJ" ? (ordre.valeurs[0]?.liste ?? []) : ordre.valeurs.slice(-1);
  /** @type {EcritureRelevee["suite"]} */
  const suite = [];
  for (const { nombre, chaine = "" } of morceaux) {
    if (nombre !== undefined) {
      suivi.crayon = deplacer((-nombre / 1000) * etat.corps * etat.etirement, 0, suivi.crayon);
      suite.push(nombre);
    } else if (police) {
      for (let i = 0; i < chaine.length; i += police.octetsParSigne)
        suite.push(releverSigne(releve, suivi, police, chaine.slice(i, i + police.octetsParSigne)));
    } else {
      suite.push(chaine);
      releve.illisibles += chaine.length;
    }
  }
  return { ordre, etat: { ...etat }, suite, ligne: suivi.ligne, crayon: suivi.crayon };
}

/** Un dessin réutilisé, posé par la page (« /Fm1 Do ») : ses signes se relèvent à leur place dans le texte.
 *  @param {ReleveDuPdf} releve @param {Suivi} suivi @param {OrdrePdf} ordre
 *  @returns {{ecrit: boolean, copie: ?string}} s'il écrit quelque chose, et le nom de sa copie s'il était déjà posé */
function releverDessin(releve, suivi, ordre) {
  const poses = lireDictionnaire(suivi.ressources, "XObject"),
    renvoi = poses?.get(EcriturePdf.PDFName.of(ordre.valeurs[0]?.nom ?? "")),
    rien = { ecrit: false, copie: null };
  if (!poses || !(renvoi instanceof EcriturePdf.PDFRef) || releve.enCours.has(renvoi)) return rien;
  const connu = releve.dessins.get(renvoi),
    flux = connu?.flux ?? releve.contexte.lookup(renvoi);
  if (connu && (!connu.ecrit || releve.combienDeCopies >= COPIES_AU_PLUS)) return rien;
  if (!(flux instanceof EcriturePdf.PDFStream) || nomLu(lireCle(flux.dict, "Subtype")) !== "Form") return rien;
  releve.enCours.add(renvoi);
  const contenu = releverLeDessin(releve, suivi, flux, connu);
  releve.enCours.delete(renvoi);
  if (!connu) {
    releve.dessins.set(renvoi, { ...contenu, flux });
    return { ecrit: contenu.ecrit, copie: null };
  }
  return { ecrit: true, copie: nommerLaCopie(releve, poses, { ...contenu, flux }) };
}

/** Range la copie d'un dessin dans les ressources qui la posent, sous un nom libre (un PDF déjà colorié en a pris).
 *  @param {ReleveDuPdf} releve @param {DictionnairePdf} poses @param {DessinReleve} dessin
 *  @returns {string} son nom */
function nommerLaCopie(releve, poses, dessin) {
  let nom = "";
  do nom = `GlacisCopie${++releve.combienDeCopies}`;
  while (poses.get(EcriturePdf.PDFName.of(nom)));
  const renvoi = releve.contexte.register(dessin.flux);
  releve.dessins.set(renvoi, { ...dessin, copie: { poses, nom } });
  poses.set(EcriturePdf.PDFName.of(nom), renvoi);
  return nom;
}

/** Relève le contenu d'un dessin réutilisé, là où il est posé. @param {ReleveDuPdf} releve @param {Suivi} suivi
 *  @param {FluxPdf} flux @param {FluxReleve} [connu] ce qu'une pose d'avant en a lu : un décor chargé ne se relit pas
 *  @returns {FluxReleve} */
function releverLeDessin(releve, suivi, flux, connu) {
  const matrice = elementsLus(lireCle(flux.dict, "Matrix")).map(element => nombreLu(element) ?? 0),
    { remplissage, contour } = suivi.etat;
  const aSuivre = connu ?? ordresSuivis(texteDuFlux(flux));
  return releverFlux(releve, aSuivre, lireDictionnaire(flux.dict, "Resources") ?? suivi.ressources, {
    ...suivi.etat,
    page: matrice.length === 6 ? composer(matrice, suivi.etat.page) : suivi.etat.page,
    flux: SUR_PLACE,
    // les encres héritées de la page se redisent en nombres : le nom de leur espace de couleur manque peut-être au dessin
    remplissage: { ...remplissage, espace: "", ordre: `${remplissage.rvb.join(" ")} rg` },
    contour: { ...contour, espace: "", ordre: `${contour.rvb.join(" ")} RG` },
  });
}

/** Le « vrai texte » qu'annonce une marque (« /Span <</ActualText (é)>> BDC »), ou null. @param {OrdrePdf} ordre
 *  @param {DictionnairePdf | undefined} ressources @returns {?string} */
function vraiTexteAnnonce(ordre, ressources) {
  const details = ordre.valeurs[1],
    rang = details?.liste?.findIndex(({ nom }) => nom === "ActualText") ?? -1;
  let texte = rang < 0 ? undefined : details?.liste?.[rang + 1]?.chaine;
  if (details?.nom) {
    const objet = lireCle(lireDictionnaire(lireDictionnaire(ressources, "Properties"), details.nom), "ActualText");
    if (objet && "asBytes" in objet)
      texte = String.fromCharCode(.../** @type {{asBytes: () => Uint8Array}} */ (objet).asBytes());
  }
  if (!texte?.startsWith("\xfe\xff")) return texte ?? null;
  return texte
    .slice(2)
    .replace(/([\s\S])([\s\S])/g, (_, fort, faible) =>
      String.fromCharCode(fort.charCodeAt(0) * 256 + faible.charCodeAt(0))
    );
}

/** Partage le vrai texte entre les signes qu'il couvre. Plus de signes que de lettres (cursive : la lettre, puis son trait
 *  de liaison) : le signe en trop suit la lettre d'avant. Moins de signes que de lettres : le dernier porte le reste. Un
 *  texte qui ne dit rien de plus que les signes (aux espaces près) ne change rien.
 *  @param {SigneDuPdf[]} signes @param {string} texte */
function poserVraiTexte(signes, texte) {
  /** @param {string} brut */
  const sansEspace = brut => brut.normalize("NFKC").replace(/\s/g, "");
  if (sansEspace(signes.map(signe => signe.texte).join("")) === sansEspace(texte)) return;
  const lettres = [...texte.normalize("NFC")];
  /** @type {?SigneDuPdf} */
  let precedent = null;
  signes.forEach((signe, rang) => {
    const enTrop = signes.length - rang > lettres.length;
    if (!lettres.length || (precedent && enTrop && signe.texte !== lettres[0])) {
      signe.texte = "";
      signe.suitDe = precedent;
      return;
    }
    signe.texte = lettres.splice(0, rang === signes.length - 1 ? lettres.length : 1).join("");
    precedent = signe;
  });
}

/** Le texte d'un flux et ceux de ses ordres qui comptent pour le relevé. @param {string} source */
const ordresSuivis = source => ({
  source,
  ordres: [...ordresDuFlux(source)].filter(
    ({ nom }) => CHANGEMENTS.has(nom) || ECRITURES.has(nom) || AUTRES_SUIVIS.has(nom)
  ),
});

/** Suit les ordres d'un flux et relève ce qu'il écrit. @param {ReleveDuPdf} releve
 *  @param {{source: string, ordres: OrdrePdf[]}} flux @param {DictionnairePdf | undefined} ressources
 *  @param {EtatDuDessin} etat @returns {FluxReleve} */
function releverFlux(releve, { source, ordres }, ressources, etat) {
  const suivi = suiviDuFlux(source, ressources, etat);
  /** @type {EcritureRelevee[]} */
  const ecritures = [];
  /** @type {PoseDUneCopie[]} */
  const copies = [];
  let ecrit = false;
  /** @type {Array<{texte: ?string, depuis: number}>} */
  const marques = [];
  for (const ordre of ordres) {
    CHANGEMENTS.get(ordre.nom)?.(suivi, ordre);
    if (ordre.nom === "Tf") choisirPolice(releve, suivi, ordre);
    else if (ECRITURES.has(ordre.nom)) ecritures.push(releverEcriture(releve, suivi, ordre));
    else if (ordre.nom === "Do") {
      const dessin = releverDessin(releve, suivi, ordre);
      ecrit ||= dessin.ecrit;
      if (dessin.copie) copies.push({ ordre, nom: dessin.copie });
    } else if (ordre.nom === "BMC") marques.push({ texte: null, depuis: 0 });
    else if (ordre.nom === "BDC")
      marques.push({ texte: vraiTexteAnnonce(ordre, ressources), depuis: releve.signes.length });
    else if (ordre.nom === "EMC") {
      const marque = marques.pop();
      if (marque?.texte) poserVraiTexte(releve.signes.slice(marque.depuis), marque.texte);
    }
  }
  return { source, ordres, ecritures, copies, ouverts: suivi.gardes.length, ecrit: ecrit || ecritures.length > 0 };
}

/** Un relevé vide, commun à toutes les pages d'un document. @param {ContextePdf} contexte @returns {ReleveDuPdf} */
const nouveauReleve = contexte => ({
  contexte,
  polices: new Map(),
  signes: [],
  illisibles: 0,
  dessins: new Map(),
  enCours: new Set(),
  combienDeCopies: 0,
});

/** Relève une page : ses signes dans l'ordre du document, et ses écritures. @param {ReleveDuPdf} releve @param {string} source
 *  @param {DictionnairePdf | undefined} ressources @returns {{contenu: FluxReleve, signes: SigneDuPdf[]}} */
function releverPage(releve, source, ressources) {
  releve.signes = [];
  const contenu = releverFlux(releve, ordresSuivis(source), ressources, etatDeDepart());
  return { contenu, signes: releve.signes };
}

export { nouveauReleve, releverPage };
