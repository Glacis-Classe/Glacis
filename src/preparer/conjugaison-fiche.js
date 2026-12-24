/* PRÉPARER › CONJUGAISON, la fiche : les blocs d'exercices de la page et leur répartition sur les pages A4.
   Couche : fonctions (preparer/). Sorti de conjugaison.js sans rien changer ; le générateur (GenConjug) est donné en
     argument : ses petites méthodes (tirer, tag, reponse, cap, phrase, tableauVerbe) servent ici comme avant.
   Données : lit le modèle et le tirage qu'on lui donne ; n'écrit rien.
   Accroches : aucune. */

import { esc, html } from "../coeur/page.js";
import { A4 } from "../documents/fiche-a4.js";
import { CJ_COMPL, CJ_TEMPS } from "./conjugaison-donnees.js";
import { Conjug } from "./conjugaison-moteur.js";

/** Blocs de l'exercice « identifier » : retrouver l'infinitif et le temps d'une forme conjuguée.
 *  @param {import("./conjugaison.js").Generateur} generateur GenConjug
 *  @param {import("./conjugaison.js").Tirage} tirage @param {boolean} cor @param {number} numero */
function blocsIdentifier(generateur, tirage, cor, numero) {
  const blocs = [];
  blocs.push({ h: 10, html: `<h2><b>${numero}</b> Trouve l'infinitif et le temps du verbe.</h2>` });
  tirage.identifier.forEach(question => {
    const sujet = /** @type {import("./conjugaison.js").SujetDePhrase} */ (question.sujet),
      forme = Conjug.forme(question.verbe, question.temps, sujet);
    const vuTexte =
      question.temps === "imperatif" ? generateur.cap(forme?.mot || "") : Conjug.avec(sujet.texte, forme?.mot || "");
    const infinitifHtml = cor
      ? `<b class="conjugaisonReponse">${esc(question.verbe)}</b>`
      : `<span class="conjugaisonLigne" style="width:30mm"></span>`;
    const tempsHtml = cor
      ? `<b class="conjugaisonReponse">${CJ_TEMPS[question.temps].nom.toLowerCase()}</b>`
      : `<span class="conjugaisonLigne" style="width:38mm"></span>`;
    blocs.push({
      h: 10,
      html:
        `<div class="conjugaisonIdentification"><b class="conjugaisonVerbeAffiche">${esc(vuTexte)}</b>` +
        `<span>infinitif : ${infinitifHtml}</span><span>temps : ${tempsHtml}</span></div>`,
    });
  });
  return blocs;
}
/** Les blocs de l'exercice « compléter » : une consigne, puis une ligne à remplir (ou la réponse) par question.
 *  @param {import("./conjugaison.js").Generateur} generateur GenConjug
 *  @param {import("./conjugaison.js").ModeleDeConjugaison} modele @param {import("./conjugaison.js").QuestionDeConjugaison[]} questions
 *  @param {(reponse: string, largeur?: number) => string} ligne
 *  @param {number} numero le numéro de la consigne @returns {Array<{ h: number, html: string }>} */
function blocsCompleter(generateur, modele, questions, ligne, numero) {
  /** @type {Array<{ h: number, html: string }>} */
  const blocs = [];
  blocs.push({ h: 10, html: html`<h2><b>${numero}</b> Complète avec le verbe conjugué.</h2>` });
  questions.forEach(question => {
    const sujet = /** @type {import("./conjugaison.js").SujetDePhrase} */ (question.sujet),
      forme = Conjug.forme(question.verbe, question.temps, sujet),
      complement = CJ_COMPL[question.verbe] || "",
      marqueur = modele.marqueurs && CJ_TEMPS[question.temps].marqueur;
    let phraseHtml;
    // « je » devient « j' » devant une voyelle ou un h
    const voy = forme && /^[aeéèêiîoôuûh]/i.test(forme.mot),
      sujetTexte = sujet.texte === "je" && voy ? "j'" : sujet.texte,
      colle = (/** @type {string} */ mot) => (mot.endsWith("'") ? mot : mot + " ");
    // trois présentations : impératif (sans sujet), pronom + verbe seul, ou phrase complète
    if (question.temps === "imperatif")
      phraseHtml = html`${ligne(generateur.reponse(forme), 30)} <i>(${question.verbe}, ${sujet.texte})</i> ${complement} !`;
    else if (modele.sujets === "pronoms-seuls")
      phraseHtml = html`${colle(sujetTexte)}${ligne(generateur.reponse(forme), 34)} <i>(${question.verbe})</i>`;
    else {
      const suj = marqueur ? `${marqueur} ${sujetTexte}` : generateur.cap(sujetTexte);
      phraseHtml = html`${colle(suj)}${ligne(generateur.reponse(forme), 34)} <i>(${question.verbe})</i> ${complement}.`;
    }
    blocs.push({
      h: 10,
      html: html`<div class="conjugaisonQuestion">${generateur.tag(question.temps)}<span>${phraseHtml}</span></div>`,
    });
  });
  return blocs;
}
/** Construit les blocs d'exercices de la page. @param {import("./conjugaison.js").Generateur} generateur GenConjug
 *  @param {import("./conjugaison.js").ModeleDeConjugaison} modele @param {boolean} cor */
