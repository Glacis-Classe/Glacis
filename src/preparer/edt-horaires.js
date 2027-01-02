/* VOLUME HORAIRE ET HORAIRES OFFICIELS (décision D4 du 11 novembre 2026 :
   l'écart aux horaires officiels ne s'affiche qu'à la demande)
   · grilles officielles (durées hebdomadaires moyennes, en minutes), selon le niveau et l'année scolaire :
     - cycle 2, arrêté du 9 novembre 2015 : CE1 et CE2 jusqu'en 2026-2027, CP jusqu'en 2025-2026 ;
     - cycle 2, arrêté du 12 juin 2026 (JO du 11 juillet 2026) : CP dès la rentrée 2026, CE1 et CE2 à la rentrée 2027
       (« questionner le monde » est remplacé par sciences et technologie, et histoire, géographie, EMC) ;
     - cycle 3 (CM1, CM2), arrêté du 9 novembre 2015 ; maternelle (GS) : 24 h sans répartition par domaine ;
   · les récréations sont comprises dans les 24 heures et s'imputent de manière équilibrée sur tous les domaines
     (article 4 de l'arrêté de 2015) : chaque domaine reçoit une part des récréations à la mesure de son temps ;
   · matière → domaine : français, maths, anglais (langues vivantes), EPS, arts et musique (enseignements artistiques),
     questionner le monde et EMC ; un rituel compte dans la matière à laquelle il est rattaché ; une matière créée dans
     l'appli, d'après son nom (« Piscine » : EPS) ;
   · QUESTIONNER LE MONDE dans les grilles qui le partagent : le choix fait sur l'activité (s.domaine : « sci »,
     « hge » ou « moitie », panneau de l'activité) prime ; sinon son titre (« sciences », « le vivant », « la matière »,
     « les objets »… : sciences ; « histoire », « géographie », « l'espace », « le temps », « EMC »… : histoire-géographie) ;
     puis le nom de sa matière ; sinon son pictogramme (loupe : sciences) ; sinon la moitié dans chacun
     (avant : tout en histoire-géographie dès que le pictogramme n'était pas la loupe) ;
   · une activité « en parallèle » (∥) ne compte jamais en plus de celle de la classe, en cours double aussi ;
   · cibles modifiables (edt.cibles = {niveau: {domaine: minutes}}) ; par défaut, la grille officielle ;
   · la bande sous la grille de Préparer › Emploi du temps : le volume par matière, et, à la demande seulement
     (« Horaires officiels », prefs.edtEcart, faux par défaut), l'écart par domaine et par niveau.
   · la fenêtre « Volume horaire de la semaine » (bouton « Total ») : les totaux par matière, et la comparaison aux
     horaires officiels à la demande.
   Couche : fonctions (preparer/) ; emploie la semaine (totaux, durées), le calque de chronobiologie, le calendrier, les
     élèves et la journée (journee/deroule.js : couleur ; edt-modele.js) ; Préparer (Preparer.joursType).
   Données : lit l'emploi du temps (Store « edt » : jours, cibles) ; écrit les cibles par EdtDonnees.ecrireEdt ; lit et
     écrit reglages/preferences.json, section « edtEcart » (par Prefs).
   Accroches : aucune. */
import { Code } from "../coeur/code-protection.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { EMPLOI_DU_TEMPS } from "../journee/code-emploi-du-temps.js";
import { couleur } from "../journee/deroule.js";
import { EdtDonnees, typeDeBase, typesActivites } from "../journee/edt-modele.js";
import { anneeDeLaRentree, HISTOIRE_GEOGRAPHIE, SCIENCES } from "../journee/matieres-des-programmes.js";
import { iconeDAvant } from "../journee/pictogramme-du-creneau.js";
import { avecCetAutreContenu } from "../journee/seance-preparee.js";
import { Annuler } from "./annuler.js";
import { EdtChrono } from "./edt-chrono.js";
import { EdtSemaine } from "./edt-semaine.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {Object<string, number>} MinutesParDomaine */
/** Les minutes comptées au fil des activités : par domaine, hors domaines, parts partagées, récréations, total.
 *  @typedef {{par: MinutesParDomaine, sans: MinutesParDomaine, partages: MinutesParDomaine, recre: number, total: number}} Cumul */
