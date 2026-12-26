/* « Formes et couleurs » : pour quel nombre on règle l'aspect des éléments. En tête du panneau, « Tous les nombres » ou l'un des
   trois, posé ou pas encore : la représentation, les jetons et le sens qu'on choisit ensuite vont à lui seul, ou à tous,
   aussitôt, même si ses éléments sont déjà posés, réunis ou en paquets. Les couleurs suivent le même choix.
   Couche : fonctions (tableaux/).
   Données : lit et écrit, par Tableau.regler, prefs.tableau.maths : boitesStyle (l'aspect commun), stylesDesNombres et
     representationsDifferentes.
   Accroches : aucune.
   Pourquoi ainsi : on choisit d'abord pour qui, puis quoi : rien à cocher, rien à ajouter avant. « Tous les nombres » est le
     choix de départ, et donne ce que le panneau a toujours donné. Une partie d'AspectBoites (declarerPartie) :
     dizaines.js, que tout l'aspect emploie, ne peut pas employer les nombres du tableau sans boucle. */
import { html } from "../coeur/page.js";
import { AspectBoites, COULEURS_BOITES, styleBoites } from "./dizaines.js";
import { Manip } from "./manipulation.js";
import {
  CLES_DE_LA_FORME,
  couleurDuNombre,
  formesDifferentes,
  NOMBRES_AU_PLUS,
  oublierLesFormesPropres,
  proposerDesFormesDifferentes,
  reglerLeStyleDuNombre,
  styleDuNombre,
} from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./dizaines.js").StyleBoites} StyleBoites */
/** Ce qu'AspectBoites a déjà et que cette partie emploie. @typedef {{rendre: () => void, apres: (() => void)|null|undefined,
 *    rangeeHtml: (nom: string, cle: string, liste: string[], actuelle: string) => string}} AspectDejaEcrit */
/** Les membres que ce module ajoute à AspectBoites. pourQui : la place du nombre qu'on règle ; null : tous.
 *  @typedef {{pourQui: number | null, reglerPour: (place: number | null) => void,
 *    styleMontre: () => StyleBoites, enregistrerLeStyle: (style: StyleBoites) => void,
 *    pourQuiHtml: () => MorceauHtml, remarqueHtml: () => MorceauHtml, couleursDesNombresHtml: () => MorceauHtml | "",
 *    colorerLeNombre: (place: number, teinte: string) => void, brancherLesNombres: (conteneur: HTMLElement) => void,
 *    refaire: () => void}} MembresDesNombres */

/** « 1er nombre », « 2e nombre ». @param {number} place */
const nomDuNombre = place => `${place ? `${place + 1}e` : "1er"} nombre`;

/** L'aspect de chaque nombre : les membres que ce module ajoute à AspectBoites.
 *  @type {MembresDesNombres & ThisType<MembresDesNombres & AspectDejaEcrit>} */
