/* Réglettes Cuisenaire : réglettes de 1 à 10 sur un tapis d'unités.
   Couche : fonctions (outils/). Emploie aussi tableaux/ (Surcouche.ouvrir : l'encre posée sur le tableau).
   Données : lit et écrit la section « manipuler » des préférences par Manipuler.regler ; rgPrefs borne les réglages
     relus d'un fichier.
   Accroches : s'inscrit à Manipuler (declarerOutil « reglettes ») ; écoute « tbi:change » ; mouvements de
     coeur/physique.js ; Surcouche pour l'encre du tableau.
   Pourquoi ainsi (demandes et décisions d'origine) :
   OUTIL « RÉGLETTES CUISENAIRE » (17 novembre 2026) : un outil de glisser-déposer aux effets visuels fluides
   (comme la balance des nombres), qui reprend les cuisenaires avec toutes les fonctions conseillées. Fenêtre du menu Outils (Manipuler, outils/manipuler.js), après le Triangle.
   · La boîte (à gauche) : les réglettes de 1 à 10 en escalier, aux couleurs du commerce (1 blanche, 2 rouge, 3 vert
     clair, 4 rose, 5 jaune, 6 vert foncé, 7 noire, 8 marron, 9 bleue, 10 orange) ; « 1 à 5 » pour commencer.
   · Le tapis : une grille d'unités ; une réglette occupe des cases entières (x, y : case de son bout gauche). Prise,
     elle se soulève (ombre plus large), suit le doigt avec un léger retard (ressort amorti) et pivote un peu selon
     l'endroit où on la tient et la direction du geste, comme une baguette qu'on fait glisser sur une table. Une
     silhouette en pointillés montre où elle va se poser : aimantée au bout d'une réglette de la rangée (à moins de
     3/4 d'unité), sinon sur la case la plus proche ; une place prise la décale à la place libre la plus proche.
     Lâchée, elle glisse jusqu'à sa place, se tasse un peu et pousse doucement ses voisines. Lâchée hors du tapis ou
     sur la boîte, elle y retourne en rapetissant.
   · Un train (réglettes bout à bout sur une rangée) se déplace d'un bloc par sa poignée, à sa gauche.
   · Un clic sur la boîte : la réglette vole au bout du dernier train (sinon sur la rangée suivante). Un clic sur une
     réglette posée : son nombre apparaît un instant (nombres cachés).
   · Comparer : chaque rangée se tasse à gauche (glissement en ressort, rangée après rangée) et l'écart avec le plus long
     train apparaît en pointillés, avec sa longueur ; un clic sur l'écart y pose la réglette qui le comble (10 au plus).
   · Escalier : les réglettes de la boîte tombent l'une après l'autre, de la plus petite à la plus grande.
   · Affichage (ligne de réglages) : nombres, marques d'unités (étayage), quadrillage, règle graduée de 0 au bord du
     tapis (un train qui part de 0 projette sa longueur sur la règle : lien avec la demi-droite graduée) ;
     « Écrire les calculs » : 5 + 2 = 7 au bout de chaque train ; en mode TBI, « Écrire » ouvre la surcouche.
   · Mouvements : ressorts amortis, gestes et boucle d'images communs aux outils à manipuler (coeur/physique.js : un
     objet en vol est une simulation de Physique.animer à quatre oscillateurs ; refus : Physique.secouer ; voisines
     poussées : Physique.aimanter). Mouvements réduits (ou mode léger) : tout se pose d'un coup, sans vol ni rebond.
   État : prefs.manipuler.reglettes = {reglettes:[{numero, longueur, x, y}] (numero : numéro propre
   à la réglette), gamme (5 ou 10), afficherNombres, unites, quad, regle, calc, comparer} ; ↶ remet les réglettes (pas l'affichage). Le reste vit en mémoire. */
