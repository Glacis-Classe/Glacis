/* WIDGETS DE L'ACCUEIL (moteur : journee/widgets.js ; styles : journee/widgets.css).
   · « En ce moment », « Ensuite » et « Journée » accueillent les cartes #now, #next et #frise,
     toujours dessinées par journee/rendu.js : la taille ne change que leur présentation ;
     « Journée » est le cahier journal du jour (en moyen, la liste défile jusqu'à l'activité en cours) ;
   · « Horloge » : horloge à aiguilles qui suit l'heure (mêmes couleurs que l'outil Horloge :
     petite aiguille rouge, grande aiguille bleue) ;
   · « Date » : le jour et la date ; en moyen, hier et demain, pour le rituel du matin.
   Les widgets se mettent à jour avec l'Accueil (⚓ journee:rendu, chaque seconde quand il est affiché),
   une fois par minute pour l'horloge et la date.
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js), le calendrier et le socle.
   Données : aucune qui lui soit propre (les réglages des widgets : section « accueil », par Widgets).
   Accroches : se déclare auprès du moteur (Widgets.declarer) ; écoute « journee:rendu ». */
import { ajouterJours, Calendrier } from "../calendrier/calendrier.js";
import { Crochets } from "../coeur/crochets.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { JOURS, maintenant, majuscule, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { Widgets } from "./widgets.js";

Widgets.declarer("maintenant", 110, {
  nom: "En ce moment",
  icone: "eclair",
  carte: "#now",
  defaut: "grand",
  description:
    "L'activité en cours : horaire, temps restant, contenu préparé ou fiche de préparation (phase en cours, consigne), Précédente et Suivante.",
  tailles: { petit: [2, 1], moyen: [2, 2], grand: [2, 3] },
});
Widgets.declarer("ensuite", 120, {
  nom: "Ensuite",
  icone: "suivant",
  carte: "#carteSuivante",
  defaut: "moyen",
  description: "L'activité suivante, son horaire et le matériel à sortir, pour préparer la transition.",
  tailles: { petit: [1, 1], moyen: [2, 1] },
});
Widgets.declarer("journee", 130, {
  nom: "Journée",
  icone: "cahierJ",
  carte: "#friseJournee",
  defaut: "grand",
  description:
    "Le cahier journal du jour : toutes les activités, les cases « fait », l'aperçu d'un autre jour et les rapports.",
  tailles: { moyen: [2, 2], grand: [2, 4] },
  /* en moyen, la liste défile : l'activité en cours reste au milieu (seulement quand elle change, pour ne pas gêner un défilement à la main) */
  maj(force) {
    const w = $('#grilleDesWidgetsAccueil > .widgetDeGrille[data-type-widget="journee"]'),
      rows = $("#rows");
    if (!w || !rows) return;
    const ligneCours = $(".row.cours", rows),
      cle = `${w.dataset.taille}|${ligneCours ? [...rows.children].indexOf(ligneCours) : -1}|${$("#friseTitre")?.textContent}`;
    if (!force && cle === this._cle) return;
    this._cle = cle;
    if (w.dataset.taille !== "moyen") {
      rows.scrollTop = 0;
      return;
    }
    rows.scrollTop = ligneCours
      ? Math.max(
          0,
          rows.scrollTop +
            ligneCours.getBoundingClientRect().top -
            rows.getBoundingClientRect().top -
            (rows.clientHeight - ligneCours.offsetHeight) / 2
        )
      : 0;
  },
});

