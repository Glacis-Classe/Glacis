/* Tableau Numération, la bande numérique : ses cases, la case du nombre (ou les deux qui l'encadrent), ses flèches, la
   fenêtre de nombres qu'elle montre, adaptée au niveau (CP de 1 en 1, CE1 de 10 en 10, CE2 de 100 en 100). Avec plusieurs
   nombres, la case de chacun porte sa couleur et la bande s'élargit pour les montrer ensemble, si 40 cases y suffisent.
   Couche : fonctions (tableaux/).
   Données : lit et écrit prefs.tableau.maths (debut, fin, pas), par Tableau.regler.
   Accroches : aucune.
   Pourquoi ainsi : sorti de tableau-numeration.js, qui garde le nombre et le tableau ; la fenêtre élargie pour plusieurs
     nombres n'est pas enregistrée : la bande réglée par l'enseignant revient dès qu'il n'en reste qu'un. Membres ajoutés à
     Tableau par declarerPartie. */
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { couleurDuNombre } from "./styles-des-nombres.js";
import { RANGS, reglagesNumeration, Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les nombres que la bande montre : du premier au dernier, de pas en pas ; elargie : plus large que celle qui est réglée,
 *  pour montrer plusieurs nombres ensemble. @typedef {{debut: number, fin: number, pas: number, elargie: boolean}} FenetreDeBande */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{fenetreDeLaBande: () => FenetreDeBande, placesSurLaBande: () => number[], elBande: () => HTMLElement,
 *    majBande: () => void, marquerLesNombres: (bande: ElementDePage, pas: number) => void, cadrerBande: (n: number) => void,
 *    decalerBande: (sens: number) => void, bandeNiveau: (rang?: string) => void,
 *    _nbVu?: number | null}} MembresDeLaBande */

/* bande adaptée au niveau : CP de 1 en 1, CE1 de 10 en 10, CE2 de 100 en 100 (21 cases) */
/** @type {Map<string, number[]>} */
const BANDE_NIV = new Map([
  ["d", [0, 20, 1]],
  ["c", [0, 200, 10]],
  ["m", [0, 2000, 100]],
]);
/** Autant de cases que les Réglages de la Numération en permettent. */
const CASES_AU_PLUS = 40;

/** La classe d'une case : les multiples de 10 pas (« dix ») et de 5 pas (« cinq ») sont marqués.
 *  @param {number} n @param {number} pas */
function classeDeLaCase(n, pas) {
  if (n % (10 * pas) === 0) return "bandeNumeriqueCase dix";
  return n % (5 * pas) === 0 ? "bandeNumeriqueCase cinq" : "bandeNumeriqueCase";
}

/** Une flèche de la bande, qui la décale de dix pas. @param {number} sens −1 vers la gauche, 1 vers la droite
 *  @param {FenetreDeBande} fenetre @returns {HTMLElement} */
function flecheDeLaBande(sens, { pas, elargie }) {
  const cote = sens < 0 ? "gauche" : "droite",
    fleche = /** @type {HTMLButtonElement} */ (
      el(
        "button",
        {
          class: "bandeNavigation",
          title: `Décaler la bande vers la ${cote} (${sens < 0 ? "−" : "+"}${(10 * pas).toLocaleString("fr-FR")})`,
          "aria-label": `Décaler la bande vers la ${cote}`,
          onclick: () => Tableau.decalerBande(sens),
        },
        svg(sens < 0 ? "precedent" : "suivant")
      )
    );
  fleche.disabled = elargie; // elle montre déjà tous les nombres
  return fleche;
}