import { Crochets } from "../coeur/crochets.js";
import { $, html } from "../coeur/page.js";
import { CUISENAIRE } from "./couleurs-cuisenaire.js";
import { Manipuler, MP_DEFAUT } from "./manipuler.js";

/** @typedef {import("./reglettes-calculs.js").GeometrieDuTapis} GeometrieDuTapis */
/** @typedef {import("./reglettes-calculs.js").TrainDeReglettes} TrainDeReglettes */
/** @typedef {import("./reglettes-vol.js").MembresDesVols} MembresDesVols */
/** @typedef {import("./reglettes-vol.js").VolDeReglettes} VolDeReglettes */
/** @typedef {import("./reglettes-tapis.js").MembresDuTapis} MembresDuTapis */
/** @typedef {import("./reglettes-options.js").MembresDesActions} MembresDesActions */
/** Une réglette posée : son numéro propre, sa longueur (1 à 10) et la case de son bout gauche.
 *  @typedef {{numero: number, longueur: number, x: number, y: number}} Reglette */
/** Les réglages des réglettes (prefs.manipuler.reglettes) : les réglettes posées, la boîte (1 à 5 ou 1 à 10) et ce
 *  qu'on voit.
 *  @typedef {{reglettes: Reglette[], gamme: 5 | 10, afficherNombres: boolean, unites: boolean, quad: boolean,
 *    regle: boolean, calc: boolean, comparer: boolean}} PreferencesDeReglettes */
/** Un écart du mode Comparer : la case où finit le train, sa rangée et la longueur qui manque.
 *  @typedef {{x: number, y: number, longueur: number}} EcartDeTrain */
/** Les réglettes : les membres écrits ici (les autres viennent des trois parties).
 *  @typedef {{declarerPartie(partie: PartieDObjet<ReglettesEntieres>): void,
 *    geometrie: GeometrieDuTapis | null,
 *    cachees: Set<number>,
 *    vols: Set<VolDeReglettes>,
 *    prise: VolDeReglettes | null,
 *    ecartsMontres: Set<string>,
 *    lireReglages(): PreferencesDeReglettes,
 *    regler(modification: (reglages: PreferencesDeReglettes) => void): void,
 *    plan(): ElementDePage | null,
 *    zone(): ElementDePage | null,
 *    numeroMax(reglages?: PreferencesDeReglettes): number,
 *    pieceHtml(valeur: number, cls?: string, attrs?: string, style?: string): string,
 *    rendre(contenant: ElementDePage & {_rgRo?: ResizeObserver}): void,
 *    quitter(): void,
 *    reprendre(): void,
 *    boite(): void,
 *    mesurer(): GeometrieDuTapis | null,
 *    trains(reglages?: PreferencesDeReglettes): TrainDeReglettes[],
 *    ecarts(trains: TrainDeReglettes[]): EcartDeTrain[],
 *    brancher(plan: HTMLElement, trains: TrainDeReglettes[]): void}} MembresDeBaseDesReglettes */
/** Les réglettes entières. @typedef {MembresDeBaseDesReglettes & MembresDesVols & MembresDuTapis &
 *    MembresDesActions} ReglettesEntieres */

/** Les réglettes : couleurs, noms, aimantation (3/4 d'unité), nombre maximal et taille du tapis. */
const REGLETTES = {
  couleur: CUISENAIRE.couleur,
  texte: CUISENAIRE.texte,
  nom: CUISENAIRE.nom,
  aimant: 0.75,
  max: 150,
  colonneMax: 60,
  rangeeMax: 30,
};
/** réglages relus et bornés (appelé par mpPrefs) : pas deux réglettes sur une même case, un numéro propre par réglette
 *  @param {Partial<PreferencesDeReglettes> | undefined} reglagesLus
 *  @returns {PreferencesDeReglettes} */
