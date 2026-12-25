/* Aspect des éléments de numération, avec plusieurs nombres dans le tableau : la couleur de chaque nombre, une représentation
   commune ou différente pour chacun ; et quel aspect le panneau montre et enregistre : celui de tous, ou celui du nombre
   qu'on règle.
   Couche : fonctions (tableaux/).
   Données : lit et écrit, par Tableau.regler, prefs.tableau.maths : boitesStyle (l'aspect commun), stylesDesNombres et
     representationsDifferentes.
   Accroches : aucune.
   Pourquoi ainsi : une partie d'AspectBoites (declarerPartie) : dizaines.js, que tout l'aspect emploie, ne peut pas employer
     les nombres du tableau sans boucle. Avec un seul nombre, l'aspect enregistré est celui de toujours. */
import { html } from "../coeur/page.js";
import { AspectBoites, COULEURS_BOITES, styleBoites } from "./dizaines.js";
import { Manip } from "./manipulation.js";
import {
  chacunSaRepresentation,
  choixDesNombres,
  couleurDuNombre,
  reglerLeStyleDuNombre,
  representationsDifferentes,
  stylesDesNombres,
} from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./dizaines.js").StyleBoites} StyleBoites */
/** Ce qu'AspectBoites a déjà et que cette partie emploie. @typedef {{rendre: () => void, apres: (() => void)|null|undefined,
 *    rangeeHtml: (nom: string, cle: string, liste: string[], actuelle: string) => string}} AspectDejaEcrit */
/** Les membres que ce module ajoute à AspectBoites.
 *  @typedef {{nombreMontre: () => number, styleMontre: () => StyleBoites, enregistrerLeStyle: (style: StyleBoites) => void,
 *    titreDesRepresentations: () => string, nombresHtml: () => MorceauHtml | "",
 *    colorerLeNombre: (place: number, teinte: string) => void, brancherLesNombres: (conteneur: HTMLElement) => void,
 *    refaire: () => void}} MembresDesNombres */

/** Ce que chaque nombre peut avoir en propre ; le reste de l'aspect (5 + 5, fond, total) est commun. */
const PROPRES = /** @type {const} */ (["repr", "forme", "sens"]);

/** « 1er nombre », « 2e nombre ». @param {number} place */
const nomDuNombre = place => `${place ? `${place + 1}e` : "1er"} nombre`;

/** L'aspect de chaque nombre : les membres que ce module ajoute à AspectBoites.
 *  @type {MembresDesNombres & ThisType<MembresDesNombres & AspectDejaEcrit>} */
const AspectDesNombres = {
  /** La place du nombre dont le panneau règle la représentation ; 0 (l'aspect commun) si elle est la même pour tous. */
  nombreMontre: () => (chacunSaRepresentation() ? Tableau.nombreActif() : 0),
  styleMontre() {
    return Tableau.plusieursNombres() ? stylesDesNombres()[this.nombreMontre()] : styleBoites();
  },
  /** Enregistre l'aspect réglé dans le panneau. Avec plusieurs nombres, leur couleur est rangée à part (colorerLeNombre) ;
   *  la représentation, la forme et le sens vont au nombre montré. */
  enregistrerLeStyle(style) {
    const place = this.nombreMontre(),
      commun = styleBoites(),
      avant = this.styleMontre();
    if (!Tableau.plusieursNombres())
      return Tableau.regler(reglages => {
        reglages.maths.boitesStyle = style;
      });
    if (PROPRES.some(cle => style[cle] !== avant[cle])) Manip.rangerAuProchainRendu(); // les éléments n'ont plus la même taille
    const { repr, forme, sens } = place ? commun : style;
    Tableau.regler(reglages => {
      reglages.maths.boitesStyle = {
        ...style,
        repr,
        forme,
        sens,
        couleur: commun.couleur,
        couleur2: commun.couleur2,
        couleursDesRangs: commun.couleursDesRangs,
      };
      if (place)
        reglages.maths.stylesDesNombres = choixDesNombres(place, {
          repr: style.repr,
          forme: style.forme,
          sens: style.sens,
        });
    });
  },
  /** Le titre des représentations : celle de tous, ou celle du nombre qu'on règle. */
  titreDesRepresentations() {
    return Tableau.plusieursNombres() && chacunSaRepresentation()
      ? `Représentation du ${nomDuNombre(this.nombreMontre())}`
      : "Représentation";
  },
  /** En tête du panneau, avec plusieurs nombres : la couleur de chacun, puis la même représentation ou la sienne. */
  nombresHtml() {
    if (!Tableau.plusieursNombres()) return "";
    const rangees = Tableau.nombres().map((_, place) =>
      this.rangeeHtml(nomDuNombre(place), `nombre-${place}`, COULEURS_BOITES, couleurDuNombre(place))
    );
    return html`<h4>Couleur de chaque nombre</h4><div class="aspectCouleursParRang">${rangees}</div>
      <label class="boutonBascule"><input type="checkbox" data-representations-differentes ${representationsDifferentes() ? html`checked` : ""}>
        Une représentation différente pour chaque nombre</label>
      ${representationsDifferentes() ? html`<p class="small">Choisissez un nombre (sa pastille, sa ligne ou un de ses éléments), puis sa représentation.</p>` : ""}`;
  },
  /** Donne sa couleur à un nombre. */
  colorerLeNombre(place, teinte) {
    reglerLeStyleDuNombre(place, { couleur: teinte });
    this.refaire();
  },
  /** Branche la case « Une représentation différente » ; les couleurs suivent les rangées du panneau. */
  brancherLesNombres(conteneur) {
    const bascule = /** @type {HTMLInputElement | null} */ (
      conteneur.querySelector("[data-representations-differentes]")
    );
    bascule?.addEventListener("change", () => {
      Manip.rangerAuProchainRendu();
      Tableau.regler(reglages => {
        if (bascule.checked) reglages.maths.representationsDifferentes = true;
        else delete reglages.maths.representationsDifferentes;
      });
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
