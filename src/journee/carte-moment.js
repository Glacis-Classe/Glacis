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
import {
  dateTexte,
  heureTexte,
  JOURS,
  maintenant,
  majuscule,
  minutesDepuisMinuit,
  plage,
  typographieFrancaise,
} from "../coeur/temps.js";
import { Visionneuse } from "../documents/documents.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { horaireDifferent } from "./activites-du-moment.js";
import { activitesDuCreneau } from "./bilan-par-niveau.js";
import { Autonomie } from "./cours-double.js";
import { couleur, Deroule, tempsActivite } from "./deroule.js";
import { creneaux } from "./edt-modele.js";
import { cleDesEtapes } from "./etapes-cochees.js";
import { feuilleDeRoute } from "./feuille-de-route.js";
import { lireMateriel } from "./lecture-seance.js";
import { boutonNoterAutrement } from "./menu-activite.js";
import { pictogrammeDuCreneau } from "./pictogramme-du-creneau.js";
import { documentsIntrouvables, documentsLies } from "./rapport.js";
import { differenciationDeLActivite, estPreparee, FichesLiees, materielDeLActivite } from "./seance-preparee.js";
import { avecLEnseignantMaintenant, seanceSuivie } from "./seance-suivie.js";
import { Minuteur } from "../outils/minuteur.js";

/** @typedef {import("./gestes-du-deroule.js").DerouleAvecGestes} DerouleAvecGestes */
/** Deroule vu avec ses gestes (gestes-du-deroule.js, ajoutés par Deroule.declarerPartie) : le même objet. */
const DerouleEtGestes = /** @type {DerouleAvecGestes} */ (Deroule);

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** Les zones de la carte « En ce moment » que chaque dessin remplit : barre de temps, détail, boutons, indication.
 *  @typedef {{prog: ElementDePage, detail: ElementDePage, boutons: ElementDePage, hint: ElementDePage}} ZonesDuMoment */
/** Ce que le widget Journée montre : ses activités, leur jour et son titre.
 *  @typedef {{liste: ActiviteDuJour[], dListe: ?Date, titreFrise: MorceauHtml|string}} ListeDuJour */
/** Ce que fait un bouton plein : son texte, sa bulle, son geste ; attendue : cerclé, le temps prévu est dépassé.
 *  @typedef {{texte: MorceauHtml|string, titre: string, geste: () => void, attendue?: boolean}} ActionPrincipale */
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
  icone.style.backgroundColor = couleur(creneau?.type);
  icone.innerHTML = html`${svg(pictogrammeDuCreneau(creneau))}`;
  Crochets.annoncer("zone:redessinee", carte.zone);
  elementDeLaCarte(carte.titre).textContent = creneau ? typographieFrancaise(creneau.titre) : "";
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
  elementDeLaCarte("#nowSousTitre").textContent = "";
  elementDeLaCarte("#ressourcesMaintenant").replaceChildren();
  elementDeLaCarte("#now").classList.remove("momentDouble", "momentDecale", "momentAvecSeance");
  elementDeLaCarte("#carteSuivante").classList.remove("hidden", "suiteParNiveau");
  $("#materielASortir")?.remove();
  return zones;
}
/** Hors de la classe (pas de classe aujourd'hui) ou la journée finie : rend la liste à montrer, son jour et son titre.
 *  @param {EtatDeLaJournee} e @param {Date} date maintenant @param {ZonesDuMoment} zones @returns {ListeDuJour} */
