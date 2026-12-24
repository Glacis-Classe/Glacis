/* Atelier, fiches enregistrées : « Mes fiches » (enregistrer, charger), le brouillon de la fiche en cours et le contrôle des
   fiches relues du dossier de la classe (la banque, la fenêtre des fiches et l'impression sont dans les modules voisins).
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, texte-riche.js et coeur/ (dialogues,
     messages, page, stockage).
   Données : déclare, lit et écrit la donnée « atelier » (atelier/fiches.json du dossier de la classe, par Store) ; écrit
     le brouillon de la fiche en cours dans IndexedDB (clé « atelier:brouillon », par DossierRetenu).
   Accroches : déclare la donnée « atelier » ; ajoute ses membres à Atelier (declarerPartie).
   Pourquoi ainsi : une fiche relue peut venir d'un fichier modifié à la main : tout ce qui va tel quel dans la page
     (identifiants, nombres, couleurs, images) est contrôlé avant de servir. */
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { Dialogue } from "../coeur/dialogues.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";

declarerDonnee("atelier", "atelier/fiches.json", { fiches: [] }, { gros: true });

/** Ce que dit Atelier.TYPES d'une sorte d'élément : son nom, ses réglages de départ, sa largeur et sa hauteur.
 *  @typedef {{ nom: string, base: Partial<import("./atelier.js").ReglagesDElement>, w: number, h: number }} TypeDElement */

