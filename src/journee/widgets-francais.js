/* WIDGETS DE L'ACCUEIL : MOT ET PHRASE DU JOUR (moteur : journee/widgets.js ; styles : journee/widgets-francais.css).
   Groupe « Rituels de tous niveaux ». Les mêmes données que l'onglet Rituels › Mot et phrase du jour (jour().rituel = {mot, phrase}) :
   écrire dans l'un se voit dans l'autre. Le niveau et la période suivent l'onglet Rituels (ritNiveau, RitProgression).
   · Mot du jour : le mot en grand, le défi du niveau (DEFI_MOT) ; ✎ pour l'écrire sans toucher à la phrase ; « Piocher » propose un mot
     de la liste de la Lecture flash du niveau (RitLecture.liste) ; en grande taille, le mot aussi en cursive sur Seyès (cursiveSeyes) ;
   · Phrase du jour : la phrase, le défi du niveau (DEFI_PHRASE) ; chaque mot est un bouton. GS et CP : un clic numérote les mots (les
     compter) ; CE1 et CE2 : verbe, sujet, rien ; CM1 et CM2 : verbe, sujet, complément, rien. Les marques ne sont pas enregistrées ;
     « Effacer » les retire. Au CP, si « vérifier » est coché dans les Rituels, un bouton montre l'analyse du déchiffrable (analyseHtml).
   Modifiables en remplacement (c'est le rituel du jour), comme les Devoirs.
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js), les rituels (ritNiveau, RitProgression,
     RitLecture, ecrireMotDuJour, cursiveSeyes, analyseHtml) et le jour de l'élève (eleves/).
   Données : lit la section « rituel » des fichiers du jour ; l'écrit par ecrireMotDuJour (rituels/problemes.js).
   Accroches : se déclare auprès du moteur (Widgets.declarer). */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { jour } from "../eleves/eleves-et-appel.js";
import { wgNivBadge } from "./widgets-niveaux.js";
import { Widgets } from "./widgets.js";
import { RitProgression } from "../rituels/progression.js";
import { RitLecture } from "../rituels/rituel-lecture.js";
import { analyseHtml, cursiveSeyes, DEFI_MOT, DEFI_PHRASE, ecrireMotDuJour } from "../rituels/rituel-mot.js";
import { ritNiveau } from "../rituels/rituels-multi-niveaux.js";
import { ritPrefs } from "../rituels/rituels.js";

const wgRituelLire = () => jour().rituel || {};
/** Enregistre un champ du rituel. */
const wgRituelEcrire = (champ, valeur) =>
  ecrireMotDuJour({
    mot: "",
    phrase: "",
    ...(jour().rituel || {}),
    [champ]: String(valeur)
      .trim()
      .slice(0, champ === "mot" ? 60 : 240),
  });
const wgTaille = element => element.closest(".widgetDeGrille")?.dataset.taille || "moyen";
/* ✎ : un champ à la place du texte, « Terminé » ou Entrée enregistre, Échap enregistre aussi (comme les listes) */
function wgChampRituel(element, champ, fini) {
  const zoneTexte = el("input", {
    type: "text",
    class: "wgRiTx",
    "aria-label": champ === "mot" ? "Mot du jour" : "Phrase du jour",
    placeholder: champ === "mot" ? "Écrire le mot…" : "Écrire la phrase…",
    maxlength: champ === "mot" ? 60 : 240,
  });
  zoneTexte.value = wgRituelLire()[champ] || "";
  const boutonOk = el(
    "button",
    { type: "button", class: "wgPetitB wgEdOk" },
    html`${html.brut(svg("coche"))}<span>Terminé</span>`
  );
  const finir = () => {
    wgRituelEcrire(champ, zoneTexte.value);
    fini();
  };
  boutonOk.onclick = finir;
  zoneTexte.addEventListener("keydown", evenement => {
    if (evenement.key === "Enter" || evenement.key === "Escape") {
      evenement.preventDefault();
      evenement.stopPropagation();
      finir();
    }
  });
  element.querySelectorAll(".wgRiEcrire, .wgRiPioche, .wgPhEff, .wgPhDec").forEach(morceau => morceau.remove());
  $(".wgRiCorps", element).replaceChildren(zoneTexte);
  $(".wgNbTete", element).append(boutonOk);
  zoneTexte.focus();
}

