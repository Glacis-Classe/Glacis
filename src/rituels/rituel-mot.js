/* RITUEL « MOT ET PHRASE DU JOUR » : le mot et la phrase en cursive sur la réglure Seyès, avec un défi adapté au
   niveau ; vérification « décodable » indicative (sons étudiés, mots outils, lettres muettes) ; fenêtre des sons étudiés.
   Couche : fonctions (rituels/).
   Données : écrit le mot et la phrase du jour (ecrireMotDuJour : section « rituel » du fichier du jour, seul point
     d'écriture) ; lit et écrit les sons étudiés et mots outils (section « rituels » des préférences, par ritPrefs et
     ritRegler).
   Accroches : aucune.
   Pourquoi ainsi : ajoute ses membres à l'objet de l'onglet (Rituels.rendreMot, Rituels.couleursSeyes…) par
     declarerPartie, comme avant, quand il était écrit dans problemes.js ; cursiveSeyes et analyseHtml servent aussi aux
     widgets de l'Accueil (journee/widgets-francais.js). */

import { Ecriture } from "../coeur/ecriture-cursive.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { vue } from "../coeur/vues.js";
import { ecrireJour, jour } from "../eleves/eleves-et-appel.js";
import { RitChrono } from "./cartes-des-rituels.js";
import { RitCommandes } from "./commandes.js";
import { ritImprimer } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RIT_SEYES, ritNiveau } from "./rituels-multi-niveaux.js";
import { ritPrefs, ritRegler } from "./rituels.js";
import { RitSerie } from "./serie-de-cartes.js";

/** Les couleurs de la réglure Seyès du Mot du jour : lignes fortes et fines, colonnes et marge. */
const COULEURS_DE_LA_REGLURE = Object.freeze({
  ligneForte: "rgba(60,100,200,.6)",
  ligneFine: "rgba(60,100,200,.22)",
  colonne: "rgba(60,100,200,.14)",
  marge: "rgba(214,69,80,.55)",
});

/** @typedef {import("./garder-imprimer.js").ConteneurDeBoutons} ConteneurDeBoutons */
/** @typedef {import("./onglet-rituels.js").MembresDeRituels} MembresDeRituels */
/** Les membres que « Mot et phrase du jour » ajoute à l'onglet Rituels.
 *  @typedef {{couleursSeyes: () => boolean, tempsCopie: () => number, rendreMot: () => void,
 *    afficherMots: () => Promise<void>, ecrireMots: () => Promise<void>}} MembresDuMot */
/** Un son d'un mot : sa graphie, et s'il est muet ou doublé. @typedef {{graphie: string, muet?: boolean, double?: boolean}} SonDuMot */
/** Les membres de la fenêtre des sons étudiés. @typedef {{corps?: ?HTMLElement, ouvrir: () => void, rendre: () => void}} MembresDesSons */

/* ---------- Mot et phrase du jour : un défi par niveau ---------- */
/** Le défi du mot du jour, par niveau. @type {Record<string, string>} */
const DEFI_MOT = {
  GS: "Frappe les syllabes du mot.",
  CP: "Épelle-le, puis invente une phrase avec ce mot.",
  CE1: "Trouve un mot de la même famille.",
  CE2: "Trouve un synonyme et un contraire.",
  CM1: "Repère son radical, son préfixe ou son suffixe.",
  CM2: "Dans quel registre de langue ? Donne un équivalent familier ou soutenu.",
};
/** Le défi de la phrase du jour, par niveau. @type {Record<string, string>} */
const DEFI_PHRASE = {
  GS: "Combien de mots dans la phrase ?",
  CP: "Lis la phrase, puis compte ses mots.",
  CE1: "Trouve le verbe et son sujet.",
  CE2: "Transforme la phrase : au pluriel, puis au passé composé.",
  CM1: "Donne la classe des mots, puis repère le sujet, le verbe et les compléments.",
  CM2: "Combien de propositions ? Trouve les verbes conjugués et les mots qui relient les propositions.",
};

