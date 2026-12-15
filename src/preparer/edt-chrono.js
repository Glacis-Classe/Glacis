/* CALQUE DE CHRONOBIOLOGIE de l'emploi du temps. Option, désactivée par défaut
   (prefs.edtChrono) ; s'allume dans Préparer › Emploi du temps (bande sous la grille) et › La semaine (en-tête).
   · une jauge de la vigilance des élèves le long de chaque jour (Préparer, grille horaire), par demi-heure : forte, moyenne,
     faible ; dans « Le jour », une pastille devant l'heure de chaque activité ; une légende avec ce qu'il vaut mieux placer
     à chaque moment ;
   · le profil suit l'âge moyen des élèves de la classe (niveau de chaque élève inscrit, sinon les niveaux de la classe) :
     grande section (profil encore en place), CP-CE1, CE2-CM1, CM2 ;
   · repères : formation « Développer la fluidité numérique », DSDEN de la Moselle, 16 novembre 2026 (vigilance par
     demi-heure de 9 h à 16 h 30) ; Académie nationale de médecine, Touitou et Bégué, 2010 (arrivée fatiguée à 8 h 30, pic
     vers 10-11 h, creux du début d'après-midi, remontée vers 15-16 h) ; Testu (profil « classique » qui se met en place
     pendant les premières années d'école, creux de l'après-midi moins marqué vers 8-10 ans, remontée plus forte en CM2 ;
     lundi le moins bon jour, jeudi et vendredi matin les meilleurs). Ce sont des moyennes : chaque classe, chaque élève a
     son propre rythme. Aucune directive officielle n'impose d'horaire par discipline.
   Couche : fonctions (preparer/) ; emploie le calendrier (dIso) et les élèves (inscritsAuj, niveauxClasse) ; la grille,
     la bande des horaires, Ma journée et « Le jour » (apres-classe.js) l'emploient.
   Données : lit les élèves (Store « eleves ») ; lit et écrit reglages/preferences.json, section « edtChrono » (par Prefs).
   Accroches : aucune. */
import { $, esc } from "../coeur/page.js";
import { heureTexte, JOURS, maintenant, minutesDepuisMinuit } from "../coeur/temps.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { dateDuTexte } from "../calendrier/calendrier.js";
import { inscritsAuj, niveauxClasse } from "../eleves/eleves-et-appel.js";

/* ce que le jour de la semaine ajoute à la vigilance, le matin ou l'après-midi (0 pour un jour sans repère) */
function modulationDuJour(donnees, minutes) {
  if (!donnees) return 0;
  return minutes < 720 ? donnees.matin : donnees.apresMidi;
}