/* ----- Horloge ----- */
const WidgetHorloge = {
  minute: -1,
  /** Crée le widget de l'horloge. */
  creer() {
    const carte = el("div", { class: "card carteDeWidget widgetHorloge", role: "img" });
    carte.innerHTML = html`<svg viewBox="-112 -112 224 224" aria-hidden="true"></svg>`;
    this.cadran(carte);
    return carte;
  },
  /** Dessine le cadran de l'horloge. @param {HTMLElement} carte */
  cadran(carte) {
    const rayon = 100,
      point = (/** @type {number} */ angle, /** @type {number} */ distance) =>
        [Math.sin((angle * Math.PI) / 180) * distance, -Math.cos((angle * Math.PI) / 180) * distance].map(valeur =>
          valeur.toFixed(2)
        );
    const dessin = [html`<circle r="${rayon + 6}" class="horlogeBord"/><circle r="${rayon}" class="horlogeFace"/>`];
    for (let k = 0; k < 60; k++) {
      const h = k % 5 === 0,
        [departX, departY] = point(k * 6, rayon - (h ? 9 : 5)),
        [x1, y1] = point(k * 6, rayon - 1);
      dessin.push(
        html`<line x1="${departX}" y1="${departY}" x2="${x1}" y2="${y1}" class="${h ? "graduationCinqMinutes" : "graduationMinute"}"/>`
      );
    }
    for (let k = 1; k <= 12; k++) {
      const [x, y] = point(k * 30, rayon - 24);
      dessin.push(html`<text x="${x}" y="${y}" class="chiffreHorloge gros">${k}</text>`);
    }
    dessin.push(html`<g class="aiguillesHorloge"></g><circle r="5.5" class="horlogeCentre"/>`);
    elementExige("svg", carte).innerHTML = html`${dessin}`;
  },
  /** Met à jour l'horloge. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.horloge._el;
    if (!carte?.isConnected) return;
    const date = maintenant(),
      h = date.getHours(),
      minutes = date.getMinutes();
    if (!force && minutes === this.minute) return;
    this.minute = minutes;
    const rayon = 100,
      point = (/** @type {number} */ angle, /** @type {number} */ distance) =>
        [Math.sin((angle * Math.PI) / 180) * distance, -Math.cos((angle * Math.PI) / 180) * distance].map(valeur =>
          valeur.toFixed(2)
        );
    const [heureX, heureY] = point((h % 12) * 30 + minutes * 0.5, rayon * 0.52),
      [minuteX, minuteY] = point(minutes * 6, rayon * 0.82);
    elementExige(".aiguillesHorloge", carte).innerHTML =
      html`<line x1="0" y1="0" x2="${heureX}" y2="${heureY}" class="aiguilleHeures"/><line x1="0" y1="0" x2="${minuteX}" y2="${minuteY}" class="aiguilleMinutes"/>`;
    carte.setAttribute("aria-label", `Horloge : ${h} h ${String(minutes).padStart(2, "0")}`);
  },
};
Widgets.declarer("horloge", 140, {
  nom: "Horloge",
  icone: "horlogeP",
  defaut: "petit",
  description: "Une horloge à aiguilles qui suit l'heure : petite aiguille rouge, grande aiguille bleue.",
  tailles: { petit: [1, 1], grand: [2, 2] },
  creer: () => WidgetHorloge.creer(),
  maj: force => WidgetHorloge.maj(force),
});

/* ----- Date ----- */
const WidgetDate = {
  jour: "",
  creer() {
    return el("div", { class: "card carteDeWidget widgetDate" });
  },
  /** Met à jour le widget de la date. @param {boolean} [force] */
  maj(force) {
    const carte = Widgets.types.date._el;
    if (!carte?.isConnected) return;
    const date = maintenant(),
      cle = texteDeLaDate(date);
    if (!force && cle === this.jour) return;
    this.jour = cle;
    const hier = ajouterJours(date, -1),
      demain = ajouterJours(date, 1),
      tags = Calendrier.tags(date);
    const etiquettes = tags.map(tag => Calendrier.tagHtml(tag));
    carte.innerHTML = html`<div class="numeroDuJour">${date.getDate() === 1 ? html`1<sup>er</sup>` : date.getDate()}</div>
      <div class="texteDeDate"><div class="nomDuJour">${majuscule(JOURS[date.getDay()])}</div><div class="moisEtAnnee">${MOIS[date.getMonth()]} ${date.getFullYear()}</div>
        <div class="hierEtDemain">Hier : ${JOURS[hier.getDay()]} · Demain : ${JOURS[demain.getDay()]}</div>
        ${tags.length ? html`<div class="etiquettesDate">${etiquettes}</div>` : ""}</div>`;
  },
};
Widgets.declarer("date", 150, {
  nom: "Date",
  icone: "calendrier",
  defaut: "moyen",
  description: "Le jour et la date ; en moyen, hier et demain aussi, pour le rituel du matin.",
  tailles: { petit: [1, 1], moyen: [2, 1] },
  creer: () => WidgetDate.creer(),
  maj: force => WidgetDate.maj(force),
});

/* l'Accueil se redessine (chaque seconde quand il est affiché) : horloge, date et défilement de la journée suivent */
Crochets.sur("journee:rendu", () => {
  for (const type of Widgets.ordre) if (Widgets.present(type)) Widgets.types[type].maj?.(false);
});
/* l'Accueil s'installe à la fin de journee/widgets-niveaux.js, une fois tous les widgets déclarés */