/** Ce que compter une activité doit savoir : le niveau, sa grille, le cours double, les semaines A et B.
 *  @typedef {{niveau: string, cibles: string|null, double: boolean, alternance: boolean}} ContexteDeComptage */
/** Le temps de chaque domaine pour un niveau (récréations comprises) et les cibles.
 *  @typedef {{grille: string|null, par: MinutesParDomaine, imp: MinutesParDomaine, sans: MinutesParDomaine, partages: MinutesParDomaine,
 *    recre: number, total: number, cibles: MinutesParDomaine|null}} CalculDeNiveau */

/** une activité hors pause compte pour ce niveau : pas « en parallèle », de ce niveau, ou (cours double) de toute la
 *  classe sans activité propre du niveau dans la même plage
 *  @param {Creneau} creneau @param {Creneau[]} creneauxJour @param {string} niveau @param {boolean} double @returns {boolean} */
function activiteDuNiveau(creneau, creneauxJour, niveau, double) {
  if (creneau.parallele || (double && creneau.niveau && creneau.niveau !== niveau)) return false;
  return !(
    double &&
    !creneau.niveau &&
    creneauxJour.some(
      autre =>
        autre !== creneau &&
        autre.niveau === niveau &&
        minutesDepuisMinuit(autre.debut) < minutesDepuisMinuit(creneau.fin) &&
        minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(autre.fin)
    )
  );
}

/** une matière de la bande sous la grille : pastille, nom et durée (rien si elle n'a pas de temps) @param {string} cle @param {number} minutes @returns {string} */
function matiereDeLaBandeHtml(cle, minutes) {
  if (!minutes) return "";
  return html`<span class="horairesMatiere" style="--c:${couleur(cle)}" title="${cle === "rituel" ? "Rituels non rattachés" : typesActivites()[cle]?.nom || cle}">\
${svg(typesActivites()[cle]?.icone || "etoile")}<b>${cle === "rituel" ? "Rituels" : typesActivites()[cle]?.nom || cle}</b> \
${EdtSemaine.duree(minutes)}</span>`;
}

/** les matières sans domaine officiel, avec leur durée (rien s'il n'y en a pas) @param {CalculDeNiveau} calcul @returns {string} */
function horsDomainesHtml(calcul) {
  if (!Object.keys(calcul.sans).length) return "";
  return html`<tr class="horairesSansDomaine"><td>Hors domaines</td><td colspan="4" class="small">${Object.entries(
    calcul.sans
  )
    .map(
      ([texte, minutes]) =>
        `${texte === "rituel" ? "rituels non rattachés" : typesActivites()[texte]?.nom || texte} ${EdtSemaine.duree(Math.round(minutes))}`
    )
    .join(" · ")}</td></tr>`;
}

/** « Questionner le monde » sans domaine précisé : comment il est compté (rien s'il n'y en a pas) @param {CalculDeNiveau} calcul @returns {string} */
function partageDuQuestionnerHtml(calcul) {
  if (!Object.keys(calcul.partages).length) return "";
  return html`<p class="small horairesRemarque">« Questionner le monde » sans domaine précisé compte pour moitié en sciences et pour moitié en \
histoire, géographie, EMC (${EdtSemaine.duree(Math.round(calcul.partages.sci || 0))} de chaque côté). Pour le \
préciser : cliquer sur l'activité dans l'emploi du temps, puis « Compte en ».</p>`;
}

/** Le domaine des deux matières qui ont remplacé « Questionner le monde ». @type {Record<string, string>} */
const DOMAINE_DE_LA_MATIERE = { [SCIENCES]: "sci", [HISTOIRE_GEOGRAPHIE]: "hge" };

