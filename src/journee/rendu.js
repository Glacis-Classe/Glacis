/* L'Accueil : la barre de menus (date, heure, présents : rendreEntete), la journée (« En ce moment », « Ensuite », le
   widget Journée : rendreJournee), la pastille « en ce moment → ensuite », la fin prochaine d'une activité et la sonde
   de l'emploi du temps pour l'assistant.
   Couche : fonctions (journee/), l'écran de la journée. Emploie le déroulé (deroule.js), le plan du jour (edt-modele.js),
     le cours double (cours-double.js), les pièces jointes (pieces-jointes.js), les widgets (widgets.js), l'appel et la
     cantine (eleves/), le calendrier, les rappels (entete/), le minuteur et la visionneuse des documents.
   Données : lit la section « transition » des préférences (annonce de fin, délai de validation ; écrite par
     edt-reglages.js) et le jour de l'élève ; n'écrit rien.
   Accroches : émet « journee:rendu » (fin de rendreJournee : e = etatJournee()) ; écoute « edt:change » ; déclare la vue
     « journee » (declarerVue), l'action « valider » de l'assistant (Actions.declarer), l'écran de la journée auprès du
     déroulé (EcranJournee.declarer) et deux gestes du socle (Application.declarer : entete, activite).
   Pourquoi ainsi : l'appel, le calendrier et le minuteur demandent la barre de menus et l'activité en cours au socle
     (coeur/application.js) plutôt qu'à ce module, qu'ils importaient alors qu'il les importe ; dessinerJournee
     est coupée en étapes, dans le même ordre d'écriture dans la page. */
import { Calendrier } from "../calendrier/calendrier.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Actions } from "../coeur/actions.js";
import { Application } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import {
  dateCourte,
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  MOIS,
  plage,
  texteDeLaDate,
} from "../coeur/temps.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { Visionneuse } from "../documents/documents.js";
import { appelDe } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import {
  absents,
  coursDouble,
  demiCourante,
  inscritLe,
  inscritsAuj,
  jour,
  niveauxClasse,
} from "../eleves/eleves-et-appel.js";
import { rpSynth, SONS_RAPPEL } from "../entete/rappels.js";
import { Autonomie, couloirs } from "./cours-double.js";
import {
  couleur,
  Deroule,
  EcranJournee,
  entreeBilan,
  etatJournee,
  indexHoraire,
  menuActivite,
  STATUTS,
  tempsActivite,
} from "./deroule.js";
import { autresNiveaux, creneaux, enMemeTemps, matiereDe, periodesDu, semaineAB } from "./edt-modele.js";
import { PiecesJointes } from "./pieces-jointes.js";
import { documentsLies, documentsLiesEnPieces } from "./rapport.js";
import { Widgets } from "./widgets.js";
import { Minuteur } from "../outils/minuteur.js";

/* l'appel est attendu un jour d'école, pendant la classe (8 h 20 – 16 h 30), hors pause méridienne */
function appelAttenduA(date) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const enClasse = minutes >= 8 * 60 + 20 && minutes <= 16 * 60 + 30,
    pauseMidi = minutes > 11 * 60 + 45 && minutes < 13 * 60 + 40;
  return Calendrier.estEcole(date) && enClasse && !pauseMidi;
}
/* « 3 absents », « 1 absent » */
const absentsTexte = nombreAbsents => `${nombreAbsents} absent${nombreAbsents > 1 ? "s" : ""}`;
/* le bouton des présents dans la barre de menus : présents, absents, un point si l'appel reste à valider */
function htmlPuceAppel(presents, nombreAbsents, resteAValider) {
  const absentsHtml = nombreAbsents ? html` <span class="abs">· ${absentsTexte(nombreAbsents)}</span>` : "",
    point = resteAValider ? html`<i class="pt" title="Appel pas encore validé"></i>` : "";
  return html`${html.brut(svg("eleves"))}<b>${presents}</b><span class="bmTxt"> présents</span>${absentsHtml}${point}`;
}
/* la bulle du bouton des présents */
function bullePuceAppel(presents, nombreAbsents, resteAValider) {
  const absents = nombreAbsents ? `, ${absentsTexte(nombreAbsents)}` : "",
    aValider = resteAValider ? " · appel pas encore validé" : "";
  return `L'appel : ${presents} présent${presents > 1 ? "s" : ""}${absents}${aValider}`;
}
/** Redessine la barre de menus : date, heure, présents et absents (appel validé ou non), cantine. */
function rendreEntete() {
  const date = maintenant();
  /* barre de menus : la date courte (« Jeu. 5 nov. »), la date entière dans l'infobulle */
  const temps = dateTexte(date),
    court = dateCourte(date),
    champDate = $("#date");
  if (champDate._html !== court) {
    champDate._html = court;
    champDate.innerHTML = court;
    Crochets.annoncer("zone:redessinee", "date");
    champDate.title = `${majuscule(temps)} · ouvrir les activités autour de la date`;
    champDate.setAttribute("aria-label", champDate.title);
  }
  $("#dateTags").innerHTML = html`${Calendrier.tags(date).map(tag => Calendrier.tagHtml(tag))}`;
  $("#horlogeBandeau").textContent = `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
  const n = inscritsAuj().length,
    nombreAbsents = absents().filter(absent => inscritLe(absent, texteDeLaDate(date))).length;
  const appel = appelDe(jour()),
    demiJournee = demiCourante(),
    valide = demiJournee === "apm" ? appel.apm?.valide : appel.matin.valide;
  const attendu = appelAttenduA(date),
    resteAValider = attendu && !valide;
  $("#chipPresents").classList.toggle("todo", resteAValider);
  const puce = $("#chipPresents"),
    presents = n - nombreAbsents,
    contenu = String(htmlPuceAppel(presents, nombreAbsents, resteAValider));
  if (puce._html !== contenu) {
    puce._html = contenu;
    puce.innerHTML = contenu;
    puce.title = bullePuceAppel(presents, nombreAbsents, resteAValider);
    puce.setAttribute("aria-label", puce.title);
  }
  Cantine.rendreChip();
}

/** Dessine une carte d'activité (étiquette, titre, détails). */
function rendreCarte(prefix, creneau, etiquette) {
  $(`#${prefix}Etiq`).textContent = etiquette;
  $(`#${prefix}Ic`).style.background = couleur(creneau?.type);
  $(`#${prefix}Ic`).innerHTML = svg(creneau?.icone || "etoile");
  Crochets.annoncer("zone:redessinee", prefix + "Ic");
  $(`#${prefix}Titre`).textContent = creneau ? creneau.titre : "";
  $(`#${prefix}Heure`).textContent = creneau ? plage(creneau) : "";
}

let _sigJournee = "";
/** Fait redessiner la journée en entier au prochain rendu, même si rien ne semble avoir changé.
 *  Les autres modules appellent cette fonction au lieu d'écrire _sigJournee : un module ne peut pas modifier une
 *  variable qu'il importe (modules standard). */
