/* Les cartes « En ce moment » et « Ensuite » de l'Accueil : leur étiquette, leur icône et leur titre, la journée hors de la
   classe (jour sans classe, journée finie), et sous la carte en cours : son contenu, les activités du même moment, le
   matériel, les boutons (Précédente, consignes en grand, minuteur, Valider) et l'indication de l'horaire.
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js), le plan du jour (edt-modele.js), le cours double
     (cours-double.js), les documents liés (rapport.js), le minuteur, la visionneuse des documents et le socle.
   Données : aucune ; lit la journée par le déroulé.
   Accroches : aucune ; rendu.js l'appelle à chaque dessin de la journée.
   Pourquoi ainsi : rendu.js garde l'ordre du dessin (barre de menus, cartes, liste du jour, pastille) ; les pièces de
     chaque carte sont ici. */
import { Calendrier } from "../calendrier/calendrier.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { dateTexte, heureTexte, JOURS, majuscule, minutesDepuisMinuit, plage } from "../coeur/temps.js";
import { Visionneuse } from "../documents/documents.js";
import { coursDouble } from "../eleves/eleves-et-appel.js";
import { horaireDifferent } from "./activites-du-moment.js";
import { Autonomie } from "./cours-double.js";
import { couleur, Deroule } from "./deroule.js";
import { creneaux } from "./edt-modele.js";
import { documentsLies } from "./rapport.js";
import { Minuteur } from "../outils/minuteur.js";

/** @typedef {import("./gestes-du-deroule.js").DerouleAvecGestes} DerouleAvecGestes */
/** Deroule vu avec ses gestes (gestes-du-deroule.js, ajoutés par Deroule.declarerPartie) : le même objet. */
const DerouleEtGestes = /** @type {DerouleAvecGestes} */ (Deroule);

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** Les zones de la carte « En ce moment » que chaque dessin remplit : barre de temps, détail, boutons, indication.
 *  @typedef {{prog: ElementDePage, detail: ElementDePage, boutons: ElementDePage, hint: ElementDePage}} ZonesDuMoment */
/** Ce que la liste du jour montre : ses activités, l'activité en cours (-1 : aucune), le jour de la liste (pour les
 *  activités du même moment) et le titre de la liste. @typedef {{liste: ActiviteDuJour[], iCours: number, dListe: ?Date,
 *  titreFrise: MorceauHtml|string}} ListeDuJour */
/** Un document du dossier lié à une activité (entrée de Docs.index). @typedef {{nom: string, chemin: string,
 *  h: FileSystemFileHandle}} DocumentLie */

/** Un élément des cartes de l'Accueil : il est toujours dans la page (src/index.html). @param {string} selecteur
 *  @param {ParentNode} [racine] */
const elementDeLaCarte = (selecteur, racine) => /** @type {ElementDePage} */ ($(selecteur, racine));

/** Les éléments des deux cartes d'activité de l'Accueil, « En ce moment » (now) et « Ensuite » (next), nommés en
 *  entier ici seulement ; `zone` est le nom de la zone de l'icône que les thèmes ornent (themes/ornements-themes.js). */
const ELEMENTS_DES_CARTES = {
  now: { etiquette: "#nowEtiq", icone: "#iconeMaintenant", zone: "nowIc", titre: "#nowTitre", heure: "#nowHeure" },
  next: { etiquette: "#nextEtiq", icone: "#iconeSuivante", zone: "nextIc", titre: "#nextTitre", heure: "#nextHeure" },
};

/** Dessine une carte d'activité (étiquette, icône, titre, heure).
 *  @param {keyof typeof ELEMENTS_DES_CARTES} quelleCarte « now » ou « next »
 *  @param {ActiviteDuJour} creneau @param {string} etiquette */
function rendreCarte(quelleCarte, creneau, etiquette) {
  const carte = ELEMENTS_DES_CARTES[quelleCarte],
    icone = elementDeLaCarte(carte.icone);
  elementDeLaCarte(carte.etiquette).textContent = etiquette;
  icone.style.background = couleur(creneau?.type);
  icone.innerHTML = html`${svg(creneau?.icone || "etoile")}`;
  Crochets.annoncer("zone:redessinee", carte.zone);
  elementDeLaCarte(carte.titre).textContent = creneau ? creneau.titre : "";
  elementDeLaCarte(carte.heure).textContent = creneau ? plage(creneau) : "";
}
/** « En ce moment » vidé avant d'être redessiné ; rend ses zones : barre de temps, détail, boutons, indication.
 *  @returns {ZonesDuMoment} */
