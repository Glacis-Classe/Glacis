/* Thèmes dans le dossier : un fichier .json par collection de thèmes, rangé dans le sous-dossier « themes ».
   Couche : fonctions (themes/). Emploie themes-importes.js (Themes) et themes-de-base.js (appliquerTheme) ; aucun
     module ne l'emploie : il s'inscrit auprès de Themes (declarerRelecture) pour le bouton « Relire le dossier ».
   Données : sous-dossier « themes » du dossier de la classe (un fichier par collection, format « ma-classe-themes ») ;
     lit une fois l'ancien reglages/themes.json et les collections gardées par le navigateur pour les y ranger ; écrit la
     préférence « themesDossier » (rangement fait). Sans dossier connecté, les thèmes restent dans le navigateur.
   Accroches : ajoute « themes » aux sous-dossiers du dossier (ajouterSousDossier) ; écoute « dossier:branche » et
     « dossier:recharge » (relecture) ; surveille le Store « themes » (Store.gerer) pour écrire ou effacer les fichiers.
   Pourquoi ainsi : un fichier déposé à la main dans le dossier apparaît au démarrage ou à « Relire le dossier » ; importer
     une collection, c'est copier son fichier, la supprimer, l'effacer. */
import { Crochets } from "../coeur/crochets.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { nomDeFichierSur } from "../coeur/noms-de-fichiers.js";
import { $, esc } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { ajouterSousDossier, Store } from "../coeur/stockage.js";
import { appliquerTheme } from "./themes-de-base.js";
import { Themes } from "./themes-importes.js";

/** @typedef {import("./validation-themes.js").Collection} Collection */

ajouterSousDossier("themes");
/** Les collections de thèmes dans le dossier de la classe : lire, écrire, effacer, relire (synchroniser) et ranger au premier branchement. */
const ThemesDossier = {
  /** Vrai pendant que le dossier est relu : les changements ne sont pas réécrits. */
  silence: false,
  /** Le nom du fichier d'une collection : celui d'origine, sinon son nom nettoyé suivi de « .json ». */
  /** @param {Collection} collection */
  nomFichier(collection) {
    return collection._fichier || nomDeFichierSur(collection.nom, collection.id, "") + ".json";
  },
  /** Le texte du fichier d'une collection. @param {Collection} collection */
  exporter(collection) {
    const { _fichier, id: _id, ...reste } = collection;
    return JSON.stringify({ format: "ma-classe-themes", ...reste });
  },
  dossier() {
    return Store.sousDossier(["themes"], true);
  },
  /** Écrit le fichier d'une collection. @param {Collection} collection */
  async ecrire(collection) {
    await Store.ecrire("themes/" + this.nomFichier(collection), this.exporter(collection));
  },
  /** Efface un fichier du dossier des thèmes (sans erreur s'il n'existe plus). */
  /** @param {string} nom */
  async effacer(nom) {
    try {
      await (await this.dossier()).removeEntry(nom);
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "NotFoundError") throw e;
    }
  },
  /** Lit toutes les collections du dossier des thèmes ; un fichier en double ou illisible est signalé et ignoré. */
  async lire() {
    /** @type {Record<string, Collection>} */
    const packs = {},
      dossierThemes = await this.dossier();
    for await (const [nom, fichier] of dossierThemes.entries()) {
      if (fichier.kind !== "file" || !/\.json$/i.test(nom) || nom.startsWith(".")) continue;
      try {
        const collection = Themes.valider(JSON.parse(await (await fichier.getFile()).text()));
        collection._fichier = nom;
        if (packs[collection.id])
          toast(
            `Deux fichiers pour la collection « ${esc(collection.nom)} » dans le dossier themes : « ${esc(nom)} » est ignoré.`,
            "warn",
            9000
          );
        else packs[collection.id] = collection;
      } catch (e) {
        toast(`Thèmes : « ${esc(nom)} » n'a pas pu être lu (${esc(/** @type {Error} */ (e).message)}).`, "warn", 9000);
      }
    }
    return packs;
  },
  /* première fois : range dans le dossier les collections que le navigateur gardait (packs reçoit les nouvelles) */
  /** @param {Record<string, Collection>} packs */
  async rangerLesAnciens(packs) {
    const anciens = { ...(Store.get("themes").packs || {}) };
    const texte = await Store.lire("reglages/themes.json");
    if (texte) {
      try {
        for (const [id, collection] of Object.entries(JSON.parse(texte).packs || {})) anciens[id] ||= collection;
      } catch (e) {
        JournalErreurs.rattrapee(e, "thèmes : reglages/themes.json illisible");
      }
    }
    let n = 0;
    for (const [id, collection] of Object.entries(anciens))
      if (!packs[id]) {
        await this.ecrire(collection);
        packs[id] = { ...collection, _fichier: this.nomFichier(collection) };
        n++;
      }
    try {
      await (await Store.sousDossier(["reglages"], false)).removeEntry("themes.json");
    } catch {
      // fichier absent : rien à supprimer
    }
    Prefs.ecrire({ themesDossier: true });
    if (n)
      toast(
        `${n} collection${n > 1 ? "s" : ""} de thèmes rangée${n > 1 ? "s" : ""} dans le dossier « Glacis/themes ».`,
        "",
        7000
      );
  },
  /** Relit le dossier des thèmes, y range au premier passage les collections gardées par le navigateur, puis
   *  applique le thème. */
  async synchroniser() {
    if (!Store.dir) return;
    try {
      const packs = await this.lire(),
        preferences = Prefs.lire();
      if (!preferences.themesDossier) await this.rangerLesAnciens(packs);
      this.silence = true;
      Themes.enregistrer({ packs });
      this.silence = false;
      appliquerTheme();
      $("#panneau-reglages .panneauCorps")?._rendre?.();
    } catch (e) {
      this.silence = false;
      console.warn(e);
      JournalErreurs.rattrapee(e, "thèmes : lecture du dossier");
      toast("Dossier des thèmes illisible : " + esc(/** @type {Error} */ (e).message), "warn");
    }
  },
  /* après chaque changement des collections : écrire ou effacer les fichiers concernés */
  /** @param {Record<string, Collection>} avant @param {Record<string, Collection>} apres */
  async diff(avant, apres) {
    try {
      for (const [id, collection] of Object.entries(apres)) {
        const ancienne = avant[id];
        if (ancienne && JSON.stringify(ancienne) === JSON.stringify(collection)) continue;
        if (ancienne && this.nomFichier(ancienne) !== this.nomFichier(collection))
          await this.effacer(this.nomFichier(ancienne));
        await this.ecrire(collection);
      }
      for (const [id, ancienne] of Object.entries(avant)) if (!apres[id]) await this.effacer(this.nomFichier(ancienne));
    } catch (e) {
      toast("Impossible d'écrire dans le dossier des thèmes : " + esc(/** @type {Error} */ (e).message), "warn");
    }
  },
};
/* les collections de thèmes s'enregistrent chacune dans son fichier du dossier « themes » */
Store.gerer("themes", (avant, nouveau) => {
  if (Store.dir && !ThemesDossier.silence) ThemesDossier.diff(avant?.packs || {}, nouveau.packs || {});
});
Themes.declarerRelecture(() => ThemesDossier.synchroniser());
/* ordre -10 : le thème du dossier s'applique avant que les autres abonnés redessinent leurs écrans (Accueil, assistant,
   dock) */
Crochets.sur("dossier:branche", () => ThemesDossier.synchroniser(), { ordre: -10 });
Crochets.sur("dossier:recharge", () => ThemesDossier.synchroniser(), { ordre: -10 });
