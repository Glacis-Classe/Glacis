/* Atelier, réglages : le volet de droite, qui règle la page ou l'élément choisi.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier-reglages-champs-*.js (les champs de
     chaque type d'élément), imagier.js et coeur/ (page).
   Données : rien ne s'enregistre ici : un champ modifié change l'élément (ou la fiche) et redessine l'Atelier.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.CHAMPS réunit, par type d'élément, les champs de
     réglage ; Atelier.dessinerProps remplit le volet. */
import { CHAMPS_D_ECRITURE } from "./atelier-reglages-champs-ecriture.js";
import { CHAMPS_DES_NOMBRES } from "./atelier-reglages-champs-nombres.js";
import { CHAMPS_DES_TRACES } from "./atelier-reglages-champs-traces.js";
import { Atelier } from "./atelier.js";
import { Imagier } from "./imagier.js";
import { $, elementExige, html } from "../coeur/page.js";

/* les éléments dont la hauteur suit leur contenu (pas de champ « Hauteur ») */
const HAUTEUR_CALCULEE = [
  "operation",
  "reponse",
  "barres",
  "materiel",
  "horloge",
  "monnaie",
  "dessin",
  "relier",
  "etiquettes",
  "frise",
  "sons",
];

const PARTIE_REGLAGES_DE_L_ATELIER = {
  /* ---------- réglages de l'élément choisi ---------- */
  CHAMPS: { ...CHAMPS_D_ECRITURE, ...CHAMPS_DES_TRACES, ...CHAMPS_DES_NOMBRES },

  /** Donne la ligne d'écriture numéro « indice » (créée au besoin). @returns {import('./atelier.js').LigneDEcriture} */
  ligne: (/** @type {import('./atelier.js').ElementLignage} */ e, /** @type {number} */ indice) => {
    e.lignes ||= [];
    while (e.lignes.length <= indice) e.lignes.push({ texte: "", style: "" });
    return (e.lignes[indice] ||= { texte: "", style: "" });
  },

  /** Dessine le volet des propriétés (page ou élément choisi). @returns {void} */
  dessinerProps() {
    const zone = Atelier.dansAtelier("#atelierProprietes"),
      e = Atelier.element(Atelier.elementChoisi);
    if (!e) return Atelier.propsPage(zone, Atelier.F());
    Atelier.propsElement(zone, e);
  },
  /* rien de choisi : la page, ses réglages d'ensemble, l'image et le rangement de la fiche */
  propsPage(/** @type {HTMLElement} */ zone, /** @type {{ nom: string, w: number, h: number }} */ format) {
    const formatHtml = html`Format <b>${format.nom}</b> (${format.w} × ${format.h} mm)`;
    const grille = Atelier.doc.grille
      ? "ce que vous posez se cale sur des carreaux de 8 mm (les points), au demi-carreau près. " +
        "Un carreau = un carreau Seyès. Les points ne s'impriment pas."
      : "placement libre, au millimètre.";
    const niveauHtml = Atelier.menuDeNiveau("data-reglage-document", Atelier.doc.niveau, "niveau"),
      domaineHtml = Atelier.menuDeDomaine("data-reglage-document", Atelier.doc.domaine, "domaine");
    const partie = Atelier.PARTIES[/** @type {string} */ (Atelier.doc.domaine)] ? Atelier.partieDeLaFicheHtml() : "";
    zone.innerHTML = html`<h3>Page ${Atelier.pageCourante + 1} sur ${Atelier.doc.pages.length}</h3><p class="atelierAide">${formatHtml}, imprimé à <b>taille réelle</b>.</p>
      <p class="atelierAide"><b>Grille ${Atelier.doc.grille ? "activée" : "coupée"}</b> : ${grille}</p>
      <h3>Image</h3><div class="atelierActions"><button type="button" class="btn" id="atelierImageChoisir">Choisir une image…</button><button
        type="button" class="btn" id="atelierImageColler">Coller une image</button></div>
      <h3>Ranger la fiche</h3><label class="atelierChamp"><span>Niveau</span>${niveauHtml}</label><label class="atelierChamp"><span>Domaine</span>${domaineHtml}</label>
      ${partie}
      <h3>Note pour l'enseignant</h3><textarea class="atelierNoteEditeur" data-reglage-document="note" \
rows="4" placeholder="Corrigé, mots à dicter… Elle ne s'imprime pas.">${Atelier.doc.note || ""}</textarea>`;
    elementExige("#atelierImageChoisir", zone).onclick = () => Atelier.choisirImage();
    elementExige("#atelierImageColler", zone).onclick = Atelier.collerImage;
    /** @type {HTMLInputElement[]} */ (Atelier.tousLes("[data-reglage-document]", zone)).forEach(champ => {
      champ.onkeydown = evenement => evenement.stopPropagation();
      champ.onchange = () => {
        const reglage = /** @type {"niveau" | "domaine" | "note"} */ (champ.dataset.reglageDocument);
        if (champ.value.trim()) Atelier.doc[reglage] = champ.value;
        else delete Atelier.doc[reglage];
        if (
          reglage === "domaine" &&
          !Atelier.PARTIES[/** @type {string} */ (Atelier.doc.domaine)]?.[/** @type {string} */ (Atelier.doc.sous)]
        )
          delete Atelier.doc.sous;
        Atelier.dessiner();
      };
    });
  },
  /* le choix de la partie du domaine où ranger la fiche */
  /** @returns {MorceauHtml} */
  partieDeLaFicheHtml() {
    const options = Object.entries(Atelier.PARTIES[/** @type {string} */ (Atelier.doc.domaine)]).map(
      ([cle, nomDeLaPartie]) =>
        html`<option value="${cle}"${cle === Atelier.doc.sous ? html` selected` : ""}>${nomDeLaPartie}</option>`
    );
    return html`<label class="atelierChamp"><span>Partie</span><select data-reglage-document="sous" aria-label="Partie">\
<option value="">—</option>${options}</select></label>`;
  },
  /* un élément choisi : ses champs, sa place et sa taille */
  propsElement(/** @type {HTMLElement} */ zone, /** @type {import('./atelier.js').ElementAtelier} */ e) {
    const champ = (/** @type {import('./atelier.js').ChampDeReglage} */ definition) =>
      Atelier.champDeReglageHtml(e, definition);
    const lignes = e.type !== "seyes" ? "" : Atelier.lignesDEcritureHtml(e);
    const lie = e.type !== "icone" ? "" : Atelier.aimantHtml(e);
    const place = Atelier.propsPlace(e);
    const champs = Atelier.CHAMPS[e.type],
      aideType = Atelier.AIDES_TYPE[e.type];
    const estTableau = e.type === "tableau";
    const aideDesCases = html`<p class="atelierAide">Touchez une case${estTableau ? " (on peut y écrire)" : ""}. Dans la \
barre du haut, « Cases » : la case, toute sa ligne ou toute sa colonne, puis la couleur de \
fond${estTableau ? " ou l'alignement" : ""}.</p>`;
    const cases = ["tableau", "operation"].includes(e.type) ? aideDesCases : "";
    const tableau = /** @type {import('./atelier.js').ElementTableau} */ (e);
    const contenuHtml =
      e.type !== "tableau"
        ? ""
        : html`<h3>Contenu</h3><textarea class="atelierNoteEditeur" data-tab rows="5" placeholder="Une ligne par rangée, \
cases séparées par |">${(tableau.cases || []).map(ligne => (ligne || []).join(" | ")).join("\n")}</textarea>\
<p class="atelierAide">Ou touchez une case sur la page pour y écrire : \
Entrée ou Tab passe à la case suivante.</p>`;
    const grilleHtml =
      e.type === "dessin" &&
      Atelier.grilleImagier().replace(`data-img="${e.nom}" class="`, `data-img="${e.nom}" class="on `);
    const images =
      e.type !== "dessin"
        ? ""
        : html`<input type="search" class="atelierImagierRecherche" placeholder="Chercher un dessin" aria-label="Chercher un \
dessin">${html.brut(grilleHtml)}`;
    const listeDeChamps = typeof champs === "function" ? champs(e) : champs || [];
    zone.innerHTML = html`<h3>${Atelier.TYPES[e.type]?.nom || "Élément"}</h3>${images}${listeDeChamps.map(champ)}\
${aideType ? html`<p class="atelierAide">${aideType}</p>` : ""}${cases}${lie}${lignes}${contenuHtml}
      <h3>Place et taille (mm)</h3><div class="atelierPlacement">${place.map(
        ([cle, nom]) =>
          html`<label class="atelierChamp"><span>${nom}</span>\
<input type="number" data-cle-propriete="${cle}" step="${Atelier.doc.grille && !e.attache ? Atelier.G : 1}" value="${Math.round(e[cle] * 10) / 10}"></label>`
      )}</div>`;
    Atelier.brancherProps(zone, e);
  },
  /* un champ de réglage [clé, nom, sorte, choix ou exemple] : liste (sel), case à cocher (chk), nombre (num), texte */
  /** @returns {MorceauHtml} */
  champDeReglageHtml(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {import('./atelier.js').ChampDeReglage} */ [cle, nom, typeChamp, choix]
  ) {
    const reglages = /** @type {Record<string, unknown>} */ (e);
    /** @type {string} */
    let saisie;
    if (typeChamp === "sel") {
      const options = /** @type {Array<[string | number, string]>} */ (choix).map(
        ([valeur, libelle]) =>
          html`<option value="${valeur}"${String(reglages[cle]) === String(valeur) ? html` selected` : ""}>${libelle}</option>`
      );
      saisie = html`<select data-cle-propriete="${cle}">${options}</select>`;
    } else if (typeChamp === "chk")
      saisie = html`<input type="checkbox" data-cle-propriete="${cle}"${reglages[cle] ? html` checked` : ""}>`;
    else {
      const nombre = typeChamp === "num";
      saisie = html`<input type="${nombre ? "number" : "text"}"${nombre ? html` step="any"` : ""} data-cle-propriete="${cle}" \
value="${reglages[cle] ?? ""}" placeholder="${choix || ""}">`;
    }
    return html`<label class="atelierChamp"><span>${nom}</span>${saisie}</label>`;
  },
  /* les lignes d'écriture d'un Seyès : le texte de chaque ligne et son style */
  /** @returns {MorceauHtml} */
  lignesDEcritureHtml(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    /** @type {string[][]} */
    const styles = [["", "par défaut"], ...Object.entries(Atelier.STYLES)];
    const lignage = /** @type {import('./atelier.js').ElementLignage} */ (e);
    // une ligne : son texte et le choix de son style
    const ligneHtml = (/** @type {number} */ indice) => {
      const options = styles.map(
        ([valeur, libelle]) =>
          html`<option value="${valeur}"${(lignage.lignes?.[indice]?.style || "") === valeur ? html` selected` : ""}>${libelle}</option>`
      );
      return html`<div class="atelierLigne"><span>${indice + 1}</span><input type="text" class="champBrut" data-ligne-numero="${indice}" \
value="${lignage.lignes?.[indice]?.texte || ""}" placeholder="vide" autocapitalize="off">\
<select data-liste-atelier="${indice}">${options}</select></div>`;
    };
    return html`<h3>Lignes d'écriture</h3>${Array.from({ length: Atelier.nombreDeLignes(e) }, (_, indice) => ligneHtml(indice))}\
<p class="atelierAide">Ou touchez une ligne sur la page : on écrit dessus en cursive, Entrée passe à la ligne \
suivante.</p>`;
  },
  /* une icône : aimantée à une consigne (elle la suit), ou l'aide pour l'y aimanter */
  /** @returns {MorceauHtml} */
  aimantHtml(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    if (!e.attache) return html`<p class="atelierAide">Glissez-la près d'une consigne : elle s'y aimante.</p>`;
    const numero = Atelier.element(e.attache)?.numero
      ? " n° " + /** @type {import('./atelier.js').ElementAtelier} */ (Atelier.element(e.attache)).numero
      : "";
    return html`<p class="atelierAide">Aimantée à la consigne${numero} \
: elle la suit. <button type="button" class="btn mini" data-action-objet="detacher">Détacher</button></p>`;
  },
  /* les champs de place et de taille de l'élément (x, y, largeur, hauteur) */
  /** @returns {Array<["x" | "y" | "w" | "h", string]>} */
  propsPlace(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    if (e.attache) return [["w", "Taille"]];
    const hauteurCalculee =
      Atelier.estTexte(e) ||
      e.type === "icone" ||
      (e.type === "image" && e.prop) ||
      HAUTEUR_CALCULEE.includes(e.type) ||
      (e.type === "fraction" && e.modele !== "bande");
    return [
      ["x", "Gauche"],
      ["y", "Haut"],
      ["w", "Largeur"],
      .../** @type {Array<["h", string]>} */ (hauteurCalculee ? [] : [["h", "Hauteur"]]),
    ];
  },
  /* l'aide en une phrase de chaque type d'élément */
  AIDES_TYPE: /** @type {Record<string, string>} */ ({
    barres: "« ? » marque ce qu'on cherche ; les longueurs suivent les nombres donnés. Séparez les parties par « ; ».",
    monnaie: "Pièces à la taille réelle ; billets réduits. Séparez par « ; », « 3 × 1 € » pour en mettre plusieurs.",
    horloge: "L'heure s'écrit 8:15 ou 8 h 15 ; sans aiguilles, l'horloge est à compléter.",
    fraction:
      "Bande ou disque partagés en parts égales ; droite graduée : chaque unité partagée, cases sous les fractions demandées.",
    dessin: "Dessins faits pour Glacis. « À colorier » les montre au trait, sans couleurs. La taille suit la largeur.",
    relier:
      "Un mot par point, séparés par « ; ». Avec les dessins, un mot de l'imagier (chat, lune, vélo…) devient son dessin.",
    etiquettes: "Mots ou syllabes à découper et à coller, séparés par « ; ».",
    frise: "Étapes ou périodes de même largeur, ou une frise graduée en années ; « ? » laisse une case à compléter.",
    graphique: "Un graphique en barres : « nom : nombre », séparés par « ; ». Les barres à dessiner restent vides.",
    sons: "Une case par syllabe (ou par son) : l'élève coche la case où il entend le son.",
    operation:
      "Les chiffres se placent tout seuls, un par case : unités sous les unités, virgules alignées (pour ×, nombres calés à droite).",
    reponse: "Une ligne pour écrire la réponse, ou des cases pour un nombre.",
  }),
  /* les saisies du panneau de réglages d'un élément */
  brancherProps(/** @type {HTMLElement} */ zone, /** @type {import('./atelier.js').ElementAtelier} */ e) {
    // champs simples : la valeur (case cochée, nombre ou texte) est écrite dans la propriété de l'élément
    const reglages = /** @type {Record<string, unknown>} */ (e);
    /** @type {HTMLInputElement[]} */ (Atelier.tousLes("[data-cle-propriete]", zone)).forEach(champ => {
      champ.onkeydown = evenement => evenement.stopPropagation();
      champ.onchange = () => {
        const reglage = /** @type {string} */ (champ.dataset.clePropriete),
          avant = /** @type {number} */ (reglages[reglage]);
        const nombre =
          champ.type === "number" ||
          ["pas", "etiq", "interligne", "tailleCase", "largeurPremiereColonne", "esp", "billets"].includes(reglage);
        if (champ.type === "checkbox") reglages[reglage] = champ.checked;
        else reglages[reglage] = nombre ? +champ.value : champ.value;
        // changer le nombre de lignes garde la hauteur d'une ligne : la hauteur totale suit
        if (e.type === "tableau" && reglage === "lignes" && +avant > 0)
          e.h = (e.h / avant) * Math.max(1, +e.lignes || 1);
        // la taille des cases d'une opération change la largeur de l'élément
        if (reglage === "tailleCase") e.w = e.tailleCase * (e.colonnes || 1);
        Atelier.ajuster(e);
        Atelier.dessiner();
      };
    });
    // contenu du tableau en texte : une ligne par rangée, cellules séparées par « | » ; le tableau s'agrandit au besoin, sans jamais rétrécir
    const tableau = /** @type {import('./atelier.js').ElementTableau} */ (e);
    /** @type {HTMLInputElement[]} */ (Atelier.tousLes("[data-tab]", zone)).forEach(champ => {
      champ.onkeydown = evenement => evenement.stopPropagation();
      champ.onchange = () => {
        const lignes = champ.value.split("\n").map(ligne => ligne.split("|").map(morceau => morceau.trim()));
        while (lignes.length > 1 && lignes[lignes.length - 1].every(cellule => !cellule)) lignes.pop();
        const avant = tableau.lignes;
        tableau.cases = lignes;
        e.colonnes = Math.max(e.colonnes, ...lignes.map(ligne => ligne.length));
        tableau.lignes = Math.max(tableau.lignes, lignes.length);
        if (tableau.lignes !== avant) e.h = (e.h / avant) * tableau.lignes;
        Atelier.ajuster(e);
        Atelier.dessiner();
      };
    });
    // lignes d'écriture : le texte modèle de chaque ligne, puis son style
    const lignage = /** @type {import('./atelier.js').ElementLignage} */ (e);
    /** @type {HTMLInputElement[]} */ (Atelier.tousLes("[data-ligne-numero]", zone)).forEach(
      champ =>
        (champ.onchange = () => {
          Atelier.ligne(lignage, +(champ.dataset.ligneNumero ?? 0)).texte = champ.value;
          Atelier.dessiner();
        })
    );
    /** @type {HTMLSelectElement[]} */ (Atelier.tousLes("[data-liste-atelier]", zone)).forEach(
      liste =>
        (liste.onchange = () => {
          Atelier.ligne(lignage, +(liste.dataset.listeAtelier ?? 0)).style = liste.value;
          Atelier.dessiner();
        })
    );
    // boutons d'action de l'élément (par exemple « Détacher ») et choix d'un dessin de l'imagier
    Atelier.tousLes("[data-action-objet]", zone).forEach(
      (/** @type {HTMLElement} */ bouton) => (bouton.onclick = () => Atelier.objet(bouton.dataset.actionObjet))
    );
    Atelier.tousLes("[data-img]", zone).forEach(
      (/** @type {HTMLElement} */ bouton) =>
        (bouton.onclick = () => {
          e.nom = /** @type {string} */ (bouton.dataset.img);
          Atelier.dessiner();
        })
    );
    // recherche dans l'imagier : seuls les dessins dont le nom contient la recherche restent visibles, et les titres de catégorie se cachent
    const champDeRecherche = /** @type {?HTMLInputElement} */ ($(".atelierImagierRecherche", zone));
    if (champDeRecherche)
      champDeRecherche.oninput = () => {
        const recherche = Imagier.norm(champDeRecherche.value);
        Atelier.tousLes("[data-img]", zone).forEach(
          (/** @type {HTMLElement} */ bouton) =>
            (bouton.hidden = !!recherche && !Imagier.norm(bouton.title).includes(recherche))
        );
        Atelier.tousLes(".atelierImagierCategorie", zone).forEach(
          (/** @type {HTMLElement} */ titre) => (titre.hidden = !!recherche)
        );
      };
  },
};
Atelier.declarerPartie(PARTIE_REGLAGES_DE_L_ATELIER);
/** Les membres des réglages (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_REGLAGES_DE_L_ATELIER} MembresDesReglages */
