/* WIDGETS DE L'ACCUEIL POUR TOUS LES NIVEAUX (GS → CM2) (moteur : journee/widgets.js ; styles : journee/widgets.css).
   Rituels, qui suivent le niveau de la classe et la période comme l'onglet Rituels (ritNiveau, RitProgression) :
   · Nombre du jour : le même nombre que l'onglet Rituels (RitNombre, série partagée et « gardée » comme là-bas) ;
     questions du niveau ou choisies (RitNombre.cartes), chacune avec sa couleur, réponse révélée d'un clic ; « Autre nombre » ;
   · Calcul mental : la même série que l'onglet Rituels (RitCalcul : objectif, période, limite des nombres, palier, nombre de
     calculs), avec les couleurs de ses lignes au tableau (ritCouleurLigne) ;
     un clic révèle un calcul, « Tout montrer », « Nouvelle série ».
   Organisation de la classe (contenu gardé dans prefs.accueil, dossier de la classe) :
   · Devoirs : pour le prochain jour de classe (‹ › pour un autre jour), une ligne par devoir ; ✎ pour écrire
     (prefs.accueil.devoirs, par date ; les dates de plus de 60 jours sont oubliées) ;
   · Plan de travail « J'ai fini » : ce que l'on peut faire en avance, une ligne par activité ; ✎ pour écrire
     (prefs.accueil.jaifini) ;
   · Agenda de la classe : les prochains événements du calendrier (Cal.prochainsEvenements) et les jours d'école
     avant les vacances ; un clic ouvre le calendrier.
   En remplacement, Devoirs reste modifiable (le remplaçant donne aussi des devoirs), « J'ai fini » ne l'est pas.
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js), les rituels (ritNiveau, RitProgression,
     RitNombre, RitCalcul, RitMemo), le calendrier et le socle.
   Données : écrit la section « accueil » des préférences par Widgets (devoirs, plan de travail) ; les séries des
     rituels par leurs propriétaires.
   Accroches : se déclare auprès du moteur (Widgets.declarer, declarerGroupesWidgets). */
import { ajouterJours, Calendrier, VueCal } from "../calendrier/calendrier.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { JOURS, maintenant, majuscule, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { declarerGroupesWidgets, Widgets } from "./widgets.js";
import { RitMemo } from "../rituels/garder-imprimer.js";
import { ritCarteCalcul, RitProgression } from "../rituels/progression.js";
import { RitCalcul } from "../rituels/rituel-calcul.js";
import { RitNombre } from "../rituels/rituel-nombre.js";
import {
  nombreALaFrancaise,
  ritCouleurLigne,
  ritCouleurQuestion,
  ritNiveau,
} from "../rituels/rituels-multi-niveaux.js";

const WG_NIV_GROUPES = { rituels: "Rituels de tous niveaux", organisation: "Organisation de la classe" };
declarerGroupesWidgets(WG_NIV_GROUPES);
/** Le niveau et la période de l'onglet Rituels en petite étiquette, dans l'en-tête d'un widget. @returns {string} du HTML */
const wgNivBadge = () =>
  html`<span class="wgNiv" title="Niveau et période de l'onglet Rituels">${ritNiveau()} · P${RitProgression.contexte().periode}</span>`;

