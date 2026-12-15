/* Tableaux : blanc · lignes d'écriture (Seyès) · maths · opérations
   Un calque de dessin (stylo, gomme) sur chaque tableau ; les réglages
   (taille des lignes, bande numérique, colonnes…) sont mémorisés.
   Couche : fonctions (tableaux/) ; lit le cours double (eleves/).
   Données : lit et écrit les réglages des tableaux (prefs.tableau, par Tableau.regler, seul point d'écriture de cette
     section), la section « numeration » (ecrireNumeration) et les tableaux masqués (section « tableauxMasques »).
   Accroches : s'inscrit auprès des documents (Docs.declarerTableaux : ouvrir un tableau enregistré) ; émet
     « tableau:rendu » après chaque rendu ; écoute « ecriture:chargee » (la cursive arrive) ; s'inscrit comme vue «
     tab » ; les types déclarés ailleurs (Lecture, Opérations, Géométrie) passent par declarerType et
     declarerOnglet, les profils du cours double par declarerProfils (rituels/profils-niveaux.js ).
   Pourquoi ainsi : Tableau est écrit en plusieurs fichiers (declarerPartie) : le dock et ses actions (actions.js), les
     éléments posés, bulles et flèches du tableau blanc (blanc-*.js), le modèle des lignages (lignes-modele.js), le
     calque de dessin (tableaux-dessin.js) et l'impression (tableaux-impression.js). fond() et
     options() sont coupés en une fonction par tableau ; les profils du cours double s'inscrivent (declarerProfils) au
     lieu d'être importés de journee/. */
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc, imageIntegree } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { afficherVue, declarerVue, vue } from "../coeur/vues.js";
import { Ecriture } from "../coeur/ecriture-cursive.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { Docs } from "../documents/documents.js";
import { bullesTableau } from "./aide.js";

const TAB_DEFAUT = {
  type: "blanc",
  lignes: { taille: 6, marge: true, feuille: "", lignage: "seyes2", cote: "droite", aide: true },
  maths: {
    debut: 0,
    fin: 20,
    pas: 1,
    centaines: false,
    quad: false,
    numeration: true,
    bande: true,
    boites: true,
    diz: 2,
    unites: 0,
    cent: 0,
    mill: 0,
  },
  ops: { colonnes: 2, signe: "+", taille: 5.5, nombre: 2 },
  couleursNum: "classique",
};
/* les cases d'un fichier de tableau : une liste de textes ou de nombres, pas trop longue */
const casesValides = cases =>
  Array.isArray(cases) && cases.length <= 5000 && cases.every(valeur => ["string", "number"].includes(typeof valeur));
/* la bande numérique d'un fichier de tableau : une liste de nombres entiers, pas trop longue */
const bandeValide = bande => Array.isArray(bande) && bande.length <= 5000 && bande.every(i => Number.isInteger(i));
/* un texte d'un fichier de tableau : une image doit être intégrée, un texte écrit peut tout contenir (il sera échappé),
   un réglage ne doit rien contenir qui sorte d'un attribut ; rend la raison du refus, ou "" */
function refusDUnTexte(valeur, cles, textesLibres, mauvais) {
  const k = cles.at(-1);
  if (k === "src" || k === "dessin") return valeur && !imageIntegree(valeur) ? "image non valide" : "";
  if (cles.some(cle => textesLibres.has(cle))) return valeur.length > 200000 ? "texte trop long" : "";
  return mauvais.test(valeur) ? `valeur non valide (${cles.slice(1).join(" › ")})` : "";
}
/* un nom de réglage qui toucherait aux objets du navigateur, ou qui sortirait d'un attribut */
const nomDeReglageInterdit = (k, mauvais) =>
  k === "__proto__" || k === "constructor" || k === "prototype" || mauvais.test(k);
/* la couleur des colonnes de l'ancien tableau d'opérations (unités, dizaines, centaines ; gris pour les milliers) */
const COULEURS_DES_COLONNES = new Map([
  ["u", "var(--cu)"],
  ["d", "var(--cd)"],
  ["c", "var(--cc)"],
]);
/* les choix d'une liste déroulante simple (le choisi marqué) */
const optionsSimples = (valeurs, choisie) =>
  valeurs.map(valeur => `<option ${choisie === valeur ? "selected" : ""}>${valeur}</option>`).join("");
