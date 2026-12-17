/* Monnaie : pièces et billets en euros à poser sur le tapis, échanger, casser, payer un prix.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « monnaie » des préférences (centimes, total affiché).
   Accroches : s'inscrit dans OUTILS (id « monnaie ») ; images de monnaie-images.js ; mouvements de coeur/physique.js et
     de coeur/animations.js ; PIECES est aussi lu par rituels/fleur-des-nombres.js.
   Pourquoi ainsi (demandes et décisions d'origine) :
   · total affiché ou caché · « 🎲 Un prix » à payer, vérifier, solution
   · « Sans prix » : on peut quitter « Un prix » et revenir au tapis libre ; le total
     retrouve l'affichage d'avant (retenu dans totalAvant) ;
   Monnaie « vivante » (17 novembre 2026, outils « vivants ») :
   · une pièce ou un billet lâché sur le tapis tombe et rebondit un peu (Physique.tomber) ;
   · échange (B.O. du 31 octobre 2024, cycle 2 : « dix pièces de 1 € ont la même valeur qu'un billet de 10 € ») :
     « Échanger » (10 pièces ou billets identiques de valeur v deviennent 1 de valeur 10 v, quand il existe : 1 c → 10 c,
     10 c → 1 €, 1 € → 10 €, 10 € → 100 €…) et « Casser » (l'inverse ; double clic sur un billet ou une pièce aussi) ; les
     10 éléments filent un à un jusqu'à la place du nouveau billet (Mouv.apparier, Physique.rejoindre, comme « Faire
     un paquet » des tableaux), la casse fait l'inverse ; le total ne change pas, et la phrase d'échange le rappelle ;
   · un échange impossible (moins de 10 identiques, pas de valeur dix fois plus grande, rien à casser) secoue les
     éléments (Physique.secouer) et dit pourquoi ;
   · le tapis est mis à jour élément par élément (rien n'est réécrit), pour que les mouvements ne soient pas coupés. */
import { Mouv } from "../coeur/animations.js";
import { svg } from "../coeur/icones.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Physique } from "../coeur/physique.js";
import { Prefs } from "../coeur/preferences.js";
import { son } from "../coeur/son-et-ecran.js";
import { declarerOutils } from "./outils.js";

/** Les pièces et billets en euros : `valeur` en centimes (20000 pour 200 €) ; pour une pièce, `diametre` en millimètres et
 *  `matiere` (le métal) ; pour un billet, sa largeur `w` et sa hauteur `h` en millimètres. */