function blocsDeLaFiche(generateur, modele, cor) {
  // la feuille est une suite de blocs ; chacun a sa hauteur h (en mm) pour que la mise en page les répartisse sur les pages
  const blocs = [],
    tirage = modele.tirage || generateur.tirer(modele),
    ligne = cor
      ? (/** @type {string} */ reponse) => html`<b class="conjugaisonReponse">${reponse}</b>`
      : (/** @type {string} */ reponse, largeur = 34) =>
          html`<span class="conjugaisonLigne" style="width:${largeur}mm"></span>`;
  // n numérote les consignes : seuls les types d'exercices demandés en reçoivent une
  let n = 0;
  // compléter : une ligne à remplir, ou la réponse sur le corrigé
  if (tirage.completer.length) blocs.push(...blocsCompleter(generateur, modele, tirage.completer, ligne, ++n));
  // tableaux de conjugaison, deux côte à côte ; un double tableau d'impératif est plus court
  if (tirage.tableau.length) {
    blocs.push({ h: 10, html: `<h2><b>${++n}</b> Conjugue les verbes dans les tableaux.</h2>` });
    for (let i = 0; i < tirage.tableau.length; i += 2) {
      blocs.push({
        h:
          tirage.tableau[i].temps === "imperatif" &&
          (!tirage.tableau[i + 1] || tirage.tableau[i + 1].temps === "imperatif")
            ? 36
            : 62,
        html: `<div class="conjugaisonTableauxEnPaire">\
${generateur.tableauVerbe(tirage.tableau[i], cor)}${tirage.tableau[i + 1] ? generateur.tableauVerbe(tirage.tableau[i + 1], cor) : "<div></div>"}</div>`,
      });
    }
  }
  // transformer : récrire la phrase avec un autre sujet ou à un autre temps ; consigne « nouveau sujet » si aucun temps ne change
  if (tirage.transformer.length) {
    const unT = tirage.transformer.every(question => question.tempsDepart === question.tempsArrivee);
    blocs.push({
      h: 10,
      html: `<h2><b>${++n}</b> ${unT ? "Récris la phrase avec le nouveau sujet." : "Récris la phrase au temps demandé."}</h2>`,
    });
    tirage.transformer.forEach(question => {
      const avant = generateur.phrase(modele, question.verbe, question.tempsDepart, question.sujet),
        apres = question.secondSujet
          ? generateur.phrase(modele, question.verbe, question.tempsArrivee, question.secondSujet)
          : generateur.phrase(modele, question.verbe, question.tempsArrivee, question.sujet);
      const consigneHtml = question.secondSujet
        ? `Avec « ${esc(question.secondSujet.texte)} » :`
        : `${generateur.tag(question.tempsArrivee)}`;
      const reponseHtml = cor
        ? `<b class="conjugaisonReponse">${esc(apres)}</b>`
        : `<span class="conjugaisonLigne conjugaisonLigneLarge"></span>`;
      blocs.push({
        h: 19,
        html:
          `<div class="conjugaisonTransformation"><div>${generateur.tag(question.tempsDepart)} ${esc(avant)}</div>` +
          `<div class="conjugaisonTransformationBas">→ ${consigneHtml} ${reponseHtml}</div></div>`,
      });
    });
  }
  // identifier : à partir d'une forme conjuguée, retrouver l'infinitif et le temps
  if (tirage.identifier.length) blocs.push(...blocsIdentifier(generateur, tirage, cor, ++n));
  return blocs;
}
/** Construit les pages (exercices, corrigé). @param {import("./conjugaison.js").Generateur} generateur GenConjug
 *  @param {import("./conjugaison.js").ModeleDeConjugaison} modele @param {boolean} cor */
function pagesDeLaFiche(generateur, modele, cor) {
  const blocs = blocsDeLaFiche(generateur, modele, cor),
    pages = [];
  let cour = [],
    h = 24;
  for (const bloc of blocs) {
    if (h + bloc.h > 270 && cour.length) {
      pages.push(cour);
      cour = [];
      h = 6;
    }
    cour.push(bloc.html);
    h += bloc.h;
  }
  if (cour.length || !pages.length) pages.push(cour);
  const sous = modele.temps
    .map(/** @type {string} */ (/** @type {string} */ temps) => CJ_TEMPS[temps].nom.toLowerCase())
    .join(", ");
  return pages.map((page, indice) =>
    A4.page(
      `${indice ? "" : A4.tete("Conjugaison", sous, cor)}<div class="cgC${modele.police === "cursive" ? " cursive" : ""}">${page.join("")}</div>`
    )
  );
}

export { pagesDeLaFiche };
