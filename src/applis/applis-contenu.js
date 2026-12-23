/* Explorer, le contenu des onglets : ce que montre chaque onglet (applis, outils, sites, documents, marque-pages),
   la recherche et l'ouverture d'un document (partie de Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (dossier de la classe, lanceur, documents).
   Données : lit le dossier « documents » de la classe et les préférences ; n'écrit que prefs.applis par Applis.regler.
   Accroches : aucune.
   Pourquoi ainsi : Applis tient en plusieurs fichiers pour rester lisible ; ses membres s'appellent par « Applis.nom »
     ou « this », jamais par une importation de ce module (il se charge après applis.js). */
import { Applis, motsRecherche, rangRecherche } from "./applis.js";
import { DOSSIER_NOM, EDITION, ModeRemplacant } from "../coeur/edition.js";
import { iconeOutil } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { creerSite, iconeLien, modeLien, ouvrirLien } from "../coeur/liens-barre.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { EXT_IMG, EXT_PDF, Visionneuse } from "../documents/documents.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { BoiteOutils, Outils, OUTILS } from "../outils/outils.js";
import { EXT_LECT, Lecture } from "../tableaux/lecture.js";
import { Tableau } from "../tableaux/tableaux.js";

/** @typedef {import("./applis.js").ElementDExplorer} ElementDExplorer */
/** @typedef {import("./applis.js").OngletDExplorer} OngletDExplorer */
/** Un fichier ou un sous-dossier de « documents », sous son nom.
 *  @typedef {{nom: string, h: DossierDeLaClasse}} DossierNomme */
/** @typedef {{nom: string, h: FichierDeLaClasse}} FichierNomme */
/** @typedef {"tab" | "pdf" | "image" | "word" | "texte"} SorteDeDocument */
/** Ce qu'Explorer lit d'un outil-image de la liste de OutilsPerso.
 *  @typedef {{id: string, nom: string, desc?: string, icone: string}} OutilDeLaListe */
/** Le contenu des onglets, la recherche et l'ouverture des documents : la partie de Applis écrite ici.
 *  @typedef {{
 *    masquable(cle?: string): boolean, masquesDe(type: string): string[], masquer(cle: string | undefined, oui: boolean): void,
 *    elements(onglet: OngletDExplorer, tout?: boolean): Promise<ElementDExplorer[]>,
 *    chercher(texte: string, listeOnglets: OngletDExplorer[]): Promise<ElementDExplorer[]>,
 *    rang(element: ElementDExplorer, mots: string[]): number, elementsFonctions(): ElementDExplorer[],
 *    elementsApplis(tout?: boolean): Promise<ElementDExplorer[]>, applisSeules(tout?: boolean): Promise<ElementDExplorer[]>,
 *    elementsOutils(tout?: boolean): ElementDExplorer[], elementsSites(): ElementDExplorer[],
 *    elementsDocs(chemin: string[], prof?: number): Promise<ElementDExplorer[]>,
 *    contenuDuDossier(dossierDocs: DossierDeLaClasse): Promise<{dossiers: DossierNomme[], fichiers: FichierNomme[]}>,
 *    elementDossier(chemin: string[], x: DossierNomme): ElementDExplorer,
 *    sorteDoc(n: string): {sorte: SorteDeDocument, marque: MorceauHtml}, nomDoc(n: string): string,
 *    elementDoc(chemin: string[], x: FichierNomme, liste: FichierNomme[]): ElementDExplorer,
 *    ouvrirDoc(chemin: string[], n: string, h: FichierDeLaClasse, liste: FichierNomme[]): Promise<void>,
 *    ouvrirDocChemin(cheminTexte: string): Promise<unknown>,
 *  }} MembresDuContenu */

