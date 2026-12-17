/* Comparer des nombres : deux nombres, plusieurs représentations à basculer sans changer les nombres.
   · cinq représentations, en icônes dans l'en-tête : barres (longueurs), jetons alignés un à un, dizaines et unités,
     droite graduée, balance ;
   · le signe (<, > ou =) entre les deux nombres : caché, il devient « ? » et un clic le montre (faire prévoir) ;
   · l'écart : ce que le plus grand a de plus, montré dans la représentation (bout de barre hachuré, jetons sans
     partenaire, bond sur la droite) avec sa valeur ;
   · « Au hasard » tire deux nouveaux nombres ; réglages : nombres jusqu'à 10, 20, 100 ou 1 000.
   Couche : fonctions (outils/). Emploie le socle (temps, icônes, préférences, Panneaux, Fenetres) et les couleurs Cuisenaire
     (couleurs-cuisenaire.js).
   Données : lit et écrit la section « comparer » des préférences.
   Accroches : s'inscrit dans OUTILS (id « comparer ») et déclare son icône illustrée. */
import { Fenetres } from "../coeur/fenetres.js";
import { declarerIconesIllustrees } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerOutils } from "./outils.js";

/* la lettre des boutons et des identifiants (a, b : « cpA », « cpB », data-cp) → la propriété des préférences */
const PROPRIETE_DE_LA_LETTRE = { a: "premier", b: "second" };

/* textePremier et texteSecond : les mêmes teintes assombries pour les nombres écrits (l'orange vif n'atteignait que 2,3 : 1 sur le papier) */
const COUL = {
  premier: "#2f80e8",
  second: "#f6902c",
  textePremier: "#1d5fd0",
  texteSecond: "#b85c00",
  encre: "#27323d",
  papier: "#fffdf9",
  gris: "#c9cfd6",
};
const MODES = [
  { id: "barres", icone: "bande", nom: "Barres : comparer des longueurs" },
  { id: "jetons", icone: "points", nom: "Jetons alignés un à un" },
  { id: "dizaines", icone: "numer", nom: "Dizaines et unités" },
  { id: "droite", icone: "droite", nom: "Droite graduée" },
  { id: "balance", icone: "balance", nom: "Balance" },
];
const MAXS = [10, 20, 100, 1000];
const LARGEUR_DESSIN = 1000;

/* le signe qui compare deux nombres */
const signe = (premier, second) => {
  if (premier < second) return "<";
  return premier > second ? ">" : "=";
};
/* les graduations de la droite selon le plus grand nombre : le pas des traits et celui des nombres écrits */
function graduationsJusqua(max) {
  if (max <= 20) return { pas: 1, ecrit: 1 };
  return max <= 100 ? { pas: 5, ecrit: 10 } : { pas: 50, ecrit: 100 };
}

