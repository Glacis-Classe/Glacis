/* L'Accueil : la barre de menus (date, heure, présents : rendreEntete), la journée (« En ce moment », « Ensuite », le
   widget Journée : rendreJournee), la pastille « en ce moment → ensuite » et la sonde de l'emploi du temps pour
   l'assistant.
   Couche : fonctions (journee/), l'écran de la journée. Emploie les pièces des cartes (carte-moment.js), les activités
     du même moment (activites-du-moment.js), le temps de l'activité (progression-activite.js), le calage sur les lignes
     (lignage.js), le déroulé (deroule.js), le plan du jour (edt-modele.js), le cours double (cours-double.js), les pièces
     jointes (pieces-jointes.js), les widgets (widgets.js), l'appel et la cantine (eleves/) et le calendrier.
   Données : lit le jour de l'élève ; n'écrit rien.
   Accroches : émet « journee:rendu » (fin de rendreJournee : e = etatJournee()) ; écoute « edt:change » ; déclare la vue
     « journee » (declarerVue), l'écran de la journée auprès du déroulé (EcranJournee.declarer) et deux gestes du socle
     (Application.declarer : entete, activite).
   Pourquoi ainsi : l'appel, le calendrier et le minuteur demandent la barre de menus et l'activité en cours au socle
     (coeur/application.js) plutôt qu'à ce module, qu'ils importaient alors qu'il les importe ; dessinerJournee
     est coupée en étapes, dans le même ordre d'écriture dans la page. Le dessin des lignes du widget Journée et la carte
     en cours restent ici avec lieuTexte, que Préparer emploie : un module voisin qui l'emploierait formerait une boucle
     avec celui-ci. */
import { Calendrier } from "../calendrier/calendrier.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Application } from "../coeur/application.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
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
import { appelDe } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { absents, demiCourante, inscritLe, inscritsAuj, jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import {
  aUneNote,
  autresDuMoment,
  badgeNiveau,
  colonnesDesNiveaux,
  horaireDifferent,
  MARQUE_NOTE,
  marqueDeVoie,
  marquesDeLigne,
  pictoHtml,
  piecesDeLaLigne,
} from "./activites-du-moment.js";
import {
  boutonPrincipal,
  boutonsSecondaires,
  dessinerHorsClasse,
  etiquetteDuMoment,
  htmlContenuDuMoment,
  htmlEnMemeTemps,
  indicationHoraire,
  rendreCarte,
  rendreMaterielDuMoment,
  viderEnCeMoment,
} from "./carte-moment.js";
import { couloirs } from "./cours-double.js";
import {
  couleur,
  Deroule,
  EcranJournee,
  etatJournee,
  indexHoraire,
  menuActivite,
  STATUTS,
  tempsActivite,
} from "./deroule.js";
import { enMemeTemps, matiereDe, periodesDu, semaineAB } from "./edt-modele.js";
import { Lignage } from "./lignage.js";
import { PiecesJointes } from "./pieces-jointes.js";
import { aValider, finProche, majProgression } from "./progression-activite.js";
import { Widgets } from "./widgets.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./progression-activite.js").TempsDeLActivite} TempsDeLActivite */
/** @typedef {import("./deroule.js").EntreeDuJournal} EntreeDuJournal */
/** @typedef {import("./carte-moment.js").ZonesDuMoment} ZonesDuMoment */
/** @typedef {import("./carte-moment.js").ListeDuJour} ListeDuJour */
/** @typedef {import("./activites-du-moment.js").StatutDuBilan} StatutDuBilan */
/** @typedef {import("./activites-du-moment.js").ColonneDeNiveau} ColonneDeNiveau */
/** @typedef {import("../eleves/eleves-et-appel.js").AppelDuJour} AppelDuJour */

/** l'appel est attendu un jour d'école, pendant la classe (8 h 20 – 16 h 30), hors pause méridienne
 *  @param {Date} date @returns {boolean} */
