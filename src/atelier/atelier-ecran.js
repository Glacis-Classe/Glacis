/* Atelier, écran : la barre du haut, les volets, les pages et le ruban de mise en forme.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/ (temps, icones, vues) et texte-riche.js.
   Données : rien ne s'enregistre ici ; l'écran se redessine d'après Atelier.doc (et le zoom, la page et l'élément choisis).
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.monter construit l'écran une seule fois, à la première
     ouverture ; un ResizeObserver redessine la page quand la scène change de
     taille (tant que le zoom est automatique). */
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { svg } from "../coeur/icones.js";
import { $, esc, html } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";

/* quand un bouton du ruban est grisé : [les boutons concernés, quand ils sont grisés] ; la première règle qui
   concerne le bouton s'applique (les autres boutons ne sont jamais grisés quand un élément est choisi) */
const BOUTONS_GRISES = [
  [k => ["police", "gras", "italique", "souligne"].includes(k), (e, etat) => !etat.estTexte && !etat.avecMots],
  [k => ["surlignage", "lh", "num", "al-justifie"].includes(k), (e, etat) => !etat.estTexte],
  [k => ["pt", "plus", "moins"].includes(k), (e, etat) => !etat.estTexte && e.taille === undefined],
  [k => k === "couleur", (e, etat) => !etat.estTexte && !etat.avecMots && e.couleur === undefined],
  [k => k.startsWith("al-"), (e, etat) => !etat.estTexte && !etat.tab],
  [k => k === "fond" || k.startsWith("po-"), (e, etat) => !etat.estCases],
  [k => /^[lc][+-]$/.test(k), (e, etat) => !etat.tab],
];

/* les fonds ou alignements des cases ({ "rangée,colonne": valeur }) après l'ajout (plus) ou le retrait de la ligne
   (axe 0) ou de la colonne (axe 1) n° i : les numéros suivants se décalent ; rien s'il ne reste aucune case */
function casesDecalees(table, axe, i, plus) {
  if (!table) return table;
  const resultat = {};
  for (const [k, valeur] of Object.entries(table)) {
    const x = k.split(",").map(Number);
    if (!plus && x[axe] === i) continue;
    if (x[axe] >= i) x[axe] += plus ? 1 : -1;
    resultat[x.join()] = valeur;
  }
  return Object.keys(resultat).length ? resultat : undefined;
}

