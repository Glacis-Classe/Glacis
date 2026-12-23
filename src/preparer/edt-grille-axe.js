/* Grille horaire de Préparer, l'axe du temps : les heures de la semaine mises bout à bout, la hauteur de chaque tranche,
   la conversion heure ↔ position verticale, les récréations communes à tous les jours, les heures écrites sur l'axe.
   Couche : fonctions (preparer/). Fonctions libres : l'axe ne dépend que de ce qu'on lui donne ; employées par
     edt-grille.js (EdtGrille.mise, dessiner), par l'impression de l'emploi du temps (EdtGrille.mise).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille.js pour tenir le plafond de taille de ce fichier ; rien n'est lu de la page
     hors de hauteurDisponible, qui regarde jusqu'où la zone qui défile laisse de la place. */
import { html } from "../coeur/page.js";
import { heureTexte, minutesDepuisMinuit } from "../coeur/temps.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").PlageHoraire} PlageHoraire */
/** @typedef {import("./edt-grille.js").Mise} Mise */
/** @typedef {import("./edt-grille.js").BandeCommune} BandeCommune */
/** @typedef {import("./edt-grille.js").Segment} Segment */
/** @typedef {import("./edt-grille.js").PositionsConnues} PositionsConnues */

/** Les pauses présentes à la même heure dans tous les jours affichés : des bandes qui traversent la grille (« midi » : 1 h ou plus).
 *  @param {PlageHoraire[][]} plans les activités de chaque jour affiché @param {(creneau: PlageHoraire) => string} cle ce qui rend deux pauses « à la même heure » @returns {BandeCommune[]} */
function bandesCommunes(plans, cle) {
  if (plans.length < 2) return [];
  return plans[0]
    .filter(
      item =>
        item.type === "pause" &&
        plans.every(plan => plan.some(creneau => creneau.type === "pause" && cle(creneau) === cle(item)))
    )
    .map(item => ({
      creneau: item,
      debut: minutesDepuisMinuit(item.debut),
      fin: minutesDepuisMinuit(item.fin),
      midi: minutesDepuisMinuit(item.fin) - minutesDepuisMinuit(item.debut) >= 60,
    }));
}

/** Les tranches dont la hauteur minimale doit être respectée : début et fin en minutes, hauteur minimale en pixels.
 *  @typedef {{debut: number, fin: number, min: number}} Etirement */

/** La hauteur (px) de chaque segment pour un facteur d'échelle donné : sa durée fois le facteur, puis les tranches trop
 *  basses sont étirées ; la pause méridienne a sa hauteur propre.
 *  @param {Segment[]} seg @param {Etirement[]} etirer @param {number} hauteurMidi @param {number} facteur @returns {number[]} */
function hauteursDesSegments(seg, etirer, hauteurMidi, facteur) {
  const h = seg.map(segment =>
    segment.midi ? hauteurMidi / seg.filter(autre => autre.midi === segment.midi).length : segment.dur * facteur
  );
  for (const ligneEtiree of etirer) {
    /** @type {number[]} */
    const indices = [];
    seg.forEach((segment, i) => {
      if (segment.debut >= ligneEtiree.debut && segment.fin <= ligneEtiree.fin && !segment.midi) indices.push(i);
    });
    const total = indices.reduce((total, i) => total + h[i], 0);
    if (indices.length && total < ligneEtiree.min) {
      const duree = indices.reduce((total, i) => total + seg[i].dur, 0) || 1;
      for (const i of indices) h[i] += ((ligneEtiree.min - total) * seg[i].dur) / duree;
    }
  }
  return h;
}

/** L'axe du temps : les activités de tous les jours affichés mises bout à bout. Chaque horaire est une borne ; une tranche a la
 *  hauteur de sa durée, étirée pour qu'une activité courte reste lisible ; la pause méridienne est resserrée.
 *  @param {PlageHoraire[][]} plans les listes des jours affichés @param {number} hauteurTotale la hauteur (px) à remplir @returns {Mise} */