function appelAttenduA(date) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const enClasse = minutes >= 8 * 60 + 20 && minutes <= 16 * 60 + 30,
    pauseMidi = minutes > 11 * 60 + 45 && minutes < 13 * 60 + 40;
  return Calendrier.estEcole(date) && enClasse && !pauseMidi;
}
/** « 3 absents », « 1 absent » @param {number} nombreAbsents */
const absentsTexte = nombreAbsents => `${nombreAbsents} absent${nombreAbsents > 1 ? "s" : ""}`;
/** le bouton des présents dans la barre de menus : présents, absents, un point si l'appel reste à valider
 *  @param {number} presents @param {number} nombreAbsents @param {boolean} resteAValider */
function htmlPuceAppel(presents, nombreAbsents, resteAValider) {
  const absentsHtml = nombreAbsents ? html` <span class="absentsDuJour">· ${absentsTexte(nombreAbsents)}</span>` : "",
    point = resteAValider ? html`<i class="pointAValider" title="Appel pas encore validé"></i>` : "";
  return html`${svg("eleves")}<b>${presents}</b><span class="barreTexte"> présents</span>${absentsHtml}${point}`;
}
/** la bulle du bouton des présents @param {number} presents @param {number} nombreAbsents @param {boolean} resteAValider */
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
    courteHtml = dateCourte(date),
    champDate = /** @type {ElementDePage} */ ($("#date"));
  if (champDate._html !== courteHtml) {
    champDate._html = courteHtml;
    champDate.innerHTML = html`${html.brut(courteHtml)}`;
    Crochets.annoncer("zone:redessinee", "date");
    champDate.title = `${majuscule(temps)} · ouvrir les activités autour de la date`;
    champDate.setAttribute("aria-label", champDate.title);
  }
  elementExige("#dateTags").innerHTML = html`${Calendrier.tags(date).map(tag => Calendrier.tagHtml(tag))}`;
  elementExige("#horlogeBandeau").textContent = `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
  const n = inscritsAuj().length,
    nombreAbsents = absents().filter(absent => inscritLe(absent, texteDeLaDate(date))).length;
  const appel = /** @type {AppelDuJour} */ (appelDe(jour())),
    demiJournee = demiCourante(),
    valide = demiJournee === "apm" ? appel.apm?.valide : appel.matin.valide;
  const attendu = appelAttenduA(date),
    resteAValider = attendu && !valide;
  elementExige("#chipPresents").classList.toggle("todo", resteAValider);
  const puce = /** @type {ElementDePage} */ ($("#chipPresents")),
    presents = n - nombreAbsents,
    puceHtml = htmlPuceAppel(presents, nombreAbsents, resteAValider);
  if (puce._html !== String(puceHtml)) {
    puce._html = String(puceHtml);
    puce.innerHTML = html`${puceHtml}`;
    puce.title = bullePuceAppel(presents, nombreAbsents, resteAValider);
    puce.setAttribute("aria-label", puce.title);
  }
  Cantine.rendreChip();
}

let _sigJournee = "";
/** Fait redessiner la journée en entier au prochain rendu, même si rien ne semble avoir changé.
 *  Les autres modules appellent cette fonction au lieu d'écrire _sigJournee : un module ne peut pas modifier une
 *  variable qu'il importe (modules standard). */
function oublierDessinJournee() {
  _sigJournee = "";
}
/** la journée : seulement l'affichage, pendant et après la classe (le bilan et la préparation sont dans l'onglet Préparer) ;
   ensuite l'accroche « journee:rendu » (cases faites, aperçu, ressources, édition remplaçant)
 *  @param {boolean} [force] */
function rendreJournee(force) {
  const ecran = /** @type {ElementDePage} */ ($("#vueJournee"));
  if (ecran.classList.contains("modeApres")) {
    ecran.classList.remove("modeApres");
    force = true;
  }
  dessinerJournee(force);
  const e = etatJournee();
  if (e.type === "apres" && !e.apercu) {
    elementExige("#friseTitre").innerHTML = html`La journée du <span>${JOURS[maintenant().getDay()]}</span> est finie`;
    elementExige("#nowHint").innerHTML =
      html`<span class="small">Le bilan du jour et la préparation de demain se font dans l'onglet « Préparer ».</span>`;
  }
  Crochets.annoncer("journee:rendu", e);
  Lignage.caler($("#now"));
}
/** la journée sur l'Accueil : la carte « En ce moment » et ses boutons, « Ensuite », puis la liste des activités (widget
   Journée). Coupée en étapes : même ordre des écritures dans la page.
 *  @param {boolean} [force] */
