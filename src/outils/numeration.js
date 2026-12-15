/* Tableau de numération : fenêtre, réglages et mode Chiffres (GS → CM2).
   Couche : fonctions (outils/). Emploie aussi eleves/ (niveauxClasse et NIVEAUX : niveau de départ et boutons de
     niveau) et tableaux/ (ecrireNumeration, propriétaire de la section « numération »).
   Données : lit la section « numération » des préférences ; son écriture passe par ecrireNumeration
     (tableaux/tableaux.js, propriétaire de la section).
   Accroches : s'inscrit dans OUTILS (id « numeration ») ; le mode Matériel est écrit dans numeration-materiel.js
     (declarerPartie), les aides dans numeration-aides.js, les noms dans numeration-noms.js.
   Pourquoi ainsi (demandes et décisions d'origine) :
   · Chiffres : un ou plusieurs nombres écrits chiffre par chiffre ; aides révélées
     à la demande (lecture, unités de numération, décompositions, « combien de… ? »)
   · Matériel : cubes, barres, plaques et gros cubes dans chaque colonne ; on peut
     dépasser 9 (ex. 2 centaines, 27 dizaines, 14 unités) puis grouper 10 → 1 ou casser 1 → 10
     (animés : les 10 blocs filent à leur place dans le bloc du rang supérieur, voir « animation des échanges »)
   · Matériel « vivant » (outils « vivants », 17 novembre 2026 ; mouvements communs : coeur/physique.js) : une réserve
     de blocs (cube, barre, plaque, gros cube) d'où l'on glisse un bloc dans une colonne (Manipuler.glisser) ; il tombe à sa
     place avec un petit rebond et la colonne l'accueille ; un bloc lâché dans la mauvaise colonne est refusé (la colonne se
     secoue, un message dit pourquoi, le bloc revient) ; un bloc glissé dans la colonne juste à sa droite se casse en 10 blocs
     du rang inférieur (animation « 1 font 10 ») ; un bloc du tableau glissé hors du tableau, ou rendu à la réserve, est retiré ;
     le 10ᵉ bloc d'une colonne la signale et propose « 10 font 1 » (jamais de groupement automatique : c'est l'élève qui groupe). */
