/* OPÉRATIONS POSÉES › la multiplication : sans les virgules, un produit partiel par chiffre du multiplicateur, puis
   l'addition des produits partiels ; la virgule du produit se place à la fin.
   Couche : fonctions (tableaux/). Sorti de operations-posees.js sans rien changer ; du calcul seul, sans état.
   Données : aucune.
   Accroches : aucune. */
import { chiffre, ecrire, grille, lire, nombreCh, rang, virgules } from "./operations-posees-base.js";

/** @typedef {import("./operations-posees-base.js").Nombre} Nombre */
/** @typedef {import("./operations-posees-base.js").Feuille} Feuille */
/** @typedef {import("./operations-posees-base.js").PlaceDeColonne} PlaceDeColonne */
/** @typedef {import("./operations-posees-base.js").PlanPose} PlanPose */

/* ---------- multiplication (on calcule sans les virgules, on les place à la fin) ---------- */
/** @param {number|string|Nombre} x @param {number|string|Nombre} y @returns {PlanPose} */
function multiplication(x, y) {
  x = /** @type {Nombre} */ (lire(x));
  y = /** @type {Nombre} */ (lire(y));
  // le calcul se fait sur les nombres sans virgule ; le produit aura x.k + y.k chiffres après la virgule
  const premier = x.valeur,
    second = y.valeur,
    produit = premier * second,
    decimalesProduit = x.k + y.k;
  const chiffresA = Math.max(nombreCh(premier), x.k + 1),
    chiffresB = Math.max(nombreCh(second), y.k + 1),
    nbm = nombreCh(second);
  const largeur = Math.max(nombreCh(produit), decimalesProduit + 1, chiffresA, chiffresB),
    nombreCols = largeur + 1,
    feuille = grille(nombreCols);
  /** @param {number} j */
  const colonne = j => nombreCols - 1 - j;
  // les lignes, de haut en bas : retenues (une ligne par chiffre du multiplicateur), les deux facteurs, trait
  const rRet = /** @type {number[]} */ ([]);
  for (let i = nbm - 1; i >= 0; i--) rRet[i] = feuille.ligne("petite");
  const ligneA = feuille.ligne("n"),
    ligneB = feuille.ligne("n"),
    ligneTrait = feuille.ligne("bar");
  // pose des deux facteurs, du signe × et du trait
  for (let j = 0; j < chiffresA; j++) feuille.pose(ligneA, colonne(j), chiffre(premier, j), 0, "don");
  for (let j = 0; j < chiffresB; j++) feuille.pose(ligneB, colonne(j), chiffre(second, j), 0, "don");
  virgules(feuille, x.k, colonne, [ligneA]);
  virgules(feuille, y.k, colonne, [ligneB]);
  feuille.pose(ligneB, 0, "×", 0, "sig");
  feuille.deco.push({ type: "bar", ligne: ligneTrait, colonneDebut: 0, colonneFin: nombreCols - 1 });
  // avec des décimaux : on calcule sans les virgules et on place celle du résultat à la fin
  if (decimalesProduit)
    feuille.etape(
      `Je calcule d'abord sans m'occuper des virgules : ${premier} × ${second}. Je placerai la virgule à la fin.`
    );
  // une ligne par produit partiel ; avec plusieurs produits : une ligne de retenues de l'addition, le signe +, un trait, le total
  /* rRS, rT2 et rTot n'existent que s'il y a plusieurs produits (les conversions le disent à TypeScript) */
  const rRS = /** @type {number} */ (nbm > 1 ? feuille.ligne("petite") : null),
    lignesProduits = /** @type {number[]} */ ([]);
  for (let i = 0; i < nbm; i++) lignesProduits[i] = feuille.ligne("n");
  let rT2 = /** @type {number} */ (/** @type {unknown} */ (null)),
    rTot = /** @type {number} */ (/** @type {unknown} */ (null));
  if (nbm > 1) {
    rT2 = feuille.ligne("bar");
    rTot = feuille.ligne("n");
    feuille.pose(lignesProduits[nbm - 1], 0, "+", 0, "sig");
    feuille.deco.push({ type: "bar", ligne: rT2, colonneDebut: 0, colonneFin: nombreCols - 1 });
  }
  // chaque produit partiel est calculé (ligneDuProduit), puis les produits sont additionnés s'il y en a plusieurs
  const partiels = /** @type {number[]} */ ([]);
  for (let i = 0; i < nbm; i++)
    partiels.push(
      ligneDuProduit(feuille, {
        premier,
        second,
        i,
        lignesProduits,
        rRet,
        colonne: colonne,
      })
    );
  const rFin = nbm > 1 ? rTot : lignesProduits[0];
  if (nbm > 1) additionnerPartiels(feuille, { partiels, P: produit, rTot, rRS, colonne: colonne });
  // enfin, la virgule du produit
  if (decimalesProduit)
    virguleDuProduit(feuille, {
      x,
      y,
      premier,
      second,
      P: produit,
      decimalesProduit,
      rFin,
      colonne: colonne,
    });
  const enonce = `${ecrire(premier, x.k)} × ${ecrire(second, y.k)}`;
  feuille.etape(`Résultat : ${enonce} = ${ecrire(produit, decimalesProduit)}.`);
  return { ...feuille, resultat: produit, k: decimalesProduit, titre: enonce };
}
/** Ce que dit l'étape d'un chiffre du produit : le calcul (avec la retenue), puis ce qu'on écrit et ce qu'on retient.
 *  @param {number} chiffreMult @param {number} chiffreHaut @param {number} ret @param {number} position @param {boolean} dern */