function dessinerJournee(force) {
  const e = /** @type {EtatDeLaJournee} */ (etatJournee());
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
  elementExige("#friseTitre").innerHTML = html`${journee.titreFrise}`;
  const rows = /** @type {ElementDePage} */ ($("#rows"));
  rows.replaceChildren();
  (journee.liste || []).forEach((creneau, i) => rows.append(ligneJournee(e, journee, creneau, i)));
  rendrePastille(e);
}
/** ce qui change l'image de la journée (sinon, seule la barre de temps avance) @param {EtatDeLaJournee} e @param {Date} date */
function signatureJournee(e, date) {
  return JSON.stringify([
    e.type,
    e.i,
    e.rangHoraire,
    e.debut,
    e.avant,
    texteDeLaDate(date),
    e.plan?.length,
    e.jour && texteDeLaDate(e.jour),
    indexHoraire(e.plan || []),
    Deroule.etat().journal,
    aValider(e),
  ]);
}
/** pendant la classe : l'activité en cours, la suivante, les boutons, l'indication de l'horaire
 *  @param {EtatDeLaJournee} e @param {Date} date @param {ZonesDuMoment} zones @returns {ListeDuJour} */
function dessinerEnCours(e, date, zones) {
  const liste = e.plan;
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
/** la carte « En ce moment » : titre, horaire et lieu, contenu (ou une colonne par niveau), activités en même temps,
   matériel, documents liés, différenciation
 *  @param {EtatDeLaJournee} e @param {Date} date @param {ZonesDuMoment} zones @param {ActiviteDuJour} creneau */
function carteEnCeMoment(e, date, zones, creneau) {
  const detail = zones.detail;
  rendreCarte("now", creneau, etiquetteDuMoment(e));
  const lieu = lieuTexte(creneau) ? html`<span class="lieuMaintenant"> · ${lieuTexte(creneau)}</span>` : ""; // le lieu ne se coupe pas
  elementExige("#nowHeure").innerHTML = html`Prévu : ${plage(creneau)}${lieu}`;
  detail.innerHTML = html`${htmlContenuDuMoment(creneau)}`;
  const couloirsMoment = couloirs(creneau, e.jour || date);
  elementExige("#now").classList.toggle("momentDouble", !!couloirsMoment);
  if (couloirsMoment) {
    detail.replaceChildren();
    detail.append(couloirsMoment);
  }
  /* plusieurs niveaux côte à côte : le titre dit le moment partagé, chaque colonne dit son activité (cours-double.js) */
  if (couloirsMoment?.classList.contains("couloirsEnColonnes")) {
    elementExige("#nowTitre").textContent = [...couloirsMoment.querySelectorAll(".enteteCouloirDouble .pastilleNiveau")]
      .map(bouton => bouton.textContent)
      .join(" · ");
    elementExige("#iconeMaintenant").innerHTML = html`${svg("groupe")}`;
    Crochets.annoncer("zone:redessinee", "nowIc");
    elementExige("#iconeMaintenant").style.background = "var(--accent)";
  }
  const pll = enMemeTemps(e.jour || date, creneau);
  if (pll.length) detail.append(el("div", { class: "blocParallele" }, htmlEnMemeTemps(pll, creneau)));
  rendreMaterielDuMoment(creneau);
}
/** une ligne du widget Journée : l'activité s (rang i), avec celles du même moment, son statut et ses pièces jointes
 *  @param {EtatDeLaJournee} e @param {ListeDuJour} journee @param {ActiviteDuJour} creneau @param {number} i */
function ligneJournee(e, journee, creneau, i) {
  const aujourdhui = e.type === "cours" || e.type === "apres";
  const entree = aujourdhui ? Deroule.entree(i, creneau) : null,
    statut = entree?.statut ? STATUTS[/** @type {keyof typeof STATUTS} */ (entree.statut)] : null;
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
    ligne.classList.add("avecPiecesJointes");
    ligne.insertAdjacentHTML("beforeend", html`${PiecesJointes.bouton(piecesJointes)}`);
    PiecesJointes.brancher(ligne, piecesJointes);
  }
  return ligne;
}
/** les mêmes cartes que la grille de Préparer (11 novembre 2026) : teinte et liseré de la matière (--c), horaire à côté
   du titre (sauf pour les activités côte à côte, trop étroites : leur horaire propre reste dessous) ; une activité du
   même moment que s, en = l'entrée du bilan de s
 *  @param {ActiviteDuJour} x @param {boolean|undefined} principal @param {ActiviteDuJour} creneau
 *  @param {?EntreeDuJournal} entree */
