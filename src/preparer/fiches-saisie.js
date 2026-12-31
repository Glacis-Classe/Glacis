/* FICHES DE PRÉPARATION : LA SAISIE D'UNE FICHE OUVERTE
   Ce que l'on tape dans le formulaire (fiches-editeur.js), comparé à ce que ses champs disaient au dernier enregistrement :
   seuls les champs changés ici s'écrivent, dans la fiche telle qu'elle est maintenant. Un autre poste qui complète la même
   fiche garde ainsi ce qu'il a écrit, et ses champs arrivent dans le formulaire ouvert sans toucher à celui où l'on écrit.
   · Les phases se retrouvent par leur identifiant : ajoutées, retirées ou déplacées là-bas, elles gardent leurs textes.
   · Un même champ écrit des deux côtés : le texte d'ici est enregistré, celui de l'autre poste est montré à copier.
   · La phase ou la fiche a été retirée là-bas : ce qui vient d'être tapé est rendu (texte-rendu.js).
   Couche : fonctions (preparer/) ; reçoit les fiches de préparation (FichesPrep) en premier argument : il n'importe pas
     fiches-preparation.js (qui l'emploie).
   Données : aucune en propre ; écrit par FichesPrep.enregistrer.
   Accroches : aucune (fiches-preparation.js écoute « dossier:repris » et appelle montrerCeQuiArrive).
   Pourquoi ainsi : écrire tout le formulaire remettait aussi les champs jamais touchés, tels que l'écran les montrait :
     le travail de l'autre poste disparaissait sans un mot. */
import { montrerLAutreTexte, rendreLeTexte } from "./texte-rendu.js";

/** @typedef {import("./fiches-preparation.js").Fiche} Fiche */
/** @typedef {import("./fiches-preparation.js").MembresDeFichesPrep} MembresDeFichesPrep */
/** Un champ du formulaire : son élément, son nom dans la fiche ou dans la phase (son identifiant), ce qu'il dit.
 *  @typedef {{element: HTMLInputElement, nom: string, phase?: string, valeur: string|number}} ChampLu */
/** La saisie d'une fiche ouverte : la fiche dessinée, et ce que disait chaque champ à son dernier enregistrement.
 *  @typedef {{fiche: Fiche, enregistre: Map<string, string|number>}} SaisieDeFiche */

/** La fiche, avec un identifiant pour chaque phase. Un fichier écrit hors de Glacis peut n'en donner aucun, ou deux fois le
 *  même : celui qui manque se déduit du rang, donc pareil à chaque lecture et sur chaque poste, et s'écrit avec le premier
 *  changement de la fiche. Il ne reprend jamais celui d'une autre phase : le texte tapé dans l'une irait dans l'autre.
 *  @param {Fiche} fiche @returns {Fiche} */
function avecSesPhasesReconnues(fiche) {
  const phases = fiche.phases || [],
    connus = new Set(phases.map(phase => phase?.id).filter(Boolean));
  if (fiche.phases && connus.size === phases.length) return fiche;
  /** @type {Set<string>} */
  const pris = new Set();
  return {
    ...fiche,
    phases: phases.map((phase, rang) => {
      let id = phase?.id;
      if (!id || pris.has(id)) {
        id = `phase-${rang + 1}`;
        while (connus.has(id) || pris.has(id)) id += "-bis";
      }
      pris.add(id);
      return { ...phase, id };
    }),
  };
}

/** La durée tapée pour une phase : vide, ou un nombre entier de minutes entre 0 et 180.
 *  @param {string} valeur @returns {number|""} */
function dureeSaisie(valeur) {
  if (valeur === "") return "";
  return Math.max(0, Math.min(180, Math.round(+valeur) || 0));
}

/** Ce que dit un champ, tel que la fiche le range. @param {HTMLInputElement} element @param {string} nom */
function valeurAEnregistrer(element, nom) {
  if (nom === "duree") return dureeSaisie(element.value);
  return nom === "titre" || element.tagName === "SELECT" ? element.value.trim() : element.value.replace(/\s+$/, "");
}

/** Les champs ouverts du formulaire, chacun sous une clé qui le distingue (« titre », « p12/consigne »). Un champ en lecture
 *  seule est fermé (bilan-de-la-fiche.js) : ce qu'il montre n'est pas ce que dit la fiche.
 *  @param {ElementDePage} form @returns {Map<string, ChampLu>} */
function lireLesChamps(form) {
  const champs = new Map();
  /** @type {NodeListOf<HTMLInputElement>} */ (
    form.querySelectorAll("[data-champ-fiche]:not([readonly]), [data-champ-phase]")
  ).forEach(element => {
    const { champFiche, champPhase } = element.dataset,
      nom = /** @type {string} */ (champFiche || champPhase),
      ligne = /** @type {HTMLElement|null} */ (element.closest(".fichePhase")),
      phase = ligne?.dataset.identifiantPhase;
    champs.set(phase ? `${phase}/${nom}` : nom, { element, nom, phase, valeur: valeurAEnregistrer(element, nom) });
  });
  return champs;
}

/** Commence la saisie d'une fiche qui vient d'être dessinée. @param {ElementDePage} form @param {Fiche} fiche
 *  @returns {SaisieDeFiche} */
function commencerLaSaisie(form, fiche) {
  return { fiche, enregistre: new Map([...lireLesChamps(form)].map(([cle, { valeur }]) => [cle, valeur])) };
}

/** Les champs changés ici depuis leur dernier enregistrement. @param {ElementDePage} form @param {SaisieDeFiche} saisie
 *  @returns {[string, ChampLu][]} */
const champsChanges = (form, { enregistre }) =>
  [...lireLesChamps(form)].filter(([cle, { valeur }]) => enregistre.get(cle) !== valeur);

