/* Le texte de la carte « En ce moment » posé sur les lignes du cahier (Lignage) : chaque bloc de texte de la carte
   reçoit une hauteur de ligne multiple de l'interligne Seyès, puis un petit décalage, pour que ses lettres se posent sur
   une ligne.
   Couche : fonctions (journee/). Emploie le socle (el) et la taille du texte de la séance (taille-de-la-seance.js).
   Données : aucune.
   Accroches : aucune ; rendu.js le recale à chaque dessin de la journée.
   Pourquoi ainsi : la mesure ne dépend que de la page (tailles calculées par le navigateur), pas de la journée : elle vit
     à part du dessin de la journée (rendu.js). */
import { el } from "../coeur/page.js";
import { agrandirLaSeance, rapetisserLaSeance } from "./taille-de-la-seance.js";

/** LE TEXTE DE « EN CE MOMENT » POSÉ SUR LES LIGNES DU CAHIER. La carte est une feuille Seyès (.seyes, styles/base.css : une ligne fine tous
   les quarts de --sey, comptés depuis le haut de la carte). Chaque bloc de texte reçoit une hauteur de ligne multiple de
   l'interligne, puis un petit décalage (moins d'un interligne) pour que ses lettres se posent sur une ligne ; ses lignes
   suivantes tombent alors juste. Ce qui flotte sur la feuille garde sa place : étiquette, icône, boutons, barre de temps,
   pastilles des niveaux ; la séance (.nowCorps) prend la plus grande taille qui tient. Si le décalage faisait déborder la carte ou défiler son contenu, rien n'est gardé. Recalé à chaque dessin de la
   journée, quand la carte change de taille (widget agrandi, fenêtre) et quand les polices sont chargées. */