function carteDuMoment(x, principal, creneau, entree) {
  const noteHtml = principal && aUneNote(entree) ? MARQUE_NOTE : "",
    titreHtml = html`<div class="titreDeLigne">${badgeNiveau(x)}${x.titre}${lieuHtml(x)}${noteHtml}</div>`;
  return html`<div class="carteActiviteLigne${principal ? " prin" : ""}" style="--c:${couleur(x.type)}">${pictoHtml(x)}
      <div class="texteActivite">${titreHtml}${dessousDuMoment(x, creneau)}</div></div>`;
}
/** l'horaire d'une activité qui ne suit pas celui de son créneau, sous son titre @param {ActiviteDuJour} x */
const horairePropreHtml = x => html`<div class="detailDeLigne horairePropreActivite">${plage(x)}</div>`;
/** sous le titre d'une activité du même moment : son horaire s'il diffère, sinon son contenu
 *  @param {ActiviteDuJour} x @param {ActiviteDuJour} creneau */
function dessousDuMoment(x, creneau) {
  if (horaireDifferent(x, creneau)) return horairePropreHtml(x);
  return x.contenu || x.detail ? html`<div class="detailDeLigne">${x.contenu || x.detail}</div>` : "";
}
/** dans une colonne de niveau : une seule activité, son titre sur deux lignes, son horaire dessous s'il diffère ;
   plusieurs : une ligne chacune, l'heure de début devant le titre
 *  @param {ActiviteDuJour} x @param {boolean} plusieurs @param {ActiviteDuJour} creneau @param {?EntreeDuJournal} entree */
function carteDeColonne(x, plusieurs, creneau, entree) {
  const heure = plusieurs && html`<span class="heureDebutActivite">${heureTexte(minutesDepuisMinuit(x.debut))}</span>`,
    noteHtml = x.principale && aUneNote(entree) ? MARQUE_NOTE : "",
    horaire = !plusieurs && horaireDifferent(x, creneau) ? horairePropreHtml(x) : "";
  const ouverture = html`<div class="carteActiviteLigne${x.principale ? " prin" : ""}" style="--c:${couleur(x.type)}" title="${x.titre} · ${plage(x)}">`;
  return html`${ouverture}${pictoHtml(x)}
      <div class="texteActivite"><div class="titreDeLigne">${heure}${x.titre}${lieuHtml(x)}${noteHtml}</div>${horaire}</div></div>`;
}
/** le contenu d'une ligne : l'heure et le statut, puis l'activité seule, ou les activités du même moment (en colonnes
   par niveau, ou côte à côte)
 *  @param {ActiviteDuJour} creneau @param {?EntreeDuJournal} entree @param {?StatutDuBilan} statut
 *  @param {ActiviteDuJour[]} autres @param {?ColonneDeNiveau[]} lanes */
