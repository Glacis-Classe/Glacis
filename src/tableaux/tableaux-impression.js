/* Tableaux, impression : imprimer le tableau affiché ou l'enregistrer en PDF, par
   la fenêtre d'impression du système, sur une page A4. Seul le cadre de ce qui est posé sur le tableau s'imprime
   (éléments, textes, cases, dessin et encre ; la feuille entière pour un tableau avec lignages), agrandi jusqu'à
   remplir la page (3 fois au plus), en paysage ou en portrait selon sa forme, avec des marges de 6 mm. La page garde sa mise en page d'écran : tableaux/operations.css, html.impTab.
   Couche : fonctions (tableaux/).
   Données : rien de lu ni d'écrit dans le dossier.
   Accroches : aucune ; écoute « afterprint » du navigateur (fin de l'impression).
   Pourquoi ainsi : sorti de tableaux.js, sans rien changer ; membres ajoutés à Tableau par
     declarerPartie. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { Tableau } from "./tableaux.js";

/* un élément caché (non affiché, invisible ou transparent) n'agrandit pas le cadre */
const estCache = style => style.display === "none" || style.visibility === "hidden" || +style.opacity === 0;
/* un élément qui se voit par lui-même : un fond (image ou couleur), un bord ou une ombre */
function seVoitParLuiMeme(style) {
  const fond =
    style.backgroundImage !== "none" || !/^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(style.backgroundColor);
  const bord = ["Top", "Right", "Bottom", "Left"].some(
    cote => parseFloat(style[`border${cote}Width`]) > 0 && style[`border${cote}Style`] !== "none"
  );
  return fond || bord || style.boxShadow !== "none";
}
/* ajoute le cadre de chaque texte écrit directement dans l'élément */
function cadresDesTextes(e, ajouter) {
  for (const n of e.childNodes)
    if (n.nodeType === 3 && n.textContent.trim()) {
      const intervalle = document.createRange();
      intervalle.selectNodeContents(n);
      ajouter(intervalle.getBoundingClientRect());
    }
}