/* avec une feuille : la page de gauche ou de droite d'un cahier ouvert (la reliure de l'autre côté) */
function pageDuCahierHtml(reglages) {
  if (!reglages.lignes.feuille) return "";
  return `<span class="numerationGroupeReglage"><span class="libelleReglage">Page</span><span class="boutonsSegmentes">${[
    ["gauche", "de gauche"],
    ["droite", "de droite"],
  ]
    .map(
      ([cle, libelle]) =>
        `<button class="btn${(reglages.lignes.cote || "droite") === cle ? " on" : ""}" ` +
        `data-cote="${cle}" ` +
        `title="Page ${esc(libelle)} d'un cahier ouvert : la reliure est ${cle === "gauche" ? "à droite" : "à gauche"}">${esc(libelle)}</button>`
    )
    .join("")}</span></span>`;
}
/** Couleurs des rangs (u, d, c, m) du tableau de numération : classiques ou Montessori. */
const COULEURS_NUM = {
  classique: { u: "#2f6fd6", d: "#d23b3b", c: "#2a8f51", m: "#7048c2", nom: "U bleu · D rouge · C vert · M violet" },
  montessori: {
    u: "#2a8f51",
    d: "#2f6fd6",
    c: "#d23b3b",
    m: "#1f7a43",
    nom: "U vert · D bleu · C rouge · M vert foncé",
  },
};
/** rangs du tableau Numération (réglage : jusqu'aux dizaines, centaines ou milliers) et touches associées */
const RANGS = {
  u: { nom: "unités", sg: "unité", v: 1 },
  d: { nom: "dizaines", sg: "dizaine", v: 10 },
  c: { nom: "centaines", sg: "centaine", v: 100 },
  m: { nom: "milliers", sg: "millier", v: 1000 },
};
/** Les rangs dans l'ordre, des unités aux milliers. */
const ORDRE_R = ["u", "d", "c", "m"];
/** Réglages de numération par défaut : jusqu'aux dizaines (CP), chaque touche agit sur les dizaines ou les unités. */
const NUM_DEFAUT = { rang: "d", chiffres: "d", flechesHautBas: "d", flechesGaucheDroite: "u" };
/** Les réglages de numération (rang le plus haut, touches des chiffres, des flèches), bornés au rang choisi. @returns
 *  {{rang: string, chiffres: string, flechesHautBas: string, flechesGaucheDroite: string}} */
function reglagesNumeration() {
  const n = { ...NUM_DEFAUT, ...(Prefs.lire().numeration || {}) },
    iMax = ORDRE_R.indexOf(n.rang);
  for (const k of ["chiffres", "flechesHautBas", "flechesGaucheDroite"])
    if (ORDRE_R.indexOf(n[k]) > iMax) n[k] = n.rang;
  return n;
}
/** Les réglages de numération (tableau des dizaines, outil Numération, profils du cours double) : seul point d'écriture
 *  de la section « numeration » des préférences. @param {object} n */
function ecrireNumeration(n) {
  Prefs.ecrire({ numeration: n });
}
/** Les rangs montrés au niveau choisi (CP : u, d ; CE1 : jusqu'aux centaines ; CE2 : jusqu'aux milliers). @returns {string[]} */
const rangsActifs = () => ORDRE_R.slice(0, ORDRE_R.indexOf(reglagesNumeration().rang) + 1);
/* lignes d'écriture : réglure (mm entre deux lignes principales) et supports (feuille de cahier) */
const LIGNAGES = {
  seyes2: { nom: "Seyès (interligne 2 mm)", interligneEnMillimetres: 8, cls: "" },
  seyes25: { nom: "Seyès 2,5 mm", interligneEnMillimetres: 10, cls: "" },
  seyes3: { nom: "Seyès 3 mm (CP)", interligneEnMillimetres: 12, cls: "" },
  simple: { nom: "Lignes simples", interligneEnMillimetres: 9, cls: "lg-simple" },
  carreaux: { nom: "Petits carreaux (5 mm)", interligneEnMillimetres: 20, cls: "lg-carreaux" },
  uni: { nom: "Uni (sans lignes)", interligneEnMillimetres: 8, cls: "lg-uni" },
};
/** degrés du zoom des tableaux (Numération : taille des éléments ; Géométrie : la vue), commandes − 100 % + du dock */
const ZOOMS_TAB = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
/** Supports du tableau avec lignages : cahier A5, feuille A4 (dimensions en mm). */
const FEUILLES = { A5: { nom: "Cahier A5", w: 148, h: 210 }, A4: { nom: "Feuille A4", w: 210, h: 297 } };
/** Les tableaux et leur nom d'onglet (les types déclarés ailleurs s'y ajoutent par Tableau.declarerOnglet). */
const TYPES_TAB = {
  blanc: "Tableau blanc",
  lignes: "Tableau avec lignages",
  maths: "Numération",
  ops: "Opérations",
  geometrie: "Géométrie",
};