const PIECES = [
  { valeur: 1, diametre: 16.25, matiere: "cuivre" },
  { valeur: 2, diametre: 18.75, matiere: "cuivre" },
  { valeur: 5, diametre: 21.25, matiere: "cuivre" },
  { valeur: 10, diametre: 19.75, matiere: "or" },
  { valeur: 20, diametre: 22.25, matiere: "or" },
  { valeur: 50, diametre: 24.25, matiere: "or" },
  { valeur: 100, diametre: 23.25, matiere: "e1" },
  { valeur: 200, diametre: 25.75, matiere: "e2" },
  { valeur: 500, w: 120, h: 62 },
  { valeur: 1000, w: 127, h: 67 },
  { valeur: 2000, w: 133, h: 72 },
  { valeur: 5000, w: 140, h: 77 },
  { valeur: 10000, w: 147, h: 77 },
  { valeur: 20000, w: 153, h: 82 },
  { valeur: 50000, w: 160, h: 82 },
];
/** L'outil Monnaie : pièces et billets à glisser, compter une somme. */
const Monnaie = {
  tapis: [],
  prix: null,
  totalAvant: null,
  verdict: "",
  nid: 1,
  outil: null,
  note: "",
  els: null,
  zoneDessinee: null,
  prefs() {
    return { centimes: false, total: true, ...(Prefs.lire().monnaie || {}) };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    Prefs.ecrire({ monnaie: x });
  },
  /** Ouvre (ou ferme) la fenêtre de la monnaie. */
  ouvrir() {
    Panneaux.basculer(
      "monnaie",
      { titre: "Monnaie", icone: "monnaie", largeur: 78, h: 48, agrandir: true },
      (corps, fenetre) => {
        this.corps = corps;
        this.monterEnTete(fenetre);
        this.construire();
      }
    );
  },
  /* l'en-tête dans le gabarit : la corbeille (vider le tapis), le tiroir ⚙ (centimes, billets de 200 € et 500 €) et « ? » ; les actions sont dans la capsule */
  monterEnTete(fenetre) {
    this.fenetre = fenetre;
    const gabarit = Panneaux.gabarit(fenetre, {
      corbeille: { nom: "Vider le tapis", id: "mnVid", clic: () => this.vider() },
      reglages: { nom: "Réglages de la monnaie", construire: tiroir => this.dessinerTiroir(tiroir) },
      aide: () => this.bulles(),
    });
    this.tiroir = gabarit.tiroir;
    fenetre.addEventListener("fermeture", () => (this.fenetre = this.tiroir = null));
  },
  /** Vide le tapis : plus aucune pièce ni aucun billet, ni verdict. */
  vider() {
    this.tapis = [];
    this.verdict = "";
    this.note = "";
    this.rendreTapis();
    $("#monnaieVerdict", this.corps).innerHTML = "";
  },
  /* le tiroir : les centimes (pièces de 1 à 50 c) et les gros billets */
  dessinerTiroir(tiroir) {
    const preferences = this.prefs();
    tiroir.innerHTML = html`<div class="grpNom">Pièces et billets</div>
      <label class="caseACocher" title="Pièces de 1, 2, 5, 10, 20 et 50 centimes"><input type="checkbox" id="monnaieCentimes"${preferences.centimes ? html` checked` : ""}> centimes</label>
      <label class="caseACocher" title="Billets de 200 € et de 500 €"><input type="checkbox" id="monnaieGrandsBillets"${preferences.grands ? html` checked` : ""}> 200 € et 500 €</label>`;
    $("#monnaieCentimes", tiroir).onchange = evenement => {
      this.regler(x => (x.centimes = evenement.target.checked));
      this.quitterPrix();
    };
    $("#monnaieGrandsBillets", tiroir).onchange = evenement => {
      this.regler(x => (x.grands = evenement.target.checked));
      this.construire();
    };
  },
  /** Les bulles d'aide : l'élément visé et ce que l'on peut y faire. */
  bulles() {
    return [
      { sur: "#monnaieReserveZone", texte: "Un clic, ou glisser vers le tapis, pose une pièce ou un billet." },
      {
        sur: "#mnTapis",
        texte:
          "Tirer une pièce pour la déplacer ; un clic, ou la glisser vers la réserve, la retire ; double clic : la casser.",
      },
      { sur: "#monnaiePrix", texte: "Un prix au hasard : le payer avec les pièces et les billets." },
      { sur: "#monnaieEchanger", texte: "Échanger : 10 pièces ou billets identiques contre 1 qui vaut autant." },
      { sur: "#monnaieCasser", texte: "Casser : 1 pièce ou billet contre 10 plus petits qui valent autant." },
      { sur: "#monnaieRanger", texte: "Ranger le tapis : billets en haut, pièces dessous, par valeur." },
      { sur: "#monnaieBasculeTotal", texte: "Montrer ou cacher le total du tapis." },
      { sur: "#mnVid", texte: "Vider le tapis." },
      { sur: ".boutonReglagesPanneau", texte: "Réglages : centimes, billets de 200 € et 500 €." },
    ];
  },
  /* avec un prix à payer : Vérifier, puis un autre prix, la solution, quitter le prix */
  teteAvecUnPrixHtml(bouton) {
    const verifierHtml = html`<button class="btn actionPrincipale" id="monnaieVerifier" title="Vérifier le paiement">${html.brut(svg("coche", "iconeSvg iconeDansTexte"))}Vérifier</button>`;
    const autrePrixHtml = bouton(html`id="monnaiePrix"`, "Un autre prix au hasard", "de");
    const solutionHtml = bouton(
      html`id="monnaieSolution"`,
      "Solution : la façon de payer avec le moins de pièces et de billets",
      "ampoule"
    );
    const sortirHtml = bouton(
      html`id="monnaieSortirPrix"`,
      "Quitter le prix : revenir au tapis libre, avec le total comme avant",
      "annuler"
    );
    return html`${verifierHtml}
        ${autrePrixHtml}${solutionHtml}${sortirHtml}`;
  },
  /* la capsule : un prix (ou, avec un prix, Vérifier) en action principale ; les autres commandes en icônes */
  capsuleHtml(preferences) {
    const bouton = (att, nom, icone, actif) =>
      html`<button type="button" class="btnIc${actif ? " on" : ""}" ${att} title="${nom}" aria-label="${nom}">${html.brut(svg(icone))}</button>`;
    const prix = this.prix != null;
    const tete = prix
      ? this.teteAvecUnPrixHtml(bouton)
      : html`<button class="btn actionPrincipale" id="monnaiePrix" title="Un prix au hasard : le payer avec les pièces et les billets">${html.brut(svg("de", "iconeSvg iconeDansTexte"))}Un \
prix</button>`;
    const echangerHtml = bouton(
      html`id="monnaieEchanger"`,
      "Échanger : 10 pièces ou billets identiques contre 1 pièce ou 1 billet qui vaut autant",
      "paquet"
    );
    const casserHtml = bouton(
      html`id="monnaieCasser"`,
      "Casser : 1 pièce ou 1 billet contre 10 plus petits qui valent autant (double clic aussi)",
      "casser"
    );
    const rangerHtml = bouton(
      html`id="monnaieRanger"`,
      "Ranger le tapis : billets en haut, pièces dessous, par valeur",
      "liste"
    );
    const totalAffiche = preferences.total;
    const basculeHtml = bouton(
      html`id="monnaieBasculeTotal"`,
      totalAffiche ? "Total affiché : cliquer pour le cacher" : "Total caché : cliquer pour l'afficher",
      totalAffiche ? "oeil" : "cache",
      totalAffiche
    );
    return html`${tete}<span class="filet"></span>
      ${echangerHtml}${casserHtml}${rangerHtml}
      ${basculeHtml}`;
  },
  toutesPieces() {
    return PIECES.filter(piece => this.prefs().centimes || piece.valeur >= 100);
  },
  /** Écrit une somme en centimes : « 12 € 50 » (les centimes ne s'écrivent que s'il y en a). */
  fmt(centimes) {
    const e = Math.floor(centimes / 100),
      reste = centimes % 100;
    if (!(this.prefs().centimes || reste)) return `${e} €`;
    return `${e} €${reste ? " " + String(reste).padStart(2, "0") : ""}`;
  },
  nomV(valeur) {
    return valeur >= 100 ? `${valeur / 100} €` : `${valeur} c`;
  },
  /** Le dessin (image) d'une pièce ou d'un billet, à l'échelle du tapis. */
  dessin(x) {
    const src = MONNAIE_IMG[x.valeur];
    if (!src) return "";
    const [w, h] = this.taille(x);
    return `<img class="mnImg${x.w ? " billet" : ""}" src="${src}" alt="${this.nomV(x.valeur)}" draggable="false" width="${w.toFixed(1)}" height="${h.toFixed(1)}">`;
  },
  total() {
    return this.tapis.reduce((somme, tapis) => somme + tapis.valeur, 0);
  },
  /* un bouton de la réserve : la pièce ou le billet, dessiné à une taille fixe */
  boutonDeReserveHtml(piece) {
    const taille = piece.w
      ? 'width="74" height="40"'
      : `width="${piece.diametre * 2.2}" height="${piece.diametre * 2.2}"`;
    const imageHtml = this.dessin(piece).replace(/width="[\d.]+" height="[\d.]+"/, taille);
    return html`<button class="monnaieBoutonPiece" data-v="${piece.valeur}" title="Ajouter ${this.nomV(piece.valeur)}">${html.brut(imageHtml)}</button>`;
  },
  /** Dessine toute la fenêtre : prix à payer, total, tapis, réserve et commandes du bas. */
  construireOutil() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    const prixHtml = this.prix != null ? html`<div class="mnPrix">À payer : <b>${this.fmt(this.prix)}</b></div>` : "";
    corps.innerHTML = html`<div class="monnaieEnsemble">
      <div class="mnHaut">${prixHtml}<div class="mnTot" id="monnaieTotal"></div><div class="mnVer" id="monnaieVerdict">${this.verdict}</div><div class="monnaieMessage" id="monnaieMessageZone"
        aria-live="polite"></div></div>
      <div class="mnTapis" id="mnTapis"></div>
      <div class="mnRes" id="monnaieReserveZone">${this.dispo().map(piece => this.boutonDeReserveHtml(piece))}</div></div>`;
    Panneaux.capsule(this.fenetre, this.capsuleHtml(preferences));
    const fenetre = this.fenetre;
    $("#monnaieBasculeTotal", fenetre).onclick = () => {
      this.regler(x => (x.total = !x.total));
      this.construire();
    };
    $("#monnaiePrix", fenetre).onclick = () => this.nouveauPrix();
    $("#monnaieSortirPrix", fenetre)?.addEventListener("click", () => this.quitterPrix());
    $("#monnaieVerifier", fenetre)?.addEventListener("click", () => this.verifier());
    $("#monnaieSolution", fenetre)?.addEventListener("click", () => this.solution());
    $("#monnaieRanger", fenetre).onclick = () => this.ranger();
    $("#monnaieEchanger", fenetre).onclick = () => this.armer("echange");
    $("#monnaieCasser", fenetre).onclick = () => this.armer("casse");
    corps.querySelectorAll("[data-v]").forEach(element => (element.onclick = () => this.ajouter(+element.dataset.v)));
    this.rendreTapis();
  },
  /* dep : d'où la pièce tombe, {x, y} (point de l'écran où elle a été lâchée ou prise, vol : elle vient de loin) ou {centre:true} */
  poser(valeur, x, y, dep) {
    const zone = $("#mnTapis", this.corps);
    if (!zone) return;
    const modele = PIECES.find(candidat => candidat.valeur === valeur),
      w = modele.w ? modele.w * 1.25 : modele.diametre * 2.6;
    if (x == null) {
      // place libre : billets en haut, pièces en dessous, rangées par valeur
      const largeur = zone.clientWidth || 900,
        memes = this.tapis.filter(piece => piece.valeur === valeur);
      if (memes.length) {
        const dernier = memes.at(-1);
        x = dernier.x + (modele.w ? 26 : w * 0.55);
        y = dernier.y + (modele.w ? 14 : 0);
      } else {
        const colonne = this.dispo()
            .filter(candidat => !!candidat.w === !!modele.w)
            .findIndex(candidat => candidat.valeur === valeur),
          n = this.dispo().filter(candidat => !!candidat.w === !!modele.w).length;
        x =
          12 +
          (modele.w
            ? colonne * ((largeur - 40) / Math.max(1, n))
            : (n - 1 - colonne) * ((largeur - 40) / Math.max(1, n)));
        y = modele.w ? 12 : Math.max(200, (zone.clientHeight || 400) - 90);
      }
      x = Math.min(Math.max(4, x), largeur - w - 4);
    }
    const piece = { id: this.nid++, valeur: valeur, x, y };
    this.tapis.push(piece);
    this.verdict = "";
    this.note = "";
    this.rendreTapis();
    const e = dep && this.els?.get(piece.id);
    if (e) {
      let { x: dx, y: dy } = dep;
      if (dep.centre) {
        const cadre = e.getBoundingClientRect();
        dx = cadre.left + cadre.width / 2;
        dy = cadre.top + cadre.height / 2;
      }
      Physique.tomber(e, dx, dy, { vol: !!dep.vol });
    }
    return piece;
  },
  /* le tapis est mis à jour élément par élément : un billet qui vole ou qui tombe n'est jamais réécrit sous ses mouvements */
  dessinerTapis() {
    const zone = $("#mnTapis", this.corps);
    if (!zone) return;
    const preferences = this.prefs();
    // la zone du tapis a été recréée (fenêtre rouverte ou reconstruite) : on repart d'une table d'éléments vide
    if (this.zoneDessinee !== zone) {
      this.zoneDessinee = zone;
      this.els = new Map();
    }
    // on retire les éléments dont la pièce n'est plus sur le tapis, sauf ceux qui volent encore (animation en cours)
    const ids = new Set(this.tapis.map(piece => piece.id));
    /** @type {HTMLElement[]} */ ([...zone.children]).forEach(element => {
      if (!ids.has(+element.dataset.id) && !element.classList.contains("pieceEnVol")) element.remove();
    });
    for (const id of [...this.els.keys()]) if (!ids.has(id)) this.els.delete(id);
    // marque « piecePrete » : les valeurs échangeables avec l'outil Échanger, les pièces cassables avec l'outil Casser
    const prets = this.outil === "echange" ? new Set(this.echangeables()) : null;
    // chaque pièce garde son élément : créé s'il manque, sinon mis à jour (image, place, marque « piecePrete »)
    for (const piece of this.tapis) {
      let e = this.els.get(piece.id);
      const modele = PIECES.find(candidat => candidat.valeur === piece.valeur);
      if (!e) {
        e = this.elementTapis(piece, modele);
        this.els.set(piece.id, e);
        zone.append(e);
      } else if (e.dataset.monnaieEtat !== String(this.e)) {
        const dessinHtml = this.dessin(modele);
        e.innerHTML = html.brut(dessinHtml);
      }
      e.dataset.monnaieEtat = String(this.e);
      e.style.left = piece.x + "px";
      e.style.top = piece.y + "px";
      e.classList.toggle("piecePrete", this.estPrete(piece, prets));
    }
    // l'ordre des éléments suit celui du tapis (la dernière pièce posée est dessus) ; seuls les éléments mal rangés sont déplacés
    const ordre = this.tapis.map(piece => this.els.get(piece.id)),
      reels = [...zone.children].filter(element => !element.classList.contains("pieceEnVol"));
    const k = ordre.findIndex((element, i) => element !== reels[i]);
    if (k >= 0) ordre.slice(k).forEach(element => zone.append(element));
    this.majAutourDuTapis(zone, preferences);
  },
  /* marque « piecePrete » : avec Échanger, une valeur échangeable ; avec Casser, une pièce qui se casse */
  estPrete(piece, prets) {
    return this.outil === "echange" ? prets.has(piece.valeur) : this.outil === "casse" && this.peutCasser(piece);
  },
  /* autour du tapis : le total (ou « ? € » s'il est caché), le verdict du prix, la note, les boutons Échanger et Casser */
  majAutourDuTapis(zone, preferences) {
    const zoneTotal = $("#monnaieTotal", this.corps);
    if (zoneTotal)
      zoneTotal.innerHTML = preferences.total
        ? html`Sur le tapis : <b>${this.fmt(this.total())}</b>`
        : html`Sur le tapis : <b class="cache">? €</b>`;
    const zoneVerdict = $("#monnaieVerdict", this.corps);
    if (zoneVerdict) zoneVerdict.innerHTML = html`${this.verdict}`;
    const n = $("#monnaieMessageZone", this.corps);
    if (n) n.innerHTML = html`${this.note}`;
    // les boutons Échanger et Casser s'allument selon l'outil ; Échanger signale qu'un échange est possible
    const boutonEchange = $("#monnaieEchanger", this.fenetre),
      boutonCasse = $("#monnaieCasser", this.fenetre);
    boutonEchange?.classList.toggle("on", this.outil === "echange");
    boutonEchange?.classList.toggle("piecePrete", this.outil !== "echange" && this.echangeables().length > 0);
    boutonCasse?.classList.toggle("on", this.outil === "casse");
    zone.classList.toggle("outil", !!this.outil);
  },
  /* un billet ou une pièce du tapis : on le tire pour le déplacer (il retombe), on le tire vers la réserve pour le retirer ;
     un clic le retire, ou agit selon l'outil Échanger / Casser ; deux clics rapprochés le cassent */
  elementTapis(piece, modele) {
    const e = el("div", { class: "monnaiePiece", title: this.nomV(piece.valeur) }, this.dessin(modele));
    e.dataset.id = piece.id;
    let geste = null;
    const reserve = () => $("#monnaieReserveZone", this.corps);
    e.addEventListener("pointerdown", evenement => {
      if (evenement.button > 0) return;
      geste = { x: evenement.clientX, y: evenement.clientY, departX: piece.x, departY: piece.y, bouge: false };
      e.setPointerCapture(evenement.pointerId);
      e.style.zIndex = "5";
    });
    e.addEventListener("pointermove", evenement => {
      if (!geste) return;
      const dx = evenement.clientX - geste.x,
        dy = evenement.clientY - geste.y;
      if (Math.hypot(dx, dy) > 5) geste.bouge = true;
      if (geste.bouge) {
        piece.x = geste.departX + dx;
        piece.y = geste.departY + dy;
        e.style.left = piece.x + "px";
        e.style.top = piece.y + "px";
        const cadre = reserve()?.getBoundingClientRect();
        reserve()?.classList.toggle(
          "cible",
          !!cadre && evenement.clientY > cadre.top && evenement.clientX > cadre.left && evenement.clientX < cadre.right
        );
      }
    });
    e.addEventListener("pointerup", evenement => {
      const resultat = reserve(),
        cadre = resultat?.getBoundingClientRect();
      resultat?.classList.remove("cible");
      e.style.zIndex = "";
      if (!geste) return;
      const bouge = geste.bouge;
      geste = null;
      if (!bouge) return this.toucher(piece);
      if (cadre && evenement.clientY > cadre.top && evenement.clientX > cadre.left && evenement.clientX < cadre.right) {
        this.retirerPiece(piece);
        return;
      }
      const i = this.tapis.indexOf(piece);
      if (i >= 0) {
        this.tapis.splice(i, 1);
        this.tapis.push(piece);
      }
      this.rendreTapis();
      const cadreFinal = e.getBoundingClientRect();
      Physique.tomber(e, cadreFinal.left + cadreFinal.width / 2, cadreFinal.top + cadreFinal.height / 2); // lâché : il retombe
    });
    e.addEventListener("pointercancel", () => {
      geste = null;
      e.style.zIndex = "";
    });
    return e;
  },
  /** Retire une pièce ou un billet du tapis. */
  retirerPiece(piece) {
    this.tapis = this.tapis.filter(tapis => tapis !== piece);
    this.verdict = "";
    this.note = "";
    this.rendreTapis();
  },
  /* ----- échanger, casser : 10 de valeur v ↔ 1 de valeur 10 v ----- */
  superieure(valeur) {
    return this.dispo().find(candidat => candidat.valeur === valeur * 10);
  },
  inferieure(valeur) {
    return valeur % 10 === 0 ? this.dispo().find(candidat => candidat.valeur === valeur / 10) : null;
  },
  peutCasser(piece) {
    return !!this.inferieure(piece.valeur);
  },
  /* les valeurs dont le tapis porte au moins 10 éléments identiques et qui ont une valeur dix fois plus grande */
  echangeables() {
    const comptes = {};
    this.tapis.forEach(piece => (comptes[piece.valeur] = (comptes[piece.valeur] || 0) + 1));
    return Object.keys(comptes)
      .map(Number)
      .filter(valeur => comptes[valeur] >= 10 && this.superieure(valeur));
  },
  /* « 10 pièces de 1 € », « 1 billet de 10 € » */
  nomPiece(valeur, n) {
    const billet = !!PIECES.find(candidat => candidat.valeur === valeur)?.w;
    return `${n} ${billet ? "billet" : "pièce"}${n > 1 ? "s" : ""} de ${this.nomV(valeur)}`;
  },
  /** Arme l'outil Échanger ou Casser (« mode ») ; s'il n'y a qu'un seul choix possible, l'action se fait tout de
   *  suite. */
  armer(mode) {
    const e = this.echangeables(),
      cassables = this.tapis.filter(piece => this.peutCasser(piece));
    this.outil = this.outil === mode ? null : mode;
    this.verdict = "";
    if (this.outil === "echange") {
      /* une seule pile de 10 identiques prête : l'échange se fait tout de suite */
      if (e.length === 1) {
        this.outil = null;
        return this.echanger(this.tapis.find(piece => piece.valeur === e[0]));
      }
      this.note = e.length
        ? "Touchez une pile de 10 pièces ou billets identiques (entourée) : elle s'échange contre 1 plus grand."
        : "Il faut 10 pièces ou billets identiques pour échanger. Posez-en 10, puis touchez une pièce.";
    } else if (this.outil === "casse") {
      if (cassables.length === 1) {
        this.outil = null;
        return this.casser(cassables[0]);
      }
      this.note = cassables.length
        ? "Touchez un billet ou une pièce (entouré) : il se casse en 10 plus petits."
        : "Rien à casser pour l'instant : posez un billet ou une pièce de 10 c ou plus.";
    } else this.note = "";
    this.dessinerTapis();
  },
  /* un clic sur un élément du tapis */
  toucher(piece) {
    if (this.outil === "echange") return this.tenterEchange(piece);
    if (this.outil === "casse") return this.tenterCasse(piece);
    if (!this.peutCasser(piece)) return this.retirerPiece(piece);
    /* un clic retire, deux clics cassent : le retrait attend un instant le second clic */
    const maintenant = performance.now();
    if (piece.cl && maintenant - piece.cl < 320) {
      clearTimeout(piece.tm);
      piece.cl = 0;
      return this.tenterCasse(piece);
    }
    piece.cl = maintenant;
    piece.tm = setTimeout(() => {
      piece.cl = 0;
      if (this.tapis.includes(piece)) this.retirerPiece(piece);
    }, 320);
  },
  /* refus : les éléments de cette valeur se secouent et un mot dit pourquoi */
  refuser(valeur, message) {
    this.note = html`<span class="verdictFaux">${message}</span>`;
    this.verdict = "";
    this.dessinerTapis();
    this.tapis.filter(piece => piece.valeur === valeur).forEach(piece => Physique.secouer(this.els.get(piece.id)));
  },
  /** Un clic en mode Échanger : l'échange se fait s'il y a 10 identiques, sinon un mot dit pourquoi. */
  tenterEchange(piece) {
    const valeur = piece.valeur,
      n = this.tapis.filter(tapis => tapis.valeur === valeur).length,
      sup = this.superieure(valeur);
    if (!sup) {
      const grand = PIECES.find(candidat => candidat.valeur === valeur * 10);
      return this.refuser(
        valeur,
        grand
          ? `Pour faire ${this.nomPiece(valeur * 10, 1)}, cochez « 200 € et 500 € ».`
          : `Il n'y a pas de pièce ou de billet de ${this.nomV(valeur * 10)} : on ne peut pas échanger plus.`
      );
    }
    if (n < 10)
      return this.refuser(
        valeur,
        `Il faut ${this.nomPiece(valeur, 10)} pour faire ${this.nomPiece(valeur * 10, 1)}. Ici, il y en a ${n}.`
      );
    this.outil = null;
    this.echanger(piece);
  },
  /** Un clic en mode Casser : le billet ou la pièce se casse s'il y a plus petit, sinon un mot dit pourquoi. */
  tenterCasse(piece) {
    if (this.peutCasser(piece)) {
      this.outil = null;
      return this.casser(piece);
    }
    const bas = piece.valeur % 10 === 0 && PIECES.some(candidat => candidat.valeur === piece.valeur / 10),
      billet = !!PIECES.find(candidat => candidat.valeur === piece.valeur)?.w;
    const nature = billet ? "Un billet" : "Une pièce";
    this.refuser(
      piece.valeur,
      bas
        ? `Pour casser ${this.nomPiece(piece.valeur, 1)}, cochez « centimes ».`
        : `${nature} de ${this.nomV(piece.valeur)} ne se casse pas : il n'y a rien de plus petit.`
    );
  },
  /* la phrase qui dit que la valeur ne change pas (et le total, quand il est affiché) */
  phraseEchange(gauche, droite, verbe = "valent") {
    const total = this.prefs().total ? html` Le total ne change pas : <b>${this.fmt(this.total())}</b>.` : "";
    return html`<b>${gauche}</b> ${verbe} autant que <b>${droite}</b>.${total}`;
  },
  /* « Échanger » : les 10 éléments les plus proches de t (de même valeur) filent un à un jusqu'à la place du nouveau billet, puis il apparaît */
  echanger(piece) {
    const zone = $("#mnTapis", this.corps);
    if (!zone) return;
    const valeur = piece.valeur,
      sup = this.superieure(valeur);
    if (!sup) return;
    const dix = this.dixProches(piece);
    if (dix.length < 10) return;
    const nouveau = this.billetDeChange(sup, dix, zone);
    const ids = new Set(dix.map(membre => membre.id)),
      els = dix.map(membre => this.els.get(membre.id)).filter(Boolean);
    /* l'état change tout de suite (le total reste le même) ; les 10 copies vivantes restent sur le tapis le temps de filer */
    els.forEach(element => element.classList.add("pieceEnVol"));
    this.tapis = this.tapis.filter(membre => !ids.has(membre.id));
    this.tapis.push(nouveau);
    this.verdict = "";
    this.note = this.phraseEchange(this.nomPiece(valeur, 10), this.nomPiece(sup.valeur, 1));
    this.dessinerTapis();
    this.animerEchange(nouveau, els);
  },
  /* les 10 éléments de même valeur les plus proches de t */
  dixProches(piece) {
    const valeur = piece.valeur;
    const [largeurPiece, hauteurPiece] = this.taille(PIECES.find(candidat => candidat.valeur === valeur)),
      cen = membre => [membre.x + largeurPiece / 2, membre.y + hauteurPiece / 2];
    const dix = this.tapis
      .filter(tapis => tapis.valeur === valeur)
      .sort(
        (premier, second) =>
          Math.hypot(cen(premier)[0] - cen(piece)[0], cen(premier)[1] - cen(piece)[1]) -
          Math.hypot(cen(second)[0] - cen(piece)[0], cen(second)[1] - cen(piece)[1])
      )
      .slice(0, 10);
    return dix;
  },
  /* le nouveau billet, posé au centre des dix éléments qu'il remplace */
  billetDeChange(sup, dix, zone) {
    const [largeurPiece, hauteurPiece] = this.taille(PIECES.find(candidat => candidat.valeur === dix[0].valeur)),
      cen = membre => [membre.x + largeurPiece / 2, membre.y + hauteurPiece / 2];
    const [largeur, hauteur] = this.taille(sup),
      centreX = dix.reduce((somme, membre) => somme + cen(membre)[0], 0) / 10,
      centreY = dix.reduce((somme, membre) => somme + cen(membre)[1], 0) / 10;
    const nouveau = {
      id: this.nid++,
      valeur: sup.valeur,
      x: Math.max(0, Math.min(centreX - largeur / 2, (zone.clientWidth || largeur) - largeur)),
      y: Math.max(0, Math.min(centreY - hauteur / 2, (zone.clientHeight || hauteur) - hauteur)),
    };
    return nouveau;
  },
  /* les 10 éléments filent un à un jusqu'à la place du nouveau billet, puis il apparaît */
  animerEchange(nouveau, els) {
    const n = this.els.get(nouveau.id),
      fin = () => els.forEach(element => element.remove());
    if (!n || Mouv.reduit() || els.length !== 10) {
      fin();
      return;
    }
    n.style.opacity = "0";
    const cadreBillet = n.getBoundingClientRect(),
      pts = Array.from({ length: 10 }, (_, i) => [
        cadreBillet.left + (((i % 5) + 0.5) * cadreBillet.width) / 5,
        cadreBillet.top + ((Math.floor(i / 5) + 0.5) * cadreBillet.height) / 2,
      ]);
    const cadres = els.map(element => element.getBoundingClientRect()),
      lien = Mouv.apparier(cadres, pts);
    let reste = els.length;
    /** Fin de l'animation : le nouveau billet apparaît, les dix éléments s'effacent. */
    const montrer = () => {
      clearTimeout(secours);
      if (!n.isConnected) {
        fin();
        return;
      }
      n.style.opacity = "";
      Physique.souder(n, { opacite: 0.2 });
      els.forEach(
        element =>
          (element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).onfinish = () =>
            element.remove())
      );
      Physique.accueillir($("#monnaieTotal", this.corps)); // le total, lui, n'a pas bougé
    };
    const secours = setTimeout(() => {
      reste = -1;
      n.style.opacity = "";
      fin();
    }, 1600);
    [...els.keys()]
      .sort((premier, second) => lien[premier] - lien[second])
      .forEach((i, indice) => {
        const cadre = cadres[i],
          [cibleX, cibleY] = pts[lien[i]],
          reduction = Math.min(
            1,
            ((cadreBillet.width / 5) * 0.9) / cadre.width,
            ((cadreBillet.height / 2) * 0.9) / cadre.height
          );
        const trajet = Physique.rejoindre(
          els[i],
          {
            dx: cibleX - (cadre.left + cadre.width / 2),
            dy: cibleY - (cadre.top + cadre.height / 2),
            sx: reduction,
            sy: reduction,
          },
          { retard: indice * 22 }
        );
        if (trajet)
          trajet.onfinish = () => {
            if (--reste === 0) montrer();
          };
      });
  },
  /* « Casser » : le billet s'efface et 10 plus petits jaillissent de sa place, en deux rangées de 5 */
  casser(piece) {
    const zone = $("#mnTapis", this.corps),
      inf = this.inferieure(piece.valeur);
    if (!zone || !inf) return;
    // la taille de la pièce cassée et celle des dix plus petites
    const [largeurPiece, hauteurPiece] = this.taille(PIECES.find(candidat => candidat.valeur === piece.valeur)),
      [w, h] = this.taille(inf),
      largeur = zone.clientWidth || 900,
      hauteur = zone.clientHeight || 400,
      billet = !!inf.w;
    // l'espacement des dix : des billets qui se chevauchent, des pièces qui ne se touchent pas ; réduit au besoin pour tenir dans le tapis
    let dx = billet ? w * 0.34 : w * 1.02,
      dy = billet ? h * 0.5 : h * 1.02;
    dx = Math.max(w * 0.3, Math.min(dx, (largeur - 8 - w) / 4));
    dy = Math.max(h * 0.3, Math.min(dy, hauteur - 8 - h));
    // les deux rangées de 5 sont centrées sur la pièce cassée, sans sortir du tapis
    const centreX = piece.x + largeurPiece / 2,
      centreY = piece.y + hauteurPiece / 2,
      coinX = Math.max(4, Math.min(centreX - (dx * 4 + w) / 2, largeur - dx * 4 - w - 4)),
      coinY = Math.max(4, Math.min(centreY - (dy + h) / 2, hauteur - dy - h - 4));
    const nouveaux = Array.from({ length: 10 }, (_, i) => ({
      id: this.nid++,
      valeur: inf.valeur,
      x: coinX + (i % 5) * dx,
      y: coinY + Math.floor(i / 5) * dy,
    }));
    // la pièce cassée s'efface mais reste marquée « vol », pour que dessinerTapis ne la retire pas en pleine animation
    const vieux = this.els.get(piece.id);
    vieux?.classList.add("pieceEnVol");
    this.tapis = this.tapis.filter(membre => membre !== piece);
    this.tapis.push(...nouveaux);
    this.verdict = "";
    this.note = this.phraseEchange(this.nomPiece(piece.valeur, 1), this.nomPiece(inf.valeur, 10), "vaut");
    this.dessinerTapis();
    // mouvements réduits : pas d'animation
    if (Mouv.reduit()) {
      vieux?.remove();
      return;
    }
    if (vieux) {
      vieux.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.04)" }], {
        duration: 170,
        fill: "forwards",
      }).onfinish = () => vieux.remove();
      setTimeout(() => vieux.remove(), 1000);
    }
    // chaque nouvelle pièce part du centre de l'ancienne, toute petite, et rejoint sa place avec un léger retard
    nouveaux.forEach((membre, indice) => {
      const e = this.els.get(membre.id);
      if (!e) return;
      Physique.rejoindre(
        e,
        { dx: centreX - (membre.x + w / 2), dy: centreY - (membre.y + h / 2), sx: 0.25, sy: 0.25 },
        { depuis: true, retard: 110 + indice * 20 }
      );
    });
    // quand toutes les pièces sont arrivées, le total ondule
    setTimeout(() => Physique.accueillir($("#monnaieTotal", this.corps)), 110 + 9 * 20 + 420);
  },
  /** Revient au tapis libre : plus de prix, le total retrouve l'affichage d'avant « Un prix » (le tapis reste). */
  quitterPrix() {
    if (this.prix != null && this.totalAvant != null) this.regler(x => (x.total = this.totalAvant));
    this.prix = null;
    this.totalAvant = null;
    this.verdict = "";
    this.construire();
  },
  /** Tire un prix au hasard (en centimes) et vide le tapis. */
  nouveauPrix() {
    const preferences = this.prefs();
    if (this.prix == null) this.totalAvant = preferences.total; // retenu pour « Sans prix » ; un nouveau prix garde le premier
    this.prix = preferences.centimes
      ? (100 + Math.floor(Math.random() * 1900)) * 1
      : (2 + Math.floor(Math.random() * 49)) * 100;
    if (preferences.centimes) this.prix = Math.round(this.prix / 5) * 5;
    this.tapis = [];
    this.verdict = "";
    this.regler(x => (x.total = false));
    this.construire();
  },
  /** Compare le tapis au prix : le compte est bon, ou ce qu'il manque ou ce qu'il y a de trop. */
  verifier() {
    const somme = this.total(),
      ecart = somme - this.prix;
    if (ecart === 0) this.verdict = html`<span class="ok">✓ Le compte est bon !</span>`;
    else if (ecart < 0) this.verdict = html`<span class="verdictFaux">Il manque ${this.fmt(-ecart)}.</span>`;
    else this.verdict = html`<span class="verdictFaux">Il y a ${this.fmt(ecart)} de trop.</span>`;
    if (ecart === 0) {
      const n = this.decomposer(this.prix).length;
      if (this.tapis.length > n)
        this.verdict = html`${this.verdict} <span class="small">On peut aussi payer avec seulement ${n} pièce${n > 1 ? "s ou billets" : " ou billet"}.</span>`;
      son([
        [880, 0, 0.12, 0.25],
        [1320, 0.13, 0.18, 0.25],
      ]);
    }
    this.regler(x => (x.total = true));
    this.construire();
  },
  /** La façon de payer une somme avec le moins de pièces et de billets (la liste de leurs valeurs). */
  decomposer(reste) {
    const out = [];
    for (const x of [...this.dispo()].sort((premier, second) => second.valeur - premier.valeur))
      while (reste >= x.valeur) {
        out.push(x.valeur);
        reste -= x.valeur;
      }
    return out;
  },
  /* la solution se pose pièce après pièce, chacune tombe sur le tapis */
  solution() {
    this.tapis = [];
    this.note = "";
    this.outil = null;
    this.rendreTapis();
    const liste = this.decomposer(this.prix),
      fin = () => {
        this.verdict = html`<span class="small">La façon de payer avec le moins de pièces et de billets.</span>`;
        this.rendreTapis();
      },
      jeton = (this._seq = {});
    if (Mouv.reduit()) {
      liste.forEach(valeur => this.ajouter(valeur));
      return fin();
    }
    /** Pose la pièce ou le billet numéro « i » de la solution, puis passe à la suivante. */
    const suite = i => {
      if (this._seq !== jeton) return;
      if (i >= liste.length) return fin();
      this.ajouter(liste[i], undefined, undefined, { centre: true });
      setTimeout(() => suite(i + 1), 110);
    };
    suite(0);
  },
  /* ----- l'échelle du tapis et la taille des pièces ----- */
  K: 4.2,
  dispo() {
    const grands = this.prefs().grands;
    return this.toutesPieces().filter(piece => grands || piece.valeur <= 10000);
  },
  /* billets et pièces à l'échelle du tapis : un billet tient sur un quart de sa largeur et un peu plus de la moitié de sa hauteur
     (taille d'origine au plus, le tiers au moins) ; quand la fenêtre change de taille, tout le tapis suit */
  echelle() {
    const zone = $("#mnTapis", this.corps);
    if (!zone?.clientWidth || !zone.clientHeight) return this.e || 1;
    return Math.max(0.3, Math.min(1, (zone.clientWidth * 0.24) / 294, (zone.clientHeight * 0.45) / 154));
  },
  /* tout le tapis suit l'échelle, et rien ne déborde du tapis */
  majEchelle() {
    const e = this.echelle(),
      zone = $("#mnTapis", this.corps);
    if (this.e && Math.abs(e - this.e) > 0.005) {
      const facteur = e / this.e;
      this.tapis.forEach(piece => {
        piece.x *= facteur;
        piece.y *= facteur;
      });
    }
    this.e = e;
    if (zone?.clientWidth && zone.clientHeight)
      this.tapis.forEach(piece => {
        const [w, h] = this.taille(PIECES.find(candidat => candidat.valeur === piece.valeur));
        piece.x = Math.max(0, Math.min(piece.x, zone.clientWidth - w));
        piece.y = Math.max(0, Math.min(piece.y, zone.clientHeight - h));
      });
  },
  /** La taille (largeur, hauteur) d'une pièce ou d'un billet à l'échelle du tapis. */
  taille(x) {
    const e = this.e || 1;
    if (!x.w) return [x.diametre * this.K * e, x.diametre * this.K * e];
    /* les grands billets (200 € et 500 €) sont dessinés plus allongés */
    const rapport = x.valeur >= 20000 ? 0.5125 : x.h / x.w;
    return [x.w * 2 * e, x.w * 2 * e * rapport];
  },
  /** Construit la fenêtre, puis branche le suivi de sa taille et la réserve. */
  construire() {
    this.construireOutil();
    const corps = this.corps;
    if (!corps?.isConnected) return;
    this.suivreTapis(corps);
    this.brancherReserve(corps);
  },
  /* le tapis suit la taille de sa fenêtre : l'échelle des pièces change */
  suivreTapis(corps) {
    const zoneTapis = $("#mnTapis", corps);
    this._ro?.disconnect();
    if (zoneTapis && typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => {
        if (zoneTapis.isConnected && Math.abs(this.echelle() - (this.e || 1)) > 0.005) this.rendreTapis();
      });
      this._ro.observe(zoneTapis);
    }
  },
  /* glisser une pièce ou un billet de la réserve vers le tapis (ou cliquer dessus) */
  brancherReserve(corps) {
    corps.querySelectorAll(".monnaieBoutonPiece[data-v]").forEach(bouton => {
      bouton.onclick = null;
      bouton.addEventListener("pointerdown", evenement => this.glisserReserve(evenement, bouton, corps));
    });
  },
  /** Glisser depuis la réserve : un fantôme suit la souris ; lâché sur le tapis, la pièce ou le billet y tombe. */
  glisserReserve(evenement, bouton, corps) {
    if (evenement.button > 0) return;
    evenement.preventDefault();
    const valeur = +bouton.dataset.v,
      x = PIECES.find(candidat => candidat.valeur === valeur),
      [w, h] = this.taille(x);
    const geste = { x: evenement.clientX, y: evenement.clientY, bouge: false, fant: null };
    const tapis = $("#mnTapis", corps);
    /** Pendant le glissement : le fantôme suit la souris et le tapis s'éclaire quand on le survole. */
    const deplacer = e => {
      if (!geste.bouge && Math.hypot(e.clientX - geste.x, e.clientY - geste.y) < 6) return;
      if (!geste.fant) {
        geste.bouge = true;
        geste.fant = el("div", { class: "mnFant" }, this.dessin(x));
        document.body.append(geste.fant);
      }
      geste.fant.style.left = e.clientX - w / 2 + "px";
      geste.fant.style.top = e.clientY - h / 2 + "px";
      const cadre = tapis.getBoundingClientRect();
      tapis.classList.toggle(
        "cible",
        e.clientX > cadre.left && e.clientX < cadre.right && e.clientY > cadre.top && e.clientY < cadre.bottom
      );
    };
    /** Fin du glissement : un simple clic pose la pièce, un lâcher sur le tapis la pose à cet endroit. */
    const lacher = e => {
      document.removeEventListener("pointermove", deplacer);
      document.removeEventListener("pointerup", lacher);
      geste.fant?.remove();
      tapis.classList.remove("cible");
      const cadreBouton = bouton.getBoundingClientRect();
      if (!geste.bouge)
        return this.ajouter(valeur, undefined, undefined, {
          x: cadreBouton.left + cadreBouton.width / 2,
          y: cadreBouton.top + cadreBouton.height / 2,
          vol: true,
        }); // un clic : il vole de la réserve et tombe
      const cadre = tapis.getBoundingClientRect();
      if (e.clientX > cadre.left && e.clientX < cadre.right && e.clientY > cadre.top && e.clientY < cadre.bottom)
        this.ajouter(
          valeur,
          Math.max(0, Math.min(cadre.width - w, e.clientX - cadre.left - w / 2)),
          Math.max(0, Math.min(cadre.height - h, e.clientY - cadre.top - h / 2)),
          { x: e.clientX, y: e.clientY }
        ); // lâché : il tombe de la main
    };
    document.addEventListener("pointermove", deplacer);
    document.addEventListener("pointerup", lacher);
  },
  rendreTapis() {
    this.majEchelle();
    this.dessinerTapis();
  },
  /** Ajoute une pièce ou un billet (à la place donnée, sinon à la première place libre) ; « dep » : d'où il tombe. */
  ajouter(valeur, x, y, dep) {
    if (x == null) {
      const zone = $("#mnTapis", this.corps),
        largeur = zone?.clientWidth || 1200,
        hauteur = zone?.clientHeight || 500,
        modele = PIECES.find(candidat => candidat.valeur === valeur),
        [w, h] = this.taille(modele);
      const modeleDe = piece => PIECES.find(candidat => candidat.valeur === piece.valeur),
        memes = this.tapis.filter(piece => piece.valeur === valeur);
      if (memes.length) {
        const dernier = memes.at(-1);
        x = dernier.x + (modele.w ? 26 : w * 0.45);
        y = dernier.y + (modele.w ? 8 : 0);
      } else {
        const billets = this.tapis.filter(piece => modeleDe(piece).w),
          basBillets = billets.length
            ? Math.max(...billets.map(piece => piece.y + this.taille(modeleDe(piece))[1]))
            : 0;
        const bande = this.tapis.filter(piece => !!modeleDe(piece).w === !!modele.w);
        y = !modele.w && basBillets ? basBillets + 24 : 12;
        x = bande.length ? Math.max(...bande.map(piece => piece.x + this.taille(modeleDe(piece))[0])) + 22 : 12;
        if (x + w > largeur - 6) {
          x = 12;
          y = Math.max(...bande.map(piece => piece.y + this.taille(modeleDe(piece))[1])) + 14;
        }
      }
      x = Math.max(4, Math.min(x, largeur - w - 4));
      y = Math.max(4, Math.min(y, hauteur - h - 4));
    }
    return this.poser(valeur, x, y, dep);
  },
  /* billets en haut, pièces en dessous, du plus grand au plus petit, en piles */
  ranger() {
    const zone = $("#mnTapis", this.corps);
    if (!zone || !this.tapis.length) return;
    const largeur = zone.clientWidth || 900,
      groupes = [...new Set(this.tapis.map(piece => piece.valeur))].sort((premier, second) => second - premier);
    let x = 12,
      y = 12,
      hLigne = 0,
      billets = true;
    for (const valeur of groupes) {
      const modele = PIECES.find(candidat => candidat.valeur === valeur),
        [w, h] = this.taille(modele),
        lot = this.tapis.filter(piece => piece.valeur === valeur),
        n = lot.length;
      if (billets && !modele.w) {
        billets = false;
        x = 12;
        y += hLigne + 16;
        hLigne = 0;
      }
      const dx = modele.w ? 22 : w * 0.42,
        larg = w + (n - 1) * dx;
      if (x + larg > largeur - 8 && x > 12) {
        x = 12;
        y += hLigne + 14;
        hLigne = 0;
      }
      lot.forEach((piece, indice) => {
        piece.x = x + indice * dx;
        piece.y = y + (modele.w ? indice * 6 : 0);
      });
      x += larg + 22;
      hLigne = Math.max(hLigne, h + (modele.w ? (n - 1) * 6 : 0));
    }
    this.rendreTapis();
  },
};

declarerOutils({
  id: "monnaie",
  rang: 90,
  nom: "Monnaie",
  icone: "monnaie",
  desc: "Pièces et billets en euros, payer un prix",
  ouvrir: () => Monnaie.ouvrir(),
});

export { PIECES, Monnaie };
