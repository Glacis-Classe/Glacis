/* OPÉRATIONS POSÉES › les soustractions : par dégroupement (« par cassage », on casse une dizaine du dessus) et par
   compensation (10 en haut, 1 en bas), colonne après colonne, avec leur matériel de numération.
   Couche : fonctions (tableaux/). Sorti de operations-posees.js sans rien changer ; du calcul seul, sans état.
   Données : aucune.
   Accroches : aucune. */
import {
  chiffre,
  ech,
  ecrire,
  grille,
  lire,
  nombreCh,
  poserNombre,
  rang,
  rang1,
  virgules,
} from "./operations-posees-base.js";

/** @typedef {import("./operations-posees-base.js").Nombre} Nombre */
/** @typedef {import("./operations-posees-base.js").Cellule} Cellule */
/** @typedef {import("./operations-posees-base.js").Feuille} Feuille */
/** @typedef {import("./operations-posees-base.js").PlaceDeColonne} PlaceDeColonne */
/** @typedef {import("./operations-posees-base.js").PlanPose} PlanPose */
/** @typedef {import("./operations-posees-base.js").ModeleCassage} ModeleCassage */
/** @typedef {import("./operations-posees-base.js").ModeleCompensation} ModeleCompensation */
/** @typedef {import("./operations-posees-base.js").ColonneCassage} ColonneCassage */
/** @typedef {import("./operations-posees-base.js").ColonneCompensation} ColonneCompensation */
/** Ce que partagent les colonnes de la soustraction par dégroupement : les chiffres du haut tels qu'ils sont devenus
 *  (`courant`) et la case qui montre chacun (`ou`, barrée quand on casse).
 *  @typedef {{feuille: Feuille, courant: number[], ou: Cellule[], k: number, chiffresB: number,
 *    colonne: PlaceDeColonne, ligneHaute: number, ligneSomme: number, garde: number}} ContexteCassage */

/* ---------- soustraction : préparation commune ---------- */
/** @param {number|string|Nombre} x @param {number|string|Nombre} y */
function prepSous(x, y) {
  x = /** @type {Nombre} */ (lire(x));
  y = /** @type {Nombre} */ (lire(y));
  const k = Math.max(x.k, y.k),
    premier = ech(x, k),
    second = ech(y, k);
  return {
    x,
    y,
    k,
    premier,
    second,
    D: premier - second,
    chiffresA: Math.max(nombreCh(premier), k + 1),
    chiffresB: Math.max(nombreCh(second), k + 1),
  };
}
/** Phrase d'introduction d'une soustraction : les nombres sont complétés au même nombre de décimales.
 *  @param {Feuille} feuille @param {Nombre} x @param {Nombre} y @param {number} k */