Rituels.declarerPartie({
  /* ----- Mot et phrase du jour ----- */
  couleursSeyes() {
    return RitSerie.brut("mot").couleurs !== false;
  },
  tempsCopie() {
    const secondes = +(/** @type {number} */ (RitSerie.brut("mot").copie));
    return [60, 120, 180, 300].includes(secondes) ? secondes : 120;
  },
  /** Dessine le rituel « Mot et phrase du jour » : champs, réglages et zone d'écriture. @this {MembresDeRituels} */
  rendreMot() {
    const prefs = ritPrefs(),
      options = /** @type {HTMLElement} */ ($("#optionsDuRituel")),
      zone = /** @type {HTMLElement} */ ($("#zoneDuRituel"));
    const rituelJour = jour().rituel || {};
    options.innerHTML = html`<label>Mot <input type="text" id="motDuJourChamp" value="${rituelJour.mot || ""}" style="width:12rem"></label>
      <label>Phrase <input type="text" id="phraseDuJourChamp" value="${rituelJour.phrase || ""}" style="width:26rem"></label>
      <label class="caseACocher"><input type="checkbox" id="motVerifier" ${prefs.verifier ? html`checked` : ""}> vérifier</label>
      <button class="btn" id="motSonsEtudies">Sons étudiés…</button>
      <label class="caseACocher" title="Couleurs claires de la réglure : ciel pour les lettres qui montent, herbe pour les petites lettres, terre pour celles qui descendent"><input type="checkbox" id="motCouleursReglure" ${Rituels.couleursSeyes() ? html`checked` : ""}> ciel, herbe, terre</label>
      <label title="Temps laissé pour copier le mot et la phrase">Copie <select id="motTempsCopie">${[60, 120, 180, 300].map(secondes => html`<option value="${secondes}"${secondes === Rituels.tempsCopie() ? html` selected` : ""}>${secondes / 60} min</option>`)}</select></label>
      <button class="btn" id="motMinuteurCopie" title="Lancer le minuteur de copie">${svg("chrono", "iconeSvg iconeDansTexte")}<span>Copier</span></button>
      ${RitCommandes.html("grille", "Imprimer le plan à plastifier : des bandes Seyès agrandies, pour copier au feutre", { id: "mtPlan" })}`;
    zone.innerHTML = html`<div class="mots"><div id="motChronometreZone"></div><div class="motBloc" id="motMot"></div><div class="motBloc" id="motPhraseBloc"></div></div>`;
    /* socle commun des rituels (15 novembre 2026) : réglure aux couleurs ciel, herbe, terre, minuteur de copie, plan */
    elementExige("#motCouleursReglure").onchange = evenement => {
      RitSerie.regler("mot", reglageMot => {
        reglageMot.couleurs = /** @type {HTMLInputElement} */ (evenement.target).checked;
      });
      this.afficherMots();
    };
    elementExige("#motTempsCopie").onchange = evenement =>
      RitSerie.regler("mot", reglageMot => {
        reglageMot.copie = +(/** @type {HTMLSelectElement} */ (evenement.target).value);
      });
    elementExige("#motMinuteurCopie").onclick = () =>
      RitChrono.monter(/** @type {HTMLElement} */ ($("#motChronometreZone")), this.tempsCopie(), {
        fin: "Stop ! Crayons posés.",
      });
    elementExige("#mtPlan").onclick = () =>
      ritImprimer(
        RitSerie.planSeyes(
          "Mot et phrase du jour",
          [
            ["Mot du jour", 1],
            ["Phrase du jour", 2],
          ],
          this.couleursSeyes()
        )
      );
    /** Enregistre le mot et la phrase du jour, puis les redessine. */
    const enreg = () => {
      ecrireMotDuJour({
        mot: /** @type {HTMLInputElement} */ ($("#motDuJourChamp")).value.trim(),
        phrase: /** @type {HTMLInputElement} */ ($("#phraseDuJourChamp")).value.trim(),
      });
      this.afficherMots();
    };
    elementExige("#motDuJourChamp").onchange = enreg;
    elementExige("#phraseDuJourChamp").onchange = enreg;
    elementExige("#motDuJourChamp").onkeydown = elementExige("#phraseDuJourChamp").onkeydown = evenement => {
      if (evenement.key === "Enter") enreg();
    };
    elementExige("#motVerifier").onchange = evenement => {
      ritRegler(x => (x.verifier = /** @type {HTMLInputElement} */ (evenement.target).checked));
      this.afficherMots();
    };
    elementExige("#motSonsEtudies").onclick = () => SonsEtudies.ouvrir();
    this.afficherMots();
  },
  /** Affiche le mot et la phrase du jour avec leur défi du niveau. @this {MembresDeRituels} */
  async afficherMots() {
    await this.ecrireMots();
    const niveau = ritNiveau();
    /** @type {Array<[string, Record<string, string>]>} */ ([
      ["#motMot", DEFI_MOT],
      ["#motPhraseBloc", DEFI_PHRASE],
    ]).forEach(([id, defi]) => {
      const zoneMot = $(id);
      if (zoneMot && !zoneMot.querySelector(".motVide"))
        zoneMot.append(
          el("div", { class: "motDefi" }, html`<span class="pastilleNiveau">${niveau}</span> ${defi[niveau] || ""}`)
        );
    });
  },
  /** Écrit le mot et la phrase du jour en cursive sur la réglure Seyès. */
  async ecrireMots() {
    const rituelJour = jour().rituel || {},
      prefs = ritPrefs();
    try {
      await document.fonts.load("40px Marelle");
    } catch {
      // la police n'a pas pu être chargée : le mot s'écrit quand même
    }
    /** Écrit un texte en cursive dans la zone indiquée, ou un message s'il n'y en a pas. */
    const bloc = (
      /** @type {string} */ id,
      /** @type {string|undefined} */ texte,
      /** @type {string} */ titre,
      /** @type {number} */ interligne
    ) => {
      const zoneMot = $(id);
      if (!zoneMot) return;
      if (!texte) {
        zoneMot.innerHTML = html`<div class="motVide">${titre} : écrivez-le en haut.</div>`;
        return;
      }
      zoneMot.innerHTML = html`<div class="motTitre">${titre}</div><div class="motTexteDroit">${texte}</div><div class="motTexteCursive"></div>${prefs.verifier ? html`<div class="motAnalyse">${analyseHtml(texte)}</div>` : ""}`;
      elementExige(".motTexteCursive", zoneMot).append(cursiveSeyes(texte, zoneMot.clientWidth - 30, interligne));
    };
    bloc("#motMot", rituelJour.mot, "Mot du jour", 26);
    bloc("#motPhraseBloc", rituelJour.phrase, "Phrase du jour", 15);
  },
});

