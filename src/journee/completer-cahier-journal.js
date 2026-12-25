/* Compléter ce qu'un cahier journal Word ne dit pas : un jour sans horaires reprend la semaine type, une heure manquante se
   déduit des activités voisines ; puis la colonne « Enseignant ou autonomie », qui se lit une fois les horaires connus.
   Couche : fonctions (journee/). Emploie la lecture du tableau (lecture-cahier-journal.js : la semaine type), la présence de
     l'enseignant en toutes lettres (presence-en-texte.js), les niveaux de la classe et le socle ; employé par
     lireCahierJournal (cahier-journal-word.js).
   Données : aucune ; complète sur place les journées qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : venu de cahier-journal-word.js (décembre 2026), qui dépassait 400 lignes de code ; l'écriture du fichier
     Word et ce que l'on déduit à sa lecture ne se servent pas l'une de l'autre. */
import { heureVers, minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { semaineTypeDuJour } from "./lecture-cahier-journal.js";
import { partagerLesPresences, presenceDuTexte } from "./presence-en-texte.js";

/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */

/** Jour sans aucun horaire : on complète la semaine type (les activités reconnues reçoivent le contenu écrit).
 *  @param {Object<string, CreneauLu[]>} jours @param {Set<string>} avecHeures */
function cjCompleterSemaineType(jours, avecHeures) {
  for (const [jour, liste] of Object.entries(jours)) {
    if (avecHeures.has(jour) || !liste.length) continue;
    const base = structuredClone(semaineTypeDuJour(jour)),
      /** @type {Set<number>} */
      pris = new Set();
    for (const creneau of liste) {
      const j = base.findIndex(
        (existant, i) => !pris.has(i) && texteDeRecherche(existant.titre) === texteDeRecherche(creneau.titre)
      );
      if (j < 0) continue;
      pris.add(j);
      for (const champ of /** @type {Array<"contenu"|"materiel"|"diff"|"presence">} */ ([
        "contenu",
        "materiel",
        "diff",
        "presence",
      ]))
        if (creneau[champ]) base[j][champ] = creneau[champ];
    }
    jours[jour] = base.length ? base : liste;
  }
}
/** Complète le début et la fin d'une activité d'après sa voisine du groupe : une activité parallèle prend l'horaire de
 *  la précédente, les autres commencent à sa fin ; la première prend le début de la journée type (8 h 30 à défaut).
 *  @param {CreneauLu[]} groupe @param {number} rang @param {string} jour « AAAA-MM-JJ » */
function cjCompleterHorairesDeLActivite(groupe, rang, jour) {
  const creneau = groupe[rang];
  if (!creneau.debut && creneau.parallele && rang > 0) {
    creneau.debut = groupe[rang - 1].debut;
    creneau.fin ||= groupe[rang - 1].fin;
  }
  const debutDeLaJournee = semaineTypeDuJour(jour)[0]?.debut || "08:30";
  if (!creneau.debut) creneau.debut = rang > 0 ? groupe[rang - 1].fin || groupe[rang - 1].debut : debutDeLaJournee;
  if (!creneau.fin) creneau.fin = groupe[rang + 1]?.debut || heureVers(minutesDepuisMinuit(creneau.debut) + 30);
}
/** Les activités d'un niveau, horaires complétés, champs vides retirés, sans celles qui n'ont pas d'horaire valable.
 *  @param {CreneauLu[]} groupe @param {string} jour « AAAA-MM-JJ » @returns {CreneauLu[]} */
function cjHorairesDuGroupe(groupe, jour) {
  groupe.forEach((creneau, rang) => cjCompleterHorairesDeLActivite(groupe, rang, jour));
  groupe.forEach(creneau => {
    for (const champ of /** @type {Array<"contenu"|"materiel"|"diff"|"detail">} */ ([
      "contenu",
      "materiel",
      "diff",
      "detail",
    ]))
      if (!creneau[champ]) delete creneau[champ];
  });
  return groupe.filter(
    creneau => creneau.debut && creneau.fin && minutesDepuisMinuit(creneau.fin) > minutesDepuisMinuit(creneau.debut)
  );
}
/** La colonne « Enseignant ou autonomie » d'un jour, une fois ses horaires connus. Vide, l'activité suit l'emploi du temps ;
 *  sans la colonne (ancien fichier), ou si le texte n'est pas compris, ce que Glacis savait déjà est gardé.
 *  @param {CreneauLu[]} plan @param {string[]} incompris reçoit les textes qui n'ont pas été compris @returns {CreneauLu[]} */
function cjLireLesPresences(plan, incompris) {
  const lignes = plan.map(({ presence, ...activite }) => {
    if (presence === undefined) return activite;
    const enseignant = presence ? presenceDuTexte(presence, activite, niveauxClasse()) : {};
    if (!enseignant) incompris.push(`« ${presence} » (${activite.titre})`);
    return enseignant ? { ...activite, enseignant } : activite;
  });
  return partagerLesPresences(lignes);
}
/** Horaires manquants : complétés niveau par niveau (colonne « Niveau » : plusieurs activités au même moment).
 *  @param {Object<string, CreneauLu[]|{plan: CreneauLu[], complet?: boolean}>} jours les jours lus, complétés sur place
 *    (un jour sans activité valable est retiré) @param {string[]} [incompris] reçoit ce qui n'a pas été compris dans la
 *    colonne « Enseignant ou autonomie », lue une fois les horaires connus */
function cjCompleterHoraires(jours, incompris = []) {
  for (const [jour, listeJour] of Object.entries(jours)) {
    const premierNiveau = niveauxClasse()[0],
      /** @type {Object<string, CreneauLu[]>} */
      fils = {};
    /** @type {CreneauLu[]} */ (listeJour).forEach(creneau =>
      (fils[creneau.niveau && creneau.niveau !== premierNiveau ? creneau.niveau : ""] ||= []).push(creneau)
    );
    /** @type {CreneauLu[]} */
    const tout = [];
    for (const groupe of Object.values(fils)) tout.push(...cjHorairesDuGroupe(groupe, jour));
    tout.sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
    const plan = cjLireLesPresences(tout, incompris);
    if (!plan.length) delete jours[jour];
    else jours[jour] = plan.some(creneau => creneau.niveau) ? { plan, complet: true } : plan;
  }
}

export { cjCompleterSemaineType, cjCompleterHoraires };