const Lignage = {
  EXCLU:
    "button, .btn, .etiquetteTitre, .grandeIcone, .progressionActivite .barre, .nowBtns, .nowCorps, svg, select, input, textarea, summary",
  /** @type {WeakMap<HTMLElement, number>} le calage attendu de chaque carte suivie (0 : aucun) */
  _taille: new WeakMap(),
  /** L'interligne en pixels (quart de --sey). @param {HTMLElement} carte @returns {number} */
  interligne(carte) {
    const sonde = el("div", { style: "position:absolute;visibility:hidden;height:calc(var(--sey) / 4)" });
    carte.append(sonde);
    const hauteurUnite = parseFloat(getComputedStyle(sonde).height);
    sonde.remove();
    return hauteurUnite;
  },
  /** Les blocs qui portent le texte : pas en ligne, pas en flex ni en grille, sans enfant en bloc, avec du texte.
   *  @param {HTMLElement} carte @returns {HTMLElement[]} */
  blocs(carte) {
    return [.../** @type {NodeListOf<HTMLElement>} */ (carte.querySelectorAll("*"))].filter(element => {
      if (element.closest(this.EXCLU) || !element.getClientRects().length || !element.textContent?.trim()) return false;
      const affichage = getComputedStyle(element).display;
      if (!/^(block|list-item|flow-root)$/.test(affichage)) return false;
      return [...element.children].every(enfant => {
        const affichageEnfant = getComputedStyle(enfant).display;
        return affichageEnfant === "none" || affichageEnfant.startsWith("inline") || affichageEnfant === "contents";
      });
    });
  },
  /** Défait ce que la mesure a ajouté à la carte. @param {HTMLElement} carte */
  defaire(carte) {
    /** @type {NodeListOf<HTMLElement>} */ (carte.querySelectorAll(".blocCale")).forEach(bouton => {
      bouton.style.marginTop = "";
      bouton.style.lineHeight = "";
      bouton.style.top = "";
      bouton.style.position = "";
      bouton.classList.remove("blocCale");
    });
  },
  /** @type {WeakMap<HTMLElement, string>} la signature du dernier calage de chaque carte */
  _sig: new WeakMap(),
  /** Pose le texte de la carte sur ses lignes. rendreJournee passe chaque seconde : rien à refaire si le texte et la
   *  taille de la carte n'ont pas changé (sinon des mises en page inutiles au repos, scénario outils_leger).
   *  @param {?HTMLElement} carte @param {boolean} [force] la carte ou ses parties viennent de changer de taille */
  caler(carte, force = false) {
    if (!carte?.isConnected || !carte.classList.contains("seyes")) return;
    const sig = `${carte.className}|${carte.clientWidth}x${carte.clientHeight}|${carte.textContent}`;
    if (!force && this._sig.get(carte) === sig) return;
    this._sig.set(carte, sig);
    this.suivre(carte);
    this.defaire(carte);
    if (!carte.getClientRects().length) return;
    rapetisserLaSeance(carte);
    this.poser(carte);
    agrandirLaSeance(carte);
  },
  /** Pose l'en-tête, le temps restant et le message de la carte sur ses lignes. @param {HTMLElement} carte */
  poser(carte) {
    const interligne = this.interligne(carte);
    if (!(interligne > 2)) return;
    /* une carte déjà pleine (fiche de préparation, longue consigne : son contenu défile) reste telle quelle : tout ce qui
       est utile doit se voir sans défiler */
    const zones = [carte, ...carte.querySelectorAll(".nowCorps")],
      deborde = () => zones.map(zone => zone.scrollHeight > zone.clientHeight + 1).join(),
      avant = deborde();
    if (avant.includes("true")) return;
    /* mesures en pixels de mise en page : la carte peut être en train de grandir (animation d'ouverture, transform) */
    const echelle = carte.getBoundingClientRect().height / (carte.offsetHeight || 1) || 1;
    const haut = () => carte.getBoundingClientRect().top + carte.clientTop * echelle;
    for (const bloc of this.blocs(carte)) this.calerBloc(bloc, interligne, haut, echelle);
    if (deborde() !== avant) this.defaire(carte); // une partie qui ne défilait pas défilerait : rien n'est gardé
  },
  /** Pose un bloc de texte sur les lignes : une hauteur de ligne multiple de l'interligne, puis un petit décalage.
   *  @param {HTMLElement} bloc @param {number} interligne en pixels @param {() => number} haut le haut de la carte
   *  @param {number} echelle la carte peut être en train de grandir (transform) */
  calerBloc(bloc, interligne, haut, echelle) {
    const style = getComputedStyle(bloc),
      taillePolice = parseFloat(style.fontSize),
      interligneBloc = style.lineHeight === "normal" ? taillePolice * 1.2 : parseFloat(style.lineHeight);
    bloc.classList.add("blocCale");
    bloc.style.lineHeight =
      Math.max(1, Math.round(interligneBloc / interligne), Math.ceil((taillePolice * 1.02) / interligne)) * interligne +
      "px";
    /* la ligne de base du texte : le bas d'une sonde vide posée en tête ; on la descend jusqu'à la ligne juste au-dessous
       par la marge (quelques reprises, au cas où un conteneur centré déplace le bloc en même temps) ; un bloc tenu par le
       bas (texte de la barre de temps, poussée en bas de la carte) ne bouge pas avec sa marge : il est alors déplacé
       sans toucher au reste (position relative) */
    const margeHaut = parseFloat(style.marginTop) || 0;
    let marge = margeHaut,
      rel = 0,
      parMarge = true;
    /** Mesure la carte et ajuste les espaces pour qu'elle tienne. */
    const mesure = () => {
      const sonde = el("span", { class: "sondeLigneDeBase" });
      bloc.prepend(sonde);
      const y = (sonde.getBoundingClientRect().bottom - haut()) / echelle;
      sonde.remove();
      return y;
    };
    for (let k = 0; k < 5; k++) {
      const base = mesure(),
        reste = (interligne - ((((base + 1) % interligne) + interligne) % interligne)) % interligne;
      if (reste < 0.5 || reste > interligne - 0.5) break;
      if (parMarge) {
        marge += reste;
        bloc.style.marginTop = marge + "px";
        if (Math.abs(mesure() - base) >= 0.25) continue;
        marge -= reste;
        bloc.style.marginTop = marge === margeHaut ? "" : marge + "px";
        parMarge = false;
        if (style.position !== "static") break;
        bloc.style.position = "relative";
      }
      rel += reste;
      bloc.style.top = rel + "px";
    }
  },
  /** Recale quand la carte ou ses parties changent de taille (widget agrandi : le texte se coupe et grossit autrement) ;
   *  un seul calage par image ; le calage lui-même ne change plus rien au passage suivant. @param {HTMLElement} carte */
  suivre(carte) {
    if (this._taille.has(carte) || typeof ResizeObserver !== "function") return;
    this._taille.set(carte, 0);
    const observateur = new ResizeObserver(() => {
      if (this._taille.get(carte)) return;
      this._taille.set(
        carte,
        requestAnimationFrame(() => {
          this._taille.set(carte, 0);
          this.caler(carte, true);
        })
      );
    });
    [carte, ...carte.children].forEach(enfant => observateur.observe(enfant));
    document.fonts?.ready?.then(() => this.caler(carte, true));
  },
};

export { Lignage };