function htmlLigne(creneau, entree, statut, autres, lanes) {
  const iconeStatutHtml = statut?.icone,
    iconeStatut = statut ? html`<span class="iconeStatutActivite">${html.brut(iconeStatutHtml)}</span>` : "",
    colonneHoraire = html`<div class="heureDeLigne">${iconeStatut}${heureTexte(minutesDepuisMinuit(creneau.debut))}</div>`;
  if (!autres.length) return html`${colonneHoraire}${htmlActiviteSeule(creneau, entree)}`;
  if (lanes) {
    const voies = lanes.map(voie => htmlVoie(voie, creneau, entree));
    return html`${colonneHoraire}<div class="activitesMemeMoment colonnesDeNiveaux" style="--nl:${lanes.length}">${voies}</div>`;
  }
  const cartes = [
    carteDuMoment(creneau, true, creneau, entree),
    ...autres.map(autre => carteDuMoment(autre, undefined, creneau, entree)),
  ];
  return html`${colonneHoraire}<div class="activitesMemeMoment">${cartes}</div>`;
}
/** une activité seule sur sa ligne : picto, titre, horaire, lieu, note, puis son contenu
 *  @param {ActiviteDuJour} creneau @param {?EntreeDuJournal} entree */
function htmlActiviteSeule(creneau, entree) {
  const noteHtml = aUneNote(entree) ? MARQUE_NOTE : "",
    aUnContenu = creneau.type !== "pause" && (creneau.contenu || creneau.detail),
    contenuHtml = aUnContenu ? html`<div class="detailDeLigne">${creneau.contenu || creneau.detail}</div>` : "";
  const titreHtml = html`<div class="titreDeLigne">${badgeNiveau(creneau)}${creneau.titre}<span class="plageDeLigne">${plage(creneau)}</span>${lieuHtml(creneau)}${noteHtml}</div>`;
  return html`${pictoHtml(creneau)}
       <div class="texteActivite">${titreHtml}${contenuHtml}</div>`;
}
/** une colonne de niveau (cours double) ou des activités en parallèle (∥) : la pastille, puis ses activités
 *  @param {ColonneDeNiveau} voie @param {ActiviteDuJour} creneau @param {?EntreeDuJournal} entree */
function htmlVoie(voie, creneau, entree) {
  const plusieurs = voie.activites.length > 1,
    cartes = voie.activites.map(creneauVoie => carteDeColonne(creneauVoie, plusieurs, creneau, entree));
  const pastille = html`<span class="pastilleNiveau${marqueDeVoie(voie.niveau)}">${voie.niveau}</span>`;
  return html`<div class="voieNiveauLigne">${pastille}<div class="cartesDeLaVoie${plusieurs ? " plusieurs" : ""}">${cartes}</div></div>`;
}
/** le lieu (ou l'intervenant) après un titre @param {ActiviteDuJour} x */
const lieuHtml = x => (lieuTexte(x) ? html` <span class="lieuActivite">${lieuTexte(x)}</span>` : "");

/** LA PASTILLE « en ce moment → ensuite », dans la barre de menus, avant les accès rapides (coeur/acces-rapides.css).
   Elle remplace la barre du bas (11 novembre 2026) : pendant la classe, sur tous les écrans, sauf l'Accueil
   quand il montre déjà le widget « En ce moment » ; masquée en dehors des heures de classe et en plein écran
   de travail (body.focus). Un clic ramène à l'Accueil.
 *  @param {EtatDeLaJournee} e */
function rendrePastille(e) {
  let pastille = $("#pastilleJour");
  if (!pastille) {
    pastille = el("button", { type: "button", id: "pastilleJour", class: "hidden" });
    pastille.onclick = () => afficherVue("journee");
    elementExige("#chipRemp").before(pastille);
    AccesRapides.suivre(pastille);
  }
  if (e.type !== "cours" || (vue === "journee" && Widgets.present("maintenant"))) {
    pastille.classList.add("hidden");
    return;
  }
  const creneau = e.plan[e.i],
    n = e.plan[e.i + 1],
    temps = e.debut ? tempsActivite(creneau, e.debut) : null;
  pastille.classList.toggle("bientot", !!temps && finProche(e, temps));
  const pastilleHtml = htmlPastille(e, creneau, n, temps);
  if (pastille._html !== String(pastilleHtml)) {
    pastille._html = String(pastilleHtml);
    pastille.innerHTML = html`${pastilleHtml}`;
    const texte = `${e.debut ? "Maintenant" : "À suivre"} : ${creneau.titre} (prévu ${plage(creneau)})${n ? ` · Ensuite : ${n.titre}` : ""}`;
    pastille.title = `${texte}. Un clic : retour à l'Accueil.`;
    pastille.setAttribute("aria-label", texte);
  }
  pastille.classList.remove("hidden");
}
/** Le contenu de la pastille : aperçu, activité en cours (ou à suivre), la suivante, la barre de temps.
 *  @param {EtatDeLaJournee} e @param {ActiviteDuJour} creneau l'activité en cours @param {ActiviteDuJour | undefined} n la suivante (aucune en fin de journée)
 *  @param {?TempsDeLActivite} temps null avant le début de l'activité */