/* ----- Nombre du jour ----- */
const WidgetNombre = {
  cle: "",
  id: "",
  vus: new Set(),
  /** Crée le widget du nombre du jour. */
  creer() {
    const carte = el("div", { class: "card wgCarte widgetNombreDuJour" });
    carte.addEventListener("click", evenement => {
      const touche = evenement.target.closest("[data-question]");
      if (touche) {
        const i = +touche.dataset.question;
        this.vus.has(i) ? this.vus.delete(i) : this.vus.add(i);
        this.maj(true);
        return;
      }
      if (evenement.target.closest(".wgNbAutre")) {
        RitMemo.oublier("nombre");
        this.vus.clear();
        this.maj(true);
      }
    });
    return carte;
  },
  /** Met à jour le widget du nombre du jour. */
  maj(force) {
    const carte = Widgets.types.nombre._el;
    if (!carte?.isConnected) return;
    const contexte = RitProgression.contexte(),
      n = RitNombre.preparer().n,
      cartes = RitNombre.cartes(n, contexte);
    const id = JSON.stringify([contexte.niveau, contexte.periode, n]);
    if (id !== this.id) {
      this.id = id;
      this.vus.clear();
    }
    const cle = id + JSON.stringify([...this.vus]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    const garde = !!RitMemo.verrou("nombre");
    const autre = html`<button type="button" class="wgPetitB wgNbAutre" title="Tirer un autre nombre (le même que dans l'onglet Rituels)">${html.brut(svg("de"))}<span>Autre nombre</span></button>`;
    /* une question : sa carte, la réponse une fois la carte cliquée */
    const question = ({ question: questionHtml, reponse: reponseHtml, num: numero }, i) => {
      const debut = html`<button type="button" class="carteQuestion${this.vus.has(i) ? " vu" : ""}" data-question="${i}" \
style="--lg:${ritCouleurQuestion(numero || i + 1)}" title="Question ${numero || i + 1} : un clic montre la réponse">`;
      return html`${debut}${html.brut(questionHtml)}<b>${this.vus.has(i) ? html.brut(reponseHtml) : "?"}</b></button>`;
    };
    carte.innerHTML = html`<div class="wgNbTete"><b>Nombre du jour</b>${wgNivBadge()}${garde ? "" : autre}</div>
      <div class="wgNbCorps"><div class="wgNbN">${nombreALaFrancaise(n)}</div>
      <div class="wgNbQ lignes">${cartes.map(question)}</div></div>`;
  },
};
Widgets.declarer("nombre", 310, {
  nom: "Nombre du jour",
  icone: "nombres",
  groupe: "rituels",
  defaut: "moyen",
  description: "Le nombre du jour de l'onglet Rituels, avec les questions de votre niveau (GS au CM2).",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetNombre.creer(),
  maj: force => WidgetNombre.maj(force),
});

/* ----- Calcul mental ----- */
const WidgetCalcul = {
  cle: "",
  vus: new Set(),
  /** Crée le widget du calcul. */
  creer() {
    const carte = el("div", { class: "card wgCarte widgetCalculMental" });
    carte.addEventListener("click", evenement => {
      const touche = evenement.target.closest("[data-question]");
      if (touche) {
        const i = +touche.dataset.question;
        this.vus.has(i) ? this.vus.delete(i) : this.vus.add(i);
      } else if (evenement.target.closest(".wgCmTout")) {
        const n = carte.querySelectorAll("[data-question]").length;
        this.vus.size === n ? this.vus.clear() : (this.vus = new Set([...Array(n).keys()]));
      } else if (evenement.target.closest(".wgCmNouv")) {
        RitMemo.oublier("calcul");
        this.vus.clear();
      } else return;
      this.maj(true);
    });
    return carte;
  },
  /** Met à jour le widget du calcul. */
  maj(force) {
    const carte = Widgets.types.calcul._el;
    if (!carte?.isConnected) return;
    const calcul = RitCalcul.preparer(),
      id = calcul ? calcul.cartes.map(carte => carte.question).join("|") : "";
    if (id !== this.serie) {
      this.serie = id;
      this.vus.clear();
    }
    const cle = JSON.stringify([ritNiveau(), id, [...this.vus]]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    if (!calcul) {
      carte.innerHTML = html`<div class="wgNbTete"><b>Calcul mental</b>${wgNivBadge()}</div><div class="wgVide">\
<span>Aucun calcul pour l'instant : choisissez un objectif dans Rituels › Calcul.</span></div>`;
      return;
    }
    const cartes = calcul.cartes.map(carte => ritCarteCalcul(carte)),
      tout = this.vus.size === cartes.length;
    /* un calcul : sa carte, la réponse une fois la carte cliquée */
    const question = ({ question: questionHtml, reponse: reponseHtml }, i) => {
      const debut = html`<button type="button" class="carteQuestion${this.vus.has(i) ? " vu" : ""}" data-question="${i}" \
style="--lg:${ritCouleurLigne(i, RitCalcul.colonnes(cartes.length))}" title="Calcul ${i + 1} : un clic montre la réponse">`;
      return html`${debut}${this.vus.has(i) ? html.brut(reponseHtml) : html.brut(questionHtml)}</button>`;
    };
    const nouvelle = html`<button type="button" class="wgPetitB wgCmNouv" title="Une autre série (la même que dans l'onglet Rituels)">${html.brut(svg("de"))}<span>Nouvelle série</span></button>`;
    const toutMontrer = html`<button type="button" class="wgPetitB wgCmTout">${html.brut(svg(tout ? "masque" : "oeil"))}<span>${tout ? "Cacher les réponses" : "Tout montrer"}</span></button></div>`;
    carte.innerHTML = html`<div class="wgNbTete"><b>Calcul mental</b><span class="wgCmObj" title="Objectif de l'onglet Rituels">${calcul.nom}</span>${wgNivBadge()}</div>
      <div class="wgCmG lignes">${cartes.map(question)}</div>
      <div class="wgCmB">${RitMemo.verrou("calcul") ? "" : nouvelle}
        ${toutMontrer}`;
  },
};
Widgets.declarer("calcul", 320, {
  nom: "Calcul mental",
  icone: "calculMental",
  groupe: "rituels",
  defaut: "moyen",
  description:
    "La série de calcul mental de l'onglet Rituels (objectif et période de votre niveau) ; un clic révèle la réponse.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetCalcul.creer(),
  maj: force => WidgetCalcul.maj(force),
});

/* ----- listes écrites (Devoirs, « J'ai fini ») : affichage en liste, ✎ pour écrire une ligne par élément ----- */
const wgListe = texte =>
  String(texte || "")
    .split("\n")
    .map(ligne => ligne.trim())
    .filter(Boolean);
/* une liste du widget, une ligne par élément ; vide, la phrase qui dit quoi faire */
function listeOuVideHtml(liste, balise, classe, phraseSiVide) {
  if (!liste.length) return html`<div class="wgVide"><span>${phraseSiVide}</span></div>`;
  const items = liste.map(ligne => html`<li>${ligne}</li>`);
  return balise === "ol" ? html`<ol class="${classe}">${items}</ol>` : html`<ul class="${classe}">${items}</ul>`;
}

/* quand a lieu un événement, en mots : aujourd'hui, demain, ou « Lun. 3 févr. » */
function quandEnMots(date, auj) {
  if (texteDeLaDate(date) === texteDeLaDate(auj)) return "Aujourd'hui";
  if (texteDeLaDate(date) === texteDeLaDate(ajouterJours(auj, 1))) return "Demain";
  return `${majuscule(JOURS[date.getDay()]).slice(0, 3)}. ${date.getDate()} ${WG_MOIS_COURTS[date.getMonth()]}`;
}

/* les jours d'école avant les vacances, ou le nom des vacances quand elles sont là */
function avantLesVacancesHtml(avantVacances) {
  if (!avantVacances) return "";
  if (!avantVacances.n) return html`<div class="wgAgVac">${avantVacances.vac.nom}</div>`;
  const jours = avantVacances.n > 1 ? "s" : "";
  return html`<div class="wgAgVac">Encore <b>${avantVacances.n}</b> jour${jours} d'école avant les ${avantVacances.vac.nom.replace(/^Vacances /, "vacances ")}</div>`;
}

/** Écrit une clé de la section « accueil » des préférences (par Widgets.ecrireAccueil). @param {string} cle
 *  @param {function(*): *} fonction la nouvelle valeur, d'après l'ancienne */
const wgEcrireAccueil = (cle, fonction) => {
  Widgets.ecrireAccueil({ [cle]: fonction(Prefs.lire().accueil?.[cle]) });
};
/** Un éditeur de texte dans un widget (une ligne par élément) et son bouton « Terminé » : Terminé ou Échap
 *  enregistre le texte, puis fini.
 *  @param {HTMLElement} carte @param {string} valeur @param {function(string): void} enregistrer @param {function(): void} fini */
function wgEditeur(carte, valeur, enregistrer, fini) {
  const zoneTexte = el("textarea", {
    class: "wgEdTx",
    "aria-label": "Une ligne par élément",
    placeholder: "Une ligne par élément…",
  });
  zoneTexte.value = valeur;
  const boutonOk = el(
    "button",
    { type: "button", class: "wgPetitB wgEdOk" },
    html`${html.brut(svg("coche"))}<span>Terminé</span>`
  );
  const finir = () => {
    enregistrer(zoneTexte.value);
    fini();
  };
  boutonOk.onclick = finir;
  zoneTexte.addEventListener("keydown", evenement => {
    if (evenement.key === "Escape") {
      evenement.stopPropagation();
      finir();
    }
  });
  $(".wgLEcrire", carte)?.remove();
  $(".wgLCorps", carte).replaceChildren(zoneTexte);
  $(".wgLTete", carte).append(boutonOk);
  zoneTexte.focus();
}

/* ----- Devoirs ----- */
const WidgetDevoirs = {
  cle: "",
  decalage: 0,
  edition: false,
  /* le jour visé : le prochain jour de classe après aujourd'hui, décalé de « decalage » jours de classe */
  jourVise() {
    let date = maintenant(),
      garde = 0;
    do date = ajouterJours(date, 1);
    while (!Calendrier.estEcole(date) && ++garde < 120);
    for (let k = 0, signe = Math.sign(this.decalage); k < Math.abs(this.decalage) && garde < 400; garde++) {
      date = ajouterJours(date, signe);
      if (Calendrier.estEcole(date)) k++;
    }
    return date;
  },
  /** Crée le widget des devoirs. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgListeW wgDev" });
    carte.addEventListener("click", evenement => {
      if (evenement.target.closest(".wgDevAv")) {
        this.decalage--;
        this.edition = false;
        this.maj(true);
      } else if (evenement.target.closest(".wgDevAp")) {
        this.decalage++;
        this.edition = false;
        this.maj(true);
      } else if (evenement.target.closest(".wgLEcrire")) {
        this.edition = true;
        const jourIso = texteDeLaDate(this.jourVise());
        wgEditeur(
          carte,
          (Prefs.lire().accueil?.devoirs || {})[jourIso] || "",
          valeur => this.ecrire(jourIso, valeur),
          () => {
            this.edition = false;
            this.maj(true);
          }
        );
      }
    });
    return carte;
  },
  /** Enregistre les devoirs d'un jour. */
  ecrire(jourIso, valeur) {
    const limite = texteDeLaDate(ajouterJours(maintenant(), -60));
    wgEcrireAccueil("devoirs", accueil => {
      const resultat = {};
      for (const [k, x] of Object.entries(accueil || {})) if (k >= limite) resultat[k] = x;
      if (valeur.trim()) resultat[jourIso] = valeur.trim().slice(0, 2000);
      else delete resultat[jourIso];
      return resultat;
    });
  },
  /** Met à jour le widget des devoirs. */
  maj(force) {
    const carte = Widgets.types.devoirs._el;
    if (!carte?.isConnected || this.edition) return;
    const jourChoisi = this.jourVise(),
      texte = (Prefs.lire().accueil?.devoirs || {})[texteDeLaDate(jourChoisi)] || "";
    const cle = JSON.stringify([texteDeLaDate(jourChoisi), texte, this.decalage]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    const liste = wgListe(texte);
    carte.innerHTML = html`<div class="wgLTete">${html.brut(svg("livre"))}<b>Devoirs</b><span class="wgDevJ">
        <button type="button" class="wgDevAv" title="Jour de classe précédent" aria-label="Jour de classe précédent">‹</button>
        <span>pour ${JOURS[jourChoisi.getDay()]} ${jourChoisi.getDate()} ${MOIS[jourChoisi.getMonth()]}</span>
        <button type="button" class="wgDevAp" title="Jour de classe suivant" aria-label="Jour de classe suivant">›</button></span>
        <button type="button" class="wgPetitB wgLEcrire" title="Écrire les devoirs de ce jour (une ligne par devoir)">${html.brut(svg("crayon"))}<span>Écrire</span></button></div>
      <div class="wgLCorps">${listeOuVideHtml(liste, "ul", "listeWidget", "Pas de devoirs notés pour ce jour.")}</div>`;
  },
};
Widgets.declarer("devoirs", 330, {
  nom: "Devoirs",
  icone: "livre",
  groupe: "organisation",
  defaut: "moyen",
  description: "Les devoirs pour le prochain jour de classe, à recopier dans l'agenda ; ‹ › pour un autre jour.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetDevoirs.creer(),
  maj: force => WidgetDevoirs.maj(force),
});

/* ----- Plan de travail « J'ai fini » ----- */
const WG_JAIFINI =
  "Je lis un livre de la bibliothèque\nJe termine mon fichier\nJ'illustre ma poésie\nJe joue à un jeu de calcul";
const WidgetJaiFini = {
  cle: "",
  edition: false,
  texte() {
    const texte = Prefs.lire().accueil?.jaifini;
    return typeof texte === "string" ? texte : WG_JAIFINI;
  },
  /** Crée le widget « J'ai fini ». */
  creer() {
    const carte = el("div", { class: "card wgCarte wgListeW wgFini" });
    carte.addEventListener("click", evenement => {
      if (!evenement.target.closest(".wgLEcrire") || Widgets.restreint()) return;
      this.edition = true;
      wgEditeur(
        carte,
        this.texte(),
        valeur => wgEcrireAccueil("jaifini", () => valeur.slice(0, 2000)),
        () => {
          this.edition = false;
          this.maj(true);
        }
      );
    });
    return carte;
  },
  /** Met à jour le widget « J'ai fini ». */
  maj(force) {
    const carte = Widgets.types.jaifini._el;
    if (!carte?.isConnected || this.edition) return;
    const texte = this.texte(),
      restreint = Widgets.restreint(),
      cle = JSON.stringify([texte, restreint]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    const liste = wgListe(texte);
    const ecrire = html`<button type="button" class="wgPetitB wgLEcrire" title="Écrire la liste (une ligne par activité)">${html.brut(svg("crayon"))}<span>Écrire</span></button>`;
    carte.innerHTML = html`<div class="wgLTete">${html.brut(svg("coche"))}<b>J'ai fini ? Je peux…</b>${restreint ? "" : ecrire}</div>
      <div class="wgLCorps">${listeOuVideHtml(liste, "ol", "listeWidget wgLNum", "Liste vide : ✎ pour l'écrire.")}</div>`;
  },
};
Widgets.declarer("jaifini", 340, {
  nom: "J'ai fini",
  icone: "liste",
  groupe: "organisation",
  defaut: "moyen",
  description: "Le plan de travail : ce que l'élève peut faire quand il a terminé, une ligne par activité.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetJaiFini.creer(),
  maj: force => WidgetJaiFini.maj(force),
});

/* ----- Agenda de la classe ----- */
const WG_MOIS_COURTS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];
const WidgetAgenda = {
  cle: "",
  /** Crée le widget de l'agenda. */
  creer() {
    const carte = el("div", {
      class: "card wgCarte widgetAgenda",
      title: "Agenda de la classe : un clic ouvre le calendrier",
    });
    carte.onclick = () => VueCal.ouvrir();
    return carte;
  },
  /** Met à jour le widget de l'agenda. */
  maj(force) {
    const carte = Widgets.types.agenda._el;
    if (!carte?.isConnected) return;
    const auj = maintenant(),
      evenements = Calendrier.prochainsEvenements(auj, 8),
      avantVacances = Calendrier.avantVacances(auj);
    const cle = JSON.stringify([
      texteDeLaDate(auj),
      evenements.map(evenement => [texteDeLaDate(evenement.date), evenement.tags]),
      avantVacances?.n,
      avantVacances?.vac?.nom,
    ]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    const quand = date => quandEnMots(date, auj);
    const ligne = evenement => {
      const etiquettes = evenement.tags.map(texte => Calendrier.tagHtml(texte));
      return html`<li><span class="wgAgD">${quand(evenement.date)}</span><span class="wgAgT">${etiquettes}</span></li>`;
    };
    const aucun = html`<div class="wgVide"><span>Aucun événement à venir : ajoutez-en dans le calendrier.</span></div>`;
    carte.innerHTML = html`<div class="wgLTete">${html.brut(svg("calendrier"))}<b>Agenda de la classe</b></div>
      ${evenements.length ? html`<ul class="wgAgL">${evenements.map(ligne)}</ul>` : aucun}
      ${avantLesVacancesHtml(avantVacances)}`;
  },
};
Widgets.declarer("agenda", 350, {
  nom: "Agenda de la classe",
  icone: "calendrier",
  groupe: "organisation",
  defaut: "moyen",
  description:
    "Les prochains événements du calendrier (sorties, évaluations…) et les jours d'école avant les vacances.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetAgenda.creer(),
  maj: force => WidgetAgenda.maj(force),
});

export { wgNivBadge, wgEcrireAccueil, wgEditeur };