/** Le mot et la phrase du jour (rituel « Mot et phrase du jour », widgets de l'Accueil, séance reprise) : seul point
 *  d'écriture de la section « rituel » du fichier du jour. @param {{mot: string, phrase: string}} rituel */
function ecrireMotDuJour(rituel) {
  ecrireJour({ rituel });
}

/* ---------- cursive Marelle sur lignes Seyès ----------
   Marelle est dessinée sur la réglure Seyès : hauteur des « petites lettres » = 1 interligne (0,48 em),
   l, b, f montent de 3 interlignes, p, g descendent de 2. */
/** Un texte en cursive sur la réglure Seyès, mis à la taille de la largeur donnée.
 * @param {string} texte
 * @param {number} largeur
 * @param {number} interligne hauteur d'un interligne
 * @param {boolean} [couleurs] avec les couleurs claires de la réglure
 * @returns {HTMLDivElement} le cadre qui contient le SVG
 */
function cursiveSeyes(texte, largeur, interligne, couleurs = Rituels.couleursSeyes()) {
  const mesure = (/** @type {string} */ texte, /** @type {number} */ taille) =>
    Ecriture.largeur(texte, taille, taille * 0.48);
  let taille = interligne / 0.48;
  const mots = texte.split(/\s+/);
  const lignes = [];
  /* le mot du jour tient sur une ligne : on réduit si besoin */
  if (mots.length === 1) {
    while (mesure(texte, taille) > largeur - 2 * interligne && interligne > 8) {
      interligne -= 1;
      taille = interligne / 0.48;
    }
    lignes.push(texte);
  } else {
    let cour = "";
    for (const mot of mots) {
      const texte = cour ? cour + " " + mot : mot;
      if (mesure(texte, taille) > largeur - 2 * interligne && cour) {
        lignes.push(cour);
        cour = mot;
      } else cour = texte;
    }
    if (cour) lignes.push(cour);
  }
  const pas = 8 * interligne,
    hauteur = 5 * interligne + (lignes.length - 1) * pas + 3 * interligne;
  let dessin = `<svg class="seyes" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}">`;
  /* réglure aux couleurs claires (réglage du Mot du jour) : ciel au-dessus des petites lettres, herbe pour les petites
     lettres, terre sous la ligne d'écriture (RIT_SEYES) */
  if (couleurs)
    lignes.forEach((_, indice) => {
      const base = 4 * interligne + indice * pas;
      dessin += `<rect x="0" y="${base - 3 * interligne}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.ciel}"/><rect x="0" y="${base - interligne}" width="${largeur}" height="${interligne}" fill="${RIT_SEYES.herbe}"/><rect x="0" y="${base}" width="${largeur}" height="${2 * interligne}" fill="${RIT_SEYES.terre}"/>`;
    });
  for (let y = interligne; y <= hauteur; y += interligne) {
    const fort = Math.round(y / interligne) % 4 === 0;
    dessin += `<line x1="0" x2="${largeur}" y1="${y}" y2="${y}" stroke="${fort ? COULEURS_DE_LA_REGLURE.ligneForte : COULEURS_DE_LA_REGLURE.ligneFine}" stroke-width="${fort ? 1.6 : 1}"/>`;
  }
  for (let x = 4 * interligne; x < largeur; x += 4 * interligne)
    dessin += `<line x1="${x}" x2="${x}" y1="0" y2="${hauteur}" stroke="${COULEURS_DE_LA_REGLURE.colonne}" stroke-width="1"/>`;
  dessin += `<line x1="${2 * interligne}" x2="${2 * interligne}" y1="0" y2="${hauteur}" stroke="${COULEURS_DE_LA_REGLURE.marge}" stroke-width="1.6"/>`;
  lignes.forEach((ligne, indice) => {
    dessin += Ecriture.svg(ligne, 2.6 * interligne, 4 * interligne + indice * pas, taille, interligne);
  });
  const dessinHtml = dessin + "</svg>";
  return el("div", { class: "cadreSeyesCursive" }, html.brut(dessinHtml));
}