/** La bande numérique (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDeLaBande & ThisType<TableauEntier>} */ ({
    /** Les nombres à montrer : la fenêtre réglée, ou, avec plusieurs nombres, de quoi les voir tous quand c'est possible. */
    fenetreDeLaBande() {
      const { debut, fin, pas: pasRegle } = this.prefs().maths,
        pas = pasRegle || 1,
        nombres = this.placesSurLaBande().map(place => this.nombres()[place]),
        petit = Math.min(...nombres),
        grand = Math.max(...nombres),
        reglee = { debut, fin, pas, elargie: false };
      if (!this.plusieursNombres() || (petit >= debut && grand <= fin)) return reglee;
      const dixPas = 10 * pas,
        depart = Math.floor(petit / dixPas) * dixPas,
        arrivee = Math.max(Math.ceil(grand / dixPas) * dixPas, depart + fin - debut);
      return arrivee - depart > CASES_AU_PLUS * pas ? reglee : { debut: depart, fin: arrivee, pas, elargie: true };
    },
    /** Construit la bande numérique (boutons de nombres, flèches pour la décaler). */
    elBande() {
      const fenetre = this.fenetreDeLaBande(),
        { debut, fin, pas } = fenetre,
        nombreCases = Math.floor((fin - debut) / pas) + 1,
        bande = el("div", { class: "bande" });
      bande.dataset.fenetre = `${debut}-${fin}`;
      // --nb et --lg règlent la grille de la feuille de style : nombre de cases, et largeur du dernier nombre en caractères (2 au moins)
      bande.style.setProperty("--nb", String(nombreCases));
      bande.style.setProperty("--lg", String(Math.max(2, fin.toLocaleString("fr-FR").length)));
      bande.append(flecheDeLaBande(-1, fenetre));
      // une case par nombre ; un clic pose le nombre
      for (let k = 0; k < nombreCases; k++) {
        const n = debut + k * pas,
          bouton = el("button", { class: classeDeLaCase(n, pas) }, html`${n.toLocaleString("fr-FR")}`);
        bouton.dataset.nombreCase = String(n);
        bouton.onclick = () => this.poserNombre(n);
        bande.append(bouton);
      }
      bande.append(flecheDeLaBande(1, fenetre));
      return bande;
    },
    /** Les nombres que la bande montre : celui qui attend un paquet n'y est pas, sinon la bande donnerait la réponse. */
    placesSurLaBande() {
      return [...this.nombres().keys()].filter(place => !this.echangeAFaire(place));
    },
    /** Met la bande à jour : elle suit le nombre quand il change (pas quand on la décale soi-même), puis marque sa case. */
    majBande() {
      const bande = $("#surfaceDuTableau .bande");
      if (!bande) return;
      const { debut, fin } = this.prefs().maths,
        n = this.nombre(),
        suivre = n !== this._nbVu && this.placesSurLaBande().includes(this.nombreActif());
      if (suivre) this._nbVu = n;
      if (suivre && !this.fenetreDeLaBande().elargie && (n < debut || n > fin)) this.cadrerBande(n);
      const fenetre = this.fenetreDeLaBande();
      if (bande.dataset.fenetre !== `${fenetre.debut}-${fenetre.fin}`) {
        bande.replaceWith(this.elBande());
        return this.majBande();
      }
      this.marquerLesNombres(bande, fenetre.pas);
    },
    /** Marque la case de chaque nombre, ou les deux cases qui l'encadrent ; avec plusieurs nombres, à sa couleur (le nombre
     *  actif en dernier : sa couleur l'emporte si deux nombres partagent une case). */
    marquerLesNombres(bande, pas) {
      const plusieurs = this.plusieursNombres(),
        actif = this.nombreActif(),
        cases = [...bande.querySelectorAll(".bandeNumeriqueCase")];
      for (const element of cases) {
        element.classList.remove("bandeNombreTrouve", "bandeNombreEncadrant");
        element.style.removeProperty("--couleur-du-nombre");
      }
      const places = this.placesSurLaBande();
      places.sort((place, autre) => Number(place === actif) - Number(autre === actif));
      for (const place of places) {
        const n = this.nombres()[place],
          bas = Math.floor(n / pas) * pas,
          juste = n === bas;
        for (const element of cases) {
          const nombre = Number(element.dataset.nombreCase);
          if (nombre !== bas && (juste || nombre !== bas + pas)) continue;
          if (!juste && element.classList.contains("bandeNombreTrouve")) continue; // la case exacte d'un autre nombre
          element.classList.toggle("bandeNombreTrouve", juste);
          element.classList.toggle("bandeNombreEncadrant", !juste);
          if (plusieurs) element.style.setProperty("--couleur-du-nombre", couleurDuNombre(place));
        }
      }
    },
    /* fenêtre de la bande autour du nombre */
    cadrerBande(n) {
      this.regler(reglages => {
        const pas = reglages.maths.pas || 1,
          largeur = Math.max(reglages.maths.fin - reglages.maths.debut, 10 * pas);
        let debut = Math.max(0, Math.floor((n - largeur / 2) / (10 * pas)) * 10 * pas);
        if (n > debut + largeur) debut = Math.ceil((n - largeur) / pas) * pas;
        reglages.maths.debut = debut;
        reglages.maths.fin = debut + largeur;
      });
    },
    /** Décale la bande de dix pas vers la gauche (sens -1) ou la droite (sens 1). */
    decalerBande(sens) {
      this.regler(reglages => {
        const pas = reglages.maths.pas || 1,
          largeur = reglages.maths.fin - reglages.maths.debut,
          lim = 10 * RANGS[reglagesNumeration().rang].valeur;
        let debut = Math.max(0, reglages.maths.debut + sens * 10 * pas);
        if (debut + largeur > lim) debut = Math.max(0, lim - largeur);
        reglages.maths.debut = debut;
        reglages.maths.fin = debut + largeur;
      });
      const bande = $("#surfaceDuTableau .bande");
      if (bande) {
        bande.replaceWith(this.elBande());
        this.majNombre();
      }
    },
    /* bande adaptée au niveau : CP de 1 en 1, CE1 de 10 en 10, CE2 de 100 en 100 (21 cases) */
    bandeNiveau(rang = reglagesNumeration().rang) {
      const [debutNiveau, finNiveau, pas] = BANDE_NIV.get(rang) || [0, 20, 1];
      this.regler(reglages => {
        reglages.maths.debut = debutNiveau;
        reglages.maths.fin = finNiveau;
        reglages.maths.pas = pas;
      });
    },
  })
);
