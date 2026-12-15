/* La série de cartes d'un rituel (Calcul mental, Fluence, Explorer un nombre, Date) : réglages (nombre, minuteur,
   questions), tirage armé ou non, plan à plastifier, feuille imprimable et corrigé (RitSerie).
   Couche : fonctions (rituels/).
   Données : lit et écrit les réglages des séries (section « rituels » des préférences, par ritPrefs et ritRegler).
   Accroches : aucune.
   Pourquoi ainsi : sortie de rituels-multi-niveaux.js, qui ne garde que ce que tout le dossier emploie et n'importe plus
     aucun rituel (voir son en-tête). */

import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Dialogue } from "../coeur/dialogues.js";
import { ritPrefs, ritRegler } from "./rituels.js";
import {
  RIT_LIGNES,
  RIT_SEYES,
  ritColonnes,
  ritCouleurLigne,
  ritCouleurQuestion,
  ritNiveau,
} from "./rituels-multi-niveaux.js";
import { Rituels } from "./onglet-rituels.js";
import { ritImprimer, RitMemo } from "./garder-imprimer.js";

/* ---------- SOCLE COMMUN DES RITUELS EN CARTES ----------
   Calcul mental, Fluence calcul, Nombre du jour et Date du jour partagent :
   · les RÉGLAGES DE LA SÉRIE, dans ritPrefs().series[id] : n (nombre d'éléments : Calcul, Fluence), minuteur (secondes,
     0 : sans ; il part avec chaque « Nouvelle série »), questions[niveau] (questions choisies : Nombre, Date ; absent :
     celles de la période). Calcul mental lit aussi l'ancien emplacement ritPrefs().calcul (emplacement des versions anciennes) ;
   · des CARTES DE COULEURS CLAIRES NUMÉROTÉES (RitCartes, s.lignes) : une couleur par ligne pour une série de calculs,
     une couleur par question pour Nombre et Date (s.lignes = "carte"), pour s'y repérer (« la ligne jaune », « le 5 ») ;
   · le PLAN À PLASTIFIER (RitSerie.plan) : la grille du tableau avec des cases réponse (Calcul, Fluence), ou des encadrés
     numérotés de couleurs différentes, une question par encadré (Nombre, Date) ; sans champ « Prénom », A4 paysage ou deux plans A5 par feuille. */
const RIT_MINUTEURS = [0, 30, 60, 90, 120, 180, 300];
/** Écrit une durée en secondes de façon lisible (« 45 s » ou « 1 min 30 »). */
function ritDuree(secondes) {
  if (secondes < 60) return `${secondes} s`;
  return secondes % 60 ? `${Math.floor(secondes / 60)} min ${secondes % 60}` : `${secondes / 60} min`;
}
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
     lettres) prend deux colonnes sur la première ligne, la case du nombre du jour vient au-dessous ; sans question large, le nombre du jour ouvre la grille. Sans centre : 2 colonnes jusqu'à 4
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

export { RitSerie };
