/* Droite graduée, étiquettes : les nombres cachés (et le nombre mystère avec ses trois leurres) à remettre à leur place.
   Couche : fonctions (outils/). Emploie coeur/page.js, coeur/physique.js et droite-graduee-pion.js ; employé par
     outils/droite-graduee.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie l'état de la Droite qui se donne à lui (étiquettes de la
     réserve, nombre mystère, leurres).
   Accroches : aucune.
   Pourquoi ainsi : sorti de droite-graduee.js (réglages, dessin de la droite) ; la Droite se passe elle-même en
     paramètre. Le dessin de la droite (droite.dessiner) reste dans la Droite : ce module l'appelle, jamais l'inverse. */
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { nombreEcritEnFrancais, taillePoliceDesNombres } from "./droite-graduee-nombres.js";
import { abscisseDeGraduation, versSvg } from "./droite-graduee-pion.js";
import { Manipuler } from "./manipuler.js";

/** @typedef {import("./droite-graduee.js").LaDroite} LaDroite */

/* ---------- étiquettes : les nombres cachés (et le nombre mystère avec trois leurres) à remettre à leur place ---------- */
/** trois nombres voisins du mystère (à ± 1, 2, 5 graduations), jamais le bon
 *  @param {LaDroite} droite @param {number} mystere */
function leurresDe(droite, mystere) {
  const preferences = droite.prefs(),
    voisins = [-5, -2, -1, 1, 2, 5]
      .map(decalage => mystere + decalage)
      .filter(graduation => graduation >= 0 && graduation <= preferences.graduations)
      .map(graduation => droite.valeur(graduation));
  return voisins.sort(() => Math.random() - 0.5).slice(0, 3);
}

/** Vrai quand le nombre de cette graduation est caché (d'un clic, ou nombre mystère pas encore trouvé).
 *  @param {LaDroite} droite @param {number} graduation */
function cachee(droite, graduation) {
  return (
    droite.bascules.get(graduation) === false || (graduation === droite.mystere && !droite.bascules.get(graduation))
  );
}

/** Les nombres attendus dans la réserve : ceux des graduations cachées, plus les voisins du mystère.
 *  @param {LaDroite} droite */
function attendues(droite) {
  const preferences = droite.prefs(),
    valeurs = /** @type {Set<number>} */ (new Set());
  for (let graduation = 0; graduation <= preferences.graduations; graduation++)
    if (cachee(droite, graduation)) valeurs.add(droite.valeur(graduation));
  if (droite.mystere != null && !droite.bascules.get(droite.mystere))
    droite.leurres.forEach(leurre => valeurs.add(leurre));
  return valeurs;
}

/** la réserve n'apparaît qu'en mode Étiquettes, ou tant qu'un nombre mystère n'est pas trouvé
 *  @param {LaDroite} droite */
function majReserve(droite) {
  const reserve = $("#droiteReserve", droite.corps);
  if (!reserve) return;
  const preferences = droite.prefs(),
    valeurs = attendues(droite);
  // les étiquettes de la réserve gardent leur ordre : celles qui ne sont plus attendues partent, les nouvelles s'insèrent au hasard
  droite.tuiles = droite.tuiles.filter(tuile => valeurs.has(tuile));
  for (const valeur of valeurs)
    if (!droite.tuiles.includes(valeur))
      droite.tuiles.splice(Math.floor(Math.random() * (droite.tuiles.length + 1)), 0, valeur);
  // la réserve est cachée quand il n'y a plus d'étiquette à placer ou que le mode ne la demande pas
  const montre =
    droite.tuiles.length > 0 &&
    (preferences.mode === "etiq" || (droite.mystere != null && !droite.bascules.get(droite.mystere)));
  reserve.hidden = !montre;
  reserve.innerHTML = montre
    ? html`<span class="droiteReserveNom">À placer</span>${droite.tuiles.map(
        tuile =>
          html`<button type="button" class="droiteEtiquette" data-nombre-etiquette="${tuile}" aria-label="Étiquette ${nombreEcritEnFrancais(tuile)}">${nombreEcritEnFrancais(tuile)}</button>`
      )}`
    : html``;
  // glisser une étiquette : la graduation visée est surlignée pendant le geste, et poserEtiquette juge au lâcher
  reserve.querySelectorAll(".droiteEtiquette").forEach(
    (/** @type {HTMLElement} */ etiquette) =>
      (etiquette.onpointerdown = (/** @type {PointerEvent} */ evenement) => {
        const valeur = Number(etiquette.dataset.nombreEtiquette),
          cadre = etiquette.getBoundingClientRect();
        Manipuler.glisser(evenement, {
          html: html`<span class="droiteEtiquette">${nombreEcritEnFrancais(valeur)}</span>`,
          w: cadre.width,
          h: cadre.height,
          depart: () => etiquette.classList.add("tenuEnMain"),
          annule: () => etiquette.classList.remove("tenuEnMain"),
          bouge: (/** @type {PointerEvent} */ mouvement) => viser(droite, mouvement.clientX, mouvement.clientY),
          poser: (/** @type {number} */ ecranX, /** @type {number} */ ecranY) => {
            viser(droite);
            return poserEtiquette(droite, valeur, etiquette, ecranX, ecranY);
          },
        });
      })
  );
}

