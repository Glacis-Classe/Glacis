/* OPÉRATIONS POSÉES › la division : la potence, euclidienne ou décimale (au dixième, au centième…), un chiffre du
   quotient après l'autre (partage, produit soustrait, chiffre abaissé).
   Couche : fonctions (tableaux/). Sorti de operations-posees.js sans rien changer ; du calcul seul, sans état.
   Données : aucune.
   Accroches : aucune. */
import { ecrire, grille, lire, nombreCh, rang, rang1 } from "./operations-posees-base.js";

/** @typedef {import("./operations-posees-base.js").Nombre} Nombre */
/** @typedef {import("./operations-posees-base.js").Feuille} Feuille */
/** @typedef {import("./operations-posees-base.js").PlanPose} PlanPose */
/** @typedef {import("./operations-posees-base.js").TraitVertical} TraitVertical */
/** Ce que partagent les étapes de la potence d'une division.
 *  @typedef {{feuille: Feuille, x: Nombre, diviseur: number, dig: number[], chiffresEntiers: number, reel: number,
 *    decimal: boolean, rangDepart: number, debutQuotient: number, chiffresQuotient: number, fin: number,
 *    posees: boolean, ligneDonnee: number, ligneQuotient: number, colonneDuDividende: (position: number) => number,
 *    colonneDuQuotient: (position: number) => number}} EtatDivision */

/* ---------- division (potence) : euclidienne, ou décimale au dixième, au centième… ---------- */
/** @param {number|string|Nombre} x @param {number} diviseur @param {{posees?: boolean, decimales?: number}} [options]
 *  @returns {PlanPose} */
function division(x, diviseur, { posees = true, decimales = 0 } = {}) {
  x = /** @type {Nombre} */ (lire(x));
  const dig = String(x.valeur)
    .padStart(x.k + 1, "0")
    .split("")
    .map(Number);
  const chiffresEntiers = dig.length - x.k,
    decimalesVoulues = Math.max(decimales, x.k),
    total = chiffresEntiers + decimalesVoulues,
    decimal = decimalesVoulues > 0;
  while (dig.length < total) dig.push(0);
  const reel = chiffresEntiers + x.k; // chiffres vraiment écrits (après : zéros ajoutés)
  const Dtx = ecrire(x.valeur, x.k);
  let rangDepart = 1;
  while (rangDepart < total && +dig.slice(0, rangDepart).join("") < diviseur) rangDepart++;
  if (!decimal && x.valeur < diviseur) return divisionPlusPetite(x.valeur, diviseur);
  const debutQuotient = Math.min(rangDepart - 1, chiffresEntiers - 1); // position du premier chiffre du quotient
  const fin = dernierRangDuQuotient(dig, rangDepart, total, diviseur, reel, chiffresEntiers);
  const colonnesDonnees = Math.max(fin + 1, rangDepart),
    chiffresQuotient = fin - debutQuotient + 1;
  const largeurDiviseur = Math.max(nombreCh(diviseur), chiffresQuotient) + 1,
    nombreCols = colonnesDonnees + 1 + largeurDiviseur,
    colonneQuotient = colonnesDonnees + 1,
    feuille = grille(nombreCols);
  /** @param {number} position */
  const colonneD = position => 1 + position,
    /** @param {number} position */
    colonneQ = position => colonneQuotient + 1 + (position - debutQuotient);
  const ligneDonnee = feuille.ligne("n"),
    ligneQuotient = feuille.ligne("n");
  for (let position = 0; position < Math.min(colonnesDonnees, reel); position++)
    feuille.pose(ligneDonnee, colonneD(position), dig[position], 0, "don");
  for (let indice = 0; indice < nombreCh(diviseur); indice++)
    feuille.pose(ligneDonnee, colonneQuotient + 1 + indice, String(diviseur)[indice], 0, "don dv");
  feuille.deco.push(
    { type: "vline", colonne: colonneQuotient, ligneDebut: 0, ligneFin: null },
    { type: "hline", ligne: 0, colonneDebut: colonneQuotient, colonneFin: nombreCols - 1 }
  );
  if (x.k) feuille.deco.push({ type: "virg", ligne: ligneDonnee, colonne: colonneD(chiffresEntiers - 1), et: 0 });
  /* ce que partagent les étapes de la potence */
  const etat = /** @type {EtatDivision} */ ({
    feuille,
    x,
    diviseur,
    dig,
    chiffresEntiers,
    reel,
    decimal,
    rangDepart,
    debutQuotient,
    chiffresQuotient,
    fin,
    posees,
    ligneDonnee,
    ligneQuotient,
    colonneDuDividende: colonneD,
    colonneDuQuotient: colonneQ,
  });
  premierPartage(etat);
  return conclureDivision(etat, Dtx, partager(etat));
}
/** Division euclidienne d'un dividende plus petit que le diviseur : quotient 0, et le reste est le dividende.
 *  (Au dixième ou plus loin, rien de particulier : le partage continue après la virgule.)
 *  @param {number} dividende @param {number} diviseur @returns {PlanPose} */
