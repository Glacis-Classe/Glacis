/* RITUEL : LA FLEUR DES NOMBRES
   Un nombre au cœur de la fleur ; chaque pétale le montre autrement (lettres, tableau,
   unités de numération, décomposition, matériel, droite graduée, monnaie, fractions décimales…).
   On révèle les pétales un à un (clic, espace, →) ; « cœur caché » : retrouver le nombre.
   Niveaux GS → CM2, paliers étayé / attendu / expert. Impression d'une fleur à compléter.
   Couche : fonctions (rituels/).
   Données : lit et écrit les réglages de la fleur (pétales cachés, nombre choisi, source : ritPrefs, ritRegler) ; la série gardée est celle de RitMemo.
   Accroches : aucune.
   Pourquoi ainsi : les dessins sont dans fleur-dessins.js ; la fleur est montrée par l'entrée « Explorer un nombre » du registre (rituels-registre.js) ; avant, elle s'insérait
     dans le registre à son chargement, puis organisation.js l'en retirait.
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { Calendrier } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { enLettres, nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { maintenant } from "../coeur/temps.js";
import { flrDroite, flrFmt, flrMateriel, flrMonnaie } from "../outils/fleur-dessins.js";
import { NUM_RANGS } from "../outils/numeration-noms.js";
import { RitCommandes } from "./commandes.js";
import { fractionDeLaFleur, STYLE_DE_LA_FICHE_FLEUR, voisinsDuNombre } from "./fleur-fiche-textes.js";
import { nombreChoisi, nombreSelonLePalier } from "./fleur-tirage.js";
import { ritImprimer, RitMemo, ritTete } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RitProgression } from "./progression.js";
import { COULEURS_DE_LA_FLEUR, COULEURS_DES_FICHES, COULEURS_DES_PETALES } from "./rituels-couleurs.js";
import { ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { alea, REPS, ritPrefs, ritRegler } from "./rituels.js";

/** @typedef {import("./garder-imprimer.js").ConteneurDeBoutons} ConteneurDeBoutons */
/** Un pétale de la fleur : son titre, sa condition d'affichage (selon le nombre et ses décimales) et son dessin.
 *  @typedef {{titre: string, ok?: (n: number, nombreDecimales: number) => boolean,
 *    h: (n: number, nombreDecimales: number) => string}} PetaleDeFleur */
/** Le nombre au cœur de la fleur et son nombre de décimales. @typedef {{n: number, decimales: number}} NombreDeFleur */
/** Ce que l'on choisit pour imprimer la fleur : le nombre écrit au cœur, deux fleurs par page, la page de correction.
 *  @typedef {{nombreAuCoeur: boolean, deux: boolean, cor: boolean}} ChoixDImpression */
/** La fermeture de la fenêtre d'impression. @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<ChoixDImpression>} FermetureDImpression */
/** Les membres de la fleur des nombres (`col`, `cle`, `ordre`, `x`, `ids` : l'état gardé entre deux dessins).
 *  @typedef {{retablir: (etat: EtatDe<MembresDeFleur>) => void, vus: Set<string>, col?: [number, string], cle?: ?string, ordre?: string[],
 *    x?: NombreDeFleur, ids?: string[], tirer: () => NombreDeFleur, tirerReglage: () => NombreDeFleur,
 *    disponibles: (x: NombreDeFleur) => string[], petales: (x: NombreDeFleur) => string[], preparer: () => NombreDeFleur,
 *    rendre: () => void, htmlTout: (ids: string[]) => string, dessiner: (x: NombreDeFleur) => void,
 *    touche: (avant: boolean) => void, imprimer: (x: NombreDeFleur, ids: string[]) => Promise<void>}} MembresDeFleur */

/** Les pétales offerts à chaque niveau. @type {Record<string, string[]>} */
const FLR_NIV = {
  GS: ["doigts", "de", "collection", "lettres", "avap", "bande"],
  CP: ["lettres", "tableau", "unites", "decomp", "materiel", "droite", "monnaie"],
  CE1: ["lettres", "tableau", "unites", "decomp", "materiel", "droite", "monnaie"],
  CE2: ["lettres", "tableau", "unites", "decomp", "decompMult", "droite", "encadre"],
  CM1: ["lettres", "tableau", "decomp", "decompMult", "droite", "encadre", "classes"],
  CM2: ["lettres", "tableau", "decomp", "decompMult", "droite", "encadre", "classes"],
};
const FLR_DEC = ["lettresDec", "tableauDec", "decompFrac", "fractionDec", "droiteDec", "monnaieDec", "encadreDec"];
const flrPl = (/** @type {number} */ k, /** @type {string} */ nom) =>
  k > 1 ? nom : nom.replace(/^(\S+)s(?=\s|$)/, "$1");
