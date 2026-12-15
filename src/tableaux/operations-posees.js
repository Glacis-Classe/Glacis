/* Opérations posées : chaque opération devient une grille de cases (chiffres, retenues, cassages, compensations,
   produits partiels, potence) et une suite d'étapes expliquées. Une case n'apparaît qu'à son étape.
   Lignes : "n" chiffres, "s" petite ligne (retenues, cassages), "bar" trait.
   Nombres décimaux : un nombre est {v, k} (v entier, k chiffres après la virgule).
   Couche : fonctions (tableaux/).
   Données : rien de lu ni d'écrit : du calcul seul, vérifié sans navigateur (tests/logique/operations.test.js).
   Accroches : aucune.
   Pourquoi ainsi : l'écran (tableaux/operations.js) et l'illustration (operations-illustration.js) ne font que montrer ce
     modèle, étape par étape. La fonction anonyme de 631 lignes qui enveloppait le module devient
     des fonctions du module ; chaque opération est coupée en étapes nommées (colonnes, cassage en cascade, produits
     partiels, partage, abaissement), dans le même ordre qu'avant. */
const RANGS_N = [
  "unités",
  "dizaines",
  "centaines",
  "unités de mille",
  "dizaines de mille",
  "centaines de mille",
  "millions",
];
const RANGS_1 = ["unité", "dizaine", "centaine", "unité de mille", "dizaine de mille", "centaine de mille", "million"];
const DEC_N = ["dixièmes", "centièmes", "millièmes", "dix-millièmes"],
  DEC_1 = ["dixième", "centième", "millième", "dix-millième"];
