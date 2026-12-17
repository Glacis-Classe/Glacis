/* Préparer › Le jour : le bilan de la journée finie (à gauche) et la préparation du jour suivant (à droite), les reports,
   le bilan en un geste ; l'objet Apres (« après la classe »).
   Trois niveaux, toujours les mêmes mots :
   · la SEMAINE TYPE (emploi du temps, Réglages) : le cadre, rarement modifié
   · le JOUR (cahier journal) : ce qu'on prévoit pour une date ; on l'écrit directement ici
   · le BILAN : ce qui a été fait, avec les notes et les reports
   Le jour est rangé dans cahier-journal/journees.json, le bilan dans suivi/AAAA-MM-JJ.json.
   Couche : fonctions (preparer/). Emploie Préparer, la grille horaire (EdtGrille : le panneau d'une activité), le calque
     de chronobiologie, Annuler, l'édition d'un clic (edition-creneaux.js), les pièces jointes (ressources.js), la
     journée (journee/ : déroulé, modèle, cahier journal, rendu), les documents, les rappels et le mode remplaçant.
   Données : écrit le plan d'un jour par CJ.enregistrerPlan (Store « cj ») et le bilan par Deroule.enregistrer (section
     « deroule » des fichiers du jour).
   Accroches : déclare les actions « bilan » et « reprises » de l'assistant ; s'inscrit auprès du déroulé
     (EcranJournee.declarer : oublierBilan) et des pièces jointes (Ressources.declarerJour).
   Pourquoi ainsi : ce module vient de journee/journee.js ; il ne s'affiche que dans Préparer et emploie la
     grille de Préparer, que la journée ne doit plus importer. brancherPrep est coupé en trois gestes. */

import { ajouterJours, Calendrier, dateDuTexte, lundiDe, memeJour } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Code } from "../coeur/code-protection.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import {
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  plage,
  texteDeLaDate,
  texteDeRecherche,
} from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { Docs, Visionneuse } from "../documents/documents.js";
import { coursDouble, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Rappels } from "../entete/rappels.js";
import { CahierJournalWord } from "../journee/cahier-journal-word.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import {
  Apercu,
  couleur,
  Deroule,
  EcranJournee,
  entreeBilan,
  etatJournee,
  noterBilan,
  STATUTS,
} from "../journee/deroule.js";
import { creneaux, planComplet, planDuJour, prochainJourDeClasse } from "../journee/edt-modele.js";
import { Creneaux, GlisserC } from "../journee/glisser-creneaux.js";
import { documentsLies } from "../journee/rapport.js";
import { lieuTexte, rendreJournee } from "../journee/rendu.js";
import { Annuler } from "./annuler.js";
import { EditionDesCreneaux } from "./edition-creneaux.js";
import { EdtChrono } from "./edt-chrono.js";
import { EdtGrille } from "./edt-grille.js";
import { Preparer } from "./preparer.js";
import { Ressources } from "./ressources.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";

/* le bouton « Reporter la suite… » d'une activité pas (entièrement) faite et pas encore reportée */
function boutonReporterHtml(statut, entree) {
  if (!["partiel", "nonfait", "passe"].includes(statut) || entree?.reporte) return "";
  return html`<button class="btn mini jxRepB" data-rep title="Reporter la suite à un autre jour">${html.brut(svg("flecheCoude"))} Reporter la suite…</button>`;
}

/* une activité déjà reportée : le jour et l'activité où va la suite, et « annuler » */
function reportFaitHtml(entree) {
  if (!entree?.reporte) return "";
  const jour = dateTexte(dateDuTexte(entree.reporte.date)).split(" ").slice(0, 3).join(" ");
  return html`<span class="jxRep">${html.brut(svg("flecheCoude", "iconeSvg iconeDansTexte"))}Reporté au ${jour} (${entree.reporte.titre}) <button class="btn mini" data-annrep>annuler</button></span>`;
}

/* les trois boutons du bilan d'une activité : fait, en partie, pas fait */
function statutsDuBilanHtml(statut) {
  return html`${["fait", "partiel", "nonfait"].map(
    statutPropose =>
      html`<button class="btn${statut === statutPropose ? " on" : ""}" data-statut-seance="${statutPropose}" title="${STATUTS[statutPropose].nom}">${STATUTS[statutPropose].icone}</button>`
  )}`;
}

/* dans la fenêtre des reports : où ira la suite, ou pourquoi elle ne peut pas être reportée d'ici */
function suiteDuReportHtml(libre, suggestion, creneau) {
  if (libre) return `→ ${dateTexte(suggestion.date)} · ${plage(creneau)} · ${creneau.titre}`;
  if (creneau) return "Ce créneau reçoit déjà une suite : à reporter depuis le bilan.";
  return "Aucun créneau de la même matière dans les quatre semaines : à reporter depuis le bilan.";
}

/* d'où vient le jour préparé (préparé ici, cahier journal, ou l'emploi du temps) et le bouton pour l'effacer */
function sourceDuPlanHtml(plan) {
  if (!plan)
    return html`${html.brut(svg("calendrier"))} D'après l'emploi du temps : rien n'est encore préparé pour ce jour.`;
  const source = /^Préparé/.test(plan.source || "") ? plan.source : "Préparé : " + (plan.source || "");
  return html`${html.brut(svg("cahierJ"))} ${source} <button class="btn mini" id="apType" title="Effacer la préparation de ce jour">Revenir à l'emploi du temps</button>`;
}