function rgPrefs(reglagesLus) {
  const relus = { ...MP_DEFAUT.reglettes, ...(reglagesLus && typeof reglagesLus === "object" ? reglagesLus : {}) };
  const ent = (/** @type {number} */ nombre, /** @type {number} */ mini, /** @type {number} */ maxi) =>
      Number.isInteger(nombre) && nombre >= mini && nombre <= maxi,
    casesOccupees = new Set(),
    liste = /** @type {Reglette[]} */ ([]);
  // chaque réglette relue est contrôlée (valeur de 1 à 10, place dans le tapis) ; celle qui chevauche une autre est ignorée
  for (const reglette of (Array.isArray(relus.reglettes) ? relus.reglettes : []).slice(0, REGLETTES.max)) {
    if (
      !reglette ||
      !ent(reglette.longueur, 1, 10) ||
      !ent(reglette.x, 0, REGLETTES.colonneMax) ||
      !ent(reglette.y, 0, REGLETTES.rangeeMax)
    )
      continue;
    const cases = Array.from({ length: reglette.longueur }, (_, i) => reglette.y * 1000 + reglette.x + i);
    if (cases.some(numero => casesOccupees.has(numero))) continue;
    cases.forEach(numero => casesOccupees.add(numero));
    liste.push({
      numero: ent(reglette.numero, 1, 1e7) ? reglette.numero : 0,
      longueur: reglette.longueur,
      x: reglette.x,
      y: reglette.y,
    });
  }
  // chaque réglette a un numéro unique : un numéro absent ou déjà pris est remplacé par un nouveau, à la suite du plus grand
  const numerosVus = new Set();
  let numeroMax = 0;
  liste.forEach(reglette => {
    if (reglette.numero && !numerosVus.has(reglette.numero)) {
      numerosVus.add(reglette.numero);
      numeroMax = Math.max(numeroMax, reglette.numero);
    } else reglette.numero = 0;
  });
  liste.forEach(reglette => {
    if (!reglette.numero) reglette.numero = ++numeroMax;
  });
  // la boîte propose les réglettes de 1 à 5 ou de 1 à 10 (gamme) ; le reste sont des réglages d'affichage
  return {
    reglettes: liste,
    gamme: relus.gamme === 5 ? 5 : 10,
    afficherNombres: relus.afficherNombres !== false,
    unites: !!relus.unites,
    quad: relus.quad !== false,
    regle: !!relus.regle,
    calc: !!relus.calc,
    comparer: !!relus.comparer,
  };
}
/** les trains : réglettes bout à bout sur une rangée, de gauche à droite
 *  @param {PreferencesDeReglettes} reglages */
function trainsDuTapis(reglages) {
  const rangs = /** @type {Map<number, Reglette[]>} */ (new Map()),
    out = /** @type {TrainDeReglettes[]} */ ([]);
  reglages.reglettes.forEach(reglette => {
    if (!rangs.has(reglette.y)) rangs.set(reglette.y, []);
    /** @type {Reglette[]} */ (rangs.get(reglette.y)).push(reglette);
  });
  rangs.forEach((rangee, indice) => {
    rangee.sort((/** @type {Reglette} */ premier, /** @type {Reglette} */ second) => premier.x - second.x);
    let train = /** @type {TrainDeReglettes | null} */ (null);
    rangee.forEach(reglette => {
      if (train && reglette.x === train.x + train.longueur) {
        train.numeros.push(reglette.numero);
        train.longueurs.push(reglette.longueur);
        train.longueur += reglette.longueur;
      } else {
        train = {
          y: indice,
          x: reglette.x,
          longueur: reglette.longueur,
          numeros: [reglette.numero],
          longueurs: [reglette.longueur],
        };
        out.push(train);
      }
    });
  });
  return out;
}
/** écarts (Comparer) : rangées d'un seul train, parties du même bout que le plus long
 *  @param {TrainDeReglettes[]} trains
 *  @returns {EcartDeTrain[]} */