/* la sorte d'un document d'après son nom : tableau, PDF, image, Word, ou texte */
/** @param {string} nomDuFichier @returns {SorteDeDocument} */
function sorteDuDocument(nomDuFichier) {
  if (/\.tableau\.json$/i.test(nomDuFichier)) return "tab";
  if (EXT_PDF.test(nomDuFichier)) return "pdf";
  if (EXT_IMG.test(nomDuFichier)) return "image";
  return /\.docx$/i.test(nomDuFichier) ? "word" : "texte";
}

Applis.declarerPartie(
  /** @satisfies {MembresDuContenu & ThisType<import("./applis.js").Explorer>} */ ({
    /* ---------- contenu des onglets ---------- */
    /* masquer ou remontrer un outil (« o:… », « p:… ») ou une appli (« a:… ») : prefs.outilsMasques, prefs.applis.masquees */
    masquable(cle) {
      return /^[opa]:/.test(String(cle || ""));
    },
    masquesDe(type) {
      return type === "applis" ? this.config().masquees : Outils.masques();
    },
    /** Masque ou remontre un outil ou une appli (réglage gardé dans les préférences). */
    masquer(cle, oui) {
      const cleTexte = String(cle),
        id = cleTexte.startsWith("o:") || cleTexte.startsWith("a:") ? cleTexte.slice(2) : cleTexte; // les outils-images gardent leur « p: »
      if (cleTexte.startsWith("a:"))
        this.regler(x => {
          const ensemble = new Set(x.masquees || []);
          oui ? ensemble.add(id) : ensemble.delete(id);
          x.masquees = [...ensemble];
        });
      else Outils.masquerOutil(id, oui);
      BoiteOutils.rafraichir();
    },
    /** Les éléments d'un onglet : applis, outils, sites, documents ou dossier. */
    async elements(onglet, tout = false) {
      if (onglet.type === "marques") return this.elementsMarquePages();
      if (onglet.type === "applis") return this.elementsApplis(tout);
      if (onglet.type === "outils") return this.elementsOutils(tout);
      if (onglet.type === "sites") return this.elementsSites();
      if (onglet.type === "documents") return this.elementsDocs(this.chemin);
      if (onglet.type === "dossier")
        return this.elementsDocs([.../** @type {string[]} */ (onglet.chemin), ...this.chemin]);
      return [];
    },
    /** Cherche dans tous les onglets : les éléments dont les mots correspondent, les meilleurs d'abord (120 au plus). */
    async chercher(texte, listeOnglets) {
      const mots = motsRecherche(texte),
        out = [];
      for (const onglet of listeOnglets) {
        if (onglet.type === "marques") continue; // ses éléments sont déjà dans leurs onglets
        const chemin = onglet.type === "dossier" ? /** @type {string[]} */ (onglet.chemin) : [];
        // un dossier illisible ne donne aucun élément
        const trouves = await (
          onglet.type === "documents" || onglet.type === "dossier"
            ? this.elementsDocs(chemin, 3)
            : this.elements(onglet)
        ).catch(() => []);
        for (const element of trouves) {
          if (element.nouveau) continue;
          const rangTrouve = this.rang(element, mots);
          if (rangTrouve >= 0) out.push({ ...element, etiquette: onglet.nom, rang: rangTrouve });
        }
      }
      /* ce qui est trouvé dans le nom passe avant ce qui l'est seulement dans la description (tri stable : onglets, puis ordre alphabétique) */
      out.sort((premier, second) => premier.rang - second.rang);
      /* un même document trouvé dans « Documents » et dans un de ses dossiers n'apparaît qu'une fois */
      const vus = new Set();
      return out.filter(element => !element.cle || (vus.has(element.cle) ? false : vus.add(element.cle))).slice(0, 120);
    },
    /* la règle « mot par mot » est celle du moteur commun (accompagnement/recherche.js), partagé avec l'assistant */
    rang(element, mots) {
      return rangRecherche(element, mots);
    },
    /* les fonctions de Glacis (Élèves, Préparer, Résultats… : ce qui peut quitter le dock, coeur/lanceur.js) : rangées
     avec les applis depuis le 20 novembre 2026 (« on va simplifier » : plus d'onglet Fonctions) ; elles ne se masquent pas */
    elementsFonctions() {
      return Lanceur.fonctions().map(fonction => ({
        cle: fonction.cle,
        nom: fonction.nom,
        desc: fonction.desc,
        icone: /** @type {import("../coeur/lanceur.js").ElementDuDock} */ (Lanceur.element(fonction.cle)).tuile,
        ouvrir: () => this.fermer(() => fonction.ouvrir()),
      }));
    },
    async elementsApplis(tout = false) {
      return [...(await this.applisSeules(tout)), ...(tout ? [] : this.elementsFonctions())];
    },
    /** Les applis du dossier et les applis intégrées, sous forme d'éléments à afficher (les masquées seulement si «
     *  tout »). */
    async applisSeules(tout = false) {
      const masquees = this.config().masquees;
      return (await this.lireApplis())
        .filter(appli => tout || !masquees.includes(appli.id))
        .map(appli => ({
          cle: "a:" + appli.id,
          nom: appli.nom,
          desc: appli.description || "Appli",
          icone: this.iconeAppli(appli),
          masque: masquees.includes(appli.id),
          etiquette: this.scenes.some(scene => scene.appli.id === appli.id) ? "Ouverte" : "",
          /** Dessine l'icône de l'appli : son image si elle en a une. */
          vignette: async (/** @type {HTMLElement} */ zoneIcone) => {
            const adresse = await this.imageAppli(appli);
            if (adresse && zoneIcone?.isConnected)
              $(".vignetteAppli", zoneIcone)?.replaceWith(
                el("span", { class: "vignetteAppli explorerImage" }, html`<img src="${adresse}" alt="">`)
              );
          },
          ouvrir: (/** @type {?HTMLElement | undefined} */ tuile) => this.lancer(appli, tuile),
        }));
    },
    /** Les outils (et les outils-images) sous forme d'éléments à afficher, puis « Nouvel outil ». */
    elementsOutils(tout = false) {
      const masques = Outils.masques(),
        quitter = (/** @type {() => unknown} */ suite) => () => this.fermer(suite);
      /** @type {ElementDExplorer[]} */
      const elements = [
        ...OUTILS.filter(outil => tout || !masques.includes(outil.id)).map(outil => ({
          cle: "o:" + outil.id,
          nom: outil.nom,
          desc: outil.desc,
          icone: iconeOutil(outil.id, outil.icone),
          masque: masques.includes(outil.id),
          ouvrir: quitter(() => outil.ouvrir()),
        })),
        .../** @type {OutilDeLaListe[]} */ (OutilsPerso.liste())
          .filter(outil => tout || !masques.includes("p:" + outil.id))
          .map(outil => ({
            cle: "p:" + outil.id,
            nom: outil.nom,
            desc: outil.desc || "Image",
            icone: iconeOutil("p:" + outil.id, outil.icone),
            masque: masques.includes("p:" + outil.id),
            ouvrir: quitter(() => OutilsPerso.ouvrir(outil.id)),
          })),
      ];
      /* « Nouvel outil » (une image à montrer) : la boîte à outils et Explorer le proposent (pas en remplacement) */
      if (EDITION !== "remplacant" && !ModeRemplacant.actif())
        elements.push({
          nouveau: true,
          nom: "Nouvel outil",
          desc: "Créer un outil à partir d'une image (affiche, carte, modèle…)",
          icone: html`<span class="vignetteAppli explorerNouveau">${svg("ajouter")}</span>`,
          ouvrir: () => this.fermer(() => OutilsPerso.editer(null)),
        });
      return elements;
    },
    /* les sites enregistrés (gardés dans le dock par « s:adresse »), puis « Nouveau site » (14 novembre 2026 ; pas en remplacement) */
    elementsSites() {
      /** @type {ElementDExplorer[]} */
      const sites = (Prefs.lire().liens || [])
        .filter(lien => lien?.url)
        .map(lien => ({
          cle: "s:" + lien.url,
          nom: lien.nom || lien.url,
          desc: lien.url + (modeLien(lien) === "navigateur" ? " · s'ouvre dans le navigateur" : ""),
          icone: html`<span class="vignetteAppli iconeDeSite${lien.couleur ? " plein" : ""}">${iconeLien(lien, "iconeSvg iconeLienSiteInternet")}</span>`,
          ouvrir: () => this.fermer(() => ouvrirLien(lien)),
        }));
      if (EDITION !== "remplacant" && !ModeRemplacant.actif())
        sites.push({
          nouveau: true,
          nom: "Nouveau site",
          desc: "Enregistrer un site : son adresse, son nom, et où il s'ouvre (le navigateur par défaut)",
          icone: html`<span class="vignetteAppli explorerNouveau">${svg("ajouter")}</span>`,
          ouvrir: async () => {
            if (await creerSite()) this.rendre();
          },
        });
      return sites;
    },
    /* documents d'un dossier de « documents » ; prof > 0 : aussi ceux des sous-dossiers (recherche) */
    async elementsDocs(chemin, prof = 0) {
      if (!Store.dir) return [];
      let dossierDocs;
      try {
        dossierDocs = await Store.sousDossier(["documents", ...chemin], false);
      } catch {
        return [];
      }
      const { dossiers, fichiers } = await this.contenuDuDossier(dossierDocs);
      const liste = fichiers.filter(
        fichier => !/\.tableau\.json$/i.test(fichier.nom) && !/\.(odt|txt|md)$/i.test(fichier.nom)
      );
      const out = [];
      if (!prof) for (const dossier of dossiers) out.push(this.elementDossier(chemin, dossier));
      for (const fichier of fichiers) out.push(this.elementDoc(chemin, fichier, liste));
      if (prof > 0)
        for (const dossier of dossiers) out.push(...(await this.elementsDocs([...chemin, dossier.nom], prof - 1)));
      return out;
    },
    /* les sous-dossiers et les documents que montre Explorer (images, PDF, textes à lire, tableaux), chacun par nom */
    async contenuDuDossier(dossierDocs) {
      const dossiers = [],
        fichiers = [];
      for await (const [nom, poignee] of dossierDocs.entries()) {
        if (nom.startsWith(".")) continue;
        if (poignee.kind === "directory") dossiers.push({ nom, h: poignee });
        else if (EXT_IMG.test(nom) || EXT_PDF.test(nom) || EXT_LECT.test(nom) || /\.tableau\.json$/i.test(nom))
          fichiers.push({ nom, h: poignee });
      }
      const tri = (/** @type {{nom: string}} */ premier, /** @type {{nom: string}} */ second) =>
        premier.nom.localeCompare(second.nom, "fr", { numeric: true });
      dossiers.sort(tri);
      fichiers.sort(tri);
      return { dossiers, fichiers };
    },
    /* la tuile d'un sous-dossier : un clic l'ouvre, les tuiles glissent vers la gauche */
    elementDossier(chemin, x) {
      return {
        cle: "d:" + [...chemin, x.nom].join("/"),
        nom: x.nom,
        desc: "Dossier",
        icone: html`<span class="vignetteAppli explorerDossier">${svg("dossier")}</span>`,
        ouvrir: () => {
          this.chemin.push(x.nom);
          this.rendre().then(() => this.animerTuiles(0, 1));
        },
      };
    },
    /* la sorte d'un document et la marque de sa tuile (Explorer et dock) */
    sorteDoc(n) {
      const sorte = sorteDuDocument(n);
      return {
        sorte,
        marque: {
          tab: svg("tableau"),
          pdf: html`<b>PDF</b>`,
          image: svg("image"),
          word: html`<b>W</b>`,
          texte: html`<b>${(n.match(/\.([a-z0-9]+)$/i)?.[1] || "txt").toUpperCase()}</b>`,
        }[sorte],
      };
    },
    nomDoc(n) {
      return n.replace(/\.tableau\.json$/i, "").replace(/\.[^.]+$/, "");
    },
    /* un document se garde dans le dock sous la clé « e:chemin/nom » (chemin depuis « documents » ; 14 novembre 2026) */
    elementDoc(chemin, x, liste) {
      const n = x.nom,
        { sorte, marque } = this.sorteDoc(n);
      return {
        cle: "e:" + [...chemin, n].join("/"),
        nom: this.nomDoc(n),
        desc: [...chemin, n].join(" › "),
        icone: html`<span class="vignetteAppli explorerDocument ${sorte}">${marque}</span>`,
        vignette:
          sorte === "image"
            ? async (/** @type {HTMLElement} */ zoneIcone) => {
                // photo illisible : la vignette reste
                const adresse = await x.h.getFile().then(URL.createObjectURL, () => null);
                if (!adresse) return;
                this.urls.push(adresse);
                const vignette = zoneIcone?.isConnected ? $(".vignetteAppli", zoneIcone) : null;
                if (vignette)
                  vignette.outerHTML = html`<span class="vignetteAppli explorerImage explorerPhoto"><img src="${adresse}" alt=""></span>`;
              }
            : null,
        ouvrir: () => this.fermer(() => this.ouvrirDoc(chemin, n, x.h, liste)),
      };
    },
    /* ouvrir un document : un tableau enregistré revient au tableau, un texte dans Lecture, le reste dans la visionneuse */
    async ouvrirDoc(chemin, n, h, liste) {
      try {
        if (/\.tableau\.json$/i.test(n)) {
          Tableau.restaurer(JSON.parse(await (await h.getFile()).text()));
          return;
        }
        if (/\.(odt|txt|md)$/i.test(n)) {
          Lecture.ouvrirDoc([...chemin], n);
          return;
        }
        Visionneuse.retablir({ dossier: [...chemin] });
        Visionneuse.ouvrirFichier(await h.getFile(), liste, n);
      } catch (e) {
        toast("Impossible d'ouvrir ce document : " + esc(/** @type {Error} */ (e).message), "warn");
      }
    },
    /* depuis le dock : retrouver le fichier par son chemin (il a pu être déplacé ou supprimé) */
    async ouvrirDocChemin(cheminTexte) {
      const parts = String(cheminTexte).split("/").filter(Boolean),
        n = /** @type {string} */ (parts.pop());
      if (!Store.dir) return toast("Le dossier « " + DOSSIER_NOM + " » n'est pas connecté.", "warn");
      let dossierDocs, h;
      try {
        dossierDocs = await Store.sousDossier(["documents", ...parts], false);
        h = await dossierDocs.getFileHandle(n);
      } catch (e) {
        return toast(
          `« ${esc(this.nomDoc(n || ""))} » n'est plus dans documents${parts.length ? " › " + esc(parts.join(" › ")) : ""} : clic droit sur sa tuile pour la retirer du dock.`,
          "warn"
        );
      }
      const liste = [];
      try {
        for await (const [nom, entree] of dossierDocs.entries())
          if (
            entree.kind === "file" &&
            !nom.startsWith(".") &&
            (EXT_IMG.test(nom) || EXT_PDF.test(nom) || /\.docx$/i.test(nom))
          )
            liste.push({ nom, h: entree });
      } catch (e) {
        JournalErreurs.rattrapee(e, "Applis.ouvrirDocChemin");
      }
      liste.sort((premier, second) => premier.nom.localeCompare(second.nom, "fr", { numeric: true }));
      return this.ouvrirDoc(parts, n, h, liste);
    },
  })
);