function introDec(feuille, x, y, k) {
  if (!k) return 0;
  const comp = [x, y]
    .filter(terme => terme.k < k)
    .map(terme => `${ecrire(terme.valeur, terme.k)} devient ${ecrire(ech(terme, k), k)}`);
  return feuille.etape(
    `Les virgules sont alignées. Je place la virgule du résultat sous les virgules.${comp.length ? ` Je complète avec des zéros : ${comp.join(", ")}.` : ""}`
  );
}
/* ---------- soustraction par dégroupement, dite « par cassage » (on « casse » une dizaine du dessus) ---------- */
/** @param {number|string|Nombre} depart1 @param {number|string|Nombre} depart2 @returns {PlanPose} */
function cassage(depart1, depart2) {
  const { x, y, k, premier, second, D: difference, chiffresA, chiffresB } = prepSous(depart1, depart2),
    nombreCols = chiffresA + 1,
    feuille = grille(nombreCols);
  /** @param {number} j */
  const colonne = j => nombreCols - 1 - j;
  const ligneHaute = feuille.ligne("petite"),
    ligneA = feuille.ligne("n"),
    ligneB = feuille.ligne("n"),
    ligneTrait = feuille.ligne("bar"),
    ligneSomme = feuille.ligne("n");
  const etapeIntro = introDec(feuille, x, y, k);
  poserNombre(feuille, ligneA, x, k, colonne, chiffresA, etapeIntro);
  poserNombre(feuille, ligneB, y, k, colonne, chiffresB, etapeIntro);
  virgules(feuille, k, colonne, [ligneA, ligneB]);
  virgules(feuille, k, colonne, [ligneSomme], etapeIntro);
  const courant = /** @type {number[]} */ ([]),
    casses = /** @type {Cellule[]} */ ([]);
  for (let j = 0; j < chiffresA; j++) {
    courant[j] = chiffre(premier, j);
    casses[j] = feuille.lignes[ligneA].cases[colonne(j)];
  }
  feuille.pose(ligneB, 0, "−", 0, "sig");
  feuille.deco.push({ type: "bar", ligne: ligneTrait, colonneDebut: 0, colonneFin: nombreCols - 1 });
  const garde = Math.max(difference === 0 ? 1 : nombreCh(difference), k + 1);
  if (!k && premier <= 9999) illustrerCassage(feuille, premier, second, chiffresA);
  /* cur : chiffres du haut tels qu'ils sont devenus ; ou : la case qui montre chacun (barrée quand on casse) */
  const contexte = {
    feuille,
    courant: courant,
    ou: casses,
    k,
    chiffresB,
    colonne: colonne,
    ligneHaute,
    ligneSomme,
    garde,
  };
  for (let j = 0; j < chiffresA; j++) {
    const chiffreB = chiffre(second, j);
    feuille.actif(j);
    if (courant[j] < chiffreB) casserEnCascade(contexte, j, chiffreB);
    else colonneSansCassage(contexte, j, chiffreB);
  }
  const enonce = `${ecrire(x.valeur, x.k)} − ${ecrire(y.valeur, y.k)}`;
  feuille.actif(-1);
  feuille.etape(`Résultat : ${enonce} = ${ecrire(difference, k)}.`);
  return { ...feuille, resultat: difference, k, titre: enonce };
}
/** Le modèle de l'illustration de la soustraction par dégroupement : nombres entiers jusqu'à 9 999.
 *  @param {Feuille} feuille @param {number} premier @param {number} second @param {number} chiffresA */
function illustrerCassage(feuille, premier, second, chiffresA) {
  feuille.illustrer({
    type: "cas",
    colonnes: Array.from({ length: chiffresA }, (_, j) => ({
      n: chiffre(premier, j),
      nouv: 0,
      casse: 0,
      enleve: 0,
      bas: chiffre(second, j),
      fait: false,
      actif: false,
    })),
  });
}
/** Cassage en cascade : une étape par cassage, du rang le plus haut vers la colonne en cours.
 *  Chaque rang qui reçoit 10 a son petit 1 ; un 0 devenu 10 est ensuite barré et devient 9.
 *  @param {ContexteCassage} contexte @param {number} j @param {number} chiffreB */
function casserEnCascade(
  { feuille, courant: courant, ou: casses, k, colonne: colonne, ligneHaute, ligneSomme, garde },
  j,
  chiffreB
) {
  const avant = courant[j],
    numeroRang = j - k;
  let top = j + 1;
  while (courant[top] === 0) top++;
  const debut =
    `Colonne des ${rang(numeroRang)} : ${avant} − ${chiffreB}, c'est impossible. ` +
    (top > j + 1
      ? `Il n'y a pas de ${rang1(numeroRang + 1)} à casser : je dois d'abord casser 1 ${rang1(top - k)}. `
      : "");
  let e = 0;
  for (let indice = top; indice > j; indice--) {
    e = feuille.etapes.length + 1;
    casses[indice].barre = e;
    courant[indice] -= 1;
    casses[indice] = feuille.pose(ligneHaute, colonne(indice), courant[indice], e, "cas");
    casses[indice - 1].sup = { texte: "1", et: e };
    courant[indice - 1] += 10;
    if (feuille.ill.modeleCourant?.colonnes)
      illustrerCassageRang(/** @type {ModeleCassage} */ (feuille.ill.modeleCourant).colonnes, indice, j, chiffreB);
    let phrase =
      (indice === top ? debut : "") +
      `Je casse 1 ${rang1(indice - k)} en 10 ${rang(indice - 1 - k)} : il reste ${courant[indice]} ${rang(indice - k)}, et j'ai ${courant[indice - 1]} ${rang(indice - 1 - k)}.`;
    if (indice === j + 1) {
      const ligne = courant[j] - chiffreB;
      phrase += ` ${courant[j]} − ${chiffreB} = ${ligne}.`;
      feuille.etape(phrase);
      if (j < garde) feuille.pose(ligneSomme, colonne(j), ligne, e, "res", { saisie: true });
    } else feuille.etape(phrase);
  }
}
/** L'illustration d'un cassage : le rang q perd une plaque, le rang du dessous en reçoit dix.
 *  @param {ColonneCassage[]} colonnes @param {number} indice @param {number} j @param {number} chiffreB */
