/* =====================================================================
   LABO DES SIGNES : comprendre ce que font les signes +, −, « fois » et =
   (prédire, voir avec des tours de cubes, expliquer). Trois activités :
   Prédis, Signe mystère, La balance. Aucune voix de synthèse.
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   ===================================================================== */
// les petits outils communs des applis (voir l'en-tête de _canevas/canevas.js)
const { chercher, html, poser } = Canevas;
const REDUIT = matchMedia("(prefers-reduced-motion: reduce)").matches;
const CLE = "glacis-labo-signes";
const TH_MAX = (9 * Math.PI) / 180; // inclinaison maximale de la balance
const TH_CUBE = (4 * Math.PI) / 180; // inclinaison par cube d'écart
const SERIE = 8;

/* ---------- état ---------- */
const etat = { act: "predis", signe: "+", max: 10, vue: "cubes", pieges: false, niveau: "CP" };
Object.assign(etat, {
  item: null,
  revele: false,
  enCours: false,
  choix: null,
  rateV: null,
  serie: [],
  indiceQuestion: 0,
  jeton: 0,
  D: null,
  geo: null,
  messageTemporaire: "",
  rejeu: false,
});
/* réglages : dans « Applis/labo-signes/donnees/reglages.json » quand l'appli tourne dans Glacis (le pont), sinon dans le
   navigateur, pour que la page marche aussi ouverte seule */
const Donnees = {
  pont: false,
  async demarrer() {
    this.pont = !!(window.MaClasse && (await MaClasse.pret.catch(() => false)));
  },
  /** Lit les réglages enregistrés (dossier de la classe ou navigateur) ; un objet vide à défaut. */
  async lire() {
    if (this.pont) return (await MaClasse.lireJSON("reglages.json", {}).catch(() => ({}))) || {};
    try {
      return JSON.parse(localStorage.getItem(CLE) || "{}");
    } catch (e) {
      return {};
    }
  },
  /** Enregistre les réglages (dossier de la classe ou navigateur). */
  ecrire(valeur) {
    if (this.pont) return MaClasse.ecrireJSON("reglages.json", valeur).catch(e => console.warn("réglages", e));
    try {
      localStorage.setItem(CLE, JSON.stringify(valeur));
    } catch (e) {
      /* page ouverte dans un cadre protégé : rien à garder */
    }
  },
};
function sauver() {
  const { act, signe, max, vue, pieges, niveau } = etat;
  Donnees.ecrire({ act, signe, max, vue, pieges, niveau });
}

/* ---------- outils ---------- */
const rnd = (minimum, maximum) => minimum + Math.floor(Math.random() * (maximum - minimum + 1));
const pick = liste => liste[Math.floor(Math.random() * liste.length)];
const som = liste => liste.reduce((cumul, terme) => cumul + terme, 0);
const vivant = jeton => jeton === etat.jeton;
const wait = millisecondes => new Promise(resoudreDelai => setTimeout(resoudreDelai, REDUIT ? 0 : millisecondes));
/** Crée un élément HTML avec ses classes et son texte. */
function creerElement(balise, classes, texte) {
  const element = document.createElement(balise);
  if (classes) element.className = classes;
  if (texte != null) element.textContent = texte;
  return element;
}
function cubes(tour, nombre, cls) {
  for (let i = 0; i < nombre; i++) tour.append(creerElement("div", "cube " + cls));
}
/** Comment s'écrit un signe : le moins long, et « fois » (au CP) ou « × » (au CE1). */
const GLYPHE = signe => {
  if (signe === "-") return "−";
  if (signe === "x") return etat.niveau === "CE1" ? "×" : "fois";
  return signe;
};
const TEINTE = signe => ({ "+": "plus", "-": "moins", x: "fois", "=": "egal", "?": "mystere" })[signe];