function dessinerHorsClasse(e, date, zones) {
  const j = /** @type {?Date} */ (e.type === "off" ? e.jour : e.demain);
  // la frise : bilan de la journée finie (cliquer pour corriger), ou plan du prochain jour de classe
  const journee = {
    liste: listeHorsClasse(e, j),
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
    icone: sansClasse ? "maison" : "matiere-etoile",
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
/** La séance de l'activité en cours : sa feuille de route, son détail sous le titre ; sans séance écrite, le détail seul.
 *  @param {ActiviteDuJour} creneau @param {EtatDeLaJournee} e @param {ElementDePage} detail la zone à remplir */
function rendreSeanceDuMoment(creneau, e, detail) {
  const seance = seanceAMontrer(creneau, e),
    preparee = estPreparee(creneau);
  elementDeLaCarte("#now").classList.toggle("momentAvecSeance", preparee);
  elementDeLaCarte("#nowSousTitre").textContent = preparee ? creneau.detail || "" : "";
  signalerLAutonomie(seance);
  if (!preparee) {
    detail.textContent = creneau.detail || "";
    return;
  }
  detail.append(feuilleDeRoute(seance));
}
/** En classe à un seul niveau, une séance en autonomie le dit sous son titre ; un clic affiche ses consignes en grand. (À
 *  plusieurs niveaux, chaque colonne le dit.) @param {import("./seance-suivie.js").SeanceSuivie} seance */
function signalerLAutonomie(seance) {
  if (coursDouble() || avecLEnseignantMaintenant(seance) !== false) return;
  const bouton = el(
    "button",
    {
      class: "btn mini voieEnAutonomie",
      title: "Afficher les consignes en grand",
      onclick: () => Autonomie.ouvrir(null),
    },
    html`${svg("presenter", "iconeSvg iconeDansTexte")}<span>Autonomie</span>`
  );
  elementDeLaCarte("#nowSousTitre").append(bouton);
}
/** La séance de l'activité en cours, pour toute la classe. @param {ActiviteDuJour} creneau @param {EtatDeLaJournee} e
 *  @returns {import("./seance-suivie.js").SeanceSuivie} */
const seanceAMontrer = (creneau, e) =>
  seanceSuivie(creneau, {
    texte: creneau.contenu || "",
    cle: cleDesEtapes(creneau, e.i),
    ecoule: e.debut ? tempsActivite(creneau, e.debut).ecoule : 0,
    commencee: !!e.debut && !e.apercu,
    niveau: niveauxClasse()[0],
  });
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
/** Une ligne du matériel : ce que c'est, puis les choses ; rien si la liste est vide. @param {string} nom @param {string[]} choses */
const ligneDeMaterielHtml = (nom, choses) =>
  choses.length ? html`<p class="ligneDeMateriel"><b>${nom}</b> ${choses.join(" · ")}</p>` : "";
/** Sous la séance : le matériel, les documents liés (un bouton chacun) et la différenciation ; ce que le cahier journal ne
 *  dit pas vient de la fiche de préparation.
 *  @param {ActiviteDuJour} creneau @param {ElementDePage} zone la zone à remplir (.materielDuMoment) */
function rendreMaterielDuMoment(creneau, zone) {
  // un document déjà joint à l'activité a son bouton parmi les pièces jointes (journee/visualisation.js) : pas deux fois
  const joints = /** @type {{chemin?: string}[]} */ (creneau.ressources || []),
    dejaJoints = new Set(joints.map(ressource => ressource.chemin).filter(Boolean)),
    docs = /** @type {DocumentLie[]} */ (documentsLies(creneau)).filter(
      document => !dejaJoints.has("documents/" + document.chemin)
    );
  const texteDuMateriel = materielDeLActivite(creneau),
    prevue = differenciationDeLActivite(creneau);
  if (!(texteDuMateriel || docs.length || prevue.length)) return;
  const { materiel: aSortir, outils } = lireMateriel(texteDuMateriel),
    materiel = [
      ligneDeMaterielHtml("Matériel", aSortir),
      ligneDeMaterielHtml("Documents", documentsIntrouvables(creneau)),
      ligneDeMaterielHtml("Outils Glacis", outils),
    ],
    paragraphes = prevue.map(texte => html`<p>${texte}</p>`),
    differenciation = prevue.length ? html`<details><summary>Différenciation</summary>${paragraphes}</details>` : "";
  zone.innerHTML = html`${materiel}<div class="nowDocs"></div>${differenciation}`;
  docs.forEach(document => {
    const bouton = el(
      "button",
      { class: "btn boutonDocumentCreneau" },
      html`${svg("fichier")} ${document.nom.replace(/\.[^.]+$/, "")}`
    );
    bouton.onclick = async () => Visionneuse.ouvrirFichier(await document.h.getFile(), null, document.nom);
    elementDeLaCarte(".nowDocs", zone).append(bouton);
  });
}
/** « Précédente » : revenir à l'activité d'avant, pour la classe ou pour un seul niveau (colonne-d-un-niveau.js).
 *  @param {{nom: string, titre: string, geste: () => void}} retour */
const boutonPrecedente = ({ nom, titre, geste }) =>
  el(
    "button",
    { class: "btn", "data-tour": "journee.precedente", title: titre, "aria-label": nom, onclick: geste },
    html`${svg("precedent")}`
  );
/** Le bouton de la fiche de préparation d'une activité, qui l'ouvre en entier ; aucune fiche : aucun bouton.
 *  @param {ActiviteDuJour} creneau @returns {HTMLElement[]} */
function boutonDeLaFiche(creneau) {
  const fiche = FichesLiees.lire(creneau);
  if (!fiche) return [];
  const attributs = {
    class: "btn",
    "data-tour": "journee.fiche",
    title: "Ouvrir la fiche de préparation de la séance",
    "aria-label": "Fiche de préparation",
    onclick: () => FichesLiees.ouvrir(fiche.id),
  };
  return [el("button", attributs, html`${svg("fichePrep")}`)];
}
/** « Précédente », la fiche de préparation, les consignes en grand, le minuteur jusqu'à la fin de l'activité.
 *  @param {EtatDeLaJournee} e @param {ZonesDuMoment} zones @param {ActiviteDuJour[]} liste le plan du jour */
function boutonsSecondaires(e, zones, liste) {
  // « Précédente » seulement s'il y a avant une activité autre qu'une pause
  if (liste.slice(0, e.i).some(autre => autre.type !== "pause"))
    zones.boutons.append(
      boutonPrecedente({
        nom: "Précédente",
        titre: "Précédente : revenir à l'activité d'avant (on n'a pas fini) ; sa coche s'en va",
        geste: () => DerouleEtGestes.precedente(),
      })
    );
  zones.boutons.append(...boutonDeLaFiche(liste[e.i]));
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
  boutonMinuteur(e, zones);
}
/** Le minuteur jusqu'à la fin : seulement quand l'activité a commencé, et pas en aperçu.
 *  @param {EtatDeLaJournee} e @param {ZonesDuMoment} zones */
function boutonMinuteur(e, zones) {
  if (!e.debut || e.apercu) return;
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
/** Un bouton plein, et à côté la flèche qui note autrement que fait (menu-activite.js). @param {ActionPrincipale} action
 *  @param {import("./menu-activite.js").ANoterAutrement} [aNoter] ce que la flèche note ; absent : pas de flèche
 *  @returns {HTMLElement} */
function boutonDeValidation({ texte, titre, geste, attendue }, aNoter) {
  const bouton = el(
    "button",
    {
      class: `btn actionPrincipale${attendue ? " validationAttendue" : ""}`,
      "data-tour": "journee.suivante",
      title: titre,
      "aria-label": titre,
      onclick: geste,
    },
    html`${texte}`
  );
  if (!aNoter) return bouton;
  const boutonDouble = el("span", { class: "boutonDouble" });
  boutonDouble.append(bouton, boutonNoterAutrement(aNoter));
  return boutonDouble;
}
/** La journée n'avance que quand l'enseignant valide l'activité (journee/deroule.js) : « Valider » la note faite et
 *  passe à la suivante ; avant la classe, « Commencer » ; pendant une pause, l'activité qui suit commence tout de suite.
 *  @param {EtatDeLaJournee} e @param {ZonesDuMoment} zones @param {ActiviteDuJour} creneau l'activité en cours
 *  @param {ActiviteDuJour | undefined} n la suivante @param {boolean} attendue l'activité attend d'être validée */
function boutonPrincipal(e, zones, creneau, n, attendue) {
  const { seNote, ...action } = actionPrincipale(e, creneau, n),
    aNoter = {
      titre: creneau.titre,
      activites: activitesDuCreneau(e.jour || maintenant(), e.i),
      statut: Deroule.statutDuRang(e.i),
      noter: (/** @type {string} */ statut) => DerouleEtGestes.statut(e.i, creneau, statut),
    };
  zones.boutons.append(boutonDeValidation({ ...action, attendue }, seNote ? aNoter : undefined));
}
/** « Tout valider » : tous les niveaux d'un coup, quand ils sont au même créneau. @param {ZonesDuMoment} zones */
function boutonToutValider(zones) {
  const titre = "Tout valider : les activités de tous les niveaux sont faites, et la classe passe à la suite";
  zones.boutons.append(
    el(
      "button",
      { class: "btn toutValider", title: titre, "aria-label": titre, onclick: () => DerouleEtGestes.valider() },
      html`${svg("coche")}<span>Tout<i> valider</i></span>`
    )
  );
}
/** Le bouton principal change selon le cas : avant la première activité, aperçu, pause, activité en cours ; rend son
 *  texte, sa bulle (titre), son geste, et si ce geste note l'activité (seNote). @param {EtatDeLaJournee} e @param {ActiviteDuJour} creneau
 *  @param {ActiviteDuJour | undefined} n la suivante @returns {ActionPrincipale & {seNote?: boolean}} */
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
      ? html`${svg("coche")}<span>Valider</span>`
      : html`${svg("coche")}<span>Valider et terminer la journée</span>`,
    titre: `Valider « ${creneau.titre} » (faite) et passer ${apres} : la journée n'avance que quand vous validez`,
    geste: () => DerouleEtGestes.valider(),
    seNote: true,
  };
}
/** Combien d'activités restent à noter jusqu'à celle de l'horaire ; aucune en avance, à l'heure, avant la classe, en aperçu.
 *  @param {EtatDeLaJournee} e @returns {number} */
const activitesEnRetard = e =>
  e.apercu || e.avant
    ? 0
    : e.plan.filter(
        (creneau, rang) =>
          rang >= e.i && rang < e.rangHoraire && creneau.type !== "pause" && !Deroule.statutDuRang(rang)
      ).length;
/** En retard ou en avance sur l'horaire, temps prévu dépassé, avant la classe. @param {EtatDeLaJournee} e
 *  @param {ZonesDuMoment} zones @param {ActiviteDuJour[]} liste le plan du jour @param {boolean} aVal l'activité attend
 *  d'être validée */
function indicationHoraire(e, zones, liste, aVal) {
  const hint = zones.hint;
  const indication = e.rangHoraire,
    retard = !e.apercu && !e.avant && indication > e.i,
    avance = !e.apercu && !e.avant && indication < e.i;
  if (retard) {
    const reste = activitesEnRetard(e);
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
  rendreSeanceDuMoment,
  seanceAMontrer,
  htmlEnMemeTemps,
  rendreMaterielDuMoment,
  boutonPrecedente,
  boutonDeLaFiche,
  boutonsSecondaires,
  boutonMinuteur,
  boutonDeValidation,
  boutonPrincipal,
  boutonToutValider,
  activitesEnRetard,
  indicationHoraire,
};