function oublierDessinJournee() {
  _sigJournee = "";
}
/** la journée : seulement l'affichage, pendant et après la classe (le bilan et la préparation sont dans l'onglet Préparer) ;
   ensuite l'accroche « journee:rendu » (cases faites, aperçu, ressources, édition remplaçant) */
function rendreJournee(force) {
  const ecran = $("#vJournee");
  if (ecran.classList.contains("modeApres")) {
    ecran.classList.remove("modeApres");
    force = true;
  }
  dessinerJournee(force);
  const e = etatJournee();
  if (e.type === "apres" && !e.apercu) {
    $("#friseTitre").innerHTML = html`La journée du <span>${JOURS[maintenant().getDay()]}</span> est finie`;
    $("#nowHint").innerHTML =
      html`<span class="small">Le bilan du jour et la préparation de demain se font dans l'onglet « Préparer ».</span>`;
  }
  Crochets.annoncer("journee:rendu", e);
  Lignage.caler($("#now"));
}
/** la journée sur l'Accueil : la carte « En ce moment » et ses boutons, « Ensuite », puis la liste des activités (widget
   Journée). Coupée en étapes : même ordre des écritures dans la page. */
function dessinerJournee(force) {
  const e = etatJournee();
  const date = maintenant();
  const sig = signatureJournee(e, date);
  if (!force && sig === _sigJournee) {
    majProgression(e);
    rendrePastille(e);
    return;
  } // seule la barre de temps bouge
  _sigJournee = sig;
  const zones = viderEnCeMoment();
  const journee =
    e.type === "off" || e.type === "apres" ? dessinerHorsClasse(e, date, zones) : dessinerEnCours(e, date, zones);
  $("#friseTitre").innerHTML = journee.titreFrise;
  const rows = $("#rows");
  rows.innerHTML = "";
  (journee.liste || []).forEach((creneau, i) => rows.append(ligneJournee(e, journee, creneau, i)));
  rendrePastille(e);
}
/* ce qui change l'image de la journée (sinon, seule la barre de temps avance) */
function signatureJournee(e, date) {
  return JSON.stringify([
    e.type,
    e.i,
    e.ih,
    e.debut,
    e.avant,
    texteDeLaDate(date),
    e.sl?.length,
    e.jour && texteDeLaDate(e.jour),
    indexHoraire(e.sl || []),
    Deroule.etat().journal,
    aValider(e),
  ]);
}
/* « En ce moment » vidé avant d'être redessiné ; rend ses zones : barre de temps, détail, boutons, indication */
function viderEnCeMoment() {
  const zones = { prog: $("#nowProg"), detail: $("#nowDetail"), btns: $("#nowBtns"), hint: $("#nowHint") };
  zones.prog.classList.add("hidden");
  zones.detail.textContent = "";
  zones.btns.innerHTML = "";
  zones.hint.textContent = "";
  $("#nowMat").innerHTML = "";
  $("#now").classList.remove("momentDouble");
  $("#carteSuivante").classList.remove("hidden");
  return zones;
}
/* hors de la classe (pas de classe aujourd'hui) ou la journée finie : rend la liste à montrer, son jour et son titre */
function dessinerHorsClasse(e, date, zones) {
  const j = e.type === "off" ? e.jour : e.demain;
  // la frise : bilan de la journée finie (cliquer pour corriger), ou plan du prochain jour de classe
  const journee = {
    liste: listeHorsClasse(e, j),
    iCours: -1,
    dListe: e.type === "apres" ? e.jour || date : j,
    titreFrise: titreFriseHorsClasse(e, date, j),
  };
  rendreCarteHorsClasse(e, date);
  $("#nowHeure").textContent = j ? `Prochain jour de classe : ${dateTexte(j)}` : "";
  // en fin de journée, on peut revenir à la dernière activité
  if (e.type === "apres") {
    const bouton = el(
      "button",
      { class: "btn", onclick: () => Deroule.precedente() },
      html`${html.brut(svg("precedent"))} Revenir à la dernière activité`
    );
    zones.btns.append(bouton);
  }
  rendreSuiteHorsClasse(e, j);
  return journee;
}
/* hors de la classe, la liste de la frise : le bilan de la journée finie, ou le plan du prochain jour de classe */
function listeHorsClasse(e, j) {
  if (e.type === "apres") return e.sl;
  return j ? creneaux(j) : [];
}
/* hors de la classe, le titre de la frise */
function titreFriseHorsClasse(e, date, j) {
  if (e.type === "apres")
    return html`Bilan de la journée du <span>${JOURS[date.getDay()]}</span> <span class="small" style="color:var(--muted)">(cliquer sur une activité pour corriger)</span>`;
  return j ? html`Prochain jour de classe : <span>${dateTexte(j)}</span>` : "Aucun jour de classe prévu";
}
/* le nom d'un jour sans classe : celui du calendrier s'il en a un, sinon « Pas de classe » ou « Pas d'école » */
function nomDuJourSansClasse(date) {
  const nomDuCalendrier = Calendrier.defaut(date).libelle;
  if (nomDuCalendrier) return nomDuCalendrier;
  return Calendrier.jour(date).ecole === false ? "Pas de classe aujourd'hui" : "Pas d'école aujourd'hui";
}
/* la carte « En ce moment » hors de la classe : une fausse pause (maison un jour sans classe, étoile en fin de journée) */
function rendreCarteHorsClasse(e, date) {
  const sansClasse = e.type === "off";
  const pause = {
    titre: sansClasse ? nomDuJourSansClasse(date) : "La journée est finie",
    type: "pause",
    icone: sansClasse ? "maison" : "etoile",
    debut: "00:00",
    fin: "00:00",
  };
  rendreCarte("now", pause, sansClasse ? majuscule(JOURS[date.getDay()]) : "Bravo !");
}
/* la carte « Ensuite » hors de la classe : la première activité du prochain jour de classe */
function rendreSuiteHorsClasse(e, j) {
  const demain = j ? creneaux(j) : null;
  if (!demain?.[0]) {
    $("#carteSuivante").classList.add("hidden");
    return;
  }
  const etiquette = e.type === "apres" ? `${majuscule(JOURS[j.getDay()])}, pour commencer` : "Pour commencer";
  rendreCarte("next", demain[0], etiquette);
}
/* pendant la classe : l'activité en cours, la suivante, les boutons, l'indication de l'horaire */
function dessinerEnCours(e, date, zones) {
  const liste = e.sl;
  const journee = {
    liste,
    iCours: e.i,
    dListe: e.jour || date,
    titreFrise: html`<span>${majuscule(JOURS[date.getDay()])}</span> ${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]}<small class="friseSous">Programme de la journée</small>`,
  };
  const creneau = liste[e.i],
    n = liste[e.i + 1];
  carteEnCeMoment(e, date, zones, creneau);
  if (n) rendreCarte("next", n, "Ensuite");
  else
    rendreCarte(
      "next",
      { titre: "Fin de la journée", type: "pause", icone: "maison", debut: creneau.fin, fin: creneau.fin },
      "Ensuite"
    );
  boutonsSecondaires(e, zones, liste);
  const aVal = !e.apercu && aValider(e);
  boutonPrincipal(e, zones, creneau, n, aVal);
  indicationHoraire(e, zones, liste, aVal);
  majProgression(e);
  return journee;
}
/* la carte « En ce moment » : titre, horaire et lieu, contenu (ou une colonne par niveau), activités en même temps,
   matériel, documents liés, différenciation */