/* ---------- questions ---------- */
function genPredis() {
  const signe = etat.signe === "tout" ? pick(["+", "-", "x"]) : etat.signe,
    maximum = etat.max,
    piege = etat.pieges && Math.random() < 0.35;
  if (signe === "+") return predisPlus(maximum, piege);
  if (signe === "-") return predisMoins(maximum, piege);
  return predisFois(maximum, piege);
}
/** Une addition à prévoir (le piège : ajouter zéro). */
function predisPlus(maximum, piege) {
  const signe = "+";
  if (piege) return { signe, operandeGauche: rnd(1, maximum), operandeDroit: 0 };
  const operandeGauche = rnd(1, maximum - 1);
  return { signe, operandeGauche, operandeDroit: rnd(1, maximum - operandeGauche) };
}
/** Une soustraction à prévoir (les pièges : retirer zéro, tout retirer, retirer plus qu'on n'a). */
function predisMoins(maximum, piege) {
  const signe = "-";
  if (piege) {
    const casPiege = pick(["zero", "tout", "imp", "imp"]);
    if (casPiege === "zero") return { signe, operandeGauche: rnd(1, maximum), operandeDroit: 0 };
    if (casPiege === "tout") {
      const operandeGauche = rnd(1, maximum);
      return { signe, operandeGauche, operandeDroit: operandeGauche };
    }
    const operandeGauche = rnd(1, maximum - 1);
    return { signe, operandeGauche, operandeDroit: rnd(operandeGauche + 1, Math.min(maximum, operandeGauche + 4)) };
  }
  const operandeGauche = rnd(2, maximum);
  return { signe, operandeGauche, operandeDroit: rnd(1, operandeGauche - 1) };
}
/** Une multiplication à prévoir (les pièges : « zéro fois » au CE1, « une fois »). */
function predisFois(maximum, piege) {
  const signe = "x";
  // Jamais de tour d'un seul cube : « 3 fois 1 » serait à la fois plus grand que la tour (1 → 3)
  // et pareil que 3 (× 1 ne change rien). Le seul « pareil » de fois est « 1 fois la tour ».
  if (piege) {
    if (etat.niveau === "CE1" && Math.random() < 0.4)
      return { signe, operandeGauche: 0, operandeDroit: rnd(2, Math.min(4, maximum)) };
    return { signe, operandeGauche: 1, operandeDroit: rnd(2, Math.min(5, maximum)) };
  }
  const lim = Math.max(maximum, 6); // en « jusqu'à 5 », on va jusqu'à 6 pour avoir 2 fois 3 et 3 fois 2
  const couples = [];
  for (let n = 2; n <= 5; n++)
    for (let tailleGroupe = 2; tailleGroupe <= 5; tailleGroupe++)
      if (n * tailleGroupe <= lim) couples.push([n, tailleGroupe]);
  const [n, tailleGroupe] = pick(couples);
  return { signe, operandeGauche: n, operandeDroit: tailleGroupe };
}
/** Une question du « Signe mystère » : un départ, un nombre et le signe caché (+ ou −). */
function genMystere() {
  const maximum = etat.max;
  if (etat.pieges && Math.random() < 0.2) return { signe: "?0", operandeGauche: rnd(1, maximum), operandeDroit: 0 };
  const signe = pick(["+", "-"]);
  if (signe === "+") {
    const operandeGauche = rnd(1, maximum - 1);
    return { signe, operandeGauche, operandeDroit: rnd(1, maximum - operandeGauche) };
  }
  const operandeGauche = rnd(2, maximum);
  return { signe, operandeGauche, operandeDroit: rnd(1, operandeGauche - 1) };
}
/** Coupe un total en deux termes non nuls, différents de ceux de « sauf ». */
function decomposer(total, sauf) {
  // t en deux termes non nuls, différente de « sauf »
  for (let k = 0; k < 20; k++) {
    const partie = rnd(1, total - 1);
    if (!sauf || (partie !== sauf[0] && partie !== sauf[1])) return [partie, total - partie];
  }
  const partie = rnd(1, total - 1);
  return [partie, total - partie];
}
/** Une question de la balance : deux côtés, égaux ou non (avec des pièges si demandé). */
function genBalance() {
  const maximum = etat.max,
    vrai = Math.random() < 0.5;
  const types = vrai ? ["ab=n", "n=ab", "ab=cd"] : ["ab≠n", "ab≠cd", "n≠ab"];
  if (etat.pieges) types.push(...(vrai ? ["ab=ba", "n=ab"] : ["chaine", "chaine"]));
  const type = pick(types),
    total = rnd(Math.min(3, maximum), maximum);
  /** Une valeur proche de la donnée (à un ou deux près), toujours entre 1 et le maximum. */
  const voisin = valeur => {
    const candidat = valeur + pick([-1, 1, -2, 2]);
    if (candidat >= 1 && candidat <= maximum && candidat !== valeur) return candidat;
    return valeur < maximum ? valeur + 1 : valeur - 1;
  };
  switch (type) {
    case "ab=n":
      return { gauche: decomposer(total), droite: [total] };
    case "n=ab":
      return { gauche: [total], droite: decomposer(total), resultatAGauche: true };
    case "ab=cd": {
      const gauche = decomposer(Math.max(total, 3));
      return { gauche: gauche, droite: decomposer(Math.max(total, 3), gauche) };
    }
    case "ab=ba": {
      let gauche = decomposer(total);
      if (gauche[0] === gauche[1]) gauche = decomposer(total);
      return { gauche: gauche, droite: [gauche[1], gauche[0]] };
    }
    case "ab≠n":
      return { gauche: decomposer(total), droite: [voisin(total)] };
    case "n≠ab": {
      const valeurVoisine = Math.max(2, voisin(total));
      return { gauche: [total], droite: decomposer(valeurVoisine) };
    }
    case "ab≠cd": {
      const valeurVoisine = Math.max(2, voisin(total));
      return { gauche: decomposer(Math.max(total, 2)), droite: decomposer(valeurVoisine) };
    }
    case "chaine": {
      const sommeDepart = rnd(2, Math.max(2, maximum - 1)),
        ajout = rnd(1, Math.max(1, maximum - sommeDepart));
      return { gauche: decomposer(sommeDepart), droite: [sommeDepart, ajout], chaine: true };
    }
  }
}
/** Une question de l'activité en cours. */
function genQuestion() {
  if (etat.act === "predis") return genPredis();
  return etat.act === "mystere" ? genMystere() : genBalance();
}
/** Tire une question nouvelle, différente de la précédente. */
function nouvelItem() {
  let item,
    essais = 0;
  do {
    item = genQuestion();
    essais++;
  } while (essais < 12 && etat.item && JSON.stringify(item) === JSON.stringify(etat.item));
  return item;
}
/** Le signe de l'opération montrée : celui de l'exercice, ou le choix de l'élève quand le signe est à trouver. */
function sEff() {
  const item = etat.item;
  if (etat.act !== "mystere") return item.signe;
  return item.signe === "?0" ? etat.choix || "+" : item.signe;
}
/** Le résultat de l'exercice avec le signe donné (+, - ou x). */
function resultat(item, signe = item.signe) {
  if (signe === "+") return item.operandeGauche + item.operandeDroit;
  if (signe === "-") return item.operandeGauche - item.operandeDroit;
  return signe === "x" ? item.operandeGauche * item.operandeDroit : item.operandeGauche;
}
/** La réponse attendue pour « Prédis » : plus grand, plus petit, pareil ou impossible. */
function attendu(item) {
  if (item.signe === "-" && item.operandeDroit > item.operandeGauche) return "impossible";
  const valeurFinale = resultat(item),
    ref = item.signe === "x" ? item.operandeDroit : item.operandeGauche;
  if (valeurFinale > ref) return "grand";
  return valeurFinale < ref ? "petit" : "pareil";
}
/** Vrai si la réponse choisie est la bonne pour l'activité en cours. */
function estBon(valeur) {
  const item = etat.item;
  if (etat.act === "predis") return valeur === attendu(item);
  if (etat.act === "mystere") return item.signe === "?0" ? true : valeur === item.signe;
  return valeur === (som(item.gauche) === som(item.droite) ? "oui" : "non");
}