function phraseDuProduit(chiffreMult, chiffreHaut, ret, position, dern) {
  const calcul = `${chiffreMult} × ${chiffreHaut} = ${chiffreMult * chiffreHaut}${ret ? `, plus la retenue ${ret} : ${position}` : ""}. `;
  if (dern) return calcul + `C'est le dernier chiffre : j'écris ${position}.`;
  if (position >= 10) return calcul + `J'écris ${position % 10} et je retiens ${Math.floor(position / 10)}.`;
  return calcul + `J'écris ${position}.`;
}
/** Les rangs des zéros écrits d'abord à droite : « des unités », « des unités et des dizaines », « des unités, des dizaines et des
 *  centaines »… @param {number} nombre combien de zéros */
function rangsDesZeros(nombre) {
  const rangs = Array.from({ length: nombre }, (_, j) => `des ${rang(j)}`),
    dernier = rangs.pop();
  return rangs.length ? `${rangs.join(", ")} et ${dernier}` : dernier;
}
/** La ligne du produit par le chiffre de rang i du multiplicateur : zéros de décalage, puis chiffre par chiffre avec ses
 *  retenues ; rend ce produit partiel. @param {Feuille} feuille @param {{premier: number, second: number, i: number,
 *    lignesProduits: number[], rRet: number[], colonne: PlaceDeColonne}} produit */
function ligneDuProduit(feuille, { premier, second, i, lignesProduits, rRet, colonne: colonne }) {
  // ligne du produit par le chiffre de rang i du multiplicateur : le produit partiel vaut premier × chiffre × 10^i
  const chiffreMult = chiffre(second, i),
    cls = "res p" + (i % 3),
    partiel = premier * chiffreMult * 10 ** i;
  // au rang i > 0, on écrit d'abord i zéros à droite (on multiplie par des dizaines, des centaines…)
  if (i > 0) {
    const e = feuille.etape(
      `Je multiplie maintenant par le chiffre des ${rang(i)} (${chiffreMult}), c'est-à-dire ` +
        `par ${chiffreMult * 10 ** i} : j'écris d'abord ${i > 1 ? i + " zéros" : "un 0"} au rang ${rangsDesZeros(i)}.`
    );
    for (let colonneZero = 0; colonneZero < i; colonneZero++)
      feuille.pose(lignesProduits[i], colonne(colonneZero), "0", e, cls + " zero", { saisie: true });
  }
  // chiffre 0 : toute la ligne est faite de zéros, sans calcul chiffre par chiffre
  if (chiffreMult === 0) {
    const e = feuille.etape(
      `Le chiffre des ${rang(i)} est 0 : ${premier} × 0 = 0, cette ligne ne contient que des zéros.`
    );
    for (let j = i; j < i + nombreCh(premier); j++)
      feuille.pose(lignesProduits[i], colonne(j), "0", e, cls, { saisie: true });
    return partiel;
  }
  // chiffre par chiffre, des unités vers la gauche : on écrit l'unité du résultat et on retient la dizaine
  let ret = 0;
  for (let indice = 0; indice < nombreCh(premier); indice++) {
    const chiffreHaut = chiffre(premier, indice),
      position = chiffreMult * chiffreHaut + ret,
      dern = indice === nombreCh(premier) - 1;
    const e = feuille.etape(phraseDuProduit(chiffreMult, chiffreHaut, ret, position, dern));
    feuille.pose(lignesProduits[i], colonne(indice + i), position % 10, e, cls, { saisie: true });
    // au dernier chiffre, le résultat s'écrit en entier sur la ligne ; sinon la retenue va sur la ligne des retenues
    if (dern && position >= 10)
      feuille.pose(lignesProduits[i], colonne(indice + i + 1), Math.floor(position / 10), e, cls, { saisie: true });
    if (!dern && position >= 10)
      feuille.pose(rRet[i], colonne(indice + 1), Math.floor(position / 10), e, "ret r" + (i % 3), { saisie: true });
    ret = dern ? 0 : Math.floor(position / 10);
  }
  return partiel;
}
/** Plusieurs chiffres au multiplicateur : l'addition des produits partiels, colonne par colonne.
 *  @param {Feuille} feuille @param {{partiels: number[], P: number, rTot: number, rRS: number,
 *    colonne: PlaceDeColonne}} colonnes */