function carteEnCeMoment(e, date, zones, creneau) {
  const detail = zones.detail;
  rendreCarte("now", creneau, etiquetteDuMoment(e));
  const lieu = lieuTexte(creneau) ? html`<span class="nowLi"> · ${lieuTexte(creneau)}</span>` : ""; // le lieu ne se coupe pas
  $("#nowHeure").innerHTML = html`Prévu : ${plage(creneau)}${lieu}`;
  detail.innerHTML = htmlContenuDuMoment(creneau);
  const couloirsMoment = couloirs(creneau, e.jour || date);
  $("#now").classList.toggle("momentDouble", !!couloirsMoment);
  if (couloirsMoment) {
    detail.innerHTML = "";
    detail.append(couloirsMoment);
  }
  /* plusieurs niveaux côte à côte : le titre dit le moment partagé, chaque colonne dit son activité (cours-double.js) */
  if (couloirsMoment?.classList.contains("couloirsEnColonnes")) {
    $("#nowTitre").textContent = [...couloirsMoment.querySelectorAll(".cl2Tete .pastilleNiveau")]
      .map(bouton => bouton.textContent)
      .join(" · ");
    $("#nowIc").innerHTML = svg("groupe");
    Crochets.annoncer("zone:redessinee", "nowIc");
    $("#nowIc").style.background = "var(--accent)";
  }
  const pll = enMemeTemps(e.jour || date, creneau);
  if (pll.length) detail.append(el("div", { class: "blocParallele" }, htmlEnMemeTemps(pll, creneau)));
  rendreMaterielDuMoment(creneau);
}
/* l'étiquette de la carte « En ce moment » : avant la classe, pendant l'activité, ou en attendant qu'elle commence */
function etiquetteDuMoment(e) {
  if (e.avant) return "Pour commencer";
  return e.debut ? "En ce moment" : "À suivre";
}
/* le contenu de l'activité en cours, en gras, puis son détail ; sans contenu, le détail seul */
function htmlContenuDuMoment(creneau) {
  if (!creneau.contenu) return html`${creneau.detail || ""}`;
  const detailHtml = creneau.detail ? html`<span class="detailCreneauEnCours">${creneau.detail}</span>` : "";
  return html`<b class="contenuCreneau">${creneau.contenu}</b>${detailHtml}`;
}
/* les activités qui ont lieu en même temps (∥) : titre, horaire s'il diffère, contenu */
function htmlEnMemeTemps(paralleles, creneau) {
  const activites = paralleles.map((parallele, i) => {
    const horaire = horaireDifferent(parallele, creneau) ? html` <small>(${plage(parallele)})</small>` : "",
      contenuHtml = parallele.contenu || parallele.detail ? html` · ${parallele.contenu || parallele.detail}` : "";
    return html`${i ? " ; " : ""}<b>${parallele.titre}</b>${horaire}${contenuHtml}`;
  });
  return html`<span class="pastilleNiveau pastilleParallele">∥</span> En même temps : ${activites}`;
}
/* sous la carte « En ce moment » : le matériel, les documents liés (un bouton chacun) et la différenciation */
function rendreMaterielDuMoment(creneau) {
  // un document déjà joint à l'activité a son bouton parmi les pièces jointes (journee/visualisation.js) : pas deux fois
  const dejaJoints = new Set((creneau.ressources || []).map(ressource => ressource.chemin).filter(Boolean)),
    docs = documentsLies(creneau).filter(document => !dejaJoints.has("documents/" + document.chemin)),
    mat = $("#nowMat");
  if (!(creneau.materiel || docs.length || creneau.diff)) return;
  const materiel = creneau.materiel ? html`<div><b>Matériel :</b> ${creneau.materiel}</div>` : "",
    differenciation = creneau.diff ? html`<details><summary>Différenciation</summary>${creneau.diff}</details>` : "";
  mat.innerHTML = html`${materiel}<div class="nowDocs"></div>${differenciation}`;
  docs.forEach(document => {
    const bouton = el(
      "button",
      { class: "btn boutonDocumentCreneau" },
      html`${html.brut(svg("fichier"))} ${document.nom.replace(/\.[^.]+$/, "")}`
    );
    bouton.onclick = async () => Visionneuse.ouvrirFichier(await document.h.getFile(), null, document.nom);
    $(".nowDocs", mat).append(bouton);
  });
}
/* « Précédente », les consignes en grand, le minuteur jusqu'à la fin de l'activité */
function boutonsSecondaires(e, zones, liste) {
  // « Précédente » seulement s'il y a avant une activité autre qu'une pause
  if (liste.slice(0, e.i).some(autre => autre.type !== "pause"))
    zones.btns.append(
      el(
        "button",
        {
          class: "btn",
          "data-tour": "journee.precedente",
          title: "Revenir à l'activité précédente (on n'a pas fini) : sa coche s'en va",
          onclick: () => Deroule.precedente(),
        },
        html`${html.brut(svg("precedent"))}<span>Précédente</span>`
      )
    );
  // les consignes en grand ne sont pas proposées en cours double
  if (!coursDouble())
    zones.btns.append(
      el(
        "button",
        {
          class: "btn",
          title: "Afficher les consignes de l'activité en grand (travail en autonomie)",
          "aria-label": "Consignes en grand",
          onclick: () => Autonomie.ouvrir(null),
        },
        svg("presenter")
      )
    );
  // minuteur jusqu'à la fin : seulement quand l'activité a commencé, et pas en aperçu
  if (e.debut && !e.apercu)
    zones.btns.append(
      el(
        "button",
        {
          class: "btn",
          id: "nowMin",
          title: "Minuteur jusqu'à la fin de l'activité (lancé aussitôt)",
          "aria-label": "Minuteur jusqu'à la fin de l'activité",
          onclick: () => Minuteur.jusquaFin(),
        },
        svg("minuteur")
      )
    );
}
/* la journée n'avance que quand l'enseignant valide l'activité (journee/deroule.js) : « Valider » la note faite et passe
   à la suivante ; avant la classe, « Commencer » ; pendant une pause, l'activité qui suit commence tout de suite */
function boutonPrincipal(e, zones, creneau, n, aVal) {
  const prim = actionPrincipale(e, creneau, n);
  zones.btns.append(
    el(
      "button",
      {
        class: `btn actionPrincipale${aVal ? " aValider" : ""}`,
        "data-tour": "journee.suivante",
        title: prim.titre,
        "aria-label": prim.titre,
        onclick: prim.f,
      },
      prim.txt
    )
  );
}
/* le bouton principal change selon le cas : avant la première activité, aperçu, pause, activité en cours ;
   rend son texte (txt), sa bulle (titre) et son geste (f) */