function viderEnCeMoment() {
  const zones = {
    prog: elementDeLaCarte("#nowProg"),
    detail: elementDeLaCarte("#nowDetail"),
    boutons: elementDeLaCarte("#nowBtns"),
    hint: elementDeLaCarte("#nowHint"),
  };
  zones.prog.classList.add("hidden");
  zones.detail.textContent = "";
  zones.boutons.replaceChildren();
  zones.hint.textContent = "";
  elementDeLaCarte("#ressourcesMaintenant").replaceChildren();
  elementDeLaCarte("#now").classList.remove("momentDouble");
  elementDeLaCarte("#carteSuivante").classList.remove("hidden");
  return zones;
}
/** Hors de la classe (pas de classe aujourd'hui) ou la journée finie : rend la liste à montrer, son jour et son titre.
 *  @param {EtatDeLaJournee} e @param {Date} date maintenant @param {ZonesDuMoment} zones @returns {ListeDuJour} */
function dessinerHorsClasse(e, date, zones) {
  const j = /** @type {?Date} */ (e.type === "off" ? e.jour : e.demain);
  // la frise : bilan de la journée finie (cliquer pour corriger), ou plan du prochain jour de classe
  const journee = {
    liste: listeHorsClasse(e, j),
    iCours: -1,
    dListe: e.type === "apres" ? e.jour || date : j,
    titreFrise: titreFriseHorsClasse(e, date, j),
  };
  rendreCarteHorsClasse(e, date);
  elementDeLaCarte("#nowHeure").textContent = j ? `Prochain jour de classe : ${dateTexte(j)}` : "";
  // en fin de journée, on peut revenir à la dernière activité
  if (e.type === "apres") {
    const bouton = el(
      "button",
      { class: "btn", onclick: () => DerouleEtGestes.precedente() },
      html`${svg("precedent")} Revenir à la dernière activité`
    );
    zones.boutons.append(bouton);
  }
  rendreSuiteHorsClasse(e, j);
  return journee;
}
/** Hors de la classe, la liste de la frise : le bilan de la journée finie, ou le plan du prochain jour de classe.
 *  @param {EtatDeLaJournee} e @param {?Date} j le prochain jour de classe @returns {ActiviteDuJour[]} */
function listeHorsClasse(e, j) {
  if (e.type === "apres") return e.plan;
  return j ? /** @type {ActiviteDuJour[]} */ (creneaux(j)) : [];
}
/** Hors de la classe, le titre de la frise. @param {EtatDeLaJournee} e @param {Date} date maintenant
 *  @param {?Date} j le prochain jour de classe */
function titreFriseHorsClasse(e, date, j) {
  if (e.type === "apres")
    return html`Bilan de la journée du <span>${JOURS[date.getDay()]}</span> <span class="small" style="color:var(--muted)">(cliquer sur une activité pour corriger)</span>`;
  return j ? html`Prochain jour de classe : <span>${dateTexte(j)}</span>` : "Aucun jour de classe prévu";
}
/** Le nom d'un jour sans classe : celui du calendrier s'il en a un, sinon « Pas de classe » ou « Pas d'école ».
 *  @param {Date} date @returns {string} */
function nomDuJourSansClasse(date) {
  const nomDuCalendrier = Calendrier.defaut(date).libelle;
  if (nomDuCalendrier) return nomDuCalendrier;
  return Calendrier.jour(date).ecole === false ? "Pas de classe aujourd'hui" : "Pas d'école aujourd'hui";
}
/** La carte « En ce moment » hors de la classe : une fausse pause (maison un jour sans classe, étoile en fin de
 *  journée). @param {EtatDeLaJournee} e @param {Date} date maintenant */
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
/** La carte « Ensuite » hors de la classe : la première activité du prochain jour de classe.
 *  @param {EtatDeLaJournee} e @param {?Date} j le prochain jour de classe */
function rendreSuiteHorsClasse(e, j) {
  const demain = j ? /** @type {?ActiviteDuJour[]} */ (creneaux(j)) : null;
  if (!j || !demain?.[0]) {
    elementDeLaCarte("#carteSuivante").classList.add("hidden");
    return;
  }
  const etiquette = e.type === "apres" ? `${majuscule(JOURS[j.getDay()])}, pour commencer` : "Pour commencer";
  rendreCarte("next", demain[0], etiquette);
}
/** L'étiquette de la carte « En ce moment » : avant la classe, pendant l'activité, ou en attendant qu'elle commence.
 *  @param {EtatDeLaJournee} e */