function divisionPlusPetite(dividende, diviseur) {
  const chiffres = [...String(dividende)],
    colonneQuotient = chiffres.length + 1,
    nombreCols = colonneQuotient + nombreCh(diviseur) + 1,
    feuille = grille(nombreCols),
    ligneDonnee = feuille.ligne("n"),
    ligneQuotient = feuille.ligne("n");
  chiffres.forEach((valeur, position) => feuille.pose(ligneDonnee, 1 + position, valeur, 0, "don"));
  for (let indice = 0; indice < nombreCh(diviseur); indice++)
    feuille.pose(ligneDonnee, colonneQuotient + 1 + indice, String(diviseur)[indice], 0, "don dv");
  feuille.deco.push(
    { type: "vline", colonne: colonneQuotient, ligneDebut: 0, ligneFin: 1 },
    { type: "hline", ligne: 0, colonneDebut: colonneQuotient, colonneFin: nombreCols - 1 }
  );
  const e = feuille.etape(
    `${dividende} est plus petit que ${diviseur} : dans ${dividende}, il y a 0 fois ${diviseur}. Le quotient est 0 et le reste est ${dividende}.`
  );
  feuille.pose(ligneQuotient, colonneQuotient + 1, "0", e, "quo", { saisie: true });
  const egalite = `${dividende} = (${diviseur} × 0) + ${dividende}`;
  feuille.etape(egalite + ".");
  return { ...feuille, resultat: 0, k: 0, reste: dividende, titre: `${dividende} ÷ ${diviseur}`, egalite };
}
/** Le rang du dividende où la division s'arrête : un reste nul une fois tous les chiffres écrits abaissés, sinon le
 *  dernier rang demandé. @param {number[]} dig @param {number} rangDepart @param {number} total @param {number} diviseur
 *  @param {number} reel @param {number} chiffresEntiers */
function dernierRangDuQuotient(dig, rangDepart, total, diviseur, reel, chiffresEntiers) {
  let part = +dig.slice(0, rangDepart).join("");
  for (let position = rangDepart - 1; position < total; position++) {
    const rest = part % diviseur;
    if (rest === 0 && position >= reel - 1 && position >= chiffresEntiers - 1) return position;
    if (position < total - 1) part = rest * 10 + dig[position + 1];
  }
  return total - 1;
}
/** Un 0 ajouté au dividende après ses chiffres (avec la virgule, s'il n'en avait pas).
 *  @param {EtatDivision} etat @param {number} position @param {number} e */
function ajouterZero({ feuille, x, chiffresEntiers, ligneDonnee, colonneDuDividende: colonneD }, position, e) {
  feuille.pose(ligneDonnee, colonneD(position), "0", e, "don pad");
  if (!x.k && position === chiffresEntiers)
    feuille.deco.push({ type: "virg", ligne: ligneDonnee, colonne: colonneD(chiffresEntiers - 1), et: e });
}
/** Le nom du rang du nombre partagé, après la virgule (« 3 dixièmes »).
 *  @param {Pick<EtatDivision, "decimal"|"chiffresEntiers">} etat @param {number} position */