/** Volume horaire et horaires officiels : grilles par niveau, bande sous la grille, fenêtre « Volume horaire ». */
const EdtHoraires = {
  /** @type {Object<string, string>} */
  DOMAINES: {
    fr: "Français",
    ma: "Mathématiques",
    lv: "Langues vivantes",
    eps: "EPS",
    art: "Enseignements artistiques",
    qlm: "Questionner le monde, EMC",
    sci: "Sciences et technologie",
    hge: "Histoire, géographie, EMC",
  },
  /** @type {Object<string, string>} */
  COURT: {
    fr: "Français",
    ma: "Maths",
    lv: "Langues",
    eps: "EPS",
    art: "Arts",
    qlm: "QLM, EMC",
    sci: "Sciences",
    hge: "Hist.-géo, EMC",
  },
  /** @type {Object<string, {nom: string, h: MinutesParDomaine}>} */
  GRILLES: {
    c2_2015: {
      nom: "cycle 2, arrêté du 9 novembre 2015",
      h: { fr: 600, ma: 300, lv: 90, eps: 180, art: 120, qlm: 150 },
    },
    c2_2026: {
      nom: "cycle 2, arrêté du 12 juin 2026",
      h: { fr: 600, ma: 300, lv: 90, eps: 180, sci: 70, art: 120, hge: 80 },
    },
    c3: {
      nom: "cycle 3, arrêté du 9 novembre 2015",
      h: { fr: 480, ma: 300, lv: 90, eps: 180, sci: 120, art: 120, hge: 150 },
    },
  },
  /** Les écarts aux horaires officiels sont-ils demandés ? @returns {boolean} */
  ecart() {
    return !!Prefs.lire().edtEcart;
  },
  /** l'année de la rentrée (2026 pour 2026-2027) @returns {number} */
  annee() {
    return anneeDeLaRentree();
  },
  /** La grille d'horaires voulue pour un niveau (heures par domaine). @param {string} niveau @param {number} [annee] @returns {string|null} */
  grille(niveau, annee) {
    annee ??= this.annee();
    if (niveau === "CP") return annee >= 2026 ? "c2_2026" : "c2_2015";
    if (niveau === "CE1" || niveau === "CE2") return annee >= 2027 ? "c2_2026" : "c2_2015";
    if (niveau === "CM1" || niveau === "CM2") return "c3";
    return null;
  },
  /** Les heures visées pour un niveau. @param {string} niveau @returns {MinutesParDomaine|null} */
  cibles(niveau) {
    const cibles = this.grille(niveau);
    if (!cibles) return null;
    return { ...this.GRILLES[cibles].h, ...(Store.get("edt").cibles?.[niveau] || {}) };
  },
  /* questionner le monde partagé entre sciences et histoire-géographie : « sci », « hge » ou « moitie » (voir l'en-tête) */
  SCI: /scien|vivant|matiere|objets?\b|technolog|experien|plantes?\b|animaux|animal|corps|sante|electri|meteo|\beau\b|\bair\b|aimant|machine|vegetal/,
  HGE: /histoire|geograph|espace|\btemps\b|\bemc\b|civique|morale|carte|paysage|frise|epoque|autrefois|patrimoine|citoyen/,
  /** La part de « Questionner le monde » dans une activité.
   *  @param {Creneau|undefined} x @param {string} [nomType] @returns {string} */
  partQlm(x, nomType = "") {
    if (["sci", "hge", "moitie"].includes(/** @type {string} */ (x?.domaine)))
      return /** @type {string} */ (x?.domaine);
    const textes = [x?.titre || "", nomType];
    let desDeuxCotes = false;
    for (const texte of textes.map(texteDeRecherche)) {
      const estScience = this.SCI.test(texte),
        estHistGeo = this.HGE.test(texte);
      if (estScience !== estHistGeo) return estScience ? "sci" : "hge";
      desDeuxCotes ||= estScience;
    }
    const estALaLoupe =
      x?.icone === "loupe" || (!desDeuxCotes && textes.some(texte => iconeDAvant(texte)?.icone === "loupe"));
    return estALaLoupe ? "sci" : "moitie";
  },
  /** les domaines d'une activité x (matière t) dans la grille g : {domaine: part} ; null hors domaines
   *  @param {string} typeTexte @param {Creneau|undefined} x @param {string|null} cibles @returns {Object<string, number>|null} */
  parts(typeTexte, x, cibles) {
    const type = typeDeBase(typeTexte);
    const h = this.GRILLES[/** @type {string} */ (cibles)]?.h || {},
      simple = /** @type {Object<string, string>} */ ({
        francais: "fr",
        maths: "ma",
        anglais: "lv",
        eps: "eps",
        arts: "art",
        musique: "art",
      })[type];
    if (simple) return { [simple]: 1 };
    if (type === "emc") return { [h.qlm ? "qlm" : "hge"]: 1 };
    if (type !== "qlm") return null;
    if (h.qlm) return { qlm: 1 };
    if (DOMAINE_DE_LA_MATIERE[typeTexte]) return { [DOMAINE_DE_LA_MATIERE[typeTexte]]: 1 };
    const part = this.partQlm(x, typesActivites()[typeTexte]?.nom);
    return part === "moitie" ? { sci: 0.5, hge: 0.5 } : { [part]: 1 };
  },
  /** compatibilité : le domaine principal (la plus grande part) @param {string} type @param {string} icone @param {string|null} cibles @returns {string|null} */
  domaine(type, icone, cibles) {
    const part = this.parts(type, /** @type {Creneau} */ ({ type, icone }), cibles);
    return part ? Object.entries(part).sort((premier, second) => second[1] - premier[1])[0][0] : null;
  },
  /** une activité de questionner le monde (matière de base, rituel rattaché, ou matière créée qui en relève d'après son nom)
   *  @param {Creneau} creneau @returns {boolean} */
  estQlm(creneau) {
    return typeDeBase(EdtSemaine.matiereDe(creneau)) === "qlm";
  },
  /** le domaine d'une activité de questionner le monde se choisit ou se devine ; « Sciences et technologie » et « Histoire et
   *  géographie » disent déjà le leur @param {Creneau} creneau @returns {boolean} */
  seRepartit(creneau) {
    return this.estQlm(creneau) && !DOMAINE_DE_LA_MATIERE[EdtSemaine.matiereDe(creneau)];
  },
  /** la grille d'un niveau partage-t-elle questionner le monde ? (le choix « Compte en » du panneau d'une activité) @returns {boolean} */
  partage() {
    return niveauxClasse().some((/** @type {string} */ niveau) => {
      const cibles = this.grille(niveau);
      return !!cibles && !this.GRILLES[cibles].h.qlm;
    });
  },
  /** ajoute une quantité de temps à un domaine (ou, hors domaines, à sa matière)
   *  @param {Cumul} cumul @param {Creneau} x @param {number} quantite @param {string|null} cibles */
  ajouterAuDomaine(cumul, x, quantite, cibles) {
    const matiere = EdtSemaine.matiereDe(x),
      part = this.parts(matiere, x, cibles);
    if (part)
      for (const [domaine, fraction] of Object.entries(part)) {
        cumul.par[domaine] = (cumul.par[domaine] || 0) + quantite * fraction;
        if (fraction < 1) cumul.partages[domaine] = (cumul.partages[domaine] || 0) + quantite * fraction;
      }
    else cumul.sans[matiere] = (cumul.sans[matiere] || 0) + quantite;
    cumul.total += quantite;
  },
  /** compte une activité du jour : récréation, ou temps ajouté à ses domaines (moitié-moitié en semaine B alternée)
   *  @param {Cumul} cumul @param {Creneau} creneau @param {Creneau[]} creneauxJour @param {ContexteDeComptage} contexte */
  compterActivite(cumul, creneau, creneauxJour, contexte) {
    if (!creneau?.debut || !creneau.fin) return;
    const minutes = Math.max(0, minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut));
    if (creneau.type === "pause") {
      if (minutes < 60 || /r[ée]cr/i.test(creneau.titre || "")) cumul.recre += minutes;
      return;
    }
    if (!activiteDuNiveau(creneau, creneauxJour, contexte.niveau, contexte.double)) return;
    if (creneau.enSemaineB && contexte.alternance) {
      this.ajouterAuDomaine(cumul, creneau, minutes / 2, contexte.cibles);
      const autre = avecCetAutreContenu(creneau, creneau.enSemaineB);
      this.ajouterAuDomaine(cumul, autre, minutes / 2, contexte.cibles);
    } else this.ajouterAuDomaine(cumul, creneau, minutes, contexte.cibles);
  },
  /** le temps de chaque domaine pour un niveau, récréations comprises @param {string} niveau @param {Creneau[][]} jours @returns {CalculDeNiveau} */
  calcul(niveau, jours) {
    const cibles = this.grille(niveau),
      /** @type {ContexteDeComptage} */
      contexte = {
        niveau,
        cibles,
        double: niveauxClasse().length > 1,
        alternance: Store.get("edt").alternance?.actif,
      };
    /** @type {Cumul} */
    const cumul = { par: {}, sans: {}, partages: {}, recre: 0, total: 0 };
    for (const creneauxJour of jours)
      for (const creneau of creneauxJour) this.compterActivite(cumul, creneau, creneauxJour, contexte);
    const { par, sans, partages, recre, total } = cumul;
    const k = total ? (total + recre) / total : 1,
      imp = /** @type {Object<string, number>} */ ({});
    for (const [domaine, minutes] of Object.entries(par)) imp[domaine] = minutes * k;
    return { grille: cibles, par, imp, sans, partages, recre, total, cibles: this.cibles(niveau) };
  },
  /** Les niveaux de la classe. @returns {string[]} */
  niveaux() {
    return niveauxClasse();
  },
  /** Les activités de chaque jour type. @returns {Creneau[][]} */
  jours() {
    const e = Store.get("edt");
    return Preparer.joursType().map(j => e.jours?.[j] || []);
  },
  /** un écart lisible : « +10 min », « −1 h 05 », « juste » @param {number} minutes @returns {string} */
  signe(minutes) {
    const arrondi = Math.round(minutes);
    if (Math.abs(arrondi) < 5) return "juste";
    return (arrondi > 0 ? "+" : "−") + EdtSemaine.duree(Math.abs(arrondi));
  },
  /** Lit une durée écrite (par exemple « 1h30 » ou « 45 »). @param {string | null | undefined} texte @returns {number|null} */
  lireDuree(texte) {
    texte = String(texte || "")
      .trim()
      .toLowerCase();
    let trouve = texte.match(/^(\d+)\s*(?:h|:)\s*(\d{0,2})/);
    if (trouve) return +trouve[1] * 60 + (+trouve[2] || 0);
    trouve = texte.match(/^(\d+)\s*(?:min)?$/);
    return trouve ? +trouve[1] : null;
  },

  /** ---------- la bande sous la grille ---------- @returns {string} */
  bande() {
    const jours = this.jours(),
      { niveaux: niveau, T: totaux } = EdtSemaine.totaux(jours),
      ordre = Object.keys(totaux)
        .filter(cle => cle !== "pause")
        .sort((premier, second) => {
          const ordreTypes = Object.keys(typesActivites()),
            rangA = ordreTypes.indexOf(premier),
            rangB = ordreTypes.indexOf(second);
          return (rangA < 0 ? 99 : rangA) - (rangB < 0 ? 99 : rangB);
        });
    /** Mesure le volume horaire d'un niveau. */
    const vol = (/** @type {string} */ n) => ordre.map(cle => matiereDeLaBandeHtml(cle, totaux[cle][n]));
    /** @type {string|string[]} */
    let lignes;
    if (this.ecart()) lignes = this.niveaux().map(niveau => this.ligneEcart(niveau, jours));
    else
      lignes = html`${niveau.map(
        niveau =>
          html`<div class="horairesLigneNiveau">${niveau ? html`<span class="horairesNiveau">${niveau}</span>` : ""}${vol(niveau)}</div>`
      )}`;
    const titreEcart = this.ecart()
      ? "Revenir au volume par matière"
      : "Comparer aux horaires officiels du niveau (récréations comprises, réparties sur les domaines)";
    return html`<div class="horairesBande" id="horairesBandeZone"><div class="horairesBoutons">\
<button class="btn mini${this.ecart() ? " on" : ""}" data-ecart-horaires aria-pressed="${this.ecart()}" title="${titreEcart}">\
${svg("horloge")} Horaires officiels</button>
      ${EdtChrono.bouton()}<button class="btn mini" id="semaineVolumeHoraire" title="Volume horaire de la semaine, par matière et par niveau ; cibles">Total : <b>${EdtSemaine.total(jours)}</b>\
</button></div><div class="horairesLignes">${lignes}${EdtChrono.legende()}</div></div>`;
  },
  /** Écrit la ligne d'écart d'un niveau avec ses cibles. @param {string} n @param {Creneau[][]} jours @returns {string} */
  ligneEcart(n, jours) {
    const calcul = this.calcul(n, jours);
    if (!calcul.grille)
      return html`<div class="horairesLigneNiveau"><span class="horairesNiveau">${n}</span>\
<span class="small">Aucune répartition officielle par domaine pour ce niveau (24 h par semaine).</span></div>`;
    return html`<div class="horairesLigneNiveau" data-niv="${n}"><span class="horairesNiveau" title="Grille : ${this.GRILLES[calcul.grille].nom}">${n}</span>${Object.entries(
      /** @type {MinutesParDomaine} */ (calcul.cibles)
    ).map(([domaine, cible]) => {
      const { valeur, ecart, conforme } = EdtSemaine.ecartDuDomaine(calcul, domaine, cible);
      return html`<span class="horairesEcart${conforme ? " ok" : ""}" data-domaine-horaire="${domaine}" title="${this.DOMAINES[domaine]} \
: ${EdtSemaine.duree(Math.round(calcul.par[domaine] || 0))} \
prévues${calcul.partages[domaine] ? ` (dont ${EdtSemaine.duree(Math.round(calcul.partages[domaine]))}, la moitié de « Questionner le monde » sans domaine choisi)` : ""}\
, ${EdtSemaine.duree(Math.round(valeur))} \
avec la part des récréations ; cible ${EdtSemaine.duree(cible)}">\
<b>${this.COURT[domaine]}</b> ${EdtSemaine.duree(Math.round(valeur))} <i>${this.signe(ecart)}</i></span>`;
    })}</div>`;
  },
  /** Branche la bande sous la grille ; relancer la redessine. @param {HTMLElement} zone @param {() => void} relancer */
  brancher(zone, relancer) {
    $("[data-ecart-horaires]", zone)?.addEventListener("click", () => {
      Prefs.ecrire({ edtEcart: !this.ecart() });
      relancer();
    });
    $("#semaineVolumeHoraire", zone)?.addEventListener("click", () => this.volume());
    EdtChrono.brancher(zone, relancer);
  },

  /** La fenêtre « Volume horaire de la semaine » : totaux par matière et par niveau, et, à la demande, l'écart aux
   *  horaires officiels (elle n'est pas dans EdtSemaine : ce serait une boucle avec ce module). */
  volume() {
    const e = Store.get("edt"),
      jours = Preparer.joursType().map(j => e.jours?.[j] || []);
    Dialogue.ouvrir(
      html`<h3>Volume horaire de la semaine</h3><p class="small">Par matière, d'après l'emploi du temps \
(${Preparer.joursType().join(", ")}). Les récréations et la pause méridienne ne sont pas comptées ; une \
activité « en parallèle » (∥) n'est pas comptée en plus de celle de la classe.
      Un rituel compte dans la matière à laquelle il est rattaché : cliquer sur le rituel dans l'emploi du \
temps, puis choisir « Rituel rattaché à \
».${coursDouble() ? " En cours double, une colonne par niveau." : ""}\
${e.alternance?.actif ? " Semaines A et B : une activité qui change en semaine B compte pour moitié dans chacune de ses matières." : ""}</p>
      <div class="semaineColonnes${this.ecart() ? " semaineAvecComparaison" : ""}">${EdtSemaine.htmlTotaux(jours)}${this.htmlComparaison(jours)}</div>\
<div class="boutonsDialogue"><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`,
      (/** @type {ElementDePage} */ dialogue, /** @type {() => void} */ fermer) => {
        dialogue.classList.add("semaineDialogue");
        dialogue.classList.toggle("semaineAvecComparaison", this.ecart());
        elementExige("[data-annuler]", dialogue).onclick = () => fermer();
        this.brancherDialogue(dialogue, () => {
          fermer();
          if (vue === "prep") Preparer.rendre();
          setTimeout(() => this.volume(), 60);
        });
      }
    );
  },
  /** ---------- dans la fenêtre « Volume horaire » : la comparaison et les cibles (à la demande) ----------
   *  @param {Creneau[][]} jours @returns {string} */
  htmlComparaison(jours) {
    if (!this.ecart())
      return html`<p class="small"><button class="btn mini" data-ho-dlg>${svg("horloge")} Comparer aux horaires officiels</button> du niveau, récréations comprises.</p>`;
    const blocs = html`${this.niveaux().map(niveau => {
      const calcul = this.calcul(niveau, jours);
      if (!calcul.grille)
        return html`<p class="small"><b>${niveau}</b> : aucune répartition officielle par domaine (24 h par semaine).</p>`;
      const off = this.GRILLES[calcul.grille].h,
        { totalCibles, ecartTotal, conforme } = EdtSemaine.totauxDeComparaison(
          /** @type {CalculDeNiveau & {cibles: MinutesParDomaine}} */ (calcul)
        );
      return html`<h4 class="horairesTitreNiveau">${niveau} <span class="small">· ${this.GRILLES[calcul.grille].nom}</span>\
</h4><table class="semaineTotauxTableau horairesTableau" data-niv="${niveau}"><thead><tr><th>Domaine</th>\
<th>Prévu</th><th>Avec les récréations</th><th>Cible</th><th>Écart</th></tr></thead><tbody>
        ${Object.entries(/** @type {MinutesParDomaine} */ (calcul.cibles)).map(([domaine, cible]) =>
          this.ligneDeDomaineHtml(niveau, domaine, cible, calcul, off)
        )}
        ${horsDomainesHtml(calcul)}
        </tbody><tfoot><tr class="horairesTotal"><td>Total de la semaine</td>\
<td>${EdtSemaine.duree(Math.round(calcul.total))}</td><td>\
<b>${EdtSemaine.duree(Math.round(calcul.total + calcul.recre))}</b></td>\
<td>${EdtSemaine.duree(totalCibles)}</td>\
<td class="${conforme ? "ok" : "ecart"}">${this.signe(ecartTotal)}</td></tr></tfoot></table>
        ${partageDuQuestionnerHtml(calcul)}`;
    })}`;
    return html`<div class="horairesComparaison">${blocs}<p class="small">Les récréations \
(${EdtSemaine.duree(this.calcul(this.niveaux()[0], jours).recre)} par semaine) sont comprises dans les 24 \
heures et réparties sur les domaines (arrêté du 9 novembre 2015, article \
4). Une cible se modifie dans sa case.</p>
      <p class="small"><button class="btn mini" data-ho-off>Masquer l'écart</button> \
<button class="btn mini" data-ho-raz title="Remettre les cibles \
officielles">Cibles officielles</button></p></div>`;
  },
  /** une ligne du tableau de comparaison : domaine, prévu, avec les récréations, cible modifiable, écart
   *  @param {string} niveau @param {string} domaine @param {number} cible @param {CalculDeNiveau} calcul @param {MinutesParDomaine} off @returns {string} */
  ligneDeDomaineHtml(niveau, domaine, cible, calcul, off) {
    const { valeur, ecart, conforme } = EdtSemaine.ecartDuDomaine(calcul, domaine, cible);
    return html`<tr data-domaine-horaire="${domaine}"><td>${this.DOMAINES[domaine]}</td>\
<td>${EdtSemaine.duree(Math.round(calcul.par[domaine] || 0))}</td><td><b>${EdtSemaine.duree(Math.round(valeur))}</b></td>
            <td><input class="horairesCibleSaisie" data-niveau-horaire="${niveau}" data-domaine-horaire="${domaine}" \
value="${EdtSemaine.duree(cible)}" aria-label="Cible ${this.DOMAINES[domaine]}" title="Officiel : ${EdtSemaine.duree(off[domaine])}"></td>\
<td class="${conforme ? "ok" : "ecart"}">${this.signe(ecart)}</td></tr>`;
  },
  /** Branche les champs du dialogue des heures visées. @param {ElementDePage} dialogue @param {() => void} rouvrir */
  brancherDialogue(dialogue, rouvrir) {
    const basculer = (/** @type {boolean} */ valeur) => {
      Prefs.ecrire({ edtEcart: valeur });
      rouvrir();
    };
    $("[data-ho-dlg]", dialogue)?.addEventListener("click", () => basculer(true));
    $("[data-ho-off]", dialogue)?.addEventListener("click", () => basculer(false));
    $("[data-ho-raz]", dialogue)?.addEventListener("click", () =>
      this.ecrireCibles((/** @type {Record<string, Record<string, number>>} */ cibles) => {
        for (const niveau of Object.keys(cibles)) delete cibles[niveau];
      }, "Cibles officielles rétablies").then(rouvrir)
    );
    /** @type {NodeListOf<HTMLInputElement>} */ (dialogue.querySelectorAll(".horairesCibleSaisie")).forEach(i =>
      i.addEventListener("change", () => {
        const minutes = this.lireDuree(i.value);
        if (minutes == null || minutes > 24 * 60) {
          toast("Durée illisible : écrire par exemple « 9 h 30 » ou « 45 min ».", "warn");
          return rouvrir();
        }
        const n = /** @type {string} */ (i.dataset.niveauHoraire),
          domaine = /** @type {string} */ (i.dataset.domaineHoraire),
          off = this.GRILLES[/** @type {string} */ (this.grille(n))].h[domaine];
        this.ecrireCibles(
          (/** @type {Record<string, Record<string, number>>} */ cibles) =>
            EdtSemaine.reglerCible(cibles, n, domaine, minutes, off),
          `Cible ${this.DOMAINES[domaine]} (${n}) : ${EdtSemaine.duree(minutes)}`
        ).then(rouvrir);
      })
    );
  },
  /** Écrit les heures visées et redessine. @param {(cibles: Record<string, Record<string, number>>) => void} action @param {string} message @returns {Promise<void>} */
  async ecrireCibles(action, message) {
    if (!(await Code.exiger(EMPLOI_DU_TEMPS))) return;
    await Annuler.lot(
      message,
      async () => {
        const e = structuredClone(Store.get("edt"));
        e.cibles = { ...(e.cibles || {}) };
        action(e.cibles);
        if (!Object.keys(e.cibles).length) delete e.cibles;
        EdtDonnees.ecrireEdt(e);
      },
      message
    );
  },
};

export { activiteDuNiveau, EdtHoraires };
