/* Triangle des opérations : un nombre sur chaque sommet, des symboles qui évoluent quand on le fait rouler.
   Couche : fonctions (outils/).
   Données : ses réglages sont gardés dans la section « manipuler » des préférences, par Manipuler.regler.
   Accroches : s'inscrit à Manipuler (declarerOutil « triangle ») ; mouvements de coeur/animations.js ; apresVider remet
     à zéro la sélection.
   Pourquoi ainsi (demandes et décisions d'origine) :
   avec un terme plaçable sur chaque angle et une évolution des symboles à chaque fois que l'on fait rouler le triangle.
   L'intérêt est de faire visualiser les interactions avec le symbole égal, mais aussi la dimension opposée dans les
   opérations (entre additions et soustractions, entre multiplication et division) »).
   · Trois sommets : le tout (violet, double anneau) et ses deux parties (orange, vert). On y glisse des nombres depuis la
     réserve (0 à 20, « ? », un autre nombre écrit sur la ligne de réglages) ; on déplace un nombre d'un sommet à l'autre
     (échange) ; lâché hors du triangle, il est retiré. Un clic sur un sommet le choisit : les chiffres du clavier
     l'écrivent, Retour arrière efface.
   · On lit toujours dans le même ordre : en bas à gauche, en bas à droite, en haut. Les symboles sont posés sur les côtés
     lus (côté du bas, côté de droite) et répétés en grand sous le triangle :
       tout en haut : a + b = c · tout en bas à droite : b = c − a · tout en bas à gauche : c − a = b
     (× et ÷ de même). Rouler le triangle (↻ vers la droite, ↺ vers la gauche, flèches ← →, ou glisser le triangle d'un
     côté) le fait basculer d'un tiers de tour sur un sommet : le signe = change de place, + devient −. Le retourner
     (flèche ↑ ou ↓) échange les deux parties : b + a = c. Si les trois nombres ne vont pas ensemble, = devient ≠ (rouge).
   · Mouvement : le triangle bascule autour du sommet du bas, pendant que le sol défile (il roule sur place), les nombres
     restent droits ; les anciens symboles s'effacent au départ, les nouveaux apparaissent à l'arrivée.
   État : prefs.manipuler.triangle = {ops:"add"|"mul", v:[tout, a, b] (nombre, "?" ou null), r (0 à 2 : tiers
   de tour), f (0 ou 1 : retourné), autre (nombre de la tuile libre)} ; le nombre caché (« Cacher un nombre ») et le sommet
   choisi vivent en mémoire. */
import { declarerIcones } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";
import { GEOMETRIE_DU_TRIANGLE } from "./triangle-geometrie.js";
import { brancher, touche } from "./triangle-gestes.js";
import { retourner, rouler } from "./triangle-mouvement.js";

/** @typedef {import("./triangle-geometrie.js").ReglagesDuTriangle} ReglagesDuTriangle */
/** @typedef {import("./triangle-geometrie.js").ValeurDeSommet} ValeurDeSommet */

declarerIcones({
  roulerD:
    '<path d="M4 18h16"/><path d="M6.5 15 11 7.5 15.5 15z"/><path d="M15 5.5a6 6 0 0 1 4 4.5"/><path d="m19.6 7.2.4 2.8-2.7-.6"/>',
  roulerG:
    '<path d="M4 18h16"/><path d="M8.5 15 13 7.5 17.5 15z"/><path d="M9 5.5a6 6 0 0 0-4 4.5"/><path d="m4.4 7.2-.4 2.8 2.7-.6"/>',
  retourner: '<path d="M12 3v18"/><path d="M9 7 3.5 17H9zM15 7l5.5 10H15z"/>',
});
/** une tuile de la réserve, à glisser sur un sommet
 *  @param {string} valeur */
const tuileHtml = valeur => {
  const quoi = valeur === "?" ? "un point d'interrogation (nombre à trouver)" : valeur;
  return html`<button type="button" class="triangleTuile" data-valeur-tuile="${valeur}" title="Glisser ${quoi} sur un sommet du triangle">${valeur}</button>`;
};
/** la tuile « autre nombre », vide tant qu'on n'en a pas écrit
 *  @param {string} autre */
