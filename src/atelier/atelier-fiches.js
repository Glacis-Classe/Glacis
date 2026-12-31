/* Atelier, fiches enregistrées : « Mes fiches » (enregistrer, charger), le brouillon de la fiche en cours et le contrôle des
   fiches relues du dossier de la classe (la banque, la fenêtre des fiches et l'impression sont dans les modules voisins).
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, texte-riche.js et coeur/ (dialogues,
     messages, page, stockage).
   Données : déclare, lit et écrit la donnée « atelier » (atelier/fiches.json du dossier de la classe, par Store) ; écrit
     le brouillon de la fiche en cours dans IndexedDB (clé « atelier:brouillon », par DossierRetenu).
   Accroches : déclare la donnée « atelier » ; ajoute ses membres à Atelier (declarerPartie) ; écoute « dossier:repris » (ce
     qui venait d'être enregistré ici n'est pas entré dans le dossier) et « atelier:vider » (la fiche en cours) ; s'inscrit
     auprès de stockage-autre-classe.js (declarerUnTravailGarde).
   Pourquoi ainsi : une fiche relue peut venir d'un fichier modifié à la main : tout ce qui va tel quel dans la page
     (identifiants, nombres, couleurs, images) est contrôlé avant de servir. « Enregistrer » n'efface jamais ce qu'un autre
     poste a ajouté à la même fiche (atelier-fiches-deux-postes.js). */
import { memeFiche, repereRelu, reunirLaFiche } from "./atelier-fiches-deux-postes.js";
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { declarerUnTravailGarde } from "../coeur/stockage-autre-classe.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";

/** Un élément relu, et l'identifiant qu'il avait dans le fichier. @typedef {{ancienIdentifiant?: string, element: ElementAtelier}} ElementRelu */
/** La donnée « atelier ». @typedef {{fiches?: import('./atelier.js').FicheAtelier[]}} MesFiches */
declarerDonnee("atelier", "atelier/fiches.json", { fiches: [] }, { gros: true });