const rang = j => (j >= 0 ? RANGS_N[j] || `rang ${j + 1}` : DEC_N[-j - 1]);
const rang1 = j => (j >= 0 ? RANGS_1[j] || `rang ${j + 1}` : DEC_1[-j - 1]);
const chiffre = (n, j) => Math.floor(n / 10 ** j) % 10;
const nombreCh = n => String(n).length;
/* « 12,5 » → {v:125, k:1} */
function lire(x) {
  if (typeof x === "number") return { v: x, k: 0 };
  if (x && typeof x === "object") return x;
  const texte = String(x).trim().replace(/\s/g, "").replace(".", ",");
  if (!/^\d+(,\d*)?$/.test(texte)) return null;
  const [e, diviseur = ""] = texte.split(",");
  return { v: +(e + diviseur) || 0, k: diviseur.length };
}
/** Écrit un nombre avec ses décimales (des zéros sont ajoutés devant au besoin). */
const ecrire = (valeur, k) => {
  if (!k) return String(valeur);
  const chiffres = String(valeur).padStart(k + 1, "0");
  return chiffres.slice(0, -k) + "," + chiffres.slice(-k);
};
const ech = (x, k) => x.v * 10 ** (k - x.k); // même nombre de décimales
function grille(nombreCols) {
  const lignes = [],
    deco = [],
    etapes = [],
    ill = { modeleCourant: null, init: null, l: [] };
  const ligne = h => {
    lignes.push({ h, cases: {} });
    return lignes.length - 1;
  };
  const pose = (ligne, colonne, valeur, etape = 0, cls = "", x = {}) => {
    lignes[ligne].cases[colonne] = { texte: String(valeur), et: etape, cls, ...x };
    return lignes[ligne].cases[colonne];
  };
  const clone = objet => JSON.parse(JSON.stringify(objet));
  /** Ajoute une étape d'explication à la grille. */
  const etape = texte => {
    etapes.push(texte);
    if (ill.modeleCourant) {
      ill.l.push(clone(ill.modeleCourant));
      ill.modeleCourant.colonnes.forEach(colonne => {
        colonne.ech = false;
      });
    }
    return etapes.length;
  };
  const illustrer = modele => {
    ill.modeleCourant = modele;
    ill.init = clone(modele);
  };
  const actif = j => ill.modeleCourant?.colonnes.forEach((colonne, i) => (colonne.actif = i === j));
  return { C: nombreCols, lignes, deco, etapes, ligne, pose, etape, ill, illustrer, actif };
}
/* chiffres d'un nombre posé, avec les zéros ajoutés après la virgule en gris (étape eZ) */
function poserNombre(feuille, ligne, x, k, colonne, n, etapeIntro) {
  const valeur = ech(x, k),
    ajout = k - x.k;
  for (let j = 0; j < n; j++) {
    const pad = j < ajout;
    feuille.pose(ligne, colonne(j), chiffre(valeur, j), pad ? etapeIntro : 0, pad ? "don pad" : "don");
  }
  return valeur;
}
function virgules(feuille, k, colonne, lignes, etape = 0) {
  if (k) for (const ligne of lignes) feuille.deco.push({ type: "virg", ligne, colonne: colonne(k), et: etape });
}
/* ---------- addition ---------- */
function addition(x, y) {
  // k est le plus grand nombre de décimales des deux nombres ; ils sont ramenés à k décimales
  x = lire(x);
  y = lire(y);
  const k = Math.max(x.k, y.k),
    premier = ech(x, k),
    second = ech(y, k),
    somme = premier + second;
  // nombre de chiffres de chaque nombre et de la somme, au moins k + 1 pour garder un chiffre avant la virgule
  const chiffresA = Math.max(nombreCh(premier), k + 1),
    chiffresB = Math.max(nombreCh(second), k + 1),
    chiffresS = Math.max(nombreCh(somme), k + 1);
  // la feuille a une colonne de plus pour le signe + ; les colonnes se comptent depuis la droite (colonne(0) = unités)
  const largeur = Math.max(chiffresA, chiffresB, chiffresS),
    nombreCols = largeur + 1,
    feuille = grille(nombreCols),
    colonne = j => nombreCols - 1 - j;
  // les lignes, de haut en bas : retenues, premier nombre, second nombre, trait, somme
  const ligneRetenue = feuille.ligne("s"),
    ligneA = feuille.ligne("n"),
    ligneB = feuille.ligne("n"),
    ligneTrait = feuille.ligne("bar"),
    ligneSomme = feuille.ligne("n");
  // mise en place : les deux nombres, les virgules, le signe + et le trait
  const etapeIntro = introAddition(feuille, x, y, k);
  poserNombre(feuille, ligneA, x, k, colonne, chiffresA, etapeIntro);
  poserNombre(feuille, ligneB, y, k, colonne, chiffresB, etapeIntro);
  virgules(feuille, k, colonne, [ligneA, ligneB]);
  virgules(feuille, k, colonne, [ligneSomme], etapeIntro);
  feuille.pose(ligneB, 0, "+", 0, "sig");
  feuille.deco.push({ type: "bar", ligne: ligneTrait, colonneDebut: 0, colonneFin: nombreCols - 1 });
  // l'illustration (cubes, barres) n'existe que pour des entiers jusqu'à 9 999
  if (!k && somme <= 9999) illustrerAddition(feuille, premier, second, somme);
  // le calcul, colonne après colonne, des unités vers la gauche
  colonnesAddition(feuille, {
    premier,
    second,
    k,
    chiffresA,
    chiffresB,
    colonne: colonne,
    ligneRetenue,
    ligneSomme,
  });
  // l'énoncé sert de titre ; dernière étape : le résultat
  const enonce = `${ecrire(x.v, x.k)} + ${ecrire(y.v, y.k)}`;
  feuille.actif(-1);
  feuille.etape(`Résultat : ${enonce} = ${ecrire(somme, k)}.`);
  return { ...feuille, resultat: somme, k, titre: enonce };
}
/* nombres décimaux : virgules alignées, zéros ajoutés après la virgule ; rend le numéro de cette étape (0 sans virgule) */
function introAddition(feuille, x, y, k) {
  if (!k) return 0;
  const comp = [x, y]
    .filter(terme => terme.k < k)
    .map(terme => `${ecrire(terme.v, terme.k)} devient ${ecrire(ech(terme, k), k)}`);
  return feuille.etape(
    `Les virgules sont alignées : unités sous unités, dixièmes sous dixièmes. Je place la virgule du résultat ` +
      `sous les virgules.${comp.length ? ` Je complète avec des zéros : ${comp.join(", ")}.` : ""}`
  );
}
/* modèle de l'illustration (cubes, barres…) : nombres entiers jusqu'à 9 999 */
function illustrerAddition(feuille, premier, second, somme) {
  feuille.illustrer({
    type: "add",
    colonnes: Array.from({ length: nombreCh(somme) }, (_, j) => ({
      a: chiffre(premier, j),
      b: chiffre(second, j),
      res: null,
      ret: 0,
      ech: false,
      actif: false,
    })),
  });
}
/* une colonne après l'autre, des unités vers la gauche : la somme, la retenue et l'étape expliquée */
function colonnesAddition(
  feuille,
  { premier, second, k, chiffresA, chiffresB, colonne: colonne, ligneRetenue, ligneSomme }
) {
  const n = Math.max(chiffresA, chiffresB);
  let ret = 0;
  for (let j = 0; j < n; j++) {
    const chiffreA = chiffre(premier, j),
      chiffreB = chiffre(second, j),
      somme = chiffreA + chiffreB + ret,
      dernier = j === n - 1,
      numeroRang = j - k;
    if (feuille.ill.modeleCourant) illustrerColonneAddition(feuille, j, somme, dernier);
    const termes = [ret || null, j < chiffresA ? chiffreA : null, j < chiffresB ? chiffreB : null].filter(
      terme => terme != null
    );
    let phrase = `Colonne des ${rang(numeroRang)} : ${termes.join(" + ")} = ${somme}. `;
    if (somme >= 10 && !dernier) phrase += `J'écris ${somme % 10} et je retiens 1 ${rang1(numeroRang + 1)}.`;
    else if (somme >= 10) phrase += `C'est la dernière colonne : j'écris ${somme}.`;
    else phrase += `J'écris ${somme}.`;
    const e = feuille.etape(phrase);
    feuille.pose(ligneSomme, colonne(j), somme % 10, e, "res", { saisie: true });
    if (somme >= 10) {
      if (dernier) feuille.pose(ligneSomme, colonne(j + 1), 1, e, "res", { saisie: true });
      else feuille.pose(ligneRetenue, colonne(j + 1), 1, e, "ret", { saisie: true });
    }
    ret = somme >= 10 ? 1 : 0;
  }
}
/* l'illustration de la colonne j : les deux nombres deviennent le résultat, la dizaine échangée part à gauche */
function illustrerColonneAddition(feuille, j, somme, dernier) {
  const colonnes = feuille.ill.modeleCourant.colonnes;
  feuille.actif(j);
  colonnes[j].res = somme % 10;
  colonnes[j].ech = somme >= 10;
  colonnes[j].a = colonnes[j].b = 0;
  colonnes[j].ret = 0;
  if (somme >= 10 && colonnes[j + 1]) {
    if (dernier) colonnes[j + 1].res = 1;
    else colonnes[j + 1].ret = 1;
  }
}
/* ---------- soustraction : préparation commune ---------- */
function prepSous(x, y) {
  x = lire(x);
  y = lire(y);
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
/** Phrase d'introduction d'une soustraction : les nombres sont complétés au même nombre de décimales. */
function introDec(feuille, x, y, k) {
  if (!k) return 0;
  const comp = [x, y]
    .filter(terme => terme.k < k)
    .map(terme => `${ecrire(terme.v, terme.k)} devient ${ecrire(ech(terme, k), k)}`);
  return feuille.etape(
    `Les virgules sont alignées. Je place la virgule du résultat sous les virgules.${comp.length ? ` Je complète avec des zéros : ${comp.join(", ")}.` : ""}`
  );
}
/* ---------- soustraction par dégroupement, dite « par cassage » (on « casse » une dizaine du dessus) ---------- */
function cassage(depart1, depart2) {
  const { x, y, k, premier, second, D: difference, chiffresA, chiffresB } = prepSous(depart1, depart2),
    nombreCols = chiffresA + 1,
    feuille = grille(nombreCols),
    colonne = j => nombreCols - 1 - j;
  const ligneHaute = feuille.ligne("s"),
    ligneA = feuille.ligne("n"),
    ligneB = feuille.ligne("n"),
    ligneTrait = feuille.ligne("bar"),
    ligneSomme = feuille.ligne("n");
  const etapeIntro = introDec(feuille, x, y, k);
  poserNombre(feuille, ligneA, x, k, colonne, chiffresA, etapeIntro);
  poserNombre(feuille, ligneB, y, k, colonne, chiffresB, etapeIntro);
  virgules(feuille, k, colonne, [ligneA, ligneB]);
  virgules(feuille, k, colonne, [ligneSomme], etapeIntro);
  const courant = [],
    casses = [];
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
  const enonce = `${ecrire(x.v, x.k)} − ${ecrire(y.v, y.k)}`;
  feuille.actif(-1);
  feuille.etape(`Résultat : ${enonce} = ${ecrire(difference, k)}.`);
  return { ...feuille, resultat: difference, k, titre: enonce };
}
/* modèle de l'illustration de la soustraction par dégroupement : nombres entiers jusqu'à 9 999 */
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
/* cassage en cascade : une étape par cassage, du rang le plus haut vers la colonne en cours.
   Chaque rang qui reçoit 10 a son petit 1 ; un 0 devenu 10 est ensuite barré et devient 9. */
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
      illustrerCassageRang(feuille.ill.modeleCourant.colonnes, indice, j, chiffreB);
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
/* l'illustration d'un cassage : le rang q perd une plaque, le rang du dessous en reçoit dix */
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
/* une colonne où le chiffre du haut suffit : la différence, sans zéro écrit au début du nombre */
function colonneSansCassage(
  { feuille, courant: courant, k, chiffresB, colonne: colonne, ligneSomme, garde },
  j,
  chiffreB
) {
  const ligne = courant[j] - chiffreB,
    numeroRang = j - k,
    colonnes = feuille.ill.modeleCourant?.colonnes;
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
/* l'illustration de la soustraction par compensation : les chiffres du haut et du bas de chaque colonne */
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
/* dans l'illustration : 10 de plus en haut de la colonne j, 1 de plus en bas de la colonne suivante */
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
function compensation(depart1, depart2) {
  // mise en place (nombres, virgules, signe −, trait, illustration), puis calcul colonne par colonne des unités vers la gauche
  const { x, y, k, premier, second, D: difference, chiffresA, chiffresB } = prepSous(depart1, depart2),
    nombreCols = chiffresA + 1,
    feuille = grille(nombreCols),
    colonne = j => nombreCols - 1 - j;
  const ligneA = feuille.ligne("n"),
    ligneB = feuille.ligne("n"),
    ligneTrait = feuille.ligne("bar"),
    ligneSomme = feuille.ligne("n");
  const etapeIntro = introDec(feuille, x, y, k);
  poserNombre(feuille, ligneA, x, k, colonne, chiffresA, etapeIntro);
  poserNombre(feuille, ligneB, y, k, colonne, chiffresB, etapeIntro);
  virgules(feuille, k, colonne, [ligneA, ligneB]);
  virgules(feuille, k, colonne, [ligneSomme], etapeIntro);
  const hautCases = [],
    basCases = [];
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
      if (feuille.ill.modeleCourant) compenserDansLIllustration(feuille.ill.modeleCourant.colonnes, j);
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
    if (feuille.ill.modeleCourant) feuille.ill.modeleCourant.colonnes[j].fait = true;
    feuille.etape(phrase);
    if (j < garde) feuille.pose(ligneSomme, colonne(j), ligne, e, "res", { saisie: true });
  }
  const enonce = `${ecrire(x.v, x.k)} − ${ecrire(y.v, y.k)}`;
  feuille.actif(-1);
  feuille.etape(`Résultat : ${enonce} = ${ecrire(difference, k)}.`);
  return { ...feuille, resultat: difference, k, titre: enonce };
}
/* ---------- multiplication (on calcule sans les virgules, on les place à la fin) ---------- */
function multiplication(x, y) {
  x = lire(x);
  y = lire(y);
  // le calcul se fait sur les nombres sans virgule ; le produit aura x.k + y.k chiffres après la virgule
  const premier = x.v,
    second = y.v,
    produit = premier * second,
    decimalesProduit = x.k + y.k;
  const chiffresA = Math.max(nombreCh(premier), x.k + 1),
    chiffresB = Math.max(nombreCh(second), y.k + 1),
    nbm = nombreCh(second);
  const largeur = Math.max(nombreCh(produit), decimalesProduit + 1, chiffresA, chiffresB),
    nombreCols = largeur + 1,
    feuille = grille(nombreCols),
    colonne = j => nombreCols - 1 - j;
  // les lignes, de haut en bas : retenues (une ligne par chiffre du multiplicateur), les deux facteurs, trait
  const rRet = [];
  for (let i = nbm - 1; i >= 0; i--) rRet[i] = feuille.ligne("s");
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
  const rRS = nbm > 1 ? feuille.ligne("s") : null,
    lignesProduits = [];
  for (let i = 0; i < nbm; i++) lignesProduits[i] = feuille.ligne("n");
  let rT2 = null,
    rTot = null;
  if (nbm > 1) {
    rT2 = feuille.ligne("bar");
    rTot = feuille.ligne("n");
    feuille.pose(lignesProduits[nbm - 1], 0, "+", 0, "sig");
    feuille.deco.push({ type: "bar", ligne: rT2, colonneDebut: 0, colonneFin: nombreCols - 1 });
  }
  // chaque produit partiel est calculé (ligneDuProduit), puis les produits sont additionnés s'il y en a plusieurs
  const partiels = [];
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
/* ce que dit l'étape d'un chiffre du produit : le calcul (avec la retenue), puis ce qu'on écrit et ce qu'on retient */
function phraseDuProduit(chiffreMult, chiffreHaut, ret, position, dern) {
  const calcul = `${chiffreMult} × ${chiffreHaut} = ${chiffreMult * chiffreHaut}${ret ? `, plus la retenue ${ret} : ${position}` : ""}. `;
  if (dern) return calcul + `C'est le dernier chiffre : j'écris ${position}.`;
  if (position >= 10) return calcul + `J'écris ${position % 10} et je retiens ${Math.floor(position / 10)}.`;
  return calcul + `J'écris ${position}.`;
}
/* la ligne du produit par le chiffre de rang i du multiplicateur : zéros de décalage, puis chiffre par chiffre avec ses
   retenues ; rend ce produit partiel */
function ligneDuProduit(feuille, { premier, second, i, lignesProduits, rRet, colonne: colonne }) {
  // ligne du produit par le chiffre de rang i du multiplicateur : le produit partiel vaut premier × chiffre × 10^i
  const chiffreMult = chiffre(second, i),
    cls = "res p" + (i % 3),
    partiel = premier * chiffreMult * 10 ** i;
  // au rang i > 0, on écrit d'abord i zéros à droite (on multiplie par des dizaines, des centaines…)
  if (i > 0) {
    const e = feuille.etape(
      `Je multiplie maintenant par le chiffre des ${rang(i)} (${chiffreMult}), c'est-à-dire ` +
        `par ${chiffreMult * 10 ** i} : j'écris d'abord ${i > 1 ? i + " zéros" : "un 0"} au rang ` +
        `des ${i > 1 ? "unités et des dizaines" : "unités"}.`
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
/* plusieurs chiffres au multiplicateur : l'addition des produits partiels, colonne par colonne */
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
/* où sont les chiffres après la virgule : dans les deux facteurs, ou dans celui qui en a */
function decimalesDesFacteurs(x, y, premier, second, decimalesProduit) {
  const pluriel = n => (n > 1 ? "s" : "");
  if (x.k && y.k)
    return (
      `${x.k} chiffre${pluriel(x.k)} après la virgule dans ${ecrire(premier, x.k)} ` +
      `et ${y.k} dans ${ecrire(second, y.k)} : `
    );
  const facteur = x.k ? ecrire(premier, x.k) : ecrire(second, y.k);
  return `${decimalesProduit} chiffre${pluriel(decimalesProduit)} après la virgule dans ${facteur} : `;
}
/* la virgule du produit : autant de chiffres après la virgule que dans les deux facteurs réunis */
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
/* ---------- division (potence) : euclidienne, ou décimale au dixième, au centième… ---------- */
function division(x, diviseur, { posees = true, decimales = 0 } = {}) {
  x = lire(x);
  const dig = String(x.v)
    .padStart(x.k + 1, "0")
    .split("")
    .map(Number);
  const chiffresEntiers = dig.length - x.k,
    decimalesVoulues = Math.max(decimales, x.k),
    total = chiffresEntiers + decimalesVoulues,
    decimal = decimalesVoulues > 0;
  while (dig.length < total) dig.push(0);
  const reel = chiffresEntiers + x.k; // chiffres vraiment écrits (après : zéros ajoutés)
  const Dtx = ecrire(x.v, x.k);
  let rangDepart = 1;
  while (rangDepart < total && +dig.slice(0, rangDepart).join("") < diviseur) rangDepart++;
  if (+dig.slice(0, rangDepart).join("") < diviseur) return divisionPlusPetite(x, diviseur, dig, total, reel, Dtx);
  const debutQuotient = Math.min(rangDepart - 1, chiffresEntiers - 1); // position du premier chiffre du quotient
  const fin = dernierRangDuQuotient(dig, rangDepart, total, diviseur, reel, chiffresEntiers);
  const colonnesDonnees = Math.max(fin + 1, rangDepart),
    chiffresQuotient = fin - debutQuotient + 1;
  const largeurDiviseur = Math.max(nombreCh(diviseur), chiffresQuotient) + 1,
    nombreCols = colonnesDonnees + 1 + largeurDiviseur,
    colonneQuotient = colonnesDonnees + 1,
    feuille = grille(nombreCols);
  const colonneD = position => 1 + position,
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
  const etat = {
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
  };
  premierPartage(etat);
  return conclureDivision(etat, Dtx, partager(etat));
}
/* le dividende est plus petit que le diviseur : quotient 0, le reste est le dividende */
function divisionPlusPetite(x, diviseur, dig, total, reel, Dtx) {
  const nombreCols = total + 1 + nombreCh(diviseur) + 1,
    colonneQuotient = total + 1,
    feuille = grille(nombreCols),
    ligneDonnee = feuille.ligne("n"),
    ligneQuotient = feuille.ligne("n");
  dig.forEach((valeur, position) =>
    feuille.pose(ligneDonnee, 1 + position, valeur, position < reel ? 0 : 1, position < reel ? "don" : "don pad")
  );
  for (let indice = 0; indice < nombreCh(diviseur); indice++)
    feuille.pose(ligneDonnee, colonneQuotient + 1 + indice, String(diviseur)[indice], 0, "don dv");
  feuille.deco.push(
    { type: "vline", colonne: colonneQuotient, ligneDebut: 0, ligneFin: 1 },
    { type: "hline", ligne: 0, colonneDebut: colonneQuotient, colonneFin: nombreCols - 1 }
  );
  const e = feuille.etape(
    `${Dtx} est plus petit que ${diviseur} : dans ${Dtx}, il y a 0 fois ${diviseur}. Le quotient est 0 et le reste est ${Dtx}.`
  );
  feuille.pose(ligneQuotient, colonneQuotient + 1, "0", e, "quo", { saisie: true });
  const egalite = `${Dtx} = (${diviseur} × 0) + ${Dtx}`;
  feuille.etape(egalite + ".");
  return { ...feuille, resultat: 0, k: 0, reste: x.v, titre: `${Dtx} ÷ ${diviseur}`, egalite };
}
/* le rang du dividende où la division s'arrête : un reste nul une fois tous les chiffres écrits abaissés, sinon le
   dernier rang demandé */
function dernierRangDuQuotient(dig, rangDepart, total, diviseur, reel, chiffresEntiers) {
  let part = +dig.slice(0, rangDepart).join("");
  for (let position = rangDepart - 1; position < total; position++) {
    const rest = part % diviseur;
    if (rest === 0 && position >= reel - 1 && position >= chiffresEntiers - 1) return position;
    if (position < total - 1) part = rest * 10 + dig[position + 1];
  }
  return total - 1;
}
/* un 0 ajouté au dividende après ses chiffres (avec la virgule, s'il n'en avait pas) */
function ajouterZero({ feuille, x, chiffresEntiers, ligneDonnee, colonneDuDividende: colonneD }, position, e) {
  feuille.pose(ligneDonnee, colonneD(position), "0", e, "don pad");
  if (!x.k && position === chiffresEntiers)
    feuille.deco.push({ type: "virg", ligne: ligneDonnee, colonne: colonneD(chiffresEntiers - 1), et: e });
}
/* le nom du rang du nombre partagé, après la virgule (« 3 dixièmes ») */
function nomPart({ decimal, chiffresEntiers }, position) {
  return decimal && position >= chiffresEntiers ? ` ${rang(chiffresEntiers - 1 - position)}` : "";
}
/* étape 1 : le premier nombre à partager, et ce qu'on sait déjà du quotient */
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
  let phrase =
    rangDepart > 1
      ? `Je cherche le premier nombre à partager : ${dig.slice(0, rangDepart - 1).join("")} est trop petit ` +
        `(plus petit que ${diviseur}), je prends ${dig.slice(0, rangDepart).join("")}${nomPart(etat, rangDepart - 1)}.`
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
/* les étapes du partage, un chiffre du quotient après l'autre ; rend le dernier nombre partagé */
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
    libre = ligneQuotient,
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
/* le produit soustrait, écrit sous le nombre partagé, et son trait */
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
/* abaisser le chiffre suivant (un 0 ajouté s'il n'y en a plus) ; rend le nouveau nombre à partager */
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
/* la fin : quotient et reste, ou valeur exacte, ou valeur approchée ; rend l'opération posée */
function conclureDivision({ feuille, x, diviseur, chiffresEntiers, fin, decimal }, Dtx, part) {
  const rFin = part % diviseur,
    decimalesQuotient = Math.max(0, fin - chiffresEntiers + 1);
  const quotientEntier = Math.floor((x.v * 10 ** (decimalesQuotient - x.k)) / diviseur),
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
    fini = `Je m'arrête ${pres} : le reste n'est pas nul, le quotient est une valeur approchée ${pres}. ${egalite}.`;
  }
  feuille.etape(fini);
  feuille.deco.find(decoration => decoration.type === "vline").ligneFin = feuille.lignes.length - 1;
  return {
    ...feuille,
    resultat: quotientEntier,
    k: decimalesQuotient,
    reste: rFin,
    titre: `${Dtx} ÷ ${diviseur}`,
    egalite,
  };
}
/** Les opérations posées : chaque fonction rend la grille (lignes, cases, décorations), les étapes expliquées, le modèle
 *  de l'illustration et le résultat. */
const Poser = { addition, cassage, compensation, multiplication, division, rang, lire, ecrire };

export { Poser };
