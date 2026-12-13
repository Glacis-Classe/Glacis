/* L'assistant, ce qu'il lit et conseille : le contexte du moment (contexte : appel, bilan, préparation, documents joints),
   la sonde de la journée (sonde : ce qui se passe, lu par les actions du registre et par le test « assistant_sonde »), les
   conseils du jour (conseils) et le point du jour (dessinerPoint). Partie de l'objet Assistant (declarerPartie).
   Couche : haut (accompagnement/). Emploie assistant.js (Assistant.declarerPartie), assistant-tutoriels.js (l'écran
     affiché), le registre des actions (coeur/actions.js), la journée, les élèves, le calendrier, Préparer (Apres), les
     rappels, la visualisation des pièces jointes et le socle.
   Données : lit le dossier de la classe (emploi du temps, jours préparés, appel, cantine, rappels) et ouvre les pièces
     jointes pour vérifier qu'elles existent ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : sorti de assistant.js (plus de 1 000 lignes) ; le volet, ses gestes et le journal des
     actions restent dans assistant.js, qui appelle ces membres par this (aucun import en retour). */

import { $, esc } from "../coeur/page.js";
import { dateTexte, heureTexte, maintenant, minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Actions } from "../coeur/actions.js";
import { MiseAJour } from "../coeur/mises-a-jour.js";
import { Panneaux } from "../coeur/panneaux.js";
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { coursDouble, demiCourante, inscritsAuj, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import {
  creneaux,
  periodesDu,
  planComplet,
  planDuJour,
  prochainJourDeClasse,
  semaineAB,
} from "../journee/edt-modele.js";
import { entreeBilan, etatJournee } from "../journee/deroule.js";
import { appelDe } from "../eleves/appel.js";
import { Rappels } from "../entete/rappels.js";
import { Visu } from "../journee/visualisation.js";
import { sondeEmploiDuTemps } from "../journee/rendu.js";
import { Apres } from "../preparer/apres-classe.js";
import { AideAssistant } from "./assistant-tutoriels.js";
import { Assistant } from "./assistant.js";

Assistant.declarerPartie({
  /** Lit tout ce dont les conseils ont besoin : l'heure, l'emploi du temps, l'appel, le bilan, les documents et les
   *  actions proposées. */
  async contexte(verifier) {
    const instant = maintenant(),
      remp = this.restreint(),
      contexte = { instant: instant, remp, dossier: !!Store.dir, conseils: [], sonde: this.sonde(instant) };
    contexte.actions = [];
    if (!Store.dir && !remp) return contexte;
    contexte.rappels = contexte.sonde.rappels;
    if (remp) {
      contexte.actions = await Actions.proposees(contexte.sonde, contexte);
      return contexte;
    }
    const creneauxDuJour = creneaux(instant) || [],
      acts = creneauxDuJour.filter(creneau => creneau.type !== "pause"),
      minutes = instant.getHours() * 60 + instant.getMinutes();
    contexte.commence =
      acts.length > 0 && minutes >= Math.min(...acts.map(creneau => minutesDepuisMinuit(creneau.debut)));
    contexte.termine = acts.length > 0 && minutes >= Math.max(...acts.map(creneau => minutesDepuisMinuit(creneau.fin)));
    contexte.demi = demiCourante();
    const demi = acts.filter(
      creneau => (minutesDepuisMinuit(creneau.debut) < 12 * 60 + 45 ? "matin" : "apm") === contexte.demi
    );
    contexte.appel =
      demi.length > 0 &&
      minutes >= Math.min(...demi.map(creneau => minutesDepuisMinuit(creneau.debut))) &&
      !contexte.termine &&
      !appelDe(jour())[contexte.demi]?.valide &&
      inscritsAuj().length > 0;
    contexte.bilanDate = contexte.commence ? instant : Apres.dernierJourClasse(ajouterJours(instant, -1));
    if (contexte.bilanDate && (instant - contexte.bilanDate) / 864e5 < 8) await this.contexteBilan(contexte, instant);
    /* emploi du temps lu autrefois dans le fichier Excel, jamais importé ni exporté depuis : le fichier n'est plus
       relu tout seul */
    {
      const e = Store.get("edt");
      contexte.edtExcel = e.source === "xlsx" && !e.importe && !e.exporte;
    }
    contexte.prochain = prochainJourDeClasse(instant);
    if (contexte.prochain) {
      const plan = planComplet(contexte.prochain) || [];
      contexte.prepare = !!planDuJour(contexte.prochain);
      contexte.sansContenu = plan.filter(
        creneau => creneau.type !== "pause" && !String(creneau.contenu || "").trim()
      ).length;
    }
    await this.verifierDocuments(contexte, instant, acts, verifier);
    /* les propositions du registre, en dernier : elles lisent ce qui précède (bilan, reprises, documents…) */
    contexte.actions = await Actions.proposees(contexte.sonde, contexte);
    return contexte;
  },
  /* contexte, 1 : le bilan du dernier jour de classe (moins d'une semaine) : reprises, activités sans statut, rapport prêt */
  async contexteBilan(contexte, instant) {
    const jourBilan = await Apres.donneesJour(contexte.bilanDate),
      plan = creneaux(contexte.bilanDate) || [],
      journalBilan = jourBilan.deroule?.journal || [];
    /* seulement une entrée qui correspond encore à l'activité : par son identifiant, ou (ancien suivi) par son titre */
    const valides = plan
      .map((creneau, i) => ({
        s: creneau,
        x: (x => (x && (x.id ? x.id === creneau.id : x.titre === creneau.titre) ? x : null))(
          entreeBilan(journalBilan, creneau, i)
        ),
      }))
      .filter(({ s: creneau }) => creneau.type !== "pause");
    contexte.reprises = valides.filter(
      ({ x }) => x && ["partiel", "nonfait", "passe"].includes(x.statut) && !x.reporte
    ).length;
    const clos = texteDeLaDate(contexte.bilanDate) < texteDeLaDate(instant) || contexte.termine;
    contexte.bilan = clos ? valides.filter(({ x }) => !x?.statut).length : 0;
    contexte.bilanPret = clos && valides.length > 0 && !contexte.bilan; // journée finie, chaque activité a son statut : le rapport peut s'écrire
  },
  /* contexte, 2 : les pièces jointes vérifiées : celles d'aujourd'hui tant que la classe n'est pas finie, puis celles du prochain jour de classe. */
  async verifierDocuments(contexte, instant, acts, verifier) {
    const jours = [acts.length && !contexte.termine ? instant : null, contexte.prochain].filter(Boolean);
    const docs = jours.map(j => ({
      date: texteDeLaDate(j),
      chemins: [
        ...new Set(
          (planComplet(j) || []).flatMap(creneau =>
            (creneau.ressources || [])
              .filter(ressource => ressource.type === "doc" && ressource.chemin)
              .map(ressource => ressource.chemin)
          )
        ),
      ],
    }));
    const cle = JSON.stringify(docs);
    if (verifier || !this.documents || this.documents.dir !== Store.dir || this.documents.cle !== cle) {
      const resultat = { dir: Store.dir, cle, jours: {} };
      for (const { date, chemins } of docs) {
        const resume = (resultat.jours[date] = { absents: 0, inaccessibles: 0, total: chemins.length });
        for (const chemin of chemins) {
          try {
            await Visu.fichier(chemin);
          } catch (e) {
            if (e.name === "NotFoundError") resume.absents++;
            else resume.inaccessibles++;
          }
        }
      }
      this.documents = resultat;
    }
    contexte.documents = this.documents;
  },
  /** Les conseils du moment, du plus important au moins important. */
  conseils(contexte) {
    const liste = [],
      /** Ajoute un conseil à la liste (règle, priorité, titre, raison, bouton, action, date). */
      noter = (regle, priorite, titre, raison, bouton, action, date = contexte.instant) =>
        liste.push({
          regle,
          priorite,
          titre,
          raison,
          bouton,
          action,
          date: texteDeLaDate(date),
          cle: regle + ":" + texteDeLaDate(date) + (regle === "appel" ? ":" + contexte.demi : ""),
        });
    /* une nouvelle version : annoncée ici (plus de bandeau depuis le 10 novembre 2026) */
    const version =
      typeof MiseAJour !== "undefined" && MiseAJour.info && MiseAJour.neuve() ? MiseAJour.info.version : null;
    if (version)
      noter(
        "version",
        55,
        `Nouvelle version de Glacis : ${version}`,
        "Elle est prête sur le site des mises à jour ; Réglages › Mises à jour l’installe et montre ses nouveautés.",
        "Voir les mises à jour",
        "majs"
      );
    if (!contexte.dossier && !contexte.remp) {
      noter(
        "dossier",
        100,
        "Relier le dossier de la classe",
        "Sans dossier relié, je ne peux pas vérifier la préparation et le suivi de la classe.",
        "Choisir le dossier…",
        "dossier"
      );
      return liste;
    }
    if (contexte.appel)
      noter(
        "appel",
        90,
        `L’appel ${contexte.demi === "matin" ? "du matin" : "de l’après-midi"} reste à valider`,
        "La demi-journée a commencé et sa validation n’est pas renseignée.",
        "Ouvrir l’appel",
        "appel"
      );
    if (contexte.rappels)
      noter(
        "rappels",
        80,
        `${contexte.rappels} rappel${contexte.rappels > 1 ? "s" : ""} à consulter aujourd’hui`,
        "Des rappels du jour sont en attente dans le panneau Rappels.",
        "Voir les rappels",
        "rappels"
      );
    this.conseilsRegistre(contexte, liste);
    if (contexte.remp) return liste.sort((premier, second) => second.priorite - premier.priorite);
    this.conseilsPreparation(contexte, noter);
    return liste.sort((premier, second) => second.priorite - premier.priorite);
  },
  /* conseils, 1 : les actions du registre placées parmi les conseils : un bouton qui fait (si l'action n'est pas désactivée), des gestes qui ouvrent */
  conseilsRegistre(contexte, liste) {
    for (const proposition of contexte.actions || []) {
      if (proposition.definition.place !== "conseil") continue;
      const fait =
        proposition.mode !== "non" && typeof proposition.definition.faire === "function" && !!proposition.bouton;
      if (fait || proposition.gestes?.length)
        liste.push({
          regle: proposition.id,
          priorite: proposition.definition.priorite,
          titre: proposition.titre,
          raison: proposition.raison,
          bouton: fait ? proposition.bouton : null,
          gestes: proposition.gestes || [],
          action: "registre",
          icone: proposition.definition.icone,
          o: proposition,
          date: proposition.date,
          cle: proposition.cle,
        });
    }
  },
  /* conseils, 2 : documents à vérifier, emploi du temps venu d'Excel, prochain jour à préparer ; aujourd'hui (classe en cours ou à venir) passe avant le prochain jour : le support manque pour une séance de la journée */
  conseilsPreparation(contexte, noter) {
    for (const [date, resume] of Object.entries(contexte.documents?.jours || {})) {
      if (!resume.absents && !resume.inaccessibles) continue;
      const auj = date === texteDeLaDate(contexte.instant),
        j = dateDuTexte(date);
      noter(
        "documents",
        auj ? 75 : 65,
        auj ? "Vérifier les documents d’aujourd’hui" : "Vérifier les documents du prochain jour",
        `${resume.absents} document${resume.absents > 1 ? "s" : ""} introuvable${resume.absents > 1 ? "s" : ""} et ${resume.inaccessibles} inaccessible${resume.inaccessibles > 1 ? "s" : ""} parmi les pièces jointes ${auj ? "d’aujourd’hui" : "du " + dateTexte(j)}.`,
        "Ouvrir cette journée",
        "preparer",
        j
      );
    }
    if (contexte.edtExcel)
      noter(
        "edt-excel",
        45,
        "L’emploi du temps se modifie maintenant dans Glacis",
        "Le fichier Excel n’est plus relu tout seul. Dans Préparer › Emploi du temps, « Importer depuis Excel… » le lit et montre les changements avant de les appliquer ; « Exporter vers Excel » en garde une copie.",
        "Voir l’emploi du temps",
        "edt",
        contexte.instant
      );
    if (contexte.prochain && (!contexte.prepare || contexte.sansContenu))
      noter(
        "preparation",
        40,
        `Préparer ${dateTexte(contexte.prochain)}`,
        contexte.prepare
          ? `${contexte.sansContenu} activité${contexte.sansContenu > 1 ? "s" : ""} sans contenu écrit. À compléter seulement si cela vous est utile.`
          : "Cette journée suit encore l’emploi du temps type ; aucune préparation propre à cette date n’est enregistrée.",
        "Ouvrir cette journée",
        "preparer",
        contexte.prochain
      );
  },
  /* SONDE (audit de l'assistant, 12 novembre 2026) : ce que l'assistant sait de la situation, en lecture
     seule et sans attendre : l'écran affiché, le moment de la journée (sondeEmploiDuTemps, jamais l'aperçu d'un autre
     jour), la classe (niveaux, cours double, remplacement), le jour de classe concerné (aujourd'hui, ou le prochain) et,
     pour la classe seulement, l'état du jour (appel, cantine). Des nombres, jamais un prénom. */
  sonde(instant = maintenant()) {
    const remp = this.restreint(),
      edt = sondeEmploiDuTemps(instant),
      e = etatJournee(instant);
    const sonde = {
      date: texteDeLaDate(instant),
      ecran: AideAssistant.contexte(),
      remp,
      dossier: !!Store.dir,
      edt,
      classe: { niveaux: niveauxClasse(), coursDouble: coursDouble(), ecole: Calendrier.estEcole(instant) },
    };
    // le moment de la journée, testé dans cet ordre : pas de classe, après la classe, avant le début, pause, sinon en classe
    sonde.moment =
      edt.type === "off"
        ? "sansClasse"
        : edt.type === "apres"
          ? "apres"
          : e.avant
            ? "avant"
            : edt.activite?.type === "pause"
              ? "pause"
              : "classe";
    // le jour visé : aujourd'hui, ou le prochain jour de classe ; les pauses ne comptent pas dans l'amplitude
    const jourVise = dateDuTexte(edt.jour),
      plan = (planComplet(jourVise) || []).filter(activite => activite.type !== "pause"),
      min = plan.map(activite => minutesDepuisMinuit(activite.debut)),
      max = plan.map(activite => minutesDepuisMinuit(activite.fin));
    sonde.jour = {
      date: texteDeLaDate(jourVise),
      aujourdhui: texteDeLaDate(jourVise) === texteDeLaDate(instant),
      activites: plan.length,
      debut: plan.length ? Math.min(...min) : null,
      fin: plan.length ? Math.max(...max) : null,
      semaine: semaineAB(jourVise),
      periodes: periodesDu(jourVise)
        .map(periode => periode.nom)
        .filter(Boolean),
      ailleurs: plan
        .filter(activite => activite.lieu || activite.intervenant)
        .sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut))
        .map(activite => ({
          titre: activite.titre,
          debut: activite.debut,
          lieu: activite.lieu || null,
          intervenant: activite.intervenant || null,
        })),
    };
    // les alarmes à venir ou qui sonnent, plus, hors remplacement, les autres rappels actifs non archivés (0 sans dossier)
    sonde.rappels =
      sonde.dossier || remp
        ? Rappels.aujourdhui().filter(rappel =>
            rappel.x.type === "alarme"
              ? ["sonne", "avenir", "attente"].includes(rappel.e)
              : !remp && !rappel.x.archive && rappel.e === "actif"
          ).length
        : 0;
    // l'état de la journée (appel, cantine), en nombres : dossier connecté, hors remplacement, aujourd'hui s'il y a classe
    if (sonde.dossier && !remp && sonde.jour.aujourdhui && plan.length) {
      const j = jour(),
        appel = appelDe(j),
        ins = inscritsAuj(),
        n = liste => (liste || []).filter(eleve => ins.includes(eleve)).length,
        cantine = Store.get("cantine");
      sonde.etat = {
        inscrits: ins.length,
        demi: demiCourante(),
        appel: {
          matin: { valide: !!appel.matin.valide, absents: n(appel.matin.absents) },
          apm: appel.apm ? { valide: !!appel.apm.valide, absents: n(appel.apm.absents) } : null,
        },
        cantine: j.cantine
          ? { valide: !!j.cantine.valide, repas: (j.cantine.liste || []).length }
          : Object.keys(cantine.habitudes || {}).length || Object.keys(cantine.inscriptions || {}).length
            ? { valide: false, repas: null }
            : null,
      };
    }
    return sonde;
  },
  /* dessinerPoint, 1 : les lignes du point du jour (moment de la journée, semaine et périodes, lieux et intervenants, appel,
     cantine, documents joints, rappels), en HTML */
  lignesPoint(contexte, sonde) {
    const lignes = [],
      noter = (icone, html) => lignes.push(`<li>${svg(icone)}<span>${html}</span></li>`),
      h = x => heureTexte(typeof x === "number" ? x : minutesDepuisMinuit(x));
    const e = sonde.edt,
      jourVise = sonde.jour,
      pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
    // où en est la journée : pas de classe, avant, après, ou l'activité en cours
    if (sonde.moment === "sansClasse")
      noter(
        "calendrier",
        jourVise.activites
          ? `Pas de classe aujourd’hui. Prochain jour de classe : <b>${esc(dateTexte(dateDuTexte(jourVise.date)))}</b>, de ${h(jourVise.debut)} à ${h(jourVise.fin)}.`
          : "Pas de classe aujourd’hui."
      );
    else if (sonde.moment === "avant")
      noter(
        "horloge",
        `La classe commence à <b>${h(jourVise.debut)}</b>${e.activite ? ` : ${esc(e.activite.titre)}` : ""}.`
      );
    else if (sonde.moment === "apres") noter("horloge", `La classe est terminée pour aujourd’hui.`);
    else if (e.activite) {
      const decale =
        e.force && e.avance
          ? ` Vous avez ${pluriel(Math.abs(e.avance), "activité")} ${e.avance < 0 ? "de retard" : "d’avance"} sur l’horaire.`
          : "";
      noter(
        "horloge",
        `En ce moment : <b>${esc(e.activite.titre)}</b>, jusqu’à ${h(e.activite.fin)}${e.reste > 0 ? ` (encore ${e.reste} min)` : ""}.${e.commencee && e.retard >= 5 ? ` Le temps prévu est dépassé de ${e.retard} min.` : ""}${decale}${e.ensuite ? ` Ensuite : ${esc(e.ensuite.titre)} à ${h(e.ensuite.debut)}.` : ""}`
      );
    }
    // la semaine A ou B et les périodes particulières
    if (jourVise.semaine || jourVise.periodes.length)
      noter(
        "calendrier",
        [
          jourVise.semaine ? `Semaine ${jourVise.semaine}.` : "",
          jourVise.periodes.length
            ? `Période${jourVise.periodes.length > 1 ? "s" : ""} particulière${jourVise.periodes.length > 1 ? "s" : ""} : <b>${jourVise.periodes.map(esc).join(", ")}</b>.`
            : "",
        ]
          .filter(Boolean)
          .join(" ")
      );
    // lieux et intervenants : trois lignes au plus, le reste est résumé en une
    for (const x of jourVise.ailleurs.slice(0, 3))
      noter("groupe", `${h(x.debut)} · ${esc(x.titre)} : ${esc([x.lieu, x.intervenant].filter(Boolean).join(" · "))}`);
    if (jourVise.ailleurs.length > 3)
      noter("groupe", `Et ${pluriel(jourVise.ailleurs.length - 3, "autre activité")} avec un lieu ou un intervenant.`);
    // appel puis cantine, seulement si la sonde a lu l'état de la journée
    if (sonde.etat) {
      const appel = sonde.etat.appel,
        demi = (x, nom) =>
          x?.valide
            ? `${nom} validé (${sonde.etat.inscrits - x.absents} présent${sonde.etat.inscrits - x.absents > 1 ? "s" : ""} sur ${sonde.etat.inscrits})`
            : `${nom} à valider${x?.absents ? `, ${pluriel(x.absents, "absence")} déjà notée${x.absents > 1 ? "s" : ""}` : ""}`;
      noter(
        "eleves",
        `Appel : ${demi(appel.matin, "matin")}${sonde.etat.demi === "apm" || appel.apm ? ` ; ${demi(appel.apm || { absents: appel.matin.absents, valide: false }, "après-midi")}` : ""}.`
      );
      const cantine = sonde.etat.cantine;
      if (cantine)
        noter(
          "repas",
          cantine.valide
            ? `Cantine validée : ${cantine.repas} repas.`
            : cantine.repas == null
              ? "Cantine : pas encore faite."
              : `Cantine : ${cantine.repas} repas notés, à valider.`
        );
    }
    const documentsJour = contexte.documents?.jours?.[jourVise.date];
    if (documentsJour?.total)
      noter(
        "dossier",
        `${pluriel(documentsJour.total, "document joint")}${documentsJour.absents + documentsJour.inaccessibles ? ` : ${documentsJour.absents + documentsJour.inaccessibles} à vérifier.` : documentsJour.total > 1 ? ", tous trouvés." : ", trouvé."}`
      );
    if (sonde.rappels) noter("cloche", `${pluriel(sonde.rappels, "rappel")} aujourd’hui.`);
    return lignes;
  },
  /* « Le point du jour », en tête des conseils : la situation lue par la sonde, sans rien proposer de faire */
  dessinerPoint(contexte) {
    const zone = $("#asPoint", this.corps),
      sonde = contexte.sonde;
    if (!zone) return;
    if (!sonde || (!sonde.dossier && !sonde.remp)) {
      zone.hidden = true;
      zone.innerHTML = "";
      return;
    }
    const lignes = this.lignesPoint(contexte, sonde);
    /* gestes du moment déclarés au registre (place « point ») : minuteur jusqu'à la fin, pièces jointes de l'activité… */
    const gestes = (this._gestesPoint = (contexte.actions || [])
      .filter(proposition => proposition.definition.place === "point")
      .flatMap(proposition => proposition.gestes || []));
    zone.hidden = !lignes.length;
    zone.innerHTML = `<h3>Le point du jour</h3><ul>${lignes.join("")}</ul>${gestes.length ? `<div class="asGestes asGestesPoint">${gestes.map((geste, indice) => `<button class="btn" data-as-point="${indice}">${geste.icone ? svg(geste.icone) + " " : ""}${esc(geste.nom)}</button>`).join("")}</div>` : ""}`;
    zone.querySelectorAll("[data-as-point]").forEach(
      element =>
        (element.onclick = () => {
          const geste = this._gestesPoint[+element.dataset.asPoint];
          if (!geste) return;
          this.retour = false;
          Panneaux.fermer("assistant");
          geste.faire();
        })
    );
  },
});