const PARTIE_FICHES_DE_L_ATELIER = {
  /* ---------- mes fiches (dossier de la classe) ; la banque ne change jamais : on en ouvre une copie ---------- */
  /* l'empreinte de la fiche : ses champs dans un ordre fixe (ranger puis déranger une fiche ne la rend pas « modifiée »), et
     sans les identifiants de ses éléments, que la relecture remplace : d'une icône aimantée, elle retient seulement qu'elle
     l'est, sa place dit à quelle consigne */
  /** @param {import('./atelier.js').FicheAtelier} [fiche] sinon la fiche en cours @returns {string} */
  signature(fiche) {
    /** @type {import('./atelier.js').FicheAtelier} */
    const lue = fiche ?? Atelier.doc;
    return JSON.stringify(
      Object.fromEntries(Object.entries(lue).sort(([cleA], [cleB]) => (cleA < cleB ? -1 : 1))),
      (cle, valeur) => {
        if (cle === "src") return String(valeur).length;
        if (cle === "attache") return valeur ? true : undefined;
        return cle === "id" && valeur !== lue.id ? undefined : valeur;
      }
    );
  },
  /** @returns {boolean} */
  sale: () => Atelier.signature() !== Atelier.enr,

  /** Retient l'état de la fiche tel qu'il vient d'être enregistré. */
  garder() {
    Atelier.noterHisto();
    clearTimeout(Atelier.tGarde);
    Atelier.tGarde = setTimeout(Atelier.ecrireLeBrouillon, 400);
  },

  /** Écrit le brouillon de la fiche en cours, avec son repère : ce que disait la fiche au dernier enregistrement. */
  ecrireLeBrouillon() {
    return DossierRetenu.set(Atelier.BROUILLON, {
      doc: Atelier.doc,
      pageCourante: Atelier.pageCourante,
      signatureEnregistree: Atelier.enr,
    });
  },

  /** Le brouillon gardé : la fiche en cours et son repère ; null s'il n'y en a pas. */
  async lireLeBrouillon() {
    // un brouillon écrit avec les anciens noms courts est relu avec les nouveaux (coeur/conversion-noms.js)
    const garde = await DossierRetenu.get(Atelier.BROUILLON),
      brouillon = ConversionNoms.convertir("navigateur:atelier-brouillon", garde).valeur;
    if (!brouillon?.doc?.pages?.length) return null;
    // sans repère (brouillon très ancien ou abîmé), rien ne dit ce qu'elle était : « Enregistrer » gardera les deux versions
    return { ...brouillon, repere: repereRelu(String(brouillon.signatureEnregistree ?? "")) };
  },
  /** Vrai si la fiche en cours n'est pas dans « Mes fiches » telle qu'elle est ; ce navigateur en a alors la dernière version.
   *  @returns {Promise<boolean>} */
  async resteAEnregistrer() {
    if (Atelier.pret) {
      await Atelier.pret;
      if (Atelier.sale()) await Atelier.ecrireLeBrouillon();
      return Atelier.sale();
    }
    const brouillon = await Atelier.lireLeBrouillon();
    return !!brouillon && Atelier.signature(Atelier.ficheAOuvrir(brouillon.doc)) !== brouillon.repere;
  },

  /** Vide la fiche en cours, sans l'enregistrer : l'Atelier revient à sa fiche de départ, et ce navigateur ne garde plus rien de
   *  l'autre. Une seconde fenêtre où l'Atelier est ouvert a la sienne. */
  async viderLeBrouillon() {
    if (Atelier.pret) {
      await Atelier.pret;
      Atelier.chargerLaFicheDeDepart();
    }
    clearTimeout(Atelier.tGarde); // un brouillon à écrire serait encore celui d'avant
    await DossierRetenu.set(Atelier.BROUILLON, undefined);
  },
  /** Ouvre la fiche que montre un Atelier neuf : une copie d'un modèle de la banque. */
  chargerLaFicheDeDepart() {
    const modeles = Atelier.banque(),
      estCelleDuDepart = (/** @type {import("./atelier-fiches-liste.js").ModeleDeLaBanque} */ modele) =>
        modele.id === Atelier.DEPART && modele.fmt === "a5",
      { titre, niveau, domaine, sous, note, fabriquer } = modeles.find(estCelleDuDepart) || modeles[0];
    const pages = fabriquer();
    Atelier.charger({ id: null, nom: titre, format: "a5", grille: true, niveau, domaine, sous, note, pages });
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
    const champDuNom = /** @type {HTMLInputElement} */ (Atelier.dansAtelier("#atelierNomFiche")),
      dejaEnregistree = !!Atelier.doc.id;
    Atelier.doc.nom = (champDuNom.value || "").trim() || "Fiche sans nom";
    Atelier.doc.id ||= "f" + Date.now().toString(36);
    /** @type {import('./atelier.js').FicheAtelier[]} */
    const liste = structuredClone(Atelier.fiches()),
      i = liste.findIndex(fiche => fiche.id === Atelier.doc.id),
      autreVersion = i < 0 ? null : Atelier.reunirAvecLAutrePoste(liste[i]),
      fiche = { ...structuredClone(Atelier.doc), modifiee: new Date().toISOString() };
    if (i < 0) liste.unshift(fiche);
    else liste.splice(i, 1, fiche, ...(autreVersion ? [autreVersion] : []));
    if (i < 0 && dejaEnregistree)
      toast(
        `« ${fiche.nom} » n'était plus dans Mes fiches, sans doute à cause d'un autre poste : elle y est de nouveau.`,
        "warn"
      );
    Atelier.ecrireFiches(liste);
    Atelier.enr = Atelier.signature();
    Atelier.dessiner();
    toast(html`« ${Atelier.doc.nom} » est dans Mes fiches.`);
  },

  /** Avant d'enregistrer : un autre poste a-t-il changé cette fiche depuis qu'elle est ouverte ici ? Ce qui n'a changé que
   *  là-bas entre dans la fiche ouverte. @returns {?import('./atelier.js').FicheAtelier} la version du dossier, à ranger à
   *  côté, si les deux ont complété la fiche de deux façons ; sinon null. Sans repère (brouillon très ancien), rien ne dit d'où
   *  vient la différence : aucun autre poste n'est nommé. */
  reunirAvecLAutrePoste(/** @type {import('./atelier.js').FicheAtelier} */ enregistree) {
    const laBas = Atelier.signature(Atelier.ficheAOuvrir(enregistree)),
      { contenu, rangement } = reunirLaFiche(Atelier.enr, Atelier.signature(), laBas);
    if (contenu === "lesDeux") {
      const nom = `${enregistree.nom} (${Atelier.enr ? "autre poste" : "autre version"})`,
        ceQuiArrive = Atelier.enr ? "a aussi été complétée sur un autre poste" : "n'était pas la même dans Mes fiches";
      toast(
        `« ${enregistree.nom} » ${ceQuiArrive}. Les deux versions sont dans Mes fiches : celle ` +
          `d'ici, « ${Atelier.doc.nom} », et juste après « ${nom} ».`,
        "warn",
        15000
      );
      return { ...enregistree, id: "f" + Date.now().toString(36), nom };
    }
    if (contenu === "laBas") {
      Atelier.charger(enregistree);
      toast(`« ${enregistree.nom} » a été complétée sur un autre poste : voici sa dernière version.`, "warn");
    }
    Object.assign(Atelier.doc, rangement);
    return null;
  },

  /** L'autre poste a enregistré dans la même minute, et Glacis a repris son fichier : si la fiche ouverte venait d'être
   *  enregistrée ici, elle n'est pas dans le dossier. Son repère redevient la version que les deux postes avaient en commun :
   *  l'écran la dit « à enregistrer », et « Enregistrer » la compare à celle de l'autre poste. Le brouillon s'écrit tout de
   *  suite : fermer Glacis à ce moment ne la fait pas passer pour enregistrée. */
  reprendreLeRepere(/** @type {MesFiches} */ avant, /** @type {MesFiches} */ enCommun) {
    const empreinte = (/** @type {MesFiches} */ { fiches }) => {
      const fiche = fiches?.find(enregistree => enregistree?.id === Atelier.doc.id);
      return fiche ? Atelier.signature(Atelier.ficheAOuvrir(fiche)) : "";
    };
    if (!Atelier.doc.id || !memeFiche(empreinte(avant), Atelier.enr)) return;
    Atelier.enr = empreinte(enCommun);
    Atelier.majEtat();
    clearTimeout(Atelier.tGarde);
    Atelier.ecrireLeBrouillon();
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
  valeurDeDepart(/** @type {DescriptionDeSorte} */ type, /** @type {string} */ cle) {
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
  garderLesNombres(/** @type {ElementAtelier} */ element, /** @type {DescriptionDeSorte} */ type) {
    for (const [cle, valeur] of Object.entries(element)) {
      const depart = Atelier.valeurDeDepart(type, cle);
      const estNombre = typeof depart === "number" || (depart === undefined && Atelier.NOMBRES_COMMUNS.includes(cle));
      if (estNombre && !Atelier.nombreAccepte(valeur))
        /** @type {Record<string, unknown>} */ (element)[cle] = depart ?? 0;
    }
  },
  /** Un élément de fiche contrôlé, ou null si son type est inconnu (il est alors retiré).
   *  @returns {ElementAtelier | null} */
  elementPropre(/** @type {*} */ brut) {
    // « * » : un élément lu dans un fichier, pas encore contrôlé
    const type = brut && typeof brut === "object" ? Atelier.TYPES[/** @type {SorteDElement} */ (brut.type)] : null;
    if (!type) return null;
    const element = { ...brut };
    Atelier.garderLesNombres(element, type);
    if ("couleur" in element && !TexteRiche.couleur(element.couleur))
      element.couleur = /** @type {FormeDesMotsDeLElement} */ (type.base).couleur ?? Atelier.COUL[0];
    if (brut.type === "image" && !Atelier.IMAGE_PERMISE.test(String(element.src ?? ""))) element.src = "";
    if (!/^e[0-9]+$/.test(String(element.id))) element.id = null;
    return element;
  },

  /** La consigne contre laquelle une icône est posée, exactement là où l'aimant l'avait mise.
   *  @returns {ElementAtelier | undefined} */
  consigneDeLIcone: (/** @type {ElementAtelier} */ icone, /** @type {ElementAtelier[]} */ elements) =>
    elements.find(element => {
      if (!Atelier.estTexte(element)) return false;
      const ancre = Atelier.ancre(/** @type {ElementDeTexte} */ (element), icone);
      return Math.hypot(ancre.x - icone.x, ancre.y - icone.y) < 0.01;
    }),
  /** Dans une page relue, chaque icône aimantée désigne de nouveau sa consigne, qui a pu changer d'identifiant. Une fiche
   *  écrite avant la 6.2 a pu perdre ce lien : sa place le redonne. Sinon l'icône est détachée, comme au premier dessin. */
  rattacherLesIcones(/** @type {ElementRelu[]} */ relus) {
    const elements = relus.map(({ element }) => element);
    for (const icone of elements) {
      if (!icone.attache) continue;
      const suivie =
        relus.find(({ ancienIdentifiant }) => ancienIdentifiant === icone.attache)?.element ??
        Atelier.consigneDeLIcone(icone, elements);
      if (suivie && Atelier.estTexte(suivie)) icone.attache = suivie.id;
      else delete icone.attache;
    }
  },

  /** Une fiche contrôlée : format connu, pages en liste, éléments contrôlés, identifiant sûr pour chaque élément.
   *  @returns {import('./atelier.js').FicheAtelier} */
  fichePropre(/** @type {*} */ brute) {
    // « * » : une fiche lue dans un fichier, pas encore contrôlée
    const fiche = brute && typeof brute === "object" ? { ...brute } : {};
    if (!Atelier.FORMATS[fiche.format]) fiche.format = "a5";
    const pages = Array.isArray(fiche.pages) && fiche.pages.length ? fiche.pages : [{ elements: [] }];
    /** @type {ElementRelu[][]} */
    const relus = pages.map((/** @type {import('./atelier.js').PageAtelier} */ page) =>
      (Array.isArray(page?.elements) ? page.elements : [])
        .map(brut => ({ ancienIdentifiant: brut?.id, element: Atelier.elementPropre(brut) }))
        .filter(({ element }) => element)
    );
    fiche.pages = pages.map((/** @type {import('./atelier.js').PageAtelier} */ page, /** @type {number} */ rang) => ({
      ...(page && typeof page === "object" ? page : {}),
      elements: relus[rang].map(({ element }) => element),
    }));
    const elements = fiche.pages.flatMap((/** @type {import('./atelier.js').PageAtelier} */ page) => page.elements);
    let suivant =
      1 + Math.max(0, ...elements.map((/** @type {ElementAtelier} */ element) => +String(element.id).slice(1) || 0));
    for (const element of elements) if (!element.id) element.id = "e" + suivant++;
    relus.forEach(Atelier.rattacherLesIcones);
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

  /** Une fiche enregistrée, telle que l'Atelier l'ouvre. @returns {import('./atelier.js').FicheAtelier} */
  ficheAOuvrir(/** @type {import('./atelier.js').FicheAtelier} */ enregistree) {
    const { modifiee: _date, ...fiche } = Atelier.fichePropre(structuredClone(enregistree));
    fiche.grille ??= true;
    return fiche;
  },

  /** Charge une fiche (ou une copie) dans l'Atelier. */
  charger(/** @type {import('./atelier.js').FicheAtelier} */ fiche, copie = false) {
    Atelier.doc = Atelier.ficheAOuvrir(fiche);
    if (copie) Atelier.doc.id = null;
    Atelier.pageCourante = 0;
    Atelier.elementChoisi = null;
    Atelier.zoom = 0;
    Atelier.compteur =
      1 +
      Math.max(
        0,
        ...Atelier.doc.pages.flatMap((/** @type {import('./atelier.js').PageAtelier} */ page) =>
          page.elements.map((/** @type {ElementAtelier} */ element) => +String(element.id).slice(1) || 0)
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
Crochets.sur("dossier:repris", (cle, avant, enCommun) => {
  if (cle !== "atelier" || !enCommun) return;
  Atelier.reprendreLeRepere(/** @type {MesFiches} */ (avant), /** @type {MesFiches} */ (enCommun));
});
Crochets.sur("atelier:vider", () => Atelier.viderLeBrouillon());
/* choisir le dossier d'une autre classe : la fiche en cours est celle d'une autre */
declarerUnTravailGarde({
  nom: "la fiche en cours de l'Atelier",
  cles: [Atelier.BROUILLON],
  attend: () => Atelier.resteAEnregistrer(),
});
/** Les membres des fiches enregistrées (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_FICHES_DE_L_ATELIER} MembresDesFiches */
