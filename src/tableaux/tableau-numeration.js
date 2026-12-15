/* Tableau Numération : un seul nombre, montré à la fois par le tableau de numération (1re ligne), la bande numérique
   (case du nombre) et la représentation à manipuler (unités, dizaines…) ; niveaux CP (jusqu'à 100), CE1 (1 000),
   CE2 (10 000) ; clavier (chiffres, flèches, Suppr) ; options (niveau ou profil du cours double, affichage, réglages,
   formes et couleurs, nombre rang par rang).
   Couche : fonctions (tableaux/) ; lit le cours double (eleves/).
   Données : lit et écrit prefs.tableau.maths (par Tableau.regler) et les réglages de numération (ecrireNumeration).
   Accroches : aucune.
   Pourquoi ainsi : sorti de tableaux.js, sans rien changer, pour que tableaux.js n'emploie plus
     les modules du dossier qui l'emploient (boîtes de dix, manipulation) : il en était le carrefour. Membres ajoutés à
     Tableau par declarerPartie. */
import { $, el, esc } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { coursDouble } from "../eleves/eleves-et-appel.js";
import {
  COULEURS_NUM,
  ecrireNumeration,
  NUM_DEFAUT,
  ORDRE_R,
  RANGS,
  rangsActifs,
  reglagesNumeration,
  Tableau,
} from "./tableaux.js";
import { AspectBoites, blocsNombre, styleBoites } from "./dizaines.js";
import { Manip, tailleCaseNiveau } from "./manipulation.js";
import { ReglagesNum } from "./reglages-numeration.js";

/* bande adaptée au niveau : CP de 1 en 1, CE1 de 10 en 10, CE2 de 100 en 100 (21 cases) */
const BANDE_NIV = { d: [0, 20, 1], c: [0, 200, 10], m: [0, 2000, 100] };

/* les flèches du clavier : le réglage qui dit quel rang elles changent, et le sens */
const FLECHES_NUMERATION = new Map([
  ["ArrowUp", ["flechesHautBas", 1]],
  ["ArrowDown", ["flechesHautBas", -1]],
  ["ArrowRight", ["flechesGaucheDroite", 1]],
  ["ArrowLeft", ["flechesGaucheDroite", -1]],
]);

/* le chiffre d'une case de la 1re ligne du tableau : rien devant le nombre, « 0 » aux unités pour zéro */
function chiffreDeLaCase(n, colonne, indice, haut, parRang) {
  if (n === 0) return colonne === "u" ? "0" : "";
  return indice < haut ? "" : String(parRang[colonne]);
}