const autreTuileHtml = autre => {
  const bulle = autre ? `Glisser ${autre} sur un sommet` : "Écrivez un nombre dans « Autre nombre », en haut";
  return html`<button type="button" class="triangleTuile autre${autre ? "" : " vide"}" data-valeur-tuile="${autre}" title="${bulle}">${autre || "…"}</button>`;
};
/** un sommet du triangle (le premier, le tout, a un anneau en plus)
 *  @param {number} sommet */
const sommetHtml = sommet =>
  html`<g class="triangleSommet" data-sommet-numero="${sommet}" role="button" tabindex="0" aria-label="Sommet : ${GEOMETRIE_DU_TRIANGLE.noms[sommet]}" \
style="--tc:${GEOMETRIE_DU_TRIANGLE.couleurs[sommet]}">${
    sommet === 0
      ? html`<circle
    class="triangleAnneau" r="${GEOMETRIE_DU_TRIANGLE.rayon + 8}"/>`
      : ""
  }<circle class="triangleRond" r="${GEOMETRIE_DU_TRIANGLE.rayon}"/><text class="triangleNombre" y="0"></text></g>`;
/** la taille d'un nombre dans son rond et sa ligne de base : plus petit au-delà de deux, puis trois chiffres
 *  @param {number} longueur */
