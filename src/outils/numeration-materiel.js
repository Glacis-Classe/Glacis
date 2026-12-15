/* Tableau de numération, mode Matériel : cubes, barres, plaques et gros cubes dans chaque colonne, réserve de blocs à
   glisser, grouper 10 → 1 et casser 1 → 10 (animés).
   Couche : fonctions (outils/).
   Données : aucune écrite ; l'état de la séance (this.cpt : blocs par colonne) vit dans Numeration, jamais enregistré.
   Accroches : aucune.
   Pourquoi ainsi : un seul objet Numeration, écrit en deux fichiers (numeration.js : réglages, mode Chiffres, aides ;
   ce fichier : mode Matériel) par Numeration.declarerPartie ; Numeration.rendreZone choisit le mode. Mouvements communs :
   coeur/physique.js (chute avec rebond, accueil de la colonne, secousse de refus, retour qui se cale), rien en mode léger. */
import { $, el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { NUM_BLOC, NUM_PLEIN, NUM_RANGS, NUM_UN_BLOC, rangAuSingulier, rangAvecArticle } from "./numeration-noms.js";
import { dessinBlocs, NUM_COUL } from "./numeration-dessin.js";
import { Mouv } from "../coeur/animations.js";
import { Physique } from "../coeur/physique.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Numeration } from "./numeration.js";
import { Manipuler } from "./manipuler.js";

/* un nombre de blocs au hasard pour une colonne : 1 à 3 dans la plus grande, sinon de quoi faire des échanges
   (5 à 24 unités, 1 à 15 des autres) */
function compteAuHasard(colonne, estLaPremiere) {
  if (estLaPremiere) return Math.floor(Math.random() * 3) + 1;
  return Math.floor(Math.random() * (colonne.rang === 0 ? 20 : 15)) + (colonne.rang === 0 ? 5 : 1);
}

/* le nombre écrit en chiffres et en lettres ; un rappel s'il reste plus de 9 blocs dans une colonne */
function nombreAfficheHtml(n, range) {
  const rappel = range
    ? ""
    : `<div class="small">Plus de 9 dans une colonne : on fait des groupes de dix pour écrire le nombre avec des chiffres.</div>`;
  return (
    `<div class="numerationNombreAffiche"><b>${n.toLocaleString("fr-FR")}</b> ` +
    `<span class="nmLet">${nombreEnLettres(n)}</span>${rappel}</div>`
  );
}

/* le bouton « 10 font 1 » d'une colonne qui a dix blocs ou plus et une colonne à sa gauche (rien sinon) */
function grouperDixHtml(colonne, i, nombreDeBlocs) {
  if (!(i > 0 && nombreDeBlocs >= 10)) return "";
  return (
    `<button class="btn${nombreDeBlocs >= 10 ? " prop" : ""}" data-groupe-dix="${i}" title="Grouper ` +
    `dix ${NUM_RANGS[colonne.rang]} pour ` +
    `faire ${rangAvecArticle(NUM_RANGS[colonne.rang + 1] || "")}">${svg("precedent")} 10 font 1</button>`
  );
}

/* le bouton « 1 font 10 » d'une colonne qui a au moins un bloc et une colonne à sa droite (rien sinon) */
function casserUnHtml(colonne, i, nombreDeBlocs) {
  if (!(colonne.rang > 0 && nombreDeBlocs > 0)) return "";
  return (
    `<button class="btn" data-k="${i}" title="Casser ${rangAvecArticle(NUM_RANGS[colonne.rang])} ` +
    `en dix ${NUM_RANGS[colonne.rang - 1]}">1 font 10 ${svg("suivant")}</button>`
  );
}

Numeration.declarerPartie({
  /* ---------- mode Matériel ---------- */
  COUL: NUM_COUL,
  /* le dessin des blocs : numeration-dessin.js, pour que la fleur des nombres le trace sans passer par Numeration */
  dessin(rang, n) {
    return dessinBlocs(rang, n);
  },
  /** Dessine tout le matériel : colonnes de blocs, compteurs, échanges et réserve. */
  rendreMateriel() {
    const zone = $("#nmZone", this.corps);
    if (!zone) return;
    const colonnes = this.colonnes(),
      nombreColonnes = colonnes.length;
    document.querySelectorAll(".nmChute").forEach(element => element.remove()); // un bloc qui tombait est déjà à sa place dans le nouveau dessin
    if (!this.cpt || this.cpt.length !== nombreColonnes) this.cpt = Array(nombreColonnes).fill(0);
    const compteurs = this.cpt,
      rangs = colonnes.map(colonne => colonne.rang),
      des = rangs.map(rang => this.dessin(rang, compteurs[nombreColonnes - 1 - rang]));
    const largeur = Math.max(150, ...des.map(dessin => dessin.w)),
      hauteur = Math.max(110, ...des.map(dessin => dessin.h));
    zone.innerHTML = this.materielHtml(colonnes, compteurs, des, largeur, hauteur, nombreColonnes);
    this.brancherBlocs(zone, compteurs, nombreColonnes);
    this.brancherSaisie(zone, colonnes, nombreColonnes);
    this.brancherVoir();
  },
  /** Le HTML du matériel : les piles de blocs, les compteurs et les boutons « 10 font 1 ». */
  materielHtml(colonnes, compteurs, des, largeur, hauteur, nombreColonnes) {
    return `<div class="nmTab nmMat"><table class="numerationTableau" style="--n:${nombreColonnes}"><thead>${this.tete(colonnes)}</thead><tbody>
      <tr class="nmPile">${colonnes
        .map(
          (colonne, i) =>
            `<td class="k-${colonne.k}${this.colonneSurlignee === i ? " hl" : ""}" data-i="${i}">` +
            `<svg viewBox="-4 -4 ${largeur + 8} ${hauteur + 8}" preserveAspectRatio="xMidYMin meet">${des[i].s}</svg></td>`
        )
        .join("")}</tr>
      <tr class="nmCpt">${colonnes
        .map(
          (colonne, i) =>
            `<td class="k-${colonne.k}${compteurs[i] > 9 ? " trop" : ""}">` +
            `<button class="btn mini" data-m="${i},-1"${compteurs[i] ? "" : " disabled"}>${svg("moins")}</button>` +
            `<b>${compteurs[i]}</b>` +
            `<button class="btn mini" data-m="${i},1"${compteurs[i] >= 39 ? " disabled" : ""}>${svg("ajouter")}</button></td>`
        )
        .join("")}</tr>
      <tr class="nmEch">${colonnes
        .map(
          (colonne, i) =>
            `<td>${grouperDixHtml(colonne, i, compteurs[i])}${casserUnHtml(colonne, i, compteurs[i])}</td>`
        )
        .join("")}</tr>
      </tbody></table></div>
      ${this.reserve(colonnes)}
      <div class="nmRes nmMatRes">${this.phraseMat()}</div>`;
  },
  /* + et − d'une colonne, blocs à saisir, réserve, groupements */
  brancherBlocs(zone, compteurs, nombreColonnes) {
    zone
      .querySelectorAll("th[data-col]")
      .forEach(entete => (entete.onclick = () => this.surligner(+entete.dataset.col)));
    zone.querySelectorAll("[data-m]").forEach(
      element =>
        (element.onclick = () => {
          const [i, chiffre] = element.dataset.m.split(",").map(Number);
          if (chiffre > 0) {
            const numero = element.getBoundingClientRect();
            this.ajouterBloc(i, numero.left + numero.width / 2, numero.top + numero.height / 2, true);
            return;
          }
          compteurs[i] = Math.max(0, compteurs[i] + chiffre);
          this.voir = false;
          this.rendreMateriel();
        })
    );
    zone
      .querySelectorAll(".nmPile td")
      .forEach(
        cellule =>
          (cellule.onpointerdown = evenement =>
            this.prendre(evenement, +cellule.dataset.i, evenement.target.closest?.("g[data-bloc-numero]")))
      );
    zone.querySelectorAll(".nmPileR").forEach(pile => {
      pile.onpointerdown = evenement => this.prendreReserve(evenement, +pile.dataset.rangPile, pile);
      pile.onclick = evenement => {
        if (!evenement.detail)
          this.ajouterBloc(nombreColonnes - 1 - +pile.dataset.rangPile, ...this.centre(pile), true);
      };
    }); // au clavier (Entrée, Espace) : un de plus
    zone
      .querySelectorAll("[data-groupe-dix]")
      .forEach(element => (element.onclick = () => this.grouper(+element.dataset.groupeDix)));
    zone.querySelectorAll("[data-k]").forEach(element => (element.onclick = () => this.casser(+element.dataset.k)));
  },
  /* saisie d'un nombre, hasard, collection en vrac, tout grouper */
  /** La capsule du mode Matériel : le nombre à construire, « Placer » (action principale), le hasard, la collection en vrac,
   *  tout grouper. @param {number[]} C les blocs de chaque colonne */
  capsuleMateriel(compteurs, nombreColonnes) {
    const bouton = (id, nom, icone, plus = "") =>
      `<button type="button" class="btnIc" id="${id}" title="${esc(nom)}" aria-label="${esc(nom)}"${plus}>${svg(icone)}</button>`;
    return `<input type="text" id="numerationChampNombre" placeholder="${nombreColonnes > 2 ? "235" : "34"}" inputmode="numeric" autocomplete="off" aria-label="Nombre à construire">
      <button type="button" class="btn actionPrincipale" id="numerationPlacer" title="Construire ce nombre avec le matériel">Placer</button>
      ${bouton("numerationHasard", "Un nombre au hasard, bien rangé", "de")}<span class="filet"></span>${bouton("nmVr", "Une collection en vrac : plus de 9 dans certaines colonnes", "panier")}
      ${bouton("nmTg", "Tout grouper : faire tous les groupes de dix, un par un", "paquet", compteurs.some((compteur, i) => i > 0 && compteur > 9) ? "" : " disabled")}`;
  },
  /** Branche la saisie d'un nombre : il est posé d'un coup dans les colonnes. */
  brancherSaisie(zone, colonnes, nombreColonnes) {
    const rang = this.racine();
    Panneaux.capsule(rang, this.capsuleMateriel(this.cpt, nombreColonnes));
    const nIn = $("#numerationChampNombre", rang);
    /** Pose le nombre tapé dans les colonnes (« saisie » : ses chiffres), ou refuse s'il est vide ou trop long. */
    const poser = saisie => {
      saisie = String(saisie)
        .replace(/\D/g, "")
        .replace(/^0+(?=\d)/, "");
      if (!saisie) return toast("Écrivez un nombre entier.", "warn");
      if (saisie.length > nombreColonnes)
        return toast(`Il faut ${saisie.length} colonnes pour ce nombre : ajoutez-en (Colonnes +).`, "warn");
      this.cpt = Array(nombreColonnes).fill(0);
      [...saisie].forEach((chiffre, indice) => (this.cpt[nombreColonnes - saisie.length + indice] = +chiffre));
      nIn.value = "";
      this.voir = false;
      this.rendreMateriel();
    };
    nIn.onkeydown = evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        poser(nIn.value);
      }
    };
    $("#numerationPlacer", rang).onclick = () => poser(nIn.value);
    $("#numerationHasard", rang).onclick = () => poser(this.hasard());
    $("#nmVr", rang).onclick = () => {
      this.cpt = colonnes.map((colonne, i) => compteAuHasard(colonne, i === 0 && nombreColonnes > 1));
      this.voir = false;
      this.rendreMateriel();
    };
    $("#nmTg", rang).onclick = () => this.toutGrouper();
  },
  /* ---------- réserve de blocs et glisser-déposer (outils « vivants », 17 novembre 2026) ----------
     Mouvements communs (coeur/physique.js) : chute avec rebond (tomber), accueil de la colonne (accueillir), secousse de
     refus (secouer), retour qui se cale (aimanter). Les blocs sont des dessins SVG : leur chute et leur retour sont joués
     par une copie fixe (.nmChute) posée à leur place, le vrai bloc restant caché jusqu'à l'arrivée. Rien en mode léger. */
  OFFS: [
    [
      [0, 14],
      [16, 14],
      [8, 0],
    ],
    [
      [0, 0],
      [14, 0],
      [28, 0],
    ],
    [
      [20, 0],
      [10, 6],
      [0, 12],
    ],
    [
      [12, 0],
      [0, 12],
    ],
  ], // tas de 3, 3, 3 et 2 blocs
  ECH: [0.09, 0.036, 0.036, 0.04], // rem par unité du dessin, dans la réserve
  /* la colonne qui propose « 10 font 1 » : la plus à droite qui a 10 blocs ou plus et une colonne à sa gauche (−1 sinon) */
  proposee() {
    const compteurs = this.cpt;
    for (let i = compteurs.length - 1; i > 0; i--) if (compteurs[i] >= 10) return i;
    return -1;
  },
  /** La réserve de blocs : un bloc de chaque rang à glisser vers les colonnes. */
  reserve(colonnes) {
    const proposition = this.proposee(),
      nombreColonnes = colonnes.length,
      nom = proposition < 0 ? "" : NUM_BLOC[nombreColonnes - 1 - proposition];
    return `<div class="nmRsv" role="group" aria-label="Réserve de blocs"><span class="nmRsvN">Réserve${
      proposition < 0
        ? "" // la manière de faire est dans les bulles du « ? » (charte § 14, article 7)
        : `<small class="nmProp" role="status">10 ${esc(nom)}s font 1 ${NUM_BLOC[nombreColonnes - proposition]} : appuyez sur « 10 font 1 ».</small>`
    }</span>${colonnes.map(colonne => this.pileDeReserve(colonne)).join("")}</div>`;
  },
  /* un bloc de la réserve, dessiné en pile, à glisser vers une colonne */
  pileDeReserve(colonne) {
    const dessin = this.dessin(colonne.rang, 1),
      decalages = this.OFFS[colonne.rang],
      echelles = this.ECH[colonne.rang],
      largeur = Math.max(...decalages.map(decalage => decalage[0])) + dessin.w + 4,
      hauteur = Math.max(...decalages.map(decalage => decalage[1])) + dessin.h + 4;
    const nom = NUM_UN_BLOC[colonne.rang],
      valeur = (10 ** colonne.rang).toLocaleString("fr-FR"),
      bulleDeLaPile = `${nom[0].toUpperCase() + nom.slice(1)} (vaut ${valeur}) : la glisser dans une colonne (un clic : un de plus)`,
      taille = `width:${(largeur * echelles).toFixed(2)}rem;height:${(hauteur * echelles).toFixed(2)}rem`,
      pile = decalages.map(([x, y]) => `<g transform="translate(${x} ${y})">${dessin.s}</g>`).join("");
    return (
      `<button type="button" class="nmPileR" data-rang-pile="${colonne.rang}" title="${bulleDeLaPile}" ` +
      `aria-label="Réserve : ${esc(nom)}, vaut ${valeur}">\n        <svg viewBox="-2 -2 ${largeur} ${hauteur}" ` +
      `style="${taille}">${pile}</svg><span>${NUM_BLOC[colonne.rang]}</span><small>vaut ${valeur}</small></button>`
    );
  },
  centre(e) {
    const numero = e.getBoundingClientRect();
    return [numero.left + numero.width / 2, numero.top + numero.height / 2];
  },
  cellule(i) {
    return this.corps?.querySelector(`.nmPile td[data-i="${i}"]`) || null;
  },
  /* un bloc de rang r tel qu'il est dessiné dans sa colonne (même échelle, 44 à 190 px) : html et taille de la copie qui suit le doigt */
  blocVol(rang, k = 1) {
    const dessin = this.dessin(rang, 1),
      svg = this.corps?.querySelector(`.nmPile td[data-i="${this.colonnes().length - 1 - rang}"] svg`),
      largeur = dessin.w + 4,
      hauteur = dessin.h + 4;
    let e = Math.max(0.5, svg?.getScreenCTM?.()?.a || 1.5);
    const cote = Math.max(largeur, hauteur) * e;
    if (cote < 44) e *= 44 / cote;
    else if (cote > 190) e *= 190 / cote;
    return {
      html: `<svg viewBox="-2 -2 ${largeur} ${hauteur}">${dessin.s}</svg>`,
      w: largeur * e * k,
      h: hauteur * e * k,
    };
  },
  /* la colonne (numéro) sous le point (x, y) de l'écran, −1 hors du tableau */
  colonneSous(x, y) {
    const tab = this.corps?.querySelector(".nmMat .numerationTableau");
    if (!tab) return -1;
    const cadreTableau = tab.getBoundingClientRect();
    if (x < cadreTableau.left || x > cadreTableau.right || y < cadreTableau.top || y > cadreTableau.bottom) return -1;
    return [...tab.querySelectorAll(".nmPile td")].findIndex(cellule => {
      const numero = cellule.getBoundingClientRect();
      return x >= numero.left && x <= numero.right;
    });
  },
  /* la colonne visée pendant le geste est entourée */
  viser(x, y) {
    const numeroCol = x < 0 ? -1 : this.colonneSous(x, y);
    this.corps
      ?.querySelectorAll(".nmPile td")
      .forEach((cellule, i) => cellule.classList.toggle("vise", i === numeroCol));
  },
  /* appui sur une colonne : un bloc du tableau qu'on emporte, ou (sans bloc, ou sans bouger) un clic : un de plus */
  prendre(evenement, i, groupe) {
    const rang = this.colonnes()[i]?.rang;
    if (rang == null) return;
    const clic = () => this.ajouterBloc(i, evenement.clientX, evenement.clientY, false);
    if (!groupe) return Manipuler.glisser(evenement, { html: "", w: 1, h: 1, poser: () => false, clic });
    const volBloc = this.blocVol(rang);
    Manipuler.glisser(evenement, {
      html: volBloc.html,
      w: volBloc.w,
      h: volBloc.h,
      depart: () => {
        groupe.style.opacity = "0";
      },
      bouge: e => this.viser(e.clientX, e.clientY),
      poser: (x, y) => this.lacher({ rang: rang, i, groupe: groupe }, x, y),
      annule: () => {
        groupe.style.opacity = "";
        this.viser(-1, -1);
      },
      clic,
    });
  },
  /** Glisser un bloc de la réserve : une copie suit la souris, lâchée sur une colonne elle y tombe. */
  prendreReserve(evenement, rang, pile) {
    const volBloc = this.blocVol(rang),
      i = this.colonnes().length - 1 - rang;
    Manipuler.glisser(evenement, {
      html: volBloc.html,
      w: volBloc.w,
      h: volBloc.h,
      bouge: e => this.viser(e.clientX, e.clientY),
      poser: (x, y) => this.lacher({ rang: rang }, x, y),
      annule: () => this.viser(-1, -1),
      clic: () => this.ajouterBloc(i, ...this.centre(pile), true),
    });
  },
  /* un bloc de plus dans la colonne i (clic, bouton +, réserve) : il tombe de (x, y) et la colonne l'accueille */
  ajouterBloc(i, x, y, vol) {
    const compteurs = this.cpt;
    if (!compteurs || i < 0 || i >= compteurs.length) return false;
    if (compteurs[i] >= NUM_PLEIN) {
      Physique.secouer(this.cellule(i));
      toast("Cette colonne est pleine.", "warn");
      return false;
    }
    compteurs[i]++;
    this.voir = false;
    this.rendreMateriel();
    this.arrive(i, compteurs[i] - 1, x, y, vol);
    return true;
  },
  /** Un bloc arrive dans la colonne : il tombe, la colonne s'éclaire et le compteur bouge. */
  arrive(i, numeroBloc, x, y, vol) {
    this.tomberBloc(i, numeroBloc, x, y, vol);
    Physique.accueillir(this.cellule(i));
    this.signaler(i);
  },
  /* le bloc b de la colonne i arrive de (x, y) : sa copie tombe, rebondit ; le vrai bloc apparaît à l'arrivée */
  tomberBloc(i, numeroBloc, x, y, vol) {
    const groupe = this.bloc(i, numeroBloc);
    if (!groupe || Mouv.reduit()) return;
    const copies = this.copieBloc(groupe);
    if (!copies) return;
    copies.g.classList.add("nmChute");
    Physique.doubler(groupe, copies, copie => Physique.tomber(copie.g, x, y, { vol }));
  },
  /* le 10ᵉ bloc d'une colonne (on passe de 9 à 10, une seule fois) : la colonne s'encadre, « 10 font 1 » se gonfle et la réserve en parle
     (les messages d'information ne s'affichent plus : décision du 10 novembre) ; jamais de groupement automatique */
  signaler(i) {
    const compteurs = this.cpt,
      colonne = this.colonnes()[i];
    if (!colonne || i < 1 || compteurs[i] !== 10) return;
    if (Mouv.reduit()) return;
    this.corps.querySelector(".nmProp")?.animate(
      [
        { opacity: 0, transform: "translateY(.5rem)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 320, easing: "ease-out" }
    );
    this.cellule(i)?.animate(
      [
        { boxShadow: "inset 0 0 0 0 transparent" },
        { offset: 0.3, boxShadow: "inset 0 0 0 .6rem var(--rf-sel)" },
        { offset: 0.65, boxShadow: "inset 0 0 0 .3rem var(--rf-sel-doux)" },
        { boxShadow: "inset 0 0 0 0 transparent" },
      ],
      { duration: 900 }
    );
    this.corps
      .querySelector(`.nmEch [data-groupe-dix="${i}"]`)
      ?.animate(
        [
          { transform: "scale(1)" },
          { offset: 0.35, transform: "scale(1.22)" },
          { offset: 0.7, transform: "scale(.96)" },
          { transform: "scale(1)" },
        ],
        { duration: 600, easing: "ease-out" }
      );
  },
  /* lâcher un bloc en (x, y). src = {rang, i : colonne d'origine, groupe : son dessin} (i et groupe seulement pour un bloc du tableau).
     Renvoie vrai quand l'outil joue lui-même l'arrivée (la copie qui suivait le doigt disparaît alors tout de suite). */
  lacher(src, x, y) {
    this.viser(-1, -1);
    const compteurs = this.cpt,
      colonnes = this.colonnes(),
      rang = src.rang,
      depuisColonne = src.i != null,
      colonneCible = this.colonneSous(x, y);
    if (colonneCible < 0) {
      /* hors du tableau : un bloc du tableau est retiré (rendu à la réserve si on l'y lâche) */
      if (!depuisColonne) return false;
      const rsv = !!document.elementFromPoint(x, y)?.closest?.(".nmRsv");
      compteurs[src.i] = Math.max(0, compteurs[src.i] - 1);
      this.voir = false;
      this.rendreMateriel();
      if (rsv) Physique.accueillir(this.corps.querySelector(".nmRsv"));
      return false; // la copie rapetisse et disparaît
    }
    const rangCible = colonnes[colonneCible].rang;
    if (rangCible === rang) {
      if (depuisColonne) {
        this.retour(src, x, y);
        return true;
      } // même colonne : il se cale à sa place
      if (compteurs[colonneCible] >= NUM_PLEIN)
        return this.refuser(src, x, y, colonneCible, "Cette colonne est pleine.");
      compteurs[colonneCible]++;
      this.voir = false;
      this.rendreMateriel();
      this.arrive(colonneCible, compteurs[colonneCible] - 1, x, y, false);
      return true;
    }
    if (rangCible === rang - 1) {
      /* un rang plus bas : le bloc se casse en 10, comme « 1 font 10 » */
      if (compteurs[colonneCible] >= NUM_PLEIN)
        return this.refuser(src, x, y, colonneCible, "Cette colonne est pleine.");
      if (depuisColonne) compteurs[src.i]--;
      else this.voir = false;
      compteurs[colonneCible] += 10;
      this.rendreMateriel();
      this.eclat(colonneCible);
      if (!Mouv.reduit()) this.animerCasse(this.fantome(rang, x, y), colonneCible, compteurs[colonneCible] - 10, rang);
      return true;
    }
    return this.refuser(src, x, y, colonneCible, this.pourquoi(rang, rangCible));
  },
  /* la copie fixe d'un bloc de rang r centrée en (x, y), à la taille de celle qui suivait le doigt */
  fantome(rang, x, y) {
    const volBloc = this.blocVol(rang, 1.14),
      dessin = el("div", { class: "nmVol nmChute", "aria-hidden": "true" }, volBloc.html),
      cadre = { left: x - volBloc.w / 2, top: y - volBloc.h / 2, width: volBloc.w, height: volBloc.h };
    Object.assign(dessin.style, {
      left: cadre.left + "px",
      top: cadre.top + "px",
      width: volBloc.w + "px",
      height: volBloc.h + "px",
    });
    document.body.append(dessin);
    return { g: dessin, r: cadre };
  },
  /* refus : la colonne se secoue, un message dit pourquoi ; un bloc du tableau revient à sa place (un bloc de la réserve disparaît) */
  refuser(src, x, y, colonneCible, message) {
    Physique.secouer(this.cellule(colonneCible));
    document.querySelectorAll("#toasts .toast").forEach(element => {
      if (element.textContent.startsWith(message)) element.remove();
    }); // le même message ne s'empile pas
    toast(message, "warn");
    if (src.i == null) return false;
    this.retour(src, x, y);
    return true;
  },
  /** Le mot qui explique pourquoi le bloc ne va pas là : il se groupe vers le haut ou se casse vers le bas. */
  pourquoi(rang, rangCible) {
    const nom = NUM_UN_BLOC[rang],
      maj = nom[0].toUpperCase() + nom.slice(1);
    if (rangCible > rang)
      return `${maj} va dans les ${NUM_RANGS[rang]}.${rangCible === rang + 1 ? ` 10 ${NUM_BLOC[rang]}s font 1 ${NUM_BLOC[rangCible]}.` : ""}`;
    return `${maj} se casse en ${NUM_BLOC[rang - 1]}s : posez-${["le", "la", "la", "le"][rang]} dans les ${NUM_RANGS[rang - 1]}.`;
  },
  /* un bloc du tableau lâché pour rien revient de (x, y) à sa place et s'y cale en la dépassant un peu (Physique.aimanter) */
  retour(src, x, y) {
    const groupe = src.groupe;
    if (!groupe?.isConnected) return;
    const copies = Mouv.reduit() ? null : this.copieBloc(groupe);
    if (!copies) {
      groupe.style.opacity = "";
      return;
    }
    copies.g.classList.add("nmChute");
    Physique.doubler(groupe, copies, copie =>
      Physique.aimanter(copie.g, x - (copie.r.left + copie.r.width / 2), y - (copie.r.top + copie.r.height / 2))
    );
  },
  /** Branche le bouton « Quel nombre ? » qui montre ou cache le nombre écrit. */
  brancherVoir() {
    const boutonVoir = $("#nmVoir", this.corps);
    if (boutonVoir)
      boutonVoir.onclick = () => {
        this.voir = !this.voir;
        $(".nmMatRes", this.corps).innerHTML = this.phraseMat();
        this.brancherVoir();
      };
  },
  /** Fait briller un instant la colonne « i ». */
  eclat(i) {
    const cellule = this.corps.querySelectorAll(".nmPile td")[i];
    cellule?.classList.add("eclat");
    setTimeout(() => cellule?.classList.remove("eclat"), 700);
  },
  /* « 10 font 1 » : les 10 derniers blocs de la colonne i (ceux qui disparaissent) filent dans le nouveau bloc de la colonne de gauche */
  grouper(i) {
    const compteurs = this.cpt;
    if (compteurs[i] < 10 || i < 1) return false;
    const copies = Mouv.reduit()
      ? []
      : Array.from({ length: 10 }, (_, numero) => this.bloc(i, compteurs[i] - 10 + numero))
          .map(groupe => groupe && this.copieBloc(groupe))
          .filter(Boolean);
    compteurs[i] -= 10;
    compteurs[i - 1]++;
    this.rendreMateriel();
    this.eclat(i - 1);
    if (copies.length === 10) this.animerGroupe(copies, i - 1, compteurs[i - 1] - 1, this.colonnes()[i - 1].rang);
    else copies.forEach(copie => copie.g.remove());
    return true;
  },
  /* « 1 font 10 » : le dernier bloc de la colonne i devient 10 blocs de la colonne de droite, qui sortent de sa place */
  casser(i) {
    const compteurs = this.cpt,
      colonne = this.colonnes()[i];
    if (!colonne || colonne.rang < 1 || !compteurs[i]) return false;
    const groupe = Mouv.reduit() ? null : this.bloc(i, compteurs[i] - 1),
      copies = groupe && this.copieBloc(groupe);
    compteurs[i]--;
    compteurs[i + 1] += 10;
    this.rendreMateriel();
    this.eclat(i + 1);
    if (copies) this.animerCasse(copies, i + 1, compteurs[i + 1] - 10, colonne.rang);
    return true;
  },
  /* ---------- animation des échanges (16 novembre 2026, comme le Tableau Numération : tableaux/manipulation.js) ----------
     Des copies fixes des blocs (.nmVol) filent une à une (Physique.rejoindre) entre leur place et leur place exacte dans
     le bloc du rang supérieur : cubes dans les 10 cases de la barre, barres en 10 colonnes de la plaque, plaques en
     10 couches de la face du gros cube. L'état est changé et dessiné tout de suite ; le bloc d'arrivée reste caché jusqu'à
     l'arrivée des copies. Rien en mode léger ni avec « réduire les animations » (Mouv.reduit). */
  bloc(i, numeroBloc) {
    return this.corps?.querySelector(`.nmPile td[data-i="${i}"] g[data-bloc-numero="${numeroBloc}"]`) || null;
  },
  /* copie d'un bloc dessiné, posée au-dessus de la page à sa place ; r : la boîte de son dessin (sans le trait) */
  copieBloc(groupe) {
    return Physique.copieSvg(groupe, { classe: "nmVol" });
  },
  /* places des 10 blocs du rang inférieur dans un bloc du rang r (1 barre, 2 plaque, 3 gros cube), en fractions de sa boîte ;
     plat : couches du gros cube (échelle différente en largeur et en hauteur) */
  places(rang) {
    const dix = fabrique => Array.from({ length: 10 }, (_, numero) => fabrique(numero));
    if (rang === 1) return { pts: dix(numero => [0.5, (4.5 + numero * 9) / 90]), largeurCase: 1, hauteurCase: 0.1 };
    if (rang === 2) return { pts: dix(numero => [(4.5 + numero * 9) / 90, 0.5]), largeurCase: 0.1, hauteurCase: 1 };
    return {
      pts: dix(numero => [33 / 82, (19.3 + numero * 6.6) / 82]),
      largeurCase: 66 / 82,
      hauteurCase: 6.6 / 82,
      plat: true,
    };
  },
  /** L'échelle et la position d'un bloc qui prend sa place parmi les dix. */
  versPlace(rang, cadre, emplacements, k) {
    const [partX, partY] = emplacements.pts[k],
      reducX = (emplacements.largeurCase * cadre.width) / rang.width,
      reducY = (emplacements.hauteurCase * cadre.height) / rang.height,
      echelle = Math.min(1, reducX, reducY);
    return {
      dx: cadre.left + partX * cadre.width - (rang.left + rang.width / 2),
      dy: cadre.top + partY * cadre.height - (rang.top + rang.height / 2),
      sx: emplacements.plat ? reducX : echelle,
      sy: emplacements.plat ? reducY : echelle,
    };
  },
  /** Les points d'arrivée des dix blocs : leurs places dans le cadre du nouveau bloc, en pixels de l'écran. */
  ancres(emplacements, cadre) {
    return emplacements.pts.map(([partX, partY]) => [
      cadre.left + partX * cadre.width,
      cadre.top + partY * cadre.height,
    ]);
  },
  /** Anime le groupement : les 10 copies filent jusqu'à leur place dans le nouveau bloc, qui apparaît. */
  animerGroupe(copies, colonne, numeroBloc, rang) {
    const n = this.bloc(colonne, numeroBloc),
      fin = () => copies.forEach(copie => copie.g.remove());
    if (!n) {
      fin();
      return;
    }
    const cadre = n.getBoundingClientRect(),
      emplacements = this.places(rang),
      lien = Mouv.apparier(
        copies.map(copie => copie.r),
        this.ancres(emplacements, cadre)
      );
    n.style.opacity = "0";
    let reste = copies.length;
    const secours = setTimeout(() => {
      reste = -1;
      n.style.opacity = "";
      fin();
    }, 1600);
    /** Fin de l'animation : le nouveau bloc apparaît et les copies s'effacent. */
    const montrer = () => {
      clearTimeout(secours);
      n.style.opacity = "";
      Physique.souder(n, { opacite: 0.25 });
      copies.forEach(copie => {
        copie.g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).onfinish = () =>
          copie.g.remove();
      });
    };
    [...copies.keys()]
      .sort((premier, second) => lien[premier] - lien[second])
      .forEach((numero, indice) => {
        const trajet = Physique.rejoindre(
          copies[numero].g,
          this.versPlace(copies[numero].r, cadre, emplacements, lien[numero]),
          { retard: indice * 22 }
        );
        if (trajet)
          trajet.onfinish = () => {
            if (--reste === 0) montrer();
          };
      });
  },
  /** Anime la casse : le bloc s'efface et 10 plus petits jaillissent de sa place. */
  animerCasse(copies, colonne, premierBloc, rang) {
    copies.g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: "forwards" }).onfinish = () =>
      copies.g.remove();
    setTimeout(() => copies.g.remove(), 1000);
    const els = Array.from({ length: 10 }, (_, numero) => this.bloc(colonne, premierBloc + numero));
    if (els.some(bloc => !bloc)) return;
    const copiesBlocs = els.map(bloc => this.copieBloc(bloc));
    if (copiesBlocs.some(copie => !copie)) {
      copiesBlocs.forEach(copie => copie?.g.remove());
      return;
    }
    const emplacements = this.places(rang),
      lien = Mouv.apparier(
        copiesBlocs.map(copie => copie.r),
        this.ancres(emplacements, copies.r)
      );
    const montrer = numero => {
      els[numero].style.opacity = "";
      copiesBlocs[numero].g.remove();
    };
    els.forEach(bloc => {
      bloc.style.opacity = "0";
    });
    setTimeout(() => els.forEach((bloc, numero) => montrer(numero)), 1600);
    [...copiesBlocs.keys()]
      .sort((premier, second) => lien[premier] - lien[second])
      .forEach((numero, indice) => {
        const trajet = Physique.rejoindre(
          copiesBlocs[numero].g,
          this.versPlace(copiesBlocs[numero].r, copies.r, emplacements, lien[numero]),
          { depuis: true, retard: 110 + indice * 20 }
        );
        if (trajet) trajet.onfinish = () => montrer(numero);
        else montrer(numero);
      });
  },
  /** Groupe tout ce qui peut l'être, une colonne après l'autre, en partant de la droite. */
  toutGrouper() {
    clearTimeout(this._tg);
    /** Un pas : groupe la colonne qui a au moins 10 blocs, puis programme le pas suivant. */
    const pas = () => {
      const compteurs = this.cpt;
      let i = -1;
      for (let k = compteurs.length - 1; k > 0; k--)
        if (compteurs[k] >= 10) {
          i = k;
          break;
        }
      if (i < 0 || !this.corps?.isConnected || this.mode() !== "materiel") return;
      this.grouper(i);
      this._tg = setTimeout(pas, Mouv.reduit() ? 650 : 800);
    };
    pas();
  },
  /** La phrase sous le matériel : ce qu'il y a dans chaque colonne et, au besoin, le nombre écrit. */
  phraseMat() {
    const compteurs = this.cpt,
      nombreColonnes = compteurs.length;
    if (!compteurs.some(Boolean)) return ""; // la manière de faire est dans les bulles du « ? » (charte § 14, article 7)
    const nom = (rang, k) => (k > 1 ? NUM_RANGS[rang] : rangAuSingulier(NUM_RANGS[rang]));
    const parts = compteurs
      .map((compteur, i) => (compteur ? `${compteur} ${nom(nombreColonnes - 1 - i, compteur)}` : ""))
      .filter(Boolean);
    const n = compteurs.reduce((somme, compteur, i) => somme + compteur * 10 ** (nombreColonnes - 1 - i), 0),
      range = compteurs.every((compteur, i) => compteur < 10 || i === 0);
    return `<div>Il y a <b>${parts.length > 1 ? parts.slice(0, -1).join(", ") + " et " + parts.at(-1) : parts[0]}</b>.
      <button class="btn${this.voir ? " on" : ""}" id="nmVoir">${this.voir ? "Cacher le nombre" : "Quel nombre ?"}</button></div>
      ${this.voir ? nombreAfficheHtml(n, range) : ""}`;
  },
});
