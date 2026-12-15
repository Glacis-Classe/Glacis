/* Fractions : bande, disque ou droite ; clic sur les parts ; comparer deux fractions.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « fractions » des préférences.
   Accroches : s'inscrit dans OUTILS (id « fractions ») ; nombres en lettres par coeur/nombres-en-lettres.js ; nbFr vient
     de droite-graduee.js. */
import { $, esc } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { enLettres, nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerOutils } from "./outils.js";
import { nombreEcritEnFrancais } from "./droite-graduee.js";

const DEN_NOM = { 2: ["demi", "demis"], 3: ["tiers", "tiers"], 4: ["quart", "quarts"] };
DEN_NOM[10] ||= ["dixième", "dixièmes"];
DEN_NOM[100] ||= ["centième", "centièmes"];
DEN_NOM[1000] = ["millième", "millièmes"];
/* fractions décimales : dénominateurs 10, 100, 1 000 ; forme « Grille » : bande de 10, carré de 100,
   carré de 100 cases partagées en 10 (millièmes) ; écriture décimale (0,35) et décomposition (3 dixièmes et 5 centièmes) */
const FR_DEC = [10, 100, 1000];
/** Une fraction écrite en lettres (« trois dixièmes »). @param {number} n le numérateur @param {number} d le dénominateur @returns {string} */
function fractionLettres(n, denominateur) {
  if (n >= 1000)
    return `${nombreEnLettres(n)} ${(DEN_NOM[denominateur] || [denominateur + "e", denominateur + "es"])[1]}`; // au-delà de 999 parts (millièmes)
  const nom =
    DEN_NOM[denominateur] ||
    (() => {
      const mot =
        {
          5: "cinquième",
          6: "sixième",
          7: "septième",
          8: "huitième",
          9: "neuvième",
          10: "dixième",
          11: "onzième",
          12: "douzième",
          100: "centième",
        }[denominateur] || denominateur + "e";
      return [mot, mot + "s"];
    })();
  return `${enLettres(n)} ${n > 1 ? nom[1] : nom[0]}`;
}
/* un gros pas (10 ou 100 parts d'un coup), seulement pour les centièmes et les millièmes, et plus petit que le tout */
function grosPasHtml(champ, denominateur, valeur, sens) {
  if (!(denominateur >= 100 && valeur < denominateur)) return "";
  const signe = sens < 0 ? "−" : "+";
  return (
    `<button type="button" class="btn mini" data-fraction-champ="${champ}" data-fraction-pas="${sens * valeur}" ` +
    `title="${signe} ${valeur}">${signe}${valeur}</button>`
  );
}
/* le signe qui compare deux produits en croix */
function signeEntre(gauche, droite) {
  if (gauche < droite) return "<";
  return gauche > droite ? ">" : "=";
}
/* « 1 unité et trois quarts », « 2 unités exactement » : la partie entière d'une fraction plus grande qu'une unité */
function unitesEnTout(n, denominateur) {
  const e = Math.floor(n / denominateur),
    reste = n % denominateur;
  return (
    `<br><span class="small">${e} unité${e > 1 ? "s" : ""}${reste ? ` et ${fractionLettres(reste, denominateur)}` : ""}` +
    `${reste === 0 ? " exactement" : ""}</span>`
  );
}
const Fractions = {
  /** Les réglages des fractions : forme, dénominateur et numérateur de la première fraction, et de la seconde si on
   *  compare. */
  prefs() {
    return {
      forme: "bande",
      den: 4,
      num: 3,
      comparer: false,
      den2: 3,
      num2: 2,
      signe: false,
      ...(Prefs.lire().fractions || {}),
    };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    Prefs.ecrire({ fractions: x });
  },
  /** Ouvre (ou ferme) la fenêtre des fractions. */
  ouvrir() {
    Panneaux.basculer(
      "fractions",
      { titre: "Fractions", icone: "fraction", largeur: 66, h: 38, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        this.monterEnTete(panneau);
        this.construire();
      }
    );
  },
  /* l'en-tête dans le gabarit : les quatre représentations en icônes (la grille sert aux fractions décimales) et « ? » ; les parts, les parts coloriées et « Comparer » sont dans la capsule */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    const gabarit = Panneaux.gabarit(panneau, {
      modes: {
        liste: [
          { id: "bande", icone: "bande", nom: "Bande" },
          { id: "disque", icone: "gateau", nom: "Disque" },
          { id: "droite", icone: "flecheDouble", nom: "Droite" },
          { id: "grille", icone: "grille", nom: "Grille : fractions décimales (10, 100 ou 1 000 parts)" },
        ],
        courant: this.prefs().forme,
        choisir: id => this.choisirForme(id),
      },
      aide: () => this.bulles(),
    });
    panneau
      .querySelectorAll(".pModes [data-mode]")
      .forEach(element => (element.dataset.fractionMode = element.dataset.mode));
    $(".pModes", panneau).dataset.tour = "fractions.formes";
    this.modes = gabarit.modes;
    panneau.addEventListener("fermeture", () => (this.fenetre = this.modes = null));
  },
  /** Les bulles d'aide : ce que fait chaque zone et chaque commande. */
  bulles() {
    return [
      { sur: ".pModes", texte: "Le tout en bande, en disque, sur une droite ou en grille (fractions décimales)." },
      { sur: "#fractionComparer", texte: "Afficher une seconde fraction pour les comparer." },
      {
        sur: ".frCtl.c0",
        texte: "Parts : en combien de parts égales le tout est partagé ; − et + : combien sont coloriées.",
      },
      { sur: "#frZone", texte: "Un clic sur une part colorie jusqu'à elle." },
    ];
  },
  /* un choix de représentation ; la grille ramène les parts à des fractions décimales */
  choisirForme(id) {
    if (id === this.prefs().forme && id !== "grille") return;
    this.regler(y => {
      y.forme = id;
      if (id !== "grille") return;
      if (!FR_DEC.includes(y.den)) {
        y.den = 100;
        y.num = Math.min(y.num * 10, 300);
      }
      if (!FR_DEC.includes(y.den2)) {
        y.den2 = 10;
        y.num2 = Math.min(y.num2, 30);
      }
      y.signe = false;
    });
    this.construire();
  },
  /* la capsule et les parts ; en grille, une note rappelle de choisir 10, 100 ou 1 000 parts */
  construire() {
    this.construireParts();
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    if (
      preferences.forme === "grille" &&
      ![preferences.den, preferences.comparer ? preferences.den2 : 10].every(denominateur =>
        FR_DEC.includes(denominateur)
      )
    ) {
      $("#frZone", corps)?.insertAdjacentHTML(
        "afterbegin",
        `<p class="small">La grille sert aux fractions décimales : choisissez 10, 100 ou 1 000 parts.</p>`
      );
    }
  },
  /* une fraction à régler : le nombre de parts, puis les parts coloriées (− et + ; de 10 en 10 et de 100 en 100 pour les centièmes et les millièmes) */
  commandeFraction(preferences, k) {
    const champDenominateur = k ? "den2" : "den",
      n = k ? "num2" : "num",
      qui = k ? "2ᵉ" : "1ʳᵉ",
      denominateur = preferences[champDenominateur],
      pas = (nom, delta, icone) =>
        `<button type="button" class="btnIc" data-fraction-champ="${n}" data-s="${delta}" title="${esc(nom)}" ` +
        `aria-label="${esc(nom)}">${svg(icone)}</button>`,
      gros = denominateur === 1000 ? [100, 10] : [10],
      mini = (valeur, sens) => grosPasHtml(n, denominateur, valeur, sens),
      option = partsChoisies => `<option${partsChoisies === denominateur ? " selected" : ""}>${partsChoisies}</option>`,
      moins = denominateur >= 100 ? gros.map(valeur => mini(valeur, -1)).join("") : "",
      plus =
        denominateur >= 100
          ? [...gros]
              .reverse()
              .map(valeur => mini(valeur, 1))
              .join("")
          : "";
    return (
      `<span class="frCtl c${k}"><b>${qui}</b> <select data-fraction-denominateur="${champDenominateur}" ` +
      `aria-label="Nombre de parts, ${qui} fraction">${[2, 3, 4, 5, 6, 8, 10, 12, 100, 1000].map(option).join("")}</select> parts
      <span class="pasApas">${moins}${pas("Une part coloriée de moins", -1, "moins")}` +
      `<b class="fractionNombreChoisi">${preferences[n]}</b>${pas("Une part coloriée de plus", 1, "ajouter")}${plus}</span></span>`
    );
  },
  /** Dessine la capsule du bas (Comparer et réglage de chaque fraction) puis les parts. */
  construireParts() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    corps.innerHTML = `<div class="fractionEnsemble"><div class="frZone" id="frZone"></div></div>`;
    // la capsule du bas : le bouton « Comparer », puis le réglage de la fraction (et de la seconde, si on compare)
    Panneaux.capsule(
      this.fenetre,
      `<button type="button" class="btn${preferences.comparer ? " on" : ""}" id="fractionComparer" aria-pressed="${preferences.comparer}" title="Afficher ` +
        `une seconde fraction pour les comparer">${svg("comparer", "iconeSvg iconeDansTexte")}Comparer</button>
      <span class="filet"></span>${this.commandeFraction(preferences, 0)}${preferences.comparer ? this.commandeFraction(preferences, 1) : ""}`
    );
    this.modes?.choisir(preferences.forme);
    const fenetre = this.fenetre;
    // « Comparer » montre ou cache la seconde fraction, et recache le signe de la comparaison
    $("#fractionComparer", fenetre).onclick = () => {
      this.regler(y => {
        y.comparer = !y.comparer;
        y.signe = false;
      });
      this.construire();
    };
    // changer un dénominateur ramène les parts coloriées à 3 unités au plus, et recache le signe
    fenetre.querySelectorAll("[data-fraction-denominateur]").forEach(
      element =>
        (element.onchange = () => {
          this.regler(y => {
            y[element.dataset.fractionDenominateur] = +element.value;
            const n = element.dataset.fractionDenominateur === "den" ? "num" : "num2";
            y[n] = Math.min(y[n], 3 * y[element.dataset.fractionDenominateur]);
            y.signe = false;
          });
          this.construire();
        })
    );
    fenetre
      // les boutons + et − ajoutent ou retirent des parts coloriées
      .querySelectorAll("[data-fraction-champ]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.poser(
              element.dataset.fractionChamp,
              this.prefs()[element.dataset.fractionChamp] + +(element.dataset.fractionPas || element.dataset.s)
            ))
      );
    this.dessiner();
  },
  /** Fixe le nombre de parts coloriées de la fraction « k » (« num » ou « num2 »), entre 0 et 3 unités. */
  poser(k, valeur) {
    this.regler(y => {
      const denominateur = k === "num" ? y.den : y.den2;
      y[k] = Math.max(0, Math.min(3 * denominateur, valeur));
      y.signe = false;
    });
    this.construire();
  },
  /** Le nombre d'unités à dessiner : assez pour contenir la ou les deux fractions (au moins une). */
  unites() {
    const preferences = this.prefs();
    return Math.max(
      1,
      Math.ceil(preferences.num / preferences.den),
      preferences.comparer ? Math.ceil(preferences.num2 / preferences.den2) : 1
    );
  },
  /* écriture décimale sous la fraction : = 0,35 · 3 dixièmes et 5 centièmes */
  ecrit(n, denominateur, cls) {
    const h = this.ecritFraction(n, denominateur, cls);
    if (!FR_DEC.includes(denominateur)) return h;
    const nbc = String(denominateur).length - 1,
      ent = Math.floor(n / denominateur),
      reste = String(n % denominateur).padStart(nbc, "0");
    const noms = ["dixième", "centième", "millième"],
      parts = [];
    if (ent) parts.push(`${ent} unité${ent > 1 ? "s" : ""}`);
    [...reste].forEach((chiffre, i) => {
      if (+chiffre) parts.push(`${chiffre} ${noms[i]}${+chiffre > 1 ? "s" : ""}`);
    });
    const dec = `<div class="frDec">= <b>${nombreEcritEnFrancais(n / denominateur)}</b>${parts.length > 1 ? `<span>${parts.slice(0, -1).join(", ")} et ${parts.at(-1)}</span>` : ""}</div>`;
    return h.replace(/<\/div>$/, dec + "</div>");
  },
  /** Écrit une fraction en chiffres (numérateur sur dénominateur), en lettres, et en unités entières s'il y en a. */
  ecritFraction(n, denominateur, cls) {
    const unites = n >= denominateur && n ? unitesEnTout(n, denominateur) : "";
    return (
      `<div class="fractionEcriture ${cls}"><span class="fractionBarre"><b>${n}</b><i></i>` +
      `<b>${denominateur}</b></span>` +
      `<span class="fractionLettresEcrites">${fractionLettres(n, denominateur)}${unites}</span></div>`
    );
  },
  /* la place d'une part dans la grille d'une unité ; un carreau vaut un dixième du côté : un dixième est une colonne
     entière, un centième un carreau, un millième une bande fine dans un carreau */
  placeDansLaGrille(j, denominateur, departX, departY) {
    const cote = 300,
      cellule = cote / 10;
    if (denominateur === 10) return [departX + j * cellule, departY, cellule, cote];
    if (denominateur === 100)
      return [departX + Math.floor(j / 10) * cellule, departY + (j % 10) * cellule, cellule, cellule];
    const colonne = Math.floor(j / 100),
      row = Math.floor(j / 10) % 10,
      rangDansDixaine = j % 10;
    return [
      departX + colonne * cellule + (rangDansDixaine * cellule) / 10,
      departY + row * cellule,
      cellule / 10,
      cellule,
    ];
  },
  /* la grille d'une unité : ses parts (coloriées jusqu'à n), ses traits et son contour */
  grilleDUneUnite(unite, n, denominateur, k, cls, departX) {
    const cote = 300,
      departY = 10,
      cellule = cote / 10;
    let svg = "";
    for (let j = 0; j < denominateur; j++) {
      const numeroPart = unite * denominateur + j,
        coloriee = numeroPart < n ? cls : "",
        [x, y, w, h] = this.placeDansLaGrille(j, denominateur, departX, departY);
      svg +=
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" ` +
        `height="${h.toFixed(2)}" ` +
        `class="fractionPart fractionGrille${denominateur === 1000 ? " fin" : ""} ${coloriee}" data-k="${k}" ` +
        `data-fraction-part-numero="${numeroPart}"/>`;
    }
    if (denominateur === 1000)
      for (let trait = 1; trait < 10; trait++)
        svg += `<path d="M${departX} ${departY + trait * cellule}h${cote}" class="fractionGrilleLigne"/>`;
    if (denominateur >= 100)
      for (let trait = 1; trait < 10; trait++)
        svg += `<path d="M${departX + trait * cellule} ${departY}v${cote}" class="fractionGrilleLigne traitFort"/>`;
    return svg + `<rect x="${departX}" y="${departY}" width="${cote}" height="${cote}" class="fractionContourUnite"/>`;
  },
  /* forme Grille (fractions décimales), sinon les parts */
  dessiner() {
    const preferences = this.prefs();
    if (preferences.forme !== "grille") {
      $("#frZone", this.corps)?.classList.remove("fractionComparaison");
      return this.dessinerParts();
    }
    const zone = $("#frZone", this.corps);
    if (!zone) return;
    const lignes = [[preferences.num, preferences.den, "num", "fractionPremiere"]]; // une ligne par fraction (deux quand on compare)
    if (preferences.comparer) lignes.push([preferences.num2, preferences.den2, "num2", "fractionSeconde"]);
    const nombreUnites = this.unites(),
      cote = 300,
      ecartUnites = 26; // une unité est un carré de 300, séparé de la suivante par 26
    let html = "";
    for (const [n, denominateur, k, cls] of lignes) {
      if (!FR_DEC.includes(denominateur)) {
        html += `<div class="frLigne"><p class="small" style="flex:1">${denominateur} parts : pas de grille (choisissez 10, 100 ou 1 000).</p>${this.ecrit(n, denominateur, cls)}</div>`;
        continue;
      }
      let svg = "";
      for (let unite = 0; unite < nombreUnites; unite++)
        svg += this.grilleDUneUnite(unite, n, denominateur, k, cls, 10 + unite * (cote + ecartUnites));
      html += `<div class="frLigne"><svg class="frSvg frGrille" viewBox="0 0 ${nombreUnites * (cote + ecartUnites) + 4} ${cote + 20}">${svg}</svg>${this.ecrit(n, denominateur, cls)}</div>`;
    }
    if (preferences.comparer && FR_DEC.includes(preferences.den) && FR_DEC.includes(preferences.den2)) {
      const produitGauche = preferences.num * preferences.den2,
        produitDroit = preferences.num2 * preferences.den,
        signe = signeEntre(produitGauche, produitDroit);
      html += `<div class="frCmpR">${
        preferences.signe
          ? `<b class="frDecN fractionPremiere">${nombreEcritEnFrancais(preferences.num / preferences.den)}</b>` +
            `<span class="fractionSigne">${signe}</span>` +
            `<b class="frDecN fractionSeconde">${nombreEcritEnFrancais(preferences.num2 / preferences.den2)}</b>`
          : `<button class="btn actionPrincipale" id="frVoir">Comparer : &lt;, &gt; ou = ?</button>`
      }</div>`;
    }
    zone.innerHTML = html;
    zone.classList.toggle("fractionComparaison", !!preferences.comparer);
    zone.querySelectorAll("[data-fraction-part-numero]").forEach(
      element =>
        (element.onclick = () => {
          const k = element.dataset.k,
            numeroPart = +element.dataset.fractionPartNumero,
            courant = this.prefs()[k];
          this.poser(k, numeroPart + 1 === courant ? numeroPart : numeroPart + 1);
        })
    );
    $("#frVoir", zone)?.addEventListener("click", () => {
      this.regler(y => (y.signe = true));
      this.dessiner();
    });
  },
  /** Dessine les parts de chaque fraction (bande, disque ou droite), les écritures, et la comparaison s'il y en a
   *  deux. */
  dessinerParts() {
    const zone = $("#frZone", this.corps);
    if (!zone) return;
    const preferences = this.prefs(),
      nombreUnites = this.unites();
    const lignes = [[preferences.num, preferences.den, "num", "fractionPremiere"]];
    if (preferences.comparer) lignes.push([preferences.num2, preferences.den2, "num2", "fractionSeconde"]);
    const dessiner = { bande: this.svgBande, disque: this.svgDisque }[preferences.forme] || this.svgDroite;
    let html = "";
    for (const [n, denominateur, k, cls] of lignes)
      html += `<div class="frLigne">${dessiner.call(this, nombreUnites, n, denominateur, k, cls)}${this.ecrit(n, denominateur, cls)}</div>`;
    if (preferences.comparer) html += this.comparaisonHtml(preferences);
    zone.innerHTML = html;
    zone.querySelectorAll("[data-fraction-part-numero]").forEach(
      element =>
        (element.onclick = () => {
          const k = element.dataset.k,
            numeroPart = +element.dataset.fractionPartNumero,
            courant = this.prefs()[k];
          this.poser(k, numeroPart + 1 === courant ? numeroPart : numeroPart + 1);
        })
    );
    $("#frVoir", zone)?.addEventListener("click", () => {
      this.regler(y => (y.signe = true));
      this.dessiner();
    });
  },
  /* U unités découpées en d parts, n parts colorées (k : quelle fraction, cls : sa couleur) */
  svgBande(nombreUnites, n, denominateur, k, cls) {
    let dessin = "";
    const largeurUnite = 860 / nombreUnites,
      hauteur = 70;
    for (let unite = 0; unite < nombreUnites; unite++)
      for (let j = 0; j < denominateur; j++) {
        const numeroPart = unite * denominateur + j;
        dessin +=
          `<rect x="${20 + unite * (largeurUnite + 12) + (j * largeurUnite) / denominateur}" y="10" ` +
          `width="${largeurUnite / denominateur}" height="${hauteur}" class="fractionPart ${numeroPart < n ? cls : ""}" ` +
          `data-k="${k}" data-fraction-part-numero="${numeroPart}"/>`;
      }
    for (let unite = 0; unite < nombreUnites; unite++)
      dessin += `<rect x="${20 + unite * (largeurUnite + 12)}" y="10" width="${largeurUnite}" height="${hauteur}" class="fractionContourUnite"/>`;
    return `<svg class="frSvg" viewBox="0 0 ${40 + nombreUnites * (largeurUnite + 12)} 90">${dessin}</svg>`;
  },
  /** Représentation en disque : un disque par unité, partagé en parts ; les parts coloriées sont celles du
   *  numérateur. */
  svgDisque(nombreUnites, n, denominateur, k, cls) {
    let dessin = "";
    const rayon = 80;
    for (let unite = 0; unite < nombreUnites; unite++) {
      const centreX = 100 + unite * 190,
        centreY = 95;
      for (let j = 0; j < denominateur; j++) {
        const numeroPart = unite * denominateur + j,
          angleDebut = (j / denominateur) * 2 * Math.PI,
          angleFin = ((j + 1) / denominateur) * 2 * Math.PI;
        const point = angle =>
          `${(centreX + rayon * Math.sin(angle)).toFixed(2)} ${(centreY - rayon * Math.cos(angle)).toFixed(2)}`;
        const fin = `class="fractionPart ${numeroPart < n ? cls : ""}" data-k="${k}" data-fraction-part-numero="${numeroPart}"/>`,
          grandArc = angleFin - angleDebut > Math.PI ? 1 : 0;
        dessin +=
          denominateur === 1
            ? `<circle cx="${centreX}" cy="${centreY}" r="${rayon}" ${fin}`
            : `<path d="M${centreX} ${centreY}L${point(angleDebut)}A${rayon} ${rayon} 0 ${grandArc} 1 ${point(angleFin)}Z" ${fin}`;
      }
      dessin += `<circle cx="${centreX}" cy="${centreY}" r="${rayon}" class="fractionContourUnite"/>`;
    }
    return `<svg class="frSvg fractionDisque" viewBox="0 0 ${nombreUnites * 190 + 10} 190">${dessin}</svg>`;
  },
  /** Représentation sur la droite : graduations par parts, un segment et un point à la fraction ; chaque graduation
   *  se clique. */
  svgDroite(nombreUnites, n, denominateur, k, cls) {
    let dessin = "";
    const longueur = 860,
      x = valeur => 30 + (valeur / nombreUnites) * longueur,
      ordonnee = 55;
    dessin += `<line x1="20" y1="${ordonnee}" x2="${longueur + 45}" y2="${ordonnee}" class="droiteLigne"/>`;
    for (let graduation = 0; graduation <= nombreUnites * denominateur; graduation++) {
      const ent = graduation % denominateur === 0;
      dessin +=
        `<line x1="${x(graduation / denominateur)}" y1="${ordonnee - (ent ? 18 : 11)}" ` +
        `x2="${x(graduation / denominateur)}" y2="${ordonnee + (ent ? 18 : 11)}" ` +
        `class="traitGraduation${ent ? " traitFort" : ""}"/>
            <rect x="${x(graduation / denominateur) - longueur / nombreUnites / denominateur / 2}" ` +
        `y="${ordonnee - 40}" width="${longueur / nombreUnites / denominateur}" height="80" class="drHit" ` +
        `data-k="${k}" data-fraction-part-numero="${graduation - 1}"/>`;
      if (ent)
        dessin += `<text x="${x(graduation / denominateur)}" y="${ordonnee + 45}" class="droiteNombre" style="font-size:24px">${graduation / denominateur}</text>`;
    }
    if (n > 0)
      dessin +=
        `<line x1="${x(0)}" y1="${ordonnee}" x2="${x(n / denominateur)}" y2="${ordonnee}" class="frSeg ${cls}"/>` +
        `<circle cx="${x(n / denominateur)}" cy="${ordonnee}" r="10" class="fractionPoint ${cls}"/>`;
    return `<svg class="frSvg" viewBox="0 0 ${longueur + 60} 110">${dessin}</svg>`;
  },
  /* le signe < > = entre les deux fractions, ou le bouton qui le révèle */
  comparaisonHtml(preferences) {
    const produitGauche = preferences.num * preferences.den2,
      produitDroit = preferences.num2 * preferences.den,
      signe = signeEntre(produitGauche, produitDroit);
    return `<div class="frCmpR">${
      preferences.signe
        ? `<span class="fractionBarre fractionPremiere"><b>${preferences.num}</b><i></i>` +
          `<b>${preferences.den}</b></span><span class="fractionSigne">${signe}</span>` +
          `<span class="fractionBarre fractionSeconde"><b>${preferences.num2}</b><i></i>` +
          `<b>${preferences.den2}</b></span>`
        : `<button class="btn actionPrincipale" id="frVoir">Comparer : &lt;, &gt; ou = ?</button>`
    }</div>`;
  },
};

declarerOutils({
  id: "fractions",
  rang: 80,
  nom: "Fractions",
  icone: "fraction",
  desc: "Bandes, disques, droite, comparer",
  ouvrir: () => Fractions.ouvrir(),
});

export { fractionLettres };