function illustrerCassageRang(colonnes, indice, j, chiffreB) {
  colonnes[indice].n -= 1;
  colonnes[indice].casse += 1;
  colonnes[indice].nouv = Math.min(colonnes[indice].nouv, colonnes[indice].n);
  colonnes[indice - 1].n += 10;
  colonnes[indice - 1].nouv += 10;
  colonnes[indice].ech = true;
  if (indice === j + 1) {
    colonnes[j].enleve = chiffreB;
    colonnes[j].fait = true;
  }
}
/** Une colonne où le chiffre du haut suffit : la différence, sans zéro écrit au début du nombre.
 *  @param {ContexteCassage} contexte @param {number} j @param {number} chiffreB */
function colonneSansCassage(
  { feuille, courant: courant, k, chiffresB, colonne: colonne, ligneSomme, garde },
  j,
  chiffreB
) {
  const ligne = courant[j] - chiffreB,
    numeroRang = j - k,
    colonnes = /** @type {ModeleCassage|null} */ (feuille.ill.modeleCourant)?.colonnes;
  if (colonnes) {
    colonnes[j].enleve = chiffreB;
    colonnes[j].fait = true;
  }
  let phrase =
    j < chiffresB
      ? `Colonne des ${rang(numeroRang)} : ${courant[j]} − ${chiffreB} = ${ligne}.`
      : `Colonne des ${rang(numeroRang)} : il n'y a rien à enlever, ${courant[j]} − 0 = ${ligne}.`;
  if (j >= garde) phrase += " Je n'écris pas de 0 au début d'un nombre.";
  const e = feuille.etape(phrase);
  if (j < garde) feuille.pose(ligneSomme, colonne(j), ligne, e, "res", { saisie: true });
}
/** L'illustration de la soustraction par compensation : les chiffres du haut et du bas de chaque colonne.
 *  @param {Feuille} feuille @param {number} premier @param {number} second @param {number} chiffresA */
function illustrerLaCompensation(feuille, premier, second, chiffresA) {
  feuille.illustrer({
    type: "comp",
    colonnes: Array.from({ length: chiffresA }, (_, j) => ({
      haut: chiffre(premier, j),
      bas: chiffre(second, j),
      plusH: 0,
      plusB: 0,
      fait: false,
      actif: false,
    })),
  });
}
/** Dans l'illustration : 10 de plus en haut de la colonne j, 1 de plus en bas de la colonne suivante.
 *  @param {ColonneCompensation[]} colonnes @param {number} j */
