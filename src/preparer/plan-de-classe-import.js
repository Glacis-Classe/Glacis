/* PRÉPARER › PLAN DE CLASSE, l'import : un plan lu d'un fichier est recopié champ par champ, borné et nettoyé.
   Couche : fonctions (preparer/). Sorti de plan-de-classe.js sans rien changer.
   Données : ne lit ni n'écrit rien : rend un plan neuf.
   Accroches : aucune. */
import { PL_MEUBLES, PL_REGLES, PL_ZONES } from "./plan-de-classe-donnees.js";

// « * » : ce qu'un fichier contient est de forme quelconque tant qu'il n'est pas contrôlé ci-dessous
/** Une valeur lue dans un fichier de plan, avant contrôle. @typedef {*} ValeurDuFichier */

/** Fichier de plan (« Ouvrir un fichier ») : il peut venir d'un autre ordinateur ou d'un collègue. Le plan est recopié
 *  champ par champ : nombres bornés, types et réglages pris dans les listes de l'appli, identifiants refaits, textes
 *  (noms, prénoms, étiquettes) gardés tels quels puisqu'ils sont échappés au dessin. Erreur si ce n'est pas un plan.
 *  @param {ValeurDuFichier} brut le contenu du fichier, lu tel quel @param {() => string} nouvelIdentifiant @returns {import("./plan-de-classe-donnees.js").PlanDeClasse} */
function nettoyerPlanImporte(brut, nouvelIdentifiant) {
  // un plan importé vient d'un fichier : tout est vérifié et borné (types, longueurs, valeurs) avant d'être gardé
  /** @param {ValeurDuFichier} valeur @returns {boolean} */
  const estObjet = valeur => !!valeur && typeof valeur === "object" && !Array.isArray(valeur);
  /** @param {ValeurDuFichier} valeur @param {number} [n] @returns {string} */
  const texteCourt = (valeur, n = 60) => (typeof valeur === "string" ? valeur.slice(0, n) : "");
  /** @param {ValeurDuFichier} valeur @param {number} minimum @param {number} maximum @param {number} defaut @returns {number} */
  const nombreEntre = (valeur, minimum, maximum, defaut) =>
    Number.isFinite(+valeur) && valeur !== null && valeur !== ""
      ? Math.max(minimum, Math.min(maximum, +valeur))
      : defaut;
  if (!estObjet(brut) || !Array.isArray(brut.meubles)) throw new Error("ce n'est pas un plan de classe");
  // salle : dimensions bornées entre 200 et 5000, 900 par 700 par défaut
  const salle = {
      largeur: Math.round(nombreEntre(brut.salle?.largeur, 200, 5000, 900)),
      profondeur: Math.round(nombreEntre(brut.salle?.profondeur, 200, 5000, 700)),
    },
    ids = new Map();
  // meubles : les 300 premiers, d'un type connu ; chacun reçoit un identifiant neuf (ids garde la correspondance avec l'ancien, pour les règles)
  const meubles = brut.meubles
    .slice(0, 300)
    .filter((/** @type {ValeurDuFichier} */ meuble) => estObjet(meuble) && Object.hasOwn(PL_MEUBLES, meuble.type))
    .map((/** @type {ValeurDuFichier} */ meuble) => {
      const id = nouvelIdentifiant();
      if (typeof meuble.id === "string") ids.set(meuble.id, id);
      const n = PL_MEUBLES[meuble.type].places.length,
        emplacements = Array.isArray(meuble.places) ? meuble.places : [];
      return {
        id,
        type: meuble.type,
        x: Math.round(nombreEntre(meuble.x, -500, 5500, 100)),
        y: Math.round(nombreEntre(meuble.y, -500, 5500, 100)),
        rotation: nombreEntre(meuble.rotation, -720, 720, 0),
        places: Array.from({ length: n }, (_, i) => texteCourt(emplacements[i]) || null),
        ...(texteCourt(meuble.label) ? { label: texteCourt(meuble.label) } : {}),
      };
    });
  // règles : les 200 premières, de type connu et avec un nom ; écartées si incomplètes (zone inconnue, meuble introuvable, second nom manquant)
  const regles = (Array.isArray(brut.regles) ? brut.regles : [])
    .slice(0, 200)
    .filter(
      (/** @type {ValeurDuFichier} */ regle) =>
        estObjet(regle) && Object.hasOwn(PL_REGLES, regle.type) && texteCourt(regle.eleve)
    )
    .map((/** @type {ValeurDuFichier} */ regle) => ({
      type: regle.type,
      eleve: texteCourt(regle.eleve),
      ...(texteCourt(regle.autreEleve) ? { autreEleve: texteCourt(regle.autreEleve) } : {}),
      ...(Object.hasOwn(PL_ZONES, regle.zone) ? { zone: regle.zone } : {}),
      ...(ids.has(regle.meuble)
        ? { meuble: ids.get(regle.meuble), rang: Math.round(nombreEntre(regle.rang, 0, 20, 0)) }
        : {}),
      force: regle.force === "obligatoire" ? "obligatoire" : "souhaitee",
    }))
    .filter(
      (/** @type {ValeurDuFichier} */ regle) =>
        (regle.type !== "zone" || regle.zone) &&
        (regle.type !== "fixe" || regle.meuble) &&
        (!["separer", "ensemble"].includes(regle.type) || regle.autreEleve)
    );
  // le plan nettoyé : nom, salle, meubles, règles, noms des gauchers (100 au plus), police
  return {
    id: nouvelIdentifiant(),
    nom: texteCourt(brut.nom) || "Plan importé",
    salle,
    meubles,
    regles,
    gauchers: (Array.isArray(brut.gauchers) ? brut.gauchers : [])
      .map((/** @type {ValeurDuFichier} */ nom) => texteCourt(nom))
      .filter(Boolean)
      .slice(0, 100),
    police: brut.police === "cursive" ? "cursive" : "script",
  };
}

export { nettoyerPlanImporte };
