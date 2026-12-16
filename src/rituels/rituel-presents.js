/* RITUEL « LES PRÉSENTS » : le nombre d'élèves présents, en dizaines et unités.
   Couche : fonctions (rituels/).
   Données : lit l'appel du jour (eleves, absents) et l'aspect des boîtes du tableau de numération ; n'écrit rien.
   Accroches : aucune (onglet-rituels.js redessine l'onglet quand l'appel change).
   Pourquoi ainsi : ajoute ses membres à l'objet de l'onglet (Rituels.rendrePresents) par declarerPartie, comme avant,
     quand il était écrit dans problemes.js. */

import { $, html } from "../coeur/page.js";
import { absents, eleves } from "../eleves/eleves-et-appel.js";
import { COULEURS_NUM, Tableau } from "../tableaux/tableaux.js";
import { AspectBoites, dizaines, styleBoites } from "../tableaux/dizaines.js";
import { Rituels } from "./onglet-rituels.js";

Rituels.declarerPartie({
  /* ----- Les présents ----- */
  cache: false,
  /** Dessine le rituel « Les présents » : nombre d'élèves présents en dizaines et unités. */
  rendrePresents() {
    const options = $("#ritOpts"),
      zone = $("#ritZone");
    const n = eleves().length - absents().length,
      nombreAbsents = absents().length;
    options.innerHTML = html`<button class="btn${this.cache ? " on" : ""}" id="prCache">${this.cache ? "Montrer le nombre" : "Cacher le nombre (on compte d'abord)"}</button>
      <button class="btn" id="presentationAspectBoites">Aspect des boîtes…</button>`;
    const nombreDizaines = Math.floor(n / 10),
      nombreUnites = n % 10,
      couleurs = COULEURS_NUM[Tableau.prefs().couleursNum] || COULEURS_NUM.classique;
    zone.innerHTML = html`<div class="presentationNombreJour"><div class="presT">Aujourd'hui, nous sommes <b class="${this.cache ? "masque" : ""}">${this.cache ? "?" : n}</b>.</div>
      <div class="presB" id="presentationBoites"></div>
      <div class="presD${this.cache ? " masque" : ""}"><div class="tableNumeration petit"><div class="enTeteNumeration"><div style="background:${couleurs.d}">dizaines</div><div style="background:${couleurs.u}">unités</div></div>
        <div class="ligneNumeration"><div class="celluleNombre" style="color:${couleurs.d}">${nombreDizaines}</div><div class="celluleNombre" style="color:${couleurs.u}">${nombreUnites}</div></div></div>
        <div class="presE">${n} = ${nombreDizaines * 10} + ${nombreUnites}<br><span>${nombreDizaines} dizaine${nombreDizaines > 1 ? "s" : ""} et ${nombreUnites} unité${nombreUnites > 1 ? "s" : ""}</span>${nombreAbsents ? html`<br><small>${nombreAbsents} absent${nombreAbsents > 1 ? "s" : ""}</small>` : ""}</div></div></div>`;
    dizaines(
      $("#presentationBoites"),
      Math.floor(n / 10),
      n % 10,
      { ...styleBoites(), total: false },
      { total: false, max: 90 }
    );
    $("#prCache").onclick = () => {
      this.cache = !this.cache;
      this.rendre();
    };
    $("#presentationAspectBoites").onclick = () => AspectBoites.ouvrir(() => this.rendre());
    $("#presentationAspectBoites").textContent = "Représentation…";
  },
});
