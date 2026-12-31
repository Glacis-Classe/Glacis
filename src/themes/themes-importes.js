/* Thèmes importés et livrés avec Glacis : les collections de thèmes (choix, import, retrait, masquage) et le thème
   affiché (définition complète, décor).
   Couche : fonctions (themes/). Emploie themes-de-base.js (thèmes d'origine, choix et pose du thème : boucle de deux
     modules, voir « Pourquoi ainsi »), les modules voisins qui font le détail (validation-themes.js, decor-fond.js,
     ornements-themes.js, reglages-themes.js, aquarelle.js) et le socle (dont norm : identifiants des thèmes importés).
   Données : Store « themes » (reglages/themes.json : { packs }, rangé en un fichier par collection par
     themes-dossier.js), seul point d'écriture : Themes.enregistrer ; préférences « themeCollection » et « themesMasques » ;
     collections livrées reçues à la construction (CONSTRUCTION.themesIntegres et themesTextures), ni retirables ni
     modifiables, seulement masquables.
   Accroches : reçoit l'inscription du dossier (Themes.declarerRelecture) ; Themes.html et Themes.brancher sont appelés
     par accompagnement/reglages.js ; le décor se pose à chaque pose d'un thème (Themes.decor, appelé par
     themes-de-base.js).
   Pourquoi ainsi : (1) boucle de deux modules avec themes-de-base.js, décrite dans ce module-là ; (2) le fichier
     dépassait 1 000 lignes : la validation, le décor, les ornements, la barre de menus, les aquarelles et la rubrique des
     Réglages sont des modules voisins qui ne connaissent pas Themes (ils reçoivent ce qu'il leur faut), Themes garde
     le choix des collections et le thème affiché. */
