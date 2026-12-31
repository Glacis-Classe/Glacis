/* EMPLOI DU TEMPS ET SEMAINE (Préparer) :
   · (glisser une activité d'un jour à l'autre : dans la grille, edt-grille.js) ;
   · copier une journée vers d'autres jours (bouton ⧉ en haut de chaque jour de la grille) ;
   · le volume horaire (totaux ; la fenêtre « Volume horaire », la bande sous la grille et les horaires officiels :
     edt-horaires.js) ;
   · rattacher un rituel à une matière (« compte en Maths ») : la puce « → matière » (puce), réglée dans le panneau
     d'édition de la grille ;
   · emploi du temps : bouton « Volume horaire » de la semaine par matière (récréations non comptées ;
     une activité « en parallèle » n'est pas comptée deux fois ; en cours double, une colonne par niveau).
   Couche : fonctions (preparer/) ; emploie Annuler, le calendrier (lundiDe), les élèves et la journée (journee/deroule.js,
     edt-modele.js, cahier-journal.js : CJ) ; Préparer (joursType, lundi, rendre). La matière d'une activité (matiereDe)
     est dans journee/edt-modele.js.
   Données : lit l'emploi du temps (Store « edt ») et les jours préparés (planComplet) ; copie un jour par
     EdtDonnees.ecrireEdt ou CJ.enregistrerPlan.
   Accroches : aucune. */