function etiquetteDuMoment(e) {
  if (e.avant) return "Pour commencer";
  return e.debut ? "En ce moment" : "À suivre";
}
/** Le contenu de l'activité en cours, en gras, puis son détail ; sans contenu, le détail seul.
 *  @param {ActiviteDuJour} creneau */
function htmlContenuDuMoment(creneau) {
  if (!creneau.contenu) return html`${creneau.detail || ""}`;
  const detailHtml = creneau.detail ? html`<span class="detailCreneauEnCours">${creneau.detail}</span>` : "";
  return html`<b class="contenuCreneau">${creneau.contenu}</b>${detailHtml}`;
}
/** Les activités qui ont lieu en même temps (∥) : titre, horaire s'il diffère, contenu.
 *  @param {ActiviteDuJour[]} paralleles @param {ActiviteDuJour} creneau l'activité en cours */
function htmlEnMemeTemps(paralleles, creneau) {
  const activites = paralleles.map((parallele, i) => {
    const horaire = horaireDifferent(parallele, creneau) ? html` <small>(${plage(parallele)})</small>` : "",
      contenuHtml = parallele.contenu || parallele.detail ? html` · ${parallele.contenu || parallele.detail}` : "";
    return html`${i ? " ; " : ""}<b>${parallele.titre}</b>${horaire}${contenuHtml}`;
  });
  return html`<span class="pastilleNiveau pastilleParallele">∥</span> En même temps : ${activites}`;
}
/** Sous la carte « En ce moment » : le matériel, les documents liés (un bouton chacun) et la différenciation.
 *  @param {ActiviteDuJour} creneau */
function rendreMaterielDuMoment(creneau) {
  // un document déjà joint à l'activité a son bouton parmi les pièces jointes (journee/visualisation.js) : pas deux fois
  const joints = /** @type {{chemin?: string}[]} */ (creneau.ressources || []),
    dejaJoints = new Set(joints.map(ressource => ressource.chemin).filter(Boolean)),
    docs = /** @type {DocumentLie[]} */ (documentsLies(creneau)).filter(
      document => !dejaJoints.has("documents/" + document.chemin)
    ),
    mat = elementDeLaCarte("#ressourcesMaintenant");
  if (!(creneau.materiel || docs.length || creneau.diff)) return;
  const materiel = creneau.materiel ? html`<div><b>Matériel :</b> ${creneau.materiel}</div>` : "",
    differenciation = creneau.diff ? html`<details><summary>Différenciation</summary>${creneau.diff}</details>` : "";
  mat.innerHTML = html`${materiel}<div class="nowDocs"></div>${differenciation}`;
  docs.forEach(document => {
    const bouton = el(
      "button",
      { class: "btn boutonDocumentCreneau" },
      html`${svg("fichier")} ${document.nom.replace(/\.[^.]+$/, "")}`
    );
    bouton.onclick = async () => Visionneuse.ouvrirFichier(await document.h.getFile(), null, document.nom);
    elementDeLaCarte(".nowDocs", mat).append(bouton);
  });
}
/** « Précédente », les consignes en grand, le minuteur jusqu'à la fin de l'activité.
 *  @param {EtatDeLaJournee} e @param {ZonesDuMoment} zones @param {ActiviteDuJour[]} liste le plan du jour */
function boutonsSecondaires(e, zones, liste) {
  // « Précédente » seulement s'il y a avant une activité autre qu'une pause
  if (liste.slice(0, e.i).some(autre => autre.type !== "pause"))
    zones.boutons.append(
      el(
        "button",
        {
          class: "btn",
          "data-tour": "journee.precedente",
          title: "Revenir à l'activité précédente (on n'a pas fini) : sa coche s'en va",
          onclick: () => DerouleEtGestes.precedente(),
        },
        html`${svg("precedent")}<span>Précédente</span>`
      )
    );
  // les consignes en grand ne sont pas proposées en cours double
  if (!coursDouble())
    zones.boutons.append(
      el(
        "button",
        {
          class: "btn",
          title: "Afficher les consignes de l'activité en grand (travail en autonomie)",
          "aria-label": "Consignes en grand",
          onclick: () => Autonomie.ouvrir(null),
        },
        html`${svg("presenter")}`
      )
    );
  // minuteur jusqu'à la fin : seulement quand l'activité a commencé, et pas en aperçu
  if (e.debut && !e.apercu)
    zones.boutons.append(
      el(
        "button",
        {
          class: "btn",
          id: "nowMin",
          title: "Minuteur jusqu'à la fin de l'activité (lancé aussitôt)",
          "aria-label": "Minuteur jusqu'à la fin de l'activité",
          onclick: () => Minuteur.jusquaFin(),
        },
        html`${svg("minuteur")}`
      )
    );
}
/** La journée n'avance que quand l'enseignant valide l'activité (journee/deroule.js) : « Valider » la note faite et
 *  passe à la suivante ; avant la classe, « Commencer » ; pendant une pause, l'activité qui suit commence tout de suite.
 *  @param {EtatDeLaJournee} e @param {ZonesDuMoment} zones @param {ActiviteDuJour} creneau l'activité en cours
 *  @param {ActiviteDuJour | undefined} n la suivante @param {boolean} aVal l'activité attend d'être validée */