function htmlPastille(e, creneau, n, temps) {
  const apercu = e.apercu ? html`<b class="pastilleApercu">${svg("oeil")}Aperçu</b>` : "",
    aSuivre = e.debut ? "" : html`<span class="motASuivre">À suivre :</span>`,
    fleche = html`<span class="pastilleFleche">${svg("suivant")}</span>`,
    suite = n && html`${fleche}<span class="pastilleJourSuite">${n.titre}</span>`;
  return html`${apercu}${aSuivre}<b class="pastilleJourActivite">${creneau.titre}</b>${suite}${temps ? barrePastille(temps) : ""}`;
}
/** La petite barre de temps de la pastille, rouge quand le temps prévu est dépassé. @param {TempsDeLActivite} temps */
function barrePastille(temps) {
  const largeur = Math.min(100, (temps.ecoule / temps.prevu) * 100).toFixed(1);
  return html`<i class="pastilleJourBarre${temps.reste < 0 ? " depasse" : ""}"><i style="width:${largeur}%"></i></i>`;
}
/** le lieu et l'intervenant d'une activité (« Gymnase · AESH ») @param {?ActiviteDuJour|undefined} creneau @returns {string} */
const lieuTexte = creneau => [creneau?.lieu, creneau?.intervenant].filter(Boolean).join(" · ");
/** SONDE DE L'EMPLOI DU TEMPS : point d'entrée pour l'assistant et les outils qui veulent savoir où en est la
   journée : activité en cours et suivante (titre, matière, niveau, lieu, intervenant, horaires), temps restant, avance
   ou retard sur l'horaire (en activités et en minutes), périodes particulières du jour, semaine A ou B, niveaux.
 *  @param {Date} [date] */
function sondeEmploiDuTemps(date) {
  const e = /** @type {EtatDeLaJournee} */ (etatJournee(date)),
    j = e.jour || maintenant(),
    resultat = {
      type: e.type,
      jour: texteDeLaDate(j),
      niveaux: niveauxClasse(),
      semaine: semaineAB(j),
      periodes: periodesDu(j).map(periode => periode.nom),
    };
  if (e.type !== "cours") return resultat;
  const creneau = e.plan[e.i],
    n = e.plan[e.i + 1],
    temps = tempsActivite(creneau, e.debut),
    /** Écrit la fiche de l'activité. @param {ActiviteDuJour|undefined} x */
    fiche = (/** @type {ActiviteDuJour|undefined} */ x) =>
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
    avance: e.i - e.rangHoraire,
    aValider: aValider(e),
    retard: e.debut
      ? Math.max(0, Math.round(minutes - minutesDepuisMinuit(creneau.fin)))
      : Math.max(0, Math.round(minutes - minutesDepuisMinuit(creneau.debut))),
  };
}
/** L'activité en cours, la suivante et le temps qui reste, ou null hors d'une activité. @returns {{creneau: object, suivant: object, reste: number}|null} */
function creneauCourant() {
  const e = etatJournee();
  if (e.type !== "cours") return null;
  const creneau = e.plan[e.i];
  return { creneau, suivant: e.plan[e.i + 1], reste: tempsActivite(creneau, e.debut).reste };
}
/* l'emploi du temps ou un jour préparé a changé (EdtDonnees, edt-modele.js) : la Journée et le bilan de Préparer (Apres) se redessinent */
Crochets.sur("edt:change", () => {
  _sigJournee = "";
  /** @type {function(): void} */ (EcranJournee.oublierBilan)();
  rendreJournee(true);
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
  lieuTexte,
  sondeEmploiDuTemps,
  creneauCourant,
};