function actionPrincipale(e, creneau, n) {
  const suivante = n ? html`<span>Suivante</span>${html.brut(svg("suivant"))}<span>${n.titre}</span>` : "";
  if (e.avant)
    return {
      txt: html`${html.brut(svg("suivant"))}<span>Commencer</span>`,
      titre: "Commencer la première activité maintenant",
      f: () => Deroule.demarrer(),
    };
  if (e.apercu)
    return {
      txt: suivante || "Dernière activité",
      titre: "Aperçu : l'activité suivante de cette journée (rien n'est noté)",
      f: () => Deroule.suivante(),
    };
  if (creneau.type === "pause")
    return {
      txt: suivante || "Terminer la journée ▶",
      titre: "Commencer l'activité suivante sans attendre la fin de la pause",
      f: () => Deroule.valider(),
    };
  const apres = n ? `à « ${n.titre} »` : "à la fin de la journée";
  return {
    txt: n
      ? html`${html.brut(svg("coche"))}<span>Valider</span>${html.brut(svg("suivant"))}<span>${n.titre}</span>`
      : html`${html.brut(svg("coche"))}<span>Valider et terminer la journée</span>`,
    titre: `Valider « ${creneau.titre} » (faite) et passer ${apres} : la journée n'avance que quand vous validez`,
    f: () => Deroule.valider(),
  };
}
/* en retard ou en avance sur l'horaire, temps prévu dépassé, avant la classe */
function indicationHoraire(e, zones, liste, aVal) {
  const hint = zones.hint;
  const indication = e.ih,
    retard = !e.apercu && !e.avant && indication > e.i,
    avance = !e.apercu && !e.avant && indication < e.i;
  if (retard) {
    const reste = liste
      .slice(e.i, indication)
      .filter(creneau => creneau.type !== "pause" && !Deroule.entree(liste.indexOf(creneau), creneau)?.statut).length;
    const suivante = liste[indication] && html`<b>${liste[indication].titre}</b> (${plage(liste[indication])})`;
    hint.innerHTML = html`L'horaire indique : ${suivante || "la fin de la journée"}. `;
    if (reste > 1)
      hint.append(
        el(
          "button",
          {
            class: "btn mini",
            title: "Noter faites les activités jusqu'à celle de l'horaire et la rejoindre",
            onclick: () => Deroule.rattraper(),
          },
          `✓ Tout est fait jusqu'ici`
        )
      );
    else if (aVal) hint.append(document.createTextNode("Validez l'activité pour passer à la suite."));
  } else if (avance)
    hint.textContent = `En avance sur l'horaire${indication < liste.length ? ` (prévu maintenant : ${liste[indication].titre})` : ""}.`;
  else if (aVal) hint.textContent = "Temps prévu dépassé : validez l'activité pour passer à la suite.";
  else if (e.avant)
    hint.textContent = `La classe commence à ${heureTexte(minutesDepuisMinuit(liste[0].debut))}. Ensuite, validez chaque activité pour passer à la suivante.`;
}
/* une ligne du widget Journée : l'activité s (rang i), avec celles du même moment, son statut et ses pièces jointes */
function ligneJournee(e, journee, creneau, i) {
  const aujourdhui = e.type === "cours" || e.type === "apres";
  const entree = aujourdhui ? Deroule.entree(i, creneau) : null,
    statut = entree?.statut ? STATUTS[entree.statut] : null;
  const passe = e.type === "cours" && i < e.i;
  const autres = autresDuMoment(creneau, journee.dListe),
    lanes = colonnesDesNiveaux(creneau, autres);
  const ligne = el(
    "div",
    {
      class: `row${marquesDeLigne(creneau, { autres, lanes, passe, enCours: i === journee.iCours, aujourdhui, statut })}`,
      style: `--c:${couleur(creneau.type)}`,
    },
    htmlLigne(creneau, entree, statut, autres, lanes)
  );
  if (aujourdhui) {
    ligne.title = "Cliquer : choix pour cette activité";
    ligne.addEventListener("click", evenement => menuActivite(evenement, journee.liste, i));
  }
  /* documents et séances joints (de l'activité et de celles du même moment), et documents cités par le matériel de
     l'activité (ligne « Documents : … » d'un cahier journal) : un bouton au bout de la ligne (journee/pieces-jointes.js) */
  const piecesJointes = piecesDeLaLigne(creneau, autres);
  if (piecesJointes.length) {
    ligne.classList.add("avecPj");
    ligne.insertAdjacentHTML("beforeend", PiecesJointes.bouton(piecesJointes));
    PiecesJointes.brancher(ligne, piecesJointes);
  }
  return ligne;
}
/* les marques d'une ligne du widget Journée : pause, plusieurs activités, colonnes de niveau, passée, en cours,
   cliquable (aujourd'hui), statut du bilan */
function marquesDeLigne(creneau, { autres, lanes, passe, enCours, aujourdhui, statut }) {
  return [
    creneau.type === "pause" ? " pause" : "",
    autres.length ? " multi" : "",
    lanes ? " niveaux" : "",
    passe ? " passe" : "",
    enCours ? " cours" : "",
    aujourdhui ? " clic" : "",
    statut ? " " + statut.cls : "",
  ].join("");
}
/* les documents et séances joints au bout d'une ligne : ceux de l'activité, ceux que cite son matériel, ceux des
   activités du même moment (sans doublon) */
function piecesDeLaLigne(creneau, autres) {
  if (creneau.type === "pause") return [];
  const propres = creneau.ressources || [];
  const desAutres = autres.flatMap(autre =>
    (autre.ressources || [])
      .filter(ressource => !propres.includes(ressource))
      .map(ressource => ({ ressource: ressource, creneau: autre, de: autre }))
  );
  return [
    ...propres.map(ressource => ({ ressource: ressource, creneau: creneau })),
    ...documentsLiesEnPieces(creneau).map(ressource => ({ ressource: ressource, creneau: creneau })),
    ...desAutres,
  ];
}
/* les activités du même moment (autres niveaux, activités en parallèle) : côte à côte sur la même ligne */
function autresDuMoment(creneau, dListe) {
  const autres = [];
  if (creneau.type !== "pause" && dListe) {
    if (coursDouble())
      autres.push(
        ...autresNiveaux(dListe, creneau.debut, creneau.fin).flatMap(groupe =>
          groupe.sl.map(creneau => ({ ...creneau, niveau: groupe.v }))
        )
      );
    autres.push(...enMemeTemps(dListe, creneau));
  }
  if (coursDouble() && creneau.variantesParNiveau && creneau.type !== "pause")
    Object.entries(creneau.variantesParNiveau).forEach(([niveau, x]) => {
      if (!autres.some(autre => autre.niveau === niveau))
        autres.push({ ...creneau, ...x, niveau, variantesParNiveau: undefined });
    });
  return autres;
}
/* cours double : une colonne par niveau, son nom en tête, ses activités l'une sous l'autre ; null : pas de colonnes */
function colonnesDesNiveaux(creneau, autres) {
  const niveaux = niveauxClasse(),
    parNiv = coursDouble() && autres.some(autre => autre.niveau && autre.niveau !== creneau.niveau);
  if (!parNiv) return null;
  const libre = niveaux.find(niveau => !autres.some(autre => autre.niveau === niveau)) || niveaux[0],
    niveauActuel = creneau.niveau || libre;
  const colonnes = niveaux
    .map(niveau => ({
      v: niveau,
      l: [
        ...(niveauActuel === niveau ? [{ ...creneau, _p: true }] : []),
        ...autres.filter(autre => autre.niveau === niveau),
      ].sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)),
    }))
    .filter(colonne => colonne.l.length);
  const pll = autres.filter(autre => !autre.niveau);
  if (pll.length) colonnes.push({ v: "∥", l: pll });
  return colonnes;
}
/* le niveau (cours double) ou « en parallèle » devant un titre */
function badgeNiveau(x) {
  if (x.niveau && coursDouble())
    return html`<span class="pastilleNiveau${x.niveau !== niveauxClasse()[0] ? " n2" : ""}">${x.niveau}</span> `;
  return x.parallele ? html`<span class="pastilleNiveau pastilleParallele">∥</span> ` : "";
}
/* les mêmes cartes que la grille de Préparer (11 novembre 2026) : teinte et liseré de la matière (--c), horaire à côté
   du titre (sauf pour les activités côte à côte, trop étroites : leur horaire propre reste dessous) ; une activité du
   même moment que s, en = l'entrée du bilan de s */