Atelier.declarerPartie({
  /* ---------- l'écran ---------- */
  monter() {
    if (Atelier.monte) return;
    Atelier.monte = true;
    // l'écran : la barre du haut, le ruban, le volet « Insérer », la page et ses vignettes, le volet des réglages
    $("#vAtelier").innerHTML = html`<div class="atBarre">
        <span class="boutonsSegmentes" id="atFormats" role="group" aria-label="Format de la fiche"></span>
        <button type="button" class="btn" id="atGrille"
          title="Socle en grille : tout se cale sur des carreaux de 8 mm (au demi-carreau près) ; la grille ne s'imprime pas">${html.brut(svg("grille"))} Grille</button>
        <input class="atNom champBrut" id="atelierNomFiche" aria-label="Nom de la fiche" placeholder="Nom de la fiche"><button
          type="button" class="btn" id="atEnreg"
          title="Garder cette fiche dans « Mes fiches » : elle reste modifiable">${html.brut(svg("enregistrer"))} Enregistrer</button><span class="atEtat" id="atEtat"></span>
        <button type="button" class="btn" id="atFiches"
          title="Mes fiches enregistrées et la banque de fiches">${html.brut(svg("dossier"))} Fiches</button>
        <span class="atEspace"></span>
        <span class="atHisto" role="group" aria-label="Annuler, rétablir"><button type="button" class="btnIc" id="atAnnuler"
          title="Annuler (Ctrl+Z)" aria-label="Annuler" disabled>${html.brut(svg("annuler"))}</button><button type="button" class="btnIc"
          id="atRetablir" title="Rétablir (Ctrl+Y)" aria-label="Rétablir" disabled>${html.brut(svg("retablir"))}</button></span>
        <button type="button" class="btnIc" id="atelierZoomMoins" title="Réduire" aria-label="Réduire">${html.brut(svg("zoomMoins"))}</button><span
          class="atZoom" id="atelierZoomValeur">100 %</span><button type="button" class="btnIc" id="atelierZoomPlus" title="Agrandir"
          aria-label="Agrandir">${html.brut(svg("zoomPlus"))}</button>
        <button type="button" class="btnIc" id="atAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${html.brut(svg("aide"))}</button>
        <button type="button" class="btn actionPrincipale" id="atImprimer">${html.brut(svg("imprimer"))} Imprimer · PDF</button></div>
      ${html.brut(Atelier.rubanHtml())}
      <div class="atCorps">
        <div class="atVolet"><h3>Insérer</h3><div class="atBoite" id="atBoite"></div><h3>Petites icônes</h3><div class="atIcos" id="atIcos"></div>
          <input type="file" id="atFichier" accept="image/*" hidden></div>
        <div class="atMilieu"><div class="atScene" id="atScene"><div class="atCale" id="atCale"><div class="atelierPage" id="atPage"></div></div></div>
          <div class="atPages"><div class="atVigs" id="atVigs"></div><button type="button" class="btnIc" id="atPgPlus"
            title="Ajouter une page après celle-ci" aria-label="Ajouter une page">${html.brut(svg("ajouter"))}</button><span class="atEspace"></span>
            <button type="button" class="btnIc" id="atelierPageAvancer" title="Avancer cette page" aria-label="Avancer cette page">${html.brut(svg("precedent"))}</button><button
            type="button" class="btnIc" id="atelierPageReculer" title="Reculer cette page" aria-label="Reculer cette page">${html.brut(svg("suivant"))}</button>
            <button type="button" class="btnIc" id="atPgDup" title="Dupliquer cette page" aria-label="Dupliquer cette page">${html.brut(svg("dupliquer"))}</button><button
            type="button" class="btn" id="atPgSup" title="Supprimer cette page">Supprimer</button></div></div>
        <div class="atVolet" id="atProps"></div></div>`;
    // puis les tuiles à insérer et les gestes de chaque partie
    Atelier.remplirPalettes();
    Atelier.brancherBarre();
    Atelier.brancherGestes();
    Atelier.brancherDepot();
    Atelier.brancherRuban();
    Atelier.suivreScene();
  },

  /* les tuiles d'éléments et les petites icônes du volet « Insérer » */
  remplirPalettes() {
    Atelier.dansAtelier("#atBoite").innerHTML = html`${Object.entries(Atelier.TYPES)
      .filter(([cle]) => cle !== "icone")
      .map(
        ([cle, typeInfo]) =>
          html`<button type="button" class="atTuile" data-t="${cle}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
            stroke-linecap="round" stroke-linejoin="round">${html.brut(Atelier.APERCU[cle])}</svg>${typeInfo.nom}</button>`
      )}`;
    Atelier.dansAtelier("#atIcos").innerHTML = html`${Object.keys(Atelier.ICO).map(cle => {
      const icoHtml = Atelier.ico(cle, "currentColor");
      return html`<button type="button" data-i="${cle}" title="${Atelier.ICONOM[cle]}" aria-label="${Atelier.ICONOM[cle]}">${html.brut(icoHtml)}</button>`;
    })}`;
    Atelier.palette(Atelier.dansAtelier("#atBoite"), "data-t", bouton => [bouton.dataset.t, {}]);
    Atelier.palette(Atelier.dansAtelier("#atIcos"), "data-i", bouton => ["icone", { i: bouton.dataset.i }]);
  },

  /* la barre du haut, les vignettes et les boutons de pages : format, grille, nom, enregistrer, zoom, pages */
  brancherBarre() {
    // choix d'un fichier image : il est posé à l'endroit mémorisé dans Atelier.ouImage
    Atelier.dansAtelier("#atFichier").onchange = evenement => {
      const fichier = evenement.target.files?.[0];
      if (fichier) Atelier.ajouterImage(fichier, Atelier.ouImage);
    };
    // format de la page, grille de fond, banque de fiches et enregistrement
    Atelier.dansAtelier("#atFormats").onclick = evenement => {
      const bouton = evenement.target.closest("[data-f]");
      if (bouton && bouton.dataset.f !== Atelier.doc.format) Atelier.changerFormat(bouton.dataset.f);
    };
    Atelier.dansAtelier("#atGrille").onclick = () => {
      Atelier.doc.grille = !Atelier.doc.grille;
      Atelier.dessiner();
    };
    Atelier.dansAtelier("#atFiches").onclick = () =>
      Atelier.ouvrirFiches(Atelier.fiches().length ? "miennes" : "banque");
    Atelier.dansAtelier("#atEnreg").onclick = () => Atelier.enregistrer();
    // le nom de la fiche suit la frappe ; la touche Entrée l'enregistre
    Atelier.dansAtelier("#atelierNomFiche").oninput = evenement => {
      Atelier.doc.nom = evenement.target.value;
      Atelier.majEtat();
      Atelier.garder();
    };
    Atelier.dansAtelier("#atelierNomFiche").onkeydown = evenement => {
      if (evenement.key === "Enter") {
        evenement.target.blur();
        Atelier.enregistrer();
      }
      evenement.stopPropagation();
    };
    // impression, annuler / rétablir et aide
    Atelier.dansAtelier("#atImprimer").onclick = Atelier.ouvrirImpression;
    Atelier.dansAtelier("#atAnnuler").onclick = () => Atelier.annuler();
    Atelier.dansAtelier("#atRetablir").onclick = () => Atelier.retablir();
    Atelier.dansAtelier("#atAide").onclick = () => Atelier.basculerAide();
    // zoom : pas de 15 %, entre 30 % et 300 %
    Atelier.dansAtelier("#atelierZoomPlus").onclick = () => {
      Atelier.zoom = Math.min(3, +Atelier.dansAtelier("#atPage").dataset.k + 0.15);
      Atelier.dessiner();
    };
    Atelier.dansAtelier("#atelierZoomMoins").onclick = () => {
      Atelier.zoom = Math.max(0.3, +Atelier.dansAtelier("#atPage").dataset.k - 0.15);
      Atelier.dessiner();
    };
    // les vignettes et les boutons des pages : aller à, ajouter, dupliquer, supprimer (jamais la dernière), déplacer
    Atelier.dansAtelier("#atVigs").onclick = evenement => {
      const bouton = evenement.target.closest("[data-p]");
      if (bouton) Atelier.aller(+bouton.dataset.p);
    };
    Atelier.dansAtelier("#atPgPlus").onclick = () => {
      Atelier.doc.pages.splice(Atelier.cur + 1, 0, { elements: [] });
      Atelier.aller(Atelier.cur + 1);
    };
    Atelier.dansAtelier("#atPgDup").onclick = () => {
      // chaque élément copié reçoit un nouvel identifiant, et les éléments attachés suivent la copie de leur consigne
      const copie = structuredClone(Atelier.P()),
        ids = {};
      for (const e of copie.elements) {
        ids[e.id] = "e" + Atelier.compteur++;
        e.id = ids[e.id];
      }
      for (const e of copie.elements) if (e.attache) e.attache = ids[e.attache];
      Atelier.doc.pages.splice(Atelier.cur + 1, 0, copie);
      Atelier.aller(Atelier.cur + 1);
    };
    Atelier.dansAtelier("#atPgSup").onclick = () => {
      if (Atelier.doc.pages.length < 2) return;
      Atelier.doc.pages.splice(Atelier.cur, 1);
      Atelier.aller(Math.min(Atelier.cur, Atelier.doc.pages.length - 1));
    };
    Atelier.dansAtelier("#atelierPageAvancer").onclick = () => Atelier.deplacerPage(-1);
    Atelier.dansAtelier("#atelierPageReculer").onclick = () => Atelier.deplacerPage(1);
  },

  /* la page suit la taille de la scène : redessinée à l'image suivante, et seulement si la scène a vraiment changé
       (redessiner pendant la notification relançait l'observateur : « ResizeObserver loop… » dans le journal) */
  suivreScene() {
    let tScene = "",
      attente = 0;
    new ResizeObserver(() => {
      if (attente) return;
      attente = requestAnimationFrame(() => {
        attente = 0;
        const scene = Atelier.dansAtelier("#atScene"),
          tailleScene = scene.clientWidth + "×" + scene.clientHeight;
        if (tailleScene === tScene) return;
        tScene = tailleScene;
        if (!Atelier.zoom && vue === "atelier") Atelier.dessiner();
      });
    }).observe(Atelier.dansAtelier("#atScene"));
  },

  /** Va à une page de la fiche. */
  aller: i => {
    Atelier.validerTexte();
    Atelier.validerLigne();
    Atelier.cur = Math.max(0, Math.min(Atelier.doc.pages.length - 1, i));
    Atelier.elementChoisi = null;
    Atelier.dessiner();
  },

  /** Déplace la page courante d'un cran. */
  deplacerPage: sens => {
    const j = Atelier.cur + sens;
    if (j < 0 || j >= Atelier.doc.pages.length) return;
    [Atelier.doc.pages[Atelier.cur], Atelier.doc.pages[j]] = [Atelier.doc.pages[j], Atelier.doc.pages[Atelier.cur]];
    Atelier.aller(j);
  },

  /** Change le format de la fiche (A4, A5…) et replace les éléments. */
  changerFormat(fmt) {
    const ancienSocle = Atelier.socle(),
      pageGardee = Atelier.cur;
    Atelier.doc.format = fmt;
    const socle = Atelier.socle();
    Atelier.zoom = 0;
    Atelier.doc.pages.forEach((page, i) => {
      Atelier.cur = i;
      for (const e of page.elements) {
        e.x = Atelier.cran(socle.x + (e.x - ancienSocle.x), socle.x);
        e.y = Atelier.cran(socle.y + (e.y - ancienSocle.y), socle.y);
        if (e.x + e.w > socle.x + socle.W + 4) e.w = Math.max(8, socle.x + socle.W - e.x);
        Atelier.ajuster(e);
      }
    });
    Atelier.cur = pageGardee;
    Atelier.dessiner();
  },

  /** Dessine la page courante. */
  dessinerPage() {
    const pageVue = Atelier.dansAtelier("#atPage");
    if (Atelier.edition) {
      const x = Atelier.posEdition();
      if (x) Object.assign(Atelier.edition, x);
    }
    Atelier.suivre();
    pageVue.innerHTML = html.brut(Atelier.pageHtml(Atelier.P(), true));
    const attache = Atelier.elt(Atelier.elementChoisi)?.attache;
    if (attache) $(`.atelierElement[data-id="${attache}"]`, pageVue)?.classList.add("aimant");
    /* un texte en cours d'écriture le reste (réglé depuis le ruban ou les réglages) : rien de ce qui est écrit ne se perd */
    if (Atelier.edition) {
      const e = Atelier.elt(Atelier.edition.id);
      if (e && Atelier.elementChoisi === e.id) Atelier.ecrire(e, Atelier.edition.debut, Atelier.edition.fin);
      else Atelier.edition = null;
    }
  },

  /** Dessine tout l'écran de l'Atelier. */
  dessiner() {
    if (!Atelier.monte) return;
    // zoom automatique : la page tient dans la scène (marge de 40 px) tant que l'utilisateur n'a pas choisi son zoom
    const format = Atelier.F(),
      pageVue = Atelier.dansAtelier("#atPage"),
      scene = Atelier.dansAtelier("#atScene"),
      socle = Atelier.socle();
    const auto = Math.min(
        (scene.clientWidth - 40) / (format.w * Atelier.PX),
        (scene.clientHeight - 40) / (format.h * Atelier.PX)
      ),
      k = Atelier.zoom || Math.max(0.3, auto || 0.3);
    // la page garde sa taille réelle en mm, mise à l'échelle par le zoom ; la cale prend la taille vue à l'écran
    pageVue.style.width = format.w + "mm";
    pageVue.style.height = format.h + "mm";
    pageVue.style.transform = `scale(${k})`;
    pageVue.dataset.k = k;
    pageVue.classList.toggle("grille", !!Atelier.doc.grille);
    // les carreaux de la grille sont centrés dans la page (le socle) : le fond est décalé pour coïncider
    pageVue.style.backgroundPosition = `${socle.x - 4}mm ${socle.y - 4}mm`;
    Atelier.dansAtelier("#atCale").style.width = format.w * Atelier.PX * k + "px";
    Atelier.dansAtelier("#atCale").style.height = format.h * Atelier.PX * k + "px";
    Atelier.dansAtelier("#atelierZoomValeur").textContent = Math.round(k * 100) + " %";
    // d'abord la page, puis les boutons de format et de grille, puis les vignettes des pages
    Atelier.dessinerPage();
    Atelier.dansAtelier("#atFormats").innerHTML = html`${Object.entries(Atelier.FORMATS).map(
      ([cle, format]) =>
        html`<button type="button" class="btn${cle === Atelier.doc.format ? " on" : ""}" data-f="${cle}">${format.nom}</button>`
    )}`;
    Atelier.dansAtelier("#atGrille").classList.toggle("on", !!Atelier.doc.grille);
    Atelier.dansAtelier("#atGrille").setAttribute("aria-pressed", String(!!Atelier.doc.grille));
    Atelier.dansAtelier("#atVigs").innerHTML = html`${Atelier.doc.pages.map((page, i) => {
      const miniHtml = Atelier.mini(page, Atelier.doc.format, 46);
      return html`<button type="button" class="atVig${i === Atelier.cur ? " on" : ""}" data-p="${i}" title="Page ${i + 1}">${html.brut(miniHtml)}${i + 1}</button>`;
    })}`;
    Atelier.dansAtelier("#atelierPageAvancer").disabled = Atelier.cur === 0;
    Atelier.dansAtelier("#atelierPageReculer").disabled = Atelier.cur === Atelier.doc.pages.length - 1;
    Atelier.dansAtelier("#atPgSup").disabled = Atelier.doc.pages.length < 2;
    // la case active d'un tableau est oubliée quand l'élément choisi a changé ou a disparu
    if (Atelier.caseAct && (Atelier.caseAct.id !== Atelier.elementChoisi || !Atelier.elt(Atelier.elementChoisi)))
      Atelier.caseAct = null;
    // enfin les réglages, le ruban, l'état des boutons et la garde du brouillon
    Atelier.dessinerProps();
    Atelier.majRuban();
    Atelier.majEtat();
    Atelier.garder();
  },

  /* ---------- le ruban :
     Police, Paragraphe, Cases (tableau, opération) et Objet, au-dessus de la page ; un bouton n'ôte pas la sélection
     du texte en cours d'écriture : il met en forme les lettres choisies (ou le mot du curseur), sinon tout le texte ---------- */
  TAILLES: [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 60, 72],

  PAL: {
    couleur: [
      ["#111111", "Noir"],
      ["#596575", "Gris"],
      ["#2f4fa8", "Bleu"],
      ["#d23b3b", "Rouge"],
      ["#2a8f51", "Vert"],
      ["#e07a26", "Orange"],
      ["#7048c2", "Violet"],
      ["#8a5a2b", "Marron"],
      ["#c2185b", "Rose"],
    ],
    surlignage: [
      ["#fff3a3", "Jaune"],
      ["#d4f2d9", "Vert"],
      ["#dbe5fb", "Bleu"],
      ["#fbd9e1", "Rose"],
      ["#fde2c4", "Orange"],
      ["#e8dcfb", "Violet"],
      ["#e6e8ec", "Gris"],
      ["#e6ecf8", "Bleu des titres"],
    ],
  },

  dernier: { couleur: "#d23b3b", surlignage: "#fff3a3", fond: "#fff3a3" },

  portee: "case",

  RI: {
    gauche: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    centre: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    droite: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    justifie: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    fond: '<path d="M5 12.5L11.5 6l6 6-6.5 6.5a1.4 1.4 0 0 1-2 0l-4-4a1.4 1.4 0 0 1 0-2z"/><path d="M8.5 3.5l3 2.5M19.5 15.5s1.7 2 1.7 3.1a1.7 1.7 0 0 1-3.4 0c0-1.1 1.7-3.1 1.7-3.1z"/>',
    surligne: '<path d="M14.5 4.5l5 5-8 8H6.5v-5z"/><path d="M4 21h9"/>',
    fleche: '<path d="M7 10l5 5 5-5"/>',
    ligneAjouter: '<rect x="3.5" y="4" width="17" height="10" rx="1.5"/><path d="M3.5 9h17M12 17v4M10 19h4"/>',
    ligneRetirer: '<rect x="3.5" y="4" width="17" height="10" rx="1.5"/><path d="M3.5 9h17M10 19h4"/>',
    colonneAjouter: '<rect x="4" y="3.5" width="10" height="17" rx="1.5"/><path d="M9 3.5v17M17 12h4M19 10v4"/>',
    colonneRetirer: '<rect x="4" y="3.5" width="10" height="17" rx="1.5"/><path d="M9 3.5v17M17 12h4"/>',
    interligne: '<path d="M11 6h9M11 12h9M11 18h9M5.5 4.5v15M3.5 6.5l2-2 2 2M3.5 17.5l2 2 2-2"/>',
    "po-case":
      '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>' +
      '<path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>' +
      '<rect x="9.2" y="9.5" width="5.6" height="5" fill="currentColor" stroke="none"/>',
    "po-ligne":
      '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>' +
      '<path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>' +
      '<rect x="3.5" y="9.5" width="17" height="5" fill="currentColor" stroke="none"/>',
    "po-colonne":
      '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>' +
      '<path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>' +
      '<rect x="9.2" y="4.5" width="5.6" height="15" fill="currentColor" stroke="none"/>',
  },

  iconeRuban: k =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ` +
    `stroke-linejoin="round" aria-hidden="true">${Atelier.RI[k]}</svg>`,

  boutonRuban: (reglage, titre, corps, classe = "") =>
    `<button type="button" class="atelierReglageBouton${classe}" data-r="${reglage}" title="${esc(titre)}" aria-label="${esc(titre)}">${corps}</button>`,

  /** Un bouton du ruban et sa flèche qui ouvre le choix (couleur, surlignage, fond). */
  duo: (reglage, titre, corps) => {
    const bouton = Atelier.boutonRuban(reglage, titre, corps + `<i class="atBarreC" data-v="${reglage}"></i>`);
    const fleche =
      `<button type="button" class="atelierReglageBouton atelierReglageFleche" data-p="${reglage}" ` +
      `title="${esc(titre)} : choisir" aria-label="${esc(titre)} : choisir" aria-haspopup="true">` +
      `${Atelier.iconeRuban("fleche")}</button>`;
    return `<span class="atDuo">${bouton}${fleche}</span>`;
  },

  groupe: (nom, corps, plus = "") =>
    `<div class="atelierReglageGroupe"${plus}><div class="atGrL">${corps}</div><span class="atGrT">${esc(nom)}</span></div>`,

  /** Écrit le ruban des réglages de texte. */
  rubanHtml() {
    return `<div class="atRuban" id="atRuban" role="toolbar" aria-label="Mise en forme">
    ${Atelier.groupe(
      "Police",
      `<select data-r="police" aria-label="Police" title="Police"><option value="lecture">Script</option><option value="cursive">Cursive</option><option value="capitales">CAPITALES</option></select>
      <span class="atTaille">${Atelier.boutonRuban("moins", "Plus petit", "A<small>−</small>")}<input type="number" data-r="pt" min="6" max="96" step="1" aria-label="Taille ` +
        `en points" title="Taille en points">${Atelier.boutonRuban("plus", "Plus grand", "A<small>+</small>")}</span>
      ${Atelier.boutonsDeStyle()}
      ${Atelier.duo("couleur", "Couleur du texte", '<span class="atelierLettreCouleur">A</span>')}${Atelier.duo("surlignage", "Surligner", Atelier.iconeRuban("surligne"))}`
    )}
    ${Atelier.groupe(
      "Paragraphe",
      `${Atelier.boutonsDAlignement()}
      <span class="atIcR" title="Interligne">${Atelier.iconeRuban("interligne")}</span>` +
        `<select data-r="lh" aria-label="Interligne" title="Interligne">${Atelier.optionsDInterligne()}</select>
      <label class="atNumR" title="Numéro de la consigne (0 : sans numéro)">N°<input type="number" data-r="num" min="0" max="20" step="1" aria-label="Numéro de la consigne"></label>`
    )}
    ${Atelier.groupe(
      "Cases",
      `${[
        ["case", "La case touchée"],
        ["ligne", "Toute sa ligne"],
        ["colonne", "Toute sa colonne"],
      ]
        .map(([valeur, libelle]) => Atelier.boutonRuban("po-" + valeur, libelle, Atelier.iconeRuban("po-" + valeur)))
        .join("")}${Atelier.duo("fond", "Couleur de fond", Atelier.iconeRuban("fond"))}` +
        `<span class="atGrIn" data-grille-atelier="tab">${Atelier.boutonsDuTableau()}</span>`,
      ' data-grille-atelier="cases"'
    )}
    ${Atelier.groupe("Objet", Atelier.boutonsDeLObjet())}</div>`;
  },
  /** Ruban : gras, italique, souligné. */
  boutonsDeStyle: () =>
    Atelier.boutonRuban("gras", "Gras (Ctrl + B)", "<b>G</b>") +
    Atelier.boutonRuban("italique", "Italique (Ctrl + I)", "<i>I</i>") +
    Atelier.boutonRuban("souligne", "Souligné (Ctrl + U)", "<u>S</u>"),
  /** Ruban : les quatre alignements du paragraphe. */
  boutonsDAlignement() {
    const titres = { gauche: "Aligner à gauche", centre: "Centrer", droite: "Aligner à droite", justifie: "Justifier" };
    return Object.entries(titres)
      .map(([alignement, titre]) => Atelier.boutonRuban("al-" + alignement, titre, Atelier.iconeRuban(alignement)))
      .join("");
  },
  /** Ruban : les interlignes proposés. */
  optionsDInterligne: () =>
    Atelier.INTERLIGNES.map(([valeur, libelle]) => `<option value="${valeur}">${esc(libelle)}</option>`).join(""),
  /** Ruban : insérer ou supprimer une ligne ou une colonne du tableau. */
  boutonsDuTableau: () =>
    Atelier.boutonRuban("l+", "Insérer une ligne", Atelier.iconeRuban("ligneAjouter")) +
    Atelier.boutonRuban("l-", "Supprimer la ligne", Atelier.iconeRuban("ligneRetirer")) +
    Atelier.boutonRuban("c+", "Insérer une colonne", Atelier.iconeRuban("colonneAjouter")) +
    Atelier.boutonRuban("c-", "Supprimer la colonne", Atelier.iconeRuban("colonneRetirer")),
  /** Ruban : dupliquer, mettre devant, supprimer l'objet choisi. */
  boutonsDeLObjet: () =>
    Atelier.boutonRuban("dup", "Dupliquer", svg("dupliquer")) +
    Atelier.boutonRuban("devant", "Mettre devant", svg("haut")) +
    Atelier.boutonRuban("suppr", "Supprimer", svg("corbeille")),

  /* la zone mise en forme : la sélection du texte en cours d'écriture (le mot du curseur), sinon tout le texte */
  zone(e) {
    if (Atelier.edition?.id !== e.id) return { debut: 0, fin: e.texte.length, tout: true };
    const x = Atelier.posEdition();
    if (x) Object.assign(Atelier.edition, x);
    let { debut: debut, fin: fin } = Atelier.edition;
    if (debut === fin) [debut, fin] = TexteRiche.mot(e.texte, debut);
    return { debut: debut, fin: fin, tout: false };
  },

  /* une forme (gras, couleur, taille…) : bascule si aucune valeur n'est donnée ; null : la forme de tout le texte */
  formater(k, valeur) {
    const e = Atelier.elt(Atelier.elementChoisi);
    if (!e) return;
    Atelier.fermerPalette();
    if (!Atelier.estTexte(e)) {
      if (!Atelier.formerSansTexte(e, k, valeur)) return;
      Atelier.ajuster(e);
      return Atelier.dessiner();
    }
    const zone = Atelier.zone(e);
    if (zone.debut === zone.fin && !zone.tout) return Atelier.majRuban();
    if (valeur === undefined) valeur = !TexteRiche.valeur(e, zone.debut, zone.fin, k);
    if (!e.texte.length) TexteRiche.poserBase(e, k, valeur ?? TexteRiche.base({}, k));
    else Atelier.formerLaZone(e, zone, k, valeur);
    Atelier.ajuster(e);
    Atelier.dessiner();
  },
  /** Applique une forme à la zone d'un texte ; « null » sur tout le texte rend la couleur et la police d'origine. */
  formerLaZone(e, zone, k, valeur) {
    TexteRiche.ranger(e, TexteRiche.appliquer(e, zone.debut, zone.fin, k, valeur));
    if (zone.tout && valeur === null && k === "couleur") e.couleur = "#111111";
    if (zone.tout && valeur === null && k === "police") delete e.police;
  },

  /** Met en forme un élément qui n'est pas un texte (tableau, étiquettes…) : couleur, taille, gras, italique,
   *  souligné ou police de tous ses mots. Rend faux si cette forme ne le concerne pas. */
  formerSansTexte(e, k, valeur) {
    const cle = { gras: "gras", italique: "italique", souligne: "souligne" }[k];
    if (k === "couleur" && (e.couleur !== undefined || Atelier.aMots(e))) e.couleur = valeur || "#111111";
    else if (k === "taille" && e.taille !== undefined) e.taille = valeur;
    else if (cle && Atelier.aMots(e)) e[cle] = valeur === undefined ? !e[cle] : !!valeur;
    else if (k === "police" && Atelier.aMots(e)) {
      if (valeur && valeur !== "lecture") e.police = valeur;
      else delete e.police;
    } else return false;
    return true;
  },

  /** Aligne le texte choisi. */
  aligner(alignement) {
    const e = Atelier.elt(Atelier.elementChoisi);
    let ouverte = false;
    if (!e) return;
    if (Atelier.estTexte(e)) {
      if (alignement === "gauche") delete e.alignement;
      else e.alignement = alignement;
    } else if (e.type === "tableau") {
      const valeur = alignement === "justifie" ? "gauche" : alignement;
      if (Atelier.caseAct?.id === e.id) {
        ouverte = Atelier.saisieOuverte();
        Atelier.validerLigne();
        Atelier.pourCases(e, (rangee, colonne) => {
          e.als ||= {};
          e.als[rangee + "," + colonne] = valeur;
        });
      } else {
        e.aligne = valeur;
        delete e.als;
      }
    } else return;
    Atelier.dessiner();
    if (ouverte) Atelier.reprendreCase(e);
  },

  /* la case touchée, sa ligne ou sa colonne (selon le choix du menu « Fond ») */
  pourCases(e, fonction) {
    const caseActive = Atelier.caseAct,
      pose = e.type === "operation" ? Atelier.poseOp(e) : null,
      nombreRangees = pose ? pose.rows : e.lignes,
      nombreColonnes = pose ? pose.cols : e.colonnes,
      premiereColonne = pose ? pose.de : 0;
    if (Atelier.portee === "ligne")
      for (let colonne = premiereColonne; colonne < nombreColonnes; colonne++) fonction(caseActive.rangee, colonne);
    else if (Atelier.portee === "colonne")
      for (let rangee = 0; rangee < nombreRangees; rangee++) fonction(rangee, caseActive.colonne);
    else fonction(caseActive.rangee, caseActive.colonne);
  },

  /** Remplit de couleur les cases choisies. */
  remplir(valeur) {
    const e = Atelier.elt(Atelier.elementChoisi);
    Atelier.fermerPalette();
    if (!e || !["tableau", "operation"].includes(e.type)) return;
    if (Atelier.caseAct?.id !== e.id)
      Atelier.caseAct = { id: e.id, rangee: 0, colonne: e.type === "operation" ? Atelier.poseOp(e).de : 0 };
    const ouverte = Atelier.saisieOuverte();
    Atelier.validerLigne();
    e.fonds ||= {};
    Atelier.pourCases(e, (rangee, colonne) => {
      if (valeur) e.fonds[rangee + "," + colonne] = valeur;
      else delete e.fonds[rangee + "," + colonne];
    });
    if (!Object.keys(e.fonds).length) delete e.fonds;
    Atelier.dessiner();
    if (ouverte) Atelier.reprendreCase(e);
  },

  /* après un réglage, l'écriture d'une case de tableau reprend là où elle était */
  saisieOuverte: () => !!$(".atSaisieC", Atelier.dansAtelier("#atPage")),
  reprendreCase: e => {
    if (e.type === "tableau" && Atelier.caseAct?.id === e.id)
      Atelier.ecrireCase(e, Atelier.caseAct.rangee, Atelier.caseAct.colonne);
  },

  /* les fonds de cases et les alignements suivent la ligne (axe 0) ou la colonne (axe 1) ajoutée ou retirée */
  decalerLesFonds(e, axe, i, plus) {
    for (const cle of ["fonds", "als"]) {
      const decalee = casesDecalees(e[cle], axe, i, plus);
      if (decalee) e[cle] = decalee;
      else delete e[cle];
    }
  },
  /* la rangée (ligne) ou la colonne de la case touchée du tableau */
  positionTouchee(ligne) {
    return ligne ? Atelier.caseAct.rangee : Atelier.caseAct.colonne;
  },
  /* insérer ou supprimer une ligne ou une colonne d'un tableau, à la case touchée (sinon à la fin) */
  rangee(e, sens, plus) {
    if (e.type !== "tableau") return;
    Atelier.validerLigne();
    const ligne = sens === "l",
      nombre = ligne ? e.lignes : e.colonnes,
      maximum = ligne ? 20 : 10;
    if (plus ? nombre >= maximum : nombre < 2) return; // de 1 à 20 lignes, de 1 à 10 colonnes
    const caseTouchee = Atelier.caseAct?.id === e.id,
      ici = caseTouchee ? Atelier.positionTouchee(ligne) : nombre - 1,
      i = plus ? ici + 1 : ici;
    e.cases ||= [];
    if (ligne) Atelier.changerDeLignes(e, i, plus);
    else Atelier.changerDeColonnes(e, i, plus);
    Atelier.decalerLesFonds(e, ligne ? 0 : 1, i, plus);
    if (caseTouchee) Atelier.garderLaCaseTouchee(e, sens, i);
    Atelier.ajuster(e);
    Atelier.dessiner();
  },
  /** La taille de texte suivante (plus grande) ou précédente dans la liste des tailles, depuis celle de la zone
   *  choisie (texte) ou de l'élément. */
  tailleVoisine(e, plusGrande) {
    let valeurAvant = +e.taille || 12;
    if (Atelier.estTexte(e)) {
      const zone = Atelier.zone(e);
      valeurAvant = TexteRiche.valeur(e, zone.debut, zone.fin, "taille") ?? e.taille;
    }
    if (plusGrande) return Atelier.TAILLES.find(taille => taille > valeurAvant) ?? 96;
    return [...Atelier.TAILLES].reverse().find(taille => taille < valeurAvant) ?? 6;
  },
  /** La case touchée reste sur la ligne ou la colonne n° i, dans les bornes du tableau. */
  garderLaCaseTouchee(e, sens, i) {
    if (sens === "l") Atelier.caseAct.rangee = Atelier.bornes(i, 0, e.lignes - 1);
    else Atelier.caseAct.colonne = Atelier.bornes(i, 0, e.colonnes - 1);
  },
  /** Insère (plus) ou retire la ligne i d'un tableau ; sa hauteur suit, chaque ligne garde la sienne. */
  changerDeLignes(e, i, plus) {
    while (e.cases.length < i) e.cases.push([]);
    if (plus) e.cases.splice(i, 0, []);
    else e.cases.splice(i, 1);
    const hauteurLigne = e.h / e.lignes;
    e.lignes += plus ? 1 : -1;
    e.h = hauteurLigne * e.lignes;
  },
  /** Insère (plus) ou retire la colonne i d'un tableau. */
  changerDeColonnes(e, i, plus) {
    for (const ligne of e.cases) {
      if (!ligne) continue;
      while (ligne.length < i) ligne.push("");
      if (plus) ligne.splice(i, 0, "");
      else ligne.splice(i, 1);
    }
    e.colonnes += plus ? 1 : -1;
  },

  /* le menu des couleurs, sous son bouton */
  fermerPalette() {
    $("#atelierPalette")?.remove();
    removeEventListener("pointerdown", Atelier.dehors, true);
  },

  dehors: evenement => {
    if (!evenement.target.closest("#atelierPalette, [data-p]")) Atelier.fermerPalette();
  },

  /** Ouvre la palette de couleurs sous un bouton. */
  ouvrirPalette(bouton, sorte) {
    const deja = $("#atelierPalette")?.dataset.p === sorte;
    Atelier.fermerPalette();
    if (deja) return;
    const palette = document.createElement("div"),
      rect = bouton.getBoundingClientRect(),
      teintes = sorte === "couleur" ? Atelier.PAL.couleur : Atelier.PAL.surlignage;
    palette.className = "atPal";
    palette.id = "atelierPalette";
    palette.dataset.p = sorte;
    palette.setAttribute("role", "menu");
    const pastilles = teintes.map(
      ([teinte, nom]) =>
        html`<button type="button" data-v="${teinte}" style="background:${teinte}" title="${nom}" aria-label="${nom}"></button>`
    );
    const sansCouleur = { couleur: "Automatique (noir)", surlignage: "Sans surlignage" }[sorte] || "Sans couleur";
    palette.innerHTML = html`<div class="atPalC">${pastilles}</div>
      <button type="button" class="btn atPalAucun" data-v="">${sansCouleur}</button>`;
    palette.style.left = Math.min(rect.left, innerWidth - 260) + "px";
    palette.style.top = rect.bottom + 4 + "px";
    palette.addEventListener("pointerdown", evenement => evenement.preventDefault());
    palette.onclick = evenement => {
      const x = evenement.target.closest("button");
      if (!x) return;
      const valeur = x.dataset.v || null;
      if (valeur) Atelier.dernier[sorte] = valeur;
      Atelier.majRuban();
      if (sorte === "fond") Atelier.remplir(valeur);
      else Atelier.formater(sorte, valeur);
    };
    $("#vAtelier").append(palette);
    addEventListener("pointerdown", Atelier.dehors, true);
  },

  /** Branche les boutons du ruban. */
  brancherRuban() {
    const ruban = Atelier.dansAtelier("#atRuban");
    /* un bouton du ruban ne prend pas le curseur : la sélection du texte reste */
    ruban.addEventListener("pointerdown", evenement => {
      if (!evenement.target.closest("button")) return;
      evenement.preventDefault();
      /* un réglage en cours de frappe dans le volet de droite est gardé avant (sinon le redessin l'effacerait) */
      const actif = /** @type {HTMLElement | null} */ (document.activeElement);
      if (actif?.closest?.("#atProps") && actif.matches("input, textarea")) actif.blur();
    });
    ruban.addEventListener("keydown", evenement => evenement.stopPropagation());
    /* le ruban suit la sélection dans le texte en cours d'écriture (gras allumé sur des lettres en gras…) */
    document.addEventListener("selectionchange", () => {
      if (!Atelier.edition || vue !== "atelier") return;
      const x = Atelier.posEdition();
      if (x) {
        Object.assign(Atelier.edition, x);
        Atelier.majRuban();
      }
    });
    ruban.addEventListener("click", evenement => {
      const bouton = evenement.target.closest("button");
      if (!bouton || bouton.disabled) return;
      const e = Atelier.elt(Atelier.elementChoisi);
      if (bouton.dataset.p) return Atelier.ouvrirPalette(bouton, bouton.dataset.p);
      const k = bouton.dataset.r;
      if (k && e) Atelier.boutonDuRuban(k, e);
    });
    ruban.addEventListener("change", evenement => Atelier.champDuRuban(evenement.target));
  },
  /** Un bouton du ruban : forme, taille, alignement, portée, fond, lignes et colonnes, ou geste sur l'objet. */
  boutonDuRuban(k, e) {
    if (["gras", "italique", "souligne"].includes(k)) return Atelier.formater(k);
    if (k === "couleur" || k === "surlignage") return Atelier.formater(k, Atelier.dernier[k]);
    if (k === "plus" || k === "moins") return Atelier.formater("taille", Atelier.tailleVoisine(e, k === "plus"));
    if (k.startsWith("al-")) return Atelier.aligner(k.slice(3));
    if (k.startsWith("po-")) {
      Atelier.portee = k.slice(3);
      return Atelier.dessiner();
    }
    if (k === "fond") return Atelier.remplir(Atelier.dernier.fond);
    if (/^[lc][+-]$/.test(k)) return Atelier.rangee(e, k[0], k[1] === "+");
    Atelier.objet(k);
  },
  /** Un champ du ruban : police, taille en points, interligne, numéro de la consigne. */
  champDuRuban(i) {
    const k = i.dataset.r,
      e = Atelier.elt(Atelier.elementChoisi);
    if (!k || !e) return;
    if (k === "police") return Atelier.formater("police", i.value);
    if (k === "pt") {
      const valeur = Atelier.bornes(Math.round(+i.value || 0), 6, 96);
      return Atelier.formater("taille", valeur);
    }
    if (k === "lh" && Atelier.estTexte(e)) {
      e.interligne = +i.value;
      Atelier.ajuster(e);
      return Atelier.dessiner();
    }
    if (k === "num" && Atelier.estTexte(e)) {
      e.numero = Atelier.bornes(Math.round(+i.value || 0), 0, 20);
      return Atelier.dessiner();
    }
  },

  /* l'état du ruban suit l'élément choisi et la sélection du texte */
  majRuban() {
    const ruban = Atelier.monte && Atelier.dansAtelier("#atRuban");
    if (!ruban) return;
    const e = Atelier.elt(Atelier.elementChoisi),
      etat = Atelier.etatDuRuban(e),
      { estTexte, tab, estCases, zone } = etat,
      valeur = k => (estTexte ? TexteRiche.valeur(e, zone.debut, zone.fin, k) : undefined),
      /** Allume ou éteint un bouton du ruban. */
      allumer = (k, x) => {
        const bouton = $(`[data-r="${k}"]`, ruban);
        bouton.classList.toggle("on", !!x);
        bouton.setAttribute("aria-pressed", String(!!x));
      };
    for (const bouton of Atelier.tousLes("[data-r], [data-p]", ruban))
      bouton.disabled = Atelier.boutonEteint(bouton.dataset.r || bouton.dataset.p, e, etat);
    ruban.querySelector('[data-grille-atelier="cases"]').hidden = !estCases;
    ruban.querySelector('[data-grille-atelier="tab"]').hidden = !tab;
    ruban.querySelector(".atNumR").hidden = !estTexte;
    Atelier.allumerLeRuban(e, etat, valeur, allumer);
    Atelier.remplirLesChampsDuRuban(ruban, e, etat, valeur);
    for (const i of Atelier.tousLes(".atBarreC", ruban)) i.style.background = Atelier.dernier[i.dataset.v];
  },
  /** Allume les boutons du ruban qui valent pour l'élément choisi : gras, italique, souligné, portée, alignement. */
  allumerLeRuban(e, etat, valeur, allumer) {
    const { estTexte, avecMots, estCases } = etat;
    for (const k of ["gras", "italique", "souligne"]) allumer(k, estTexte ? valeur(k) === true : avecMots && !!e[k]);
    for (const portee of ["case", "ligne", "colonne"]) allumer("po-" + portee, estCases && Atelier.portee === portee);
    const alignement = Atelier.alignementDuRuban(e, etat);
    for (const nomAlignement of ["gauche", "centre", "droite", "justifie"])
      allumer("al-" + nomAlignement, alignement === nomAlignement);
  },
  /* l'interligne proposé qui est le plus proche de celui de l'élément (1,25 par défaut) */
  interligneProche(e) {
    return String(
      Atelier.INTERLIGNES.find(([valeur]) => Math.abs((+e?.interligne || 1.25) - valeur) < 0.01)?.[0] ?? 1.25
    );
  },
  /** Les champs du ruban (taille, police, interligne, numéro) prennent les valeurs de l'élément choisi, sauf celui
   *  où l'on tape. */
  remplirLesChampsDuRuban(ruban, e, { estTexte, avecMots }, valeur) {
    const tailleDeLElement = e?.taille !== undefined ? +e.taille || 12 : undefined;
    const taillePolice = estTexte ? valeur("taille") : tailleDeLElement,
      champTaille = $('[data-r="pt"]', ruban);
    if (document.activeElement !== champTaille) champTaille.value = taillePolice ?? "";
    $('[data-r="police"]', ruban).value = estTexte ? (valeur("police") ?? "") : (avecMots && e.police) || "lecture";
    $('[data-r="lh"]', ruban).value = Atelier.interligneProche(e);
    const champNumero = $('[data-r="num"]', ruban);
    if (document.activeElement !== champNumero) champNumero.value = estTexte ? String(+e.numero || 0) : "";
  },
  /** Ce que le ruban doit savoir de l'élément choisi : texte, élément à mots, tableau, cases, et la zone du texte
   *  mise en forme (la sélection en cours d'écriture, sinon tout le texte). */
  etatDuRuban(e) {
    const estTexte = !!e && Atelier.estTexte(e);
    let zone = null;
    if (estTexte)
      zone =
        Atelier.edition?.id === e.id
          ? { debut: Atelier.edition.debut, fin: Atelier.edition.fin }
          : { debut: 0, fin: e.texte.length };
    return {
      estTexte,
      avecMots: Atelier.aMots(e),
      tab: e?.type === "tableau",
      estCases: !!e && ["tableau", "operation"].includes(e.type),
      zone,
    };
  },
  /** Vrai si le bouton k du ruban ne sert à rien pour l'élément choisi (il est alors grisé). */
  boutonEteint(k, e, etat) {
    if (!e) return true;
    const regle = BOUTONS_GRISES.find(([concerne]) => concerne(k));
    return regle ? regle[1](e, etat) : false;
  },
  /** L'alignement allumé dans le ruban : celui du texte, ou celui de la case touchée d'un tableau (sinon du tableau). */
  alignementDuRuban(e, { estTexte, tab }) {
    if (estTexte) return e.alignement || "gauche";
    if (!tab) return "";
    const caseTouchee = Atelier.caseAct?.id === e.id;
    const alignementDeLaCase = caseTouchee ? e.als?.[Atelier.caseAct.rangee + "," + Atelier.caseAct.colonne] : null;
    return alignementDeLaCase || e.aligne || "centre";
  },
});
