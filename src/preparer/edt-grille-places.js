/* Grille horaire de Préparer, la place de chaque activité dans son jour : la voie de chaque niveau (cours double,
   cours triple), les activités en même temps qui se partagent la largeur, le chevauchement.
   Couche : fonctions (preparer/). Fonctions libres, employées par edt-grille.js (EdtGrille.places, EdtGrille.chevauche :
     l'impression de l'emploi du temps et les tests de logique les appellent).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille.js pour tenir le plafond de taille de ce fichier. */
import { minutesDepuisMinuit } from "../coeur/temps.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").PlageHoraire} PlageHoraire */
/** @typedef {import("./edt-grille.js").Bloc} Bloc */

/** Les rangs des niveaux qui ont déjà une activité à eux pendant cette activité commune.
 *  @param {Creneau[]} plan @param {string[]} niveaux @param {Creneau} item @returns {Set<number>} */
function niveauxOccupes(plan, niveaux, item) {
  // vrai pour une activité d'un niveau qui a lieu en même temps que l'activité commune
  const pendant = (/** @type {Creneau} */ creneau) =>
    creneau !== item &&
    creneau?.niveau &&
    niveaux.includes(creneau.niveau) &&
    minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(item.fin) &&
    minutesDepuisMinuit(creneau.fin) > minutesDepuisMinuit(item.debut);
  return new Set(plan.filter(pendant).map(creneau => niveaux.indexOf(/** @type {string} */ (creneau.niveau))));
}

/** La place de chaque activité dans sa colonne. Cours double : une voie par niveau ; une activité de toute la classe couvre
 *  les voies des niveaux qui n'ont rien d'autre à ce moment ; des activités qui se chevauchent dans la même voie (∥, ou un
 *  chevauchement à corriger) se partagent la largeur.
 *  @param {Creneau[]} plan @param {string[]} niveaux @param {(creneau: Creneau) => boolean} [sauf] les activités à écarter
 *  @returns {Bloc[]} */
function calculerPlaces(plan, niveaux, sauf = () => false) {
  const n = niveaux.length,
    /** @type {Omit<Bloc, "x0" | "x1" | "conflit">[]} */
    out = [];
  plan.forEach((item, i) => {
    if (!item?.debut || !item.fin || (item.niveau && !niveaux.includes(item.niveau)) || sauf(item)) return;
    let groupe = 0,
      w = n;
    if (n > 1) {
      if (item.niveau) {
        groupe = niveaux.indexOf(item.niveau);
        w = 1;
      } else {
        const pris = niveauxOccupes(plan, niveaux, item);
        const libres = niveaux.map((niveau, indice) => indice).filter(niveau => !pris.has(niveau));
        groupe = libres[0] ?? 0;
        w = libres.length ? /** @type {number} */ (libres.at(-1)) - groupe + 1 : 1;
      }
    }
    out.push({
      creneau: item,
      i,
      groupe,
      w,
      debut: minutesDepuisMinuit(item.debut),
      fin: minutesDepuisMinuit(item.fin),
      k: 0,
      colonnes: 1,
    });
  });
  /** @type {Map<string, typeof out>} */
  const groupes = new Map();
  for (const bloc of out) {
    const cle = bloc.groupe + "/" + bloc.w;
    if (!groupes.has(cle)) groupes.set(cle, []);
    /** @type {typeof out} */ (groupes.get(cle)).push(bloc);
  }
  for (const groupe of groupes.values()) {
    groupe.sort(
      (premier, second) =>
        premier.debut - second.debut || (premier.creneau.parallele ? 1 : 0) - (second.creneau.parallele ? 1 : 0)
    );
    /** @type {typeof out} */
    let amas = [],
      fin = -1;
    /** Ferme le groupe de cartes en cours. */
    const clore = () => {
      /** @type {number[]} */
      const fins = [];
      for (const bloc of amas) {
        let k = fins.findIndex(fin => fin <= bloc.debut);
        if (k < 0) {
          k = fins.length;
          fins.push(0);
        }
        fins[k] = bloc.fin;
        bloc.k = k;
      }
      amas.forEach(bloc => (bloc.colonnes = fins.length));
      amas = [];
    };
    for (const bloc of groupe) {
      if (amas.length && bloc.debut >= fin) clore();
      amas.push(bloc);
      fin = Math.max(fin, bloc.fin);
    }
    if (amas.length) clore();
  }
  for (const bloc of /** @type {Bloc[]} */ (out)) {
    bloc.x0 = (bloc.groupe + (bloc.w * bloc.k) / bloc.colonnes) / n;
    bloc.x1 = (bloc.groupe + (bloc.w * (bloc.k + 1)) / bloc.colonnes) / n;
    bloc.conflit = chevauche(plan, bloc.creneau);
  }
  return /** @type {Bloc[]} */ (out);
}

/** Une activité chevauche-t-elle une autre activité de son fil (même niveau, ni l'une ni l'autre en même temps ∥) ou une pause ?
 *  @param {PlageHoraire[]} autre @param {PlageHoraire} item @returns {boolean} */
function chevauche(autre, item) {
  return autre.some(
    creneau =>
      creneau !== item &&
      creneau?.debut &&
      creneau.fin &&
      minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(item.fin) &&
      minutesDepuisMinuit(item.debut) < minutesDepuisMinuit(creneau.fin) &&
      (creneau.type === "pause" || item.type === "pause"
        ? creneau.type !== item.type
        : (creneau.niveau || "") === (item.niveau || "") && !creneau.parallele && !item.parallele)
  );
}

export { calculerPlaces, chevauche };