/* ---------- vérification « décodable » (indicative) ---------- */
const GRAPHEMES = {
  Voyelles: ["a", "i", "y", "o", "u", "e", "é", "è"],
  Consonnes: ["l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g"],
  "Sons complexes": [
    "ou",
    "on",
    "om",
    "oi",
    "an",
    "en",
    "em",
    "am",
    "in",
    "im",
    "ain",
    "ein",
    "oin",
    "eu",
    "œu",
    "au",
    "eau",
    "er",
    "ez",
    "ai",
    "ei",
    "ê",
  ],
  "Plus tard": ["qu", "gu", "gn", "ph", "ill", "x", "k", "w", "h", "ç", "c (= s)", "g (= j)", "ien", "un"],
};
const TOUS_GR = Object.values(GRAPHEMES)
  .flat()
  .filter(graphe => !graphe.includes("("))
  .sort((premier, autre) => autre.length - premier.length);
const VOY = "aeiouyéèêàâîïôûùœ";
/** Découpe un mot en sons (graphèmes) ; indique les lettres muettes. @param {string} mot @returns {SonDuMot[]} */
function decouper(mot) {
  const motMin = mot.toLowerCase().replace(/’/g, "'");
  const out = /** @type {SonDuMot[]} */ ([]);
  let i = 0;
  while (i < motMin.length) {
    if (!/[a-zà-ÿœç]/.test(motMin[i])) {
      i++;
      continue;
    }
    const { element, longueur } = sonDuMot(motMin, i);
    out.push(element);
    i += longueur;
  }
  return out;
}
/** Le son lu à la position i d'un mot en minuscules : l'élément noté et le nombre de lettres qu'il prend. Dans l'ordre :
 *  lettre muette finale, lettre qui dépend de sa voisine, graphème de la liste, voyelle accentuée, consonne doublée,
 *  sinon la lettre seule. @param {string} motMin @param {number} i @returns {{element: SonDuMot, longueur: number}} */
