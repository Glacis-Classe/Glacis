/* L'application de bureau (tauri/src-tauri), jouée en mémoire, pour les épreuves qui changent de dossier : elle retient le dossier dès
   qu'il est choisi, et ne lit plus que celui-là, même si la page se ferme aussitôt.

   - installerLApplication(dossiers) : la page tourne dans l'application, et ces dossiers sont sur le disque (chemin → dossier en
     mémoire) ; rend l'application : .retenu, le chemin qu'elle retient ; .choix, les dossiers que l'enseignant choisira, l'un
     après l'autre (null : il referme la fenêtre) ;
   - retirerLApplication() : la page revient dans un navigateur. */
import "./base-en-memoire.mjs";
import "./dossier-en-memoire.mjs";
import { AppliBureau } from "../../src/coeur/appli-bureau.js";

/** Ce que l'application répond à chaque commande. @param {{retenu: string, choix: Array<string|null>}} application
 *  @param {Record<string, object>} dossiers */
function commandes(application, dossiers) {
  /** L'entrée de ce chemin, seulement dans le dossier retenu ; null si elle n'existe pas. @param {string} chemin */
  const trouver = chemin => {
    if (!(chemin + "/").startsWith(application.retenu + "/")) throw "chemin refusé : hors du dossier « Glacis »";
    const noms = chemin.slice(application.retenu.length + 1).split("/");
    return noms
      .filter(Boolean)
      .reduce((entree, nom) => entree?.contenu?.get(nom) ?? null, dossiers[application.retenu]);
  };
  /** Le dossier qui contient ce chemin, et son dernier nom. @param {string} chemin */
  const parent = chemin => [trouver(chemin.slice(0, chemin.lastIndexOf("/"))), chemin.split("/").pop()];
  return {
    /** La fenêtre du système : le dossier choisi est retenu aussitôt. */
    choisir_dossier() {
      const choisi = application.choix.shift() ?? null;
      if (choisi) application.retenu = choisi;
      return choisi;
    },
    dossier_retenu: () => application.retenu || null,
    /** Ce qui se trouve à ce chemin. */
    async infos({ chemin }) {
      const entree = trouver(chemin);
      if (!entree || entree.kind === "directory") return entree && { dossier: true, taille: 0, modif: 1 };
      const { size, lastModified } = await entree.getFile();
      return { dossier: false, taille: size, modif: lastModified };
    },
    lister: ({ chemin }) =>
      [...trouver(chemin).contenu].map(([nom, { kind }]) => ({ nom, dossier: kind === "directory" })),
    lire: async ({ chemin }) => (await trouver(chemin).getFile()).arrayBuffer(),
    async creer_dossier({ chemin }) {
      const [dossier, nom] = parent(chemin);
      await dossier.getDirectoryHandle(nom, { create: true });
    },
    /** Remplace le contenu d'un fichier ; le chemin voyage dans l'en-tête. */
    async ecrire(octets, { headers }) {
      const [dossier, nom] = parent(decodeURIComponent(headers.chemin)),
        ecriture = await (await dossier.getFileHandle(nom, { create: true })).createWritable();
      await ecriture.write(octets);
      await ecriture.close();
    },
    async supprimer({ chemin }) {
      const [dossier, nom] = parent(chemin);
      await dossier.removeEntry(nom);
    },
  };
}

/** La page tourne dans l'application. @param {Record<string, object>} dossiers */
function installerLApplication(dossiers) {
  const application = { retenu: "", choix: /** @type {Array<string|null>} */ ([]) },
    reponses = commandes(application, dossiers);
  window.__TAURI__ = { core: { invoke: async (commande, donnees, options) => reponses[commande](donnees, options) } };
  AppliBureau.actif = true;
  return application;
}
/** La page tourne de nouveau dans un navigateur. */
function retirerLApplication() {
  delete window.__TAURI__;
  AppliBureau.actif = false;
}

export { installerLApplication, retirerLApplication };