/** Les tableaux : réglages, rendu de la vue, fond et options de chaque tableau, nombre de la Numération, fichiers de tableau. */
const Tableau = {
  /** L'outil du tableau blanc (« fleche », null…). @param {string|null} o */
  choisirOutilBlanc(outil) {
    this.outilBlanc = outil;
  },
  /** Vide la sélection du tableau blanc. */
  viderSelectionBlanc() {
    this.blancSel.clear();
  },
  /** Ajoute un élément posé à la sélection du tableau blanc. @param {string} id */
  selectionnerBlanc(id) {
    this.blancSel.add(id);
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Une partie de Tableau écrite dans un autre module (tableaux/actions.js) y ajoute ses membres ; elle ne peut pas en remplacer un
   *  (avant, ces modules faisaient Object.assign(Tableau, …)). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Tableau.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  /* Le cours double (journee/cours-double.js) donne ses profils de niveau à la Numération : le sélecteur de profil des
     options et les réglages de numération de chaque niveau (avant, ce module importait journee/). */
  profils: null,
  /** Les profils du cours double s'inscrivent ici.
   *  @param {{html: function(): string, brancher: function(HTMLElement): void, numeration: function(string): ?object}} p */
  declarerProfils(profils) {
    this.profils = profils;
  },
  /* ↶ ↷ (tableaux/historique.js) s'inscrit ici : chaque réglage enregistré est un geste possible, une séance ouverte
     s'annule comme un geste (avant, ce module importait historique.js). */
  historique: null,
  /** L'historique des tableaux s'inscrit ici. @param {{signaler: function, avantTrait: function, marquerDessin: function}} h */
  declarerHistorique(h) {
    this.historique = h;
  },
  outil: "main",
  couleur: "#1d2733",
  epaisseur: 6,
  calques: {},
  /* Types de tableau fournis par d'autres modules (lecture, opérations). Chacun déclare ce qui lui est
     propre au lieu de redéfinir les fonctions du tableau : prefs(p) → ses réglages, fond(zone, t), options(zone, t),
     actions(t) → ses boutons, touche(ev) → vrai si la touche est traitée. */
  TYPES: {},
  declarerType(type, defaut) {
    this.TYPES[type] = defaut;
  },
  /** Un type de tableau déclaré ailleurs (lecture, opérations) donne son nom d'onglet et ses réglages par défaut
   *  (avant, il écrivait dans TYPES_TAB et TAB_DEFAUT). @param {string} type @param {string} nom @param {object} [defaut] */
  declarerOnglet(type, nom, defaut) {
    TYPES_TAB[type] = nom;
    if (defaut) TAB_DEFAUT[type] = defaut;
  },
  /** Les réglages du tableau, avec les valeurs par défaut ajoutées. */
  prefs() {
    const prefs = Prefs.lire();
    const reglages = { ...TAB_DEFAUT, ...(prefs.tableau || {}) };
    reglages.lignes = { ...TAB_DEFAUT.lignes, ...(prefs.tableau?.lignes || {}) };
    reglages.maths = { ...TAB_DEFAUT.maths, ...(prefs.tableau?.maths || {}) };
    reglages.ops = { ...TAB_DEFAUT.ops, ...(prefs.tableau?.ops || {}) };
    for (const [k, type] of Object.entries(this.TYPES)) if (type.prefs) reglages[k] = type.prefs(prefs);
    if (!TYPES_TAB[reglages.type]) reglages.type = "blanc"; // un tableau retiré depuis (les Échecs, devenus une appli du Store le 11 novembre 2026)
    return reglages;
  },
  /** Les réglages de Manipuler étaient rangés dans ceux du tableau (prefs.tableau.manipuler) : retirés de là quand
   *  Manipuler enregistre les siens (outils/manipuler.js). Sans geste d'annulation (ce n'est pas un réglage du tableau). */
  oublierManipuler() {
    const reglages = Prefs.lire().tableau;
    if (!reglages?.manipuler) return;
    const reste = { ...reglages };
    delete reste.manipuler;
    Prefs.ecrire({ tableau: reste });
  },
  /* chaque réglage enregistré est un geste possible pour ↶ ↷ (tableaux/historique.js) */
  regler(modifier) {
    const reglages = this.prefs();
    modifier(reglages);
    Prefs.ecrire({ tableau: reglages });
    this.historique?.signaler();
  },
  /* clavier, selon les réglages : chiffres → un rang ; ↑ ↓ → un rang ; ← → → un rang · 1 puis 0 rapidement = 10 (rang le plus haut) ·
     Suppr : retirer les éléments sélectionnés, sinon tout effacer */
  toucheDizaines(evenement) {
    const reglages = this.prefs(),
      type = this.TYPES[reglages.type];
    if (type?.touche) return type.touche(evenement);
    /* Tableau blanc : Échap vide la sélection (ou pose l'outil Flèches), Suppr ou ← efface retire les objets sélectionnés */
    if (reglages.type === "blanc") {
      if (evenement.key === "Escape" && (this.blancSel.size || this.outilBlanc)) {
        this.blancSel.clear();
        this.outilBlanc = null;
        this.fond(reglages);
        this.outils();
        return true;
      }
      if (["Delete", "Backspace"].includes(evenement.key) && this.blancSel.size) {
        this.retirerSelection();
        return true;
      }
      return false;
    }
    if (reglages.type !== "maths") return false;
    return this.toucheNumeration(evenement);
  },
  ouvrir(type) {
    if (type) this.regler(reglages => (reglages.type = type));
    afficherVue("tab");
  },
  /* ----- tableaux affichés, état des cases, restauration d'une page enregistrée ----- */
  async choisirTableaux() {
    const masques = Prefs.lire().tableauxMasques || [];
    const reponse = await Dialogue.ouvrir(
      `<h3>Tableaux affichés</h3><p class="small">Cochez les tableaux à montrer en haut de l'écran Tableau. Un tableau décoché reste disponible : il suffit de le recocher ici.</p>
      <div class="outRL">${Object.entries(TYPES_TAB)
        .map(
          ([cle, valeur]) =>
            `<label class="ligneOutil"><input type="checkbox" data-tableau-masque="${cle}"${masques.includes(cle) ? "" : " checked"}><span class="outRT"><b>${esc(valeur)}</b></span></label>`
        )
        .join("")}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Appliquer</button></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () =>
          fermer(
            [...dialogue.querySelectorAll("[data-tableau-masque]")]
              .filter(caseCochee => !caseCochee.checked)
              .map(caseCochee => caseCochee.dataset.tableauMasque)
          );
      }
    );
    if (!reponse) return;
    if (reponse.length >= Object.keys(TYPES_TAB).length) return toast("Gardez au moins un tableau affiché.", "warn");
    Prefs.ecrire({ tableauxMasques: reponse });
    if (reponse.includes(this.prefs().type))
      this.regler(x => (x.type = Object.keys(TYPES_TAB).find(cle => !reponse.includes(cle))));
    this.rendre();
  },
  etatCases() {
    return [...document.querySelectorAll("#tbFond input.celluleNombre")].map(i => i.value);
  },
  /* Un fichier de tableau (séance, .tableau.json d'Explorer ou des Documents) peut venir d'un collègue : avant de l'ouvrir,
     on refuse ce qui pourrait sortir d'un attribut ou d'une balise à l'affichage. Les textes écrits (bulles, étiquettes,
     modèle d'écriture, texte de la Lecture, noms, chemin du document lu) gardent tous leurs caractères : ils sont échappés
     à l'affichage. Les images doivent être intégrées (imageIntegree, coeur/temps.js). Tout autre texte (réglages,
     couleurs, identifiants) ne peut contenir ni < > " ` ni de quoi charger une adresse en CSS. Taille et profondeur
     bornées. Rend la raison du refus, ou "" si le fichier peut être ouvert. Test : tests/fichiers_pieges.py. */
  TEXTES_LIBRES: new Set(["txt", "texte", "nom", "modele", "source"]),
  /** Dit pourquoi un fichier de tableau est refusé (rien s'il est bon). */
  refusFichier(data) {
    const objet = valeur => !!valeur && typeof valeur === "object" && !Array.isArray(valeur);
    if (!objet(data)) return "ce n'est pas un tableau";
    if (!TYPES_TAB[data.type]) return "type de tableau inconnu";
    if (data.prefs != null && !objet(data.prefs)) return "réglages illisibles";
    if (data.dessin != null && !imageIntegree(data.dessin)) return "dessin non valide";
    if (data.cases != null && !casesValides(data.cases)) return "cases non valides";
    if (data.bande != null && !bandeValide(data.bande)) return "bande non valide";
    const MAUVAIS = /[<>"`]|url\s*\(|image-set\s*\(|expression\s*\(|javascript\s*:/i;
    let n = 0;
    /** Vérifie une valeur du fichier : refuse les textes trop longs et les formes inattendues. */
    const voir = (valeur, cles) => {
      if (++n > 200000 || cles.length > 16) return "fichier trop gros";
      if (valeur === null || typeof valeur === "boolean") return "";
      if (typeof valeur === "number") return Number.isFinite(valeur) ? "" : "nombre non valide";
      if (typeof valeur === "string") return refusDUnTexte(valeur, cles, this.TEXTES_LIBRES, MAUVAIS);
      if (typeof valeur !== "object") return "valeur non valide";
      for (const [k, x] of Object.entries(valeur)) {
        if (nomDeReglageInterdit(k, MAUVAIS)) return "nom de réglage non valide";
        const resultat = voir(x, [...cles, k]);
        if (resultat) return resultat;
      }
      return "";
    };
    return voir(data.prefs ?? {}, ["prefs"]);
  },
  /** Remet un tableau enregistré (écrans, réglages, dessins). */
  restaurer(fichier) {
    /* une séance écrite avec les anciens noms courts est relue avec les noms entiers (coeur/noms-des-formats.js) */
    const data = ConversionNoms.convertir("fichier:seance-tableau", fichier).valeur;
    const refus = this.refusFichier(data);
    if (refus) {
      toast(
        `Ce tableau n'a pas été ouvert : ${esc(refus)}. Le fichier a peut-être été modifié en dehors de Glacis.`,
        "warn",
        9000
      );
      return false;
    }
    Prefs.ecrire({ tableau: { ...this.prefs(), ...data.prefs, type: data.type } });
    /* la séance ouverte s'annule par ↶ comme un geste : son dessin et ses réglages remplacent ceux d'avant */
    const calque = this.calques[data.type];
    if (calque) {
      this.historique.avantTrait(data.type);
      calque.getContext("2d").clearRect(0, 0, calque.width, calque.height);
      this.historique.marquerDessin(data.type);
    }
    afficherVue("tab");
    requestAnimationFrame(() => {
      this.historique.signaler(data.type);
      const cases = document.querySelectorAll("#tbFond input.celluleNombre");
      (data.cases || []).forEach((valeur, i) => {
        if (cases[i]) cases[i].value = valeur;
      });
      const boutons = document.querySelectorAll("#tbFond .bandeNumeriqueCase");
      (data.bande || []).forEach(i => boutons[i]?.classList.add("on"));
      if (data.dessin) {
        const image = new Image();
        image.onload = () => {
          const calque = this.calques[data.type];
          if (calque) calque.getContext("2d").drawImage(image, 0, 0, calque.width, calque.height);
        };
        image.src = data.dessin;
      }
    });
  },
  rendre() {
    this.rendreVue();
    Crochets.annoncer("tableau:rendu");
  }, // barre des pages, onglets sur deux rangées
  rendreVue() {
    const boutonVue = $("#vueDesTableaux");
    if (boutonVue.classList.contains("hidden")) return;
    const reglages = this.prefs();
    boutonVue.innerHTML =
      `<div class="tbBar">
        <div class="tbTabs">${Object.entries(TYPES_TAB)
          .filter(([cle]) => cle === reglages.type || !(Prefs.lire().tableauxMasques || []).includes(cle))
          .map(
            ([cle, valeur]) =>
              `<button class="btn${reglages.type === cle ? " on" : ""}" data-tt="${cle}">${valeur}</button>`
          )
          .join(
            ""
          )}<button class="btn tbGear" id="tbGear" title="Choisir les tableaux affichés">${svg("rouage")}</button>` +
      `<button type="button" class="btn tbAide" id="tbAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false"></button></div>
        <div class="tbOpts" id="tbOpts"></div>
      </div>
      <div class="tbZone" id="tbZone"><div class="tbFond" id="tbFond"></div></div>
      <div class="tbOutils tbDock" id="tbOutils" role="toolbar" aria-label="Outils du tableau"></div>` +
      `<button type="button" class="tbLevre" id="tbLevre" aria-controls="tbOutils" aria-expanded="false" aria-label="Afficher les outils du tableau" title="Les outils de ce tableau"></button>`;
    /* le dock et sa lèvre vivent hors de la vue (directement dans la page) : ils restent collés au bas de l'écran,
       même pendant l'animation d'apparition de la vue */
    document.querySelectorAll("body > #tbOutils, body > #tbLevre").forEach(element => element.remove());
    /* Au clavier, la lèvre ouvre le dock puis Tab entre dans ses outils. */
    document.body.append($("#tbLevre", boutonVue), $("#tbOutils", boutonVue));
    boutonVue.querySelectorAll("[data-tt]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.type = bouton.dataset.tt));
          this.rendre();
        })
    );
    $("#tbGear", boutonVue).onclick = () => this.choisirTableaux();
    $("#tbAide", boutonVue).onclick = () =>
      $("#tbAide").setAttribute(
        "aria-pressed",
        String(AideBulles.basculer(boutonVue, bullesTableau(this.prefs().type)))
      );
    if (!boutonVue.dataset.aide) {
      boutonVue.dataset.aide = "1";
      boutonVue.addEventListener("aide:retiree", () => $("#tbAide")?.setAttribute("aria-pressed", "false"));
    }
    this.fond(reglages);
    this.options(reglages);
    this.outils();
    this.calque(reglages.type);
  },
  /* ----- lignes d'écriture : feuille de cahier (A5, A4) à l'échelle, centrée sur le tableau ----- */
  placerFeuille(reglages, fond) {
    // feuille : un cahier ou une page à dimensions réelles (FEUILLES) ; sans elle, le fond occupe toute la zone
    const zone = $("#tbZone"),
      feuille = FEUILLES[reglages.lignes.feuille];
    zone?.classList.toggle("avecFeuille", !!feuille);
    ["left", "top", "width", "height", "inset"].forEach(propriete => fond.style.removeProperty(propriete));
    fond.classList.toggle("feuille", !!feuille);
    if (!feuille || !zone) return;
    // zone pas encore mise en page (moins de 60 px de haut) : on réessaie à l'image suivante
    if (zone.clientHeight < 60) {
      requestAnimationFrame(() => {
        if (vue === "tab") this.fond(this.prefs());
      });
      return;
    }
    // quand la zone change de taille (de 2 px ou plus), la feuille est recalculée ; un seul observateur par zone
    if (!this._roZ || this._roZ.z !== zone) {
      this._roZ?.disconnect();
      let hauteurDepart = zone.clientHeight,
        largeurDepart = zone.clientWidth;
      this._roZ = new ResizeObserver(() => {
        if (Math.abs(zone.clientHeight - hauteurDepart) < 2 && Math.abs(zone.clientWidth - largeurDepart) < 2) return;
        hauteurDepart = zone.clientHeight;
        largeurDepart = zone.clientWidth;
        const reglagesApres = this.prefs();
        if (vue === "tab" && reglagesApres.type === "lignes" && FEUILLES[reglagesApres.lignes.feuille])
          requestAnimationFrame(() => this.fond(this.prefs()));
      });
      this._roZ.z = zone;
      this._roZ.observe(zone);
    }
    // la feuille est agrandie au maximum dans la zone (marge de 16 px), sans déformation, et centrée
    const marge = 16,
      hauteurUtile = zone.clientHeight - 2 * marge,
      largeurUtile = zone.clientWidth - 2 * marge,
      k = Math.min(hauteurUtile / feuille.h, largeurUtile / feuille.w),
      w = feuille.w * k,
      h = feuille.h * k;
    Object.assign(fond.style, {
      inset: "auto",
      left: (zone.clientWidth - w) / 2 + "px",
      top: (zone.clientHeight - h) / 2 + "px",
      width: w + "px",
      height: h + "px",
    });
    // k : pixels par millimètre de papier, gardé pour convertir des tailles réelles
    this._mmPx = k;
  },
  /* hauteur (px) de la bande d'en-tête d'une feuille, sans lignes horizontales : un nombre entier de carreaux, environ 8 % de la page */
  enTete(reglages) {
    const feuille = FEUILLES[reglages.lignes.feuille],
      lignage = LIGNAGES[reglages.lignes.lignage] || LIGNAGES.seyes2;
    if (!feuille || !this._mmPx) return 0;
    const pas =
      lignage.interligneEnMillimetres === 0 || reglages.lignes.lignage === "uni" ? 8 : lignage.interligneEnMillimetres;
    return Math.max(1, Math.round((feuille.h * 0.08) / pas)) * pas * this._mmPx;
  },
  /* écart entre deux lignes principales, en rem : réglure réelle sur une feuille, curseur sinon */
  lsRem(reglages) {
    const feuille = FEUILLES[reglages.lignes.feuille],
      lignage = LIGNAGES[reglages.lignes.lignage] || LIGNAGES.seyes2;
    if (!feuille) return reglages.lignes.taille;
    const zone = $("#tbZone"),
      rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (!zone) return reglages.lignes.taille;
    const k = Math.min((zone.clientHeight - 32) / feuille.h, (zone.clientWidth - 32) / feuille.w);
    return (lignage.interligneEnMillimetres * k) / rem;
  },
  /* ----- fonds ----- */
  fond(reglages) {
    /* la barre de lecture (page, sommaire) n'appartient qu'au tableau Lecture : son type la remet */
    const zone = $("#tbZone");
    zone?.querySelector(".lcNav")?.remove();
    zone?.querySelector(".lcSom")?.remove();
    zone?.classList.remove("somOn");
    const fond = $("#tbFond");
    fond.className = "tbFond f-" + reglages.type;
    fond.innerHTML = "";
    if (reglages.type !== "lignes") {
      fond.removeAttribute("style");
      $("#tbZone")?.classList.remove("avecFeuille");
    }
    /* couleurs des rangs (en-têtes et chiffres du tableau de numération) : posées APRÈS le nettoyage du style,
       sinon le tableau s'affiche en noir et blanc, sans titres de colonnes */
    const couleurs = COULEURS_NUM[reglages.couleursNum] || COULEURS_NUM.classique;
    fond.style.setProperty("--cu", couleurs.u);
    fond.style.setProperty("--cd", couleurs.d);
    fond.style.setProperty("--cc", couleurs.c);
    fond.style.setProperty("--cm", couleurs.m);
    if (reglages.type === "lignes") this.fondLignes(reglages, fond);
    if (reglages.type === "maths") this.fondMaths(reglages, fond);
    if (reglages.type === "ops") this.fondOps(reglages, fond);
    fond.querySelectorAll("input.celluleNombre").forEach(i => i.addEventListener("focus", () => i.select()));
    /* éléments posés, lignages, cache et pointeur (tableaux/actions.js) */
    this.flashCache = false;
    if (reglages.type === "blanc" || reglages.type === "lignes") this.rendreElements(reglages, fond);
    if (reglages.type === "lignes") {
      requestAnimationFrame(() => this.rendreModele(reglages, fond));
      fond.onclick = evenement => this.cliquerLignes(evenement);
    } else fond.onclick = null;
    this.majCache();
    this.majPointeur();
    this.majRideau();
    this.TYPES[reglages.type]?.fond?.(fond, reglages);
  },
  /* tableau avec lignages : réglure, marge ; sur une feuille (A5, A4) : bande d'en-tête comme sur un vrai cahier, puis les
     lignes jusqu'en bas, et la reliure du côté choisi */
  fondLignes(reglages, fond) {
    this.placerFeuille(reglages, fond);
    fond.style.setProperty("--ls", this.lsRem(reglages) + "rem");
    fond.classList.toggle("sansMarge", !reglages.lignes.marge);
    const lignage = LIGNAGES[reglages.lignes.lignage] || LIGNAGES.seyes2;
    if (lignage.cls) fond.classList.add(lignage.cls);
    /* sur une feuille : bande d'en-tête comme sur un vrai cahier, puis les lignes jusqu'en bas ; la reliure du côté choisi */
    if (FEUILLES[reglages.lignes.feuille]) {
      const tete = this.enTete(reglages);
      fond.style.backgroundPosition = `0 ${tete}px`;
      const aGauche = reglages.lignes.cote === "gauche";
      fond.classList.add(aGauche ? "pageG" : "pageD");
      fond.append(
        el("div", { class: "flTete", style: `height:${tete}px` }),
        el("div", { class: "flReliure" }, "<i></i><i></i>")
      );
    }
  },
  /* ancien tableau d'opérations (ses cases ; le tableau « Opérations » d'aujourd'hui les remplace : operations.js) */
  fondOps(reglages, fond) {
    fond.style.setProperty("--os", reglages.ops.taille + "rem");
    const k = reglages.ops.colonnes,
      colonnes = ["m", "c", "d", "u"].slice(4 - k),
      nom = { m: "m", c: "c", d: "d", u: "u" };
    const couleurDeColonne = colonne => COULEURS_DES_COLONNES.get(colonne) || "#7a838e";
    /* une rangée de l'opération : son signe, puis une case par colonne, à la couleur de la colonne */
    const ligne = (cls, signe) =>
      `<div class="operationPoseeRangee ${cls}">` +
      `<div class="operationPoseeSigne">${signe || ""}</div>${colonnes
        .map(
          colonne =>
            `<input class="celluleNombre" maxlength="1" ` +
            `inputmode="numeric" style="color:${couleurDeColonne(colonne)}">`
        )
        .join("")}</div>`;
    const operation = el("div", { class: "operationPoseeTableau" });
    operation.innerHTML =
      `<div class="operationPoseeRangee operationPoseeRangeeEntete">` +
      `<div class="operationPoseeSigne">` +
      `</div>${colonnes.map(colonne => `<div style="color:${couleurDeColonne(colonne)}">${nom[colonne]}</div>`).join("")}</div>
        ${ligne("ret", "")}${ligne("", "")}${ligne("", esc(reglages.ops.signe))}<div class="opbar"></div>${ligne("res", "")}`;
    const nombre = Math.min(4, Math.max(1, reglages.ops.nombre || 2));
    for (let indice = 0; indice < nombre; indice++) fond.append(indice ? operation.cloneNode(true) : operation);
    /* si les opérations ne tiennent pas en largeur, on réduit la taille des cases */
    requestAnimationFrame(() => {
      let tailleOps = reglages.ops.taille;
      while (
        tailleOps > 2.5 &&
        (fond.scrollWidth > fond.clientWidth + 2 || fond.scrollHeight > fond.clientHeight + 2)
      ) {
        tailleOps -= 0.25;
        fond.style.setProperty("--os", tailleOps + "rem");
      }
    });
  },
  /** Remplit la barre d'options selon l'écran choisi. */
  options(reglages) {
    const conteneur = $("#tbOpts");
    conteneur.innerHTML = "";
    if (reglages.type === "blanc") this.optionsBlanc(conteneur, reglages);
    if (reglages.type === "lignes") this.optionsLignes(conteneur, reglages);
    if (reglages.type === "maths") this.optionsMaths(conteneur, reglages);
    if (reglages.type === "ops") this.optionsOps(conteneur, reglages);
    this.TYPES[reglages.type]?.options?.(conteneur, reglages);
  },
  /* tableau avec lignages : support (tableau, cahier A5, feuille A4), réglure, taille des lignes, page, marge, niveau */
  optionsLignes(conteneur, reglages) {
    // la barre : support (tableau ou feuille), réglure, taille des lignes (sans feuille), côté de la page (avec feuille), marge, niveau d'écriture
    conteneur.innerHTML =
      `<span class="numerationGroupeReglage"><span class="libelleReglage">Support</span>` +
      `<span class="boutonsSegmentes">${[
        ["", "Tableau"],
        ...Object.entries(FEUILLES).map(([cle, feuille]) => [cle, feuille.nom]),
      ]
        .map(
          ([cle, libelle]) =>
            `<button class="btn${(reglages.lignes.feuille || "") === cle ? " on" : ""}" ` +
            `data-support-format="${cle}">${esc(libelle)}</button>`
        )
        .join("")}</span></span>
        <label>Réglure <select id="tableauxReglure">${Object.entries(LIGNAGES)
          .map(
            ([cle, libelle]) =>
              `<option value="${cle}"${(reglages.lignes.lignage || "seyes2") === cle ? " selected" : ""}>${esc(libelle.nom)}</option>`
          )
          .join("")}</select></label>
        ${reglages.lignes.feuille ? "" : `<label>Taille des lignes <input type="range" id="tableauxTailleLignes" min="2.5" max="14" step="0.25" value="${reglages.lignes.taille}"></label>`}
        ${pageDuCahierHtml(reglages)}
        <label class="caseACocher"><input type="checkbox" id="tableauxMarge" ${reglages.lignes.marge ? "checked" : ""}> marge</label>
        <label title="Au CP, les majuscules s'écrivent en bâtons ; les majuscules cursives viennent ensuite">Niveau <select id="tableauxNiveauEcriture">${Object.entries(
          Ecriture.NIVEAUX
        )
          .map(
            ([cle, valeur]) =>
              `<option value="${cle}"${Ecriture.niveau() === cle ? " selected" : ""}>${valeur}</option>`
          )
          .join("")}</select></label>`;
    // choisir le support (tableau, cahier A5, feuille A4) redessine tout, car les autres options en dépendent
    conteneur.querySelectorAll("[data-support-format]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.lignes.feuille = bouton.dataset.supportFormat));
          this.rendre();
        })
    );
    $("#tableauxReglure", conteneur).onchange = evenement => {
      this.regler(x => (x.lignes.lignage = evenement.target.value));
      this.fond(this.prefs());
    };
    // la taille des lignes se voit en direct pendant qu'on glisse (input), et ne s'enregistre qu'au lâcher (change)
    $("#tableauxTailleLignes", conteneur)?.addEventListener("input", evenement => {
      $("#tbFond").style.setProperty("--ls", evenement.target.value + "rem");
    });
    $("#tableauxTailleLignes", conteneur)?.addEventListener("change", evenement =>
      this.regler(x => (x.lignes.taille = +evenement.target.value))
    );
    // côté de la page d'un cahier ouvert : la reliure change de côté, donc barre, outils et fond sont refaits
    conteneur.querySelectorAll("[data-cote]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.lignes.cote = bouton.dataset.cote));
          this.options(this.prefs());
          this.outils();
          this.fond(this.prefs());
        })
    );
    $("#tableauxMarge", conteneur).onchange = evenement => {
      this.regler(x => (x.lignes.marge = evenement.target.checked));
      this.fond(this.prefs());
    };
    // niveau d'écriture (au CP, majuscules en bâtons) : il se règle dans Ecriture, pas dans les réglages du tableau
    $("#tableauxNiveauEcriture", conteneur).onchange = evenement => {
      Ecriture.regler(evenement.target.value);
      this.fond(this.prefs());
    };
  },
  /** Les options des opérations posées (niveau, nombre, taille). */
  optionsOps(conteneur, reglages) {
    conteneur.innerHTML = `<label>Opérations <select id="tableauxNiveauEcriture">${optionsSimples([1, 2, 3, 4], reglages.ops.nombre || 2)}</select></label>
        <label>Colonnes <select id="tableauxColonnes">${optionsSimples([2, 3, 4], reglages.ops.colonnes)}</select></label>
        <label>Signe <select id="tableauxSigne">${optionsSimples(["+", "−", "×"], reglages.ops.signe)}</select></label>
        <label>Taille <input type="range" id="tableauxTaille" min="3.5" max="9" step="0.25" value="${reglages.ops.taille}"></label>
        <button class="btn" id="tableauxVider">Vider les cases</button>`;
    $("#tableauxColonnes", conteneur).onchange = evenement => {
      this.regler(x => (x.ops.colonnes = +evenement.target.value));
      this.fond(this.prefs());
    };
    $("#tableauxNiveauEcriture", conteneur).onchange = evenement => {
      this.regler(x => (x.ops.nombre = +evenement.target.value));
      this.fond(this.prefs());
    };
    $("#tableauxSigne", conteneur).onchange = evenement => {
      this.regler(x => (x.ops.signe = evenement.target.value));
      this.fond(this.prefs());
    };
    $("#tableauxTaille", conteneur).oninput = evenement =>
      $("#tbFond").style.setProperty("--os", evenement.target.value + "rem");
    $("#tableauxTaille", conteneur).onchange = evenement => this.regler(x => (x.ops.taille = +evenement.target.value));
    $("#tableauxVider", conteneur).onclick = () =>
      $("#tbFond")
        .querySelectorAll("input.celluleNombre")
        .forEach(i => (i.value = ""));
  },
};