/* ----- Mot du jour ----- */
/* le mot du jour en grand (avec sa case d'écriture en grande taille) et son défi ; sans mot, quoi faire */
function corpsDuMotHtml(mot, taille, niveau) {
  if (!mot)
    return html`<div class="wgVide"><span>Aucun mot aujourd'hui : « Écrire » ou « Piocher » dans la liste de lecture.</span></div>`;
  const cursive = taille === "grand" ? html`<div class="wgMotC"></div>` : "";
  return html`<div class="wgMotT" style="--n:${Math.min(mot.length, 20)}">${mot}</div>${cursive}<div class="wgRiDefi">${DEFI_MOT[niveau] || ""}</div>`;
}

/* « Effacer » les marques des mots (grisé s'il n'y en a aucune) */
function boutonEffacerHtml(nombre) {
  return html`<button type="button" class="wgPetitB wgPhEff" title="Retirer toutes les marques"${nombre ? "" : html` disabled`}>${html.brut(svg("gomme"))}<span>Effacer</span></button>`;
}

/* vérification du déchiffrage : seulement en CP, si elle est activée et s'il y a une phrase */
function verificationDuDechiffrage(niveau, phrase) {
  return niveau === "CP" && !!ritPrefs().verifier && !!phrase;
}

const WidgetMot = {
  cle: "",
  edition: false,
  /** Crée le widget du mot du jour. */
  creer() {
    const carte = el("div", { class: "card wgCarte widgetRituelFrancais wgMot" });
    carte.addEventListener("click", evenement => {
      if (evenement.target.closest(".wgRiEcrire")) {
        this.edition = true;
        wgChampRituel(carte, "mot", () => {
          this.edition = false;
          this.maj(true);
        });
      } else if (evenement.target.closest(".wgRiPioche")) {
        const liste = RitLecture.liste(),
          mot = wgRituelLire().mot || "",
          autres = liste.filter(candidat => candidat !== mot);
        if (!autres.length) return;
        wgRituelEcrire("mot", autres[Math.floor(Math.random() * autres.length)]);
        this.maj(true);
      }
    });
    return carte;
  },
  /** Met à jour le widget du mot. */
  maj(force) {
    const carte = Widgets.types.mot._el;
    if (!carte?.isConnected || this.edition) return;
    const mot = wgRituelLire().mot || "",
      niveau = ritNiveau(),
      taille = wgTaille(carte),
      cle = JSON.stringify([
        mot,
        niveau,
        RitProgression.contexte().periode,
        taille,
        carte.clientWidth,
        carte.clientHeight,
        RitLecture.liste().length > 0,
      ]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    const piocher = html`<button type="button" class="wgPetitB wgRiPioche" title="Piocher un mot dans la liste de la Lecture flash de votre niveau" \
aria-label="Piocher un mot">${html.brut(svg("de"))}<span>Piocher</span></button>`;
    const ecrire = html`<button type="button" class="wgPetitB wgRiEcrire" title="Écrire le mot du jour (le même que dans l'onglet Rituels)" \
aria-label="Écrire le mot">${html.brut(svg("crayon"))}<span>Écrire</span></button></div>`;
    carte.innerHTML = html`<div class="wgNbTete">${html.brut(svg("abc"))}<b>Mot du jour</b>${wgNivBadge()}
        ${RitLecture.liste().length ? piocher : ""}
        ${ecrire}
      <div class="wgRiCorps">${corpsDuMotHtml(mot, taille, niveau)}</div>`;
    if (mot && taille === "grand") this.cursive(carte, mot, cle);
  },
  /* cursive Marelle sur Seyès : attend la police ; ne dessine que si le widget n'a pas changé entre-temps */
  async cursive(element, mot, cle) {
    // sans conséquence si la police ne se charge pas : le dessin prend la police de secours
    await document.fonts.load("40px Marelle").catch(() => null);
    const zone = $(".wgMotC", element);
    if (!zone || this.cle !== cle || !element.isConnected) return;
    const larg = Math.floor(zone.clientWidth),
      taillePolice = Math.max(9, Math.min(24, Math.floor(zone.clientHeight / 8.4)));
    if (larg < 120 || zone.clientHeight < 8 * 9) {
      zone.remove();
      return;
    }
    zone.replaceChildren(cursiveSeyes(mot, larg, taillePolice));
  },
};
Widgets.declarer("mot", 410, {
  nom: "Mot du jour",
  icone: "abc",
  groupe: "rituels",
  defaut: "moyen",
  description:
    "Le mot du jour de l'onglet Rituels, avec le défi de votre niveau ; en grand, aussi en cursive sur Seyès. « Piocher » propose un mot de la Lecture flash.",
  tailles: { petit: [1, 1], moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetMot.creer(),
  maj: force => WidgetMot.maj(force),
});

/* ----- Phrase du jour : analyse au clic ----- */
/* GS, CP : compter les mots ; CE1, CE2 : verbe, sujet ; CM1, CM2 : verbe, sujet, complément */
const WG_ANALYSE = {
  GS: { compte: true },
  CP: { compte: true },
  CE1: { cycle: ["verbe", "sujet"] },
  CE2: { cycle: ["verbe", "sujet"] },
  CM1: { cycle: ["verbe", "sujet", "complément"] },
  CM2: { cycle: ["verbe", "sujet", "complément"] },
};
const WG_LEGENDE = { verbe: "verbe", sujet: "sujet", complément: "complément" };
const WidgetPhrase = {
  cle: "",
  edition: false,
  phrase: "",
  marques: {},
  decod: false,
  mode() {
    return WG_ANALYSE[ritNiveau()] || WG_ANALYSE.CP;
  },
  /* un clic sur le mot i : numéro suivant (compter), ou état suivant du cycle ; un mot déjà numéroté perd son numéro et les suivants se décalent */
  cliquer(i) {
    const modeActuel = this.mode(),
      marques = this.marques;
    if (modeActuel.compte) {
      if (marques[i]) {
        const n = marques[i];
        delete marques[i];
        for (const k in marques) if (marques[k] > n) marques[k]--;
      } else marques[i] = Math.max(0, ...Object.values(marques)) + 1;
    } else {
      const k = modeActuel.cycle.indexOf(marques[i]);
      if (k + 1 < modeActuel.cycle.length) marques[i] = modeActuel.cycle[k + 1];
      else delete marques[i];
    }
  },
  /** Crée le widget de la phrase. */
  creer() {
    const carte = el("div", { class: "card wgCarte widgetRituelFrancais widgetPhrase" });
    carte.addEventListener("click", evenement => {
      const w = evenement.target.closest("[data-indice]");
      if (w) {
        this.cliquer(+w.dataset.indice);
        this.maj(true);
        return;
      }
      if (evenement.target.closest(".wgPhEff")) {
        this.marques = {};
        this.maj(true);
      } else if (evenement.target.closest(".wgPhDec")) {
        this.decod = !this.decod;
        this.maj(true);
      } else if (evenement.target.closest(".wgRiEcrire")) {
        this.edition = true;
        wgChampRituel(carte, "phrase", () => {
          this.edition = false;
          this.maj(true);
        });
      }
    });
    return carte;
  },
  /* la légende : en mode « compter », le total des mots comptés ; sinon, les puces des marques */
  legendeHtml(modeActuel, nombre) {
    if (modeActuel.compte) {
      const total = nombre ? html` : <b>${Math.max(...Object.values(this.marques))}</b>` : "";
      return html`<span class="wgPhLeg">Un clic sur chaque mot pour les compter${total}</span>`;
    }
    const puces = modeActuel.cycle.map(
      mode => html`<span class="wgPhPuce" data-marque="${mode}"><i></i>${WG_LEGENDE[mode]}</span>`
    );
    return html`<span class="wgPhLeg">${puces}<small>un clic : mot suivant dans l'ordre</small></span>`;
  },
  /* le bouton « Déchiffrable » (CP, vérification activée) */
  boutonDechiffrableHtml() {
    const debut = html`<button type="button" class="wgPetitB wgPhDec${this.decod ? " on" : ""}" aria-pressed="${this.decod}" `;
    return html`${debut}title="Montrer ce qui est déchiffrable avec les sons étudiés">${html.brut(svg(this.decod ? "masque" : "oeil"))}<span>Déchiffrable</span></button>`;
  },
  /* un mot cliquable de la phrase : son numéro (compter) ou sa marque (verbe, sujet…) */
  motHtml(mot, i, modeActuel) {
    const marque = this.marques[i];
    const compte = modeActuel.compte;
    const debut = html`<button type="button" class="wgPhM${marque ? " on" : ""}" data-indice="${i}"${compte ? "" : html` data-marque="${marque || ""}"`} `;
    const numero = compte && marque ? html`<span class="wgPhN">${marque}</span>` : "";
    const legende = !compte && marque ? html`<small>${WG_LEGENDE[marque]}</small>` : "";
    return html`${debut}title="${compte ? "Compter ce mot" : "Marquer ce mot"}">${numero}<span class="wgPhX">${mot}</span>${legende}</button>`;
  },
  /* le corps du widget : rien sans phrase, l'analyse « déchiffrable », ou les mots cliquables avec la légende */
  corpsHtml(phrase, mots, modeActuel, legendeHtml, niveau) {
    if (!phrase)
      return html`<div class="wgVide"><span>Aucune phrase aujourd'hui : « Écrire » pour la saisir.</span></div>`;
    if (this.decod) return html`<div class="wgPhAn">${html.brut(analyseHtml(phrase))}</div>`;
    const motsHtml = mots.flatMap((mot, i) =>
      i ? [" ", this.motHtml(mot, i, modeActuel)] : [this.motHtml(mot, i, modeActuel)]
    );
    return html`<div class="wgPhMots" style="--n:${Math.min(phrase.length, 120)}">${motsHtml}</div>
          ${legendeHtml}<div class="wgRiDefi">${DEFI_PHRASE[niveau] || ""}</div>`;
  },
  /** Met à jour le widget de la phrase. */
  maj(force) {
    // pas de redessin si le widget n'est pas affiché, ni pendant la saisie de la phrase dans le widget
    const carte = Widgets.types.phrase._el;
    if (!carte?.isConnected || this.edition) return;
    const phrase = wgRituelLire().phrase || "",
      niveau = ritNiveau(),
      modeActuel = this.mode(),
      taille = wgTaille(carte);
    // nouvelle phrase : les marques de l'ancienne sont oubliées
    if (phrase !== this.phrase) {
      this.phrase = phrase;
      this.marques = {};
      this.decod = false;
    }
    const verif = verificationDuDechiffrage(niveau, phrase),
      mots = phrase.split(/\s+/).filter(Boolean);
    if (!verif) this.decod = false;
    // clé de ce qui est affiché : si rien n'a changé, on ne redessine pas (sauf demande expresse)
    const cle = JSON.stringify([
      phrase,
      niveau,
      RitProgression.contexte().periode,
      this.marques,
      this.decod,
      verif,
      taille,
      verif && ritPrefs().sonsVus.join(),
      verif && ritPrefs().motsOutils,
    ]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    // légende : en mode « compter », le total des mots comptés ; sinon, les puces des marques
    const nombre = Object.keys(this.marques).length;
    const legendeHtml = this.legendeHtml(modeActuel, nombre);
    // le widget : en-tête avec ses boutons, puis les mots cliquables (ou l'analyse « déchiffrable »)
    const ecrire = html`<button type="button" class="wgPetitB wgRiEcrire" title="Écrire la phrase du jour (la même que dans l'onglet Rituels)" \
aria-label="Écrire la phrase">${html.brut(svg("crayon"))}<span>Écrire</span></button></div>`;
    carte.innerHTML = html`<div class="wgNbTete">${html.brut(svg("motPhrase"))}<b>Phrase du jour</b>${wgNivBadge()}
        ${verif ? this.boutonDechiffrableHtml() : ""}
        ${phrase && !this.decod ? boutonEffacerHtml(nombre) : ""}
        ${ecrire}
      <div class="wgRiCorps">${this.corpsHtml(phrase, mots, modeActuel, legendeHtml, niveau)}</div>`;
  },
};
Widgets.declarer("phrase", 420, {
  nom: "Phrase du jour",
  icone: "motPhrase",
  groupe: "rituels",
  defaut: "moyen",
  description:
    "La phrase du jour de l'onglet Rituels : un clic sur chaque mot pour les compter (CP), repérer le verbe et le sujet (CE1, CE2) ou aussi le complément (CM).",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetPhrase.creer(),
  maj: force => WidgetPhrase.maj(force),
});