/** Un petit tableau de numération coloré. @param {number} n @param {number} nombreDecimales @returns {string} */
function flrTableau(n, nombreDecimales) {
  const ent = String(Math.floor(n)),
    dec = nombreDecimales ? n.toFixed(nombreDecimales).split(".")[1] : "";
  const noms = ["u", "d", "c", "m", "dm", "cm", "M", "dM", "cM"],
    suffixes = ["u", "d", "c"];
  const rangDe = (/** @type {number} */ i) => ent.length - 1 - i,
    colonneDe = (/** @type {number} */ i) => suffixes[rangDe(i) % 3],
    virguleApres = (/** @type {number} */ i) => (rangDe(i) === 0 && nombreDecimales ? ' class="virgule"' : "");
  const tete =
    [...ent].map((_, i) => `<th data-rang-colonne="${colonneDe(i)}">${noms[rangDe(i)] || ""}</th>`).join("") +
    [...dec].map((_, j) => `<th data-rang-colonne="x">${["dixièmes", "centièmes", "millièmes"][j]}</th>`).join("");
  const corps =
    [...ent].map((chiffre, i) => `<td data-rang-colonne="${colonneDe(i)}"${virguleApres(i)}>${chiffre}</td>`).join("") +
    [...dec].map(chiffre => `<td data-rang-colonne="x">${chiffre}</td>`).join("");
  return `<table class="fleurFicheTableau${nombreDecimales ? " dec" : ""}"><tr>${tete}</tr><tr>${corps}</tr></table>`;
}
/** La collection de n objets (jusqu'à 12), gardée en mémoire pour ne pas être tirée de nouveau à chaque dessin ; au-delà, des bâtons.
 *  @param {number} n @returns {string} du HTML */
function collectionOuBatons(n) {
  if (n > 12) return REPS.batons.html(n);
  if (RitFleur.col?.[0] !== n) RitFleur.col = [n, REPS.collection.html(n)];
  return RitFleur.col[1];
}
/** Un dessin du nombre posé dans le cadre commun des représentations (doigts, dés, collection).
 *  @param {string} dessin le dessin, en HTML @returns {string} */
const enRepresentation = dessin => `<div class="fleurRepresentation">${dessin}</div>`;
/** Les pétales de la fleur des nombres : titre, condition d'affichage et dessin de chacun.
 *  @type {Record<string, PetaleDeFleur>} */