/* la feuille de cahier suit la taille de la fenêtre */
addEventListener("resize", () => {
  clearTimeout(Tableau._rsF);
  Tableau._rsF = setTimeout(() => {
    const reglages = Tableau.prefs();
    if (vue === "tab" && reglages.type === "lignes" && reglages.lignes.feuille) Tableau.fond(reglages);
  }, 200);
});

declarerVue("tab", { rendre: () => Tableau.rendre(), suitLaLargeur: true });

/* la police cursive vient d'arriver (coeur/ecriture-cursive.js) : le tableau blanc ou à lignages se redessine avec elle */
Crochets.sur("ecriture:chargee", () => {
  if (
    vue === "tab" &&
    ["blanc", "lignes"].includes(Tableau.prefs().type) &&
    !document.querySelector(".tbEdit,.tbBulleIn")
  )
    Tableau.fond(Tableau.prefs());
});

/* un tableau enregistré (.tableau.json) ouvert depuis le panneau Documents : inscription */
Docs.declarerTableaux({ restaurer: data => Tableau.restaurer(data) });

export {
  COULEURS_NUM,
  RANGS,
  ORDRE_R,
  NUM_DEFAUT,
  reglagesNumeration,
  ecrireNumeration,
  rangsActifs,
  ZOOMS_TAB,
  FEUILLES,
  TYPES_TAB,
  Tableau,
};