/** L'outil « Comparer des nombres » : `ouvrir()`, `regler(fn)`, `dessinHtml()` (le SVG de la représentation choisie). */
const Comparer = {
  /** Fenêtre de l'outil quand elle est ouverte (sinon null). */
  fenetre: null,
  /** Zone de la fenêtre où l'on dessine la comparaison (sinon null). */
  corps: null,
  /** Sélecteur des cinq représentations, dans l'en-tête (sinon null). */
  modes: null,
  /** Les réglages : valeurs de départ complétées par la section « comparer » des préférences. */
  prefs() {
    return {
      premier: 7,
      second: 12,
      mode: "barres",
      max: 20,
      signe: true,
      ecart: false,
      ...(Prefs.lire().comparer || {}),
    };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change), garde les deux nombres entre 0 et le
   *  plafond, enregistre, redessine. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    x.premier = Math.max(0, Math.min(x.max, Math.round(x.premier)));
    x.second = Math.max(0, Math.min(x.max, Math.round(x.second)));
    Prefs.ecrire({ comparer: x });
    this.rendre();
  },
  /** Ouvre (ou ferme) la fenêtre de l'outil. */
  ouvrir() {
    Fenetres.declarerMini("comparer"); // fenêtre d'outil : poignée, réduire, charte des outils
    Panneaux.basculer(
      "comparer",
      { titre: "Comparer des nombres", icone: "comparer", largeur: 62, h: 40, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        this.fenetre = panneau;
        this.monterEnTete(panneau);
        this.rendre();
      }
    );
  },
  /** Monte l'en-tête de la fenêtre : choix de la représentation, tiroir des réglages, bulles d'aide. */
  monterEnTete(panneau) {
    const gabarit = Panneaux.gabarit(panneau, {
      modes: { liste: MODES, courant: this.prefs().mode, choisir: id => this.regler(x => (x.mode = id)) },
      reglages: { construire: zone => this.tiroirHtml(zone) },
      /** Les bulles d'aide : ce que fait chaque commande de la fenêtre. */
      aide: () => [
        {
          sur: ".pModes",
          texte: "La même comparaison en barres, en jetons, en dizaines et unités, sur la droite ou sur la balance.",
        },
        { sur: "#cpA", texte: "Le premier nombre : − et +, ou un clic sur le nombre pour l'écrire." },
        { sur: "#cpSigne", texte: "Le signe : caché, il devient « ? » ; un clic le montre." },
        { sur: "#cpEcart", texte: "Montrer ce que le plus grand a de plus." },
        { sur: "#cpHasard", texte: "Deux nouveaux nombres au hasard." },
      ],
    });
    $(".pModes", panneau).dataset.tour = "comparer.modes";
    this.modes = gabarit.modes;
    panneau.addEventListener("fermeture", () => (this.fenetre = this.corps = this.modes = null));
  },
  /** Dessine le tiroir des réglages : jusqu'à quel nombre aller (10, 20, 100 ou 1 000). */
  tiroirHtml(zone) {
    const preferences = this.prefs();
    zone.innerHTML = html`<div class="grpNom">Nombres jusqu'à</div><select id="comparerMaximum" aria-label="Nombres jusqu'à">${MAXS.map(
      plafond => html`<option
      value="${plafond}"${plafond === preferences.max ? html` selected` : ""}>${plafond}</option>`
    )}</select>`;
    $("#comparerMaximum", zone).onchange = evenement => this.regler(x => (x.max = +evenement.target.value));
  },
  /* un nombre à régler : − , le nombre (un clic pour l'écrire), + */
  pasHtml(k, preferences) {
    const n = k === "a" ? "premier" : "second";
    return html`<span class="pasApas cpPas cp${k.toUpperCase()}" id="cp${k.toUpperCase()}"><button type="button" class="btnIc" data-comparer-nombre="${k}" data-s="-1" title="Le ${n} nombre : un \
de moins" aria-label="Le ${n} nombre : un de moins">${html.brut(svg("moins"))}</button><b class="valeur" data-cpv="${k}" title="Écrire le ${n} nombre" tabindex="0"
  role="button">${preferences[PROPRIETE_DE_LA_LETTRE[k]]}</b><button type="button" class="btnIc" data-comparer-nombre="${k}" data-s="1" title="Le ${n} nombre : un de plus" aria-label="Le ${n} \
nombre : un de plus">${html.brut(svg("ajouter"))}</button></span>`;
  },
  /** Redessine toute la fenêtre : les deux nombres, le signe, la représentation choisie, les commandes du bas. */
  rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs(),
      signeNombres = signe(preferences.premier, preferences.second);
    this.modes?.choisir(preferences.mode);
    corps.innerHTML = html`<div class="comparerEnsemble"><div class="cpTete"><span class="comparerNombre" style="color:${COUL.textePremier}">${preferences.premier}</span>
        <button type="button" class="cpSigne${preferences.signe ? "" : " cache"}" id="cpSigne" title="${preferences.signe ? "Cacher le signe" : "Montrer le signe"}"
          aria-label="${preferences.signe ? `Signe : ${signeNombres}` : "Signe caché"}">${preferences.signe ? signeNombres : "?"}</button>
        <span class="comparerNombre" style="color:${COUL.texteSecond}">${preferences.second}</span></div>
      <svg class="cpSvg" id="comparerDessinSvg" viewBox="0 0 ${LARGEUR_DESSIN} 330" role="img"
        aria-label="${preferences.premier} ${preferences.signe ? signeNombres : "comparé à"} ${preferences.second}">${html.brut(this.dessinHtml(preferences))}</svg></div>`;
    Panneaux.capsule(
      this.fenetre,
      html`${this.pasHtml("a", preferences)}<span class="filet"></span>${this.pasHtml("b", preferences)}<span class="filet"></span>
      <button type="button" class="btnIc${preferences.signe ? " on" : ""}" id="cpVoir" aria-pressed="${String(preferences.signe)}"
        title="${preferences.signe ? "Cacher le signe" : "Montrer le signe"}" aria-label="Montrer le signe">${html.brut(svg(preferences.signe ? "oeil" : "cache"))}</button>
      <button type="button" class="btnIc${preferences.ecart ? " on" : ""}" id="cpEcart" aria-pressed="${String(preferences.ecart)}" title="Montrer l'écart" aria-label="Montrer \
l'écart">${html.brut(svg("comparer"))}</button>
      <button type="button" class="btn actionPrincipale" id="cpHasard">${html.brut(svg("de", "iconeSvg iconeDansTexte"))}Au hasard</button>`
    );
    this.brancher();
  },
  /** Branche les commandes : − et +, écriture d'un nombre au clavier, signe, écart, deux nombres au hasard. */
  brancher() {
    const fenetre = this.fenetre,
      corps = this.corps;
    fenetre
      .querySelectorAll("[data-comparer-nombre]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.regler(y => (y[PROPRIETE_DE_LA_LETTRE[element.dataset.comparerNombre]] += +element.dataset.s)))
      );
    fenetre.querySelectorAll("[data-cpv]").forEach(element => {
      /** Remplace un nombre affiché par une case de saisie ; la valeur saisie est enregistrée en quittant la case. */
      const ecrire = () => {
        const k = element.dataset.cpv,
          i = document.createElement("input");
        i.type = "number";
        i.min = "0";
        i.max = String(this.prefs().max);
        i.value = String(this.prefs()[PROPRIETE_DE_LA_LETTRE[k]]);
        i.className = "cpSaisie";
        i.setAttribute("aria-label", k === "a" ? "Premier nombre" : "Second nombre");
        element.replaceWith(i);
        i.focus();
        i.select();
        const fin = () =>
          this.regler(
            y => (y[PROPRIETE_DE_LA_LETTRE[k]] = Number.isFinite(+i.value) ? +i.value : y[PROPRIETE_DE_LA_LETTRE[k]])
          );
        i.onchange = fin;
        i.onkeydown = evenement => {
          if (evenement.key === "Enter") i.blur();
          if (evenement.key === "Escape") this.rendre();
        };
        i.onblur = fin;
      };
      element.onclick = ecrire;
      element.onkeydown = evenement => {
        if (evenement.key !== "Enter" && evenement.key !== " ") return;
        evenement.preventDefault();
        ecrire();
      };
    });
    const basculer = () => this.regler(y => (y.signe = !y.signe));
    $("#cpSigne", corps).onclick = basculer;
    $("#cpVoir", fenetre).onclick = basculer;
    $("#cpEcart", fenetre).onclick = () => this.regler(y => (y.ecart = !y.ecart));
    $("#cpHasard", fenetre).onclick = () =>
      this.regler(y => {
        const tirage = () => Math.floor(Math.random() * (y.max + 1));
        y.premier = tirage();
        y.second = Math.random() < 0.15 ? y.premier : tirage();
        y.signe = false;
      });
  },
  /* ---------- les représentations (SVG 1000 × 330) ---------- */
  dessinHtml(preferences) {
    return {
      barres: this.barres,
      jetons: this.jetons,
      dizaines: this.dizaines,
      droite: this.droite,
      balance: this.balance,
    }[preferences.mode].call(this, preferences);
  },
  /* l'écart écrit (« 5 de plus ») */
  texteEcart(preferences, x, y) {
    const ecart = Math.abs(preferences.premier - preferences.second);
    return preferences.ecart && ecart
      ? `<text x="${x}" y="${y}" class="comparerEcart" text-anchor="middle" fill="${COUL.encre}">${ecart} de plus</text>`
      : "";
  },
  /** Représentation en barres : une barre par nombre, découpée en unités jusqu'à 20 ; l'écart est un cadre
   *  pointillé. */
  barres(preferences) {
    const longueur = 880,
      departX = 60,
      unite = longueur / preferences.max,
      /** Dessine la barre d'un nombre (valeur « nombre », couleur « teinte », ordonnée « y »). */
      bar = (nombre, y, teinte) => {
        let trace = `<rect x="${departX}" y="${y}" width="${Math.max(2, nombre * unite)}" height="58" rx="10" fill="${teinte}"/>`;
        if (preferences.max <= 20)
          for (let k = 1; k < nombre; k++)
            trace += `<line x1="${departX + k * unite}" y1="${y + 8}" x2="${departX + k * unite}" y2="${y + 50}" stroke="${COUL.papier}" stroke-opacity=".7" stroke-width="2"/>`;
        return trace;
      };
    let trace = bar(preferences.premier, 50, COUL.premier) + bar(preferences.second, 170, COUL.second);
    if (preferences.ecart && preferences.premier !== preferences.second) {
      const petit = Math.min(preferences.premier, preferences.second),
        grand = Math.max(preferences.premier, preferences.second),
        y = preferences.premier > preferences.second ? 50 : 170;
      trace += `<line x1="${departX + petit * unite}" y1="30" x2="${departX + petit * unite}" y2="250" stroke="${COUL.encre}" stroke-dasharray="8 6" stroke-width="2.5"/>
        <rect x="${departX + petit * unite}" y="${y - 6}" width="${(grand - petit) * unite}" height="70" rx="10" fill="none" stroke="${COUL.encre}" stroke-width="4" stroke-dasharray="10 6"/>`;
      trace += this.texteEcart(preferences, departX + ((petit + grand) / 2) * unite, 300);
    }
    return trace;
  },
  /** Représentation en jetons : deux rangées alignées un à un jusqu'à 20, des colonnes de dix au-delà. */
  jetons(preferences) {
    /* jusqu'à 20 : deux rangées alignées un à un (groupes de 5) ; au-delà : des colonnes de dix */
    let trace = "";
    if (preferences.max <= 20) {
      const pas = 860 / 20,
        abscisse = k => 70 + k * pas + Math.floor(k / 5) * 6;
      /** Dessine la rangée d'un nombre ; les jetons sans partenaire dans l'autre rangée sont cerclés quand l'écart
       *  est montré. */
      const rang = (nombre, y, teinte, autre) => {
        for (let k = 0; k < nombre; k++) {
          const seul = preferences.ecart && k >= autre;
          trace += `<circle cx="${abscisse(k)}" cy="${y}" r="17" fill="${teinte}"${seul ? ` stroke="${COUL.encre}" stroke-width="5"` : ""}/>`;
        }
      };
      rang(preferences.premier, 80, COUL.premier, preferences.second);
      rang(preferences.second, 200, COUL.second, preferences.premier);
      if (!preferences.ecart)
        for (let k = 0; k < Math.min(preferences.premier, preferences.second); k++)
          trace += `<line x1="${abscisse(k)}" y1="100" x2="${abscisse(k)}" y2="180" stroke="${COUL.gris}" stroke-width="3"/>`;
      return trace + this.texteEcart(preferences, 500, 300);
    }
    /** Dessine les colonnes de dix jetons d'un nombre (au-delà de 20), à partir de l'abscisse « departX ». */
    const colonnes = (nombre, departX, teinte) => {
      const rayon = preferences.max > 100 ? 4 : 9,
        espace = rayon * 2.4;
      for (let k = 0; k < Math.min(nombre, preferences.max > 100 ? 1000 : 100); k++) {
        const colonne = Math.floor(k / 10),
          ligne = k % 10;
        trace += `<circle cx="${departX + colonne * (espace + 2)}" cy="${40 + ligne * espace}" r="${rayon}" fill="${teinte}"/>`;
      }
    };
    colonnes(preferences.premier, 40, COUL.premier);
    colonnes(preferences.second, 530, COUL.second);
    return trace + this.texteEcart(preferences, 500, 315);
  },
  /** Représentation en dizaines et unités : plaques de cent, barres de dix et cubes d'unités. */
  dizaines(preferences) {
    /* une barre de dix ou une plaque de cent, et les cubes des unités, aux couleurs du nombre */
    const bloc = (nombre, departX, teinte) => {
      let trace = "",
        x = departX;
      const cent = Math.floor(nombre / 100),
        diz = Math.floor((nombre % 100) / 10),
        unites = nombre % 10,
        cote = preferences.max > 100 ? 7 : 15;
      for (let k = 0; k < cent; k++, x += cote * 10 + 8)
        trace += `<rect x="${x}" y="30" width="${cote * 10}" height="${cote * 10}" rx="3" fill="${teinte}" stroke="${COUL.encre}" stroke-opacity=".5"/>`;
      for (let k = 0; k < diz; k++, x += cote + 5) {
        trace += `<rect x="${x}" y="30" width="${cote}" height="${cote * 10}" rx="3" fill="${teinte}" stroke="${COUL.encre}" stroke-opacity=".5"/>`;
        for (let j = 1; j < 10; j++)
          trace += `<line x1="${x}" y1="${30 + j * cote}" x2="${x + cote}" y2="${30 + j * cote}" stroke="${COUL.papier}" stroke-opacity=".7"/>`;
      }
      for (let k = 0; k < unites; k++)
        trace +=
          `<rect x="${x + 6 + (k % 2) * (cote + 4)}" ` +
          `y="${30 + cote * 10 - (Math.floor(k / 2) + 1) * (cote + 4)}" width="${cote}" height="${cote}" rx="2" ` +
          `fill="${teinte}" stroke="${COUL.encre}" stroke-opacity=".5"/>`;
      const lib = `${cent ? cent + " c, " : ""}${diz} d, ${unites} u`;
      return trace + `<text x="${departX}" y="${30 + cote * 10 + 34}" class="cpLib" fill="${COUL.encre}">${lib}</text>`;
    };
    return (
      bloc(preferences.premier, 40, COUL.premier) +
      bloc(preferences.second, 530, COUL.second) +
      this.texteEcart(preferences, 500, 320)
    );
  },
  /** Représentation sur la droite graduée : deux points, et un arc pour l'écart. */
  droite(preferences) {
    const departX = 60,
      longueur = 880,
      ordonneeAxe = 190,
      abscisse = valeur => departX + (valeur * longueur) / preferences.max,
      { pas, ecrit } = graduationsJusqua(preferences.max);
    let trace = `<line x1="${departX - 10}" y1="${ordonneeAxe}" x2="${departX + longueur + 20}" y2="${ordonneeAxe}" stroke="${COUL.encre}" stroke-width="4"/>`;
    for (let graduation = 0; graduation <= preferences.max; graduation += pas) {
      const fort = graduation % ecrit === 0;
      trace +=
        `<line x1="${abscisse(graduation)}" y1="${ordonneeAxe - (fort ? 14 : 8)}" ` +
        `x2="${abscisse(graduation)}" y2="${ordonneeAxe + (fort ? 14 : 8)}" stroke="${COUL.encre}" ` +
        `stroke-width="${fort ? 3 : 2}"/>`;
      if (fort)
        trace += `<text x="${abscisse(graduation)}" y="${ordonneeAxe + 46}" class="comparerGraduation" text-anchor="middle" fill="${COUL.encre}">${graduation}</text>`;
    }
    const point = (valeur, teinte, h) =>
      `<path d="M${abscisse(valeur)} ${ordonneeAxe - 6}l-14 -${h}h28z" fill="${teinte}"/>` +
      `<circle cx="${abscisse(valeur)}" cy="${ordonneeAxe}" r="11" fill="${teinte}" stroke="${COUL.papier}" stroke-width="3"/>`;
    if (preferences.ecart && preferences.premier !== preferences.second) {
      const petit = Math.min(preferences.premier, preferences.second),
        grand = Math.max(preferences.premier, preferences.second),
        milieu = (abscisse(petit) + abscisse(grand)) / 2,
        h = Math.min(150, 40 + (abscisse(grand) - abscisse(petit)) * 0.4);
      trace += `<path d="M${abscisse(petit)} ${ordonneeAxe - 10}Q${milieu} ${ordonneeAxe - 10 - h * 1.6} ${abscisse(grand)} ${ordonneeAxe - 10}" fill="none" stroke="${COUL.encre}" stroke-width="4"/>`;
      trace += this.texteEcart(preferences, milieu, ordonneeAxe - 18 - h * 0.85);
    }
    return trace + point(preferences.premier, COUL.premier, 34) + point(preferences.second, COUL.second, 34);
  },
  /** Représentation en balance : le plateau du plus grand nombre descend ; égalité, le fléau reste droit. */
  balance(preferences) {
    /* le plateau du plus grand descend ; égalité : le fléau reste droit */
    const difference = preferences.second - preferences.premier,
      ang = Math.max(-14, Math.min(14, (difference / Math.max(1, preferences.max)) * 60)) * (Math.PI / 180),
      centreX = 500,
      centreY = 90,
      longueurFleau = 330,
      gaucheX = centreX - longueurFleau * Math.cos(ang),
      gaucheY = centreY - longueurFleau * Math.sin(ang),
      droiteX = centreX + longueurFleau * Math.cos(ang),
      droiteY = centreY + longueurFleau * Math.sin(ang);
    const plateau = (x, y, nombre, teinte) =>
      `<line x1="${x}" y1="${y}" x2="${x - 70}" y2="${y + 110}" stroke="${COUL.encre}" stroke-width="2.5"/>` +
      `<line x1="${x}" y1="${y}" x2="${x + 70}" y2="${y + 110}" stroke="${COUL.encre}" stroke-width="2.5"/>
      <path d="M${x - 95} ${y + 110}h190l-22 26h-146z" fill="${teinte}"/><text x="${x}" y="${y + 100}" class="cpBal" text-anchor="middle" fill="${teinte}">${nombre}</text>`;
    return (
      `<rect x="${centreX - 70}" y="300" width="140" height="18" rx="9" fill="${COUL.encre}"/><rect x="${centreX - 8}" y="${centreY}" width="16" height="212" rx="6" fill="${COUL.encre}"/>
      <line x1="${gaucheX}" y1="${gaucheY}" x2="${droiteX}" y2="${droiteY}" stroke="${COUL.encre}" stroke-width="12" stroke-linecap="round"/>` +
      `<circle cx="${centreX}" cy="${centreY}" r="12" fill="${COUL.papier}" stroke="${COUL.encre}" stroke-width="4"/>
      ${plateau(gaucheX, gaucheY, preferences.premier, COUL.premier)}${plateau(droiteX, droiteY, preferences.second, COUL.second)}${this.texteEcart(preferences, centreX, 40)}`
    );
  },
};

/* Comparer des nombres : deux cartes « 7 > 4 », le signe et les nombres se lisent
   tout de suite (avant : deux barres et un petit chevron, trop abstraits) */
declarerIconesIllustrees({
  comparer: {
    fond: ["#8f9bff", "#5a63d8"],
    dessin:
      `<rect x="5" y="19" width="20" height="26" rx="5" fill="#fffdf9"/><rect x="39" y="19" width="20" height="26" rx="5" fill="#fffdf9"/>` +
      `<text x="15" y="38" font-size="19" font-weight="700" text-anchor="middle" fill="#27323d">7</text>` +
      `<text x="49" y="38" font-size="19" font-weight="700" text-anchor="middle" fill="#27323d">4</text>` +
      `<path d="M28 25l8 7-8 7" fill="none" stroke="#fbc531" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
});

declarerOutils({
  id: "comparer",
  rang: 175, // après les Réglettes
  nom: "Comparer des nombres",
  icone: "comparer",
  desc: "Deux nombres en barres, jetons, dizaines, droite ou balance : le signe, l'écart",
  ouvrir: () => Comparer.ouvrir(),
});

export { Comparer };
