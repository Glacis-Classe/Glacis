/* Les consignes des élèves pour aujourd'hui (écran des consignes en grand) : celles écrites à la main, à retrouver par activité
   et par niveau, et à ajouter à la section « consignes » du fichier du jour ; à défaut, celles que disent les étapes de la
   séance.
   Couche : fonctions (journee/). Emploie la coupe d'un texte en consignes (documents/consignes.js) ; employé par
     consignes-a-montrer.js et ecrire-les-consignes.js.
   Données : aucune en propre ; ecrire-les-consignes.js écrit la section « consignes » (par ecrireJour).
   Accroches : aucune.
   Pourquoi ainsi : elles étaient rangées par rang ; une activité ajoutée ou déplacée le matin les faisait passer à une
     autre. L'identifiant de l'activité, comme pour le bilan (entreeBilan, deroule.js), les garde à la bonne. */
import { etapesConsigne } from "../documents/consignes.js";

/** Les consignes d'une activité, par niveau (« _ » : toute la classe), une par ligne. @typedef {Object<string, string>} ConsignesParNiveau */
/** La section « consignes » du fichier du jour : par identifiant d'activité ; par rang pour une activité qui n'en a pas,
 *  et dans les fichiers écrits avant la 6.2. @typedef {Object<string, ConsignesParNiveau>} ConsignesDuJour */
/** Ce qui suffit à reconnaître une activité du jour. @typedef {{id?: string}} ActiviteIdentifiee */

/** Les consignes d'une activité, tous niveaux : par son identifiant, sinon par son rang.
 *  @param {ConsignesDuJour|undefined} consignes @param {ActiviteIdentifiee} creneau @param {number} rang
 *  @returns {ConsignesParNiveau|undefined} */
const consignesDeLActivite = (consignes, creneau, rang) =>
  (creneau.id ? consignes?.[creneau.id] : undefined) ?? consignes?.[rang];

/** La consigne écrite pour une activité et un niveau ; undefined ou "" (effacée) : on montre alors celles de la séance.
 *  @param {ConsignesDuJour|undefined} consignes @param {ActiviteIdentifiee} creneau @param {number} rang
 *  @param {string} niveau « _ » : toute la classe @returns {string|undefined} */
function consigneEcrite(consignes, creneau, rang, niveau) {
  return consignesDeLActivite(consignes, creneau, rang)?.[niveau];
}

/** La section « consignes » avec celle qu'on vient d'écrire ; rangées par rang, celles de l'activité prennent son
 *  identifiant. Celle qu'on reçoit n'est pas modifiée.
 *  @param {ConsignesDuJour|undefined} consignes @param {ActiviteIdentifiee} creneau @param {number} rang
 *  @param {string} niveau « _ » : toute la classe @param {string} texte @returns {ConsignesDuJour} */
function avecLaConsigne(consignes, creneau, rang, niveau, texte) {
  const suite = structuredClone(consignes || {}),
    deLActivite = { ...consignesDeLActivite(consignes, creneau, rang), [niveau]: texte };
  if (creneau.id) delete suite[rang];
  suite[creneau.id || rang] = deLActivite;
  return suite;
}

/** Les consignes que dit une séance, une par étape : son titre et son détail, sans l'objectif, les durées ni le texte autour ;
 *  sans étapes numérotées, son texte. Une étape reste sur une ligne : ce qui en ferait deux consignes (« ; ») devient une
 *  virgule. @param {import("./lecture-seance.js").SeanceLue} seance @returns {string[]} */
function consignesDeLaSeance({ avant, etapes }) {
  if (!etapes.length) return etapesConsigne(avant.join("\n"));
  return etapes.map(({ titre, detail }) =>
    [titre, detail]
      .filter(Boolean)
      .join(" : ")
      .replace(/\s*[;\n]\s*|\s[·/]\s/g, ", ")
  );
}

export { consigneEcrite, avecLaConsigne, consignesDeLaSeance };