import { ajouterJours, Calendrier, dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, JOURS, majuscule, minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { EMPLOI_DU_TEMPS } from "../journee/code-emploi-du-temps.js";
import { couleur } from "../journee/deroule.js";
import {
  assurerIdsCreneaux,
  creneaux,
  EdtDonnees,
  matiereDe,
  planComplet,
  planDuJour,
  typesActivites,
} from "../journee/edt-modele.js";
import { avecCetAutreContenu } from "../journee/seance-preparee.js";
import { Annuler } from "./annuler.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {{valeur: string, n: string, sous?: string}} OptionDeCopie un jour proposé à la copie */
/** @typedef {Object<string, Object<string, number>>} MinutesParMatiere les minutes de chaque matière, par niveau */

/** une case à cocher de la fenêtre de copie : le jour et sa précision @param {OptionDeCopie} option @returns {string} */
function caseDeJourHtml(option) {
  return html`<label class="caseACocher"><input type="checkbox" value="${option.valeur}"> <b>${option.n}</b> \
<span class="small">${option.sous || ""}</span></label>`;
}

/** une activité compte pour ce niveau : ni pause ni horaire manquant, pas « en parallèle » (∥ ne compte pas en plus, en
 *  cours double aussi), de ce niveau, ou de toute la classe sans activité propre du niveau dans la même plage
 *  @param {Creneau} creneau @param {Creneau[]} creneauxJour @param {string} n @returns {boolean} */
function compteDansLeNiveau(creneau, creneauxJour, n) {
  if (creneau.type === "pause" || !creneau.debut || !creneau.fin) return false;
  if (creneau.parallele || (n && creneau.niveau && creneau.niveau !== n)) return false;
  return !(
    n &&
    !creneau.niveau &&
    creneauxJour.some(
      autre =>
        autre !== creneau &&
        autre.niveau === n &&
        minutesDepuisMinuit(autre.debut) < minutesDepuisMinuit(creneau.fin) &&
        minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(autre.fin)
    )
  );
}

/** Copier une journée, rattacher un rituel à une matière, totaux du volume horaire de la semaine. */
const EdtSemaine = {
  /** ---------- copier une journée ----------
   *  @param {string} j le nom du jour de l'emploi du temps (« lundi »…) @returns {Promise<void>} */
  async copierType(j) {
    /* vers les jours de classe seulement (jours du calendrier ou déjà dans l'emploi du temps) : un mercredi sans classe n'y entre pas */
    const e = Store.get("edt"),
      src = e.jours?.[j] || [],
      joursClasse = Calendrier.data().joursClasse || [1, 2, 4, 5];
    const autres = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"].filter(
      nomJour => nomJour !== j && (e.jours?.[nomJour] || joursClasse.includes(JOURS.indexOf(nomJour)))
    );
    const choix = await this.choisir(
      `Copier le ${j}`,
      `Les activités du ${j} (horaires, matières, descriptions, documents joints) remplacent celles des jours cochés.`,
      autres.map((/** @type {string} */ autre) => ({
        valeur: autre,
        n: majuscule(autre),
        sous: e.jours?.[autre]?.length
          ? `${e.jours[autre].filter((/** @type {Creneau} */ creneau) => creneau.type !== "pause").length} activités remplacées`
          : "jour sans activité",
      }))
    );
    if (!choix?.length || !(await Code.exiger(EMPLOI_DU_TEMPS))) return;
    const message = `${majuscule(j)} copié vers : ${choix.join(", ")}.`;
    await Annuler.lot(
      message,
      async () => {
        assurerIdsCreneaux();
        const avant = EdtDonnees.avantChangement();
        const n = structuredClone(Store.get("edt"));
        n.jours = { ...(n.jours || {}) };
        const jourCopie = (n.jours[j] ||= structuredClone(src));
        choix.forEach((/** @type {string} */ cleJour) => (n.jours[cleJour] = structuredClone(jourCopie)));
        EdtDonnees.ecrireEdt(n);
        const figeage = await EdtDonnees.figer(avant, "emploi du temps suivi ce jour-là (avant sa modification)");
        Preparer.rendre();
        return figeage;
      },
      (/** @type {{ajd?: boolean}|undefined} */ figeage) =>
        message + (figeage?.ajd ? " La journée d'aujourd'hui, déjà commencée, garde son déroulé." : "")
    );
  },
  /** Copie la journée préparée de la date (ou l'emploi du temps de ce jour) vers d'autres jours de la semaine. @param {Date} date */
  async copierJour(date) {
    const src = planComplet(date) || [],
      lundi = Preparer.lundi || lundiDe(date),
      joursType = Object.keys(Store.get("edt").jours || {});
    const jours = [0, 1, 2, 3, 4, 5]
      .map(decalage => ajouterJours(lundi, decalage))
      .filter(
        dateSemaine =>
          texteDeLaDate(dateSemaine) !== texteDeLaDate(date) &&
          (creneaux(dateSemaine)?.length ||
            (joursType.includes(JOURS[dateSemaine.getDay()]) && dateSemaine.getDay() > 0))
      );
    const choix = await this.choisir(
      `Copier ${dateTexte(date)}`,
      "La journée (activités, contenus, matériel, documents joints) remplace ce qui est prévu les jours cochés. L'emploi du temps n'est pas modifié.",
      jours.map(donneesJour => ({
        valeur: texteDeLaDate(donneesJour),
        n: majuscule(dateTexte(donneesJour)),
        sous: planDuJour(donneesJour) ? "journée déjà préparée : remplacée" : "d'après l'emploi du temps",
      })),
      true
    );
    if (!choix?.length) return;
    const message = `Journée copiée vers : ${choix.map((/** @type {string} */ cleJour) => dateTexte(dateDuTexte(cleJour))).join(", ")}.`;
    await Annuler.lot(
      message,
      () => {
        for (const k of choix) CahierJournal.enregistrerPlan(dateDuTexte(k), structuredClone(src), true);
      },
      message
    );
    Preparer.rendre();
  },
  /** petite fenêtre : jours à cocher (et une autre date, pour la semaine)
   *  @param {string} titre @param {string} aide @param {OptionDeCopie[]} options @param {boolean} [avecDate] @returns {Promise<string[]|null>} */
  choisir(titre, aide, options, avecDate) {
    return Dialogue.ouvrir(
      html`<h3>${titre}</h3><p class="small">${aide}</p>\
<div class="semaineTotauxChoix">${options.length ? options.map(caseDeJourHtml) : html`<p class="small">Aucun autre jour de classe cette semaine.</p>`}
      ${avecDate ? html`<label>Autre date <input type="date" id="semaineAutreDate"></label>` : ""}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Copier</button></div>`,
      (/** @type {ElementDePage} */ dialogue, /** @type {(valeur: string[]|null) => void} */ fermer) => {
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () => {
          const coches = [
              .../** @type {NodeListOf<HTMLInputElement>} */ (
                dialogue.querySelectorAll("input[type=checkbox]:checked")
              ),
            ].map(coche => coche.value),
            dateChoisie = $("#semaineAutreDate", dialogue)?.value;
          if (dateChoisie && !coches.includes(dateChoisie)) coches.push(dateChoisie);
          if (!coches.length) return toast("Cochez au moins un jour.", "warn");
          fermer(coches);
        };
      }
    );
  },
  /** ---------- rattacher un rituel à une matière ---------- */
  matieres() {
    return Object.entries(typesActivites()).filter(([cle]) => !["pause", "rituel"].includes(cle));
  },
  /** La puce « → matière » d'un rituel rattaché. @param {{type: string, compte?: string}} creneau @returns {string} */
  puce(creneau) {
    if (creneau.type !== "rituel") return "";
    const k = creneau.compte && typesActivites()[creneau.compte] ? creneau.compte : "";
    return html`<span class="semaineCompteur${k ? "" : " vide"}" data-element-semaine="cpt" title="Matière à laquelle ce \
rituel est rattaché (volume horaire) : cliquer sur le rituel pour la \
choisir"${k ? html` style="--c:${couleur(k)}"` : ""}>${k ? html`→ ${typesActivites()[k].nom}` : "→ matière ?"}</span>`;
  },
  /** ---------- volume horaire de la semaine ---------- */
  /** la matière d'une activité : journee/edt-modele.js (matiereDe), que la sonde de l'emploi du temps emploie aussi
   *  @param {Creneau} creneau @returns {string} */
  matiereDe(creneau) {
    return matiereDe(creneau);
  },
  /** Les minutes par matière et par niveau (cours double : un niveau par colonne ; sinon « » pour la classe).
   *  @param {Creneau[][]} jours les activités de chaque jour @returns {{niveaux: string[], T: MinutesParMatiere}} */
  totaux(jours) {
    const niveau = coursDouble() ? niveauxClasse() : [""],
      totaux = /** @type {Object<string, Object<string, number>>} */ ({});
    for (const creneauxJour of jours) {
      for (const unNiveau of niveau) {
        /* activités qui concernent ce niveau ; dans une même plage, une activité « en parallèle » ne compte pas en plus */
        for (const creneau of creneauxJour) {
          if (!compteDansLeNiveau(creneau, creneauxJour, unNiveau)) continue;
          const minutes = Math.max(0, minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut)),
            ajout = (/** @type {Creneau} */ x, /** @type {number} */ quantite) => {
              const k = this.matiereDe(x);
              (totaux[k] ||= {})[unNiveau] = (totaux[k][unNiveau] || 0) + quantite;
            };
          /* semaines A et B (option) : une activité qui change en semaine B compte pour moitié dans chacune de ses matières */
          if (creneau.enSemaineB && Store.get("edt").alternance?.actif) {
            ajout(creneau, minutes / 2);
            ajout(avecCetAutreContenu(creneau, creneau.enSemaineB), minutes / 2);
          } else ajout(creneau, minutes);
        }
      }
    }
    return { niveaux: niveau, T: totaux };
  },
  /** Une durée lisible (« 1 h 05 », « 40 min »). @param {number} minutes minutes @returns {string} */
  duree(minutes) {
    const h = Math.floor(minutes / 60),
      reste = Math.round(minutes % 60);
    if (!minutes) return "—";
    let texteReste = "";
    if (reste) texteReste = (h ? " " : "") + String(reste).padStart(h ? 2 : 1, "0") + (h ? "" : " min");
    return `${h ? h + " h" : ""}${texteReste}`;
  },
  /** Le total de la semaine, par niveau (« CP 24 h · CE1 23 h 30 »). @param {Creneau[][]} jours @returns {string} */
  total(jours) {
    const { niveaux: niveau, T: totaux } = this.totaux(jours);
    return niveau
      .map(
        niveau =>
          (niveau ? niveau + " " : "") +
          this.duree(
            Object.entries(totaux)
              .filter(([cle]) => cle !== "pause")
              .reduce((somme, [, valeur]) => somme + (valeur[niveau] || 0), 0)
          )
      )
      .join(" · ");
  },
  /** une ligne du tableau des totaux : la matière, puis la durée et sa barre pour chaque niveau
   *  @param {string} cle @param {string[]} niveaux @param {MinutesParMatiere} totaux @param {number} max @returns {string} */
  ligneDeMatiereHtml(cle, niveaux, totaux, max) {
    return html`<tr data-matiere-semaine="${cle}"><td>\
<span class="pictoActivite" style="background:${couleur(cle)}">${svg(typesActivites()[cle]?.icone || "etoile")}</span>\
${cle === "rituel" ? "Rituels non rattachés" : typesActivites()[cle]?.nom || majuscule(cle)}</td>${niveaux.map(
      niveau =>
        html`<td><span class="semaineBarre" style="--w:${(((totaux[cle][niveau] || 0) / max) * 100).toFixed(1)}%;--c:${couleur(cle)}"></span>\
<b>${this.duree(totaux[cle][niveau] || 0)}</b></td>`
    )}</tr>`;
  },
  /** Le tableau des totaux par matière (fenêtre « Volume horaire »). @param {Creneau[][]} jours @returns {string} */
  htmlTotaux(jours) {
    const { niveaux: niveau, T: totaux } = this.totaux(jours),
      ordre = [
        ...Object.keys(typesActivites()).filter(cle => cle !== "pause" && totaux[cle]),
        ...Object.keys(totaux).filter(cle => !typesActivites()[cle]),
      ];
    const total = (/** @type {string} */ n) => ordre.reduce((somme, cle) => somme + (totaux[cle][n] || 0), 0),
      max = Math.max(1, ...ordre.flatMap(cle => niveau.map(niveau => totaux[cle][niveau] || 0)));
    return html`<div class="semaineTotaux" id="semaineTotauxZone"><table class="semaineTotauxTableau"><thead><tr><th>Matière</th>\
${niveau.map(niveau => html`<th>${niveau || "Classe"}</th>`)}</tr></thead><tbody>
      ${
        ordre.length
          ? ordre.map(cle => this.ligneDeMatiereHtml(cle, niveau, totaux, max))
          : html`<tr><td colspan="${niveau.length + 1}" class="small">Aucune activité dans l'emploi du temps.</td></tr>`
      }
      </tbody><tfoot><tr><td>Total</td>${niveau.map(niveau => html`<td><b>${this.duree(total(niveau))}</b></td>`)}</tr></tfoot></table></div>`;
  },
  /** L'écart d'un domaine à sa cible : temps prévu, différence, et « juste » si elle est de moins de 10 minutes.
   *  @param {{imp: Object<string, number>}} calcul @param {string} domaine @param {number} cible minutes */
  ecartDuDomaine(calcul, domaine, cible) {
    const valeur = calcul.imp[domaine] || 0,
      ecart = valeur - cible;
    return { valeur, ecart, conforme: Math.abs(ecart) < 10 };
  },
  /** Le total des cibles d'un niveau et l'écart de toute la semaine (récréations comprises) à ce total.
   *  @param {{cibles: Object<string, number>, total: number, recre: number}} calcul */
  totauxDeComparaison(calcul) {
    const totalCibles = Object.values(calcul.cibles).reduce((premier, second) => premier + second, 0),
      ecartTotal = calcul.total + calcul.recre - totalCibles;
    return { totalCibles, ecartTotal, conforme: Math.abs(ecartTotal) < 10 };
  },
  /** Règle la cible d'un domaine d'un niveau (tableau modifié en place) ; égale à l'officielle, elle est retirée.
   *  @param {Object<string, Object<string, number>>} cibles @param {string} niveau @param {string} domaine @param {number} minutes @param {number} officiel */
  reglerCible(cibles, niveau, domaine, minutes, officiel) {
    cibles[niveau] = { ...(cibles[niveau] || {}) };
    if (minutes === officiel) delete cibles[niveau][domaine];
    else cibles[niveau][domaine] = minutes;
    if (!Object.keys(cibles[niveau]).length) delete cibles[niveau];
  },
};

export { EdtSemaine };
