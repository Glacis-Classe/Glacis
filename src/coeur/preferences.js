/* Préférences de l'interface (reglages/preferences.json, clé « prefs » de Store) : un fichier, une section par module.
   Couche : socle (coeur/).
   Données : seul à écrire reglages/preferences.json. Chaque section (« minuteur », « tableau », « accueil »…) est écrite
   par un seul module, qui la nomme en clair : Prefs.ecrire({ minuteur: … }). Liste des sections et de leur module :
   docs/reference/DONNEES.md, § 2.1 ; contrôle : build/donnees.mjs. Pourquoi ainsi : avant, 58 modules relisaient l'objet des préférences, le modifiaient sur place puis
   l'enregistraient ; on ne savait plus qui écrivait quoi, et une section pouvait être changée par trois écrans.
   Accroches : aucune. */
import { Store } from "./stockage.js";

/** Le fichier reglages/preferences.json : une section par module (liste complète : docs/reference/DONNEES.md § 2.1).
 *  Seules les sections lues par le cœur sont décrites ici ; les autres restent libres. maj.derniere : l'heure de la
 *  dernière recherche de mise à jour (Date.now()) ; maj.canal : ancien réglage, effacé à la lecture ; dock.atelier : 1
 *  quand l'Atelier a déjà rejoint les épinglés.
 *  @typedef {{derniereSauvegarde?: string, sauvegardeDocuments?: boolean, codeHash?: string,
 *    maj?: {auto?: boolean, essais?: boolean, adresse?: string, derniere?: number, annoncee?: string, canal?: string},
 *    liens?: {nom: string, url: string, barre?: boolean, dock?: boolean, ouverture?: string, icone?: string,
 *      couleur?: string, lettres?: string, micro?: boolean, papier?: boolean, fenetre?: boolean}[],
 *    liensV?: number, dock?: {epingles?: string[], atelier?: number}, [section: string]: *}} PreferencesDeLaClasse */
/** Les préférences de l'interface : lire(), ecrire({section: valeur}) ; une section par module (docs/reference/DONNEES.md § 2.1 bis). */
const Prefs = {
  /** Toutes les préférences, pour les lire. L'objet rendu est celui de Store : ne pas le modifier (build/donnees.mjs
   *  le refuse), écrire par Prefs.ecrire.
   *  @returns {PreferencesDeLaClasse} */
  lire() {
    return Store.get("prefs");
  },
  /** Écrit une ou plusieurs sections, en un seul enregistrement. Une valeur undefined retire la section.
   *  @param {Record<string, unknown>} sections { nom: valeur } ; les noms s'écrivent en clair (contrôlés par build/donnees.mjs) */
  ecrire(sections) {
    const prefs = Store.get("prefs");
    for (const [k, valeur] of Object.entries(sections)) {
      if (valeur === undefined) delete prefs[k];
      else prefs[k] = valeur;
    }
    Store.set("prefs", prefs);
  },
  /** Remet des sections telles qu'une visite guidée les avait trouvées (accompagnement/visites-guidees.js seulement) :
   *  la visite change le tableau, les rituels… pour les montrer, puis rend tout comme avant. Une copie est enregistrée.
   *  @param {Record<string, unknown>} sections { nom: valeur d'avant, ou undefined si la section n'existait pas } */
  retablir(sections) {
    const prefs = structuredClone(Store.get("prefs"));
    for (const [k, valeur] of Object.entries(sections)) {
      if (valeur === undefined) delete prefs[k];
      else prefs[k] = valeur;
    }
    Store.set("prefs", prefs);
  },
};

export { Prefs };
