/* Thèmes dans le dossier : un fichier .json par collection de thèmes, rangé dans le sous-dossier « themes ».
   Couche : fonctions (themes/). Emploie themes-importes.js (Themes) et themes-de-base.js (appliquerTheme) ; aucun
     module ne l'emploie : il s'inscrit auprès de Themes (declarerRelecture) pour le bouton « Relire le dossier ».
   Données : sous-dossier « themes » du dossier de la classe (un fichier par collection, format « ma-classe-themes ») ;
     lit une fois l'ancien reglages/themes.json et les collections gardées par le navigateur pour les y ranger ; écrit la
     préférence « themesDossier » (rangement fait) et la clé du navigateur PREFIXE_DES_CLES + « -themes-a-ranger » (ce qui a
     changé ici et n'est pas encore dans le dossier). Sans dossier connecté, les thèmes restent dans le navigateur.
   Accroches : ajoute « themes » aux sous-dossiers du dossier (ajouterSousDossier) ; écoute « dossier:branche » et
     « dossier:recharge » (relecture) ; surveille le Store « themes » (Store.gerer) pour écrire ou effacer les fichiers ;
     s'inscrit auprès de stockage-autre-classe.js (declarerUnTravailGarde).
   Pourquoi ainsi : un fichier déposé à la main dans le dossier apparaît au démarrage ou à « Relire le dossier » ; importer
     une collection, c'est copier son fichier, la supprimer, l'effacer. Chaque changement est d'abord noté, puis rangé : fait
     sans le dossier, ou refusé par le disque, il passe avant ce que dit le dossier, et y entre dès que possible. */
import { Crochets } from "../coeur/crochets.js";
import { DroitsAcces } from "../coeur/droits-acces.js";
import { PREFIXE_DES_CLES } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { nomDeFichierSur } from "../coeur/noms-de-fichiers.js";
import { $ } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerUnTravailGarde, endroitsDe } from "../coeur/stockage-autre-classe.js";
import { CopieEnBase, garderLObjet, objetDuNavigateur } from "../coeur/stockage-navigateur.js";
import { ajouterSousDossier, Store } from "../coeur/stockage.js";
import { appliquerTheme } from "./themes-de-base.js";
import { Themes } from "./themes-importes.js";

/** @typedef {import("./validation-themes.js").Collection} Collection */
/** Ce qui reste à faire dans le dossier pour une collection. @typedef {"ecrire"|"effacer"} GesteARanger */

ajouterSousDossier("themes");
const ANCIEN_FICHIER = "reglages/themes.json";
const CLE_A_RANGER = PREFIXE_DES_CLES + "-themes-a-ranger";
/** Les collections dont le navigateur garde la copie, contrôlées. @returns {Promise<Record<string, Collection>>} */
async function cellesDuNavigateur() {
  /** @type {{packs?: Record<string, Collection>}} */
  const { packs = {} } = (await CopieEnBase.lire("themes"))?.valeur ?? {};
  return Themes.controler(packs);
}
/** Ce qui a changé ici et n'est pas encore dans le dossier, par collection. Gardé dans le navigateur, comme les collections :
 *  Glacis peut se fermer avant le retour du dossier, et une autre fenêtre le retrouver la première. */
const ARanger = {
  /** Les collections changées dans cette fenêtre, et pas encore rangées : sa mémoire en a la dernière version. @type {Set<string>} */
  dIci: new Set(),
  /** @returns {Record<string, GesteARanger>} */
  lire: () => objetDuNavigateur(CLE_A_RANGER),
  /** @param {string} id une collection @param {GesteARanger} geste */
  noter(id, geste) {
    ARanger.dIci.add(id);
    garderLObjet(CLE_A_RANGER, { ...ARanger.lire(), [id]: geste });
  },
  /** Cette collection est rangée. @param {string} id */
  oublier(id) {
    ARanger.dIci.delete(id);
    const { [id]: _fait, ...reste } = ARanger.lire();
    garderLObjet(CLE_A_RANGER, reste);
  },
};
/** « 2 collections de thèmes rangées dans le dossier ». @param {number} nombre */
const phraseDuRangement = nombre =>
  `${nombre} collection${nombre > 1 ? "s" : ""} de thèmes rangée${nombre > 1 ? "s" : ""} dans le dossier « Glacis/themes ».`;