const PARTIE_FICHES_DE_L_ATELIER = {
  /* ---------- mes fiches (dossier de la classe) ; la banque ne change jamais : on en ouvre une copie ---------- */
  /* l'empreinte de la fiche (ses champs dans un ordre fixe : ranger puis déranger une fiche ne la rend pas « modifiée ») */
  /** @returns {string} */
  signature: () =>
    JSON.stringify(
      Object.fromEntries(Object.entries(Atelier.doc).sort(([cleA], [cleB]) => (cleA < cleB ? -1 : 1))),
      (k, valeur) => {
        if (k === "src") return String(valeur).length;
        return k === "id" && typeof valeur === "string" && valeur[0] === "e" ? undefined : valeur;
      }
    ),
  /** @returns {boolean} */
  sale: () => Atelier.signature() !== Atelier.enr,

  /** Retient l'état de la fiche tel qu'il vient d'être enregistré. */
  garder() {
    Atelier.noterHisto();
    clearTimeout(Atelier.tGarde);
    Atelier.tGarde = setTimeout(
      () =>
        DossierRetenu.set(Atelier.BROUILLON, {
          doc: Atelier.doc,
          pageCourante: Atelier.pageCourante,
          signatureEnregistree: Atelier.enr,
        }),
      400
    );
  },

  /** Met à jour l'indication « modifiée » ou « enregistrée ». */
  majEtat() {
    const i = Atelier.dansAtelier("#atelierNomFiche");
    if (document.activeElement !== i) i.value = Atelier.doc.nom || "";
    const e = Atelier.dansAtelier("#atelierEtatTexte"),
      modifiee = Atelier.sale();
    const etatEnregistre = modifiee ? "modifiée, à enregistrer" : "enregistrée";
    e.textContent = Atelier.doc.id ? etatEnregistre : "pas encore enregistrée";
    e.classList.toggle("atelierEtatModifie", !!Atelier.doc.id && modifiee);
  },

  ecrireFiches(/** @type {import('./atelier.js').FicheAtelier[]} */ liste) {
    Store.set("atelier", { ...Store.get("atelier"), fiches: liste });
  },

  /** Enregistre la fiche dans « Mes fiches ». */
  enregistrer() {
    Atelier.validerTexte();
    Atelier.validerLigne();
    const champDuNom = /** @type {HTMLInputElement} */ (Atelier.dansAtelier("#atelierNomFiche"));
    Atelier.doc.nom = (champDuNom.value || "").trim() || "Fiche sans nom";
    Atelier.doc.id ||= "f" + Date.now().toString(36);
    /** @type {import('./atelier.js').FicheAtelier[]} */
    const liste = structuredClone(Atelier.fiches());
    const fiche = { ...structuredClone(Atelier.doc), modifiee: new Date().toISOString() },
      i = liste.findIndex(fiche => fiche.id === Atelier.doc.id);
    if (i >= 0) liste[i] = fiche;
    else liste.unshift(fiche);
    Atelier.ecrireFiches(liste);
    Atelier.enr = Atelier.signature();
    Atelier.dessiner();
    toast(html`« ${Atelier.doc.nom} » est dans Mes fiches.`);
  },

  /* ---------- contrôle des fiches relues (sécurité) ----------
     Une fiche vient du fichier atelier/fiches.json du dossier de la classe ou du brouillon : un fichier modifié à la main
     ou venu d'ailleurs ne doit rien glisser dans la page. Les textes sont déjà échappés quand on les écrit dans le HTML ;
     ici, on contrôle ce qui y va tel quel : identifiants, nombres (positions, tailles, réglages), couleurs et images. */

  /** Réglages en nombre que tous les types peuvent porter, en plus des nombres de leur valeur de départ. */
  NOMBRES_COMMUNS: ["x", "y", "w", "h", "taille", "interligne", "numero"],
  /** Seules les images collées dans la fiche (copiées dedans, en PNG ou JPEG) : aucune adresse vers un autre site. */
  IMAGE_PERMISE: /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/,
  /** Un nombre écrit en texte (« 0,5 ») est gardé : chiffres, signe, point, virgule et espaces ne peuvent rien glisser. */
  NOMBRE_EN_TEXTE: /^[-+]?[0-9.,\s]*$/,

  /** La valeur d'un champ d'un élément neuf de ce type (largeur, hauteur ou réglage de base), sinon rien.
   *  @returns {unknown} */
  valeurDeDepart(/** @type {TypeDElement} */ type, /** @type {string} */ cle) {
    if (cle in type.base) return /** @type {Record<string, unknown>} */ (type.base)[cle];
    if (cle === "w") return type.w;
    return cle === "h" ? type.h : undefined;
  },
  /** Un nombre gardé tel quel : un vrai nombre fini, ou un nombre écrit en texte. @returns {boolean} */
  nombreAccepte: (/** @type {unknown} */ valeur) =>
    (typeof valeur === "number" && Number.isFinite(valeur)) ||
    (typeof valeur === "string" && Atelier.NOMBRE_EN_TEXTE.test(valeur)),
  /** Les champs numériques d'un élément (largeur, taille…) : une valeur qui n'est pas un nombre reprend sa valeur de
   *  départ. */
  garderLesNombres(/** @type {import('./atelier.js').ElementAtelier} */ element, /** @type {TypeDElement} */ type) {
    for (const [cle, valeur] of Object.entries(element)) {
      const depart = Atelier.valeurDeDepart(type, cle);
      const estNombre = typeof depart === "number" || (depart === undefined && Atelier.NOMBRES_COMMUNS.includes(cle));
      if (estNombre && !Atelier.nombreAccepte(valeur))
        /** @type {Record<string, unknown>} */ (element)[cle] = depart ?? 0;
    }
  },
  /** Un élément de fiche contrôlé, ou null si son type est inconnu (il est alors retiré).
   *  @returns {import('./atelier.js').ElementAtelier | null} */
  elementPropre(/** @type {*} */ brut) {
    // « * » : un élément lu dans un fichier, pas encore contrôlé
    const type = brut && typeof brut === "object" ? Atelier.TYPES[brut.type] : null;
    if (!type) return null;
    const element = { ...brut };
    Atelier.garderLesNombres(element, type);
    if ("couleur" in element && !TexteRiche.couleur(element.couleur))
      element.couleur = type.base.couleur ?? Atelier.COUL[0];
    if (brut.type === "image" && !Atelier.IMAGE_PERMISE.test(String(element.src ?? ""))) element.src = "";
    if (!/^e[0-9]+$/.test(String(element.id))) element.id = null;
    return element;
  },

  /** Une fiche contrôlée : format connu, pages en liste, éléments contrôlés, identifiant sûr pour chaque élément.
   *  @returns {import('./atelier.js').FicheAtelier} */
  fichePropre(/** @type {*} */ brute) {
    // « * » : une fiche lue dans un fichier, pas encore contrôlée
    const fiche = brute && typeof brute === "object" ? { ...brute } : {};
    if (!Atelier.FORMATS[fiche.format]) fiche.format = "a5";
    const pages = Array.isArray(fiche.pages) && fiche.pages.length ? fiche.pages : [{ elements: [] }];
    fiche.pages = pages.map((/** @type {import('./atelier.js').PageAtelier} */ page) => ({
      ...(page && typeof page === "object" ? page : {}),
      elements: (Array.isArray(page?.elements) ? page.elements : []).map(Atelier.elementPropre).filter(Boolean),
    }));
    const elements = fiche.pages.flatMap((/** @type {import('./atelier.js').PageAtelier} */ page) => page.elements);
    let suivant =
      1 +
      Math.max(
        0,
        ...elements.map(
          (/** @type {import('./atelier.js').ElementAtelier} */ element) => +String(element.id).slice(1) || 0
        )
      );
    for (const element of elements) if (!element.id) element.id = "e" + suivant++;
    return fiche;
  },

  /* dernière liste lue dans la donnée « atelier » et sa copie contrôlée */
  fichesLues: /** @type {unknown} */ (null),
  fichesControlees: /** @type {import('./atelier.js').FicheAtelier[]} */ ([]),

  /** Les fiches enregistrées, contrôlées une fois par lecture du fichier (voir Atelier.fiches).
   *  @returns {import('./atelier.js').FicheAtelier[]} */
  fichesPropres(/** @type {unknown} */ brutes) {
    if (brutes !== Atelier.fichesLues) {
      Atelier.fichesLues = brutes;
      Atelier.fichesControlees = (Array.isArray(brutes) ? brutes : []).map(Atelier.fichePropre);
    }
    return Atelier.fichesControlees;
  },

  /** Charge une fiche (ou une copie) dans l'Atelier. */
  charger(/** @type {import('./atelier.js').FicheAtelier} */ fiche, copie = false) {
    Atelier.doc = Atelier.fichePropre(structuredClone(fiche));
    delete Atelier.doc.modifiee;
    if (copie) Atelier.doc.id = null;
    Atelier.doc.grille ??= true;
    Atelier.pageCourante = 0;
    Atelier.elementChoisi = null;
    Atelier.zoom = 0;
    Atelier.compteur =
      1 +
      Math.max(
        0,
        ...Atelier.doc.pages.flatMap((/** @type {import('./atelier.js').PageAtelier} */ page) =>
          page.elements.map(
            (/** @type {import('./atelier.js').ElementAtelier} */ element) => +String(element.id).slice(1) || 0
          )
        )
      );
    Atelier.enr = Atelier.signature();
    Atelier.oublierHisto();
    Atelier.dessiner();
  },

  /* quitter une fiche modifiée : enregistrer, continuer sans, ou rester */
  /** @returns {Promise<boolean>} */
  async avantDeQuitter() {
    if (!Atelier.sale()) return true;
    const reponse = await Dialogue.ouvrir(
      html`<h3>Changements non enregistrés</h3><p>« ${Atelier.doc.nom} » ${Atelier.doc.id ? "a été modifiée depuis son dernier enregistrement" : "n'est pas encore dans Mes fiches"}.</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>\
<button class="btn" data-sans>Continuer sans enregistrer</button>\
<button class="btn actionPrincipale" data-enr>Enregistrer d'abord</button></div>`,
      (/** @type {HTMLElement} */ dialogue, /** @type {(valeur: ?string) => void} */ fermer) => {
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-sans]", dialogue).onclick = () => fermer("sans");
        elementExige("[data-enr]", dialogue).onclick = () => fermer("enr");
      }
    );
    if (reponse === "enr") Atelier.enregistrer();
    return !!reponse;
  },
};
Atelier.declarerPartie(PARTIE_FICHES_DE_L_ATELIER);
/** Les membres des fiches enregistrées (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_FICHES_DE_L_ATELIER} MembresDesFiches */
