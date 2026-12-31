/* Explorer, ajout d'une appli : copie une appli reçue (un dossier ou une page HTML) dans le dossier de la classe (partie de
     Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (DialogueProtege, Store, nomDeFichierSur).
   Données : écrit « Applis/<appli>/ » dans le dossier de la classe ; n'y remplace jamais « donnees » ; note dans la fiche
     « appli.json » si l'enseignant permet Internet (« "internet": true », docs/APPLIS.md § 2.4).
   Accroches : les boutons « Ajouter une appli » et « Ajouter une page HTML » des réglages d'Explorer (applis-reglages.js)
     appellent Applis.importer.
   Pourquoi ainsi : l'appli peut enregistrer ce que les élèves y font, donc la fenêtre d'ajout rappelle de n'ajouter que des
     applis dont on connaît l'auteur. C'est la réponse de l'enseignant qui ouvre Internet, jamais la fiche reçue : l'application
     (src-tauri/src/lib.rs, servir_appli) ne lit que ce que cette fenêtre a écrit. */
import { Applis } from "./applis.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { toast } from "../coeur/messages.js";
import { nomDeFichierSur } from "../coeur/noms-de-fichiers.js";
import { elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";

/** Un fichier à copier et son chemin dans l'appli, en morceaux.
 *  @typedef {{fichier: File, parts: string[]}} FichierDAppli */
/** Pourquoi un import est refusé : le message, sa sorte et, au besoin, sa durée à l'écran.
 *  @typedef {[string, string, number?]} RefusDImport */
/** Ce qu'il faut copier dans « Applis » : le nom de l'appli et ses fichiers, ou le refus.
 *  @typedef {{nom: string, liste: FichierDAppli[], refus?: undefined}
 *    | {refus: RefusDImport, nom?: undefined, liste?: undefined}} ImportDAppli */
/** L'ajout d'une appli reçue : la partie de Applis écrite ici.
 *  @typedef {{
 *    nomSur(n: string): string, estDansLesDonnees(morceaux: string[]): boolean,
 *    fichiersAImporter(fichiers: File[], dossier: boolean): ImportDAppli,
 *    confirmerLAjout(nom: string, existe: boolean, sites: string[]): Promise<?{internet: boolean}>,
 *    copierLesFichiers(dossierAppli: DossierDeLaClasse, liste: FichierDAppli[]): Promise<void>,
 *    importer(fichiers: File[], dossier: boolean): Promise<unknown>,
 *  }} MembresDeLAjout */

/** Au-delà, un fichier de l'appli est une donnée ou une bibliothèque : ses adresses ne sont pas cherchées. */
const TAILLE_LUE_AU_PLUS = 5_000_000;

/** Les sites dont parlent les pages et les scripts d'une appli (« cdn.exemple.org »), sans doublon : le signe qu'elle a
 *  peut-être besoin d'Internet. « www.w3.org » nomme des formats (SVG, XHTML), aucune page n'y va.
 *  @param {FichierDAppli[]} liste @returns {Promise<string[]>} */
async function sitesCitesParLAppli(liste) {
  /** @type {Set<string>} */
  const sites = new Set();
  for (const { fichier, parts } of liste) {
    if (!/\.(html?|m?js|css)$/i.test(parts.at(-1) ?? "") || fichier.size > TAILLE_LUE_AU_PLUS) continue;
    for (const [, site] of (await fichier.text()).matchAll(/\b(?:https|wss):\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi))
      sites.add(site.toLowerCase());
  }
  sites.delete("www.w3.org");
  return [...sites];
}

/** Le contenu de la fenêtre d'ajout : ce qui va être copié, le rappel sur l'auteur et, si l'appli cite des sites, la case
 *  qui lui permet Internet (vide au départ).
 *  @param {string} nom @param {boolean} existe @param {string[]} sites */
function fenetreDAjoutHtml(nom, existe, sites) {
  const remplacement = existe
    ? html`<p>Cette appli existe déjà : ses fichiers seront remplacés, ses données sont conservées.</p>`
    : "";
  const cites = sites.slice(0, 3).join(", ") + (sites.length > 3 ? "…" : "");
  const caseInternet = sites.length
    ? html`<label class="caseACocher"><input type="checkbox" id="explorerAjoutInternet"> Lui permettre Internet</label>
        <p class="small">Ses pages citent : ${cites}. Sans Internet, une partie de l'appli peut manquer. Avec Internet, elle
        peut envoyer au dehors ce que les élèves y écrivent.</p>`
    : "";
  return html`<h3>${existe ? "Remplacer" : "Ajouter"} l'appli « ${nom} » ?</h3>${remplacement}
    <p>N'ajoutez que des applis dont vous connaissez l'auteur.</p>${caseInternet}
    <div class="boutonsDialogue"><button type="button" class="btn" data-annuler>Annuler</button><button type="button"
      class="btn actionPrincipale" data-ok>${existe ? "Remplacer" : "Ajouter"}</button></div>`;
}

/** Note dans la fiche de l'appli copiée si elle a droit à Internet : la réponse de l'enseignant remplace ce que disait la
 *  fiche reçue. Une fiche absente ou illisible n'est créée que pour permettre.
 *  @param {DossierDeLaClasse} dossierAppli @param {boolean} internet */
async function noterInternet(dossierAppli, internet) {
  /** @type {Record<string, unknown>} */
  let fiche = {};
  try {
    fiche = JSON.parse(await (await (await dossierAppli.getFileHandle("appli.json")).getFile()).text()) || {};
  } catch {
    // pas de fiche, ou illisible : l'application la lit comme une fiche vide, donc sans Internet
  }
  if ((fiche.internet === true) === internet) return;
  const { internet: _dite, ...reste } = fiche;
  const ecriture = await (await dossierAppli.getFileHandle("appli.json", { create: true })).createWritable();
  await ecriture.write(JSON.stringify(internet ? { ...reste, internet } : reste, null, 2));
  await ecriture.close();
}

Applis.declarerPartie(
  /** @satisfies {MembresDeLAjout & ThisType<import("./applis.js").Explorer>} */ ({
    /** Un nom de fichier ou de dossier sûr : sans caractères interdits, 80 caractères au plus, « appli » par défaut. */
    nomSur(n) {
      return (
        nomDeFichierSur(n, "appli")
          .replace(/^[.\s]+|[.\s]+$/g, "")
          .slice(0, 80) || "appli"
      );
    },
    /** Un fichier du dossier « donnees » de l'appli copiée : il ne remplace jamais celles de la classe. « Donnees » compte
     *  aussi : c'est le même dossier sous Windows et Mac. @param {string[]} morceaux son chemin dans l'appli */
    estDansLesDonnees(morceaux) {
      return morceaux.length > 1 && this.nomSur(morceaux[0]).toLowerCase() === "donnees";
    },
    /* ce qu'il faut copier : le nom de l'appli et ses fichiers (leur chemin en morceaux), ou le refus (le message à montrer) */
    fichiersAImporter(fichiers, dossier) {
      if (!dossier) {
        const nom = this.nomSur(fichiers[0].name.replace(/\.html?$/i, ""));
        return { nom, liste: [{ fichier: fichiers[0], parts: [this.nomSur(fichiers[0].name)] }] };
      }
      const nom = this.nomSur(fichiers[0].webkitRelativePath.split("/")[0]);
      const liste = fichiers
        .map(
          /** @param {File} fichier */ fichier => ({
            fichier: fichier,
            parts: fichier.webkitRelativePath.split("/").slice(1),
          })
        )
        .filter(
          /** @param {{parts: string[]}} fichier */ fichier =>
            fichier.parts.length &&
            !fichier.parts.some(/** @param {string} morceau */ morceau => morceau.startsWith(".")) &&
            !this.estDansLesDonnees(fichier.parts)
        );
      if (
        !liste.some(/** @param {{parts: string[]}} fichier */ fichier => /\.html?$/i.test(fichier.parts.at(-1) ?? ""))
      )
        return {
          refus: /** @type {RefusDImport} */ ([
            "Ce dossier ne contient aucune page HTML : ce n'est pas une appli.",
            "warn",
            7000,
          ]),
        };
      if (liste.length > 2000)
        return {
          refus: /** @type {RefusDImport} */ (["Ce dossier contient trop de fichiers (2000 au plus).", "warn"]),
        };
      return { nom, liste };
    },
    /* écrit chaque fichier dans le dossier de l'appli, sous-dossiers compris */
    async copierLesFichiers(dossierAppli, liste) {
      for (const { fichier: fichier, parts } of liste) {
        let x = dossierAppli;
        for (const morceau of parts.slice(0, -1))
          x = await x.getDirectoryHandle(this.nomSur(morceau), { create: true });
        const h = await x.getFileHandle(this.nomSur(/** @type {string} */ (parts.at(-1))), { create: true }),
          w = await h.createWritable();
        await w.write(fichier);
        await w.close();
      }
    },
    /** Demande avant d'ajouter une appli, avec le rappel sur son auteur ; rend la réponse sur Internet, ou null si l'on
     *  renonce. */
    confirmerLAjout(nom, existe, sites) {
      return DialogueProtege.ouvrir(fenetreDAjoutHtml(nom, existe, sites), (dialogue, fermer) => {
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        elementExige("[data-ok]", dialogue).onclick = () => {
          const caseInternet = /** @type {?HTMLInputElement} */ (dialogue.querySelector("#explorerAjoutInternet"));
          fermer({ internet: !!caseInternet?.checked });
        };
        setTimeout(() => elementExige("[data-ok]", dialogue).focus(), 30);
      });
    },
    /* copie dans « Applis » : un dossier entier (sélecteur de dossier) ou une page HTML (rangée dans un dossier à son nom) */
    async importer(fichiers, dossier) {
      if (!fichiers.length || !Store.dir) return;
      const { nom, liste, refus } = this.fichiersAImporter(fichiers, dossier);
      if (refus) return toast(...refus);
      const racine = await Store.sousDossier(["Applis"], true);
      let existe = false;
      try {
        await racine.getDirectoryHandle(nom);
        existe = true;
      } catch {
        // dossier absent : le nom est libre
      }
      const reponse = await this.confirmerLAjout(nom, existe, await sitesCitesParLAppli(liste));
      if (!reponse) return;
      try {
        const dossierAppli = await racine.getDirectoryHandle(nom, { create: true });
        await this.copierLesFichiers(dossierAppli, liste);
        await noterInternet(dossierAppli, reponse.internet);
        const pluriel = liste.length > 1 ? "s" : "";
        toast(`Appli « ${nom} » ajoutée (${liste.length} fichier${pluriel}).`);
      } catch (e) {
        toast("Ajout impossible : " + /** @type {Error} */ (e).message, "warn");
      }
      if (this.reglage) this.rendre();
    },
  })
);