function calculerMise(plans, hauteurTotale) {
  const cle = (/** @type {PlageHoraire} */ item) => item.debut + "-" + item.fin,
    instants = /** @type {Set<number>} */ (new Set());
  for (const plan of plans)
    for (const item of plan) {
      instants.add(minutesDepuisMinuit(item.debut));
      instants.add(minutesDepuisMinuit(item.fin));
    }
  const triees = [...instants].sort((premier, second) => premier - second);
  if (triees.length < 2) (triees.push((triees[0] ?? 510) + 60), triees.sort((premier, second) => premier - second));
  const bandes = bandesCommunes(plans, cle);
  /** @type {Segment[]} */
  const seg = [];
  for (let i = 0; i < triees.length - 1; i++)
    seg.push({ debut: triees[i], fin: triees[i + 1], dur: triees[i + 1] - triees[i] });
  seg.forEach(
    segment =>
      (segment.midi = bandes.find(bande => bande.midi && segment.debut >= bande.debut && segment.fin <= bande.fin))
  );
  const petit = hauteurTotale < 640,
    HMIN = petit ? 24 : 30,
    hauteurBande = petit ? 20 : 26,
    hauteurMidi = petit ? 34 : 44;
  const etirer = [
    ...plans.flatMap(plan =>
      plan
        .filter(item => !(item.type === "pause" && bandes.some(bande => cle(bande.creneau) === cle(item))))
        .map(item => ({ debut: minutesDepuisMinuit(item.debut), fin: minutesDepuisMinuit(item.fin), min: HMIN }))
    ),
    ...bandes.filter(bande => !bande.midi).map(bande => ({ debut: bande.debut, fin: bande.fin, min: hauteurBande })),
  ].sort((premier, second) => premier.fin - premier.debut - (second.fin - second.debut));
  let bas = 0.2,
    haut = 8;
  for (let n = 0; n < 28; n++) {
    const milieu = (bas + haut) / 2;
    hauteursDesSegments(seg, etirer, hauteurMidi, milieu).reduce((total, hauteur) => total + hauteur, 0) > hauteurTotale
      ? (haut = milieu)
      : (bas = milieu);
  }
  const h = hauteursDesSegments(seg, etirer, hauteurMidi, bas),
    positions = /** @type {PositionsConnues} */ (new Map([[triees[0], 0]]));
  seg.forEach((segment, i) => positions.set(segment.fin, positions.get(segment.debut) + h[i]));
  const total = positions.get(/** @type {number} */ (triees.at(-1))),
    echelle = bas;
  /** Convertit une heure (en minutes) en position verticale. */
  const positionDe = (/** @type {number} */ minutes) => {
    if (positions.has(minutes)) return positions.get(minutes);
    if (minutes < triees[0]) return (minutes - triees[0]) * echelle;
    if (minutes > /** @type {number} */ (triees.at(-1)))
      return total + (minutes - /** @type {number} */ (triees.at(-1))) * echelle;
    const x = /** @type {Segment} */ (seg.find(segment => minutes > segment.debut && minutes < segment.fin));
    return positions.get(x.debut) + ((positions.get(x.fin) - positions.get(x.debut)) * (minutes - x.debut)) / x.dur;
  };
  /** Convertit une position verticale en heure (en minutes). */
  const minutes = (/** @type {number} */ position) => {
    if (position <= 0) return triees[0] + position / echelle;
    if (position >= total) return /** @type {number} */ (triees.at(-1)) + (position - total) / echelle;
    const x = /** @type {Segment} */ (
      seg.find(segment => position >= positions.get(segment.debut) && position <= positions.get(segment.fin))
    );
    const hauteurSegment = positions.get(x.fin) - positions.get(x.debut) || 1;
    return x.debut + (x.dur * (position - positions.get(x.debut))) / hauteurSegment;
  };
  return {
    instants: triees,
    y: positionDe,
    minutes,
    total,
    bandes,
    debut: triees[0],
    fin: /** @type {number} */ (triees.at(-1)),
  };
}

/** La hauteur (px) que la grille peut prendre : jusqu'au bas de la zone qui défile, moins la réserve.
 *  @param {HTMLElement} conteneurGrille @param {HTMLElement} corps @param {number} reserve @returns {number} */
function hauteurDisponible(conteneurGrille, corps, reserve) {
  let parentDefilant = conteneurGrille.parentElement;
  while (
    parentDefilant &&
    parentDefilant !== document.body &&
    !/(auto|scroll)/.test(getComputedStyle(parentDefilant).overflowY)
  )
    parentDefilant = parentDefilant.parentElement;
  const top = corps.getBoundingClientRect().top,
    bas = Math.min(
      innerHeight - 60,
      parentDefilant && parentDefilant !== document.body ? parentDefilant.getBoundingClientRect().bottom : innerHeight
    );
  return top > 0 ? Math.max(440, bas - top - 30 - reserve) : 600;
}

/** Les heures écrites sur l'axe (sans se marcher dessus, ni sur le trait « maintenant ») et les lignes de chaque heure.
 *  @param {Mise} mise @param {number|null} positionMaintenant @returns {{lab: string[], lignes: string[]}} */
function htmlAxe(mise, positionMaintenant) {
  const y = mise.y,
    lab = [];
  let der = -99;
  for (const instant of mise.instants) {
    const position = y(instant);
    if (
      position - der < 19 ||
      (positionMaintenant != null && Math.abs(position - positionMaintenant) < 13) ||
      mise.bandes.some(bande => bande.midi && instant > bande.debut && instant < bande.fin)
    )
      continue;
    lab.push(html`<span style="top:${position}px">${heureTexte(instant)}</span>`);
    der = position;
  }
  const lignes = [];
  for (let h = Math.ceil(mise.debut / 60) * 60; h < mise.fin; h += 60)
    if (!mise.bandes.some(bande => bande.midi && h > bande.debut && h < bande.fin))
      lignes.push(html`<i style="top:${y(h)}px"></i>`);
  return { lab, lignes };
}

export { calculerMise, hauteurDisponible, htmlAxe };