function carteDuMoment(x, principal, creneau, entree) {
  const noteHtml = principal && aUneNote(entree) ? MARQUE_NOTE : "",
    titreHtml = html`<div class="t">${badgeNiveau(x)}${x.titre}${lieuHtml(x)}${noteHtml}</div>`;
  return html`<div class="carteActiviteLigne${principal ? " prin" : ""}" style="--c:${couleur(x.type)}">${pictoHtml(x)}
      <div class="texteActivite">${titreHtml}${dessousDuMoment(x, creneau)}</div></div>`;
}
/* sous le titre d'une activité du même moment : son horaire s'il diffère, sinon son contenu */
function dessousDuMoment(x, creneau) {
  if (horaireDifferent(x, creneau)) return html`<div class="d horairePropreActivite">${plage(x)}</div>`;
  return x.contenu || x.detail ? html`<div class="d">${x.contenu || x.detail}</div>` : "";
}
/* dans une colonne de niveau : une seule activité, son titre sur deux lignes, son horaire dessous s'il diffère ;
   plusieurs : une ligne chacune, l'heure de début devant le titre */
function carteDeColonne(x, plusieurs, creneau, entree) {
  const heure = plusieurs && html`<span class="heureDebutActivite">${heureTexte(minutesDepuisMinuit(x.debut))}</span>`,
    noteHtml = x._p && aUneNote(entree) ? MARQUE_NOTE : "",
    horaire =
      !plusieurs && horaireDifferent(x, creneau) ? html`<div class="d horairePropreActivite">${plage(x)}</div>` : "";
  const ouverture = html`<div class="carteActiviteLigne${x._p ? " prin" : ""}" style="--c:${couleur(x.type)}" title="${x.titre} · ${plage(x)}">`;
  return html`${ouverture}${pictoHtml(x)}
      <div class="texteActivite"><div class="t">${heure}${x.titre}${lieuHtml(x)}${noteHtml}</div>${horaire}</div></div>`;
}
/* le contenu d'une ligne : l'heure et le statut, puis l'activité seule, ou les activités du même moment (en colonnes
   par niveau, ou côte à côte) */
function htmlLigne(creneau, entree, statut, autres, lanes) {
  const iconeStatutHtml = statut?.icone,
    iconeStatut = statut ? html`<span class="iconeStatutActivite">${html.brut(iconeStatutHtml)}</span>` : "",
    h = html`<div class="h">${iconeStatut}${heureTexte(minutesDepuisMinuit(creneau.debut))}</div>`;
  if (!autres.length) return html`${h}${htmlActiviteSeule(creneau, entree)}`;
  if (lanes) {
    const voies = lanes.map(voie => htmlVoie(voie, creneau, entree));
    return html`${h}<div class="activitesMemeMoment lanes" style="--nl:${lanes.length}">${voies}</div>`;
  }
  const cartes = [
    carteDuMoment(creneau, true, creneau, entree),
    ...autres.map(autre => carteDuMoment(autre, undefined, creneau, entree)),
  ];
  return html`${h}<div class="activitesMemeMoment">${cartes}</div>`;
}
/* une activité seule sur sa ligne : picto, titre, horaire, lieu, note, puis son contenu */
function htmlActiviteSeule(creneau, entree) {
  const noteHtml = aUneNote(entree) ? MARQUE_NOTE : "",
    aUnContenu = creneau.type !== "pause" && (creneau.contenu || creneau.detail),
    contenuHtml = aUnContenu ? html`<div class="d">${creneau.contenu || creneau.detail}</div>` : "";
  const titreHtml = html`<div class="t">${badgeNiveau(creneau)}${creneau.titre}<span class="rg">${plage(creneau)}</span>${lieuHtml(creneau)}${noteHtml}</div>`;
  return html`${pictoHtml(creneau)}
       <div class="texteActivite">${titreHtml}${contenuHtml}</div>`;
}
/* une colonne de niveau (cours double) ou des activités en parallèle (∥) : la pastille, puis ses activités */
function htmlVoie(voie, creneau, entree) {
  const plusieurs = voie.l.length > 1,
    cartes = voie.l.map(creneauVoie => carteDeColonne(creneauVoie, plusieurs, creneau, entree));
  const pastille = html`<span class="pastilleNiveau${marqueDeVoie(voie.v)}">${voie.v}</span>`;
  return html`<div class="voieNiveauLigne">${pastille}<div class="rowLs${plusieurs ? " plusieurs" : ""}">${cartes}</div></div>`;
}
/* la couleur de la pastille d'une colonne : en parallèle (∥), premier niveau, ou autre niveau (n2) */
function marqueDeVoie(niveau) {
  if (niveau === "∥") return " pastilleParallele";
  return niveau !== niveauxClasse()[0] ? " n2" : "";
}
/* le picto coloré d'une activité */
const pictoHtml = x =>
  html`<div class="pictoActivite" style="background:${couleur(x.type)}">${html.brut(svg(x.icone))}</div>`;
/* le lieu (ou l'intervenant) après un titre */
const lieuHtml = x => (lieuTexte(x) ? html` <span class="lieuActivite">${lieuTexte(x)}</span>` : "");
/* le crayon d'une activité qui a une note (de l'enseignant ou du remplaçant) */
const MARQUE_NOTE = html` <span class="noteI" title="Note">✎</span>`;
const aUneNote = entree => entree?.note || entree?.noteRemplacant;
/* vrai si une activité du même moment n'a pas tout à fait le même horaire */
const horaireDifferent = (x, creneau) => x.debut !== creneau.debut || x.fin !== creneau.fin;
/* LE TEXTE DE « EN CE MOMENT » POSÉ SUR LES LIGNES DU CAHIER. La carte est une feuille Seyès (.seyes, styles/base.css : une ligne fine tous
   les quarts de --sey, comptés depuis le haut de la carte). Chaque bloc de texte reçoit une hauteur de ligne multiple de
   l'interligne, puis un petit décalage (moins d'un interligne) pour que ses lettres se posent sur une ligne ; ses lignes
   suivantes tombent alors juste. Ce qui flotte sur la feuille garde sa place : étiquette, icône, boutons, barre de temps,
   pastilles des niveaux. Si le décalage faisait déborder la carte ou défiler son contenu, rien n'est gardé. Recalé à chaque dessin de la
   journée, quand la carte change de taille (widget agrandi, fenêtre) et quand les polices sont chargées. */