/* les étiquettes du calendrier et les rappels du jour */
function infosDuJourHtml(tags, rappels) {
  if (!(tags.length || rappels.length)) return "";
  /* un rappel du jour : son icône puis son texte */
  const rappelHtml = rappel => {
    const icone =
      rappel.type === "alarme"
        ? html`${html.brut(svg("cloche"))} ${Rappels.heure(rappel.heure)}`
        : html.brut(svg("notes"));
    return html`<span class="jxRap">${icone} ${rappel.texte}</span>`;
  };
  const etiquettes = tags.map(texte => html.brut(Calendrier.tagHtml(texte)));
  return html`<div class="jxInfo">${etiquettes.flatMap((etiquette, i) => [i ? " " : "", etiquette])}${rappels.map(rappelHtml)}</div>`;
}

/* la pastille du niveau (cours double) ou de l'activité en parallèle d'une carte */
function pastilleDeNiveauHtml(seance) {
  if (coursDouble()) {
    const deuxieme = seance.niveau && seance.niveau !== niveauxClasse()[0] ? " n2" : "";
    return html`<span class="pastilleNiveau${deuxieme}${seance.niveau ? "" : " tous"}">${seance.niveau || "Tous"}</span>`;
  }
  if (seance.parallele)
    return html`<span class="pastilleNiveau pastilleParallele" title="En même temps que l'activité de la classe (atelier, groupe)">∥</span>`;
  return "";
}

/* une pause du jour : une bande rayée avec son heure, son titre et ses horaires */
function carteDePauseHtml(seance, i) {
  return html`<div class="ligneJour journeePause" data-ci="${i}" style="--c:${couleur(seance.type)}" title="Cliquer : modifier"><span class="h" \
data-poi title="Glisser pour déplacer · clic : modifier">${heureTexte(minutesDepuisMinuit(seance.debut))}</span>\
<span class="jxPzT">${html.brut(svg(seance.icone || "soleil"))}<b class="creneauTitre">${seance.titre}</b><span class="creneauPlage">${plage(seance)}</span></span></div>`;
}