function compenserDansLIllustration(colonnes, j) {
  colonnes[j].haut += 10;
  colonnes[j].plusH = 10;
  colonnes[j].ech = true;
  if (colonnes[j + 1]) {
    colonnes[j + 1].bas += 1;
    colonnes[j + 1].plusB = 1;
  }
}
/* ---------- soustraction par compensation (10 en haut, 1 en bas) ---------- */
/** @param {number|string|Nombre} depart1 @param {number|string|Nombre} depart2 @returns {PlanPose} */
function compensation(depart1, depart2) {
  // mise en place (nombres, virgules, signe −, trait, illustration), puis calcul colonne par colonne des unités vers la gauche
  const { x, y, k, premier, second, D: difference, chiffresA, chiffresB } = prepSous(depart1, depart2),
    nombreCols = chiffresA + 1,
    feuille = grille(nombreCols);
  /** @param {number} j */
  const colonne = j => nombreCols - 1 - j;
  const ligneA = feuille.ligne("n"),
    ligneB = feuille.ligne("n"),
    ligneTrait = feuille.ligne("bar"),
    ligneSomme = feuille.ligne("n");
  const etapeIntro = introDec(feuille, x, y, k);
  poserNombre(feuille, ligneA, x, k, colonne, chiffresA, etapeIntro);
  poserNombre(feuille, ligneB, y, k, colonne, chiffresB, etapeIntro);
  virgules(feuille, k, colonne, [ligneA, ligneB]);
  virgules(feuille, k, colonne, [ligneSomme], etapeIntro);
  const hautCases = /** @type {Cellule[]} */ ([]),
    basCases = /** @type {Array<Cellule|null>} */ ([]);
  for (let j = 0; j < chiffresA; j++) {
    hautCases[j] = feuille.lignes[ligneA].cases[colonne(j)];
    basCases[j] = j < chiffresB ? feuille.lignes[ligneB].cases[colonne(j)] : null;
  }
  feuille.pose(ligneB, 0, "−", 0, "sig");
  feuille.deco.push({ type: "bar", ligne: ligneTrait, colonneDebut: 0, colonneFin: nombreCols - 1 });
  const garde = Math.max(difference === 0 ? 1 : nombreCh(difference), k + 1);
  let ret = 0;
  if (!k && premier <= 9999) illustrerLaCompensation(feuille, premier, second, chiffresA);
  for (let j = 0; j < chiffresA; j++) {
    const chiffreA = chiffre(premier, j),
      chiffreB = chiffre(second, j),
      bas = chiffreB + ret,
      numeroRang = j - k,
      e = feuille.etapes.length + 1;
    feuille.actif(j);
    let phrase = `Colonne des ${rang(numeroRang)} : `,
      ligne;
    if (ret) phrase += `en bas, ${chiffreB} + 1 = ${bas}. `;
    // chiffre du haut trop petit : on lui ajoute 10 et on compense en ajoutant 1 au chiffre suivant du bas
    if (chiffreA < bas) {
      hautCases[j].sup = { texte: "1", et: e };
      const basCase = basCases[j + 1] || (basCases[j + 1] = feuille.pose(ligneB, colonne(j + 1), "", 0, "vide"));
      basCase.sub = { texte: "+1", et: e };
      ligne = chiffreA + 10 - bas;
      if (feuille.ill.modeleCourant)
        compenserDansLIllustration(/** @type {ModeleCompensation} */ (feuille.ill.modeleCourant).colonnes, j);
      phrase +=
        `${chiffreA} − ${bas}, c'est impossible. J'ajoute 10 ${rang(numeroRang)} en haut ` +
        `: ${chiffreA + 10}. Pour compenser, j'ajoute 1 ${rang1(numeroRang + 1)} en ` +
        `bas. ${chiffreA + 10} − ${bas} = ${ligne}.`;
      ret = 1;
    } else {
      ligne = chiffreA - bas;
      phrase += `${chiffreA} − ${bas} = ${ligne}.`;
      ret = 0;
    }
    if (j >= garde) phrase += " Je n'écris pas de 0 au début d'un nombre.";
    if (feuille.ill.modeleCourant)
      /** @type {ModeleCompensation} */ (feuille.ill.modeleCourant).colonnes[j].fait = true;
    feuille.etape(phrase);
    if (j < garde) feuille.pose(ligneSomme, colonne(j), ligne, e, "res", { saisie: true });
  }
  const enonce = `${ecrire(x.valeur, x.k)} − ${ecrire(y.valeur, y.k)}`;
  feuille.actif(-1);
  feuille.etape(`Résultat : ${enonce} = ${ecrire(difference, k)}.`);
  return { ...feuille, resultat: difference, k, titre: enonce };
}

export { cassage, compensation };