const Lignage = {
  EXCLU:
    "button, .btn, .etiquetteTitre, .bigic, .progressionActivite .barre, .nowBtns, .couloirNiveau, .pastilleNiveau, svg, select, input, textarea, summary",
  _taille: new WeakMap(),
  /* l'interligne en pixels (quart de --sey) */
  interligne(carte) {
    const sonde = el("div", { style: "position:absolute;visibility:hidden;height:calc(var(--sey) / 4)" });
    carte.append(sonde);
    const hauteurUnite = parseFloat(getComputedStyle(sonde).height);
    sonde.remove();
    return hauteurUnite;
  },
  /* les blocs qui portent le texte : pas en ligne, pas en flex ni en grille, sans enfant en bloc, avec du texte */
  blocs(carte) {
    return [...carte.querySelectorAll("*")].filter(element => {
      if (element.closest(this.EXCLU) || !element.getClientRects().length || !element.textContent.trim()) return false;
      const affichage = getComputedStyle(element).display;
      if (!/^(block|list-item|flow-root)$/.test(affichage)) return false;
      return [...element.children].every(enfant => {
        const affichageEnfant = getComputedStyle(enfant).display;
        return affichageEnfant === "none" || affichageEnfant.startsWith("inline") || affichageEnfant === "contents";
      });
    });
  },
  /** Défait ce que la mesure a ajouté à la carte. */
  defaire(carte) {
    carte.querySelectorAll(".lgCale").forEach(bouton => {
      bouton.style.marginTop = "";
      bouton.style.lineHeight = "";
      bouton.style.top = "";
      bouton.style.position = "";
      bouton.classList.remove("lgCale");
    });
  },
  _sig: new WeakMap(),
  /* rendreJournee passe chaque seconde : rien à refaire si le texte et la taille de la carte n'ont pas changé (sinon des
     mises en page inutiles au repos, scénario outils_leger) ; force : la carte ou ses parties viennent de changer de taille */
  caler(carte, force = false) {
    if (!carte?.isConnected || !carte.classList.contains("seyes")) return;
    const sig = `${carte.className}|${carte.clientWidth}x${carte.clientHeight}|${carte.textContent}`;
    if (!force && this._sig.get(carte) === sig) return;
    this._sig.set(carte, sig);
    this.suivre(carte);
    this.defaire(carte);
    if (!carte.getClientRects().length) return;
    const interligne = this.interligne(carte);
    if (!(interligne > 2)) return;
    /* une carte déjà pleine (fiche de préparation, longue consigne : son contenu défile) reste telle quelle : tout ce qui
       est utile doit se voir sans défiler */
    const zones = [carte, ...carte.querySelectorAll(".nowCorps")],
      deborde = () => zones.map(zone => zone.scrollHeight > zone.clientHeight + 1).join(),
      avant = deborde();
    if (avant.includes("true")) return;
    /* mesures en pixels de mise en page : la carte peut être en train de grandir (animation d'ouverture, transform) */
    const echelle = carte.getBoundingClientRect().height / (carte.offsetHeight || 1) || 1;
    const haut = () => carte.getBoundingClientRect().top + carte.clientTop * echelle;
    for (const bloc of this.blocs(carte)) this.calerBloc(bloc, interligne, haut, echelle);
    if (deborde() !== avant) this.defaire(carte); // une partie qui ne défilait pas défilerait : rien n'est gardé
  },
  /* pose un bloc de texte sur les lignes : une hauteur de ligne multiple de l'interligne, puis un petit décalage ;
     haut() : le haut de la carte, echelle : la carte peut être en train de grandir (transform) */
  calerBloc(bloc, interligne, haut, echelle) {
    const style = getComputedStyle(bloc),
      taillePolice = parseFloat(style.fontSize),
      interligneBloc = style.lineHeight === "normal" ? taillePolice * 1.2 : parseFloat(style.lineHeight);
    bloc.classList.add("lgCale");
    bloc.style.lineHeight =
      Math.max(1, Math.round(interligneBloc / interligne), Math.ceil((taillePolice * 1.02) / interligne)) * interligne +
      "px";
    /* la ligne de base du texte : le bas d'une sonde vide posée en tête ; on la descend jusqu'à la ligne juste au-dessous
       par la marge (quelques reprises, au cas où un conteneur centré déplace le bloc en même temps) ; un bloc tenu par le
       bas (texte de la barre de temps, poussée en bas de la carte) ne bouge pas avec sa marge : il est alors déplacé
       sans toucher au reste (position relative) */
    const margeHaut = parseFloat(style.marginTop) || 0;
    let marge = margeHaut,
      rel = 0,
      parMarge = true;
    /** Mesure la carte et ajuste les espaces pour qu'elle tienne. */
    const mesure = () => {
      const sonde = el("span", { class: "lgSonde" });
      bloc.prepend(sonde);
      const y = (sonde.getBoundingClientRect().bottom - haut()) / echelle;
      sonde.remove();
      return y;
    };
    for (let k = 0; k < 5; k++) {
      const base = mesure(),
        reste = (interligne - ((((base + 1) % interligne) + interligne) % interligne)) % interligne;
      if (reste < 0.5 || reste > interligne - 0.5) break;
      if (parMarge) {
        marge += reste;
        bloc.style.marginTop = marge + "px";
        if (Math.abs(mesure() - base) >= 0.25) continue;
        marge -= reste;
        bloc.style.marginTop = marge === margeHaut ? "" : marge + "px";
        parMarge = false;
        if (style.position !== "static") break;
        bloc.style.position = "relative";
      }
      rel += reste;
      bloc.style.top = rel + "px";
    }
  },
  /* recaler quand la carte ou ses parties changent de taille (widget agrandi : le texte se coupe et grossit autrement) ;
     un seul calage par image ; le calage lui-même ne change plus rien au passage suivant */
  suivre(carte) {
    if (this._taille.has(carte) || typeof ResizeObserver !== "function") return;
    this._taille.set(carte, 0);
    const observateur = new ResizeObserver(() => {
      if (this._taille.get(carte)) return;
      this._taille.set(
        carte,
        requestAnimationFrame(() => {
          this._taille.set(carte, 0);
          this.caler(carte, true);
        })
      );
    });
    [carte, ...carte.children].forEach(enfant => observateur.observe(enfant));
    document.fonts?.ready?.then(() => this.caler(carte, true));
  },
};
/** Met à jour la barre de progression de l'activité. */
function majProgression(e) {
  const prog = $("#nowProg");
  if (e.type !== "cours" || !e.debut) {
    prog.classList.add("hidden");
    return;
  }
  const creneau = e.sl[e.i],
    temps = tempsActivite(creneau, e.debut);
  prog.classList.remove("hidden");
  const depasse = temps.reste < 0;
  prog.classList.toggle("depasse", depasse);
  $("i", prog).style.width = `${Math.min(100, (temps.ecoule / temps.prevu) * 100)}%`;
  /* fin d'activité annoncée (option, désactivée par défaut) : la barre et la carte s'allument, un son doux une fois */
  const bientot = finProche(e, temps);
  prog.classList.toggle("bientot", bientot);
  $("#now")?.classList.toggle("bientot", bientot);
  $(".texteProgression", prog).textContent = texteDeProgression(temps);
}
/* le texte de la barre de temps : le temps qui reste, ou le temps prévu dépassé */
function texteDeProgression(temps) {
  const minutesRestantes = Math.ceil(temps.reste),
    dep = Math.floor(-temps.reste);
  if (temps.reste < 0) return dep < 1 ? "Le temps prévu est écoulé" : `Temps prévu dépassé de ${dep} min`;
  if (minutesRestantes <= 1) return "Encore 1 minute";
  if (minutesRestantes >= 60) return `Encore ${heureTexte(minutesRestantes)}`;
  return `Encore ${minutesRestantes} minutes`;
}