function boutonPrincipal(e, zones, creneau, n, aVal) {
  const prim = actionPrincipale(e, creneau, n);
  zones.boutons.append(
    el(
      "button",
      {
        class: `btn actionPrincipale${aVal ? " aValider" : ""}`,
        "data-tour": "journee.suivante",
        title: prim.titre,
        "aria-label": prim.titre,
        onclick: prim.geste,
      },
      html`${prim.texte}`
    )
  );
}
/** Le bouton principal change selon le cas : avant la première activité, aperçu, pause, activité en cours ; rend son
 *  texte, sa bulle (titre) et son geste. @param {EtatDeLaJournee} e @param {ActiviteDuJour} creneau
 *  @param {ActiviteDuJour | undefined} n la suivante
 *  @returns {{texte: MorceauHtml|string, titre: string, geste: () => void}} */
function actionPrincipale(e, creneau, n) {
  const suivante = n ? html`<span>Suivante</span>${svg("suivant")}<span>${n.titre}</span>` : "";
  if (e.avant)
    return {
      texte: html`${svg("suivant")}<span>Commencer</span>`,
      titre: "Commencer la première activité maintenant",
      geste: () => DerouleEtGestes.demarrer(),
    };
  if (e.apercu)
    return {
      texte: suivante || "Dernière activité",
      titre: "Aperçu : l'activité suivante de cette journée (rien n'est noté)",
      geste: () => DerouleEtGestes.suivante(),
    };
  if (creneau.type === "pause")
    return {
      texte: suivante || "Terminer la journée ▶",
      titre: "Commencer l'activité suivante sans attendre la fin de la pause",
      geste: () => DerouleEtGestes.valider(),
    };
  const apres = n ? `à « ${n.titre} »` : "à la fin de la journée";
  return {
    texte: n
      ? html`${svg("coche")}<span>Valider</span>${svg("suivant")}<span>${n.titre}</span>`
      : html`${svg("coche")}<span>Valider et terminer la journée</span>`,
    titre: `Valider « ${creneau.titre} » (faite) et passer ${apres} : la journée n'avance que quand vous validez`,
    geste: () => DerouleEtGestes.valider(),
  };
}
/** En retard ou en avance sur l'horaire, temps prévu dépassé, avant la classe. @param {EtatDeLaJournee} e
 *  @param {ZonesDuMoment} zones @param {ActiviteDuJour[]} liste le plan du jour @param {boolean} aVal l'activité attend
 *  d'être validée */
function indicationHoraire(e, zones, liste, aVal) {
  const hint = zones.hint;
  const indication = e.rangHoraire,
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
            onclick: () => DerouleEtGestes.rattraper(),
          },
          html`✓ Tout est fait jusqu'ici`
        )
      );
    else if (aVal) hint.append(document.createTextNode("Validez l'activité pour passer à la suite."));
  } else if (avance)
    hint.textContent = `En avance sur l'horaire${indication < liste.length ? ` (prévu maintenant : ${liste[indication].titre})` : ""}.`;
  else if (aVal) hint.textContent = "Temps prévu dépassé : validez l'activité pour passer à la suite.";
  else if (e.avant)
    hint.textContent = `La classe commence à ${heureTexte(minutesDepuisMinuit(liste[0].debut))}. Ensuite, validez chaque activité pour passer à la suivante.`;
}

export {
  rendreCarte,
  viderEnCeMoment,
  dessinerHorsClasse,
  etiquetteDuMoment,
  htmlContenuDuMoment,
  htmlEnMemeTemps,
  rendreMaterielDuMoment,
  boutonsSecondaires,
  boutonPrincipal,
  indicationHoraire,
};
