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
import { $, esc } from "../coeur/page.js";
import { maintenant, minutesDepuisMinuit, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { vue } from "../coeur/vues.js";
import { Code } from "../coeur/code-protection.js";
import { Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { devinerType, EdtDonnees, TYPES_BASE, typesActivites } from "../journee/edt-modele.js";
import { couleur } from "../journee/deroule.js";
import { Preparer } from "./preparer.js";
import { Annuler } from "./annuler.js";
import { EdtSemaine } from "./edt-semaine.js";
import { EdtChrono } from "./edt-chrono.js";

/** une activité hors pause compte pour ce niveau : pas « en parallèle », de ce niveau, ou (cours double) de toute la
   classe sans activité propre du niveau dans la même plage */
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

/* une matière de la bande sous la grille : pastille, nom et durée (rien si elle n'a pas de temps) */
function matiereDeLaBandeHtml(cle, minutes) {
  if (!minutes) return "";
  return (
    `<span class="edtHorairesMatiere" style="--c:${couleur(cle)}" title="${esc(cle === "rituel" ? "Rituels non rattachés" : typesActivites()[cle]?.nom || cle)}">` +
    `${svg(typesActivites()[cle]?.icone || "etoile")}<b>${esc(cle === "rituel" ? "Rituels" : typesActivites()[cle]?.nom || cle)}</b> ` +
    `${EdtSemaine.duree(minutes)}</span>`
  );
}

/* les matières sans domaine officiel, avec leur durée (rien s'il n'y en a pas) */
function horsDomainesHtml(calcul) {
  if (!Object.keys(calcul.sans).length) return "";
  return `<tr class="ehSans"><td>Hors domaines</td><td colspan="4" class="small">${Object.entries(calcul.sans)
    .map(
      ([texte, minutes]) =>
        `${esc(texte === "rituel" ? "rituels non rattachés" : typesActivites()[texte]?.nom || texte)} ${EdtSemaine.duree(Math.round(minutes))}`
    )
    .join(" · ")}</td></tr>`;
}

/* « Questionner le monde » sans domaine précisé : comment il est compté (rien s'il n'y en a pas) */
function partageDuQuestionnerHtml(calcul) {
  if (!Object.keys(calcul.partages).length) return "";
  return (
    `<p class="small ehPart">« Questionner le monde » sans domaine précisé compte pour moitié en sciences et pour moitié en ` +
    `histoire, géographie, EMC (${EdtSemaine.duree(Math.round(calcul.partages.sci || 0))} de chaque côté). Pour le ` +
    `préciser : cliquer sur l'activité dans l'emploi du temps, puis « Compte en ».</p>`
  );
}

/** Volume horaire et horaires officiels : grilles par niveau, bande sous la grille, fenêtre « Volume horaire ». */
const EdtHoraires = {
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
  ecart() {
    return !!Prefs.lire().edtEcart;
  },
  /* l'année de la rentrée (2026 pour 2026-2027) */
  annee() {
    const dateDebut = dateDuTexte(Calendrier.data().debut || texteDeLaDate(maintenant()));
    return dateDebut.getMonth() >= 6 ? dateDebut.getFullYear() : dateDebut.getFullYear() - 1;
  },
  /** La grille d'horaires voulue pour un niveau (heures par domaine). */
  grille(niveau, annee = this.annee()) {
    if (niveau === "CP") return annee >= 2026 ? "c2_2026" : "c2_2015";
    if (niveau === "CE1" || niveau === "CE2") return annee >= 2027 ? "c2_2026" : "c2_2015";
    if (niveau === "CM1" || niveau === "CM2") return "c3";
    return null;
  },
  /** Les heures visées pour un niveau. */
  cibles(niveau) {
    const cibles = this.grille(niveau);
    if (!cibles) return null;
    return { ...this.GRILLES[cibles].h, ...(Store.get("edt").cibles?.[niveau] || {}) };
  },
  /* questionner le monde partagé entre sciences et histoire-géographie : « sci », « hge » ou « moitie » (voir l'en-tête) */
  SCI: /scien|vivant|matiere|objets?\b|technolog|experien|plantes?\b|animaux|animal|corps|sante|electri|meteo|\beau\b|\bair\b|aimant|machine|vegetal/,
  HGE: /histoire|geograph|espace|\btemps\b|\bemc\b|civique|morale|carte|paysage|frise|epoque|autrefois|patrimoine|citoyen/,
  /** La part de « Questionner le monde » dans une activité. */
  partQlm(x, icone, nomType = "") {
    if (["sci", "hge", "moitie"].includes(x?.domaine)) return x.domaine;
    for (const texte of [texteDeRecherche(x?.titre || ""), texteDeRecherche(nomType)]) {
      const estScience = this.SCI.test(texte),
        estHistGeo = this.HGE.test(texte);
      if (estScience !== estHistGeo) return estScience ? "sci" : "hge";
    }
    return icone === "loupe" ? "sci" : "moitie";
  },
  /* les domaines d'une activité x (matière t) dans la grille g : {domaine: part} ; null hors domaines */
  parts(typeTexte, x, cibles) {
    let type = typeTexte,
      icone = x?.type === "rituel" ? typesActivites()[typeTexte]?.icone : x?.icone;
    if (!TYPES_BASE[type]) {
      const typeDevine = devinerType(typesActivites()[type]?.nom || "");
      type = typeDevine.type;
      icone = typeDevine.icone;
    }
    const h = this.GRILLES[cibles]?.h || {},
      simple = { francais: "fr", maths: "ma", anglais: "lv", eps: "eps", arts: "art", musique: "art" }[type];
    if (simple) return { [simple]: 1 };
    if (type === "emc") return { [h.qlm ? "qlm" : "hge"]: 1 };
    if (type !== "qlm") return null;
    if (h.qlm) return { qlm: 1 };
    const part = this.partQlm(x, icone, typesActivites()[typeTexte]?.nom);
    return part === "moitie" ? { sci: 0.5, hge: 0.5 } : { [part]: 1 };
  },
  /* compatibilité : le domaine principal (la plus grande part) */
  domaine(type, icone, cibles) {
    const part = this.parts(type, { type, icone }, cibles);
    return part ? Object.entries(part).sort((premier, second) => second[1] - premier[1])[0][0] : null;
  },
  /* une activité de questionner le monde (matière de base, rituel rattaché, ou matière créée qui en relève d'après son nom) */
  estQlm(creneau) {
    const matiere = EdtSemaine.matiereDe(creneau);
    return (TYPES_BASE[matiere] ? matiere : devinerType(typesActivites()[matiere]?.nom || "").type) === "qlm";
  },
  /* la grille d'un niveau partage-t-elle questionner le monde ? (le choix « Compte en » du panneau d'une activité) */
  partage() {
    return niveauxClasse().some(niveau => {
      const cibles = this.grille(niveau);
      return cibles && !this.GRILLES[cibles].h.qlm;
    });
  },
  /* le temps de chaque domaine pour un niveau, récréations comprises */
  calcul(niveau, jours) {
    const cibles = this.grille(niveau),
      niveaux = niveauxClasse(),
      double = niveaux.length > 1,
      alternance = Store.get("edt").alternance?.actif;
    const par = {},
      sans = {},
      partages = {};
    let recre = 0,
      total = 0;
    for (const creneauxJour of jours) {
      for (const creneau of creneauxJour) {
        if (!creneau?.debut || !creneau.fin) continue;
        const minutes = Math.max(0, minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut));
        if (creneau.type === "pause") {
          if (minutes < 60 || /r[ée]cr/i.test(creneau.titre || "")) recre += minutes;
          continue;
        }
        if (!activiteDuNiveau(creneau, creneauxJour, niveau, double)) continue;
        /** Ajoute une quantité de temps à un domaine. */
        const ajout = (x, quantite) => {
          const matiere = EdtSemaine.matiereDe(x),
            part = this.parts(matiere, x, cibles);
          if (part)
            for (const [domaine, fraction] of Object.entries(part)) {
              par[domaine] = (par[domaine] || 0) + quantite * fraction;
              if (fraction < 1) ((partages[domaine] ||= 0), (partages[domaine] += quantite * fraction));
            }
          else sans[matiere] = (sans[matiere] || 0) + quantite;
          total += quantite;
        };
        if (creneau.enSemaineB && alternance) {
          ajout(creneau, minutes / 2);
          ajout({ ...creneau, ...creneau.enSemaineB }, minutes / 2);
        } else ajout(creneau, minutes);
      }
    }
    const k = total ? (total + recre) / total : 1,
      imp = {};
    for (const [domaine, minutes] of Object.entries(par)) imp[domaine] = minutes * k;
    return { g: cibles, par, imp, sans, partages, recre, total, cibles: this.cibles(niveau) };
  },
  niveaux() {
    return niveauxClasse();
  },
  jours() {
    const e = Store.get("edt");
    return Preparer.joursType().map(j => e.jours?.[j] || []);
  },
  /* un écart lisible : « +10 min », « −1 h 05 », « juste » */
  signe(minutes) {
    const arrondi = Math.round(minutes);
    if (Math.abs(arrondi) < 5) return "juste";
    return (arrondi > 0 ? "+" : "−") + EdtSemaine.duree(Math.abs(arrondi));
  },
  /** Lit une durée écrite (par exemple « 1h30 » ou « 45 »). */
  lireDuree(texte) {
    texte = String(texte || "")
      .trim()
      .toLowerCase();
    let trouve = texte.match(/^(\d+)\s*(?:h|:)\s*(\d{0,2})/);
    if (trouve) return +trouve[1] * 60 + (+trouve[2] || 0);
    trouve = texte.match(/^(\d+)\s*(?:min)?$/);
    return trouve ? +trouve[1] : null;
  },

  /** ---------- la bande sous la grille ---------- */
  bande() {
    const jours = this.jours(),
      { niv: niveau, T: totaux } = EdtSemaine.totaux(jours),
      ordre = Object.keys(totaux)
        .filter(cle => cle !== "pause")
        .sort((premier, second) => {
          const ordreTypes = Object.keys(typesActivites()),
            rangA = ordreTypes.indexOf(premier),
            rangB = ordreTypes.indexOf(second);
          return (rangA < 0 ? 99 : rangA) - (rangB < 0 ? 99 : rangB);
        });
    /** Mesure le volume horaire d'un niveau. */
    const vol = n => ordre.map(cle => matiereDeLaBandeHtml(cle, totaux[cle][n])).join("");
    let lignes;
    if (this.ecart())
      lignes = this.niveaux()
        .map(niveau => this.ligneEcart(niveau, jours))
        .join("");
    else
      lignes = niveau
        .map(
          niveau =>
            `<div class="edtHorairesLigneNiveau">${niveau ? `<span class="edtHorairesNiveau">${esc(niveau)}</span>` : ""}${vol(niveau)}</div>`
        )
        .join("");
    const titreEcart = this.ecart()
      ? "Revenir au volume par matière"
      : "Comparer aux horaires officiels du niveau (récréations comprises, réparties sur les domaines)";
    return (
      `<div class="ehBande" id="ehBande"><div class="edtHorairesBoutons">` +
      `<button class="btn mini${this.ecart() ? " on" : ""}" data-ecart-horaires aria-pressed="${this.ecart()}" title="${titreEcart}">` +
      `${svg("horloge")} Horaires officiels</button>
      ${EdtChrono.bouton()}<button class="btn mini" id="edtSemaineVolume" title="Volume horaire de la semaine, par matière et par niveau ; cibles">Total : <b>${EdtSemaine.total(jours)}</b>` +
      `</button></div><div class="edtHorairesLignes">${lignes}${EdtChrono.legende()}</div></div>`
    );
  },
  /** Écrit la ligne d'écart d'un niveau avec ses cibles. */
  ligneEcart(n, jours) {
    const calcul = this.calcul(n, jours);
    if (!calcul.g)
      return (
        `<div class="edtHorairesLigneNiveau"><span class="edtHorairesNiveau">${esc(n)}</span>` +
        `<span class="small">Aucune répartition officielle par domaine pour ce niveau (24 h par semaine).</span></div>`
      );
    return `<div class="edtHorairesLigneNiveau" data-niv="${esc(n)}"><span class="edtHorairesNiveau" title="Grille : ${esc(this.GRILLES[calcul.g].nom)}">${esc(n)}</span>${Object.entries(
      calcul.cibles
    )
      .map(([domaine, cible]) => {
        const { valeur, ecart, conforme } = EdtSemaine.ecartDuDomaine(calcul, domaine, cible);
        return (
          `<span class="edtHorairesEcart${conforme ? " ok" : ""}" data-domaine-horaire="${domaine}" title="${esc(this.DOMAINES[domaine])} ` +
          `: ${EdtSemaine.duree(Math.round(calcul.par[domaine] || 0))} ` +
          `prévues${calcul.partages[domaine] ? ` (dont ${EdtSemaine.duree(Math.round(calcul.partages[domaine]))}, la moitié de « Questionner le monde » sans domaine choisi)` : ""}` +
          `, ${EdtSemaine.duree(Math.round(valeur))} ` +
          `avec la part des récréations ; cible ${EdtSemaine.duree(cible)}">` +
          `<b>${esc(this.COURT[domaine])}</b> ${EdtSemaine.duree(Math.round(valeur))} <i>${this.signe(ecart)}</i></span>`
        );
      })
      .join("")}</div>`;
  },
  /** Branche la bande sous la grille ; relancer la redessine. @param {HTMLElement} z @param {function(): void} relancer */
  brancher(zone, relancer) {
    $("[data-ecart-horaires]", zone)?.addEventListener("click", () => {
      Prefs.ecrire({ edtEcart: !this.ecart() });
      relancer();
    });
    $("#edtSemaineVolume", zone)?.addEventListener("click", () => this.volume());
    EdtChrono.brancher(zone, relancer);
  },

  /** La fenêtre « Volume horaire de la semaine » : totaux par matière et par niveau, et, à la demande, l'écart aux
   *  horaires officiels (elle n'est pas dans EdtSemaine : ce serait une boucle avec ce module). */
  volume() {
    const e = Store.get("edt"),
      jours = Preparer.joursType().map(j => e.jours?.[j] || []);
    Dialogue.ouvrir(
      `<h3>Volume horaire de la semaine</h3><p class="small">Par matière, d'après l'emploi du temps ` +
        `(${Preparer.joursType().join(", ")}). Les récréations et la pause méridienne ne sont pas comptées ; une ` +
        `activité « en parallèle » (∥) n'est pas comptée en plus de celle de la classe.
      Un rituel compte dans la matière à laquelle il est rattaché : cliquer sur le rituel dans l'emploi du ` +
        `temps, puis choisir « Rituel rattaché à ` +
        `».${coursDouble() ? " En cours double, une colonne par niveau." : ""}` +
        `${e.alternance?.actif ? " Semaines A et B : une activité qui change en semaine B compte pour moitié dans chacune de ses matières." : ""}</p>
      <div class="esCols${this.ecart() ? " edtAvecComparaison" : ""}">${EdtSemaine.htmlTotaux(jours)}${this.htmlComparaison(jours)}</div>` +
        `<div class="boutonsDialogue"><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`,
      (dialogue, fermer) => {
        dialogue.classList.add("esDlg");
        dialogue.classList.toggle("edtAvecComparaison", this.ecart());
        $("[data-annuler]", dialogue).onclick = () => fermer();
        this.brancherDialogue(dialogue, () => {
          fermer();
          if (vue === "prep") Preparer.rendre();
          setTimeout(() => this.volume(), 60);
        });
      }
    );
  },
  /* ---------- dans la fenêtre « Volume horaire » : la comparaison et les cibles (à la demande) ---------- */
  htmlComparaison(jours) {
    if (!this.ecart())
      return `<p class="small"><button class="btn mini" data-ho-dlg>${svg("horloge")} Comparer aux horaires officiels</button> du niveau, récréations comprises.</p>`;
    const blocs = this.niveaux()
      .map(niveau => {
        const calcul = this.calcul(niveau, jours);
        if (!calcul.g)
          return `<p class="small"><b>${esc(niveau)}</b> : aucune répartition officielle par domaine (24 h par semaine).</p>`;
        const off = this.GRILLES[calcul.g].h,
          { totalCibles, ecartTotal, conforme } = EdtSemaine.totauxDeComparaison(calcul);
        return (
          `<h4 class="edtHorairesTitreNiveau">${esc(niveau)} <span class="small">· ${esc(this.GRILLES[calcul.g].nom)}</span>` +
          `</h4><table class="edtSemaineTableau edtHorairesTableau" data-niv="${esc(niveau)}"><thead><tr><th>Domaine</th>` +
          `<th>Prévu</th><th>Avec les récréations</th><th>Cible</th><th>Écart</th></tr></thead><tbody>
        ${Object.entries(calcul.cibles)
          .map(([domaine, cible]) => this.ligneDeDomaineHtml(niveau, domaine, cible, calcul, off))
          .join("")}
        ${horsDomainesHtml(calcul)}
        </tbody><tfoot><tr class="ehTot"><td>Total de la semaine</td>` +
          `<td>${EdtSemaine.duree(Math.round(calcul.total))}</td><td>` +
          `<b>${EdtSemaine.duree(Math.round(calcul.total + calcul.recre))}</b></td>` +
          `<td>${EdtSemaine.duree(totalCibles)}</td>` +
          `<td class="${conforme ? "ok" : "ecart"}">${this.signe(ecartTotal)}</td></tr></tfoot></table>
        ${partageDuQuestionnerHtml(calcul)}`
        );
      })
      .join("");
    return (
      `<div class="ehCmp">${blocs}<p class="small">Les récréations ` +
      `(${EdtSemaine.duree(this.calcul(this.niveaux()[0], jours).recre)} par semaine) sont comprises dans les 24 ` +
      `heures et réparties sur les domaines (arrêté du 9 novembre 2015, article ` +
      `4). Une cible se modifie dans sa case.</p>
      <p class="small"><button class="btn mini" data-ho-off>Masquer l'écart</button> ` +
      `<button class="btn mini" data-ho-raz title="Remettre les cibles ` +
      `officielles">Cibles officielles</button></p></div>`
    );
  },
  /* une ligne du tableau de comparaison : domaine, prévu, avec les récréations, cible modifiable, écart */
  ligneDeDomaineHtml(niveau, domaine, cible, calcul, off) {
    const { valeur, ecart, conforme } = EdtSemaine.ecartDuDomaine(calcul, domaine, cible);
    return (
      `<tr data-domaine-horaire="${domaine}"><td>${esc(this.DOMAINES[domaine])}</td>` +
      `<td>${EdtSemaine.duree(Math.round(calcul.par[domaine] || 0))}</td><td><b>${EdtSemaine.duree(Math.round(valeur))}</b></td>
            <td><input class="edtHorairesCibleSaisie" data-niveau-horaire="${esc(niveau)}" data-domaine-horaire="${domaine}" ` +
      `value="${EdtSemaine.duree(cible)}" aria-label="Cible ${esc(this.DOMAINES[domaine])}" title="Officiel : ${EdtSemaine.duree(off[domaine])}"></td>` +
      `<td class="${conforme ? "ok" : "ecart"}">${this.signe(ecart)}</td></tr>`
    );
  },
  /** Branche les champs du dialogue des heures visées. */
  brancherDialogue(dialogue, rouvrir) {
    const basculer = valeur => {
      Prefs.ecrire({ edtEcart: valeur });
      rouvrir();
    };
    $("[data-ho-dlg]", dialogue)?.addEventListener("click", () => basculer(true));
    $("[data-ho-off]", dialogue)?.addEventListener("click", () => basculer(false));
    $("[data-ho-raz]", dialogue)?.addEventListener("click", () =>
      this.ecrireCibles(cibles => {
        for (const n of Object.keys(cibles)) delete cibles[n];
      }, "Cibles officielles rétablies").then(rouvrir)
    );
    dialogue.querySelectorAll(".edtHorairesCibleSaisie").forEach(i =>
      i.addEventListener("change", () => {
        const minutes = this.lireDuree(i.value);
        if (minutes == null || minutes > 24 * 60) {
          toast("Durée illisible : écrire par exemple « 9 h 30 » ou « 45 min ».", "warn");
          return rouvrir();
        }
        const n = i.dataset.niveauHoraire,
          domaine = i.dataset.domaineHoraire,
          off = this.GRILLES[this.grille(n)].h[domaine];
        this.ecrireCibles(
          cibles => EdtSemaine.reglerCible(cibles, n, domaine, minutes, off),
          `Cible ${this.DOMAINES[domaine]} (${n}) : ${EdtSemaine.duree(minutes)}`
        ).then(rouvrir);
      })
    );
  },
  /** Écrit les heures visées et redessine. */
  async ecrireCibles(action, message) {
    if (!(await Code.exiger("Emploi du temps"))) return;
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