const AspectDesNombres = {
  pourQui: null,
  /** Le panneau règle ce nombre (null : tous) ; déjà posé, il devient aussi celui que règlent la bande et les boutons. */
  reglerPour(place) {
    this.pourQui = place;
    if (place !== null) Tableau.choisirNombre(place);
    this.rendre();
  },
  /** L'aspect que montre le panneau : celui du nombre réglé, ou l'aspect commun ; sans représentation si les nombres n'ont pas
   *  tous la même forme. */
  styleMontre() {
    if (this.pourQui !== null) return styleDuNombre(this.pourQui);
    return formesDifferentes() ? { ...styleBoites(), repr: "" } : styleBoites();
  },
  /** Enregistre l'aspect réglé dans le panneau : la forme va au nombre réglé, ou à tous (chacun perd alors la sienne) ; le
   *  reste (5 + 5, fond, total) est commun. La couleur d'un nombre est rangée à part (colorerLeNombre). */
  enregistrerLeStyle(style) {
    const place = this.pourQui,
      commun = styleBoites(),
      avant = this.styleMontre(),
      nouvelleForme = CLES_DE_LA_FORME.some(cle => style[cle] !== avant[cle]),
      forme = { repr: style.repr || commun.repr, forme: style.forme, sens: style.sens },
      formeCommune = place === null ? forme : { repr: commun.repr, forme: commun.forme, sens: commun.sens },
      { couleur, couleur2, couleursDesRangs } = this.couleursDesNombresHtml() ? commun : style;
    /** Écrit les réglages. */
    const enregistrer = () => {
      if (nouvelleForme && place === null) oublierLesFormesPropres();
      if (nouvelleForme && place !== null) reglerLeStyleDuNombre(place, forme);
      Tableau.regler(reglages => {
        reglages.maths.boitesStyle = { ...style, ...formeCommune, couleur, couleur2, couleursDesRangs };
      });
    };
    if (nouvelleForme) Manip.changerDeForme(enregistrer);
    else enregistrer();
  },
  /** En tête du panneau : pour quel nombre, avec une remarque quand elle est utile. */
  pourQuiHtml() {
    /** @param {number | null} place @param {string} nom */
    const boutonHtml = (place, nom) => {
      const choisi = this.pourQui === place,
        pose = place === null || place < Tableau.nombres().length;
      return html`<button type="button" class="btn${choisi ? " on" : ""}${pose ? "" : " nombreAVenir"}" data-aspect-pour="${place ?? ""}"
        aria-pressed="${choisi}">${nom}</button>`;
    };
    const boutons = Array.from({ length: NOMBRES_AU_PLUS }, (_, place) => boutonHtml(place, nomDuNombre(place)));
    return html`<div class="boutonsSegmentes choixDuNombreARegler" role="group" aria-label="Pour quel nombre">${boutonHtml(null, "Tous les nombres")}${boutons}</div>
      ${this.remarqueHtml()}`;
  },
  /** Sous le choix du nombre : des formes différentes en un clic, comment revenir à une seule, ou un nombre à venir. */
  remarqueHtml() {
    if (this.pourQui !== null && this.pourQui >= Tableau.nombres().length)
      return html`<p class="small">Le ${nomDuNombre(this.pourQui)} n'est pas encore posé : il aura cette forme dès que vous l'ajouterez.</p>`;
    if (this.pourQui !== null) return html``;
    if (formesDifferentes())
      return html`<p class="small">Les nombres n'ont pas tous la même forme. En choisir une ici la donne à tous.</p>`;
    return html`<button type="button" class="btn" data-formes-differentes>Une forme différente pour chaque nombre</button>`;
  },
  /** La couleur du nombre réglé, ou de chaque nombre posé ; rien pour un nombre seul : ses rangs ont chacun la leur. */
  couleursDesNombresHtml() {
    const seul = !Tableau.plusieursNombres();
    if (seul && !this.pourQui) return "";
    const places = this.pourQui === null ? Tableau.nombres().map((_, place) => place) : [this.pourQui],
      rangees = places.map(place =>
        this.rangeeHtml(nomDuNombre(place), `nombre-${place}`, COULEURS_BOITES, couleurDuNombre(place))
      );
    return html`<div class="aspectCouleursParRang">${rangees}</div>`;
  },
  /** Donne sa couleur à un nombre. */
  colorerLeNombre(place, teinte) {
    reglerLeStyleDuNombre(place, { couleur: teinte });
    this.refaire();
  },
  /** Branche le choix du nombre et les formes différentes ; les couleurs suivent les rangées du panneau. */
  brancherLesNombres(conteneur) {
    /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-aspect-pour]")).forEach(bouton => {
      const place = bouton.dataset.aspectPour;
      bouton.onclick = () => this.reglerPour(place ? Number(place) : null);
    });
    conteneur.querySelector("[data-formes-differentes]")?.addEventListener("click", () => {
      Manip.changerDeForme(proposerDesFormesDifferentes);
      this.refaire();
    });
  },
  /** Redessine le panneau et ce qui en dépend. */
  refaire() {
    this.rendre();
    this.apres?.();
  },
};
AspectBoites.declarerPartie(AspectDesNombres);
const aspect = /** @type {MembresDesNombres & AspectDejaEcrit} */ (/** @type {unknown} */ (AspectBoites));

/** Le nombre actif a changé (pastille, ligne, élément touché) : le panneau, s'il en règle un seul, règle celui-là. */
function suivreLeNombreActif() {
  if (aspect.pourQui !== null) aspect.pourQui = Tableau.nombreActif();
  aspect.rendre();
}

export { suivreLeNombreActif };