/** LA PASTILLE « en ce moment → ensuite », dans la barre de menus, avant les accès rapides (coeur/acces-rapides.css).
   Elle remplace la barre du bas (11 novembre 2026) : pendant la classe, sur tous les écrans, sauf l'Accueil
   quand il montre déjà le widget « En ce moment » ; masquée en dehors des heures de classe et en plein écran
   de travail (body.focus). Un clic ramène à l'Accueil. */
function rendrePastille(e) {
  let pastille = $("#pastilleJour");
  if (!pastille) {
    pastille = el("button", { type: "button", id: "pastilleJour", class: "hidden" });
    pastille.onclick = () => afficherVue("journee");
    $("#chipRemp").before(pastille);
    AccesRapides.suivre(pastille);
  }
  if (e.type !== "cours" || (vue === "journee" && Widgets.present("maintenant"))) {
    pastille.classList.add("hidden");
    return;
  }
  const creneau = e.sl[e.i],
    n = e.sl[e.i + 1],
    temps = e.debut ? tempsActivite(creneau, e.debut) : null;
  pastille.classList.toggle("bientot", !!temps && finProche(e, temps));
  const contenu = String(htmlPastille(e, creneau, n, temps));
  if (pastille._html !== contenu) {
    pastille._html = contenu;
    pastille.innerHTML = contenu;
    const texte = `${e.debut ? "Maintenant" : "À suivre"} : ${creneau.titre} (prévu ${plage(creneau)})${n ? ` · Ensuite : ${n.titre}` : ""}`;
    pastille.title = `${texte}. Un clic : retour à l'Accueil.`;
    pastille.setAttribute("aria-label", texte);
  }
  pastille.classList.remove("hidden");
}
/* le contenu de la pastille : aperçu, activité en cours (ou à suivre), la suivante, la barre de temps */
function htmlPastille(e, creneau, n, temps) {
  const apercu = e.apercu ? html`<b class="pastilleApercu">${html.brut(svg("oeil"))}Aperçu</b>` : "",
    aSuivre = e.debut ? "" : html`<span class="pjMot">À suivre :</span>`,
    fleche = html`<span class="pastilleFleche">${html.brut(svg("suivant"))}</span>`,
    suite = n && html`${fleche}<span class="pjSuite">${n.titre}</span>`;
  return html`${apercu}${aSuivre}<b class="pjAct">${creneau.titre}</b>${suite}${temps ? barrePastille(temps) : ""}`;
}
/* la petite barre de temps de la pastille, rouge quand le temps prévu est dépassé */
function barrePastille(temps) {
  const largeur = Math.min(100, (temps.ecoule / temps.prevu) * 100).toFixed(1);
  return html`<i class="pjBarre${temps.reste < 0 ? " depasse" : ""}"><i style="width:${largeur}%"></i></i>`;
}
/** FIN D'ACTIVITÉ ANNONCÉE (Réglages › Emploi du temps : prefs.transition = {actif, minutes, son}, désactivée par
   défaut) : quelques minutes avant la fin prévue de l'activité en cours, la barre de temps et la carte « En ce moment »
   (ou la pastille, sur un autre écran) s'allument doucement ; un son doux, une seule fois par activité, si on l'a choisi. */
const TRANSITION_DEFAUT = { actif: false, minutes: 3, son: false, delai: 5 };
/** Dit si la fin de l'activité est proche. @param {*} e l'état du déroulé @param {{reste: number}} temps */
function finProche(e, temps) {
  const transition = { ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) };
  const oui =
    transition.actif &&
    !e.apercu &&
    e.type === "cours" &&
    !!e.debut &&
    temps.reste > 0 &&
    temps.reste <= transition.minutes;
  if (oui) {
    const cle = texteDeLaDate(e.jour || maintenant()) + "|" + (e.sl[e.i]?.id || e.i);
    if (/** @type {*} */ (finProche).dernier !== cle) {
      /** @type {*} */ (finProche).dernier = cle; // la dernière activité annoncée, gardée sur la fonction
      try {
        if (transition.son) rpSynth(SONS_RAPPEL.doux, 0.45);
      } catch {
        // sans conséquence : sans son, la fin de séance reste annoncée à l'écran
      }
    }
  }
  return oui;
}
/** L'ACTIVITÉ EST À VALIDER (journee/deroule.js) : son temps prévu, compté depuis son vrai début, est dépassé d'au moins
   prefs.transition.delai minutes (5 par défaut) ; la carte « En ce moment » met « Valider » en avant et l'assistant le
   propose (action « valider ») */
function delaiValidation() {
  const delai = +{ ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) }.delai;
  return Number.isFinite(delai) && delai >= 0 ? delai : 5;
}
/** Dit si l'activité attend une validation. */
function aValider(e) {
  if (!e || e.type !== "cours" || e.apercu || e.avant || !e.debut) return false;
  const creneau = e.sl[e.i];
  if (!creneau || creneau.type === "pause") return false;
  return tempsActivite(creneau, e.debut).reste <= -delaiValidation();
}
/** le lieu et l'intervenant d'une activité (« Gymnase · AESH ») */
const lieuTexte = creneau => [creneau?.lieu, creneau?.intervenant].filter(Boolean).join(" · ");
/** SONDE DE L'EMPLOI DU TEMPS : point d'entrée pour l'assistant et les outils qui veulent savoir où en est la
   journée : activité en cours et suivante (titre, matière, niveau, lieu, intervenant, horaires), temps restant, avance
   ou retard sur l'horaire (en activités et en minutes), périodes particulières du jour, semaine A ou B, niveaux. */