function ecartsDuTapis(trains) {
  const nombreParRangee = new Map();
  trains.forEach(train => nombreParRangee.set(train.y, (nombreParRangee.get(train.y) || 0) + 1));
  const seuls = trains.filter(train => nombreParRangee.get(train.y) === 1);
  if (seuls.length < 2) return [];
  const plusLongSeul = seuls.reduce((plusLong, train) => (train.longueur > plusLong.longueur ? train : plusLong));
  return seuls
    .filter(train => train !== plusLongSeul && train.x === plusLongSeul.x && train.longueur < plusLongSeul.longueur)
    .map(train => ({ x: train.x + train.longueur, y: train.y, longueur: plusLongSeul.longueur - train.longueur }));
}
// les vols, le tapis et les actions sont ajoutés au chargement par declarerPartie : d'où le passage par unknown
/** Les réglettes (outil de manipulation, dans Manipuler) : poser, assembler, comparer des longueurs. */
const Reglettes = /** @type {ReglettesEntieres} */ (
  /** @type {unknown} */ (
    /** @satisfies {MembresDeBaseDesReglettes & ThisType<ReglettesEntieres>} */ ({
      /** Les réglettes en vol, le tapis et les actions sont écrits dans outils/reglettes-vol.js, reglettes-tapis.js et
       *  reglettes-options.js : ils ajoutent leurs membres ici, sans en remplacer un. */
      declarerPartie(partie) {
        for (const nom of Object.keys(partie)) {
          if (Object.hasOwn(this, nom))
            throw new Error(`Reglettes.${nom} existe déjà : une partie ajoute, elle ne remplace pas`);
          /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[nom] =
            /** @type {Record<string, unknown>} */ (partie)[nom];
        }
      },
      geometrie: null,
      cachees: new Set(),
      vols: new Set(),
      prise: null,
      ecartsMontres: new Set(),
      lireReglages() {
        return Manipuler.lireReglages().reglettes;
      },
      regler(modification) {
        Manipuler.regler(manip => modification(manip.reglettes));
      },
      plan() {
        return Manipuler.trouver("reglettes", ".planDeReglettes");
      },
      zone() {
        return Manipuler.trouver("reglettes", ".zoneDeReglettes");
      },
      numeroMax(reglages = Reglettes.lireReglages()) {
        return reglages.reglettes.reduce((plusGrand, reglette) => Math.max(plusGrand, reglette.numero), 0);
      },
      pieceHtml(valeur, cls = "", attrs = "", style = "") {
        return html`<div class="reglette${cls}" style="--rc:${REGLETTES.couleur[valeur]};--rt:${REGLETTES.texte[valeur]};--v:${valeur};${style}"${attrs}><span>${valeur}</span></div>`;
      },

      /** ---------- dessin ---------- */
      rendre(contenant) {
        if (!$(".zoneDeReglettes", contenant)) {
          contenant.innerHTML = html`<div class="zoneDeReglettes" data-tour="manipuler.reglettes"><div class="boiteDeReglettes" role="group" aria-label="Boîte de réglettes"></div>
        <div class="planDeReglettes" role="group" aria-label="Tapis des réglettes"></div></div>`;
          if (!contenant._rgRo) {
            contenant._rgRo = new ResizeObserver(() => {
              if (contenant.isConnected) this.disposer();
            });
            contenant._rgRo.observe(contenant);
          }
        }
        this.boite();
        this.disposer({ flip: true });
      },
      /** Quitte l'outil : les vols en cours se terminent, plus rien n'est caché ni retenu. */
      quitter() {
        [...this.vols].forEach(vol => this.terminer(vol));
        this.cachees.clear();
        this.prise = null;
        this.ecartsMontres.clear();
      },
      /* après ↶ ou « Tout enlever » : les vols en cours se posent d'un coup */
      reprendre() {
        [...this.vols].forEach(vol => this.terminer(vol));
        this.cachees.clear();
      },
      /** Dessine la boîte : une réglette de chaque longueur, à glisser sur le tapis. */
      boite() {
        const boite = Manipuler.trouver("reglettes", ".boiteDeReglettes"),
          reglages = this.lireReglages();
        if (!boite) return;
        boite.innerHTML = html`${Array.from({ length: reglages.gamme }, (_, i) => i + 1).map(
          valeur =>
            html`<button type="button" class="piocheDeReglettes" data-valeur="${valeur}"
          title="Réglette ${REGLETTES.nom[valeur]} (${valeur}) : la glisser sur le tapis (un clic : au bout du dernier train)"
          aria-label="Réglette ${REGLETTES.nom[valeur]}, ${valeur}">${this.pieceHtml(valeur)}</button>`
        )}<span class="reglettesBoiteNom">Réglettes</span>`;
        boite
          .querySelectorAll(".piocheDeReglettes")
          .forEach(
            pioche =>
              (pioche.onpointerdown = evenement =>
                this.saisir(evenement, { longueur: +(/** @type {string} */ (pioche.dataset.valeur)), pioche }))
          );
      },
      /* taille d'une unité : tout le contenu tient (20 unités sur 8 rangées au moins), la règle en dessous */
      mesurer() {
        const plan = this.plan(),
          reglages = this.lireReglages();
        if (!plan) return null;
        const largeur = plan.clientWidth,
          hauteur = plan.clientHeight,
          bas = reglages.regle ? 1.7 : 0;
        const xMax = Math.max(20, ...reglages.reglettes.map(reglette => reglette.x + reglette.longueur)),
          yMax = Math.max(8, ...reglages.reglettes.map(reglette => reglette.y + 1));
        const unite = Math.max(
          14,
          Math.min(88, Math.floor(Math.min(largeur / (xMax + 1), hauteur / (yMax + 1 + bas))))
        );
        const colonnes = Math.max(xMax, Math.floor(largeur / unite - 1)),
          rangees = Math.max(yMax, Math.floor(hauteur / unite - 1 - bas));
        return {
          unite: unite,
          colonnes: colonnes,
          rangees,
          bas,
          origineX: Math.round((largeur - colonnes * unite) / 2),
          origineY: Math.round((hauteur - (rangees + bas) * unite) / 2),
        };
      },
      /** les trains : réglettes bout à bout sur une rangée, de gauche à droite */
      trains(reglages = Reglettes.lireReglages()) {
        return trainsDuTapis(reglages);
      },
      ecarts: ecartsDuTapis,
      /** Branche les réglettes, leurs poignées de train et les écarts du tapis. */
      brancher(plan, trains) {
        plan
          .querySelectorAll(".reglette[data-numero]")
          .forEach(
            element =>
              (element.onpointerdown = evenement =>
                this.saisir(evenement, { numeros: [+(/** @type {string} */ (element.dataset.numero))] }))
          );
        plan.querySelectorAll(".poigneeDeTrain").forEach(
          poignee =>
            (poignee.onpointerdown = evenement => {
              const train = trains.find(
                train =>
                  train.y === +(/** @type {string} */ (poignee.dataset.rangee)) &&
                  train.x === +(/** @type {string} */ (poignee.dataset.colonne))
              );
              if (train) this.saisir(evenement, { numeros: train.numeros });
            })
        );
        plan
          .querySelectorAll(".ecartDeTrain")
          .forEach(
            bouton =>
              (bouton.onclick = () =>
                this.combler(
                  +(/** @type {string} */ (bouton.dataset.colonne)),
                  +(/** @type {string} */ (bouton.dataset.rangee)),
                  +(/** @type {string} */ (bouton.dataset.valeur))
                ))
          );
      },
    })
  )
);
Crochets.sur("tbi:change", () => {
  if (Manipuler.ouvert("reglettes")) Manipuler.acts("reglettes");
});

Manipuler.declarerOutil("reglettes", Reglettes, rgPrefs);

export { REGLETTES, rgPrefs, Reglettes };