/** Là où se range un champ : la fiche, ou sa phase (undefined : la phase n'y est plus). @param {Fiche} fiche
 *  @param {ChampLu} champ @returns {Record<string, unknown>|undefined} */
const rangementDuChamp = (fiche, { phase }) =>
  phase
    ? fiche.phases.find(({ id }) => id === phase)
    : /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (fiche));

/** Le nom d'un champ, tel que l'écran l'écrit. @param {ChampLu} champ @returns {string} */
const nomALEcran = ({ element }) =>
  element.getAttribute("aria-label") ||
  element.closest("label")?.querySelector("span")?.firstChild?.textContent?.trim() ||
  "Bilan"; // le seul champ sans étiquette : son titre est au-dessus

/** La fiche telle que l'écran la montre : celle d'aujourd'hui, avec les champs changés ici (la frappe en cours comprise) ;
 *  null si elle n'existe plus. @param {MembresDeFichesPrep} fiches @param {ElementDePage} form
 *  @param {SaisieDeFiche} saisie @returns {?Fiche} */
function ficheALEcran(fiches, form, saisie) {
  const fiche = structuredClone(fiches.trouver(saisie.fiche.id));
  if (!fiche) return null;
  for (const [, champ] of champsChanges(form, saisie)) {
    const rangement = rangementDuChamp(fiche, champ);
    if (rangement) rangement[champ.nom] = champ.valeur;
  }
  if (!fiche.niveau) delete fiche.niveau;
  return fiche;
}

/** Retient ce que ces champs disent : ils sont enregistrés. @param {SaisieDeFiche} saisie @param {[string, ChampLu][]} champs */
function noterEnregistres({ enregistre }, champs) {
  for (const [cle, { valeur }] of champs) enregistre.set(cle, valeur);
}

/** Un texte (pas un choix dans une liste) qui n'est pas vide. @param {ChampLu} champ @param {unknown} valeur */
const estUnTexte = ({ element }, valeur) => element.tagName !== "SELECT" && String(valeur ?? "").trim() !== "";

/** Rend les textes tapés ici qui ne vont nulle part : la fiche, ou la phase, a été retirée sur un autre poste.
 *  @param {[string, ChampLu][]} perdus @param {SaisieDeFiche} saisie @param {boolean} ficheRetiree */
function rendreLesTextes(perdus, { fiche }, ficheRetiree) {
  for (const [, champ] of perdus) {
    if (!estUnTexte(champ, champ.valeur)) continue;
    const [disparue, quoi] = ficheRetiree
      ? [fiche, "Cette fiche de préparation a été supprimée"]
      : [{ titre: fiche.phases.find(({ id }) => id === champ.phase)?.nom || "Phase" }, "Cette phase a été retirée"];
    rendreLeTexte(disparue, nomALEcran(champ), String(champ.valeur), quoi);
  }
}

/** Montre le texte qu'un autre poste a écrit dans un champ que l'on vient de changer aussi : le texte d'ici le remplace.
 *  @param {[string, ChampLu][]} changes @param {Fiche} actuelle @param {SaisieDeFiche} saisie */
function montrerLesTextesRemplaces(changes, actuelle, { enregistre }) {
  for (const [cle, champ] of changes) {
    const dAilleurs = rangementDuChamp(actuelle, champ)?.[champ.nom],
      connus = [enregistre.get(cle), champ.valeur].map(valeur => String(valeur).trim());
    if (estUnTexte(champ, dAilleurs) && !connus.includes(String(dAilleurs).trim()))
      montrerLAutreTexte(nomALEcran(champ), String(dAilleurs));
  }
}

/** Enregistre les champs changés ici, dans la fiche telle qu'elle est maintenant. @param {MembresDeFichesPrep} fiches les
 *  fiches de préparation @param {ElementDePage} form @param {SaisieDeFiche} saisie
 *  @returns {?Fiche} la fiche ; null si elle n'existe plus */
function garderLaSaisie(fiches, form, saisie) {
  const changes = champsChanges(form, saisie),
    actuelle = fiches.trouver(saisie.fiche.id),
    perdus = changes.filter(([, champ]) => !actuelle || !rangementDuChamp(actuelle, champ)),
    ecrite = ficheALEcran(fiches, form, saisie);
  rendreLesTextes(perdus, saisie, !actuelle);
  if (actuelle) montrerLesTextesRemplaces(changes, actuelle, saisie);
  noterEnregistres(saisie, changes);
  return ecrite && changes.length > perdus.length ? fiches.enregistrer(ecrite) : actuelle;
}

/** Montre dans le formulaire ouvert ce qu'un autre poste vient d'écrire. Le champ où l'on écrit, et ceux que l'on vient de
 *  changer, ne bougent pas ; des phases ajoutées ou retirées se voient au prochain dessin, une fois la saisie finie.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {ElementDePage} form @param {SaisieDeFiche} saisie */
function montrerCeQuiArrive(fiches, form, saisie) {
  const fiche = fiches.trouver(saisie.fiche.id);
  if (!fiche) return;
  for (const [cle, champ] of lireLesChamps(form)) {
    const { element, nom, valeur } = champ,
      rangement = rangementDuChamp(fiche, champ),
      attendue = String(rangement?.[nom] ?? "");
    if (!rangement || element === document.activeElement || saisie.enregistre.get(cle) !== valeur) continue;
    if (attendue === String(valeur)) continue;
    element.value = attendue;
    saisie.enregistre.set(cle, valeurAEnregistrer(element, nom));
    // la hauteur de la zone, la durée totale et l'aperçu suivent, comme après une frappe
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

export { avecSesPhasesReconnues, commencerLaSaisie, ficheALEcran, garderLaSaisie, montrerCeQuiArrive };