/* ---------- l'écran « Après la classe » : Bilan (à gauche) et Préparer (à droite) ---------- */
/** « Après la classe » (Préparer › Le jour) : le bilan d'un jour (htmlBilan, brancherBilan, reports) et la préparation d'un jour (htmlPrep, brancherPrep) ; enregistrerPlan écrit le plan d'un jour. */
const Apres = {
  /** Fait redessiner le bilan et la préparation au prochain rendu (les autres modules n'écrivent pas sig). */
  oublierDessin() {
    this.sig = "";
  },
  prep: false,
  datePrep: null,
  sig: "",
  /** Cherche le dernier jour de classe avant la date donnée. */
  dernierJourClasse(date) {
    let x = new Date(date);
    for (let k = 0; k < 15; k++) {
      if (Calendrier.estEcole(x) && creneaux(x)?.length) return x;
      x = ajouterJours(x, -1);
    }
    return null;
  },
  /** Le jour dont on fait le bilan. */
  jourBilan(e) {
    const auj = maintenant();
    if (e.type === "apres") return auj;
    if (this.prep && e.type === "cours") return null;
    const x = this.dernierJourClasse(ajouterJours(auj, -1));
    return x && (+auj - +x) / 864e5 < 8 ? x : null;
  },
  /** Le jour à préparer. */
  jourPrep(e) {
    if (this.datePrep) return this.datePrep;
    const auj = maintenant();
    if (e.type === "apres" || (this.prep && e.type === "cours")) return prochainJourDeClasse(auj);
    if (e.type === "off") return e.jour || prochainJourDeClasse(auj);
    return prochainJourDeClasse(auj);
  },
  /** Lit les données d'un jour. */
  async donneesJour(date) {
    return memeJour(date, maintenant())
      ? jour()
      : (await Store.lireCle(Store.cleJour(date))) || { date: texteDeLaDate(date), absents: [] };
  },
  /** Modifie le déroulé d'un jour et l'enregistre. */
  async modJour(date, action) {
    const deroule = structuredClone((await this.donneesJour(date)).deroule) || { i: 0, debut: null, journal: [] };
    deroule.journal ||= [];
    action(deroule);
    Deroule.enregistrer(deroule, date);
  },
  /* dans l'onglet Préparer, c'est lui qui redessine (preparer.js) : on lui passe le jour demandé */
  laisserAPreparer(force) {
    if (this.datePrep) {
      Preparer.retablir({ date: this.datePrep });
      Preparer.retablir({ lundi: lundiDe(this.datePrep) });
      this.datePrep = null;
    }
    if (force) Preparer.plusTard();
  },
  /* ce qui, s'il change, demande de redessiner le bilan et la préparation */
  signature(e, dateBilan, datePrep, donneesBilan) {
    return JSON.stringify([
      e.type,
      this.prep,
      dateBilan && texteDeLaDate(dateBilan),
      datePrep && texteDeLaDate(datePrep),
      donneesBilan?.deroule?.journal,
      dateBilan && creneaux(dateBilan),
      datePrep && creneaux(datePrep),
      datePrep && planDuJour(datePrep)?.source,
      Docs.index.length,
    ]);
  },
  /** Dessine le bilan de la veille et la préparation du lendemain. */
  async rendre(e, force) {
    if (vue === "prep") return this.laisserAPreparer(force);
    const ecranJournee = $("#vJournee");
    let zone = $("#apres", ecranJournee);
    if (!zone) {
      zone = el("div", { id: "apres" });
      ecranJournee.append(zone);
    }
    if (!force && zone.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName))
      return;
    const dateBilan = this.jourBilan(e),
      datePrep = this.jourPrep(e);
    const donneesBilan = dateBilan ? await this.donneesJour(dateBilan) : null;
    const sig = this.signature(e, dateBilan, datePrep, donneesBilan);
    if (!force && sig === this.sig) return;
    this.sig = sig;
    $("#vuePreparer .ppJour")?.remove(); // un seul #apBilan / #apPrep dans la page : Préparer redessine le sien à son ouverture
    const bilan =
      dateBilan && html`<div class="card journeeBilan" id="apBilan">${this.htmlBilan(dateBilan, donneesBilan)}</div>`;
    const preparation = datePrep ? this.htmlPrep(datePrep) : html`<p class="small">Aucun jour de classe prévu.</p>`;
    zone.innerHTML = html`${bilan}<div class="card journeePreparation" id="apPrep">${preparation}</div>`;
    zone.classList.toggle("journeeSeule", !dateBilan);
    if (dateBilan) this.brancherBilan(dateBilan, donneesBilan, zone);
    if (datePrep) this.brancherPrep(datePrep, zone);
  },
  /* ----- bilan ----- */
  htmlBilan(date, j) {
    const planJour = creneaux(date) || [],
      journal = j.deroule?.journal || [],
      acts = planJour.map((seance, i) => ({ seance, i })).filter(entree => entree.seance.type !== "pause");
    const ent = i => entreeBilan(journal, planJour[i], i);
    const faits = acts.filter(act => ent(act.i)?.statut).length,
      auj = memeJour(date, maintenant());
    const aide =
      auj &&
      this.prep === false &&
      etatJournee().type === "apres" &&
      html`<p class="small jxAide">La journée est finie. En une minute : cochez ce qui n'a pas été fait, notez ce qui compte, reportez ce qui reste à faire.</p>`;
    const lignes = acts.map(({ seance, i }) => this.ligneDuBilanHtml(seance, i, ent(i)));
    return html`<div class="journeeEntete"><div><div class="etiquetteTitre">Bilan</div><h2>${auj ? "Aujourd'hui" : majuscule(dateTexte(date))}</h2></div><span style="flex:1"></span>
        <span class="small">${faits} / ${acts.length} renseignées</span><button class="btn" id="apTout" \
title="Marquer comme faites toutes les activités pas encore renseignées">${html.brut(svg("coche"))} Tout le reste est fait</button></div>
      ${aide}
      <div class="journeeListe">${lignes}</div>`;
  },
  /* une activité du bilan : sa note, son report éventuel et les boutons fait / en partie / pas fait */
  ligneDuBilanHtml(seance, i, x) {
    const statut = x?.statut;
    const detail =
      (seance.contenu || seance.detail) && html`<span class="small">${seance.contenu || seance.detail}</span>`;
    const remplacant = x?.noteRemplacant && html`<span class="small jxRemp">Remplaçant·e : ${x.noteRemplacant}</span>`;
    return html`<div class="ligneJour${statut ? " st-" + statut : ""}" data-rang-ligne="${i}">
          <div class="pictoActivite" style="background:${couleur(seance.type)}">${html.brut(svg(seance.icone))}</div>
          <div class="journeeTexte"><b>${seance.titre}</b>${detail}
            <input class="jxNote" placeholder="Note (à reprendre, élèves à revoir…)" value="${x?.note || ""}">
            ${remplacant}
            ${boutonReporterHtml(statut, x)}
            ${reportFaitHtml(x)}</div>
          <div class="journeeStatut boutonsSegmentes">${statutsDuBilanHtml(statut)}</div>
          </div>`;
  },
  /** Branche les boutons du bilan. @param {Date} date @param {object} j @param {ParentNode} [racine] */
  brancherBilan(date, j, racine = document) {
    const bloc = $("#apBilan", racine),
      planJour = creneaux(date) || [];
    /** Écrit une valeur dans le déroulé du jour. */
    const ecrire = (i, action) =>
      this.modJour(date, deroule => {
        noterBilan(deroule.journal, planJour[i], i, action);
        deroule.journal = deroule.journal.filter(
          entree => entree.statut || entree.note || entree.noteRemplacant || entree.reporte
        );
      }).then(() => this.rendre(etatJournee(), true));
    bloc.querySelectorAll(".ligneJour").forEach(ligne => {
      const i = +ligne.dataset.rangLigne;
      ligne.querySelectorAll("[data-statut-seance]").forEach(
        element =>
          (element.onclick = () =>
            ecrire(i, x => {
              x.statut = x.statut === element.dataset.statutSeance ? undefined : element.dataset.statutSeance;
              if (!x.statut) delete x.statut;
            }))
      );
      const n = $(".jxNote", ligne);
      n.onfocus = async () => {
        if (!Remplacant.actif && !(await Code.exiger("Notes de l'enseignant"))) n.blur();
      };
      n.onkeydown = evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") n.blur();
      };
      n.onchange = () =>
        ecrire(i, x => {
          const champ = Remplacant.actif ? "noteRemplacant" : "note",
            texte = n.value.trim();
          if (texte) x[champ] = texte;
          else delete x[champ];
        });
      $("[data-rep]", ligne)?.addEventListener("click", () => this.reporter(date, i));
      $("[data-annrep]", ligne)?.addEventListener("click", () => this.annulerReport(date, i));
    });
    $("#apTout", bloc).onclick = () => this.toutFait(date).then(() => this.rendre(etatJournee(), true));
  },
  /* « Tout le reste est fait » : note faites les activités sans statut ; rend celles qui viennent d'être notées
     (identifiant, sinon rang), pour pouvoir le défaire (assistant : « Bilan en un geste ») */
  async toutFait(date) {
    const planJour = creneaux(date) || [],
      notees = [];
    await this.modJour(date, deroule => {
      planJour.forEach((seance, i) => {
        if (seance.type !== "pause")
          noterBilan(deroule.journal, seance, i, x => {
            if (!x.statut) {
              x.statut = "fait";
              notees.push(seance.id || i);
            }
          });
      });
    });
    return notees;
  },
  /** Remet à faire les activités notées comme faites. */
  async defaireFait(date, notees) {
    const planJour = creneaux(date) || [];
    await this.modJour(date, deroule => {
      planJour.forEach((seance, i) => {
        if (!notees.includes(seance.id || i)) return;
        const x = entreeBilan(deroule.journal, seance, i);
        if (x?.statut === "fait") delete x.statut;
      });
      deroule.journal = deroule.journal.filter(
        entree => entree.statut || entree.note || entree.noteRemplacant || entree.reporte
      );
    });
  },
  /* après un changement fait hors de l'écran du bilan (assistant) : l'Accueil, ses cases « faite » et Préparer se redessinent */
  rafraichir() {
    this.sig = "";
    rendreJournee(true);
    return this.rendre(etatJournee(), true);
  },
  ouvrirBilan(date) {
    Preparer.montrerBilan(true);
    Preparer.ouvrir("jour", date);
  },
  /* ----- reports : la suite d'une activité va au prochain créneau de la même matière ----- */
  suggestion(dateDepart, seance) {
    for (let x = ajouterJours(dateDepart, 1), k = 0; k < 28; k++, x = ajouterJours(x, 1)) {
      const planJour = creneaux(x);
      if (!planJour) continue;
      let j = planJour.findIndex(creneau => texteDeRecherche(creneau.titre) === texteDeRecherche(seance.titre));
      if (j < 0 && !["pause", "rituel"].includes(seance.type))
        j = planJour.findIndex(creneau => creneau.type === seance.type);
      if (j >= 0) return { date: x, j };
    }
    return null;
  },
  /** Reporte une activité à un autre jour. */
  async reporter(dateDepart, i) {
    const seance = creneaux(dateDepart)[i],
      sug = this.suggestion(dateDepart, seance),
      defaut = sug?.date || prochainJourDeClasse(dateDepart);
    const ligne = await Dialogue.ouvrir(
      html`<h3>↪ Reporter : ${seance.titre}</h3><p class="small">La suite sera écrite en tête du créneau choisi, dans la préparation de ce jour-là.</p>
      <label>Jour <input type="date" id="jourReport" value="${texteDeLaDate(defaut)}"></label> <label>Créneau <select id="reportJourneeCreneau"></select></label>
      <label>Ce qu'il reste à faire <input type="text" id="reportJourneeTexte" value="${seance.contenu || seance.titre}" style="width:100%"></label>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Reporter</button></div>`,
      (dialogue, fermer) => {
        dialogue.dataset.tour = "bilan.report"; // repère des tutoriels
        const remplir = () => {
          const x = dateDuTexte($("#jourReport", dialogue).value),
            planJour = (x && creneaux(x)) || [];
          const choisi = sug && texteDeLaDate(sug.date) === texteDeLaDate(x) ? sug.j : -1;
          $("#reportJourneeCreneau", dialogue).innerHTML = planJour.length
            ? html`${planJour.map(
                (creneau, j) =>
                  html`<option value="${j}"${j === choisi ? html` selected` : ""}>${plage(creneau)} · ${creneau.titre}</option>`
              )}`
            : html`<option value="">Pas de classe ce jour-là</option>`;
        };
        remplir();
        $("#jourReport", dialogue).onchange = remplir;
        dialogue.addEventListener("keydown", evenement => evenement.stopPropagation());
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () => {
          const x = $("#jourReport", dialogue).value,
            j = $("#reportJourneeCreneau", dialogue).value;
          if (!x || j === "") return toast("Choisissez un jour de classe et un créneau.", "warn");
          fermer({ date: dateDuTexte(x), j: +j, texte: $("#reportJourneeTexte", dialogue).value.trim() });
        };
      }
    );
    if (!ligne) return;
    const creneau = await this.ecrireReport(dateDepart, i, ligne);
    if (!creneau) return toast("Ce créneau n'existe plus : rouvrez la fenêtre de report.", "warn");
    toast(html`Reporté au ${dateTexte(ligne.date)} (${creneau.titre}).`);
    this.rendre(etatJournee(), true);
  },
  /* écrit un report : r = {d (jour), j (rang dans creneaux(d)), t (ce qu'il reste à faire)} ; rend l'activité d'arrivée */
  async ecrireReport(dateDepart, i, ligne) {
    const seance = creneaux(dateDepart)[i],
      tout = planComplet(ligne.date),
      plan = structuredClone(tout),
      creneau = plan[tout.indexOf(creneaux(ligne.date)[ligne.j])],
      court = `${JOURS[dateDepart.getDay()]} ${dateDepart.getDate()}`;
    if (!seance || !creneau) return null;
    creneau.report = { de: texteDeLaDate(dateDepart), titre: seance.titre, avant: creneau.contenu || "" };
    creneau.contenu = `↪ Suite de ${court} : ${ligne.texte || seance.titre}${creneau.contenu ? " · puis : " + creneau.contenu : ""}`;
    this.enregistrerPlan(ligne.date, plan, true);
    await this.modJour(dateDepart, deroule =>
      noterBilan(deroule.journal, seance, i, x => {
        x.reporte = { date: texteDeLaDate(ligne.date), titre: creneau.titre };
      })
    );
    return creneau;
  },
  /* activités d'un jour notées en partie, pas faites ou passées, sans report (même règle que le conseil de l'assistant) */
  aReprendre(dateDepart, j) {
    const journal = j?.deroule?.journal || [];
    return (creneaux(dateDepart) || [])
      .map((seance, i) => ({ seance, i, x: entreeBilan(journal, seance, i) }))
      .filter(
        ({ seance, x }) =>
          seance.type !== "pause" &&
          x &&
          (x.id ? x.id === seance.id : x.titre === seance.titre) &&
          ["partiel", "nonfait", "passe"].includes(x.statut) &&
          !x.reporte
      );
  },
  /* reports groupés (assistant : « Reporter les reprises ») : chaque reprise avec le créneau où elle irait ; rien n'est
     écrit avant « Reporter » ; rend les rangs des activités reportées, ou null */
  async reporterPlusieurs(dateDepart) {
    const pris = new Set(),
      liste = this.aReprendre(dateDepart, await this.donneesJour(dateDepart)).map(option => {
        const sug = this.suggestion(dateDepart, option.seance),
          creneau = sug && creneaux(sug.date)[sug.j],
          k = sug && texteDeLaDate(sug.date) + "|" + sug.j;
        const libre = !!creneau && !creneau.report && !pris.has(k);
        if (libre) pris.add(k); // un créneau ne reçoit qu'une suite : la deuxième se reporte à la main
        return { ...option, sug, creneau, libre };
      });
    if (!liste.length) return null;
    const ligne = await Dialogue.ouvrir(
      html`<h3>↪ Reporter la suite des activités</h3><p class="small">Bilan du ${dateTexte(dateDepart)}. La suite \
de chaque activité cochée sera écrite en tête du créneau indiqué, dans la préparation de ce jour-là. \
Rien n'est écrit avant « Reporter ».</p>
      <div class="rpGroupe">${liste.map(
        ({ seance, i, x, sug, creneau, libre }) =>
          html`<label class="rpLigne${libre ? "" : " sans"}">\
<input type="checkbox" data-report-creneau="${i}"${libre ? html` checked` : html` disabled`}>\
<span><b>${seance.titre}</b> <span class="small">${(STATUTS[x.statut]?.nom || "").toLowerCase()}</span>
        <small>${suiteDuReportHtml(libre, sug, creneau)}</small></span></label>`
      )}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Reporter</button></div>`,
      (dialogue, fermer) => {
        dialogue.dataset.tour = "bilan.reports";
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () =>
          fermer(
            [...dialogue.querySelectorAll("[data-report-creneau]:checked")].map(
              caseCochee => +caseCochee.dataset.reportCreneau
            )
          );
      }
    );
    if (!ligne?.length) return null;
    const faits = [];
    for (const option of liste) {
      if (!option.libre || !ligne.includes(option.i)) continue;
      if (
        await this.ecrireReport(dateDepart, option.i, {
          date: option.sug.date,
          j: option.sug.j,
          texte: option.seance.contenu || option.seance.titre,
        })
      )
        faits.push(option.i);
    }
    return faits.length ? faits : null;
  },
  /** Annule le report d'une activité. */
  async annulerReport(dateDepart, i) {
    const seanceDepart = creneaux(dateDepart)?.[i],
      j = await this.donneesJour(dateDepart),
      x = entreeBilan(j.deroule?.journal, seanceDepart, i);
    if (!x?.reporte) return;
    const dateReport = dateDuTexte(x.reporte.date),
      plan = structuredClone(planComplet(dateReport) || []),
      creneau = plan.find(seance => seance.report?.de === texteDeLaDate(dateDepart) && seance.report.titre === x.titre);
    if (creneau) {
      creneau.contenu = creneau.report.avant;
      delete creneau.report;
      if (!creneau.contenu) delete creneau.contenu;
      this.enregistrerPlan(dateReport, plan, true);
    }
    await this.modJour(dateDepart, deroule => {
      const y = entreeBilan(deroule.journal, seanceDepart, i);
      if (y) delete y.reporte;
    });
    this.rendre(etatJournee(), true);
  },
  /* le plan d'un jour : écrit par le cahier journal (CJ.enregistrerPlan, journee/cahier-journal.js), que les autres
     outils de Préparer appellent directement (ils n'importent pas ce module, qui les importe) */
  enregistrerPlan(date, plan, complet) {
    CahierJournal.enregistrerPlan(date, plan, complet);
  },
  /* ----- préparer un jour ----- */
  htmlPrep(date) {
    const planJour = planComplet(date) || [],
      plan = planDuJour(date),
      tags = Calendrier.tags(date),
      rap = Rappels.liste().filter(
        rappel => Rappels.concerne(rappel, date) && (rappel.type === "alarme" || Rappels.notesVisibles())
      );
    const enCours = this.prep && etatJournee().type === "cours";
    const premier = planJour.findIndex(
      seance => seance.type !== "pause" && !(seance.niveau && !niveauxClasse().includes(seance.niveau))
    ); // repère @prep.contenu
    const retour = enCours
      ? html`<button class="btn" id="apRetour">${html.brut(svg("precedent"))} Revenir à la journée en cours</button>`
      : "";
    const word =
      vue === "prep"
        ? ""
        : html`<button class="btn" id="apWord" title="Créer le cahier journal Word de cette semaine, déjà rempli avec l'emploi du temps et ce qui est préparé">${html.brut(svg("word"))} Cahier \
journal Word</button>`;
    return html`<div class="journeeEntete" data-tour="prep.date"><div><div class="etiquetteTitre">Préparer</div>\
<h2><button class="btn nav" data-jour-preparation="-1" title="Jour de classe précédent">‹</button> ${majuscule(dateTexte(date))} \
<button class="btn nav" data-jour-preparation="1" title="Jour de classe suivant">›</button></h2>\
</div><span style="flex:1"></span>
        ${retour}
        ${word}<button class="btn" id="apVoir" title="Voir cette journée sur l'Accueil, comme en classe (aperçu : rien n'est enregistré)">${html.brut(svg("oeil"))} Voir en classe</button>
        <span class="journeeEnteteVide"></span></div>
      <div class="jxSrc small"><span class="jxSrcL">${sourceDuPlanHtml(plan)}</span>
        Ce qui est écrit ici ne vaut que pour ce jour : l'emploi du temps ne change pas. Un clic sur une \
activité ouvre son panneau (titre, matière, horaires, description…), le même que dans l'emploi du temps.</div>
      ${infosDuJourHtml(tags, rap)}
      <div class="journeeListe" data-tour="prep.liste">${Creneaux.html(planJour, (i, seance) => this.cartePrep(seance, i, i === premier, date))}<button class="btn edAdd" \
data-add title="Ajouter une activité après la dernière">${html.brut(svg("ajouter"))} Ajouter une activité</button></div>`;
  },
  /* une activité du jour : la même carte que la grille de Préparer (11 novembre 2026) — teinte et liseré de la matière,
     horaire à côté du titre, description de l'emploi du temps, puis « Séance du jour » et « Matériel » à écrire ; une
     pause est une bande rayée. Un clic hors des champs ouvre le panneau commun (preparer/edt-grille.js) ; l'heure se
     glisse pour déplacer l'activité (glisser-creneaux.js). */
  cartePrep(seance, i, premier, date) {
    if (seance.niveau && !niveauxClasse().includes(seance.niveau)) return "";
    const niveau = pastilleDeNiveauHtml(seance);
    if (seance.type === "pause") return carteDePauseHtml(seance, i);
    const pastilleHtml = EdtChrono.pastille(seance, date),
      lieu = lieuTexte(seance),
      contenu = premier ? html` data-tour="prep.contenu"` : "";
    return html`<div class="ligneJour jxPrep${seance.report ? " jxRp" : ""}${seance.parallele ? " pll" : ""}" data-rang-ligne="${i}" data-ci="${i}" style="--c:${couleur(seance.type)}">
      <span class="h" data-poi title="Glisser pour déplacer l'activité · clic : la modifier">${html.brut(pastilleHtml)}${heureTexte(minutesDepuisMinuit(seance.debut))}</span>\
<div class="pictoActivite" style="background:${couleur(seance.type)}" title="Cliquer : modifier l'activité">${html.brut(svg(seance.icone))}</div>
      <div class="journeeTexte"><div class="journeeTitre" title="Cliquer : titre, matière, horaires, description…">${niveau}<b class="creneauTitre">${seance.titre}</b>\
<span class="creneauPlage">${plage(seance)}</span>${lieu && html`<span class="lieuActivite">${lieu}</span>`}</div>
        ${seance.detail && html`<div class="journeeDetail">${seance.detail}</div>`}
        <textarea class="journeeContenu"${contenu} rows="1" placeholder="Séance du jour : ce que je fais ce jour-là" aria-label="Séance du jour">${seance.contenu || ""}</textarea>
        <input class="journeeMateriel" placeholder="Matériel à préparer" aria-label="Matériel" value="${seance.materiel || ""}">
        <span class="jxDocs"></span></div></div>`;
  },
  /** Branche les boutons de la préparation. @param {Date} date @param {ParentNode} [racine] */
  brancherPrep(date, racine = document) {
    const bloc = $("#apPrep", racine),
      planJour = planComplet(date) || [];
    bloc.querySelectorAll("[data-jour-preparation]").forEach(
      element =>
        (element.onclick = () => {
          let y = new Date(date);
          for (let k = 0; k < 60; k++) {
            y = ajouterJours(y, +element.dataset.jourPreparation);
            if (creneaux(y)?.length) break;
          }
          this.datePrep = y;
          this.rendre(etatJournee(), true);
        })
    );
    $("#apRetour", bloc)?.addEventListener("click", () => {
      this.prep = false;
      this.datePrep = null;
      rendreJournee(true);
    });
    $("#apType", bloc)?.addEventListener("click", async () => {
      if (
        !(await Dialogue.confirmer(
          html`Effacer la préparation du ${dateTexte(date)} et revenir à l'emploi du temps ?`,
          {
            ok: "Revenir à l'emploi du temps",
            danger: true,
          }
        ))
      )
        return;
      const message = html`${majuscule(dateTexte(date))} : retour à l'emploi du temps.`;
      await Annuler.lot(Annuler.texte(message), () => CahierJournal.effacerJour(date), message);
      this.rendre(etatJournee(), true);
    });
    this.brancherPrepListe(date, bloc);
    this.brancherPrepLignes(date, bloc, planJour);
    /* cahier journal Word de la semaine (cahier-journal-word.js), aperçu en classe (Apercu), ressources jointes (visualisation.js) */
    const w = $("#apWord", bloc);
    if (w) w.onclick = () => CahierJournalWord.exporter(date);
    const x = $("#apVoir", bloc);
    if (x) x.onclick = () => Apercu.ouvrir(date);
    Ressources.brancherPrep(date, bloc);
  },
  /* la liste des activités du jour : glisser, l'édition d'un clic, le panneau de la grille ; chaque changement s'annule
     (preparer/annuler.js) : le message qui suit porte « Annuler » */
  brancherPrepListe(date, bloc) {
    /* l'activité en cours reste la même et la Journée suit : EdtDonnees.ecrireCj (edt-modele.js) */
    const ecrire = Annuler.envelopper(
      (niveau, message) => {
        this.enregistrerPlan(date, niveau, true);
        if (message) toast(message);
        this.rendre(etatJournee(), true);
      },
      `du ${dateTexte(date)}`
    );
    const lire = () => planComplet(date) || [],
      liste = $(".journeeListe", bloc);
    GlisserC.brancher(liste, { lire, ecrire });
    /* titre, matière, horaires, niveau, description, lieu, séance du jour, documents… : le panneau de la grille
       (preparer/edt-grille.js), commun à La semaine et à l'emploi du temps ; il reste sur son activité quand la liste est redessinée */
    const cle = "jour:" + texteDeLaDate(date),
      colonne = {
        cle,
        nomJour: `${majuscule(JOURS[date.getDay()])} ${date.getDate() === 1 ? "1er" : date.getDate()}`,
        lire,
        ecrire,
      };
    /** Ouvre l'éditeur d'une activité. */
    const ouvrir = (i, nouveau) => {
      const seance = lire()[i];
      if (!seance) return;
      EdtGrille.retablir({ cols: [colonne] });
      EdtGrille.retablir({ quoi: "jour" });
      EdtGrille.retablir({ selection: { cle, id: seance.id, i, nouveau: !!nouveau } });
      EdtGrille.panneau();
    };
    EditionDesCreneaux.brancher(liste, { lire, ecrire, ouvrir: i => ouvrir(i, true) });
    liste.addEventListener("click", evenement => {
      if (Date.now() - (GlisserC.fin || 0) < 350) return;
      if (
        evenement.target.closest(
          "textarea, input, button, a, select, .jxRess, .jxDocs, [data-ins], [data-lib], [data-add]"
        )
      )
        return;
      const cible = evenement.target.closest(".ligneJour[data-ci]");
      if (cible) ouvrir(+cible.dataset.ci);
    });
    if (EdtGrille.selection?.cle?.startsWith("jour:")) {
      if (EdtGrille.selection.cle !== cle) EdtGrille.fermer();
      else {
        EdtGrille.retablir({ cols: [colonne] });
        EdtGrille.retablir({ quoi: "jour" });
        if (!$("#panneauEdit")?.contains(document.activeElement)) EdtGrille.panneau();
        else $(`.ligneJour[data-ci="${EdtGrille.selection.i}"]`, bloc)?.classList.add("elementChoisi");
      }
    }
  },
  /* sous chaque activité : la séance du jour (contenu), le matériel, les documents liés */
  brancherPrepLignes(date, bloc, planJour) {
    bloc.querySelectorAll(".ligneJour.jxPrep").forEach(ligne => {
      const i = +ligne.dataset.rangLigne,
        seance = planJour[i],
        champContenu = $(".journeeContenu", ligne),
        champMateriel = $(".journeeMateriel", ligne);
      const ajuster = () => {
        champContenu.style.height = "auto";
        champContenu.style.height = champContenu.scrollHeight + "px";
      };
      ajuster();
      champContenu.oninput = ajuster;
      [champContenu, champMateriel].forEach(saisie => {
        saisie.onkeydown = evenement => {
          if (evenement.key === "Escape") {
            saisie.blur();
            return;
          } // Échap quitte le champ (et ferme le panneau)
          evenement.stopPropagation();
          if (evenement.key === "Enter" && (saisie === champMateriel || !evenement.shiftKey)) {
            evenement.preventDefault();
            saisie.blur();
          }
        };
        saisie.onchange = () => {
          const plan = structuredClone(planComplet(date));
          const creneau = plan[i];
          const champ = saisie === champContenu ? "contenu" : "materiel",
            texte = saisie.value.trim();
          if (texte) creneau[champ] = texte;
          else delete creneau[champ];
          Annuler.lot(`${champ === "contenu" ? "Contenu" : "Matériel"} de « ${seance.titre} »`, () =>
            this.enregistrerPlan(date, plan, true)
          );
        };
      });
      documentsLies(seance).forEach(document => {
        const k = el(
          "button",
          { class: "btn mini boutonDocumentCreneau" },
          html`${html.brut(svg("fichier"))} ${document.nom.replace(/\.[^.]+$/, "")}`
        );
        k.onclick = async () => Visionneuse.ouvrirFichier(await document.h.getFile(), null, document.nom);
        $(".jxDocs", ligne).append(k);
      });
    });
  },
};
/* joindre un document à une activité de « Le jour » redessine cet écran (preparer/ressources.js, chargé avant ce
   module : il ne l'importe pas, et ce module l'importe) */