function additionnerPartiels(feuille, { partiels, P: produit, rTot, rRS, colonne: colonne }) {
  feuille.etape(`J'additionne les ${partiels.length} lignes : ${partiels.join(" + ")}.`);
  let ret = 0;
  const n = nombreCh(produit);
  for (let j = 0; j < n; j++) {
    const termes = partiels.map(valeur => chiffre(valeur, j)).filter((valeur, i) => partiels[i] >= 10 ** j || valeur);
    const total = termes.reduce((cumul, valeur) => cumul + valeur, 0) + ret,
      dern = j === n - 1;
    const e = feuille.etape(
      `Colonne des ${rang(j)} : ${[ret || null, ...termes].filter(valeur => valeur != null).join(" + ") || "0"} ` +
        `= ${total}. ${total >= 10 && !dern ? `J'écris ${total % 10} et je retiens ${Math.floor(total / 10)}.` : `J'écris ${total}.`}`
    );
    feuille.pose(rTot, colonne(j), total % 10, e, "res", { saisie: true });
    if (total >= 10 && !dern) feuille.pose(rRS, colonne(j + 1), Math.floor(total / 10), e, "ret", { saisie: true });
    if (total >= 10 && dern) feuille.pose(rTot, colonne(j + 1), Math.floor(total / 10), e, "res", { saisie: true });
    ret = total >= 10 && !dern ? Math.floor(total / 10) : 0;
  }
}
/** Où sont les chiffres après la virgule : dans les deux facteurs, ou dans celui qui en a.
 *  @param {Nombre} x @param {Nombre} y @param {number} premier @param {number} second @param {number} decimalesProduit */
function decimalesDesFacteurs(x, y, premier, second, decimalesProduit) {
  /** @param {number} n */
  const pluriel = n => (n > 1 ? "s" : "");
  if (x.k && y.k)
    return (
      `${x.k} chiffre${pluriel(x.k)} après la virgule dans ${ecrire(premier, x.k)} ` +
      `et ${y.k} dans ${ecrire(second, y.k)} : `
    );
  const facteur = x.k ? ecrire(premier, x.k) : ecrire(second, y.k);
  return `${decimalesProduit} chiffre${pluriel(decimalesProduit)} après la virgule dans ${facteur} : `;
}
/** La virgule du produit : autant de chiffres après la virgule que dans les deux facteurs réunis.
 *  @param {Feuille} feuille @param {{x: Nombre, y: Nombre, premier: number, second: number, P: number,
 *    decimalesProduit: number, rFin: number, colonne: PlaceDeColonne}} produit */
function virguleDuProduit(feuille, { x, y, premier, second, P: produit, decimalesProduit, rFin, colonne: colonne }) {
  const det = decimalesDesFacteurs(x, y, premier, second, decimalesProduit);
  const e = feuille.etape(
    `Je place la virgule. Il y a ${det}le produit a ${decimalesProduit} ` +
      `chiffre${decimalesProduit > 1 ? "s" : ""} après la ` +
      `virgule.${nombreCh(produit) <= decimalesProduit ? " J'ajoute des zéros devant pour pouvoir placer la virgule." : ""}`
  );
  for (let j = nombreCh(produit); j <= decimalesProduit; j++) feuille.pose(rFin, colonne(j), "0", e, "res");
  virgules(feuille, decimalesProduit, colonne, [rFin], e);
}

export { multiplication };