function tailleDuNombre(longueur) {
  if (longueur > 3) return [34, 12];
  return longueur > 2 ? [44, 15] : [56, 19];
}
/** Le triangle des opérations (outil de manipulation, dans Manipuler) : un tout et ses deux parties. */
const TriangleOps = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {{cache?: ?number, sommetChoisi?: ?number}} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /* après « tout effacer » : la case ouverte et la sélection ne restent pas */
  apresVider() {
    this.retablir({ cache: null });
    this.retablir({ sommetChoisi: null });
  },
  anim: false,
  /** @type {?number} */ sommetChoisi: null,
  /** Le sommet dont le nombre est caché. @type {?number} */ cache: null,
  /** Le dessin du triangle (sinon null). @type {?Element} */ svg: null,
  /** @returns {ReglagesDuTriangle} */
  lireReglages() {
    return Manipuler.lireReglages().triangle;
  },
  /** @param {(reglages: ReglagesDuTriangle) => unknown} modification */
  regler(modification) {
    Manipuler.regler((/** @type {{triangle: ReglagesDuTriangle}} */ reglages) => modification(reglages.triangle));
  },
  /** place de chaque sommet (0 tout, 1 a, 2 b) : a en bas à gauche et b en bas à droite, ou l'inverse retourné, puis r tiers de tour
   *  @param {number} sommet
   *  @param {ReglagesDuTriangle} [etat]
   *  @returns {number}
   */
  place(sommet, etat = TriangleOps.lireReglages()) {
    const base = [0, etat.estRetourne ? 1 : 2, etat.estRetourne ? 2 : 1][sommet];
    return (base + etat.rotation) % 3;
  },
  /** Les deux signes lus sur les côtés (bas, puis droite) selon le tiers de tour : « + = », « = − », « − = » (ou ×
   *  et ÷).
   *  @param {ReglagesDuTriangle} [etat]
   */
  signes(etat = TriangleOps.lireReglages()) {
    const [operateur, inverse] = etat.ops === "mul" ? ["×", "÷"] : ["+", "−"];
    return [
      [operateur, "="],
      ["=", inverse],
      [inverse, "="],
    ][etat.rotation];
  },
  /** les trois nombres vont-ils ensemble ? (null s'il en manque un)
   *  @param {ReglagesDuTriangle} [etat]
   */
  juste(etat = TriangleOps.lireReglages()) {
    const [tout, partieA, partieB] = etat.valeurs;
    if (typeof tout !== "number" || typeof partieA !== "number" || typeof partieB !== "number") return null;
    return etat.ops === "mul" ? partieA * partieB === tout : partieA + partieB === tout;
  },
  /** ce qu'affiche un sommet : rien, « ? » s'il est caché, sinon son nombre
   *  @param {number} sommet
   *  @param {ReglagesDuTriangle} [etat]
   *  @returns {string}
   */
  affiche(sommet, etat = TriangleOps.lireReglages()) {
    const valeur = etat.valeurs[sommet];
    if (valeur == null) return "";
    return this.cache === sommet ? "?" : String(valeur);
  },
  /** Dessine la fenêtre : réserve de nombres, triangle, signes et égalité lue.
   *  @param {HTMLElement} contenant */
  rendre(contenant) {
    const etat = this.lireReglages(),
      tuiles = [...Array.from({ length: 21 }, (_, i) => String(i)), "?"];
    contenant.innerHTML = html`<div class="triangleZone" data-tour="manipuler.triangle">
      <div class="triangleReserve" role="group" aria-label="Réserve de nombres">${tuiles.map(tuileHtml)}
        ${autreTuileHtml(etat.autre)}</div>
      <div class="triangleScene"><svg class="triangleDessin" viewBox="0 0 800 560" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Triangle des opérations">
        <g class="triangleSupport"><path d="M40 ${GEOMETRIE_DU_TRIANGLE.sol}H760"/>${Array.from(
          { length: 20 },
          (_, i) => html`<path class="triangleStrie" d="M${40 + i * 40} ${GEOMETRIE_DU_TRIANGLE.sol + 4}l-14 16"/>`
        )}</g>
        <g class="triangleCorps"><path class="triangleFond"/><path class="triangleLecture"/>
          <g class="triangleSigneOperation" data-rang-signe="0"><g class="triangleSigneInterieur"><circle r="25"/><text y="10"></text></g></g><g class="triangleSigneOperation"
            data-rang-signe="1"><g class="triangleSigneInterieur"><circle r="25"/><text y="10"></text></g></g>
          ${[0, 1, 2].map(sommetHtml)}
        </g></svg>
        <div class="triangleEgalite" aria-live="polite"></div></div></div>`;
    this.svg = $(".triangleDessin", contenant);
    this.dessiner(this.positions());
    this.majSignes();
    brancher(this, contenant);
  },
  quitter() {
    this.sommetChoisi = null;
  },
  /** positions des trois sommets au repos
   *  @param {ReglagesDuTriangle} [etat]
   *  @returns {[number, number][]}
   */
  positions(etat = TriangleOps.lireReglages()) {
    return [0, 1, 2].map(sommet => GEOMETRIE_DU_TRIANGLE.places[this.place(sommet, etat)]);
  },
  /** Dessine le triangle : son contour et ses trois sommets aux positions données.
   *  @param {[number, number][]} positionsSommets */
  dessiner(positionsSommets) {
    if (!this.svg?.isConnected) return;
    const [sommetA, sommetB, sommetC] = positionsSommets,
      trace = `M${sommetA[0]} ${sommetA[1]}L${sommetB[0]} ${sommetB[1]}L${sommetC[0]} ${sommetC[1]}Z`;
    elementExige(".triangleFond", this.svg).setAttribute("d", trace);
    /** @type {NodeListOf<SVGElement>} */ (this.svg.querySelectorAll(".triangleSommet")).forEach(sommetEl => {
      const sommet = Number(sommetEl.dataset.sommetNumero),
        [x, y] = positionsSommets[sommet],
        valeur = this.affiche(sommet);
      sommetEl.setAttribute("transform", `translate(${x} ${y})`);
      const texteNb = /** @type {ElementDePage} */ ($(".triangleNombre", sommetEl));
      texteNb.textContent = valeur;
      const [taille, ligneDeBase] = tailleDuNombre(valeur.length);
      texteNb.setAttribute("font-size", String(taille));
      texteNb.setAttribute("y", String(ligneDeBase));
      sommetEl.classList.toggle("vide", !valeur);
      sommetEl.classList.toggle("choisi", this.sommetChoisi === sommet);
      sommetEl.classList.toggle("cachee", this.cache === sommet);
    });
  },
  /* symboles sur les côtés lus (bas : entre bas-gauche et bas-droite ; droite : entre bas-droite et haut), et l'égalité */
  majSignes(montrer = true) {
    if (!this.svg?.isConnected) return;
    const etat = this.lireReglages(),
      [signeBas, signeDroite] = this.signes(etat),
      j = this.juste(etat),
      egalite = (/** @type {string} */ signe) => (signe === "=" && j === false ? "≠" : signe);
    const [pHaut, pDroite, pGauche] = GEOMETRIE_DU_TRIANGLE.places,
      mil = (/** @type {[number, number]} */ premier, /** @type {[number, number]} */ second) => [
        (premier[0] + second[0]) / 2,
        (premier[1] + second[1]) / 2,
      ],
      milieuBas = mil(pGauche, pDroite),
      milieuDroite = mil(pDroite, pHaut);
    [
      { milieu: milieuBas, signe: egalite(signeBas) },
      { milieu: milieuDroite, signe: egalite(signeDroite) },
    ].forEach(({ milieu: [x, y], signe }, i) => {
      const signeEl = /** @type {ElementDePage} */ (
        $(`.triangleSigneOperation[data-rang-signe="${i}"]`, /** @type {Element} */ (this.svg))
      );
      signeEl.setAttribute("transform", `translate(${x} ${y})`);
      elementExige("text", signeEl).textContent = signe;
      signeEl.classList.toggle("signeEgal", signe === "=");
      signeEl.classList.toggle("faux", signe === "≠");
      signeEl.style.opacity = montrer ? "1" : "0";
    });
    /* sens de lecture : une flèche sous le côté du bas, puis le long du côté de droite (à l'extérieur du triangle) */
    elementExige(".triangleLecture", this.svg).setAttribute("d", this.fleches(pGauche, pDroite, pHaut));
    elementExige(".triangleLecture", this.svg).style.opacity = montrer ? "" : "0";
    const e = Manipuler.trouver("triangle", ".triangleEgalite");
    if (!e) return;
    const placeDe = (/** @type {number} */ sommet) => this.place(sommet, etat),
      ordre = [2, 1, 0].map(place => /** @type {number} */ ([0, 1, 2].find(sommet => placeDe(sommet) === place))),
      terme = (/** @type {number} */ sommet) => {
        const valeur = this.affiche(sommet);
        return html`<span class="triangleTerme" style="--tc:${GEOMETRIE_DU_TRIANGLE.couleurs[sommet]}">${valeur || "…"}</span>`;
      };
    e.innerHTML = html`${terme(ordre[0])}<span class="triangleSigne${egalite(signeBas) === "≠" ? " faux" : ""}">${egalite(signeBas)}</span>${terme(ordre[1])}<span
      class="triangleSigne${egalite(signeDroite) === "≠" ? " faux" : ""}">${egalite(signeDroite)}</span>${terme(ordre[2])}`;
    e.classList.toggle("bouge", !montrer);
  },
  /** Les deux flèches de sens de lecture : sous le côté du bas, puis le long du côté de droite.
   *  @param {[number, number]} pGauche
   *  @param {[number, number]} pDroite
   *  @param {[number, number]} pHaut */
  fleches(pGauche, pDroite, pHaut) {
    /** Une flèche à l'extérieur du segment « depart » → « arrivee » (le trait et sa pointe).
     *  @param {[number, number]} depart
     *  @param {[number, number]} arrivee */
    const seg = (depart, arrivee) => {
      const longueur = Math.hypot(arrivee[0] - depart[0], arrivee[1] - depart[1]),
        unite = [(arrivee[0] - depart[0]) / longueur, (arrivee[1] - depart[1]) / longueur],
        n = [unite[1], -unite[0]],
        e = 34,
        marge = GEOMETRIE_DU_TRIANGLE.rayon + 14;
      const debutFleche = [depart[0] + unite[0] * marge - n[0] * e, depart[1] + unite[1] * marge - n[1] * e],
        finFleche = [arrivee[0] - unite[0] * marge - n[0] * e, arrivee[1] - unite[1] * marge - n[1] * e];
      const pointe1 = [finFleche[0] - unite[0] * 13 + n[0] * 7, finFleche[1] - unite[1] * 13 + n[1] * 7],
        pointe2 = [finFleche[0] - unite[0] * 13 - n[0] * 7, finFleche[1] - unite[1] * 13 - n[1] * 7];
      return `M${debutFleche[0]} ${debutFleche[1]}L${finFleche[0]} ${finFleche[1]}M${pointe1[0]} ${pointe1[1]}L${finFleche[0]} ${finFleche[1]}L${pointe2[0]} ${pointe2[1]}`;
    };
    return seg(pGauche, pDroite) + seg(pDroite, pHaut);
  },
  /** Après un changement : le triangle, les signes et la capsule sont redessinés. */
  apres() {
    this.dessiner(this.positions());
    this.majSignes();
    Manipuler.acts("triangle");
  },
  /** Le sommet sous un point de l'écran : le plus proche, à moins d'un rond de son centre (sinon null).
   *  @param {number} x
   *  @param {number} y */
  sommetSous(x, y) {
    let /** @type {?number} */ trouve = null,
      distanceMinimale = Infinity;
    /** @type {NodeListOf<SVGElement>} */ (this.svg?.querySelectorAll(".triangleSommet") ?? []).forEach(sommetEl => {
      const cadre = elementExige(".triangleRond", sommetEl).getBoundingClientRect(),
        distance = Math.hypot(cadre.left + cadre.width / 2 - x, cadre.top + cadre.height / 2 - y);
      if (distance < cadre.width * 0.9 && distance < distanceMinimale) {
        distanceMinimale = distance;
        trouve = Number(sommetEl.dataset.sommetNumero);
      }
    });
    return /** @type {?number} */ (trouve);
  },
  /** nombre posé sur un sommet : il arrive en grossissant un peu ; « depuis » est le sommet qu'il quitte
   *  @param {ValeurDeSommet} valeur
   *  @param {number} x
   *  @param {number} y
   *  @param {?number} [depuis] */
  poser(valeur, x, y, depuis = null) {
    const cible = this.sommetSous(x, y);
    if (cible == null) {
      if (depuis != null) {
        this.regler(etat => {
          etat.valeurs[depuis] = null;
        });
        if (this.cache === depuis) this.cache = null;
        this.apres();
      }
      return false;
    }
    if (cible === depuis) return false;
    this.regler(etat => {
      const ancien = etat.valeurs[cible];
      etat.valeurs[cible] = valeur;
      if (depuis != null) etat.valeurs[depuis] = ancien;
    });
    if (this.cache === cible || this.cache === depuis) this.cache = null;
    this.sommetChoisi = null;
    this.apres();
    const dessin = /** @type {Element} */ (this.svg),
      nombreEl = dessin.querySelector(`.triangleSommet[data-sommet-numero="${cible}"] .triangleNombre`);
    Physique.souder(/** @type {Element} */ (nombreEl), { largeur: 0.5, hauteur: 0.5, duree: 360, opacite: 0.3 });
    return true;
  },
  /** @param {number} sommet */
  choisir(sommet) {
    this.sommetChoisi = this.sommetChoisi === sommet ? null : sommet;
    this.dessiner(this.positions());
  },
  /** Relais vers touche() de triangle-gestes.js : Manipuler y envoie les touches du clavier (flèches, chiffres).
   *  @param {KeyboardEvent} evenement */
  touche(evenement) {
    return touche(this, evenement);
  },
  /* trois nombres qui vont ensemble : addition jusqu'à 20, ou multiplication des tables de 2 à 9 */
  hasard() {
    const entre = (/** @type {number} */ mini, /** @type {number} */ maxi) =>
        mini + Math.floor(Math.random() * (maxi - mini + 1)),
      mul = this.lireReglages().ops === "mul";
    const termeA = mul ? entre(2, 9) : entre(1, 10),
      termeB = mul ? entre(2, 9) : entre(1, 10);
    this.cache = null;
    this.sommetChoisi = null;
    this.regler(etat => {
      etat.valeurs = [mul ? termeA * termeB : termeA + termeB, termeA, termeB];
    });
    this.apres();
  },
  /** Les réglages du tiroir : addition ou multiplication, et un nombre de plus à glisser.
   *  @param {HTMLElement} tiroir */
  options(tiroir) {
    const etat = this.lireReglages();
    tiroir.insertAdjacentHTML(
      "beforeend",
      html`<span class="numerationGroupeReglage"><span class="libelleReglage">Opérations</span><span class="boutonsSegmentes"><button class="btn${etat.ops === "add" ? " on" : ""}" data-tro="add"
        title="Addition et soustraction">+ et −</button><button class="btn${etat.ops === "mul" ? " on" : ""}" data-tro="mul" title="Multiplication et division">× et ÷</button></span></span>
      <label class="triangleAutre" title="Un nombre à glisser depuis la réserve (dernière tuile)">Autre nombre <input id="triangleAutreChamp" inputmode="numeric" maxlength="4" value="${etat.autre}"
        autocomplete="off"></label>`
    );
    /** @type {NodeListOf<HTMLElement>} */ (tiroir.querySelectorAll("[data-tro]")).forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(reglages => (reglages.ops = bouton.dataset.tro === "mul" ? "mul" : "add"));
          Manipuler.barre("triangle");
          this.apres();
        })
    );
    const champ = /** @type {HTMLInputElement} */ ($("#triangleAutreChamp", tiroir));
    champ.onkeydown = evenement => evenement.stopPropagation();
    champ.oninput = () => {
      champ.value = champ.value.replace(/\D/g, "").slice(0, 4);
      this.regler(reglages => (reglages.autre = champ.value));
      const tuileAutre = Manipuler.trouver("triangle", ".triangleTuile.autre");
      if (tuileAutre) {
        tuileAutre.dataset.valeurTuile = champ.value;
        tuileAutre.textContent = champ.value || "…";
        tuileAutre.classList.toggle("vide", !champ.value);
      }
    };
  },
  /** Les boutons de la capsule : au hasard, rouler, retourner, cacher un nombre. */
  actions() {
    /**
     * @param {string} id
     * @param {string} icone
     * @param {string} nom
     * @param {string} title
     * @param {() => unknown} faire
     * @param {boolean} [prim] l'action principale de la capsule
     */
    const action = (id, icone, nom, title, faire, prim) => ({ id, icone, nom, title, faire, prim });
    return [
      action("trH", "de", "Au hasard", "Trois nombres qui vont ensemble", () => this.hasard(), true),
      action("trG", "roulerG", "Rouler à gauche", "Faire rouler le triangle vers la gauche (flèche ←)", () =>
        rouler(this, -1)
      ),
      action("trD", "roulerD", "Rouler à droite", "Faire rouler le triangle vers la droite (flèche →)", () =>
        rouler(this, 1)
      ),
      action(
        "trF",
        "retourner",
        "Retourner",
        "Retourner le triangle : les deux parties échangent leurs places (flèche ↑)",
        () => retourner(this)
      ),
      action(
        "trC",
        "cache",
        "Cacher un nombre",
        "Un des trois nombres devient « ? » : un clic sur le sommet le montre",
        () => {
          const posees = [0, 1, 2].filter(sommet => this.lireReglages().valeurs[sommet] != null);
          if (!posees.length) return toast("Posez d'abord des nombres sur le triangle.", "warn");
          this.cache = posees[Math.floor(Math.random() * posees.length)];
          this.sommetChoisi = null;
          this.apres();
        }
      ),
    ];
  },
};

Manipuler.declarerOutil("triangle", TriangleOps);

export { TriangleOps };
