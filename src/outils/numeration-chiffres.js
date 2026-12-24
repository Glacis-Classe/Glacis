/* Tableau de numération, mode Chiffres : taper les chiffres dans les cases, les lire, les aides sous le tableau.
   Couche : fonctions (outils/). Emploie coeur/page.js, numeration-aides.js et numeration-noms.js ; employé par
     outils/numeration.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie les lignes de la Numération (chiffres tapés, ligne
     active, aides révélées) ; les réglages restent dans numeration.js.
   Accroches : ajoute ses membres à Numeration par Numeration.declarerPartie ; Numeration.rendreZone choisit le mode.
   Pourquoi ainsi : sorti de numeration.js (fenêtre, réglages, colonnes) comme le mode Matériel (numeration-materiel.js) :
     une partie ajoute des membres à l'objet, elle n'en remplace aucun. */

import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { aidesHtml } from "./numeration-aides.js";
import { chiffresAvantLaVirgule, exempleEntier, Numeration } from "./numeration.js";

/** @typedef {import("./numeration.js").ColonneDeNumeration} ColonneDeNumeration */
/** @typedef {import("./numeration.js").TableauDeNumeration} TableauDeNumeration */
/** @typedef {import("./numeration-aides.js").NombreLu} NombreLu */
/** Le mode Chiffres : les cases à remplir, la capsule, la lecture d'une ligne et les aides.
 *  @typedef {{rendreChiffres: () => void,
 *    chiffresHtml: (colonnes: ColonneDeNumeration[], nombreColonnes: number, nombreEntieres: number) => MorceauHtml,
 *    capsuleChiffres: (nombreEntieres: number) => MorceauHtml,
 *    brancherChiffres: (zone: HTMLElement, nombreColonnes: number) => void, brancherCases: (zone: HTMLElement) => void,
 *    majLigne: (rang: number) => void, valeur: (ligne: string[]) => NombreLu,
 *    placer: (saisie: string, hasard?: boolean) => void, hasard: () => string, majAides: () => void}} MembresDesChiffres */