function sonDuMot(motMin, i) {
  const lettreNotee = lettreMuetteFinale(motMin, i) || lettreSelonSaVoisine(motMin, i);
  if (lettreNotee) return { element: lettreNotee, longueur: 1 };
  const graphe = graphemeA(motMin, i);
  if (graphe) return { element: { graphie: graphe }, longueur: graphe.length };
  const base = /** @type {Record<string, string>} */ ({
    à: "a",
    â: "a",
    î: "i",
    ï: "i",
    ô: "o",
    û: "u",
    ù: "u",
    ë: "e",
  })[motMin[i]];
  if (base) return { element: { graphie: base }, longueur: 1 };
  if (motMin[i] === motMin[i + 1] && /[bcdfglmnprstz]/.test(motMin[i]))
    return { element: { graphie: motMin[i], double: true }, longueur: 2 };
  return { element: { graphie: motMin[i] }, longueur: 1 };
}
/** Une lettre muette en fin de mot de plus de deux lettres : « e », ou s, t, d, x, p, z (sauf « ez ») ; sinon null.
 *  @param {string} motMin @param {number} i @returns {?SonDuMot} */
function lettreMuetteFinale(motMin, i) {
  if (i !== motMin.length - 1 || motMin.length <= 2) return null;
  if (motMin[i] === "e") return { graphie: "e", muet: true };
  if ("stdxpz".includes(motMin[i]) && !/(ez)$/.test(motMin)) return { graphie: motMin[i], muet: true };
  return null;
}
/** « c » ou « g » devant e, i, y (c = s, g = j), ou « h » qui ne suit pas c ou p ; sinon null.
 *  @param {string} motMin @param {number} i @returns {?SonDuMot} */
function lettreSelonSaVoisine(motMin, i) {
  const lettre = motMin[i];
  if ((lettre === "c" || lettre === "g") && "eiyéèê".includes(motMin[i + 1] || ""))
    return { graphie: lettre === "c" ? "c (= s)" : "g (= j)" };
  if (lettre === "h" && (i === 0 || !"cp".includes(motMin[i - 1]))) return { graphie: "h" };
  return null;
}
/** Le graphème de la liste des sons qui commence à la position i (le premier qui convient), ou null.
 *  @param {string} motMin @param {number} i @returns {?string} */
function graphemeA(motMin, i) {
  const reste = motMin.slice(i);
  for (const graphe of TOUS_GR) {
    if (!reste.startsWith(graphe)) continue;
    const apres = motMin[i + graphe.length] || "";
    if (
      /^(an|am|en|em|in|im|on|om|ain|ein|oin|un|ien)$/.test(graphe) &&
      (VOY.includes(apres) || apres === graphe.slice(-1))
    )
      continue; // a-m-i, bo-nn-e
    if ((graphe === "er" || graphe === "ez") && i + graphe.length !== motMin.length) continue; // « er », « ez » = é en fin de mot
    return graphe;
  }
  return null;
}
/** Le texte découpé en graphèmes colorés : sons étudiés, mots outils, lettres muettes (vérification « décodable », indicative).
 * @param {string} texte
 * @returns {MorceauHtml} le texte coloré, suivi du résultat de la vérification
 */