const FLR_PETALES = {
  /* entiers */
  doigts: { titre: "Avec les doigts", ok: n => n <= 10, h: n => enRepresentation(REPS.doigts.html(n)) },
  de: { titre: "Avec des dés", ok: n => n <= 12 && n > 0, h: n => enRepresentation(REPS.de.html(n)) },
  collection: { titre: "Une collection", ok: n => n <= 20, h: n => enRepresentation(collectionOuBatons(n)) },
  avap: { titre: "Avant, après", h: voisinsDuNombre },
  bande: {
    titre: "Sur la bande",
    h: n =>
      `<div class="fleurFicheBande">${[-2, -1, 0, 1, 2].map(decalage => (n + decalage >= 0 ? `<span${decalage ? "" : ' class="on"'}>${n + decalage}</span>` : "<span></span>")).join("")}</div>`,
  },
  lettres: { titre: "En lettres", h: n => `<div class="fleurFicheTexte">${nombreEnLettres(n)}</div>` },
  tableau: { titre: "Dans le tableau", h: n => flrTableau(n, 0) },
  unites: {
    titre: "Unités de numération",
    /** Écrit un nombre en unités (« 3 unités ») selon son rang. */
    h: n => {
      const chiffres = String(n),
        morceaux = [...chiffres]
          .map((chiffre, i) => [+chiffre, chiffres.length - 1 - i])
          .filter(([chiffre]) => chiffre)
          .map(([chiffre, rang]) => `${chiffre} ${flrPl(chiffre, NUM_RANGS[rang])}`);
      return `<div class="fleurFicheTexte">${morceaux.length > 1 ? morceaux.slice(0, -1).join(", ") + " et " + morceaux.at(-1) : morceaux[0] || "0"}</div>`;
    },
  },
  decomp: {
    titre: "Décomposition",
    /** Écrit la décomposition d'un nombre : « 345 = 300 + 40 + 5 ». */
    h: n => {
      const chiffres = String(n),
        morceaux = [...chiffres]
          .map((chiffre, i) => +chiffre * 10 ** (chiffres.length - 1 - i))
          .filter(Boolean)
          .map(valeur => flrFmt(valeur, 0));
      const texte = morceaux.join(" + ") || "0";
      return `<div class="fleurFicheTexte gros fleurLigneUnique" style="font-size:${Math.min(4.4, 40 / texte.length).toFixed(2)}cqmin">${esc(texte)}</div>`;
    },
  },
  decompMult: {
    titre: "Avec des ×",
    /** Écrit la décomposition en produits : « 345 = (3 × 100) + (4 × 10) + (5 × 1) ». */
    h: n => {
      const chiffres = String(n),
        morceaux = [...chiffres]
          .map((chiffre, i) => [+chiffre, 10 ** (chiffres.length - 1 - i)])
          .filter(([chiffre]) => chiffre)
          .map(([chiffre, valeur]) => `(${chiffre} × ${flrFmt(valeur, 0)})`);
      return `<div class="fleurFicheTexte">${morceaux.join(" + ")}</div>`;
    },
  },
  materiel: { titre: "Avec le matériel", ok: n => n <= 9999, h: n => flrMateriel(n) },
  droite: { titre: "Sur la droite", h: n => flrDroite(n, 0) },
  monnaie: { titre: "Avec des euros", ok: n => n > 0 && n <= 999, h: n => flrMonnaie(n * 100, true) },
  encadre: {
    titre: "Encadrement",
    /** Encadre un nombre entre deux repères (la dizaine, la centaine ou le millier voisins). */
    h: n => {
      /* les repères sont à une dizaine d'écart (un nombre de 2 ou 3 chiffres), une centaine (4 chiffres) ou un millier (5 chiffres et plus) */
      const k = Math.max(10, Math.min(1000, 10 ** (String(n).length - 2))),
        borneBasse = Math.floor(n / k) * k;
      return `<div class="fleurFicheTexte">${flrFmt(borneBasse, 0)} &lt; <b>${flrFmt(n, 0)}</b> &lt; ${flrFmt(borneBasse + k, 0)}</div>`;
    },
  },
  classes: {
    titre: "Par classes",
    ok: n => n >= 1000,
    /** Lit un nombre par classes : « 12 345 » donne « 12 mille, 345 unités ». */
    h: n => {
      const groupes = flrFmt(n, 0).split(" "),
        noms = ["unités", "mille", "millions", "milliards"];
      return `<div class="fleurFicheTexte">${groupes.map((groupe, i) => `<b>${groupe}</b> ${noms[groupes.length - 1 - i]}`).join(" · ")}</div>`;
    },
  },
  /* décimaux */
  lettresDec: {
    titre: "En lettres",
    /** Écrit les décimales en lettres (« trois dixièmes »). */
    h: (n, nombreDecimales) => {
      const e = Math.floor(n),
        decimales = n.toFixed(nombreDecimales).split(".")[1],
        noms = ["dixième", "centième", "millième"];
      const morceaux = [...decimales]
        .map((chiffre, j) => (+chiffre ? `${enLettres(+chiffre)} ${noms[j]}${+chiffre > 1 ? "s" : ""}` : ""))
        .filter(Boolean);
      const liaison = morceaux.length > 1 ? ", " : " et ";
      return `<div class="fleurFicheTexte">${e ? `${nombreEnLettres(e)} unité${e > 1 ? "s" : ""}${morceaux.length ? liaison : ""}` : ""}${morceaux.length > 1 ? morceaux.slice(0, -1).join(", ") + " et " + morceaux.at(-1) : morceaux[0] || ""}</div>`;
    },
  },
  tableauDec: { titre: "Dans le tableau", h: (n, nombreDecimales) => flrTableau(n, nombreDecimales) },
  decompFrac: {
    titre: "Décomposition",
    /** Écrit les décimales sous forme de fractions (3/10, 25/100…). */
    h: (n, nombreDecimales) => {
      const e = Math.floor(n),
        decimales = n.toFixed(nombreDecimales).split(".")[1];
      const morceaux = [...decimales]
        .map((chiffre, j) => (+chiffre ? fractionDeLaFleur(chiffre, 10 ** (j + 1)) : ""))
        .filter(Boolean);
      return `<div class="fleurFicheTexte gros fleurLigneUnique" style="font-size:${nombreDecimales > 2 ? 2.8 : 3.4}cqmin">${[e ? flrFmt(e, 0) : "", ...morceaux].filter(Boolean).join(" + ")}</div>`;
    },
  },
  fractionDec: {
    titre: "En fraction décimale",
    h: (n, nombreDecimales) =>
      `<div class="fleurFicheTexte gros">${fractionDeLaFleur(flrFmt(Math.round(n * 10 ** nombreDecimales), 0), flrFmt(10 ** nombreDecimales, 0))}</div>`,
  },
  droiteDec: { titre: "Sur la droite", h: (n, nombreDecimales) => flrDroite(n, nombreDecimales) },
  monnaieDec: {
    titre: "Avec des euros",
    ok: (n, nombreDecimales) => nombreDecimales <= 2 && n < 100,
    h: n => flrMonnaie(Math.round(n * 100), false),
  },
  encadreDec: {
    titre: "Encadrement",
    /** Encadre un nombre décimal entre deux dixièmes voisins. */
    h: (n, nombreDecimales) => {
      const e = Math.floor(n),
        arrondi = Math.floor(n * 10) / 10;
      return `<div class="fleurFicheTexte">${e} &lt; <b>${flrFmt(n, nombreDecimales)}</b> &lt; ${e + 1}${nombreDecimales > 1 ? `<br>${flrFmt(arrondi, 1)} &lt; <b>${flrFmt(n, nombreDecimales)}</b> &lt; ${flrFmt(arrondi + 0.1, 1)}` : ""}</div>`;
    },
  },
};
/** Le bouton d'un pétale dans la barre d'options, allumé quand le pétale est affiché.
 *  @param {string} id le pétale @param {string[]} eteints les pétales cachés à ce niveau @returns {string} un morceau html`…` */