function nomPart({ decimal, chiffresEntiers }, position) {
  return decimal && position >= chiffresEntiers ? ` ${rang(chiffresEntiers - 1 - position)}` : "";
}
/** Étape 1 : le premier nombre à partager, et ce qu'on sait déjà du quotient. @param {EtatDivision} etat */
function premierPartage(etat) {
  const {
    feuille,
    diviseur,
    dig,
    chiffresEntiers,
    reel,
    decimal,
    rangDepart,
    debutQuotient,
    chiffresQuotient,
    ligneDonnee,
    ligneQuotient,
    colonneDuDividende: colonneD,
    colonneDuQuotient: colonneQ,
  } = etat;
  /** Le nombre que font les premiers chiffres du dividende (« 0,05 » : 5, et non « 005 »). @param {number} combien */
  const premiers = combien => Number(dig.slice(0, combien).join(""));
  let phrase =
    rangDepart > 1
      ? `Je cherche le premier nombre à partager : ${premiers(rangDepart - 1)} est trop petit ` +
        `(plus petit que ${diviseur}), je prends ${premiers(rangDepart)}${nomPart(etat, rangDepart - 1)}.`
      : `Je commence par ${dig[0]} ${rang(chiffresEntiers - 1)} : dans ${dig[0]}, il y a au moins une fois ${diviseur}.`;
  const etapeDebut = feuille.etapes.length + 1;
  for (let position = reel; position < rangDepart; position++) ajouterZero(etat, position, etapeDebut);
  if (rangDepart > reel)
    phrase += ` Il n'y a plus de chiffre : j'ajoute ${rangDepart - reel > 1 ? "des zéros" : "un 0"} après la virgule.`;
  if (debutQuotient < rangDepart - 1) {
    phrase += ` Le quotient commence par 0,${"0".repeat(Math.max(0, rangDepart - 1 - chiffresEntiers))}… : j'écris le 0 des unités et la virgule.`;
    for (let position = debutQuotient; position < rangDepart - 1; position++)
      feuille.pose(ligneQuotient, colonneQ(position), "0", etapeDebut, "quo", { saisie: true });
    feuille.deco.push({ type: "virg", ligne: ligneQuotient, colonne: colonneQ(chiffresEntiers - 1), et: etapeDebut });
  } else if (!decimal) phrase += ` Le quotient aura ${chiffresQuotient} chiffre${chiffresQuotient > 1 ? "s" : ""}.`;
  else
    phrase += ` Avant la virgule, le quotient aura ${chiffresEntiers - debutQuotient} chiffre${chiffresEntiers - debutQuotient > 1 ? "s" : ""}.`;
  feuille.etape(phrase);
  for (let position = 0; position < rangDepart; position++)
    feuille.lignes[ligneDonnee].cases[colonneD(position)].part = etapeDebut;
}
/** Les étapes du partage, un chiffre du quotient après l'autre ; rend le dernier nombre partagé.
 *  @param {EtatDivision} etat */
