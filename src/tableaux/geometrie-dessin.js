/* Géométrie, dessin : la surface (quadrillage, figures, instruments, traits, sélection de zone) et chaque figure en SVG,
   avec ses ronds de rotation, son bouton « Supprimer », ses mesures et ses effacements.
   Couche : fonctions (tableaux/).
   Données : lit les figures de la Géométrie (prefs.tableau.geometrie) ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : sorti de geometrie.js ; figure() (157 lignes) est coupé en forme, instrument,
     ronds de la figure sélectionnée et bouton « Supprimer », dans le même ordre qu'avant (une forme peut être remplacée
     par la suivante : un triangle par ses sommets). Membres ajoutés à Geometrie par declarerPartie. */
import { $, esc } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";
import { GEO_MARGE, Geometrie } from "./geometrie.js";
import { HistoTab } from "./historique.js";

/** Le dessin de la Géométrie (membres de Geometrie). */
Geometrie.declarerPartie({
  /** Redessine toute la surface de la Géométrie : grille, figures, instruments et poignées. */
  dessiner() {
    const surface = this.svg;
    if (!surface?.isConnected) return;
    const geo = this.p(),
      ids = new Set(geo.figures.map(figure => figure.id));
    /* sélection : un objet seul suit « selection » ; les objets retirés en sortent */
    if (this.choisies.size <= 1) this.choisies = new Set(this.selection ? [this.selection] : []);
    for (const id of [...this.choisies]) if (!ids.has(id)) this.choisies.delete(id);
    this.syncSel();
    let figures = geo.figures.map(
      figure => this.apercus.get(figure.id) || (this.apercu?.id === figure.id ? this.apercu : figure)
    );
    if (this.apercu && !figures.some(figure => figure.id === this.apercu.id)) figures.push(this.apercu);
    figures = [
      ...figures.filter(figure => !this.instruments.includes(figure.type) && figure.type !== "trace"),
      ...figures.filter(figure => this.instruments.includes(figure.type)),
      ...figures.filter(figure => figure.type === "trace"),
    ];
    /* quadrillage : bien plus large que la vue, car un écran plus large que le tableau en montre davantage sur les côtés */
    const boite = this.vueBox(),
      zone = this.zone;
    surface.classList.toggle("geoDessine", ["dessin", "gomme"].includes(this.outil));
    surface.style.cursor =
      this.outil === "dessin"
        ? Tableau.curseurOutil("crayon", geo.mine === "stylo" ? geo.couleur : "#555555")
        : this.outil === "gomme"
          ? Tableau.curseurOutil("gomme")
          : "default";
    surface.innerHTML = `<defs><pattern id="geoGrille" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="var(--rf-trait)" stroke-width="1"/></pattern></defs>${geo.quadrillage ? `<rect x="${boite.x - boite.w}" y="${boite.y - boite.h}" width="${3 * boite.w}" height="${3 * boite.h}" fill="url(#geoGrille)"/>` : ""}${figures.map(figure => this.figure(figure)).join("")}${zone ? `<rect class="geoZone" x="${zone.x}" y="${zone.y}" width="${zone.w}" height="${zone.h}"/>` : ""}`;
    HistoTab.maj();
    $("#geoTourner")?.toggleAttribute("disabled", !this.choisies.size);
    $("#geoSupprimer")?.toggleAttribute("disabled", !this.choisies.size);
  },
  /** Le dessin SVG d'une figure (forme, instrument, poignées de sélection). */
  figure(figure) {
    const w = figure.w || 0,
      h = figure.h || 0,
      xMin = Math.min(0, w),
      yMin = Math.min(0, h),
      largeur = Math.abs(w),
      hauteur = Math.abs(h),
      teinte = esc(figure.couleur || "#1f4e8c"),
      fill = figure.plein ? teinte + "22" : "transparent",
      longueur = figure.longueur || 500,
      instrument = this.instruments.includes(figure.type);
    const mesures = { w, h, xMin: xMin, yMin: yMin, W: largeur, H: hauteur, fill, L: longueur };
    let commandes = "";
    let { trait: trait, poignees } = this.traitInstrument(figure, mesures, this.traitForme(figure, mesures));
    if (!instrument && figure.type !== "trace" && figure.id === this.selection && this.outil === "selection")
      poignees = this.poigneesSelection(figure, mesures);
    /* ronds de rotation : toujours là sur les instruments (même crayon en main), sur la figure sélectionnée sinon */
    if (poignees.length && figure.id !== "apercu")
      commandes += poignees
        .map(
          ([x, y]) =>
            `<g data-tourner="1" class="geoTourne"><title>Tourner</title><circle class="geoPrise" cx="${x}" cy="${y}" r="14"/><circle class="geoPoignee" cx="${x}" cy="${y}" r="7"/></g>`
        )
        .join("");
    if (figure.type !== "trace" && figure.id !== "apercu")
      commandes += this.boutonRetirer(figure, instrument, longueur);
    if (figure.mesures)
      trait += figure.mesures
        .map(
          marque =>
            `<text class="geoMesureTexte" x="${marque.x}" y="${marque.y}" text-anchor="middle" fill="currentColor" stroke="none" font-size="14">${esc(marque.texte)}</text>`
        )
        .join("");
    if (figure.effacements?.length && !instrument)
      trait = Tableau.masqueGomme(
        trait,
        figure.effacements,
        "geo-gomme-" + figure.id,
        1000,
        600,
        this.bornes(figure, true)
      );
    const cls = [
      this.choisies.has(figure.id) ? "geoSelection" : "",
      instrument ? "geoInstrument" : "",
      figure.type === "trace" ? "geoTrace" : "",
    ]
      .filter(Boolean)
      .join(" ");
    return `<g data-figure="${esc(figure.id)}" transform="translate(${figure.x} ${figure.y}) rotate(${figure.angle || 0})" color="${teinte}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"${cls ? ` class="${cls}"` : ""}><title>${this.formes[figure.type] || "Figure"}</title>${trait}${commandes}</g>`;
  },
  /* le tracé d'une figure (trait, point, segment, droite, cercle, rectangle, carré, triangle, polygone par ses sommets) */
  traitForme(figure, { w, h, xMin: xMin, yMin: yMin, W: largeur, H: hauteur, fill }) {
    let trait = "";
    /* trait de crayon : le gris crayonné a un grain (un second trait, plus fin et pointillé, par-dessus) */
    if (figure.type === "trace") {
      const forme = `M${(figure.points || []).map(point => point.join(" ")).join("L")}`,
        epaisseur = figure.epaisseur || 2;
      trait =
        figure.mine === "crayon"
          ? `<path d="${forme}" stroke-width="${epaisseur}" stroke-opacity=".68" stroke-linecap="round"/><path d="${forme}" stroke="#262626" stroke-opacity=".32" stroke-width="${Math.max(0.6, epaisseur * 0.45)}" stroke-dasharray="1.4 2.2" stroke-linecap="round"/>`
          : `<path d="${forme}" stroke-width="${epaisseur}" stroke-linecap="round"/>`;
      trait += `<path class="geoPrendre" d="${forme}"/>`;
    }
    if (figure.type === "trace" && figure.points?.length === 1)
      trait = `<circle cx="${figure.points[0][0]}" cy="${figure.points[0][1]}" r="${(figure.epaisseur || 2) / 2}" fill="currentColor" stroke="none"/>`;
    if (figure.type === "point") trait = '<circle r="5" fill="currentColor"/><circle class="geoPrendre" r="9"/>';
    if (figure.type === "segment" || figure.type === "droite") {
      const decalage = figure.type === "droite" ? 20 : 0;
      trait = `<path d="M${-w * decalage} ${-h * decalage}L${w * (1 + decalage)} ${h * (1 + decalage)}"/><path class="geoPrendre" d="M${-w * decalage} ${-h * decalage}L${w * (1 + decalage)} ${h * (1 + decalage)}"/><circle r="3" fill="currentColor"/><circle cx="${w}" cy="${h}" r="3" fill="currentColor"/>`;
    }
    if (figure.type === "cercle") trait = `<circle r="${Math.hypot(w, h)}" fill="${fill}"/><path d="M-4 0h8M0-4v8"/>`;
    if (figure.type === "rectangle" || figure.type === "carre") {
      const largeurForme = figure.type === "carre" ? Math.min(largeur, hauteur) : largeur,
        hauteurForme = figure.type === "carre" ? largeurForme : hauteur;
      trait = `<rect x="${w < 0 ? -largeurForme : 0}" y="${h < 0 ? -hauteurForme : 0}" width="${largeurForme}" height="${hauteurForme}" fill="${fill}"/>`;
    }
    if (figure.type === "triangle" && !figure.sommets)
      trait = `<path d="M${xMin + largeur / 2} ${yMin}L${xMin + largeur} ${yMin + hauteur}H${xMin}Z" fill="${fill}"/>`;
    if (figure.sommets)
      trait = `<path d="M${figure.sommets.map(point => point.join(" ")).join("L")}Z" fill="${fill}"/>`;
    return trait;
  },
  /* le tracé d'un instrument et ses ronds de rotation (règle, équerre, compas, rapporteur) ; t : la forme déjà tracée */
  traitInstrument(figure, { L: longueur }, trait) {
    let poignees = [];
    /* règle : graduée de 0,5 en 0,5 cm (25 unités), seuls les entiers sont écrits ; un bout avant 0 et après la fin, où sont ses ronds */
    if (figure.type === "regle") {
      const marge = GEO_MARGE;
      trait = `<rect x="${-marge}" width="${longueur + 2 * marge}" height="65" rx="4" fill="#f9df8955"/><path d="${Array.from({ length: Math.floor(longueur / 25) + 1 }, (_, i) => `M${i * 25} 0v${i % 2 ? 12 : 22}`).join("")}"/>${Array.from({ length: Math.floor(longueur / 50) + 1 }, (_, i) => `<text x="${i * 50}" y="44" text-anchor="middle" stroke="none" fill="currentColor" font-size="15">${i}</text>`).join("")}`;
      poignees = [
        [-marge / 2, 32.5],
        [longueur + marge / 2, 32.5],
      ];
    }
    /* équerre : mêmes graduations sur ses deux côtés de l'angle droit ; ses ronds près des deux pointes */
    if (figure.type === "equerre") {
      const hauteurTrait = (longueur * 2) / 3;
      trait = `<path d="M0 0H${longueur}L0 ${hauteurTrait}Z M35 35V${hauteurTrait - 65}L${longueur - 110} 35Z" fill="#b9e2ce66" fill-rule="evenodd"/><path d="M0 25h25V0${Array.from({ length: Math.floor((longueur - 60) / 25) + 1 }, (_, i) => `M${i * 25} 0v${i % 2 ? 10 : 18}`).join("")}${Array.from({ length: Math.floor((hauteurTrait - 60) / 25) + 1 }, (_, i) => `M0 ${i * 25}h${i % 2 ? 10 : 18}`).join("")}"/>${Array.from({ length: Math.floor((longueur - 60) / 50) }, (_, i) => `<text x="${(i + 1) * 50}" y="31" text-anchor="middle" fill="currentColor" stroke="none" font-size="13">${i + 1}</text>`).join("")}${Array.from({ length: Math.floor((hauteurTrait - 60) / 50) }, (_, i) => `<text x="25" y="${(i + 1) * 50 + 5}" text-anchor="middle" fill="currentColor" stroke="none" font-size="13">${i + 1}</text>`).join("")}`;
      poignees = [
        [longueur - 40, 12],
        [12, hauteurTrait - 40],
      ];
    }
    /* compas : crayon en main, le bout du crayon du compas reste libre pour commencer un arc ; la charnière le tourne */
    if (figure.type === "compas") {
      const rayon = figure.rayon || 100;
      trait = `<circle class="geoCercleGuide" r="${rayon}" stroke-dasharray="5 6" stroke-width="1"/><path d="M-9 0L-9 -145Q0 -165 9 -145L${rayon + 9} -3L${rayon} 0L0 -130L0 0Z" fill="#c7d4f277"/><path d="M0 -165v-25M0 -190h18M${rayon} 0v14M0 0v8"/><circle cy="-145" r="9" fill="#c7d4f299"/>`;
      poignees =
        this.outil === "dessin"
          ? [[0, -145]]
          : [
              [0, -145],
              [rayon, 0],
            ];
    }
    if (figure.type === "rapporteur")
      trait = `<path d="M-150 0A150 150 0 0 1 150 0Z" fill="#c7e4ff77"/>${Array.from({ length: 19 }, (_, i) => {
        const angle = (i * Math.PI) / 18,
          x = Math.cos(angle),
          y = -Math.sin(angle);
        return `<path d="M${x * 150} ${y * 150}L${x * 130} ${y * 130}"/><text x="${x * 112}" y="${y * 112}" text-anchor="middle" font-size="12" fill="currentColor" stroke="none">${i * 10}</text>`;
      }).join("")}<path d="M-8 0h16M0-8v16"/>`;
    if (figure.type === "rapporteur")
      poignees = [
        [-150, 0],
        [150, 0],
      ];
    return { trait: trait, poignees };
  },
  /* une figure seule sélectionnée, sans outil : ses ronds de rotation, près des sommets */
  poigneesSelection(figure, { w, h, xMin: xMin, yMin: yMin, W: largeur, H: hauteur }) {
    const rayon = Math.hypot(w, h),
      centre = this.centre(figure);
    let poignees =
      figure.sommets ||
      (figure.type === "triangle"
        ? [
            [xMin + largeur / 2, yMin],
            [xMin + largeur, yMin + hauteur],
            [xMin, yMin + hauteur],
          ]
        : ["segment", "droite"].includes(figure.type)
          ? [
              [0, 0],
              [w, h],
            ]
          : figure.type === "cercle"
            ? [
                [-rayon, 0],
                [rayon, 0],
              ]
            : figure.type === "point"
              ? [[40, 0]]
              : [
                  [xMin, yMin],
                  [xMin + largeur, yMin + hauteur],
                ]);
    poignees = poignees.map(([x, y]) => {
      const dx = x - centre.x,
        dy = y - centre.y,
        distance = Math.hypot(dx, dy);
      return distance
        ? [centre.x + dx * Math.max(1, 40 / distance), centre.y + dy * Math.max(1, 40 / distance)]
        : [centre.x + 40, centre.y];
    });
    return poignees;
  },
  /* le bouton « Supprimer » d'une figure (en haut à droite de ses bornes) ou d'un instrument (à sa place fixe) */
  boutonRetirer(figure, instrument, longueur) {
    const boite = instrument
        ? null
        : this.bornes(figure.type === "droite" ? { ...figure, type: "segment" } : figure, true),
      x = instrument
        ? figure.type === "regle"
          ? longueur + GEO_MARGE + 22
          : figure.type === "equerre"
            ? longueur + 24
            : figure.type === "compas"
              ? 26
              : 135
        : boite.x + boite.w + 24,
      y = instrument ? (figure.type === "compas" ? -160 : figure.type === "rapporteur" ? -90 : -24) : boite.y - 24;
    return `<g data-retirer="${esc(figure.id)}" class="geoRetirer" transform="translate(${x} ${y})" role="button" tabindex="0" aria-label="Supprimer : ${this.formes[figure.type]}"><title>Supprimer ${instrument ? "cet instrument" : "cette figure"}</title><circle class="geoPrise" r="20"/><path d="M-4 -4l8 8M-4 4l8-8"/></g>`;
  },
});