/** la graduation visée par un point de l'écran (la bande de la droite, un peu au-dessus et au-dessous), ou null
 *  @param {LaDroite} droite @param {number} ecranX @param {number} ecranY */
function cible(droite, ecranX, ecranY) {
  const preferences = droite.prefs(),
    [svgX, svgY] = versSvg(droite, ecranX, ecranY),
    ecartDeGraduations = 900 / preferences.graduations;
  if (svgY < 60 || svgY > 235 || svgX < 50 - ecartDeGraduations / 2 || svgX > 950 + ecartDeGraduations / 2) return null;
  return {
    graduation: Math.max(0, Math.min(preferences.graduations, Math.round((svgX - 50) / ecartDeGraduations))),
    svgX,
    svgY,
  };
}

/** Surligne la graduation visée par le point de l'écran donné (ou n'en surligne aucune si le point est absent).
 *  @param {LaDroite} droite @param {number} [ecranX] @param {number} [ecranY] */
function viser(droite, ecranX, ecranY) {
  droite.corps
    .querySelectorAll(".droiteGraduation.cibleDuGlisser")
    .forEach((/** @type {Element} */ graduation) => graduation.classList.remove("cibleDuGlisser"));
  if (ecranX == null || ecranY == null) return;
  const visee = cible(droite, ecranX, ecranY);
  if (visee)
    $(`.droiteGraduation[data-graduation="${visee.graduation}"]`, droite.corps)?.classList.add("cibleDuGlisser");
}

/** juste : elle se cale à sa place ; faux : la graduation se secoue, l'étiquette retourne à la réserve (refus)
 *  @param {LaDroite} droite @param {number} valeur @param {HTMLElement} tuile @param {number} ecranX @param {number} ecranY
 *  @returns {boolean} */
function poserEtiquette(droite, valeur, tuile, ecranX, ecranY) {
  const visee = cible(droite, ecranX, ecranY),
    juste = visee && cachee(droite, visee.graduation) && droite.valeur(visee.graduation) === valeur,
    avant = droite.tuiles.length;
  if (!juste) {
    if (visee)
      Physique.secouer($(`.droiteGraduation[data-graduation="${visee.graduation}"]`, droite.corps), { amplitude: 7 });
    const cadre = tuile.getBoundingClientRect();
    tuile.classList.remove("tenuEnMain");
    Physique.aimanter(tuile, ecranX - (cadre.left + cadre.width / 2), ecranY - (cadre.top + cadre.height / 2));
    return true;
  }
  droite.bascules.set(visee.graduation, true);
  droite.dessiner();
  const nombre = $(`.droiteGraduation[data-graduation="${visee.graduation}"] .droiteNombre`, droite.corps),
    preferences = droite.prefs(),
    taillePolice = taillePoliceDesNombres(preferences.graduations);
  Physique.aimanter(
    nombre,
    visee.svgX - abscisseDeGraduation(droite, visee.graduation),
    visee.svgY - (droite.Y + 30 + taillePolice * 0.4)
  );
  if (avant > 0 && !droite.tuiles.length) vague(droite);
  return true;
}

/** tout est replacé : une seule petite vague sur les nombres de la droite
 *  @param {LaDroite} droite */
function vague(droite) {
  Physique.vague(droite.corps.querySelectorAll(".droiteGraduation .droiteNombre"));
}

/** cinq nombres visibles au hasard deviennent des étiquettes (bande lacunaire)
 *  @param {LaDroite} droite */
function cacherAuHasard(droite) {
  const preferences = droite.prefs(),
    liste = [];
  for (let i = 0; i <= preferences.graduations; i++) if (droite.visible(i) && i !== droite.mystere) liste.push(i);
  if (!liste.length) return toast("Aucun nombre à cacher : choisissez « tous » dans « nombres ».", "warn");
  liste
    .sort(() => Math.random() - 0.5)
    .slice(0, 5)
    .forEach(i => droite.bascules.set(i, false));
  droite.dessiner();
}

export { leurresDe, majReserve, cacherAuHasard };