/** Les collections de thèmes dans le dossier de la classe : lire, écrire, effacer, ranger ce qui a changé, relire (synchroniser). */
const ThemesDossier = {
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
  /** Lit toutes les collections du dossier des thèmes ; un fichier en double ou illisible est ignoré.
   *  @param {(message: string) => void} [signaler] dit à l'enseignant ce qui est ignoré ; rien par défaut */
  async lire(signaler = () => {}) {
    /** @type {Record<string, Collection>} */
    const packs = {},
      dossierThemes = await this.dossier();
    for await (const [nom, fichier] of dossierThemes.entries()) {
      if (fichier.kind !== "file" || !/\.json$/i.test(nom) || nom.startsWith(".")) continue;
      try {
        const collection = Themes.recevoir(JSON.parse(await (await fichier.getFile()).text()));
        collection._fichier = nom;
        if (packs[collection.id])
          signaler(
            `Deux fichiers pour la collection « ${collection.nom} » dans le dossier themes : « ${nom} » est ignoré.`
          );
        else packs[collection.id] = collection;
      } catch (e) {
        signaler(`Thèmes : « ${nom} » n'a pas pu être lu (${/** @type {Error} */ (e).message}).`);
      }
    }
    return packs;
  },
  /** Le nom du fichier d'une collection qui n'est pas encore dans le dossier : le sien, ou le suivant (« hiver-2.json ») s'il
   *  sert déjà à une autre collection, venue d'un autre ordinateur. @param {Collection} collection */
  async nomLibre(collection) {
    const pris = new Set(),
      voulu = this.nomFichier(collection);
    for await (const [nom] of (await this.dossier()).entries()) pris.add(nom.toLowerCase());
    let nom = voulu;
    for (let rang = 2; pris.has(nom.toLowerCase()); rang++) nom = voulu.replace(/\.json$/i, `-${rang}.json`);
    return nom;
  },
  /** Note ce qui vient de changer, puis le range si le dossier est là.
   *  @param {Record<string, Collection>} avant @param {Record<string, Collection>} apres */
  suivre(avant, apres) {
    for (const [id, collection] of Object.entries(apres))
      if (avant[id] !== collection && JSON.stringify(avant[id]) !== JSON.stringify(collection))
        ARanger.noter(id, "ecrire");
    for (const id of Object.keys(avant)) if (!apres[id]) ARanger.noter(id, "effacer");
    return this.ranger();
  },
  /** Le rangement en cours : un seul à la fois, dans l'ordre des changements. */
  _rangement: Promise.resolve(0),
  /** Range dans le dossier ce qui est noté ; rend le nombre de collections écrites. Ce que le disque refuse reste noté. */
  ranger() {
    return (this._rangement = this._rangement.then(async () => {
      try {
        return await this.rangerCeQuiEstNote();
      } catch (e) {
        JournalErreurs.rattrapee(e, "thèmes : écriture dans le dossier");
        toast("Impossible d'écrire dans le dossier des thèmes : " + /** @type {Error} */ (e).message, "warn");
        return 0;
      }
    }));
  },
  /** Met en mémoire les collections notées par une autre fenêtre de Glacis, telles que le navigateur les garde : la mémoire d'ici ne
   *  les a pas, ou en a une version plus ancienne. */
  async reprendreLesAutresFenetres() {
    const venuesDAilleurs = () => Object.keys(ARanger.lire()).filter(id => !ARanger.dIci.has(id));
    if (!venuesDAilleurs().length) return;
    const gardees = await cellesDuNavigateur(),
      ailleurs = venuesDAilleurs(), // relu : une collection a pu changer ici pendant cette lecture
      reprises = Object.entries(gardees).filter(([id]) => ailleurs.includes(id));
    if (reprises.length) Themes.montrer({ ...Themes.importes(), ...Object.fromEntries(reprises) });
  },
  /** Vrai s'il reste quelque chose à ranger. Une collection notée que ni cette fenêtre ni le navigateur n'ont plus ne compte pas :
   *  seule une autre fenêtre peut encore la donner. */
  async ilResteARanger() {
    await this.reprendreLesAutresFenetres();
    return Object.entries(ARanger.lire()).some(([id, geste]) => geste === "effacer" || !!Themes.importes()[id]);
  },
  /** Fait un geste noté : écrit la collection dans le fichier qui la contient déjà, quel que soit son nom, sinon dans un neuf ;
   *  ou efface ce fichier. Une collection qui change encore pendant ce temps reste notée.
   *  @param {string} id @param {GesteARanger} geste @param {string | undefined} fichier celui qui la contient dans le dossier
   *  @returns {Promise<boolean>} vrai si une collection a été écrite */
  async faireLeGeste(id, geste, fichier) {
    const collection = Themes.importes()[id];
    if (geste === "ecrire") {
      if (!collection) return false; // seule une autre fenêtre l'a : elle la rangera
      collection._fichier = fichier ?? (await this.nomLibre(collection));
      await this.ecrire(collection);
    } else if (fichier) await this.effacer(fichier);
    if (ARanger.lire()[id] === geste && Themes.importes()[id] === collection) ARanger.oublier(id);
    return geste === "ecrire";
  },
  /** Fait tous les gestes notés, ici ou dans une autre fenêtre ; rend le nombre de collections écrites. */
  async rangerCeQuiEstNote() {
    const gestes = Object.entries(ARanger.lire());
    if (!gestes.length || !Store.dir || Store.lectureSeule || !DroitsAcces.enregistrable("themes")) return 0;
    await this.reprendreLesAutresFenetres();
    const dejaLa = await this.lire();
    let ecrites = 0;
    for (const [id, geste] of gestes) if (await this.faireLeGeste(id, geste, dejaLa[id]?._fichier)) ecrites++;
    return ecrites;
  },
  /** Ce que dit le dossier, sauf pour ce qui est noté : ce qui a changé ici passe avant.
   *  @param {Record<string, Collection>} packs */
  avecCeQuiEstNote(packs) {
    for (const [id, geste] of Object.entries(ARanger.lire())) {
      const collection = Themes.importes()[id];
      if (geste === "effacer") delete packs[id];
      else if (collection) packs[id] = collection;
    }
    return packs;
  },
  /** La première fois : les collections de l'ancien fichier et celles que gardait le navigateur sont à ranger, une fois
   *  contrôlées. Rend ce qu'il faut faire quand elles le sont ; un ancien fichier dont une collection est refusée reste là. */
  async reprendreLesAnciennes() {
    await this.reprendreLesAutresFenetres(); // avant de remplacer la copie du navigateur, où elles sont peut-être seules
    const dejaLa = await this.lire(),
      texte = await Store.lire(ANCIEN_FICHIER);
    /** @type {Record<string, Collection>} */
    let anciennes = {};
    try {
      anciennes = JSON.parse(texte || "{}").packs ?? {};
    } catch (e) {
      JournalErreurs.rattrapee(e, "thèmes : reglages/themes.json illisible");
    }
    const reprises = Themes.controler(anciennes),
      toutes = Object.keys(reprises).length === Object.keys(anciennes).length;
    Themes.montrer({ ...reprises, ...Themes.importes() });
    for (const id of Object.keys(Themes.importes())) if (!dejaLa[id]) ARanger.noter(id, "ecrire");
    return async () => {
      if (await this.ilResteARanger()) return; // le disque a refusé : à reprendre la prochaine fois
      if (texte && toutes) await (await Store.sousDossier(["reglages"], false)).removeEntry("themes.json");
      Prefs.ecrire({ themesDossier: true });
    };
  },
  /** Range ce qui a changé sans le dossier (au premier passage, toutes les collections gardées par le navigateur), relit le
   *  dossier des thèmes, puis applique le thème. En lecture seule, il est seulement lu : au premier passage, les collections
   *  que seul le navigateur garde se montrent avec les siennes, et attendent. */
  async synchroniser() {
    if (!Store.dir) return;
    try {
      const premiereFois = !Prefs.lire().themesDossier,
        jamaisRangees = premiereFois && Store.lectureSeule ? await cellesDuNavigateur() : {},
        finir = premiereFois && !Store.lectureSeule ? await this.reprendreLesAnciennes() : null,
        rangees = await this.ranger();
      await finir?.();
      const packs = await this.lire(message => toast(message, "warn", 9000));
      Themes.montrer({ ...jamaisRangees, ...this.avecCeQuiEstNote(packs) });
      appliquerTheme();
      $("#panneau-reglages .panneauCorps")?._rendre?.();
      if (rangees) toast(phraseDuRangement(rangees), "", 7000);
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "thèmes : lecture du dossier");
      toast("Dossier des thèmes illisible : " + /** @type {Error} */ (e).message, "warn");
    }
  },
};
/* les collections de thèmes s'enregistrent chacune dans son fichier du dossier « themes » */
Store.gerer("themes", (avant, nouveau) => {
  ThemesDossier.suivre(avant?.packs || {}, nouveau.packs || {});
});
Themes.declarerRelecture(() => ThemesDossier.synchroniser());
/* choisir le dossier d'une autre classe : ce qui a changé dans celle-ci n'y entre pas */
declarerUnTravailGarde({
  nom: "des collections de thèmes",
  cles: [CLE_A_RANGER, ...endroitsDe("themes")],
  attend: () => ThemesDossier._rangement.then(() => ThemesDossier.ilResteARanger()),
});
/* ordre -10 : le thème du dossier s'applique avant que les autres abonnés redessinent leurs écrans (Accueil, assistant,
   dock) */
Crochets.sur("dossier:branche", () => ThemesDossier.synchroniser(), { ordre: -10 });
Crochets.sur("dossier:recharge", () => ThemesDossier.synchroniser(), { ordre: -10 });
