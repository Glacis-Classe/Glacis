/* Rituels en cartes, socle commun (GS → CM2) : le niveau et le palier de la classe, la série de cartes (RitSerie : tirage,
   fiche plastifiée, impression), le chronomètre (RitChrono), les cartes (RitCartes) et les contenus par niveau du Flash
   Maths et du Mot et phrase du jour. Trois paliers de différenciation : étayé, attendu, expert.
   Repères : B.O. du 31 octobre 2024 (cycle 2), B.O. n° 16 du 17 avril 2025 (cycle 3).
   Couche : fonctions (rituels/).
   Données : lit les réglages des rituels (section « rituels » des préférences : niveau, palier, séries, par ritPrefs) et y écrit
     la série en cours et les temps choisis (par ritRegler) ; rien ailleurs.
   Accroches : aucune.
   Pourquoi ainsi : réduit à ce que tous les rituels partagent ; chaque rituel a son fichier (rituel-date.js,
     rituel-nombre.js, rituel-fluence.js, rituel-calcul.js, rituel-lecture.js) et le registre des onglets est dans
     rituels-registre.js.
     Boucle admise : l'un des 15 modules de la boucle des rituels (cause : tous appellent Rituels.rendre).
     Piste : une boucle propre de 15 modules. */

import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { Dialogue } from "../coeur/dialogues.js";
import { son, SON_FIN } from "../coeur/son-et-ecran.js";
import { Minuteur } from "../outils/minuteur.js";
import { coursDouble, NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { declarerRepresentations, ritPrefs, ritRegler } from "./rituels.js";
import { Profils } from "./profils-niveaux.js";
import { RitCommandes } from "./commandes.js";
import { ritImprimer, RitMemo } from "./garder-imprimer.js";
import { Rituels } from "./problemes.js";
import { RitProgression } from "./progression.js";

/** Les trois paliers de différenciation (identifiant, nom, consigne) : étayé, attendu, expert. */
const PALIERS = [
  ["etaye", "Avec aide", "Même objectif, avec des appuis"],
  ["attendu", "En autonomie", "Chercher sans aide affichée"],
  ["expert", "Approfondir", "Justifier et comparer dans le même niveau"],
];
/** Le niveau des rituels (GS → CM2) : celui du profil actif en cours double, sinon celui des réglages, sinon le premier niveau de la classe.
 * @returns {string}
 */
const ritNiveau = () =>
  coursDouble()
    ? Profils.actif()
    : NIVEAUX.includes(ritPrefs().niveau)
      ? ritPrefs().niveau
      : niveauxClasse()[0] || "CP";
/** Le palier de différenciation choisi (« etaye », « attendu » ou « expert »).
 * @returns {string}
 */
const ritPalier = () => ritPrefs().palier || "attendu";
const rIdx = () => Math.max(0, NIVEAUX.indexOf(ritNiveau()));
/** Un nombre écrit à la française (séparateur de milliers au-delà de 9 999, virgule décimale, trois décimales au plus) ; autre chose qu'un nombre : rendu tel quel.
 * @param {*} x
 * @returns {string|*}
 */
const nombreALaFrancaise = x =>
  typeof x === "number"
    ? Number.isInteger(x)
      ? Math.abs(x) >= 10000
        ? x.toLocaleString("fr-FR")
        : String(x)
      : x.toLocaleString("fr-FR", { maximumFractionDigits: 3 })
    : x;
/* Les aides et l'approfondissement ne changent pas de classe. */
/** La liste d'un niveau selon le palier : « avec aide », seulement les premiers éléments (au moins un) ; sinon la liste entière.
 * @param {Object<string, Array>} parNiveau listes par niveau (GS → CM2)
 * @param {number} [nEtaye=3] nombre d'éléments gardés avec aide
 * @returns {Array}
 */
function selonPalier(parNiveau, nEtaye = 3) {
  const i = rIdx(),
    liste = parNiveau[NIVEAUX[i]] || [],
    palier = ritPalier();
  if (palier === "etaye") return liste.slice(0, Math.max(nEtaye, 1));
  return liste;
}

/* ---------- moteur de cartes : question, puis réponse révélée (clic, espace, →) ---------- */
/* ---------- SOCLE COMMUN DES RITUELS EN CARTES (demande 14 et 15 novembre 2026) ----------
   Calcul mental, Fluence calcul, Nombre du jour et Date du jour partagent :
   · les RÉGLAGES DE LA SÉRIE, dans ritPrefs().series[id] : n (nombre d'éléments : Calcul, Fluence), minuteur (secondes,
     0 : sans ; il part avec chaque « Nouvelle série »), questions[niveau] (questions choisies : Nombre, Date ; absent :
     celles de la période). Calcul mental lit aussi l'ancien emplacement ritPrefs().calcul (emplacement des versions anciennes) ;
   · des CARTES DE COULEURS CLAIRES NUMÉROTÉES (RitCartes, s.lignes) : une couleur par ligne pour une série de calculs,
     une couleur par question pour Nombre et Date (s.lignes = "carte"), pour s'y repérer (« la ligne jaune », « le 5 ») ;
   · le PLAN À PLASTIFIER (RitSerie.plan) : la grille du tableau avec des cases réponse (Calcul, Fluence), ou des encadrés
     numérotés de couleurs différentes, une question par encadré (Nombre, Date) ; sans champ « Prénom » (charte des
     fiches de rituel de la classe), A4 paysage ou deux plans A5 par feuille. */
/** Les six couleurs claires des lignes et des questions des cartes. */
const RIT_LIGNES = ["#dcebff", "#fff0c4", "#dbf3e0", "#ffe0e9", "#ebe2fb", "#d6f1ef"];
const RIT_MINUTEURS = [0, 30, 60, 90, 120, 180, 300];
/** Écrit une durée en secondes de façon lisible (« 45 s » ou « 1 min 30 »). */
const ritDuree = secondes =>
  secondes < 60
    ? `${secondes} s`
    : secondes % 60
      ? `${Math.floor(secondes / 60)} min ${secondes % 60}`
      : `${secondes / 60} min`;
/* la grille du tableau et du plan : 2 colonnes jusqu'à 4 cartes, 3 jusqu'à 6 et pour 9, 4 jusqu'à 16, 5 jusqu'à 20, puis 6 */
/** Le nombre de colonnes de la grille de n cartes (2 jusqu'à 4, 3 jusqu'à 6 et pour 9, 4 jusqu'à 16, 5 jusqu'à 20, sinon 6).
 * @param {number} n
 * @returns {number}
 */
const ritColonnes = n => (n <= 4 ? Math.min(2, Math.max(1, n)) : n <= 6 || n === 9 ? 3 : n <= 16 ? 4 : n <= 20 ? 5 : 6);
/* la couleur de la ligne de la carte i, dans une grille de « cols » colonnes ; ou la couleur propre de la question n° k */
/** La couleur de la ligne de la carte i dans une grille de cols colonnes.
 * @param {number} i
 * @param {number} cols
 * @returns {string}
 */
const ritCouleurLigne = (i, colonnes) => RIT_LIGNES[Math.floor(i / Math.max(1, colonnes)) % RIT_LIGNES.length];
/** La couleur propre de la question n° k (en partant de 1).
 * @param {number} k
 * @returns {string}
 */
const ritCouleurQuestion = k => RIT_LIGNES[(k - 1) % RIT_LIGNES.length];
/** La série de cartes d'un rituel : réglages (nombre, minuteur, questions), tirage armé ou non, plan à plastifier, feuille imprimable et corrigé. */
const RitSerie = {
  lancer: {},
  /** Les réglages d'une série (nombre d'éléments, minuteur, questions choisies), anciens et nouveaux réunis. */
  reglages(id) {
    const prefs = ritPrefs(),
      reglagesSerie = { ...(id === "calcul" ? prefs.calcul || {} : {}), ...(prefs.series?.[id] || {}) },
      n = Math.round(+reglagesSerie.n);
    return {
      n: n > 0 ? n : null,
      minuteur: RIT_MINUTEURS.includes(+reglagesSerie.minuteur) ? +reglagesSerie.minuteur : 0,
      questions: reglagesSerie.questions || {},
    };
  },
  /** Modifie les réglages d'une série (la fonction reçoit les réglages) et les enregistre. */
  regler(id, modification) {
    ritRegler(prefs => {
      prefs.series = { ...(prefs.series || {}) };
      const reglagesSerie = { ...(id === "calcul" ? prefs.calcul || {} : {}), ...(prefs.series[id] || {}) };
      modification(reglagesSerie);
      prefs.series[id] = reglagesSerie;
      if (id === "calcul") delete prefs.calcul;
    });
  },
  /* les réglages tels qu'enregistrés (autres clés : duree de la Lecture flash, couleurs du Mot du jour…) */
  brut(id) {
    return { ...(ritPrefs().series?.[id] || {}) };
  },
  /* « Nouvelle série » arme le minuteur : armer(id) ; la série suivante le lance (arme(id) le dit, une fois) */
  armer(id) {
    this.lancer[id] = true;
  },
  /** Dit si le minuteur doit partir avec cette série (une seule fois après « Nouvelle série »). */
  arme(id) {
    const etaitArme = !!this.lancer[id];
    this.lancer[id] = false;
    return etaitArme;
  },
  /* les questions de ce niveau : celles choisies, sinon celles proposées pour la période */
  questions(id, niveau, parDefaut, toutes = parDefaut) {
    const choisies = this.reglages(id).questions[niveau],
      retenues = Array.isArray(choisies) ? choisies.filter(choisie => toutes.includes(choisie)) : [];
    return retenues.length ? retenues : parDefaut;
  },
  /* la barre d'options (#ritOpts) : nombre d'éléments, questions, minuteur ;
     parametres = {nom, titre, valeurs, defaut, questions:() => …, minuteur:false} */
  options(id, parametres) {
    const zone = $("#ritOpts");
    if (!zone) return;
    const reglagesSerie = this.reglages(id),
      n = reglagesSerie.n && parametres.valeurs?.includes(reglagesSerie.n) ? reglagesSerie.n : parametres.defaut;
    let h = "";
    if (parametres.valeurs)
      h += `<label title="${esc(parametres.titre || "")}">${esc(parametres.nom)} <select id="rituelNombreCartesChoix">${parametres.valeurs.map(valeur => `<option value="${valeur}"${valeur === n ? " selected" : ""}>${parametres.libelles?.[valeur] ?? valeur}</option>`).join("")}</select></label>`;
    if (parametres.questions)
      h += `<button class="btn" id="rituelQuestionsBouton" title="Choisir les questions affichées pour ce niveau">${svg("liste", "iconeSvg iconeDansTexte")}<span>Questions…</span></button>`;
    if (parametres.minuteur !== false)
      h += `<label title="Un minuteur part avec chaque nouvelle série (le dé)">Minuteur <select id="rituelMinuteurChoix">${RIT_MINUTEURS.map(secondes => `<option value="${secondes}"${secondes === reglagesSerie.minuteur ? " selected" : ""}>${secondes ? ritDuree(secondes) : "sans"}</option>`).join("")}</select></label>`;
    zone.insertAdjacentHTML("beforeend", h);
    $("#rituelNombreCartesChoix", zone)?.addEventListener("change", evenement => {
      this.regler(id, reglagesSerie => {
        reglagesSerie.n = +evenement.target.value;
      });
      RitMemo.oublier(id);
      Rituels.rendre();
    });
    $("#rituelMinuteurChoix", zone)?.addEventListener("change", evenement => {
      const secondes = +evenement.target.value;
      this.regler(id, x => {
        x.minuteur = secondes;
      });
      toast(
        secondes
          ? `Le minuteur (${ritDuree(secondes)}) partira avec la prochaine nouvelle série.`
          : "Les nouvelles séries partent sans minuteur."
      );
    });
    $("#rituelQuestionsBouton", zone)?.addEventListener("click", () => parametres.questions());
  },
  /* choisir les questions d'un niveau : listeQuestions = [[clé, libellé]], actives, parDefaut (celles de la période) */
  async choisirQuestions(
    id,
    niveau,
    { titre, listeQuestions: questions, actives, parDefaut, hors, apres = () => Rituels.rendre() }
  ) {
    const reponse = await Dialogue.ouvrir(
      `<h3>${svg("liste", "iconeSvg iconeDansTexte")} ${esc(titre)} · questions du ${esc(niveau)}</h3>
      <p class="small">Les questions cochées s'affichent au tableau, dans cet ordre, chacune avec son numéro et sa couleur ; le plan à plastifier reprend les mêmes encadrés.</p>
      <div class="rituelQuestionsChoix">${questions.map(([question, nom], i) => `<label class="caseACocher"><input type="checkbox" data-question-active="${question}"${actives.includes(question) ? " checked" : ""}> ${esc(nom)}${parDefaut.includes(question) || !hors ? "" : ` <span class="small">(${esc(hors)})</span>`}</label>`).join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-def>Celles de la période</button><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Garder</button></div>`,
      (boite, fermer) => {
        $("[data-annuler]", boite).onclick = () => fermer(null);
        $("[data-def]", boite).onclick = () => fermer({ defaut: true });
        $("[data-ok]", boite).onclick = () => {
          const cochees = [...boite.querySelectorAll("[data-question-active]:checked")].map(
            caseCochee => caseCochee.dataset.questionActive
          );
          if (!cochees.length) {
            toast("Cochez au moins une question.", "warn");
            return;
          }
          fermer({ questionsCochees: cochees });
        };
      }
    );
    if (!reponse) return;
    this.regler(id, reglagesSerie => {
      reglagesSerie.questions = { ...(reglagesSerie.questions || {}) };
      if (reponse.defaut) delete reglagesSerie.questions[niveau];
      else reglagesSerie.questions[niveau] = reponse.questionsCochees;
    });
    apres();
  },
  /* LE PLAN À PLASTIFIER ; description = {titre, grille:n} (cases réponse) ou {titre, encadres:[{question, cases?, grand?}], centre?} */
  async plan(description) {
    const reponse = await Dialogue.ouvrir(
      `<h3>${svg("grille", "iconeSvg iconeDansTexte")} Plan à plastifier : ${esc(description.titre.toLowerCase())}</h3>
      <p class="small">${description.grille ? "La même grille qu'au tableau : des lignes de couleurs et des cases numérotées." : "Les mêmes questions qu'au tableau : un encadré numéroté de couleur par question."} Plastifié, chaque élève y écrit au feutre effaçable, jour après jour ; on corrige ensemble.</p>
      ${description.grille ? `<label>Nombre de cases <select id="planNombreCases">${(description.valeurs || [4, 5, 6, 7, 8, 9, 10, 11, 12]).map(nombre => `<option value="${nombre}"${nombre === description.grille ? " selected" : ""}>${nombre}</option>`).join("")}</select></label>` : ""}
      <label class="caseACocher"><input type="checkbox" id="plDeux"> deux plans par feuille (format A5, à couper)</label>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Imprimer</button></div>`,
      (boite, fermer) => {
        $("[data-annuler]", boite).onclick = () => fermer(null);
        $("[data-ok]", boite).onclick = () =>
          fermer({ n: +($("#planNombreCases", boite)?.value || 0), deux: $("#plDeux", boite).checked });
      }
    );
    if (!reponse) return;
    ritImprimer(
      description.grille
        ? this.planGrille(description.titre, reponse.n, reponse.deux)
        : this.planEncadres(
            description.titre,
            description.encadres,
            description.centre,
            reponse.deux,
            description.niveau
          )
    );
  },
  /* une LISTE à lire, en lignes de couleurs numérotées, avec le total au bout de chaque ligne (Lecture flash) */
  planListe(titre, mots, colonnes, niveau = ritNiveau()) {
    let grille = "";
    for (let i = 0, k = 0; i < mots.length; i += colonnes, k++) {
      const ligne = mots.slice(i, i + colonnes);
      grille += `<div class="planLigneCouleur" style="background:${RIT_LIGNES[k % RIT_LIGNES.length]}"><b>${k + 1}</b>${ligne.map(mot => `<span>${esc(mot)}</span>`).join("")}${"<span></span>".repeat(colonnes - ligne.length)}<i>${i + ligne.length}</i></div>`;
    }
    const css = `.page.plans{height:276mm}.plan{flex:1;display:flex;flex-direction:column;gap:3mm;min-height:0}
      .planLignes{flex:1;display:flex;flex-direction:column;gap:2mm;min-height:0}.planLigneCouleur{flex:1;max-height:22mm;display:grid;grid-template-columns:9mm repeat(${colonnes},1fr) 12mm;align-items:center;border-radius:3mm;border:1px solid #c7ced5;padding:0 2mm;font-size:${colonnes > 4 ? 18 : 22}pt;font-weight:700}
      .planLigneCouleur b{width:7mm;height:7mm;border-radius:50%;background:#fff;border:1.5px solid #1d2733;display:flex;align-items:center;justify-content:center;font-size:11pt}
      .planLigneCouleur span{text-align:center}.planLigneCouleur i{font-style:normal;font-size:10pt;color:#4a5562;text-align:right}`;
    return {
      titre: `${titre} · plan à plastifier`,
      page: "A4 portrait",
      css,
      html: `<div class="page plans"><div class="plan"><div class="ficheEnTete"><h1>${esc(titre)}<span class="ficheNiveau">${esc(niveau)}</span></h1></div><div class="planLignes">${grille}</div></div></div>`,
    };
  },
  /* des bandes SEYÈS agrandies aux couleurs ciel, herbe, terre (Mot et phrase du jour) : bandes = [[titre, lignes]] */
  planSeyes(titre, bandes, couleurs = true, niveau = ritNiveau()) {
    const interligne = 6,
      largeur = 257,
      pas = 8 * interligne,
      /** Dessine une bande de lignes Seyès de la hauteur demandée. */
      bande = (nom, n) => {
        const hauteur = 5 * interligne + (n - 1) * pas + 3 * interligne;
        let dessin = `<svg viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}mm" height="${hauteur}mm">`;
        if (couleurs)
          for (let k = 0; k < n; k++) {
            const ligneBase = 4 * interligne + k * pas;
            dessin += `<rect x="0" y="${ligneBase - 3 * interligne}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.ciel}"/><rect x="0" y="${ligneBase - interligne}" width="${largeur}" height="${interligne}" fill="${RIT_SEYES.herbe}"/><rect x="0" y="${ligneBase}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.terre}"/>`;
          }
        for (let y = interligne; y <= hauteur; y += interligne) {
          const fort = Math.round(y / interligne) % 4 === 0;
          dessin += `<line x1="0" x2="${largeur}" y1="${y}" y2="${y}" stroke="${fort ? "#6f8fcf" : "#b9c8e8"}" stroke-width="${fort ? 0.45 : 0.25}"/>`;
        }
        for (let x = 4 * interligne; x < largeur; x += 4 * interligne)
          dessin += `<line x1="${x}" x2="${x}" y1="0" y2="${hauteur}" stroke="#d3ddf0" stroke-width=".25"/>`;
        dessin += `<line x1="${2 * interligne}" x2="${2 * interligne}" y1="0" y2="${hauteur}" stroke="#d6454f" stroke-width=".5"/></svg>`;
        return `<div class="planSymetrie"><div class="plSyT">${esc(nom)}</div>${dessin}</div>`;
      };
    const css = `.page.plans{height:188mm}.plan{flex:1;display:flex;flex-direction:column;gap:4mm;min-height:0}.planSymetrie{display:flex;flex-direction:column;gap:1.5mm}.plSyT{font-size:13pt;font-weight:700}.planSymetrie svg{border:1px solid #c7ced5;border-radius:3mm;background:#fff}`;
    return {
      titre: `${titre} · plan à plastifier`,
      page: "A4 landscape",
      css,
      html: `<div class="page plans"><div class="plan"><div class="ficheEnTete"><h1>${esc(titre)}<span class="ficheNiveau">${esc(niveau)}</span></h1></div>${bandes.map(([bandeCourante, ligne]) => bande(bandeCourante, ligne)).join("")}</div></div>`,
    };
  },
  /** Le style CSS du plan à imprimer (une feuille ou deux plans par feuille). */
  cssPlan(deux) {
    return `.page.plans{height:188mm}.page.plans.pageDeuxFiches{height:276mm}.plan{flex:1;display:flex;flex-direction:column;gap:3mm;min-height:0}
      .page.pageDeuxFiches .plan+.plan{border-top:1.5px dashed #9aa3ad;padding-top:5mm;margin-top:3mm}
      .grillePlan{flex:1;display:grid;grid-template-columns:repeat(var(--c),1fr);grid-template-rows:repeat(var(--l),1fr);gap:3mm;min-height:0}
      .planCelluleNumerotee{border-radius:4mm;padding:2.5mm 3mm;display:flex;align-items:center;gap:3mm;border:1px solid #c7ced5;min-height:0}
      .planCelluleNumero{font-size:${deux ? 16 : 22}pt;font-weight:700;min-width:${deux ? 8 : 11}mm;text-align:center}
      .plR{flex:1;height:min(100%,${deux ? 24 : 36}mm);background:#fff;border:1.5px solid #1d2733;border-radius:3mm}
      .planExercice{border-radius:4mm;padding:2mm 3mm 3mm;display:flex;flex-direction:column;gap:2mm;border:1px solid #c7ced5;min-height:0}
      .planExercice .planQuestion{display:flex;align-items:center;gap:2.5mm;font-size:${deux ? 10 : 13}pt;font-weight:700;line-height:1.15}
      .planExercice .planQuestion b{flex:none;width:${deux ? 6 : 8}mm;height:${deux ? 6 : 8}mm;border-radius:50%;background:#fff;border:1.5px solid #1d2733;display:flex;align-items:center;justify-content:center;font-size:${deux ? 9 : 12}pt}
      .planExercice .plR{width:100%;height:auto;flex:1;min-height:${deux ? 8 : 12}mm}
      .planCasesReponses{flex:1;display:flex;gap:2mm;min-height:0}.planCasesReponses>span{flex:1;display:flex;flex-direction:column;gap:1mm;font-size:${deux ? 8 : 10}pt;color:#4a5562}
      .planCasesReponses>span>i{flex:1;background:#fff;border:1.5px solid #1d2733;border-radius:2.5mm;min-height:${deux ? 7 : 10}mm}
      .plCentre{border:2px solid #1d2733;border-radius:5mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3mm;padding:3mm;background:#fff}
      .plCentre span{font-size:${deux ? 11 : 15}pt;font-weight:700}.plCentre i{width:85%;flex:1;max-height:${deux ? 30 : 55}mm;border:1.5px dashed #1d2733;border-radius:4mm}`;
  },
  /** Assemble la feuille imprimable : un plan, ou deux plans par feuille à couper. */
  feuille(titre, premier, deux, niveau = ritNiveau()) {
    const tete = `<div class="ficheEnTete"><h1>${esc(titre)}<span class="ficheNiveau">${esc(niveau)}</span></h1></div>`;
    return {
      titre: `${titre} · plan à plastifier`,
      page: deux ? "A4 portrait" : "A4 landscape",
      css: this.cssPlan(deux),
      html: `<div class="page plans${deux ? " pageDeuxFiches" : ""}"><div class="plan">${tete}${premier}</div>${deux ? `<div class="plan">${tete}${premier}</div>` : ""}</div>`,
    };
  },
  /* la grille du tableau (mêmes colonnes, mêmes couleurs de lignes, mêmes numéros), cases réponse vides */
  planGrille(titre, n, deux) {
    const colonnes = ritColonnes(n),
      lignes = Math.ceil(n / colonnes);
    return this.feuille(
      titre,
      `<div class="grillePlan" style="--c:${colonnes};--l:${lignes}">${Array.from({ length: n }, (_, i) => `<div class="planCelluleNumerotee" style="background:${ritCouleurLigne(i, colonnes)}"><span class="planCelluleNumero">${i + 1}</span><span class="plR"></span></div>`).join("")}</div>`,
      deux
    );
  },
  /* LA DISPOSITION des encadrés, la même sur le plan et sur son corrigé au tableau : une question « large » (écrire en
     lettres) prend deux colonnes sur la première ligne, la case du nombre du jour vient au-dessous (demande,
     15 novembre 2026) ; sans question large, le nombre du jour ouvre la grille. Sans centre : 2 colonnes jusqu'à 4
     questions, sinon 3. Renvoie {cols, lignes, cases:[{type:"boite", x, i} | {type:"centre"}]} */
  disposition(encadres, centre) {
    const items = encadres.map((encadre, i) => ({ type: "boite", x: encadre, i }));
    if (!centre) {
      const colonnes = encadres.length <= 4 ? 2 : 3,
        n = items.reduce((total, boite) => total + (boite.x.large ? 2 : 1), 0);
      return { cols: colonnes, lignes: Math.max(1, Math.ceil(n / colonnes)), cases: items };
    }
    const w = items.find(boite => boite.x.large),
      cases = w
        ? (() => {
            const reste = items.filter(boite => boite !== w),
              suivante = reste.shift();
            return [w, ...(suivante ? [suivante] : []), { type: "centre" }, ...reste];
          })()
        : [{ type: "centre" }, ...items];
    const n = cases.reduce((total, boite) => total + (boite.x?.large ? 2 : 1), 0);
    return { cols: 3, lignes: Math.max(1, Math.ceil(n / 3)), cases };
  },
  /* des encadrés numérotés de couleurs différentes, une question par encadré ; centre : la case du nombre du jour */
  planEncadres(titre, encadres, centre, deux, niveau) {
    const { cols: colonnes, lignes, cases } = this.disposition(encadres, centre);
    const boite = (x, i) =>
      `<div class="planExercice" style="background:${ritCouleurQuestion(i + 1)}${x.large ? ";grid-column:span 2" : ""}"><div class="planQuestion"><b>${i + 1}</b><span>${x.question}</span></div>${x.cases ? `<div class="planCasesReponses">${x.cases.map(cellule => `<span>${esc(cellule)}<i></i></span>`).join("")}</div>` : '<span class="plR"></span>'}</div>`;
    const grille = `<div class="grillePlan" style="--c:${colonnes};--l:${lignes};grid-auto-flow:row dense">${cases.map(cellule => (cellule.type === "centre" ? `<div class="plCentre"><span>${esc(centre)}</span><i></i></div>` : boite(cellule.x, cellule.i))).join("")}</div>`;
    return this.feuille(titre, grille, deux, niveau);
  },
  /* LE CORRIGÉ DU PLAN, au tableau (option « Corrigé ») : la même disposition que le plan, avec seulement ce que les élèves
     devaient y écrire. description = {titre, grille:[réponses]} ou {titre, encadres:[{question, cases?, reps?, rep?, large?}], centre?, valeur?} ;
     zone : la zone (le tableau des rituels par défaut) ; retour : revenir aux cartes */
  corrige(description, zone = $("#ritZone"), retour = () => Rituels.rendre(), { bouton = "Revenir", entete } = {}) {
    if (!zone) return;
    let corps;
    if (description.grille) {
      const n = description.grille.length,
        colonnes = ritColonnes(n);
      corps = `<div class="rsCorG" style="grid-template-columns:repeat(${colonnes},1fr);grid-template-rows:repeat(${Math.ceil(n / colonnes)},1fr)">${description.grille.map((reponse, i) => `<div class="rsCorC" style="--lg:${ritCouleurLigne(i, colonnes)}"><span class="rsCorN">${i + 1}</span><b>${reponse}</b></div>`).join("")}</div>`;
    } else {
      const { cols: colonnes, lignes, cases } = this.disposition(description.encadres, description.centre);
      const boite = (x, i) =>
        `<div class="rsCorE" style="--lg:${ritCouleurQuestion(i + 1)}${x.large ? ";grid-column:span 2" : ""}"><div class="rsCorQ"><i>${i + 1}</i><span>${x.question}</span></div>${x.cases ? `<div class="rsCorCs">${x.cases.map((cellule, indice) => `<span>${cellule ? `<small>${esc(cellule)}</small>` : ""}<b>${x.reps?.[indice] ?? ""}</b></span>`).join("")}</div>` : `<div class="rsCorR"><span>${x.rep ?? ""}</span></div>`}</div>`;
      corps = `<div class="rsCorG" style="grid-template-columns:repeat(${colonnes},1fr);grid-template-rows:repeat(${lignes},1fr);grid-auto-flow:row dense">${cases.map(cellule => (cellule.type === "centre" ? `<div class="rsCorCentre"><small>${esc(description.centre)}</small><b>${description.valeur ?? ""}</b></div>` : boite(cellule.x, cellule.i))).join("")}</div>`;
    }
    zone.innerHTML = `<div class="rsCor"><div class="rsCorT"><b>${svg("coche", "iconeSvg iconeDansTexte")} ${esc(entete || `Corrigé du plan · ${description.titre}`)}</b><span style="flex:1"></span><button class="btn actionPrincipale" id="rsCorX">${bouton === "Revenir" ? svg("precedent", "iconeSvg iconeDansTexte") : svg("suivant", "iconeSvg iconeDansTexte")}<span>${esc(bouton)}</span></button></div>${corps}</div>`;
    $("#rsCorX", zone).onclick = () => retour();
  },
};
/* les couleurs claires de la réglure Seyès : ciel (lettres qui montent), herbe (petites lettres), terre (lettres qui descendent) */
/** Les trois couleurs de la réglure Seyès (ciel, herbe, terre). */
const RIT_SEYES = { ciel: "#dcebff", herbe: "#dbf3e0", terre: "#f3e4d2" };
/* un MINUTEUR simple dans le conteneur c (barre et temps restant) : lecture chronométrée, temps de copie */
/** Un minuteur simple dans un conteneur : barre, temps restant et bouton d'arrêt (lecture chronométrée, temps de copie). */
const RitChrono = {
  minut: null,
  /** Affiche un minuteur à barre dans le conteneur, qui part tout de suite et se vide jusqu'à zéro. */
  monter(conteneur, duree, { fin: texteFin = "Stop !", apres } = {}) {
    clearInterval(this.minut);
    if (!conteneur) return;
    const finPrevue = Date.now() + duree * 1000;
    conteneur.innerHTML = `<div class="rituelCartesChrono"><div class="rcBar"><i class="rituelChronoRemplissage"></i></div><b class="rituelChronoTemps">${RitCartes.fmt(duree)}</b><button class="btn" data-rch title="Arrêter le minuteur">${svg("stop")} Arrêter</button></div>`;
    /** Met à jour la barre et le temps restant ; à zéro, coupe le minuteur et joue le son de fin. */
    const maj = () => {
      if (!conteneur.isConnected) {
        clearInterval(this.minut);
        return;
      }
      const reste = (finPrevue - Date.now()) / 1000,
        i = $(".rituelChronoRemplissage", conteneur),
        texte = $(".rituelChronoTemps", conteneur);
      if (!i || !texte) return clearInterval(this.minut);
      i.style.width = Math.max(0, (reste / duree) * 100) + "%";
      texte.textContent = RitCartes.fmt(reste);
      if (reste <= 0) {
        clearInterval(this.minut);
        texte.textContent = texteFin;
        conteneur.querySelector(".rituelCartesChrono")?.classList.add("fini");
        const bouton = $("[data-rch]", conteneur);
        if (bouton) bouton.textContent = "Fermer";
        if (Minuteur.prefs().son) son(SON_FIN);
        apres?.();
      }
    };
    this.minut = setInterval(maj, 200);
    maj();
    $("[data-rch]", conteneur).onclick = () => {
      clearInterval(this.minut);
      conteneur.innerHTML = "";
    };
  },
  arreter() {
    clearInterval(this.minut);
  },
};
/** Les cartes d'un rituel : question, puis réponse révélée (clic, espace, →), boutons de la série, chronomètre de la série. */
const RitCartes = {
  etatSerie: null,
  zone: null,
  minut: null,
  /** Monte les cartes d'un rituel dans la zone, avec leur état (cartes, titre, pied, boutons…). */
  monter(zone, etat) {
    clearInterval(this.minut);
    this.zone = zone;
    this.etatSerie = { vus: new Set(), ...etat };
    this.dessiner();
  },
  /* les cartes, puis les boutons 🔒 et 🖨, puis la fiche de progression du calcul (ouverte si elle l'était) */
  dessiner() {
    const ouvert = !!this.zone?.querySelector(".rpFiche[open]");
    this.dessinerCartes();
    this.ajouterBoutons();
    if (this.etatSerie?.memo === "calcul") {
      RitProgression.fiche("calcul");
      const fiche = this.zone?.querySelector(".rpFiche");
      if (fiche) fiche.open = ouvert;
    }
  },
  /** Dessine la grille de cartes : numéros, couleurs de ligne, questions. */
  dessinerCartes() {
    const etat = this.etatSerie,
      zone = this.zone;
    if (!zone?.isConnected) return;
    const n = etat.cartes.length;
    /* s.lignes : cartes de couleurs claires numérotées, comme le plan à plastifier (socle commun, RitSerie) ; une couleur par
       ligne (série de calculs), ou par question (s.lignes = "carte" : c.num, son numéro dans la liste des questions) */
    const colonnes =
        etat.cols || (etat.lignes ? ritColonnes(n) : n <= 2 ? n : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5),
      taillePolice = etat.taillePolice || (n <= 4 ? 2.6 : n <= 9 ? 2.2 : n <= 16 ? 1.9 : 1.6);
    const numero = (carte, i) => carte.num || i + 1,
      couleurLigne = (carte, i) =>
        etat.lignes === "carte" ? ritCouleurQuestion(numero(carte, i)) : ritCouleurLigne(i, colonnes);
    zone.innerHTML = `<div class="rituelCartes${etat.remplace ? " rempl" : ""}">${etat.tete ? `<div class="rituelCartesTete">${etat.tete}</div>` : ""}
      ${etat.chrono ? `<div class="rituelCartesChrono"><div class="rcBar"><i id="rcBarI"></i></div><b id="rituelCartesChronoTemps">${this.fmt(etat.chrono.reste ?? etat.chrono.duree)}</b><button class="btn actionPrincipale" id="rituelCartesChronoDemarrer">${etat.chrono.fin ? `${svg("stop")} Arrêter` : `${svg("lectureMedia")} Top départ`}</button></div>` : ""}
      <div class="rituelCartesGrille${etat.lignes ? " lignes" : ""}" style="grid-template-columns:repeat(${colonnes},1fr);font-size:${taillePolice}rem">${etat.cartes.map((carte, i) => `<button class="rituelCartesCarte${etat.vus.has(i) ? " vu" : ""}" data-i="${i}"${etat.lignes ? ` style="--lg:${couleurLigne(carte, i)}"` : ""}>${etat.lignes ? `<span class="rituelCartesNumero" aria-hidden="true">${numero(carte, i)}</span>` : ""}<span class="rituelCartesQuestion">${carte.question}</span><span class="rituelCartesReponse">${carte.reponse}${carte.explication ? `<small>${carte.explication}</small>` : ""}</span></button>`).join("")}</div>
      <div class="rituelCartesBarre">${etat.pied ? `<span class="rituelCartesPied">${etat.pied}</span>` : ""}<span style="flex:1"></span>
        ${RitCommandes.html("precedent", "Cacher la dernière réponse", { id: "rcPrec" })}${RitCommandes.html("suivant", "Réponse suivante", { id: "rcSuiv", texte: "Suivant", classe: "actionPrincipale" })}
        ${this.htmlTout(etat)}${etat.regen ? RitCommandes.html("de", "Nouvelle série", { id: "rcNouv" }) : ""}</div></div>`;
    zone.querySelectorAll(".rituelCartesCarte").forEach(
      boutonCarte =>
        (boutonCarte.onclick = () => {
          const i = +boutonCarte.dataset.i;
          etat.vus.has(i) ? etat.vus.delete(i) : etat.vus.add(i);
          boutonCarte.classList.toggle("vu", etat.vus.has(i));
          this.majTout();
        })
    );
    $("#rcSuiv", zone).onclick = () => this.touche(true);
    $("#rcPrec", zone).onclick = () => this.touche(false);
    $("#rcTout", zone).onclick = () => {
      etat.vus = etat.vus.size === n ? new Set() : new Set(etat.cartes.map((_, i) => i));
      this.dessiner();
    };
    $("#rcNouv", zone)?.addEventListener("click", () => etat.regen());
    $("#rituelCartesChronoDemarrer", zone)?.addEventListener("click", () => this.chrono());
    if (etat.chrono) this.majChrono();
  },
  /** « Tout montrer » ou « Tout cacher » selon les cartes retournées : le HTML de la commande. @param {object} s la série */
  htmlTout(etat) {
    const tout = !!etat.cartes.length && etat.vus.size === etat.cartes.length;
    return RitCommandes.html(tout ? "oeilBarre" : "oeil", tout ? "Tout cacher" : "Tout montrer", {
      id: "rcTout",
      etat: tout,
    });
  },
  /** Remet « Tout montrer / Tout cacher » d'accord avec les cartes retournées (sans redessiner). */
  majTout() {
    const etat = this.etatSerie,
      bouton = $("#rcTout", this.zone);
    if (!etat || !bouton) return;
    const tout = !!etat.cartes.length && etat.vus.size === etat.cartes.length;
    RitCommandes.regler(bouton, tout ? "oeilBarre" : "oeil", tout ? "Tout cacher" : "Tout montrer", tout);
  },
  /** Ajoute les boutons de la série (cacher, montrer, nouvelle série, garder, imprimer). */
  ajouterBoutons() {
    const etat = this.etatSerie,
      zone = this.zone;
    if (!etat || !zone?.isConnected) return;
    const bar = $(".rituelCartesBarre", zone);
    if (!bar) return;
    if (etat.memo) {
      if (RitMemo.verrou(etat.memo)) $("#rcNouv", zone)?.remove();
      bar.insertAdjacentHTML("beforeend", RitMemo.boutons(etat.memo));
      RitMemo.brancher(bar, etat.memo, () => Rituels.rendre());
    }
    if (etat.imprimer) {
      bar.insertAdjacentHTML("beforeend", RitCommandes.imprimer("rcImp"));
      $("#rcImp", zone).onclick = () => etat.imprimer();
    }
    if (etat.plan) {
      bar.insertAdjacentHTML(
        "beforeend",
        RitCommandes.html(
          "grille",
          "Imprimer le plan à plastifier : la même grille qu'au tableau, pour écrire les réponses au feutre, série après série",
          { id: "rcPlan" }
        )
      );
      $("#rcPlan", zone).onclick = () => etat.plan();
    }
    if (etat.corrige) {
      bar.insertAdjacentHTML(
        "beforeend",
        RitCommandes.html(
          "correction",
          "Afficher le corrigé du plan : les mêmes cases, avec seulement ce que les élèves devaient écrire",
          { id: "rcCor" }
        )
      );
      $("#rcCor", zone).onclick = () => etat.corrige();
    }
  },
  /** Montre la réponse suivante (ou cache la dernière) quand on appuie sur la touche d'avance. */
  touche(avant) {
    const etat = this.etatSerie;
    if (!etat || !this.zone?.isConnected) return;
    if (avant) {
      const i = etat.cartes.findIndex((_, indice) => !etat.vus.has(indice));
      if (i < 0) return;
      etat.vus.add(i);
      this.zone.querySelector(`.rituelCartesCarte[data-i="${i}"]`)?.classList.add("vu");
      this.majTout();
    } else {
      const liste = [...etat.vus];
      if (!liste.length) return;
      const i = Math.max(...liste);
      etat.vus.delete(i);
      this.zone.querySelector(`.rituelCartesCarte[data-i="${i}"]`)?.classList.remove("vu");
      this.majTout();
    }
  },
  fmt(secondes) {
    secondes = Math.max(0, Math.ceil(secondes));
    return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
  },
  /** Lance ou arrête le chronomètre de la série de cartes. */
  chrono() {
    const chrono = this.etatSerie.chrono;
    clearInterval(this.minut);
    if (chrono.fin) {
      chrono.reste = Math.max(0, (chrono.fin - Date.now()) / 1000);
      chrono.fin = null;
      this.dessiner();
      return;
    }
    chrono.fin = Date.now() + (chrono.reste && chrono.reste > 0 ? chrono.reste : chrono.duree) * 1000;
    chrono.reste = null;
    this.etatSerie.vus = new Set();
    this.dessiner();
    this.minut = setInterval(() => {
      if (!this.zone?.isConnected) {
        clearInterval(this.minut);
        return;
      }
      this.majChrono();
    }, 200);
  },
  /** Met à jour la barre et le temps du chronomètre des cartes. */
  majChrono() {
    const chrono = this.etatSerie.chrono,
      zone = this.zone,
      reste = chrono.fin ? (chrono.fin - Date.now()) / 1000 : (chrono.reste ?? chrono.duree);
    const i = $("#rcBarI", zone),
      affichage = $("#rituelCartesChronoTemps", zone);
    if (!i || !affichage) return;
    i.style.width = Math.max(0, (reste / chrono.duree) * 100) + "%";
    affichage.textContent = this.fmt(reste);
    if (chrono.fin && reste <= 0) {
      clearInterval(this.minut);
      chrono.fin = null;
      chrono.reste = 0;
      affichage.textContent = "Stop ! Crayons levés.";
      $("#rituelCartesChronoDemarrer", zone).textContent = "↺ Recommencer";
      zone.querySelector(".rituelCartesChrono")?.classList.add("fini");
      if (Minuteur.prefs().son) son(SON_FIN);
    }
  },
};

/* ---------- Mot et phrase du jour : un défi par niveau ---------- */
/** Le défi du mot du jour, par niveau. */
const DEFI_MOT = {
  GS: "Frappe les syllabes du mot.",
  CP: "Épelle-le, puis invente une phrase avec ce mot.",
  CE1: "Trouve un mot de la même famille.",
  CE2: "Trouve un synonyme et un contraire.",
  CM1: "Repère son radical, son préfixe ou son suffixe.",
  CM2: "Dans quel registre de langue ? Donne un équivalent familier ou soutenu.",
};
/** Le défi de la phrase du jour, par niveau. */
const DEFI_PHRASE = {
  GS: "Combien de mots dans la phrase ?",
  CP: "Lis la phrase, puis compte ses mots.",
  CE1: "Trouve le verbe et son sujet.",
  CE2: "Transforme la phrase : au pluriel, puis au passé composé.",
  CM1: "Donne la classe des mots, puis repère le sujet, le verbe et les compléments.",
  CM2: "Combien de propositions ? Trouve les verbes conjugués et les mots qui relient les propositions.",
};

/* ---------- Flash Maths : nouvelles représentations, réglages conseillés par niveau ---------- */
declarerRepresentations({
  lettres: {
    nom: "En lettres",
    max: 999999999,
    html: n => `<div class="rituelNombreEnLettres">${nombreEnLettres(n)}</div>`,
  },
  droite: {
    nom: "Droite graduée",
    max: 9999,
    ok: n => n < 100 || (n < 1000 && n % 10 === 0) || n % 100 === 0,
    html: n => droiteFlash(n),
  },
});
/** Dessine une droite graduée autour du nombre pour le rituel de lecture flash. */
function droiteFlash(n) {
  const pas = n < 100 ? 1 : n < 1000 ? 10 : 100,
    debut = Math.floor(n / (pas * 10)) * pas * 10,
    fin = debut + pas * 10,
    position = valeur => 40 + ((valeur - debut) / (fin - debut)) * 520;
  let dessin = `<line x1="30" x2="570" y1="90" y2="90" stroke="#1d2733" stroke-width="3"/>`;
  for (let k = 0; k <= 10; k++) {
    const x = position(debut + k * pas);
    dessin += `<line x1="${x}" x2="${x}" y1="${k % 5 ? 80 : 72}" y2="${k % 5 ? 100 : 108}" stroke="#1d2733" stroke-width="${k % 5 ? 2 : 3}"/>`;
  }
  dessin += `<text x="${position(debut)}" y="140" text-anchor="middle" font-size="30" font-weight="700">${debut}</text><text x="${position(fin)}" y="140" text-anchor="middle" font-size="30" font-weight="700">${fin}</text>`;
  dessin += `<path d="M${position(n)} 70l-12-26h24z" fill="#d23b3b"/>`;
  return `<svg viewBox="0 0 600 160" class="rituelDroiteGraduee">${dessin}</svg>`;
}
/** Le réglage conseillé du Flash Maths par niveau : plage de nombres et représentations. */
const FLASH_CONSEIL = {
  GS: { min: 0, max: 10, representations: ["de", "doigts", "collection"] },
  CP: { min: 0, max: 20, representations: ["de", "doigts", "boite", "collection"] },
  CE1: { min: 20, max: 999, representations: ["lettres", "boite", "droite"] },
  CE2: { min: 100, max: 9999, representations: ["lettres", "droite"] },
  CM1: { min: 1000, max: 999999, representations: ["lettres"] },
  CM2: { min: 10000, max: 999999999, representations: ["lettres"] },
};
/* une représentation n'est proposée que si elle sait montrer ce nombre */

export {
  PALIERS,
  ritNiveau,
  ritPalier,
  nombreALaFrancaise,
  selonPalier,
  RIT_LIGNES,
  ritColonnes,
  ritCouleurLigne,
  ritCouleurQuestion,
  RitSerie,
  RIT_SEYES,
  RitChrono,
  RitCartes,
  DEFI_MOT,
  DEFI_PHRASE,
  FLASH_CONSEIL,
};