function sondeEmploiDuTemps(date) {
  const e = etatJournee(date),
    j = e.jour || maintenant(),
    resultat = {
      type: e.type,
      jour: texteDeLaDate(j),
      niveaux: niveauxClasse(),
      semaine: semaineAB(j),
      periodes: periodesDu(j).map(periode => periode.nom),
    };
  if (e.type !== "cours") return resultat;
  const creneau = e.sl[e.i],
    n = e.sl[e.i + 1],
    temps = tempsActivite(creneau, e.debut),
    /** Écrit la fiche de l'activité. */
    fiche = x =>
      x && {
        titre: x.titre,
        matiere: matiereDe(x),
        type: x.type,
        niveau: x.niveau || null,
        lieu: x.lieu || null,
        intervenant: x.intervenant || null,
        debut: x.debut,
        fin: x.fin,
        periode: x.variante || null,
      };
  const minutes = (date || maintenant()).getHours() * 60 + (date || maintenant()).getMinutes();
  return {
    ...resultat,
    activite: fiche(creneau),
    ensuite: fiche(n) || null,
    commencee: !!e.debut,
    reste: Math.round(temps.reste),
    force: e.force,
    avance: e.i - e.ih,
    aValider: aValider(e),
    retard: e.debut
      ? Math.max(0, Math.round(minutes - minutesDepuisMinuit(creneau.fin)))
      : Math.max(0, Math.round(minutes - minutesDepuisMinuit(creneau.debut))),
  };
}
/** L'activité en cours, la suivante et le temps qui reste, ou null hors d'une activité. @returns {{s: object, n: object, reste: number}|null} */
function creneauCourant() {
  const e = etatJournee();
  if (e.type !== "cours") return null;
  const creneau = e.sl[e.i];
  return { s: creneau, n: e.sl[e.i + 1], reste: tempsActivite(creneau, e.debut).reste };
}
/* l'emploi du temps ou un jour préparé a changé (EdtDonnees, edt-modele.js) : la Journée et le bilan de Préparer (Apres) se redessinent */
Crochets.sur("edt:change", () => {
  _sigJournee = "";
  EcranJournee.oublierBilan();
  rendreJournee(true);
});

/* ---------- action de l'assistant (registre coeur/actions.js) : valider l'activité en cours ----------
   La journée n'avance que quand l'enseignant valide (journee/deroule.js). Quand le temps prévu de l'activité en cours est
   dépassé du délai choisi (aValider), l'assistant propose de la valider ; « Tout est fait jusqu'ici » quand l'horaire a
   plusieurs activités d'avance. En « Automatique », la journée passe seule à la suite, sans cocher l'activité (le bilan
   la montre « non cochée »). Annuler remet le pointeur et retire la coche posée. */
Actions.declarer({
  id: "valider",
  rang: 30,
  nom: "Valider l’activité en cours",
  icone: "coche",
  priorite: 72,
  niveaux: ["proposer", "auto"],
  description:
    "La journée n’avance que quand vous validez l’activité en cours. Quand son temps prévu est dépassé (délai réglable " +
    "dans Réglages › Emploi du temps), l’assistant propose de la valider. « Automatique » : la journée passe seule à " +
    "l’activité suivante, sans la cocher.",
  /** Dit quand l'action se déclenche. */
  quand() {
    const e = etatJournee(maintenant());
    if (!aValider(e)) return null;
    const creneau = e.sl[e.i],
      temps = tempsActivite(creneau, e.debut),
      n = e.sl.slice(e.i + 1).find(activite => activite.type !== "pause");
    const reste = e.sl
      .slice(e.i, e.ih)
      .filter(
        (activite, decalage) => activite.type !== "pause" && !Deroule.entree(e.i + decalage, activite)?.statut
      ).length;
    const gestes = [];
    if (reste > 1) gestes.push({ nom: "Tout est fait jusqu’ici", icone: "coche", faire: () => Deroule.rattraper() });
    if (vue !== "journee")
      gestes.push({ nom: "Voir la journée", icone: "maison", faire: () => afficherVue("journee") });
    return {
      cle: `valider:${texteDeLaDate(e.jour)}:${creneau.id || e.i}:${e.debut.toISOString()}`,
      act: creneau.id || e.i,
      titre: `Valider « ${creneau.titre} » ?`,
      raison:
        `Son temps prévu (${temps.prevu} min) est dépassé de ${Math.floor(-temps.reste)} min. ` +
        `La journée n’avance que quand vous validez : « Valider » la note faite et passe ${n ? `à « ${n.titre} »` : "à la fin de la journée"}. ` +
        "Pas faite ou faite en partie ? Le bilan de Préparer permet de le noter.",
      bouton: n ? "Valider et passer à la suite" : "Valider et finir la journée",
      gestes,
    };
  },
  /** Fait l'action. */
  faire(operation) {
    const e = etatJournee();
    if (!aValider(e) || (e.sl[e.i].id || e.i) !== operation.act) return null; // déjà validée entre-temps
    const auto = Actions.mode("valider") === "auto",
      avant = structuredClone(Deroule.etat().enCours || null),
      resultat = Deroule.valider(auto ? null : "fait");
    if (!resultat) return null;
    return {
      texte: auto ? `Passé à la suite de « ${resultat.s.titre} » (non cochée)` : `« ${resultat.s.titre} » validée`,
      donnees: {
        date: texteDeLaDate(maintenant()),
        enCours: avant,
        i: resultat.i,
        id: resultat.s.id || null,
        note: resultat.note,
      },
    };
  },
  /** Annule l'action. */
  annuler(x) {
    if (x.date !== texteDeLaDate(maintenant())) {
      toast("Ce n’est plus la même journée : rien n’est défait.", "warn");
      return false;
    }
    const planJour = creneaux(maintenant()) || [];
    Deroule.modifier(donnees => {
      donnees.journal ||= [];
      const k = x.id ? planJour.findIndex(creneau => creneau.id === x.id) : x.i;
      if (x.note && planJour[k] && entreeBilan(donnees.journal, planJour[k], k)?.statut === "fait")
        Deroule.noter(donnees, k, planJour[k], null);
      if (x.enCours) donnees.enCours = x.enCours;
      else delete donnees.enCours;
    });
  },
});

declarerVue("journee", { rendre: () => rendreJournee(true) });
/* le déroulé, l'aperçu et le cahier journal font redessiner la journée (journee/deroule.js : EcranJournee) ; la barre de
   menus (date, présents) et l'activité en cours, que le minuteur, l'appel et le calendrier demandent, passent par le
   socle (coeur/application.js) : ces modules n'importent pas celui-ci */
EcranJournee.declarer({ rendre: rendreJournee, oublier: oublierDessinJournee });
Application.declarer({ entete: rendreEntete, activite: creneauCourant });

export {
  rendreEntete,
  oublierDessinJournee,
  rendreJournee,
  dessinerJournee,
  rendrePastille,
  TRANSITION_DEFAUT,
  delaiValidation,
  lieuTexte,
  sondeEmploiDuTemps,
  creneauCourant,
};