function analyseHtml(texte) {
  const prefs = ritPrefs(),
    vus = new Set(prefs.sonsVus),
    outils = new Set(
      prefs.motsOutils
        .toLowerCase()
        .split(/[,;\n]+/)
        .map((/** @type {string} */ mot) => mot.trim())
        .filter(Boolean)
    );
  const manque = new Map();
  const motsColores = texte.split(/(\s+)/).map(tok => {
    if (!tok.trim()) return " ";
    const motNu = tok.toLowerCase().replace(/[.,!?;:«»"()]/g, "");
    if (!motNu) return tok;
    if (outils.has(motNu)) return html`<span class="problemeMotOutil" title="mot outil">${tok}</span>`;
    const parts = motNu.split("'");
    let decodable = true;
    parts.forEach((morceau, indice) => {
      if (outils.has(morceau + (indice < parts.length - 1 ? "'" : ""))) return;
      decouper(morceau).forEach(partie => {
        if (!partie.muet && !vus.has(partie.graphie)) {
          decodable = false;
          if (!manque.has(partie.graphie)) manque.set(partie.graphie, motNu);
        }
      });
    });
    return html`<span class="${decodable ? "motDecodable" : "motPasDecodable"}">${tok}</span>`;
  });
  const resume = manque.size
    ? html`À vérifier : ${[...manque].map(([graphe, exemple], rang) => html`${rang ? ", " : ""}<b>${graphe}</b> (${exemple})`)}`
    : "Tout semble décodable avec les sons étudiés.";
  return html`<span class="analyseTexte">${motsColores}</span><span class="analyseResultat">${resume} <i>· vérification indicative</i></span>`;
}
/** La fenêtre des sons étudiés et des mots outils. @type {MembresDesSons & ThisType<MembresDesSons>} */
const SonsEtudies = {
  /** Ouvre ou ferme la fenêtre « Sons étudiés et mots outils ». */
  ouvrir() {
    Panneaux.basculer("sons", { titre: "Sons étudiés et mots outils", icone: "livre", largeur: 46, h: 40 }, panneau => {
      this.corps = panneau;
      this.rendre();
    });
  },
  /** Dessine la fenêtre des sons : les sons étudiés, cochés au fur et à mesure, et les mots outils. */
  rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const prefs = ritPrefs(),
      vus = new Set(prefs.sonsVus);
    corps.innerHTML = html`<div class="sonsEtudiesContenu">${Object.entries(GRAPHEMES).map(
      ([titre, graphes]) =>
        html`<h4>${titre}</h4><div class="sonsEtudiesListe">${graphes.map(graphe => html`<button class="tag${vus.has(graphe) ? " vu" : ""}" data-graphie="${graphe}">${graphe}</button>`)}</div>`
    )}
      <h4>Mots outils (séparés par des virgules)</h4><textarea id="sonsMotsOutils" rows="3">${prefs.motsOutils}</textarea>
      <p class="small">Cochez au fur et à mesure les sons étudiés en classe : le mot et la phrase du jour sont vérifiés à partir de cette liste.</p></div>`;
    /** @type {ConteneurDeBoutons} */ (corps).querySelectorAll("[data-graphie]").forEach(
      element =>
        (element.onclick = () => {
          ritRegler(reglageSons => {
            const sonsVus = new Set(reglageSons.sonsVus);
            sonsVus.has(/** @type {string} */ (element.dataset.graphie))
              ? sonsVus.delete(/** @type {string} */ (element.dataset.graphie))
              : sonsVus.add(/** @type {string} */ (element.dataset.graphie));
            reglageSons.sonsVus = [...sonsVus];
          });
          this.rendre();
          if (vue === "rit") Rituels.afficherMots();
        })
    );
    elementExige("#sonsMotsOutils", corps).onchange = evenement => {
      ritRegler(reglageSons => (reglageSons.motsOutils = /** @type {HTMLTextAreaElement} */ (evenement.target).value));
      if (vue === "rit") Rituels.afficherMots();
    };
  },
};

export { DEFI_MOT, DEFI_PHRASE, ecrireMotDuJour, cursiveSeyes, analyseHtml };