Ressources.declarerJour({ rendre: (e, force) => Apres.rendre(e, force) });
/* le déroulé de la journée et le cahier journal (journee/) font redessiner le bilan en entier (ils n'importent pas ce module) */
EcranJournee.declarer({ oublierBilan: () => Apres.oublierDessin() });
/* pas de modification depuis la Journée : le bouton « Modifier » disparaît */
$("#btnPlan")?.classList.add("hidden");

/* ---------- actions de l'assistant (registre coeur/actions.js) : le bilan en un geste, les reports groupés ---------- */
Actions.declarer({
  id: "bilan",
  rang: 70,
  nom: "Bilan en un geste",
  icone: "cahierJ",
  priorite: 60,
  rappel: true,
  description:
    "Quand des activités d’une journée finie n’ont pas de bilan : « Tout est fait » les note faites d’un clic (annulable), « Je détaille » ouvre le bilan.",
  /** Dit quand cette tâche se déclenche. */
  quand(seance, contexte) {
    if (!contexte.bilan) return null;
    const date = contexte.bilanDate,
      n = contexte.bilan;
    return {
      cle: "bilan:" + texteDeLaDate(date),
      date: texteDeLaDate(date),
      titre: `${n} activité${n > 1 ? "s" : ""} sans bilan renseigné`,
      raison:
        `Bilan du ${dateTexte(date)} : l’absence de statut ne signifie pas que l’activité n’a pas été ` +
        `faite. « Tout est fait » note faites les activités sans statut ; « Je détaille » ouvre le bilan.`,
      bouton: "Tout est fait",
      gestes: [{ nom: "Je détaille", faire: () => Apres.ouvrirBilan(date) }],
    };
  },
  /** Fait la tâche. */
  async faire(option) {
    const date = dateDuTexte(option.date),
      notees = await Apres.toutFait(date);
    if (!notees.length) return null;
    await Apres.rafraichir();
    return {
      texte: `Bilan du ${dateTexte(date)} : ${notees.length} activité${notees.length > 1 ? "s notées faites" : " notée faite"}`,
      donnees: { date: option.date, notees },
    };
  },
  async annuler(x) {
    await Apres.defaireFait(dateDuTexte(x.date), x.notees);
    await Apres.rafraichir();
  },
});
Actions.declarer({
  id: "reprises",
  rang: 80,
  nom: "Reporter les reprises",
  icone: "historique",
  priorite: 70,
  rappel: true,
  description:
    "Quand des activités sont notées en partie ou pas faites : montre où irait la suite de chacune (prochain créneau de la même matière) et l’écrit après votre accord.",
  /** Dit quand cette tâche se déclenche. */
  quand(seance, contexte) {
    if (!contexte.reprises) return null;
    const date = contexte.bilanDate,
      n = contexte.reprises;
    return {
      cle: "reprises:" + texteDeLaDate(date),
      date: texteDeLaDate(date),
      titre: `${n} activité${n > 1 ? "s" : ""} à examiner pour une reprise`,
      raison: `Bilan du ${dateTexte(date)} : activités marquées en partie ou non faites, sans report enregistré. « Reporter la suite… » montre d’abord où irait chacune.`,
      bouton: "Reporter la suite…",
      gestes: [{ nom: "Voir le bilan", faire: () => Apres.ouvrirBilan(date) }],
    };
  },
  /** Fait la tâche. */
  async faire(option) {
    const date = dateDuTexte(option.date),
      faits = await Apres.reporterPlusieurs(date);
    if (!faits) return null;
    await Apres.rafraichir();
    return {
      texte: `${faits.length} reprise${faits.length > 1 ? "s reportées" : " reportée"} (bilan du ${dateTexte(date)})`,
      donnees: { date: option.date, rangs: faits },
    };
  },
  async annuler(x) {
    for (const i of x.rangs) await Apres.annulerReport(dateDuTexte(x.date), i);
    await Apres.rafraichir();
  },
});

export { Apres };