Numeration.declarerPartie(
  /** @satisfies {MembresDesChiffres & ThisType<TableauDeNumeration>} */ ({
    /** ---------- mode Chiffres ---------- */
    rendreChiffres() {
      const zone = $("#zoneDeNumeration", this.corps);
      if (!zone) return;
      const colonnes = this.colonnes(),
        nombreColonnes = colonnes.length,
        nombreEntieres = this.ent();
      if (!this.lignes) {
        this.lignes = [Array(nombreColonnes).fill("")];
        this.act = 0;
      }
      this.act = Math.min(this.act, this.lignes.length - 1);
      zone.innerHTML = html`${this.chiffresHtml(colonnes, nombreColonnes, nombreEntieres)}`;
      this.brancherChiffres(zone, nombreColonnes);
      this.brancherCases(zone);
      this.majAides();
    },
    /** Le tableau des chiffres, les aides à révéler et la zone de résultat. */
    chiffresHtml(colonnes, nombreColonnes, nombreEntieres) {
      const virg = (/** @type {string[]} */ ligne) => ligne.slice(nombreEntieres).some(Boolean);
      return html`<div class="numerationTableauBloc"><table class="numerationTableau" style="--n:${nombreColonnes}"><thead>${this.teteHtml(colonnes)}</thead><tbody>${
        /** @type {string[][]} */ (this.lignes).map(
          (ligne, rang) =>
            html`<tr class="${rang === this.act ? "elementCourant" : ""}">${colonnes.map(
              (colonne, i) =>
                html`<td data-rang-colonne="${colonne.k}" \
              class="${this.colonneSurlignee === i ? "numerationSurligne" : ""}${colonne.rang === 0 && this.dec() ? " virgule" : ""}"><input class="numerationChiffre" aria-label="Chiffre, \
ligne ${rang + 1}, colonne ${i + 1}" data-rangee-chiffre="${rang}" data-colonne-chiffre="${i}" maxlength="1" inputmode="numeric" value="${ligne[i]}"
  autocomplete="off">${colonne.rang === 0 && virg(ligne) ? html`<i class="virguleDeTableau">,</i>` : ""}</td>`
            )}</tr>`
        )
      }</tbody></table></div>
      <div class="numerationBarreDesAides"><span class="titreDeGroupe">Révéler</span>${[
        ["lire", "Lecture"],
        ["unites", "Unités de numération"],
        ["decomp", "Décomposition"],
        ["combien", "Combien de… ?"],
        ["materiel", "Matériel"],
        ["monnaie", "Monnaie"],
        ["droite", "Droite graduée"],
        ["doigts", "Doigts et dés"],
      ].map(
        ([cle, libelle]) =>
          html`<button class="btn${this.aides.has(cle) ? " on" : ""}" data-aide="${cle}">${libelle}</button>`
      )}</div>
      <div class="numerationResultatBloc" id="numerationResultat"></div>`;
    },
    /** La capsule du mode Chiffres : le nombre à écrire, « Placer » (action principale), le hasard, une ligne de plus ou de moins. */
    capsuleChiffres(nombreEntieres) {
      const n = /** @type {string[][]} */ (this.lignes).length;
      return html`<input type="text" id="numerationChampNombre" placeholder="${this.dec() ? "3,25" : exempleEntier(nombreEntieres)}" inputmode="decimal" autocomplete="off" \
aria-label="Nombre à placer">
      <button type="button" class="btn actionPrincipale" id="numerationPlacer" title="Écrire ce nombre dans la ligne choisie">Placer</button>
      <button type="button" class="boutonPictogramme" id="numerationHasard" title="Un nombre au hasard" aria-label="Un nombre au hasard">${svg("de")}</button>
      ${n < 5 || n > 1 ? html`<span class="filet"></span>` : ""}${
        n < 5
          ? html`<button type="button" class="boutonPictogramme" id="numerationAjouter" title="Ajouter une ligne (comparer, ranger…)" \
            aria-label="Ajouter une ligne">${svg("ajouter")}</button>`
          : ""
      }${
        n > 1
          ? html`<button type="button" class="boutonPictogramme" id="numerationSupprimer" title="Retirer la ligne choisie" aria-label="Retirer la ligne choisie">${svg("moins")}</button>`
          : ""
      }`;
    },
    /** Branche la capsule (nombre à écrire, hasard, lignes) et le surlignage des colonnes. */
    brancherChiffres(zone, nombreColonnes) {
      const fenetre = this.racine();
      Panneaux.capsule(fenetre, this.capsuleChiffres(this.ent()));
      zone
        .querySelectorAll("th[data-col]")
        .forEach(titre => (titre.onclick = () => this.surligner(+(/** @type {string} */ (titre.dataset.col)))));
      $("#numerationSupprimer", fenetre)?.addEventListener("click", () => {
        /** @type {string[][]} */ (this.lignes).splice(this.act, 1);
        this.act = Math.max(0, this.act - 1);
        this.rendreChiffres();
      });
      zone.querySelectorAll("[data-aide]").forEach(
        element =>
          (element.onclick = () => {
            const k = /** @type {string} */ (element.dataset.aide);
            this.aides.has(k) ? this.aides.delete(k) : this.aides.add(k);
            element.classList.toggle("on");
            this.majAides();
          })
      );
      const champNombre = /** @type {HTMLInputElement} */ ($("#numerationChampNombre", fenetre));
      champNombre.onkeydown = evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") {
          evenement.preventDefault();
          this.placer(champNombre.value);
        }
      };
      elementExige("#numerationPlacer", fenetre).onclick = () => this.placer(champNombre.value);
      elementExige("#numerationHasard", fenetre).onclick = () => this.placer(this.hasard(), true);
      $("#numerationAjouter", fenetre)?.addEventListener("click", () => {
        /** @type {string[][]} */ (this.lignes).push(Array(nombreColonnes).fill(""));
        this.act = /** @type {string[][]} */ (this.lignes).length - 1;
        this.rendreChiffres();
        $(`.numerationChiffre[data-rangee-chiffre="${this.act}"]`, zone)?.focus();
      });
    },
    /** chaque case : chiffre au clavier, flèches, retour arrière ; Entrée sort de la saisie */
    brancherCases(zone) {
      /** @type {NodeListOf<HTMLInputElement>} */ (zone.querySelectorAll(".numerationChiffre")).forEach(champ => {
        const rang = +(/** @type {string} */ (champ.dataset.rangeeChiffre)),
          colonne = +(/** @type {string} */ (champ.dataset.colonneChiffre)),
          ligne = /** @type {string[][]} */ (this.lignes)[rang];
        /** Passe à la case voisine (« decalage » : 1 à droite, −1 à gauche). */
        const aller = (/** @type {number} */ decalage) => {
          const voisine = /** @type {?HTMLInputElement} */ (
            zone.querySelector(
              `.numerationChiffre[data-rangee-chiffre="${rang}"][data-colonne-chiffre="${colonne + decalage}"]`
            )
          );
          voisine?.focus();
          voisine?.select();
        };
        champ.onfocus = () => {
          champ.select();
          if (this.act !== rang) {
            this.act = rang;
            zone
              .querySelectorAll("tbody tr")
              .forEach((rangee, indice) => rangee.classList.toggle("elementCourant", indice === rang));
            this.majAides();
          }
        };
        champ.onkeydown = evenement => {
          evenement.stopPropagation();
          if (/^\d$/.test(evenement.key)) {
            evenement.preventDefault();
            ligne[colonne] = evenement.key;
            this.majLigne(rang);
            aller(1);
          } else if (evenement.key === "Backspace" || evenement.key === "Delete") {
            evenement.preventDefault();
            ligne[colonne] = "";
            this.majLigne(rang);
            if (evenement.key === "Backspace") aller(-1);
          } else if (evenement.key === "Enter") champ.blur();
          else if (evenement.key === "ArrowRight") {
            evenement.preventDefault();
            aller(1);
          } else if (evenement.key === "ArrowLeft") {
            evenement.preventDefault();
            aller(-1);
          } else if (evenement.key === "ArrowDown" || evenement.key === "ArrowUp") {
            evenement.preventDefault();
            const voisine = zone.querySelector(
              `.numerationChiffre[data-rangee-chiffre="${rang + (evenement.key === "ArrowDown" ? 1 : -1)}"][data-colonne-chiffre="${colonne}"]`
            );
            voisine?.focus();
          } else if (evenement.key.length === 1) evenement.preventDefault();
        };
      });
    },
    /** après une frappe : valeurs et virgule de la ligne, sans tout redessiner (le curseur reste en place) */
    majLigne(rang) {
      const zone = /** @type {ElementDePage} */ ($("#zoneDeNumeration", this.corps)),
        ligne = /** @type {string[][]} */ (this.lignes)[rang],
        nombreEntieres = this.ent();
      zone.querySelectorAll(`.numerationChiffre[data-rangee-chiffre="${rang}"]`).forEach((element, i) => {
        element.value = ligne[i];
      });
      const cellule = zone.querySelectorAll(`.numerationChiffre[data-rangee-chiffre="${rang}"]`)[nombreEntieres - 1]
        ?.parentElement;
      if (cellule && this.dec()) {
        const virgule = ligne.slice(nombreEntieres).some(Boolean),
          virguleAffichee = cellule.querySelector(".virguleDeTableau");
        if (virgule && !virguleAffichee) cellule.append(el("i", { class: "virguleDeTableau" }, html`,`));
        if (!virgule) virguleAffichee?.remove();
      }
      this.majAides();
    },
    /** lecture d'une ligne : {ent (BigInt-free : nombre), decs (chiffres), vide} */
    valeur(ligne) {
      const nombreEntieres = this.ent(),
        partieEntiere = ligne.slice(0, nombreEntieres),
        partieDecimale = ligne.slice(nombreEntieres);
      const premier = partieEntiere.findIndex(Boolean),
        entS =
          premier < 0
            ? ""
            : partieEntiere
                .slice(premier)
                .map(chiffre => chiffre || "0")
                .join("");
      const dernier = partieDecimale.map(Boolean).lastIndexOf(true),
        decS =
          dernier < 0
            ? ""
            : partieDecimale
                .slice(0, dernier + 1)
                .map(chiffre => chiffre || "0")
                .join("");
      return { vide: !entS && !decS, ent: entS ? +entS : 0, entS: entS || "0", decS };
    },
    /** écrire un nombre dans la ligne active : unités dans la colonne des unités */
    placer(saisie, hasard) {
      saisie = String(saisie)
        .trim()
        .replace(/[\s  ]/g, "")
        .replace(".", ",");
      if (!/^\d+(,\d+)?$/.test(saisie))
        return toast(
          this.dec() ? "Écrivez un nombre, par exemple 3,25 ou 1500." : "Écrivez un nombre entier, par exemple 35.",
          "warn"
        );
      let [e, decimales = ""] = saisie.split(",");
      e = e.replace(/^0+(?=\d)/, "");
      decimales = decimales.replace(/0+$/, "");
      const nombreEntieres = this.ent(),
        nombreDecimales = this.dec();
      if (e.length > nombreEntieres)
        return toast(`Ce nombre a ${e.length} chiffres avant la virgule : ajoutez des colonnes (Colonnes +).`, "warn");
      if (decimales.length > nombreDecimales)
        return toast(
          nombreDecimales
            ? `Ce nombre a ${decimales.length} chiffres après la virgule : ajoutez des colonnes (Après la virgule +).`
            : "Pour les nombres à virgule, ajoutez des colonnes « Après la virgule ».",
          "warn"
        );
      const ligne = Array(nombreEntieres + nombreDecimales).fill("");
      [...e].forEach((chiffre, i) => (ligne[nombreEntieres - e.length + i] = chiffre));
      [...decimales].forEach((chiffre, i) => (ligne[nombreEntieres + i] = chiffre));
      if (e === "0" && decimales) ligne[nombreEntieres - 1] = "0";
      /** @type {string[][]} */ (this.lignes)[this.act] = ligne;
      if (!hasard) /** @type {HTMLInputElement} */ ($("#numerationChampNombre", this.racine())).value = "";
      this.rendreChiffres();
    },
    /** Tire un nombre au hasard, adapté au niveau et aux colonnes. */
    hasard() {
      const nombreEntieres = this.ent(),
        nombreDecimales = this.dec(),
        niveau = this.niveau();
      const nombreE = chiffresAvantLaVirgule(niveau, nombreEntieres),
        chiffres = (/** @type {number} */ n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10));
      let e = chiffres(nombreE);
      if (niveau === "GS") {
        e = [Math.floor(Math.random() * 3), Math.floor(Math.random() * 10)];
        if (!e[0]) e = [e[1] || 7];
      }
      if (e.length > 1 && !e[0]) e[0] = 1 + Math.floor(Math.random() * 9);
      if (nombreEntieres > 2 && Math.random() < 0.4) e[1 + Math.floor(Math.random() * (e.length - 1))] = 0; // un zéro intercalé, de temps en temps
      let decimales = nombreDecimales ? chiffres(1 + Math.floor(Math.random() * nombreDecimales)) : [];
      if (decimales.length) decimales[decimales.length - 1] ||= 1 + Math.floor(Math.random() * 9);
      return e.join("") + (decimales.length ? "," + decimales.join("") : "");
    },
    /** ---------- les aides, sous le tableau ---------- */
    majAides() {
      const resultat = $("#numerationResultat", this.corps);
      if (!resultat) return;
      const ligne = this.lignes?.[this.act];
      const valeurs = ligne && this.valeur(ligne);
      if (!valeurs || valeurs.vide || !this.aides.size) {
        resultat.innerHTML = this.aides.size ? html`<p class="small">Écrivez un nombre dans le tableau.</p>` : html``;
        return;
      }
      resultat.innerHTML = html`${aidesHtml(valeurs, this.aides, this.niveau())}`;
    },
  })
);