const boutonDePetale = (id, eteints) =>
  html`<button class="btn mini${eteints.includes(id) ? "" : " on"}" data-pet="${id}">${FLR_PETALES[id].titre}</button>`;
/** La barre d'options de la fleur : d'où vient le nombre (hasard, jours d'école, choisi), cœur caché, pétales affichés.
 *  @param {{prefs: import("./rituels.js").ReglagesDesRituels, niveau: string, src: string, tous: string[]}} contexte `tous` : les pétales offerts à ce niveau
 *  @returns {string} un morceau html`…` */
function optionsHtml({ prefs, niveau, src, tous }) {
  const off = (prefs.flOff || {})[niveau] || [];
  return html`<label>Nombre <select id="fleurSource"><option value="auto"${src === "auto" ? html` selected` : ""}>au hasard</option>${["GS", "CP"].includes(niveau) ? html`<option value="jours"${src === "jours" ? html` selected` : ""}>jours d'école (${Calendrier.rang(maintenant()) || "–"})</option>` : ""}<option value="choisi"${src === "choisi" ? html` selected` : ""}>choisi…</option></select></label>
      ${src === "choisi" ? html`<input type="text" id="fleurValeur" value="${prefs.nombreChoisiPourLaFleur || ""}" placeholder="Ex. 35 ou 8,35" style="width:8rem">` : ""}
      <label class="caseACocher" title="Le nombre est caché : on le retrouve grâce aux pétales"><input type="checkbox" id="coeurCache"${prefs.flCoeur ? html` checked` : ""}> cœur caché</label>
      <span class="fleurPastilles" title="Pétales affichés">${tous.map(id => boutonDePetale(id, off))}</span>`;
}

/** Le rituel de la fleur des nombres : un nombre au cœur, des pétales révélés un à un, « cœur caché », impression.
 *  @type {MembresDeFleur & ThisType<MembresDeFleur>} */
const RitFleur = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDeFleur>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  vus: new Set(),
  /** En mode automatique, le nombre suit la progression du niveau et la période. @returns {NombreDeFleur} */
  tirer() {
    if (ritPrefs().sourceDeLaFleur && ritPrefs().sourceDeLaFleur !== "auto") return this.tirerReglage();
    const contexte = RitProgression.contexte(),
      dec = ["CM1", "CM2"].includes(contexte.niveau) && contexte.periode >= 2;
    return dec ? { n: alea(11, 999) / 10, decimales: 1 } : { n: alea(1, contexte.max), decimales: 0 };
  },
  /** Le tirage selon le réglage (jours, nombre choisi) ou le niveau et le palier : {n, decimales} (decimales = nombre de décimales).
   *  @returns {NombreDeFleur} */
  tirerReglage() {
    const prefs = ritPrefs(),
      niveau = ritNiveau(),
      src = prefs.sourceDeLaFleur || "auto";
    if (src === "jours" && ["GS", "CP"].includes(niveau) && Calendrier.rang(maintenant()))
      return { n: Calendrier.rang(maintenant()), decimales: 0 };
    const choisi = src === "choisi" && nombreChoisi(prefs.nombreChoisiPourLaFleur);
    return choisi || nombreSelonLePalier(niveau, ritPalier());
  },
  /** Les pétales qui conviennent au nombre du jour (selon son niveau et son type). @param {NombreDeFleur} x */
  disponibles(x) {
    if (ritNiveau() === "CP" && RitProgression.periode() <= 2)
      return ["lettres", "avap", "collection", "de", "doigts", "bande"];
    return x.decimales ? FLR_DEC : FLR_NIV[ritNiveau()] || FLR_NIV.CP;
  },
  /** Pétales proposés pour ce nombre : ceux que les réglages n'ont pas désactivés et qui lui conviennent.
   *  @param {NombreDeFleur} x */
  petales(x) {
    const off = ritPrefs().flOff?.[ritNiveau()] || [];
    return this.disponibles(x).filter(
      disponible =>
        !off.includes(disponible) && (!FLR_PETALES[disponible].ok || FLR_PETALES[disponible].ok(x.n, x.decimales))
    );
  },
  /** Choisit le nombre et prépare ses pétales (gardés tant que la clé ne change pas). @returns {NombreDeFleur} */
  preparer() {
    const prefs = ritPrefs(),
      cle = [ritNiveau(), ritPalier(), prefs.sourceDeLaFleur || "auto", prefs.nombreChoisiPourLaFleur || ""].join("|");
    return RitMemo.prendre("fleur", cle, () => this.tirer());
  },
  /** Dessine le rituel « Fleur des nombres » : options, nombre et fleur de pétales. */
  rendre() {
    const prefs = ritPrefs(),
      options = /** @type {HTMLElement} */ ($("#optionsDuRituel")),
      niveau = ritNiveau(),
      src = prefs.sourceDeLaFleur || "auto";
    const cle = [niveau, ritPalier(), src, prefs.nombreChoisiPourLaFleur || ""].join("|");
    // le nombre, gardé tant que les réglages ne changent pas ; si les réglages ou le nombre changent, les pétales retournés sont oubliés
    const x = this.preparer();
    if (this.cle !== cle + "|" + x.n) {
      this.cle = cle + "|" + x.n;
      this.vus = new Set();
    }
    // la barre d'options : d'où vient le nombre (hasard, jours d'école, choisi), cœur caché, pétales affichés
    options.innerHTML = html`${optionsHtml({ prefs, niveau, src, tous: this.disponibles(x) })}`;
    // changer la source ou le nombre choisi fait tirer un nouveau nombre (RitMemo.oublier)
    elementExige("#fleurSource", options).onchange = evenement => {
      ritRegler(y => (y.sourceDeLaFleur = /** @type {HTMLSelectElement} */ (evenement.target).value));
      RitMemo.oublier("fleur");
      Rituels.rendre();
    };
    $("#fleurValeur", options)?.addEventListener("change", evenement => {
      ritRegler(y => (y.nombreChoisiPourLaFleur = /** @type {HTMLInputElement} */ (evenement.target).value.trim()));
      RitMemo.oublier("fleur");
      Rituels.rendre();
    });
    $("#fleurValeur", options)?.addEventListener("keydown", evenement => evenement.stopPropagation());
    elementExige("#coeurCache", options).onchange = evenement => {
      ritRegler(y => (y.flCoeur = /** @type {HTMLInputElement} */ (evenement.target).checked));
      Rituels.rendre();
    };
    // cacher ou remettre un pétale, séparément pour chaque niveau (flOff)
    /** @type {ConteneurDeBoutons} */ (options).querySelectorAll("[data-pet]").forEach(
      bouton =>
        (bouton.onclick = () => {
          ritRegler(y => {
            y.flOff = { ...(y.flOff || {}) };
            const masques = new Set(y.flOff[niveau] || []);
            masques.has(/** @type {string} */ (bouton.dataset.pet))
              ? masques.delete(/** @type {string} */ (bouton.dataset.pet))
              : masques.add(/** @type {string} */ (bouton.dataset.pet));
            y.flOff[niveau] = [...masques];
          });
          Rituels.rendre();
        })
    );
    this.dessiner(x);
  },
  /** « Tout montrer » ou « Tout cacher » selon les pétales retournés : le HTML de la commande.
   *  @param {string[]} ids les pétales @returns {string} */
  htmlTout(ids) {
    const tout = !!ids.length && ids.every(id => this.vus.has(id));
    return RitCommandes.html(tout ? "oeilBarre" : "oeil", tout ? "Tout cacher" : "Tout montrer", {
      id: "flTout",
      etat: tout,
    });
  },
  /** Dessine la fleur : les pétales, leur contenu et le nombre au centre. @param {NombreDeFleur} x */
  dessiner(x) {
    const zone = $("#zoneDuRituel");
    if (!zone) return;
    const prefs = ritPrefs(),
      ids = this.petales(x),
      nombrePetales = ids.length,
      coeur = prefs.flCoeur && !this.vus.has("coeur");
    // les pétales sont posés en cercle autour du cœur ; leur largeur diminue quand il y en a beaucoup
    const rayon = 31,
      larg = Math.min(30, ((2 * Math.PI * rayon) / Math.max(nombrePetales, 5)) * 0.98),
      texteNombre = flrFmt(x.n, x.decimales);
    const pet = ids.map((id, i) => {
      const angle = ((-90 + (i * 360) / nombrePetales) * Math.PI) / 180,
        centreX = 50 + rayon * Math.cos(angle),
        centreY = 50 + rayon * Math.sin(angle),
        dejaVu = this.vus.has(id),
        petale = FLR_PETALES[id],
        valeurHtml = dejaVu ? petale.h(x.n, x.decimales) : "?";
      return html`<div class="fleurPetale c${i % 3}" style="left:${centreX}%;top:${centreY}%;width:${larg * 1.06}cqmin;height:${rayon * 1.22}cqmin;transform:translate(-50%,-50%) rotate(${(i * 360) / nombrePetales}deg)"></div>
        <button class="fleurPetaleBouton${dejaVu ? " vu" : ""}" data-petale="${id}" style="left:${centreX}%;top:${centreY}%;width:${larg * 0.92}cqmin"><span class="fleurPetaleTitre">${petale.titre}</span><span class="fleurPetaleValeur">${html.brut(valeurHtml)}</span></button>`;
    });
    const lock = RitMemo.verrou("fleur");
    // la fleur (tige, pétales, cœur) puis la barre de commandes
    zone.innerHTML = html`<div class="fleurFicheZone"><div class="fleurFicheBoite">
        <svg class="fleurFicheTige" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M50 52 C 49 70 52 85 50 100" stroke="${COULEURS_DE_LA_FLEUR.tige}" stroke-width="2.6" fill="none"/><path d="M50.5 84 C 60 76 70 78 74 70 C 64 70 55 74 50.5 84z" fill="${COULEURS_DE_LA_FLEUR.feuille}" stroke="${COULEURS_DE_LA_FLEUR.bordDeFeuille}" stroke-width=".5"/></svg>
        ${pet}
        <button class="fleurFicheCoeur${coeur ? " cache" : ""}" id="coeurDeLaFleurFiche" title="${prefs.flCoeur ? "Clic : révéler le nombre" : "Le nombre du jour"}"><span style="font-size:${Math.min(10, 44 / Math.max(2, texteNombre.length))}cqmin">${coeur ? "?" : texteNombre}</span></button>
        <div class="fleurFicheNom">Ma fleur des nombres</div></div>
      <div class="rituelCartesBarre"><span style="flex:1"></span>
        ${RitCommandes.html("precedent", "Cacher la dernière réponse", { id: "flPrec" })}${RitCommandes.html("suivant", "Réponse suivante", { id: "flSuiv", texte: "Suivant", classe: "actionPrincipale" })}
        ${this.htmlTout(ids)}${lock ? "" : RitCommandes.html("de", "Nouvelle série", { id: "flNouv" })}
        ${RitMemo.boutons("fleur")}${RitCommandes.imprimer("flImp")}</div></div>`;
    // un clic retourne ou recache le pétale ; this.ordre garde l'ordre pour « Cacher la dernière réponse »
    /** @type {ConteneurDeBoutons} */ (zone).querySelectorAll("[data-petale]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const id = /** @type {string} */ (bouton.dataset.petale);
          this.vus.has(id) ? this.vus.delete(id) : this.vus.add(id);
          this.ordre = [...(this.ordre || []).filter(idPetale => idPetale !== id), id];
          this.dessiner(x);
        })
    );
    // le cœur ne se révèle que s'il a été caché dans les options
    elementExige("#coeurDeLaFleurFiche", zone).onclick = () => {
      if (!prefs.flCoeur) return;
      this.vus.has("coeur") ? this.vus.delete("coeur") : this.vus.add("coeur");
      this.dessiner(x);
    };
    elementExige("#flSuiv", zone).onclick = () => this.touche(true);
    elementExige("#flPrec", zone).onclick = () => this.touche(false);
    elementExige("#flTout", zone).onclick = () => {
      const tout = ids.every(id => this.vus.has(id));
      ids.forEach(id => (tout ? this.vus.delete(id) : this.vus.add(id)));
      this.dessiner(x);
    };
    // nouvelle série : on oublie le nombre, et la source repasse « au hasard » (depuis « jours d'école » ou « choisi »)
    $("#flNouv", zone)?.addEventListener("click", () => {
      RitMemo.oublier("fleur");
      if ((prefs.sourceDeLaFleur || "auto") !== "auto") ritRegler(y => (y.sourceDeLaFleur = "auto"));
      Rituels.rendre();
    });
    RitMemo.brancher(zone, "fleur", () => Rituels.rendre());
    elementExige("#flImp", zone).onclick = () => this.imprimer(x, ids);
    // le nombre et les pétales sont gardés pour touche() : touche d'avance, « Suivant » et « Cacher la dernière réponse »
    this.x = x;
    this.ids = ids;
  },
  /** Montre le pétale suivant (ou le précédent) quand on appuie sur la touche d'avance. @param {boolean} avant */
  touche(avant) {
    const x = this.x,
      ids = this.ids || /** @type {string[]} */ ([]);
    if (!x) return;
    if (avant) {
      const id = ids.find(candidat => !this.vus.has(candidat));
      if (id) {
        this.vus.add(id);
        this.ordre = [...(this.ordre || []), id];
      } else if (ritPrefs().flCoeur) this.vus.add("coeur");
    } else {
      const id = [...(this.ordre || [])].reverse().find(candidat => this.vus.has(candidat));
      if (this.vus.has("coeur")) this.vus.delete("coeur");
      else if (id) this.vus.delete(id);
    }
    this.dessiner(x);
  },
  /** La fiche : la fleur avec le nombre au cœur et les titres des pétales, à compléter.
   *  @param {NombreDeFleur} x @param {string[]} ids */
  async imprimer(x, ids) {
    /** @type {?ChoixDImpression} */
    const reponse = await Dialogue.ouvrir(
      html`<h3>🖨 Imprimer : la fleur des nombres</h3>
      <label class="caseACocher"><input type="checkbox" id="impressionNombreCoeur" checked> écrire le nombre au cœur de la fleur</label>
      <label class="caseACocher"><input type="checkbox" id="impressionDeuxFleurs"> deux fleurs par page (à couper en deux)</label>
      <label class="caseACocher"><input type="checkbox" id="impressionPageCorrection"> ajouter une page avec la fleur complétée</label>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Imprimer</button></div>`,
      (/** @type {HTMLElement} */ boite, /** @type {FermetureDImpression} */ fermer) => {
        elementExige("[data-annuler]", boite).onclick = () => fermer(null);
        elementExige("[data-ok]", boite).onclick = () =>
          fermer({
            nombreAuCoeur: /** @type {HTMLInputElement} */ ($("#impressionNombreCoeur", boite)).checked,
            deux: /** @type {HTMLInputElement} */ ($("#impressionDeuxFleurs", boite)).checked,
            cor: /** @type {HTMLInputElement} */ ($("#impressionPageCorrection", boite)).checked,
          });
      }
    );
    if (!reponse) return;
    const nombrePetales = ids.length,
      texteNombre = flrFmt(x.n, x.decimales),
      niveau = ritNiveau();
    /** Dessine la fleur en SVG (un pétale par représentation) pour la fiche imprimée. */
    const fleur = (/** @type {boolean} */ plein) => {
      const petales = ids.map((id, i) => {
        const ang = -90 + (i * 360) / nombrePetales;
        return {
          id,
          i,
          ang,
          x: 100 + 62 * Math.cos((ang * Math.PI) / 180),
          y: 100 + 62 * Math.sin((ang * Math.PI) / 180),
        };
      });
      const largeurPetale = Math.min(54, ((2 * Math.PI * 62) / nombrePetales) * 0.85);
      return html`<div class="fleurImprimee"><svg viewBox="0 0 200 200"><path d="M100 105 C 98 150 103 175 100 200" stroke="${COULEURS_DE_LA_FLEUR.tige}" stroke-width="3" fill="none"/>${petales.map(({ i, ang, x: centreX, y: centreY }) => html`<ellipse cx="${centreX}" cy="${centreY}" rx="${Math.min(31, ((2 * Math.PI * 62) / nombrePetales) * 0.5)}" ry="40" transform="rotate(${ang + 90} ${centreX} ${centreY})" fill="${COULEURS_DES_PETALES[i % 3]}" stroke="${COULEURS_DES_FICHES.encre}" stroke-width="1.3"/>`)}<circle cx="100" cy="100" r="30" fill="${COULEURS_DE_LA_FLEUR.coeur}" stroke="${COULEURS_DES_FICHES.encre}" stroke-width="1.6"/>${reponse.nombreAuCoeur || plein ? html`<text x="100" y="100" text-anchor="middle" dominant-baseline="central" font-size="${Math.min(22, 120 / Math.max(2, texteNombre.length))}" font-weight="700">${texteNombre}</text>` : ""}</svg>${petales.map(
        ({ id, x: centreX, y: centreY }) => {
          const valeurHtml = plein ? FLR_PETALES[id].h(x.n, x.decimales) : "";
          return html`<div class="petaleImprime" style="left:${centreX / 2}%;top:${centreY / 2}%;width:${largeurPetale / 2}%">
        <div class="titreDuPetale">${FLR_PETALES[id].titre}</div>${plein ? html`<div class="fleurFicheValeur">${html.brut(valeurHtml)}</div>` : ""}</div>`;
        }
      )}</div>`;
    };
    const fiche = (/** @type {boolean} */ plein) =>
      html`<div class="fiche">${ritTete(plein ? "Ma fleur des nombres (correction)" : "Ma fleur des nombres", niveau)}${plein ? "" : html`<p class="consigne">✏️ ${reponse.nombreAuCoeur ? "Écris le nombre de toutes les façons." : "Trouve le nombre, puis complète la fleur."}</p>`}${fleur(plein)}</div>`;
    const pages = [
      reponse.deux
        ? html`<div class="page pageDeuxFiches">${fiche(false)}${fiche(false)}</div>`
        : html`<div class="page">${fiche(false)}</div>`,
      reponse.cor ? html`<div class="page">${fiche(true)}</div>` : "",
    ];
    ritImprimer({ titre: "Ma fleur des nombres", html: html`${pages}`, css: STYLE_DE_LA_FICHE_FLEUR });
  },
};
/* l'encadrement s'écrit « ≤ » (avant, posé par rituels/progression.js) */
{
  const entier = /** @type {(n: number) => string} */ (FLR_PETALES.encadre.h),
    decimal = FLR_PETALES.encadreDec.h;
  FLR_PETALES.encadre.h = n => entier(n).replace("&lt;", "≤");
  FLR_PETALES.encadreDec.h = (n, nombreDecimales) => decimal(n, nombreDecimales).replace(/&lt; <b>/g, "≤ <b>");
}

export { FLR_PETALES, RitFleur };