function partager(etat) {
  const {
    feuille,
    diviseur,
    dig,
    rangDepart,
    fin,
    posees,
    ligneQuotient,
    colonneDuDividende: colonneD,
    colonneDuQuotient: colonneQ,
  } = etat;
  let part = +dig.slice(0, rangDepart).join(""),
    libre = /** @type {number|null} */ (ligneQuotient),
    dernier = null;
  /* la ligne du quotient sert d'abord au premier reste (rien n'est encore écrit dessous) */
  const nouvelle = () => {
    if (libre != null) {
      const ligne = libre;
      libre = null;
      return ligne;
    }
    return feuille.ligne("n");
  };
  for (let position = rangDepart - 1; position <= fin; position++) {
    const quotient = Math.floor(part / diviseur),
      prod = quotient * diviseur,
      rest = part - prod;
    const etapeQuotient = feuille.etape(
      `Dans ${part}${nomPart(etat, position)}, combien de fois ${diviseur} ? ${quotient} fois, ` +
        `car ${quotient} × ${diviseur} ` +
        `= ${prod}${quotient < 9 ? ` et ${quotient + 1} × ${diviseur} = ${(quotient + 1) * diviseur}, c'est trop` : ""}. J'écris ${quotient} au quotient.`
    );
    feuille.pose(ligneQuotient, colonneQ(position), quotient, etapeQuotient, "quo", { saisie: true });
    const etapeSoustraction = feuille.etape(
      `${part} − ${prod} = ${rest}.${rest >= diviseur ? "" : ` Le reste ${rest} est bien plus petit que ${diviseur}.`}`
    );
    if (posees) poserProduit(etat, nouvelle(), position, prod, part, etapeSoustraction);
    dernier = nouvelle();
    const restTexte = String(rest);
    for (let indice = 0; indice < restTexte.length; indice++)
      feuille.pose(
        dernier,
        colonneD(position - restTexte.length + 1 + indice),
        restTexte[indice],
        etapeSoustraction,
        "reste",
        { saisie: true }
      );
    if (position < fin) part = abaisser(etat, position, rest, dernier);
  }
  return part;
}
/** Le produit soustrait, écrit sous le nombre partagé, et son trait.
 *  @param {EtatDivision} etat @param {number} ligneProduit @param {number} position @param {number} prod @param {number} part
 *  @param {number} etapeSoustraction */
function poserProduit(
  { feuille, colonneDuDividende: colonneD },
  ligneProduit,
  position,
  prod,
  part,
  etapeSoustraction
) {
  const produitTexte = String(prod);
  for (let indice = 0; indice < produitTexte.length; indice++)
    feuille.pose(
      ligneProduit,
      colonneD(position - produitTexte.length + 1 + indice),
      produitTexte[indice],
      etapeSoustraction,
      "prod",
      { saisie: true }
    );
  feuille.pose(
    ligneProduit,
    colonneD(position - Math.max(produitTexte.length, String(part).length)),
    "−",
    etapeSoustraction,
    "sig"
  );
  const ligneBarre = feuille.ligne("bar");
  feuille.deco.push({
    type: "bar",
    ligne: ligneBarre,
    colonneDebut: colonneD(position - String(part).length + 1),
    colonneFin: colonneD(position),
    et: etapeSoustraction,
  });
}
/** Abaisser le chiffre suivant (un 0 ajouté s'il n'y en a plus) ; rend le nouveau nombre à partager.
 *  @param {EtatDivision} etat @param {number} position @param {number} rest @param {number} dernier */
function abaisser(etat, position, rest, dernier) {
  const {
    feuille,
    dig,
    chiffresEntiers,
    reel,
    decimal,
    rangDepart,
    debutQuotient,
    ligneDonnee,
    ligneQuotient,
    colonneDuDividende: colonneD,
    colonneDuQuotient: colonneQ,
  } = etat;
  const e = feuille.etapes.length + 1;
  let phrase = "";
  if (position + 1 >= reel) {
    ajouterZero(etat, position + 1, e);
    phrase = `Il n'y a plus de chiffre à abaisser : j'ajoute un 0 après la virgule. `;
  }
  phrase += `J'abaisse le ${dig[position + 1]}${decimal && position + 1 >= chiffresEntiers ? ` (chiffre des ${rang(chiffresEntiers - 2 - position)})` : ""} : ${rest * 10 + dig[position + 1]}.`;
  if (position + 1 === chiffresEntiers && debutQuotient >= rangDepart - 1) {
    phrase += " C'est le premier chiffre après la virgule : je place la virgule au quotient.";
    feuille.deco.push({ type: "virg", ligne: ligneQuotient, colonne: colonneQ(chiffresEntiers - 1), et: e });
  }
  feuille.etape(phrase);
  feuille.pose(dernier, colonneD(position + 1), dig[position + 1], e, "abs");
  feuille.lignes[ligneDonnee].cases[colonneD(position + 1)].abaisse = e;
  return rest * 10 + dig[position + 1];
}
/** La fin : quotient et reste, ou valeur exacte, ou valeur approchée ; rend l'opération posée.
 *  @param {EtatDivision} etat @param {string} Dtx @param {number} part @returns {PlanPose} */
function conclureDivision({ feuille, x, diviseur, chiffresEntiers, fin, decimal }, Dtx, part) {
  const rFin = part % diviseur,
    decimalesQuotient = Math.max(0, fin - chiffresEntiers + 1);
  const quotientEntier = Math.floor((x.valeur * 10 ** (decimalesQuotient - x.k)) / diviseur),
    qtx = ecrire(quotientEntier, decimalesQuotient);
  let egalite, fini;
  if (!decimal) {
    egalite = `${Dtx} = (${diviseur} × ${qtx}) + ${rFin}`;
    fini = `Le reste ${rFin} est plus petit que ${diviseur} : la division est finie. Quotient ${qtx}, reste ${rFin}. ${egalite}.`;
  } else if (rFin === 0) {
    egalite = `${Dtx} ÷ ${diviseur} = ${qtx}`;
    fini = `Le reste est 0 : la division tombe juste. ${egalite}.`;
  } else {
    const pres =
      ["à l'unité", "au dixième", "au centième", "au millième"][decimalesQuotient] ||
      `à ${decimalesQuotient} décimales`;
    egalite = `${Dtx} ÷ ${diviseur} ≈ ${qtx}`;
    // que des zéros au quotient (« 1 ÷ 20 » au dixième) : on dit pourquoi, et qu'on n'a pas fini
    fini = quotientEntier
      ? `Je m'arrête ${pres} : le reste n'est pas nul, le quotient est une valeur approchée ${pres}. ${egalite}.`
      : `Je m'arrête ${pres} : le quotient est plus petit qu'un ${rang1(-decimalesQuotient)}. ` +
        `Il faudrait continuer pour trouver un chiffre différent de 0. ${egalite}.`;
  }
  feuille.etape(fini);
  /** @type {TraitVertical} */ (feuille.deco.find(decoration => decoration.type === "vline")).ligneFin =
    feuille.lignes.length - 1;
  return {
    ...feuille,
    resultat: quotientEntier,
    k: decimalesQuotient,
    reste: rFin,
    titre: `${Dtx} ÷ ${diviseur}`,
    egalite,
  };
}

export { division };