/** La Numération (membres de Tableau). */
Tableau.declarerPartie({
  /* nombre représenté par les blocs : milliers, centaines, dizaines, unités (le rang le plus haut peut aller jusqu'à 10) */
  nombre() {
    const maths = this.prefs().maths;
    return (maths.mill || 0) * 1000 + (maths.cent || 0) * 100 + (maths.diz || 0) * 10 + (maths.unites || 0);
  },
  maxNombre() {
    const valeur = RANGS[reglagesNumeration().rang].v;
    return valeur * 11 - 1;
  },
  /** Les chiffres du nombre rang par rang (unités, dizaines, centaines, milliers). */
  chiffres(n = this.nombre()) {
    const rangs = rangsActifs(),
      top = rangs.at(-1),
      parRang = { u: 0, d: 0, c: 0, m: 0 };
    n = Math.max(0, Math.min(this.maxNombre(), n));
    for (const k of rangs) parRang[k] = k === top ? Math.floor(n / RANGS[k].v) : Math.floor(n / RANGS[k].v) % 10;
    return parRang;
  },
  /** Pose un nombre : range ses chiffres par rang dans le tableau et redessine. */
  poserNombre(n) {
    const parRang = this.chiffres(n);
    this.regler(x => {
      x.maths.unites = parRang.u;
      x.maths.diz = parRang.d;
      x.maths.cent = parRang.c;
      x.maths.mill = parRang.m;
    });
    this.majNombre();
  },
  /* fixe un chiffre (touches numériques) */
  poserChiffre(rang, k) {
    const top = reglagesNumeration().rang,
      parRang = this.chiffres();
    parRang[rang] = Math.max(0, Math.min(rang === top ? 10 : 9, k));
    this.poserNombre(ORDRE_R.reduce((total, rang) => total + parRang[rang] * RANGS[rang].v, 0));
  },
  /* une unité du rang de plus ou de moins, avec échanges (10 unités = 1 dizaine, 1 centaine = 10 dizaines…) */
  pasRang(rang, sens) {
    if (Manip.actif()) return Manip.pas(rang, sens); // manipulation des cubes (tableaux/manipulation.js)
    const n = this.nombre() + sens * RANGS[rang].v;
    if (n < 0 || n > this.maxNombre()) return;
    this.poserNombre(n);
  },
  /** Met à jour l'affichage (chiffres, tableau, bande) après un changement de nombre. */
  majNombre() {
    const parRang = this.chiffres(),
      n = this.nombre(),
      etat = this.prefs(),
      zone = $("#tbFond .tableauNumerationZone");
    for (const rang of ORDRE_R) {
      const e = $("#toR-" + rang);
      if (e) e.textContent = parRang[rang];
    }
    if (etat.type !== "maths") return;
    if (zone) this.majZoneNumeration(zone, parRang);
    this.majLigneDuNombre(parRang, n);
    /* bande : la case du nombre, ou les deux cases qui l'encadrent ; la bande suit le nombre */
    const bande = $("#tbFond .bande");
    if (bande) {
      const { debut, fin } = etat.maths,
        pas = etat.maths.pas || 1;
      /* la bande suit le nombre quand il change (pas quand on la décale soi-même) */
      const suivre = n !== this._nbVu;
      this._nbVu = n;
      if (suivre && (n < debut || n > fin)) {
        this.cadrerBande(n);
        bande.replaceWith(this.elBande(this.prefs()));
        return this.majNombre();
      }
      const bas = Math.floor(n / pas) * pas,
        juste = n % pas === 0;
      bande.querySelectorAll(".bandeNumeriqueCase").forEach(element => {
        const nombre = +element.dataset.nombreCase;
        element.classList.toggle("bandeNombreTrouve", juste && nombre === n);
        element.classList.toggle("bandeNombreEncadrant", !juste && (nombre === bas || nombre === bas + pas));
      });
    }
  },
  /* les éléments du nombre : la manipulation des cubes quand elle est ouverte, sinon les blocs dessinés */
  majZoneNumeration(zone, parRang) {
    if (typeof Manip !== "undefined" && Manip.actif()) Manip.rendre(zone);
    else {
      zone.classList.remove("manip");
      blocsNombre(zone, parRang, styleBoites(), {
        max: typeof tailleCaseNiveau === "function" ? tailleCaseNiveau(zone) : 110,
      });
    }
  },
  /* tableau : 1re ligne = le nombre (sans zéros devant), sauf pendant qu'on y tape */
  majLigneDuNombre(parRang, n) {
    const row = $("#tbFond .tableauNumerationNombre");
    if (row && !row.contains(document.activeElement)) {
      const colonnes = this.colsTableau(),
        haut = colonnes.findIndex(rang => parRang[rang] > 0);
      row.querySelectorAll("input").forEach((i, indice) => {
        i.value = chiffreDeLaCase(n, colonnes[indice], indice, haut, parRang);
      });
    }
  },
  /** Construit la bande numérique (boutons de nombres, flèches pour la décaler). */
  elBande(etat) {
    // la bande numérique : nombreCases nombres, du début à la fin, de pas en pas
    const pas = etat.maths.pas || 1,
      premier = etat.maths.debut,
      dernier = etat.maths.fin,
      nombreCases = Math.floor((dernier - premier) / pas) + 1;
    // --nb et --lg règlent la grille de la feuille de style : nombre de cases, et largeur du dernier nombre en caractères (2 au moins)
    const bande = el("div", { class: "bande" });
    bande.style.setProperty("--nb", nombreCases);
    bande.style.setProperty("--lg", Math.max(2, dernier.toLocaleString("fr-FR").length));
    // flèche de gauche : décale la bande de dix pas
    bande.append(
      el(
        "button",
        {
          class: "bnNav",
          title: `Décaler la bande vers la gauche (−${(10 * pas).toLocaleString("fr-FR")})`,
          "aria-label": "Décaler la bande vers la gauche",
          onclick: () => this.decalerBande(-1),
        },
        svg("precedent")
      )
    );
    // une case par nombre ; les multiples de 10 pas (« dix ») et de 5 pas (« cinq ») sont marqués ; un clic pose le nombre
    for (let k = 0; k < nombreCases; k++) {
      const n = premier + k * pas,
        bouton = el(
          "button",
          {
            class:
              "bandeNumeriqueCase" +
              (n % (10 * pas) === 0 ? " dix" : "") +
              (n % (5 * pas) === 0 && n % (10 * pas) ? " cinq" : ""),
          },
          n.toLocaleString("fr-FR")
        );
      bouton.dataset.nombreCase = n;
      bouton.onclick = () => this.poserNombre(n);
      bande.append(bouton);
    }
    // flèche de droite : décale la bande de dix pas
    bande.append(
      el(
        "button",
        {
          class: "bnNav",
          title: `Décaler la bande vers la droite (+${(10 * pas).toLocaleString("fr-FR")})`,
          "aria-label": "Décaler la bande vers la droite",
          onclick: () => this.decalerBande(1),
        },
        svg("suivant")
      )
    );
    return bande;
  },
  /** Les rangs affichés comme colonnes du tableau, du plus grand au plus petit. */
  colsTableau() {
    const colonnes = [...rangsActifs()].reverse();
    if (colonnes.length < 2) colonnes.unshift("d");
    return colonnes;
  },
  /* le nombre tapé dans la 1re ligne du tableau devient le nombre courant */
  lireTableau() {
    const colonnes = this.colsTableau(),
      valeurs = [...document.querySelectorAll("#tbFond .tableauNumerationNombre input")].map(i => i.value.trim());
    if (valeurs.some(saisie => saisie && !/^\d{1,2}$/.test(saisie))) return;
    const n = colonnes.reduce((total, rang, colonne) => total + (+valeurs[colonne] || 0) * RANGS[rang].v, 0);
    if (n > this.maxNombre()) return;
    this.poserNombre(n);
  },
  /* fenêtre de la bande autour du nombre */
  cadrerBande(n) {
    this.regler(x => {
      const pas = x.maths.pas || 1,
        largeur = Math.max(x.maths.fin - x.maths.debut, 10 * pas);
      let debut = Math.max(0, Math.floor((n - largeur / 2) / (10 * pas)) * 10 * pas);
      if (n > debut + largeur) debut = Math.ceil((n - largeur) / pas) * pas;
      x.maths.debut = debut;
      x.maths.fin = debut + largeur;
    });
  },
  /** Décale la bande de dix pas vers la gauche (sens -1) ou la droite (sens 1). */
  decalerBande(sens) {
    this.regler(x => {
      const pas = x.maths.pas || 1,
        largeur = x.maths.fin - x.maths.debut,
        lim = 10 * RANGS[reglagesNumeration().rang].v;
      let debut = Math.max(0, x.maths.debut + sens * 10 * pas);
      if (debut + largeur > lim) debut = Math.max(0, lim - largeur);
      x.maths.debut = debut;
      x.maths.fin = debut + largeur;
    });
    const bande = $("#tbFond .bande");
    if (bande) {
      bande.replaceWith(this.elBande(this.prefs()));
      this.majNombre();
    }
  },
  /* niveau : CP (nombres jusqu'à 100), CE1 (1 000), CE2 (10 000) ; tout s'ajuste : touches, bande, nombre */
  choisirNiveau(rang) {
    this._nbVu = null;
    const niveau = { d: "CP", c: "CE1", m: "CE2" }[rang];
    ecrireNumeration({
      ...(this.profils?.numeration(niveau) || NUM_DEFAUT),
      rang,
    });
    this.bandeNiveau(rang);
    this.poserNombre(Math.min(this.nombre(), this.maxNombre()));
    this.rendre();
  },
  /* bande adaptée au niveau : CP de 1 en 1, CE1 de 10 en 10, CE2 de 100 en 100 (21 cases) */
  bandeNiveau(rang = reglagesNumeration().rang) {
    const [debutNiveau, finNiveau, pas] = BANDE_NIV[rang] || BANDE_NIV.d;
    this.regler(x => {
      x.maths.debut = debutNiveau;
      x.maths.fin = finNiveau;
      x.maths.pas = pas;
    });
  },
  /* Numération : un seul nombre, montré à la fois par le tableau (1re ligne), la bande (case du nombre) et la
     représentation (unités, dizaines… à manipuler), toujours là */
  fondMaths(etat, fond) {
    /* un seul nombre, montré à la fois par le tableau (1re ligne), la bande (case du nombre) et la représentation */
    const nombreCols = rangsActifs().length;
    /* la représentation (unités, dizaines… à manipuler) est toujours là */
    {
      const zone = el("div", { class: "tableauNumerationZone" });
      zone.style.right = etat.maths.numeration ? 2.5 + 9.7 * Math.max(2, nombreCols) + "rem" : "1.2rem";
      zone.style.bottom = etat.maths.bande ? "11.6rem" : "5.6rem";
      fond.append(zone);
    }
    if (etat.maths.numeration) {
      const colonnes = this.colsTableau(),
        tableauNum = el("div", { class: "tableNumeration" });
      tableauNum.innerHTML =
        `<div class="enTeteNumeration">${colonnes.map(rang => `<div style="background:var(--c${rang})">${esc(RANGS[rang].nom)}</div>`).join("")}</div>
          <div class="ligneNumeration tableauNumerationNombre" title="Le nombre : tapez-le ici, ou utilisez ` +
        `la bande, les boutons, le ` +
        `clavier">${colonnes
          .map(
            rang =>
              `<input class="celluleNombre" aria-label="Le nombre, colonne ${rang}" ` +
              `maxlength="2" inputmode="numeric" data-rang-champ="${rang}" style="color:var(--c${rang})">`
          )
          .join("")}</div>
          ${[0, 1]
            .map(
              () =>
                `<div class="ligneNumeration">${colonnes
                  .map(
                    rang =>
                      `<input class="celluleNombre" aria-label="Case de la colonne ${rang}" ` +
                      `maxlength="2" inputmode="numeric" style="color:var(--c${rang})">`
                  )
                  .join("")}</div>`
            )
            .join("")}`;
      tableauNum.querySelectorAll(".tableauNumerationNombre input").forEach(i => {
        i.addEventListener("input", () => this.lireTableau());
        i.addEventListener("focus", () => i.select());
        i.addEventListener("blur", () => this.majNombre());
      });
      fond.append(tableauNum);
    }
    if (etat.maths.bande) fond.append(this.elBande(etat));
    requestAnimationFrame(() => this.majNombre());
  },
  /* Numération : niveau (ou profil du cours double), affichage, réglages, formes et couleurs, nombre rang par rang */
  optionsMaths(conteneur, etat) {
    const prefsNum = reglagesNumeration(),
      parRang = this.chiffres(),
      couleurs = COULEURS_NUM[etat.couleursNum] || COULEURS_NUM.classique;
    // niveaux proposés : rang le plus haut, nom du niveau, plus grand nombre
    const NIV = [
      ["d", "CP", "jusqu'à 100"],
      ["c", "CE1", "jusqu'à 1 000"],
      ["m", "CE2", "jusqu'à 10 000"],
    ];
    // pastille qui allume ou éteint l'affichage d'une partie du tableau
    const chip = (k, texte, tit) =>
      `<button class="btn chip${etat.maths[k] ? " on" : ""}" data-aff="${k}" title="${tit}">${esc(texte)}</button>`;
    const boutonsDeNiveau = NIV.map(
      ([rang, niveau, titre]) =>
        `<button class="btn${prefsNum.rang === rang ? " on" : ""}" data-niv="${rang}" title="Nombres ${esc(titre)}">${niveau}</button>`
    ).join("");
    const pastilles =
      chip(
        "numeration",
        "Tableau",
        "Le tableau de numération : sa 1re ligne suit le nombre, les deux autres sont libres"
      ) + chip("bande", "Bande", "La bande numérique : un clic sur une case choisit le nombre");
    // la barre : niveau (sauf en cours double), pastilles « Afficher », boutons de réglages, puis le nombre avec ses boutons − et + par rang
    conteneur.innerHTML =
      `${
        coursDouble()
          ? ""
          : `<span class="numerationGroupeReglage"><span ` +
            `class="libelleReglage">Niveau</span><span ` +
            `class="boutonsSegmentes">${boutonsDeNiveau}</span></span>`
      }
        <span class="numerationGroupeReglage">` +
      `<span class="libelleReglage">Afficher</span>${pastilles}</span>
        <button class="btn nmReg" id="toNumR" title="Bande (début, pas), aspect de la représentation, ` +
      `couleurs, touches du clavier" aria-label="Réglages de la ` +
      `numération">${svg("rouage")}<span class="nmRegT">Réglages</span></button>
        <button class="btn nmReg nmAspect" id="toAspect" title="Représentation (boîte de dix, bûchettes, ` +
      `boulier, monnaie…), forme des jetons et couleur de chaque élément" aria-label="Formes et couleurs des ` +
      `éléments">${svg("palette")}<span class="nmRegT"> Formes et couleurs</span></button>` +
      `<span class="tableauNumerationBarre"></span>
        <span class="numerationGroupeReglage numerationNombreAffiche"><span class="libelleReglage">Nombre</span>${[
          ...rangsActifs(),
        ]
          .reverse()
          .map(
            rang =>
              `<span class="tableauNumerationRang" style="--rc:${couleurs[rang]}">` +
              `<button class="btn" data-rang-numeration="${rang}" data-s="-1" title="Une ${RANGS[rang].sg} de moins">${svg("moins")}</button>` +
              `<span class="numerationChiffre"><b class="cpt" id="toR-${rang}">${parRang[rang]}</b>` +
              `<small>${esc(RANGS[rang].nom)}</small></span>` +
              `<button class="btn" data-rang-numeration="${rang}" data-s="1" title="Une ${RANGS[rang].sg} de plus">${svg("ajouter")}</button></span>`
          )
          .join("")}</span>`;
    // s'il y a des profils de niveau, leurs boutons passent en tête de la barre
    if (this.profils) {
      conteneur.insertAdjacentHTML("afterbegin", this.profils.html());
      this.profils.brancher(conteneur);
    }
    conteneur
      .querySelectorAll("[data-niv]")
      .forEach(bouton => (bouton.onclick = () => this.choisirNiveau(bouton.dataset.niv)));
    // une pastille bascule l'affichage correspondant, puis le tableau est redessiné
    conteneur.querySelectorAll("[data-aff]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const k = bouton.dataset.aff;
          this.regler(x => (x.maths[k] = !x.maths[k]));
          this.rendre();
        })
    );
    conteneur
      .querySelectorAll("[data-rang-numeration]")
      .forEach(bouton => (bouton.onclick = () => this.pasRang(bouton.dataset.rangNumeration, +bouton.dataset.s)));
    $("#toNumR", conteneur).onclick = () => ReglagesNum.ouvrir();
    $("#toAspect", conteneur).onclick = () => AspectBoites.ouvrir(() => Tableau.majNombre());
  },
  /* Numération, selon les réglages : chiffres → un rang ; ↑ ↓ → un rang ; ← → → un rang · 1 puis 0 rapidement = 10 (rang
     le plus haut) · Suppr : retirer les éléments sélectionnés, sinon tout effacer */
  toucheNumeration(evenement) {
    const prefsNum = reglagesNumeration(),
      chiffreTape = /^(?:Digit|Numpad)(\d)$/.exec(evenement.code),
      maintenant = Date.now();
    if (chiffreTape) {
      this.chiffreAuClavier(+chiffreTape[1], prefsNum, maintenant);
      return true;
    }
    const k = evenement.key,
      fleche = FLECHES_NUMERATION.get(k);
    if (fleche) this.pasRang(prefsNum[fleche[0]], fleche[1]);
    /* Suppr (ou ← efface) : retire les éléments sélectionnés ; sans sélection, remet à zéro. Échap vide la sélection. */
    else if (k === "Delete" || k === "Backspace") {
      if (!Manip.supprimerSel()) this.poserNombre(0);
    } else if (k === "Escape" && Manip.choisis.size) Manip.viderSel();
    else return false;
    return true;
  },
  /* un chiffre tapé : 1 puis 0 rapidement font 10 au rang le plus haut */
  chiffreAuClavier(chiffre, prefsNum, maintenant) {
    let n = chiffre;
    if (n === 0 && this._dzPrec === 1 && maintenant - this._dzT < 900 && prefsNum.chiffres === prefsNum.rang) n = 10;
    this._dzPrec = n;
    this._dzT = maintenant;
    this.poserChiffre(prefsNum.chiffres, n);
  },
});