import { $, el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { NUM_CLASSES, NUM_DEC, NUM_LETTRE, NUM_NIV, NUM_RANGS } from "./numeration-noms.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerOutils } from "./outils.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { ecrireNumeration } from "../tableaux/tableaux.js";
import { aidesHtml } from "./numeration-aides.js";

/** Les deux modes de l'outil, en icônes dans l'en-tête. */
const MODES_NUM = [
  { id: "chiffres", icone: "nombres", nom: "Chiffres" },
  { id: "materiel", icone: "representation", nom: "Matériel" },
];
/* l'en-tête d'une classe de colonnes : « partie décimale », « classe des mille »… (le nom seul si elle a moins de trois
   colonnes) */
function enTeteDeClasse(groupe) {
  const estDecimale = groupe.classe === "dec";
  let nomDeLaClasse = "classe des " + NUM_CLASSES[groupe.classe];
  if (groupe.n < 3 && groupe.classe > 0) nomDeLaClasse = NUM_CLASSES[groupe.classe];
  if (estDecimale) nomDeLaClasse = "partie décimale";
  const classe = estDecimale ? "dec" : "numeroClasse" + (groupe.classe % 2);
  return `<th colspan="${groupe.n}" class="${classe}">${nomDeLaClasse}</th>`;
}
/* un exemple de nombre entier à placer, à la taille du tableau */
const exempleEntier = nombreEntieres => (nombreEntieres > 3 ? "4 507" : "35");
/* combien de chiffres avant la virgule : 2 en GS, sinon toutes les colonnes, parfois une de moins au-delà de trois */
function chiffresAvantLaVirgule(niveau, nombreEntieres) {
  if (niveau === "GS") return 2;
  const unDeMoins = nombreEntieres > 3 && Math.random() < 0.35;
  return Math.max(1, nombreEntieres - (unDeMoins ? 1 : 0));
}
/** Le tableau de numération (GS → CM2) : fenêtre, réglages et mode Chiffres ; le mode Matériel s'y ajoute depuis numeration-materiel.js. `Numeration.ouvrir()` ouvre sa fenêtre. */
const Numeration = {
  /** Le mode Matériel est écrit dans outils/numeration-materiel.js : il ajoute ses membres ici, sans en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Numeration.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
      /** Zone de la fenêtre où l'on dessine le tableau (sinon null). */
    }
  },
  /** Les lignes du tableau : un tableau de chiffres (texte) par ligne, une case par colonne (sinon null). */
  corps: null,
  /** les commandes de l'en-tête de la fenêtre ouverte (modes, tiroir) ; null quand elle est fermée */
  partiesFenetre: null,
  lignes: null,
  /** Numéro de la ligne active. */
  act: 0,
  /** Numéro de la colonne surlignée (sinon null). */
  colonneSurlignee: null,
  /** Les aides sous le tableau qui sont révélées (lecture, unités, décomposition…). */
  aides: new Set(),
  /** Clé du niveau et des colonnes affichés : elle change quand il faut vider le tableau. */
  cle: "",
  /** Le dessin du mode Matériel : sa collection de blocs (sinon null). */
  cpt: null,
  /** Vrai quand le tableau montre la valeur du nombre. */
  voir: false,
  /** Les réglages du tableau : niveau, mode, couleurs, colonnes et décimales par niveau, classes. */
  prefs() {
    return {
      niveau: niveauxClasse()[0] || "CP",
      mode: "chiffres",
      couleurs: true,
      ent: {},
      dec: {},
      classes: {},
      ...(Prefs.lire().numeration || {}),
    };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    ecrireNumeration(x);
  },
  niv() {
    const n = this.prefs().niveau;
    return NUM_NIV[n] ? n : "CP";
  },
  /** Le nombre de colonnes avant la virgule (1 à 12), selon le niveau et le réglage. */
  ent() {
    const preferences = this.prefs(),
      n = this.niv();
    return Math.max(1, Math.min(12, preferences.ent[n] ?? NUM_NIV[n].ent));
  },
  /** Le nombre de colonnes après la virgule (0 à 3), selon le niveau et le réglage. */
  dec() {
    const preferences = this.prefs(),
      n = this.niv();
    return Math.max(0, Math.min(3, preferences.dec[n] ?? NUM_NIV[n].dec));
  },
  /** Vrai quand les colonnes sont groupées en classes (unités, mille, millions). */
  classes() {
    const preferences = this.prefs(),
      n = this.niv();
    return preferences.classes[n] ?? this.ent() >= 7;
  },
  materielPossible() {
    return this.ent() <= 4 && this.dec() === 0;
  },
  mode() {
    return this.prefs().mode === "materiel" && this.materielPossible() ? "materiel" : "chiffres";
  },
  /** Ouvre (ou ferme) la fenêtre du tableau de numération. */
  ouvrir() {
    Panneaux.basculer(
      "numeration",
      { titre: "Tableau de numération", icone: "numer", largeur: 70, h: 44, agrandir: true },
      corps => {
        this.corps = corps;
        corps.classList.add("nmBody");
        this.monterEnTete(corps.closest(".panel"));
        this.construire();
      }
    );
  },
  /** La fenêtre (pour la capsule, qui est hors du corps). @returns {HTMLElement | null} */
  racine() {
    return this.corps?.closest(".panel") || null;
  },
  /** L'en-tête (charte § 14) : Chiffres et Matériel en icônes, la corbeille (vider), l'écrou du tiroir (niveau,
   *  colonnes, décimales, classes, couleurs), le « ? ». Monté une fois, à l'ouverture. @param {HTMLElement} fenetre la fenêtre */
  monterEnTete(fenetre) {
    const modes = Panneaux.modes(fenetre, MODES_NUM, this.mode(), id => {
      this.regler(reglages => (reglages.mode = id));
      this.construire();
    });
    Panneaux.commandes(
      fenetre,
      `<button type="button" class="btnIc danger" id="numerationVider" title="Vider le tableau" aria-label="Vider le tableau">${svg("corbeille")}</button>`
    );
    $("#numerationVider", fenetre).onclick = () => {
      this.lignes = null;
      this.cpt = null;
      this.voir = false;
      this.rendreZone();
    };
    const tiroir = Panneaux.tiroir(fenetre, {
      nom: "Réglages du tableau",
      construire: zone => this.dessinerTiroir(zone),
    });
    tiroir.element.dataset.tour = "numeration.reglages";
    Panneaux.aide(fenetre, () => this.bulles());
    this.partiesFenetre = { fenetre: fenetre, modes, tiroir };
    fenetre.addEventListener("fermeture", () => (this.partiesFenetre = null));
  },
  /** Les bulles du « ? » : une phrase par commande visible (celles du mode affiché). */
  bulles() {
    const mat = this.mode() === "materiel";
    return [
      {
        sur: ".pModes",
        texte:
          "Chiffres : écrire des nombres chiffre par chiffre. Matériel : cubes, barres et plaques à grouper par dix.",
      },
      { sur: ".boutonReglagesPanneau", texte: "Réglages : niveau (GS à CM2), colonnes, décimales, classes, couleurs." },
      { sur: "#numerationVider", texte: "Vider le tableau." },
      {
        sur: "thead",
        texte: mat
          ? "Clic sur un titre : surligner la colonne."
          : "Clic dans une case, puis un chiffre au clavier. Clic sur un titre : surligner la colonne.",
      },
      {
        sur: ".nmRsv",
        texte:
          "Glissez un bloc de la réserve dans une colonne, ou un clic : un de plus. Un bloc du tableau se glisse hors du tableau pour le retirer.",
      },
      { sur: ".nmAides", texte: "Révéler sous le tableau : lecture, unités, décomposition, matériel, monnaie…" },
      { sur: "#numerationChampNombre", texte: "Écrire un nombre, puis Entrée ou « Placer »." },
      { sur: "#numerationHasard", texte: mat ? "Un nombre au hasard, bien rangé." : "Un nombre au hasard." },
      { sur: "#numerationAjouter", texte: "Une ligne de plus, pour comparer ou ranger des nombres." },
      { sur: "#nmVr", texte: "Une collection en vrac : plus de 9 dans certaines colonnes." },
      { sur: "#nmTg", texte: "Faire tous les groupes de dix, un par un." },
    ];
  },
  /* le tiroir ⚙ : les réglages qui étaient au-dessus du tableau (article 0 : tous gardés) */
  dessinerTiroir(zone) {
    const preferences = this.prefs(),
      niveau = this.niv(),
      pas = (k, n) =>
        `<span class="pasApas"><button type="button" class="btnIc" data-pas="${k},-1" aria-label="${n} : une de moins" title="Une de moins">${svg("moins")}</button>` +
        `<b>${k === "ent" ? this.ent() : this.dec()}</b>` +
        `<button type="button" class="btnIc" data-pas="${k},1" aria-label="${n} : une de plus" title="Une de plus">${svg("ajouter")}</button></span>`;
    // le tiroir : niveau, nombre de colonnes, cases d'affichage
    zone.innerHTML =
      `<div class="grpNom">Niveau</div>` +
      `<div class="boutonsSegmentes nmNiv">${NIVEAUX.map(
        choixNiveau =>
          `<button type="button" class="btn${choixNiveau === niveau ? " on" : ""}" ` +
          `data-niv="${choixNiveau}">${choixNiveau}</button>`
      ).join("")}</div>
      <div class="grpNom">Colonnes avant la virgule</div>${pas("ent", "Colonnes")}
      <div class="grpNom">Décimales (après la virgule)</div>${pas("dec", "Décimales")}
      <div class="grpNom">Afficher</div>
      <label class="caseACocher"><input type="checkbox" id="numerationCaseClasses"${this.classes() ? " checked" : ""}> classes (unités, mille, millions)</label>
      <label class="caseACocher"><input type="checkbox" id="numerationCaseCouleurs"${preferences.couleurs ? " checked" : ""}> couleurs des colonnes</label>`;
    // chaque réglage changé reconstruit le tableau
    zone.querySelectorAll("[data-niv]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(reglages => (reglages.niveau = element.dataset.niv));
          this.construire();
        })
    );
    zone.querySelectorAll("[data-pas]").forEach(
      element =>
        (element.onclick = () => {
          const [k, sens] = element.dataset.pas.split(",");
          this.regler(reglages => {
            reglages[k] = { ...reglages[k], [niveau]: (k === "ent" ? this.ent() : this.dec()) + +sens };
          });
          this.construire();
        })
    );
    $("#numerationCaseClasses", zone).onchange = evenement => {
      this.regler(reglages => (reglages.classes = { ...reglages.classes, [niveau]: evenement.target.checked }));
      this.construire();
    };
    $("#numerationCaseCouleurs", zone).onchange = evenement => {
      this.regler(reglages => (reglages.couleurs = evenement.target.checked));
      $(".nm", this.corps)?.classList.toggle("numerationCouleurs", evenement.target.checked);
    };
  },
  /* ---------- l'en-tête du tableau ---------- */
  colonnes() {
    const nombreEntieres = this.ent(),
      nombreDecimales = this.dec(),
      out = [];
    for (let i = 0; i < nombreEntieres; i++) {
      const rang = nombreEntieres - 1 - i;
      out.push({ rang: rang, k: ["u", "d", "c"][rang % 3], numeroClasse: Math.floor(rang / 3) });
    }
    for (let j = 1; j <= nombreDecimales; j++) out.push({ rang: -j, k: "x" });
    return out;
  },
  /** L'en-tête du tableau : groupes de colonnes (classes, partie entière et décimale) et titre de chaque colonne. */
  tete(colonnes) {
    const avecClasses = this.classes(),
      nombreEntieres = this.ent(),
      nombreDecimales = this.dec();
    let h = "";
    if (avecClasses) {
      const groupesColonnes = [];
      colonnes.forEach(colonne => {
        const groupe = colonne.rang < 0 ? "dec" : colonne.numeroClasse;
        if (groupesColonnes.at(-1)?.classe === groupe) groupesColonnes.at(-1).n++;
        else groupesColonnes.push({ classe: groupe, n: 1 });
      });
      h += `<tr class="numerationClasses">${groupesColonnes.map(enTeteDeClasse).join("")}</tr>`;
    } else if (nombreDecimales)
      h +=
        `<tr class="numerationClasses">` +
        `<th colspan="${nombreEntieres}" class="numerationClasseEntiere">partie entière</th>` +
        `<th colspan="${nombreDecimales}" class="numerationClasseDecimale">partie décimale</th></tr>`;
    h += `<tr class="numerationRangs">${colonnes
      .map((colonne, i) => {
        let gros, nom;
        if (colonne.rang < 0) {
          gros = ["d", "c", "m"][-colonne.rang - 1];
          nom = NUM_DEC[-colonne.rang - 1];
        } else if (avecClasses) {
          gros = colonne.k;
          nom = ["unités", "dizaines", "centaines"][colonne.rang % 3];
        } else {
          gros = NUM_LETTRE[colonne.rang] || "";
          nom = NUM_RANGS[colonne.rang];
        }
        return (
          `<th class="k-${colonne.k}${this.colonneSurlignee === i ? " hl" : ""}${colonne.rang === 0 && nombreDecimales ? " virg" : ""}" data-col="${i}" title="Clic ` +
          `: surligner cette colonne">${gros ? `<b>${gros}</b>` : ""}<span>${esc(nom)}</span></th>`
        );
      })
      .join("")}</tr>`;
    return h;
  },
  /** Dessine toute la fenêtre ; vide le tableau si le niveau ou les colonnes ont changé. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs(),
      niveau = this.niv(),
      mode = this.mode();
    const cle = [niveau, this.ent(), this.dec()].join("|");
    if (cle !== this.cle) {
      this.cle = cle;
      this.lignes = null;
      this.cpt = null;
      this.colonneSurlignee = null;
    }
    corps.innerHTML = `<div class="nm${preferences.couleurs ? " coul" : ""}"><div class="nmZone" id="nmZone"></div></div>`;
    if (this.partiesFenetre) {
      const possible = this.materielPossible(),
        boutonMateriel = $('.pModes [data-mode="materiel"]', this.partiesFenetre.fenetre);
      this.partiesFenetre.modes.choisir(mode);
      boutonMateriel.disabled = !possible;
      boutonMateriel.title = possible ? "Matériel" : "Matériel : jusqu'à 4 colonnes, sans décimales (réglages)";
      this.partiesFenetre.tiroir.rendre();
    }
    this.rendreZone();
  },
  rendreZone() {
    return this.mode() === "materiel" ? this.rendreMateriel() : this.rendreChiffres();
  },
  surligner(i) {
    this.colonneSurlignee = this.colonneSurlignee === i ? null : i;
    this.rendreZone();
  },
  /* ---------- mode Chiffres ---------- */
  rendreChiffres() {
    const zone = $("#nmZone", this.corps);
    if (!zone) return;
    const colonnes = this.colonnes(),
      nombreColonnes = colonnes.length,
      nombreEntieres = this.ent();
    if (!this.lignes) {
      this.lignes = [Array(nombreColonnes).fill("")];
      this.act = 0;
    }
    this.act = Math.min(this.act, this.lignes.length - 1);
    zone.innerHTML = this.chiffresHtml(colonnes, nombreColonnes, nombreEntieres);
    this.brancherChiffres(zone, nombreColonnes);
    this.brancherCases(zone);
    this.majAides();
  },
  /** Le tableau des chiffres, les aides à révéler et la zone de résultat. */
  chiffresHtml(colonnes, nombreColonnes, nombreEntieres) {
    const virg = ligne => ligne.slice(nombreEntieres).some(Boolean);
    return (
      `<div class="nmTab"><table class="numerationTableau" style="--n:${nombreColonnes}">` +
      `<thead>${this.tete(colonnes)}</thead>` +
      `<tbody>${this.lignes
        .map(
          (ligne, rang) =>
            `<tr class="${rang === this.act ? "elementCourant" : ""}">${colonnes
              .map(
                (colonne, i) =>
                  `<td class="k-${colonne.k}${this.colonneSurlignee === i ? " hl" : ""}${colonne.rang === 0 && this.dec() ? " virg" : ""}">` +
                  `<input class="numerationChiffre" aria-label="Chiffre, ligne ${rang + 1}, colonne ${i + 1}" ` +
                  `data-rangee-chiffre="${rang}" data-colonne-chiffre="${i}" maxlength="1" inputmode="numeric" ` +
                  `value="${ligne[i]}" ` +
                  `autocomplete="off">${colonne.rang === 0 && virg(ligne) ? `<i class="virguleDeTableau">,</i>` : ""}</td>`
              )
              .join("")}</tr>`
        )
        .join("")}</tbody></table></div>
      <div class="nmAides"><span class="grpNom">Révéler</span>${[
        ["lire", "Lecture"],
        ["unites", "Unités de numération"],
        ["decomp", "Décomposition"],
        ["combien", "Combien de… ?"],
        ["materiel", "Matériel"],
        ["monnaie", "Monnaie"],
        ["droite", "Droite graduée"],
        ["doigts", "Doigts et dés"],
      ]
        .map(
          ([cle, libelle]) =>
            `<button class="btn${this.aides.has(cle) ? " on" : ""}" data-aide="${cle}">${esc(libelle)}</button>`
        )
        .join("")}</div>
      <div class="nmRes" id="numerationResultat"></div>`
    );
  },
  /** La capsule du mode Chiffres : le nombre à écrire, « Placer » (action principale), le hasard, une ligne de plus ou de moins. */
  capsuleChiffres(nombreEntieres) {
    const n = this.lignes.length;
    return (
      `<input type="text" id="numerationChampNombre" ` +
      `placeholder="${this.dec() ? "3,25" : exempleEntier(nombreEntieres)}" inputmode="decimal" ` +
      `autocomplete="off" aria-label="Nombre à placer">
      <button type="button" class="btn actionPrincipale" id="numerationPlacer" title="Écrire ce nombre dans la ligne choisie">Placer</button>
      <button type="button" class="btnIc" id="numerationHasard" title="Un nombre au hasard" aria-label="Un nombre au hasard">${svg("de")}</button>
      ${n < 5 || n > 1 ? '<span class="filet"></span>' : ""}${
        n < 5
          ? `<button type="button" class="btnIc" id="numerationAjouter" title="Ajouter ` +
            `une ligne (comparer, ` +
            `ranger…)" aria-label="Ajouter une ligne">${svg("ajouter")}</button>`
          : ""
      }${
        n > 1
          ? `<button type="button" class="btnIc" id="numerationSupprimer" title="Retirer ` +
            `la ligne choisie" aria-label="Retirer la ligne choisie">${svg("moins")}</button>`
          : ""
      }`
    );
  },
  /** Branche la capsule (nombre à écrire, hasard, lignes) et le surlignage des colonnes. */
  brancherChiffres(zone, nombreColonnes) {
    const fenetre = this.racine();
    Panneaux.capsule(fenetre, this.capsuleChiffres(this.ent()));
    zone.querySelectorAll("th[data-col]").forEach(titre => (titre.onclick = () => this.surligner(+titre.dataset.col)));
    $("#numerationSupprimer", fenetre)?.addEventListener("click", () => {
      this.lignes.splice(this.act, 1);
      this.act = Math.max(0, this.act - 1);
      this.rendreChiffres();
    });
    zone.querySelectorAll("[data-aide]").forEach(
      element =>
        (element.onclick = () => {
          const k = element.dataset.aide;
          this.aides.has(k) ? this.aides.delete(k) : this.aides.add(k);
          element.classList.toggle("on");
          this.majAides();
        })
    );
    const nIn = $("#numerationChampNombre", fenetre);
    nIn.onkeydown = evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        this.placer(nIn.value);
      }
    };
    $("#numerationPlacer", fenetre).onclick = () => this.placer(nIn.value);
    $("#numerationHasard", fenetre).onclick = () => this.placer(this.hasard(), true);
    $("#numerationAjouter", fenetre)?.addEventListener("click", () => {
      this.lignes.push(Array(nombreColonnes).fill(""));
      this.act = this.lignes.length - 1;
      this.rendreChiffres();
      $(`.numerationChiffre[data-rangee-chiffre="${this.act}"]`, zone)?.focus();
    });
  },
  /* chaque case : chiffre au clavier, flèches, retour arrière */
  brancherCases(zone) {
    zone.querySelectorAll(".numerationChiffre").forEach(champ => {
      const rang = +champ.dataset.rangeeChiffre,
        colonne = +champ.dataset.colonneChiffre,
        ligne = this.lignes[rang];
      /** Passe à la case voisine (« decalage » : 1 à droite, −1 à gauche). */
      const aller = decalage => {
        const x = zone.querySelector(
          `.numerationChiffre[data-rangee-chiffre="${rang}"][data-colonne-chiffre="${colonne + decalage}"]`
        );
        x?.focus();
        x?.select();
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
        } else if (evenement.key === "ArrowRight") {
          evenement.preventDefault();
          aller(1);
        } else if (evenement.key === "ArrowLeft") {
          evenement.preventDefault();
          aller(-1);
        } else if (evenement.key === "ArrowDown" || evenement.key === "ArrowUp") {
          evenement.preventDefault();
          const x = zone.querySelector(
            `.numerationChiffre[data-rangee-chiffre="${rang + (evenement.key === "ArrowDown" ? 1 : -1)}"][data-colonne-chiffre="${colonne}"]`
          );
          x?.focus();
        } else if (evenement.key.length === 1) evenement.preventDefault();
      };
    });
  },
  /* après une frappe : valeurs et virgule de la ligne, sans tout redessiner (le curseur reste en place) */
  majLigne(rang) {
    const zone = $("#nmZone", this.corps),
      ligne = this.lignes[rang],
      nombreEntieres = this.ent();
    zone.querySelectorAll(`.numerationChiffre[data-rangee-chiffre="${rang}"]`).forEach((element, i) => {
      element.value = ligne[i];
    });
    const cellule = zone.querySelectorAll(`.numerationChiffre[data-rangee-chiffre="${rang}"]`)[nombreEntieres - 1]
      ?.parentElement;
    if (cellule && this.dec()) {
      const virgule = ligne.slice(nombreEntieres).some(Boolean),
        i = cellule.querySelector(".virguleDeTableau");
      if (virgule && !i) cellule.append(el("i", { class: "virguleDeTableau" }, ","));
      if (!virgule) i?.remove();
    }
    this.majAides();
  },
  /* lecture d'une ligne : {ent (BigInt-free : nombre), decs (chiffres), vide} */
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
  /* écrire un nombre dans la ligne active : unités dans la colonne des unités */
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
    this.lignes[this.act] = ligne;
    if (!hasard) $("#numerationChampNombre", this.racine()).value = "";
    this.rendreChiffres();
  },
  /** Tire un nombre au hasard, adapté au niveau et aux colonnes. */
  hasard() {
    const nombreEntieres = this.ent(),
      nombreDecimales = this.dec(),
      niveau = this.niv();
    const nombreE = chiffresAvantLaVirgule(niveau, nombreEntieres),
      chiffres = n => Array.from({ length: n }, () => Math.floor(Math.random() * 10));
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
  /* ---------- les aides, sous le tableau ---------- */
  majAides() {
    const resultat = $("#numerationResultat", this.corps);
    if (!resultat) return;
    const ligne = this.lignes?.[this.act];
    const valeurs = ligne && this.valeur(ligne);
    if (!valeurs || valeurs.vide || !this.aides.size) {
      resultat.innerHTML = this.aides.size ? `<p class="small">Écrivez un nombre dans le tableau.</p>` : "";
      return;
    }
    resultat.innerHTML = aidesHtml(valeurs, this.aides, this.niv());
  },
};
declarerOutils({
  id: "numeration",
  rang: 130,
  nom: "Tableau de numération",
  icone: "numer",
  desc: "De la GS au CM2 : chiffres ou matériel",
  ouvrir: () => Numeration.ouvrir(),
});

export { Numeration };