/** Calque de chronobiologie de l'emploi du temps : profil de vigilance selon l'âge des élèves, jauges, pastilles, légende. */
const EdtChrono = {
  AGES: { PS: 3.5, MS: 4.5, GS: 5.5, CP: 6.5, CE1: 7.5, CE2: 8.5, CM1: 9.5, CM2: 10.5 },
  /* vigilance (1 faible, 2 moyenne, 3 forte) au début de chaque demi-heure, de 8 h à 17 h 30 */
  PROFILS: {
    gs: {
      nom: "grande section (5-6 ans)",
      sur: false,
      valeurs: {
        480: 1,
        510: 1,
        540: 1.5,
        570: 2,
        600: 2.5,
        630: 3,
        660: 2.5,
        690: 1.5,
        720: 1,
        750: 1,
        780: 1,
        810: 1,
        840: 1,
        870: 1.5,
        900: 2,
        930: 2,
        960: 1.5,
        990: 1.5,
        1020: 1.5,
        1050: 1.5,
      },
    },
    cp: {
      nom: "CP-CE1 (6-8 ans)",
      sur: true,
      valeurs: {
        480: 1,
        510: 1,
        540: 1,
        570: 2.5,
        600: 3,
        630: 3,
        660: 2.5,
        690: 1,
        720: 1,
        750: 1,
        780: 1,
        810: 1,
        840: 1,
        870: 2,
        900: 3,
        930: 3,
        960: 3,
        990: 2,
        1020: 2,
        1050: 2,
      },
    },
    ce: {
      nom: "CE2-CM1 (8-10 ans)",
      sur: true,
      valeurs: {
        480: 1,
        510: 1,
        540: 1.5,
        570: 2.5,
        600: 3,
        630: 3,
        660: 2.5,
        690: 1.5,
        720: 1.5,
        750: 1.5,
        780: 1.5,
        810: 1.5,
        840: 1.5,
        870: 2.5,
        900: 3,
        930: 3,
        960: 3,
        990: 2,
        1020: 2,
        1050: 2,
      },
    },
    cm: {
      nom: "CM2 (10-11 ans)",
      sur: true,
      valeurs: {
        480: 1,
        510: 1,
        540: 1.5,
        570: 2.5,
        600: 3,
        630: 3,
        660: 2.5,
        690: 1.5,
        720: 2,
        750: 2,
        780: 2,
        810: 2,
        840: 2,
        870: 2.5,
        900: 3,
        930: 3,
        960: 3,
        990: 3,
        1020: 2.5,
        1050: 2.5,
      },
    },
  },
  /* ce qui convient le mieux à chaque niveau de vigilance (diapositive « opérations cognitives » de la formation, trame
     de Sue et Caccia, 2005) */
  NIVEAUX: {
    3: { nom: "forte", conseil: "découvrir une notion nouvelle, chercher, résoudre des problèmes, produire" },
    2: { nom: "moyenne", conseil: "s'entraîner, appliquer, représenter, verbaliser" },
    1: {
      nom: "faible",
      conseil: "réemployer, rituels courts, activités peu exigeantes (graphisme, arts, lecture offerte), mise en route",
    },
  },
  /* lundi, désynchronisé par le week-end ; mardi matin un peu aussi ; jeudi après-midi et vendredi matin les meilleurs ;
     vendredi après-midi, la fatigue de la semaine */
  JOURS: {
    1: { matin: -0.5, apresMidi: -0.5, txt: "lundi : la coupure du week-end désynchronise, plutôt du réemploi" },
    2: { matin: -0.25, apresMidi: 0, txt: "mardi matin : encore un peu désynchronisé" },
    4: { matin: 0, apresMidi: 0.25, txt: "jeudi après-midi : un des meilleurs moments de la semaine" },
    5: { matin: 0.25, apresMidi: -0.25, txt: "vendredi : le matin parmi les meilleurs, la fatigue l'après-midi" },
  },
  /** Le calque est-il allumé (prefs.edtChrono) ? @returns {boolean} */
  actif() {
    return !!Prefs.lire().edtChrono;
  },
  basculer() {
    Prefs.ecrire({ edtChrono: !this.actif() });
  },
  /* l'âge moyen des élèves de la classe : le niveau de chaque élève inscrit (cours double), sinon les niveaux de la classe */
  ageMoyen() {
    const niveaux = niveauxClasse(),
      parEleve = Store.get("eleves").niveau || {};
    let noms = [];
    try {
      noms = inscritsAuj();
    } catch (e) {
      noms = [];
    }
    const ages = (noms.length ? noms.map(nom => parEleve[nom] || niveaux[0]) : niveaux)
      .map(valeur => this.AGES[valeur])
      .filter(Boolean);
    return ages.length ? ages.reduce((somme, age) => somme + age, 0) / ages.length : this.AGES.CP;
  },
  /* le profil de vigilance d'après l'âge moyen de la classe : GS, CP, CE ou CM */
  cleProfil() {
    const age = this.ageMoyen();
    if (age < 6) return "gs";
    if (age < 8) return "cp";
    return age < 10 ? "ce" : "cm";
  },
  profil() {
    return this.PROFILS[this.cleProfil()];
  },
  /* le numéro du jour (0 dimanche … 6 samedi) d'une colonne : « lundi » (emploi du temps) ou une date (semaine) */
  jourDe(cle) {
    const k = String(cle || "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(k)) return dateDuTexte(k).getDay();
    const i = JOURS.indexOf(k);
    return i >= 0 ? i : null;
  },
  /* la vigilance (1 à 3, demi-points) à la minute m, un jour donné */
  valeur(minutes, jour) {
    const valeurs = this.profil().valeurs,
      tailleCase = Math.max(480, Math.min(1050, Math.floor(minutes / 30) * 30));
    const donnees = this.JOURS[jour],
      mod = modulationDuJour(donnees, minutes);
    return Math.max(0.5, Math.min(3, valeurs[tailleCase] + mod));
  },
  /* le degré de vigilance (1 faible, 2 moyen, 3 fort) à la minute donnée, un jour donné */
  niveau(minutes, jour) {
    const x = this.valeur(minutes, jour);
    if (x >= 2.5) return 3;
    return x <= 1.25 ? 1 : 2;
  },
  /** Le titre de la case, selon le moment de la journée et le jour. */
  titre(minutes, jour) {
    const n = this.niveau(minutes, jour),
      niveau = this.NIVEAUX[n],
      donnees = this.JOURS[jour];
    return (
      `${heureTexte(minutes)} : vigilance ${niveau.nom} · ${niveau.conseil}` +
      `${modulationDuJour(donnees, minutes) ? ` · ${donnees.txt}` : ""}`
    );
  },
  /** la jauge d'une colonne de la grille horaire (preparer/edt-grille.js) : une barre par demi-heure, hors pause méridienne */
  jauge(mise, cle) {
    const jour = this.jourDe(cle),
      morceaux = [];
    for (let debut = Math.floor(mise.debut / 30) * 30; debut < mise.fin; debut += 30) {
      const debutTranche = Math.max(debut, mise.debut),
        finTranche = Math.min(debut + 30, mise.fin);
      if (
        finTranche <= debutTranche ||
        mise.bandes.some(bande => bande.midi && debutTranche >= bande.debut && finTranche <= bande.fin)
      )
        continue;
      const n = this.niveau(debutTranche, jour),
        dern = morceaux.at(-1);
      if (dern && dern.n === n && dern.fin === debutTranche) {
        dern.fin = finTranche;
        dern.titres.push(this.titre(debutTranche, jour));
      } else morceaux.push({ debut: debutTranche, fin: finTranche, n, titres: [this.titre(debutTranche, jour)] });
    }
    return `<div class="egChr" aria-hidden="true">${morceaux
      .map(
        morceau =>
          `<i class="edtChronoDegre${morceau.n}" style="top:${mise.y(morceau.debut) + 1}px;` +
          `height:${Math.max(2, mise.y(morceau.fin) - mise.y(morceau.debut) - 2)}px" title="${esc(morceau.titres.join("\n"))}"></i>`
      )
      .join("")}</div>`;
  },
  /** la pastille d'une activité dans « Le jour » (apres-classe.js) : la vigilance à son début */
  pastille(creneau, dateJour) {
    if (!this.actif() || !creneau?.debut || creneau.type === "pause") return "";
    const minutes = minutesDepuisMinuit(creneau.debut),
      j = dateJour instanceof Date ? dateJour.getDay() : this.jourDe(dateJour);
    return `<i class="edtChronoPastille edtChronoDegre${this.niveau(minutes, j)}" title="${esc(this.titre(minutes, j))}"></i>`;
  },
  /* périodes de l'année plus fatigantes (formation, Académie de médecine) : l'automne, la fin de l'hiver */
  periodeDifficile(date = maintenant()) {
    const x = (date.getMonth() + 1) * 100 + date.getDate();
    return (x >= 1015 && x <= 1220) || (x >= 215 && x <= 310);
  },
  /** Le bouton qui allume ou éteint le calque. @returns {string} */
  bouton() {
    const actif = this.actif();
    const aideHtml = actif
      ? "Masquer la vigilance des élèves"
      : "Afficher la vigilance des élèves au fil de la journée (chronobiologie), selon l'âge moyen de la classe";
    return `<button class="btn mini${actif ? " on" : ""}" data-chr aria-pressed="${actif}" title="${aideHtml}">${svg("soleil")} Chronobiologie</button>`;
  },
  /* un degré de vigilance dans la légende : pastille, nom, conseil */
  degreDeLaLegendeHtml(degre) {
    return (
      `<span class="ehChrN" title="${esc(this.NIVEAUX[degre].conseil)}"><i class="edtChronoPastille edtChronoDegre${degre}"></i>` +
      `<b>${esc(this.NIVEAUX[degre].nom)}</b> <span class="small">${esc(this.NIVEAUX[degre].conseil.split(",")[0])}</span></span>`
    );
  },
  /* l'avertissement des périodes fatigantes de l'année (rien le reste du temps) */
  periodeFatiganteHtml() {
    if (!this.periodeDifficile()) return "";
    return (
      `<span class="small ehChrA" title="L'automne et la fin de l'hiver (fin février, début mars) sont les périodes les plus ` +
      `fatigantes de l'année">Période fatigante de l'année : alléger les nouveautés</span>`
    );
  },
  /** La légende du calque (ce qu'il vaut mieux placer à chaque moment), vide s'il est éteint. @returns {string} */
  legende() {
    if (!this.actif()) return "";
    const profil = this.profil();
    return (
      `<div class="ehChr" id="edtChronoBande">` +
      `<span class="ehChrT">Vigilance des élèves <span class="small">· repères ${esc(profil.nom)}${profil.sur ? "" : ", profil encore en place à cet âge"}</span></span>
      ${[3, 2, 1].map(degre => this.degreDeLaLegendeHtml(degre)).join("")}
      ${this.periodeFatiganteHtml()}
      <button class="btn mini" data-chr-aide title="D'où viennent ces repères ?">${svg("aide")}</button></div>`
    );
  },
  /** Le texte d'aide sur la fatigue de la journée. */
  aide() {
    const profilJour = this.profil(),
      age = this.ageMoyen();
    Dialogue.ouvrir(
      `<h3>Chronobiologie : la vigilance des élèves</h3>
      <p>La jauge le long de chaque jour montre la vigilance moyenne des élèves, par demi-heure, pour des ` +
        `enfants de ${esc(profilJour.nom)} (âge moyen de la classe ` +
        `: ${String(Math.round(age * 10) / 10).replace(".", ",")} ans). Survoler ` +
        `la jauge donne le conseil du moment.</p>
      <ul><li><b>Forte</b> (fin de matinée, milieu d'après-midi) : ${esc(this.NIVEAUX[3].conseil)}.</li><li>` +
        `<b>Moyenne</b> : ${esc(this.NIVEAUX[2].conseil)}.</li><li>` +
        `<b>Faible</b> (arrivée, avant le repas, début d'après-midi) : ${esc(this.NIVEAUX[1].conseil)}.</li></ul>
      <p><b>Sur la semaine</b> : le lundi est le moins bon jour (coupure du week-end), le jeudi après-midi et ` +
        `le vendredi matin les meilleurs. <b>Sur l'année</b> : l'automne et la ` +
        `fin de l'hiver sont les plus fatigants.</p>
      <p class="small">Repères : formation de la DSDEN de la Moselle (16 novembre 2026) ; Académie nationale ` +
        `de médecine, <i>Aménagement du temps scolaire et santé de l'enfant</i> (Touitou et Bégué, 2010) ; travaux de ` +
        `F. Testu sur les rythmes de l'enfant. Le profil change avec l'âge : il se met en place en grande section et ` +
        `au CP, le creux du début d'après-midi s'atténue vers 8-10 ans, la remontée de fin d'après-midi est plus forte ` +
        `en CM2. Ce sont des moyennes : chaque classe, chaque élève a son rythme, et aucune directive ` +
        `officielle n'impose d'horaire par discipline.</p>
      <div class="boutonsDialogue"><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = () => fermer();
      }
    );
  },
  /** Branche le bouton et la légende dans z ; relancer redessine. @param {HTMLElement} z @param {function(): void} relancer */
  brancher(zone, relancer) {
    zone.querySelectorAll("[data-chr]").forEach(bouton =>
      bouton.addEventListener("click", () => {
        this.basculer();
        relancer();
      })
    );
    zone.querySelectorAll("[data-chr-aide]").forEach(bouton => bouton.addEventListener("click", () => this.aide()));
  },
};

export { EdtChrono };