/** L'impression des tableaux (membres de Tableau). */
Tableau.declarerPartie({
  /* IMPRIMER OU ENREGISTRER EN PDF le tableau affiché : la fenêtre d'impression du
     système, sur une page A4 paysage, avec seulement la zone du tableau (cases, bande, dessins, éléments posés), telle
     qu'à l'écran et réduite pour tenir sur la page ; « Enregistrer au format PDF » (ou PDF sur l'iPad) s'y choisit.
     La page garde sa mise en page d'écran (taille de police comprise) : tableaux/operations.css, html.impTab.
     Zone imprimée agrandie : seul le cadre de
     ce qui est posé sur le tableau s'imprime (cadreContenu : éléments, textes, cases, dessin et encre ; la feuille entière
     pour un tableau avec lignages), agrandi jusqu'à remplir la page (3 fois au plus), sur une page en paysage ou en portrait
     selon sa forme, avec des marges de 6 mm. */
  imprimer() {
    const zone = $("#tbZone");
    if (!zone || vue !== "tab") return;
    const rectZone = zone.getBoundingClientRect(),
      h = document.documentElement;
    if (!rectZone.width || !rectZone.height) return;
    const cadre = this.cadreImpression(zone),
      pixelsParMm = 96 / 25.4,
      marge = 6;
    /* paysage ou portrait : celle qui montre le tableau le plus grand (paysage à égalité) */
    const longueur = (297 - 2 * marge) * pixelsParMm,
      largeur = (210 - 2 * marge) * pixelsParMm,
      echellePaysage = Math.min(longueur / cadre.w, largeur / cadre.h),
      echellePortrait = Math.min(largeur / cadre.w, longueur / cadre.h);
    const portrait = echellePortrait > echellePaysage * 1.04,
      [pageLargeur, pageHauteur] = portrait ? [largeur, longueur] : [longueur, largeur],
      k = Math.min(3, portrait ? echellePortrait : echellePaysage) * 0.985;
    const vars = {
      "--impX": cadre.x + "px",
      "--impY": cadre.y + "px",
      "--impW": cadre.w + "px",
      "--impH": cadre.h + "px",
      "--impZW": rectZone.width + "px",
      "--impZH": rectZone.height + "px",
      "--impK": String(k),
      "--impMx": Math.max(0, (pageLargeur - cadre.w * k) / 2) + "px",
      "--impMy": Math.max(0, (pageHauteur - cadre.h * k) / 2) + "px",
      "--impRem": getComputedStyle(h).fontSize,
    };
    for (const [n, valeur] of Object.entries(vars)) h.style.setProperty(n, valeur);
    const page = el(
      "style",
      { id: "impPage" },
      `@page{size:A4 ${portrait ? "portrait" : "landscape"};margin:${marge}mm}`
    );
    document.head.append(page);
    this._imp = { portrait, k, cadre };
    /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.();
    /** Remet la page comme avant l'impression (retire la classe, les variables et le format de page). */
    const fin = () => {
      h.classList.remove("impTab");
      Object.keys(vars).forEach(cle => h.style.removeProperty(cle));
      page.remove();
    };
    h.classList.add("impTab");
    addEventListener("afterprint", fin, { once: true });
    try {
      window.print();
    } catch (e) {
      fin();
      toast("Impression impossible : " + esc(e.message || e), "warn");
    }
  },
  /* cadre à imprimer, en px depuis le coin de la zone du tableau : ce qui y est posé, avec une petite marge ; la feuille
     (ou toute la zone) pour le tableau avec lignages ; toute la zone si le tableau est vide */
  cadreImpression(zone) {
    const rectZone = zone.getBoundingClientRect(),
      tout = { x: 0, y: 0, w: rectZone.width, h: rectZone.height };
    if (this.prefs().type === "lignes") {
      const rectFond = $("#tbFond")?.getBoundingClientRect();
      return rectFond?.width
        ? { x: rectFond.left - rectZone.left, y: rectFond.top - rectZone.top, w: rectFond.width, h: rectFond.height }
        : tout;
    }
    const contenu = this.cadreContenu(zone);
    if (!contenu) return tout;
    const marge = Math.max(12, Math.max(contenu.w, contenu.h) * 0.025),
      x = Math.max(0, contenu.x - marge),
      y = Math.max(0, contenu.y - marge);
    return {
      x,
      y,
      w: Math.min(rectZone.width, contenu.x + contenu.w + marge) - x,
      h: Math.min(rectZone.height, contenu.y + contenu.h + marge) - y,
    };
  },
  /* cadre de ce qui se voit sur le tableau : éléments dessinés (svg, images), cases et boutons, textes, fonds et bords des
     blocs (sauf les grands fonds de toute la zone), traits du dessin et de l'encre (pixels des calques) ; null si rien */
  cadreContenu(zone) {
    const rectZone = zone.getBoundingClientRect(),
      aire = rectZone.width * rectZone.height;
    let xMin = Infinity,
      yMin = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    /** Agrandit le cadre pour y faire entrer le rectangle (ce qui dépasse de la zone est coupé). */
    const ajouter = rect => {
      if (!rect) return;
      const gauche = Math.max(rect.left, rectZone.left),
        haut = Math.max(rect.top, rectZone.top),
        droite = Math.min(rect.right, rectZone.right),
        bas = Math.min(rect.bottom, rectZone.bottom);
      if (droite - gauche < 0.5 || bas - haut < 0.5) return;
      xMin = Math.min(xMin, gauche);
      yMin = Math.min(yMin, haut);
      x1 = Math.max(x1, droite);
      y1 = Math.max(y1, bas);
    };
    const petit = rect => rect.width * rect.height < aire * 0.9,
      IGNORER =
        ".tbPtr, .mnpCadre, .mnpLibre, .calqueLasso, .manipulationAnnonce, .lcNav, .lcSom, .tbLevre, .geoRetirer, .geoPoignee, .geoTourne";
    /** Regarde un élément visible et ses enfants : ce qui est dessiné ou écrit agrandit le cadre. */
    const voir = e => {
      if (e.matches(IGNORER)) return;
      const style = getComputedStyle(e);
      if (estCache(style)) return;
      const rect = e.getBoundingClientRect();
      if (e.tagName === "CANVAS") return ajouter(this.cadreCalque(e, rect));
      /* un dessin SVG de toute la zone (surface de la Géométrie) : on regarde ses figures, pas son fond quadrillé */
      if (e instanceof SVGElement) {
        if (petit(rect)) ajouter(rect);
        else for (const x of e.children) if (!/^(defs|pattern|clipPath|mask|style|title)$/i.test(x.tagName)) voir(x);
        return;
      }
      if (/^(IMG|INPUT|TEXTAREA|SELECT|BUTTON|VIDEO)$/.test(e.tagName)) {
        if (petit(rect)) ajouter(rect);
        return;
      }
      if (seVoitParLuiMeme(style) && petit(rect)) ajouter(rect);
      cadresDesTextes(e, ajouter);
      for (const x of e.children) voir(x);
    };
    for (const x of zone.children) voir(x);
    return x1 > xMin ? { x: xMin - rectZone.left, y: yMin - rectZone.top, w: x1 - xMin, h: y1 - yMin } : null;
  },
  /* cadre des pixels dessinés d'un calque (dessin, encre) ; rien s'il est vide ; tout le calque s'il ne se lit pas */
  cadreCalque(calque, rect) {
    try {
      const w = calque.width,
        h = calque.height;
      if (!w || !h || !rect.width) return null;
      const pixels = calque.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data,
        pas = Math.max(1, Math.floor(Math.sqrt((w * h) / 1.5e6)));
      let minX = w,
        minY = h,
        maxX = -1,
        maxY = -1;
      for (let y = 0; y < h; y += pas) {
        const debut = y * w;
        for (let x = 0; x < w; x += pas)
          if (pixels[(debut + x) * 4 + 3] > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
      }
      if (maxX < 0) return null;
      const echelleX = rect.width / w,
        echelleY = rect.height / h;
      return {
        left: rect.left + (minX - pas) * echelleX,
        top: rect.top + (minY - pas) * echelleY,
        right: rect.left + (maxX + pas + 1) * echelleX,
        bottom: rect.top + (maxY + pas + 1) * echelleY,
      };
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "impression : calque");
      return rect;
    }
  },
});