import { CONSTRUCTION } from "../coeur/construction.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { nomDeFichierSur } from "../coeur/noms-de-fichiers.js";
import { esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { maintenant } from "../coeur/temps.js";
import { dureeDeLaDerniereCuisson } from "./aquarelle.js";
import { poserLeDecorDeFond } from "./decor-fond.js";
import { dessinIsoleEnHtml } from "./identifiants-dessins.js";
import { FENETRE_DES_FORMES } from "./nettoyage-dessins.js";
import { poserLesOrnements, poserLeStyle, ZONES_MUETTES } from "./ornements-themes.js";
import { brancherLaRubrique, rubriqueTheme } from "./reglages-themes.js";
import { appliquerTheme, FORMES, retenirTheme, THEME_DU_MOIS, themeCourant, THEMES } from "./themes-de-base.js";
import { validerLeFichier, validerLesThemes } from "./validation-themes.js";

/** @typedef {import("./validation-themes.js").Collection} Collection */
/** @typedef {import("./validation-themes.js").ThemeDeCollection} ThemeDeCollection */
/** @typedef {import("./validation-themes.js").OrnementEnregistre} OrnementEnregistre */
/** @typedef {import("./validation-themes.js").FichierDeThemes} FichierDeThemes */
/** Un thème d'origine (themes-de-base.js). @typedef {typeof import("./themes-de-base.js").THEMES["glacis"]} ThemeDeBase */
/** Un thème prêt à poser : ses couleurs, le dessin de sa forme et ses illustrations (Themes.definition).
 *  @typedef {import("./ornements-themes.js").ThemeAOrner & import("./decor-fond.js").ThemeDeDecor &
 *    {nom: string, soft?: string, forme?: string, svg: string, svgs?: string[]}} ThemeDefini */

declarerDonnee("themes", "reglages/themes.json", { packs: {} });
/** thèmes livrés avec Glacis (20 novembre 2026) : collections écrites par les générateurs de themes/ (dessinés en code),
   reçues à la construction (coeur/construction.js, fabriqué par build/construire.py) ; proposées avec le thème Glacis, ni retirables ni modifiables,
   seulement masquables. L'import de fichiers reste possible à côté. */
const THEMES_INTEGRES = /** @type {FichierDeThemes[]} */ (CONSTRUCTION.themesIntegres);
/** textures d'aquarelle des thèmes livrés (themes/textures), écrites une seule fois : « glacis-texture:N » y renvoie */
const THEMES_TEXTURES = /** @type {string[]} */ (CONSTRUCTION.themesTextures);

/** Les collections que recevoir a contrôlées : elles ne le sont pas une seconde fois. @type {WeakSet<object>} */
const CONTROLEES = new WeakSet();
/** Le nom d'un fichier du dossier « themes » : ni dossier, ni fichier caché. */
const NOM_DU_FICHIER = /^[^./\\][^/\\]*\.json$/i;

/** Les illustrations nommées par les thèmes d'une collection (fond, mascotte, scène, bandeau, colonne, texture,
 *  ornements). @param {Collection} collection @returns {Set<string>} */
function illustrationsUtilisees(collection) {
  const utilise = new Set();
  Object.values(collection.themes).forEach(theme => {
    [
      theme.fond,
      theme.mascotte,
      ...(Array.isArray(theme.scene) ? theme.scene : [theme.scene]),
      ...(theme.bandeau || []),
      ...(theme.colonne || []),
      theme.style?.texture,
      ...(theme.ornements || []).map(/** @param {OrnementEnregistre} ornement */ ornement => ornement.ill),
    ].forEach(nom => nom && utilise.add(nom));
  });
  return utilise;
}
/** La question posée avant de masquer (thème de Glacis) ou de supprimer un thème.
 *  @param {{nom: string}} theme @param {boolean} base @param {boolean|null} dernier @param {?{nom: string}} collection */
function questionDeSuppression(theme, base, dernier, collection) {
  const nomDeLaCollection = collection?.nom ?? "";
  if (base)
    return `Masquer le thème « ${esc(theme.nom)} » ? Il ne sera plus proposé ; vous pourrez le réafficher plus tard.`;
  if (dernier)
    return (
      `Supprimer le thème « ${esc(theme.nom)} » ? C'est le dernier de la collection « ${esc(nomDeLaCollection)} » : ` +
      "la collection sera retirée."
    );
  return `Supprimer le thème « ${esc(theme.nom)} » de la collection « ${esc(nomDeLaCollection)} » ?`;
}
/** L'identifiant d'un thème de collection (« collection/thème ») coupé en deux : [collection, thème], ou null pour un
 *  thème d'origine. @param {string} identifiant @returns {[string, string] | null} */
function parties(identifiant) {
  const barre = String(identifiant || "").indexOf("/");
  return barre < 0 ? null : [identifiant.slice(0, barre), identifiant.slice(barre + 1)];
}

/** Les collections de thèmes (d'origine, livrées, importées) : définition d'un thème, validation d'un fichier, décor,
 *  choix, suppression et rubrique des Réglages (html, brancher). */
const Themes = {
  /** La relecture du dossier, posée par themes-dossier.js. @type {?() => Promise<void>} */
  _relireDossier: null,
  /** Enregistre les collections de thèmes, contrôlées (Store « themes », un fichier par collection :
   *  themes/themes-dossier.js) : seul point d'écriture.
   *  @param {{packs: Record<string, Collection>}} donneesThemes */
  enregistrer({ packs }) {
    Store.set("themes", { packs: this.controler(packs) });
  },
  /** Montre des collections que le dossier ou le navigateur gardent déjà, contrôlées : rien n'est à enregistrer.
   *  @param {Record<string, Collection>} packs */
  montrer(packs) {
    Store.montrer("themes", { packs: this.controler(packs) });
  },
  /** Le module du dossier des thèmes s'inscrit ici : « Relire le dossier » (rubrique Thème des Réglages) le rappelle sans que
   *  Themes ait besoin de le connaître (themes-dossier.js emploie Themes, pas l'inverse).
   *  @param {() => Promise<void>} relire relit le dossier des thèmes et réapplique le thème */
  declarerRelecture(relire) {
    this._relireDossier = relire;
  },
  /** Relit le dossier des thèmes (rien si le module du dossier ne s'est pas inscrit). */
  async relireLeDossier() {
    await this._relireDossier?.();
  },
  /** Les collections importées (fichiers, dossier Glacis/themes). Celles que le navigateur gardait d'une autre séance sont
   *  contrôlées avant de se montrer. @returns {Record<string, Collection>} */
  importes() {
    const packs = Store.get("themes").packs || {};
    if (packs !== this._gardees) [this._gardees, this._controlees] = [packs, this.controler(packs)];
    return this._controlees;
  },
  /** Ce que Store gardait au dernier contrôle, et ce qui en est sorti (importes).
   *  @type {?Record<string, Collection>} */
  _gardees: null,
  /** @type {Record<string, Collection>} */
  _controlees: {},
  /** Une collection reçue d'ailleurs (un fichier, le dossier, le navigateur), contrôlée. Son identifiant vient toujours de son
   *  nom ; elle ne prend jamais la place d'une collection livrée avec Glacis. @param {FichierDeThemes} brut */
  recevoir(brut) {
    const collection = this.valider(brut);
    if (this.integres()[collection.id]) collection.id += "-perso";
    CONTROLEES.add(collection);
    return collection;
  },
  /** Des collections déjà enregistrées, contrôlées comme si elles venaient d'arriver ; celle qui est refusée est nommée, et
   *  laissée de côté. @param {Record<string, Collection>} packs @returns {Record<string, Collection>} */
  controler(packs) {
    /** @type {Record<string, Collection>} */
    const controlees = {};
    for (const [id, gardee] of Object.entries(packs || {})) {
      try {
        const collection = CONTROLEES.has(gardee) ? gardee : this.recevoir({ ...gardee, format: "ma-classe-themes" });
        if (NOM_DU_FICHIER.test(gardee._fichier ?? "")) collection._fichier = gardee._fichier;
        controlees[collection.id] = collection;
      } catch (erreur) {
        JournalErreurs.rattrapee(/** @type {Error} */ (erreur), "thèmes : collection refusée");
        toast(
          `Thèmes : « ${gardee?.nom ?? id} » ne peut pas servir (${/** @type {Error} */ (erreur).message}).`,
          "warn"
        );
      }
    }
    return controlees;
  },
  /* collections livrées avec Glacis, validées une fois comme un import */
  /** @type {?Record<string, Collection>} */
  _integres: null,
  /** Les collections livrées avec Glacis : validées une seule fois, puis gardées en mémoire. */
  integres() {
    if (!this._integres) {
      /** @type {Record<string, Collection>} */
      const integres = (this._integres = {});
      for (const collectionBrute of THEMES_INTEGRES) {
        try {
          const source = THEMES_TEXTURES.length
            ? JSON.parse(
                JSON.stringify(collectionBrute).replace(
                  /glacis-texture:(\d+)/g,
                  (_trouve, numero) => THEMES_TEXTURES[+numero] || ""
                )
              )
            : collectionBrute;
          const collection = this.valider(source);
          collection.id = "glacis-" + collection.id;
          collection.integre = true;
          integres[collection.id] = collection;
        } catch (erreur) {
          JournalErreurs.rattrapee(erreur, "thème livré avec Glacis");
        }
      }
    }
    return this._integres;
  },
  /** Vrai si l'identifiant « collection/thème » est celui d'un thème livré avec Glacis. @param {string} id */
  integre(id) {
    const barre = String(id || "").indexOf("/");
    return barre > 0 && !!this.integres()[String(id).slice(0, barre)];
  },
  /* toutes les collections : les thèmes livrés avec Glacis passent avant un import du même nom */
  packs() {
    return { ...this.importes(), ...this.integres() };
  },
  collection() {
    const choisie = Prefs.lire().themeCollection;
    return choisie && this.importes()[choisie] ? choisie : "base";
  },
  /** Choisit la collection montrée dans la rubrique Thème des Réglages ; « base » : les thèmes de Glacis. */
  /** @param {string} identifiant */
  choisirLaCollection(identifiant) {
    Prefs.ecrire({ themeCollection: identifiant });
  },
  /** Réaffiche tous les thèmes de Glacis que la classe avait masqués. */
  reafficherLesThemes() {
    Prefs.ecrire({ themesMasques: [] });
  },
  /* définition complète d'un thème (id d'origine, ou « collection/thème ») avec le dessin de sa forme */
  /* le thème, avec les illustrations de ses ornements et de sa texture */
  /** @param {string} id @returns {?ThemeDefini} */
  definition(id) {
    const definition = /** @type {?ThemeDefini} */ (this.lireDef(id));
    if (!definition || /** @type {Record<string, ThemeDeBase>} */ (THEMES)[id]) return definition;
    const collection = this.packs()[parties(id)?.[0] ?? ""],
      illustration = /** @param {string} nom */ nom => collection?.illustrations?.[nom] || null;
    if (definition.ornements)
      definition.ornements = /** @type {OrnementEnregistre[]} */ (/** @type {unknown} */ (definition.ornements))
        .map(
          ornement =>
            /** @type {import("./ornements-themes.js").Ornement} */ ({ ...ornement, ill: illustration(ornement.ill) })
        )
        .filter(ornement => ornement.ill);
    if (definition.style?.texture)
      definition.style = { ...definition.style, textureIll: illustration(definition.style.texture) };
    return definition;
  },
  /** Lit la définition d'un thème (de base ou « collection/thème ») avec les illustrations qu'il utilise. */
  /** @param {string} id */
  lireDef(id) {
    const themeDeBase = /** @type {Record<string, ThemeDeBase>} */ (THEMES)[id];
    if (themeDeBase)
      return { ...themeDeBase, svg: /** @type {Record<string, string>} */ (FORMES)[themeDeBase.forme] || FORMES.point };
    const noms = parties(id);
    if (!noms) return null;
    const collection = this.packs()[noms[0]],
      theme = collection?.themes?.[noms[1]];
    if (!theme) return null;
    const forme = /** @param {string} nomForme */ nomForme =>
        collection.formes?.[nomForme] || /** @type {Record<string, string>} */ (FORMES)[nomForme] || FORMES.point,
      svgs = (theme.formes?.length ? theme.formes : [theme.forme]).map(forme);
    const illustration = /** @param {?string | undefined} nom */ nom =>
      nom && collection.illustrations?.[nom] ? collection.illustrations[nom] : null;
    const liste = /** @param {?string | Array<?string> | undefined} valeurs */ valeurs =>
        (Array.isArray(valeurs) ? valeurs : [valeurs]).map(illustration).filter(Boolean),
      scenes = liste(theme.scene);
    return {
      ...theme,
      svg: svgs[0],
      svgs,
      fond: illustration(theme.fond),
      scene: scenes[0] || null,
      scenes,
      mascotte: illustration(theme.mascotte),
      bandeaux: liste(theme.bandeau),
      colonnes: liste(theme.colonne),
    };
  },
  /* décor des thèmes enrichis : fond plein écran, grande illustration de l'accueil, mascotte de la carte « En ce moment »,
     puis ornements et style */
  /** @param {ThemeDefini} theme */
  decor(theme) {
    poserLeDecorDeFond(theme);
    poserLesOrnements(theme);
    poserLeStyle(theme);
  },
  /** Le temps pris par la dernière cuisson d'une aquarelle, en millisecondes (les scénarios le lisent). */
  get dureeCuisson() {
    return dureeDeLaDerniereCuisson();
  },
  /** Les thèmes d'une collection, sous forme de paires [identifiant, thème]. */
  /** @param {string} [collection] @returns {Array<[string, ThemeDeBase | ThemeDeCollection]>} */
  listeCollection(collection = Themes.collection()) {
    if (collection === "base")
      return [
        ...Object.entries(THEMES),
        ...Object.values(this.integres()).flatMap(pack =>
          Object.entries(pack.themes).map(
            /** @returns {[string, ThemeDeCollection]} */ ([nom, theme]) => [pack.id + "/" + nom, theme]
          )
        ),
      ];
    return Object.entries(this.packs()[collection]?.themes || {}).map(
      /** @returns {[string, ThemeDeCollection]} */ ([nom, theme]) => [collection + "/" + nom, theme]
    );
  },
  /** Le thème choisi pour chacun des 12 mois de l'année dans une collection. */
  /** @param {string} [collection] */
  mois(collection = Themes.collection()) {
    if (collection === "base") return THEME_DU_MOIS;
    const pack = this.packs()[collection],
      liste = this.liste(collection);
    return Array.from({ length: 12 }, (_, numeroMois) => {
      const idTheme = pack?.mois?.[numeroMois];
      if (idTheme && pack.themes[idTheme]) return collection + "/" + idTheme;
      return liste.length ? liste[numeroMois % liste.length][0] : "glacis";
    });
  },
  /** @param {string} [collection] */
  duMois(collection = Themes.collection()) {
    return this.mois(collection)[maintenant().getMonth()];
  },
  /** Vérifie le fichier de collection, puis les ornements et le style de chaque thème (validation-themes.js). */
  /** @param {FichierDeThemes} brut */
  valider(brut) {
    return validerLesThemes(brut);
  },
  /** Vérifie le fichier de collection : format, formes, illustrations, thèmes et mois ; lève une erreur claire
   *  sinon. */
  /** @param {FichierDeThemes} brut */
  validerCollection(brut) {
    return validerLeFichier(brut);
  },
  /* import d'un ou plusieurs fichiers de thèmes ; chaque fichier garde son nom dans le dossier themes */
  /** @param {Iterable<File>} fichiers */
  async importer(fichiers) {
    let nombreImportees = 0;
    /** @type {?Collection} */
    let derniere = null;
    for (const fichier of fichiers) {
      try {
        const collection = this.recevoir(JSON.parse(await fichier.text()));
        collection._fichier = nomDeFichierSur(fichier.name, "themes.json", "");
        if (!/\.json$/i.test(collection._fichier)) collection._fichier += ".json";
        const muettes = this.zonesMuettes(collection);
        if (muettes.length)
          toast(
            `« ${collection.nom} » : des décors visent ${muettes.join(", ")}, qui ne s'affiche${muettes.length > 1 ? "nt" : ""} plus dans Glacis ; ils resteront invisibles.`,
            "warn",
            9000
          );
        this.enregistrer({ packs: { ...this.importes(), [collection.id]: collection } });
        nombreImportees++;
        derniere = collection;
      } catch (erreur) {
        toast(`« ${fichier.name} » : ${/** @type {Error} */ (erreur).message}`, "warn");
      }
    }
    if (!derniere) return false;
    Prefs.ecrire({ themeCollection: derniere.id });
    appliquerTheme();
    const nombreDeThemes = Object.keys(derniere.themes).length,
      themesDeLaCollection = nombreDeThemes + " thème" + (nombreDeThemes > 1 ? "s" : "");
    const importees =
      nombreImportees > 1
        ? `${nombreImportees} collections de thèmes importées`
        : `Collection « ${derniere.nom} » importée : ${themesDeLaCollection}`;
    const rangees = " et rangée" + (nombreImportees > 1 ? "s" : "") + " dans Glacis/themes.";
    toast(importees + (Store.dir ? rangees : "."));
    /* le premier thème de la collection importée est choisi */
    const choisie = Prefs.lire().themeCollection,
      pack = this.packs()[choisie];
    if (pack) {
      const premierTheme = Object.keys(pack.themes)[0];
      if (premierTheme) this.choisir(choisie + "/" + premierTheme);
    }
    return true;
  },
  /* zones visées par une collection qui ne montrent plus rien (barre transparente, dock) */
  /** @param {Collection} pack @returns {string[]} */
  zonesMuettes(pack) {
    /** @type {Set<string>} */
    const zones = new Set();
    const zonesMuettesParNom = /** @type {Record<string, string>} */ (ZONES_MUETTES);
    for (const theme of Object.values(pack.themes || {})) {
      for (const ornement of theme.ornements || [])
        if (zonesMuettesParNom[ornement.zone]) zones.add(zonesMuettesParNom[ornement.zone]);
      if (theme.bandeau?.length) zones.add(ZONES_MUETTES.top);
      if (theme.colonne?.length) zones.add(ZONES_MUETTES.sep);
    }
    return [...zones];
  },
  /** Retire une collection entière et revient au thème de base si c'était la collection choisie. */
  /** @param {string} id */
  retirer(id) {
    const { [id]: retiree, ...packs } = this.importes();
    this.enregistrer({ packs });
    const prefs = Prefs.lire();
    if (String(prefs.theme || "").startsWith(id + "/")) retenirTheme("glacis", false);
    Prefs.ecrire({ themeCollection: prefs.themeCollection === id ? "base" : prefs.themeCollection });
    appliquerTheme();
    toast(`Collection « ${retiree?.nom || id} » retirée.`);
  },
  /** La vignette d'un thème dans la rubrique des Réglages : sa forme, dans la couleur de son motif. */
  /** @param {string} id */
  miniatureHtml(id) {
    const theme = this.definition(id);
    if (!theme) return "";
    return html`<svg viewBox="${FENETRE_DES_FORMES}" style="fill:${theme.motif};stroke:${theme.motif}">${dessinIsoleEnHtml(theme.svg)}</svg>`;
  },
  /* ----- on choisit un thème, il reste ; un thème importé peut être supprimé, un thème d'origine masqué ----- */
  masques() {
    return Prefs.lire().themesMasques || [];
  },
  /** @param {string} id */
  masque(id) {
    return (
      (!!(/** @type {Record<string, ThemeDeBase>} */ (THEMES)[id]) || this.integre(id)) && this.masques().includes(id)
    );
  },
  premier() {
    return Object.keys(THEMES).find(id => !this.masque(id)) || "glacis";
  },
  /** @param {string} [collection] */
  liste(collection = Themes.collection()) {
    const themes = this.listeCollection(collection);
    return collection === "base" ? themes.filter(([id]) => !this.masque(id)) : themes;
  },
  /** @param {string} id */
  choisir(id) {
    retenirTheme(id);
    appliquerTheme();
  },
  /** Retire un thème importé de sa collection, avec les illustrations qui ne servent plus à aucun autre thème. */
  /** @param {string} nomCollection @param {string} nomTheme */
  retirerDeLaCollection(nomCollection, nomTheme) {
    const collection = structuredClone(this.importes()[nomCollection]);
    delete collection.themes[nomTheme];
    if (collection.mois)
      collection.mois = collection.mois.map(/** @param {string|null} mois */ mois => (mois === nomTheme ? null : mois));
    const utilise = illustrationsUtilisees(collection);
    Object.keys(collection.illustrations || {}).forEach(cle => {
      if (!utilise.has(cle)) delete collection.illustrations[cle];
    });
    this.enregistrer({ packs: { ...this.importes(), [nomCollection]: collection } });
  },
  /** Masque un thème de base ou supprime un thème importé, après confirmation. */
  /** @param {string} id */
  async supprimer(id) {
    const theme = this.definition(id);
    if (!theme) return;
    const themesDeBase = /** @type {Record<string, ThemeDeBase>} */ (THEMES);
    const base = !!themesDeBase[id] || this.integre(id),
      noms = parties(id),
      nomCollection = base ? "base" : /** @type {[string, string]} */ (noms)[0],
      collection = base ? null : this.packs()[nomCollection];
    const dernier = collection && Object.keys(collection.themes).length === 1;
    if (themesDeBase[id] && Object.keys(THEMES).filter(cle => !this.masque(cle)).length <= 1)
      return toast("Gardez au moins le thème Glacis.", "warn");
    const message = questionDeSuppression(theme, base, dernier, collection);
    if (!(await DialogueProtege.confirmer(message, { ok: base ? "Masquer" : "Supprimer", danger: true }))) return;
    const actif = themeCourant() === id;
    if (base) {
      Prefs.ecrire({ themesMasques: [...new Set([...this.masques(), id])] });
    } else if (dernier) {
      this.retirer(nomCollection);
      return;
    } else this.retirerDeLaCollection(nomCollection, /** @type {[string, string]} */ (noms)[1]);
    this.remplacerSiActif(actif, nomCollection);
    toast(base ? `Thème « ${theme.nom} » masqué.` : `Thème « ${theme.nom} » supprimé.`);
  },
  /** Après le retrait d'un thème : s'il était affiché, le premier thème qui reste dans sa collection le remplace. */
  /** @param {boolean} actif @param {string} collection */
  remplacerSiActif(actif, collection) {
    if (!actif) return appliquerTheme();
    const reste = this.liste(collection);
    this.choisir(reste[0]?.[0] || this.premier());
  },
  /** Le HTML de la rubrique Thème des Réglages : collection, thèmes à choisir, dossier (reglages-themes.js).
   *  @param {import("../coeur/preferences.js").PreferencesDeLaClasse} [_reglages] les préférences (non employées : la rubrique
   *    lit ce qu'il lui faut) */
  html(_reglages) {
    return rubriqueTheme(this, themeCourant());
  },
  /** Branche la rubrique Thème : choix de collection, import, retrait, réaffichage, choix et suppression d'un
   *  thème (reglages-themes.js). */
  /** @param {HTMLElement} conteneur @param {() => void} rendre */
  brancher(conteneur, rendre) {
    brancherLaRubrique(this, conteneur, rendre);
  },
};

export { THEMES_INTEGRES, THEMES_TEXTURES, Themes };
