/* Explorer, réglages : onglets, dossiers de documents et applis de l'enseignant, protégés par le code (partie de Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (AppliBureau, Code, Dialogue, Store).
   Données : lit les préférences « applis » (Applis.config) et les écrit par Applis.regler ; importe une appli posée à la main en
     la copiant dans le dossier « Applis » du dossier de la classe (Applis.importer).
   Accroches : le rouage d'Explorer appelle Applis.basculerReglages, qui demande le code (Code.exiger) avant d'ouvrir.
   Pourquoi ainsi : les réglages se montrent à la place de la grille, dans le même panneau (tant que Applis.reglage n'est
     pas nul, Applis.rendre appelle rendreReglages) ; les réglages sont protégés par le code, comme ceux de Glacis. */
import { Applis } from "./applis.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { Code } from "../coeur/code-protection.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { nomDeFichierSur } from "../coeur/noms-de-fichiers.js";
import { elementExige, esc, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";

/** @typedef {import("./applis-lancement.js").Appli} Appli */
/** @typedef {import("./applis-panneau.js").DossierEnOnglet} DossierEnOnglet */
/** Pourquoi un import est refusé : le message, sa sorte et, au besoin, sa durée à l'écran.
 *  @typedef {[string, string, number?]} RefusDImport */
/** Ce qu'il faut copier dans « Applis » : le nom de l'appli et ses fichiers (leur chemin en morceaux), ou le refus.
 *  @typedef {{nom: string, liste: {fichier: File, parts: string[]}[], refus?: undefined}
 *    | {refus: RefusDImport, nom?: undefined, liste?: undefined}} ImportDAppli */
/** Les réglages d'Explorer (onglets, dossiers, applis) et l'ajout d'une appli : la partie de Applis écrite ici.
 *  @typedef {{
 *    basculerReglages(): Promise<unknown>, rendreReglages(corps: HTMLElement): Promise<void>,
 *    brancherReglages(corps: HTMLElement): void, rendreChoixDossier(corps: HTMLElement): Promise<void>,
 *    nomSur(n: string): string, fichiersAImporter(fichiers: File[], dossier: boolean): ImportDAppli,
 *    copierLesFichiers(dossierAppli: DossierDeLaClasse, liste: {fichier: File, parts: string[]}[]): Promise<void>,
 *    importer(fichiers: File[], dossier: boolean): Promise<unknown>,
 *  }} MembresDesReglages */

/** Les éléments d'une partie de la page qui répondent au sélecteur, vus comme des éléments HTML (pour poser leurs écouteurs).
 *  @param {ParentNode} racine @param {string} selecteur @returns {NodeListOf<HTMLElement>} */
const elementsDe = (racine, selecteur) => /** @type {NodeListOf<HTMLElement>} */ (racine.querySelectorAll(selecteur));
/* une ligne des réglages : un nom (et son aide), puis l'interrupteur */
/** @param {MorceauHtml} attribut @param {boolean} allume @param {string | MorceauHtml} nom @param {string} [aide] */
function pastilleHtml(attribut, allume, nom, aide = "") {
  const aideHtml = aide ? html`<span class="small">${aide}</span>` : "";
  return html`<label class="explorerLigne"><span class="explorerLigneTexte"><b>${nom}</b>${aideHtml}</span><input type="checkbox"
    class="explorerInterrupteur" ${attribut}${allume ? html` checked` : ""}></label>`;
}
/* un dossier de documents en onglet : son chemin, avancer, retirer, l'interrupteur */
/** @param {{nom: string, chemin: string[], actif?: boolean}} dossier @param {number} i */
function ligneDeDossierHtml(dossier, i) {
  const chemin = html`<span class="small">documents › ${dossier.chemin.join(" › ")}</span>`;
  return html`<div class="explorerLigne"><span class="explorerLigneTexte"><b>${svg("dossier")} ${dossier.nom}</b>${chemin}</span>
          <button type="button" class="btn explorerPetitBouton" data-haut="${i}" title="Avancer cet onglet"
            aria-label="Avancer l'onglet ${dossier.nom}"${i ? "" : html` disabled`}>${svg("precedent")}</button>
          <button type="button" class="btn explorerPetitBouton" data-ret="${i}"
            title="Retirer cet onglet (le dossier n'est pas supprimé)" aria-label="Retirer l'onglet ${dossier.nom}">${svg("corbeille")}</button>
          <input type="checkbox" class="explorerInterrupteur" data-dos="${i}" aria-label="Afficher l'onglet ${dossier.nom}"${dossier.actif ? html` checked` : ""}></div>`;
}
/* d'où vient une appli : livrée avec Glacis, ou rangée dans « Applis » (son dossier, ou sa page) */
/** @param {Appli} appli */
function origineDeLAppli(appli) {
  if (appli.integree) return "Livrée avec Glacis";
  return "Applis › " + (appli.dossier ? appli.dossier : appli.entree);
}
/* les réglages, section « Applis » : une ligne par appli, puis (dans l'application) ajouter une appli ou une page */
/** @param {Appli[]} applis @param {string[]} masquees */
function sectionDesApplisHtml(applis, masquees) {
  const desactive = Store.dir ? "" : html` disabled`;
  // une ligne par appli : allumée si elle n'est pas masquée, avec son origine
  const ligne = /** @param {Appli} appli */ appli =>
    pastilleHtml(html`data-app="${appli.id}"`, !masquees.includes(appli.id), appli.nom, origineDeLAppli(appli));
  const explication =
    `Les applis livrées avec Glacis${AppliBureau.actif ? ", et celles posées dans « Glacis/Applis »" : ""}. ` +
    "Une appli éteinte n'est que masquée ; ses données sont dans « Applis/<appli>/donnees » du dossier de la classe.";
  return html`<section><h4>Applis</h4><p class="small">${explication}</p>
        <div class="explorerLignes">${applis.length ? applis.map(ligne) : html`<p class="small">Aucune appli.</p>`}</div>
        <div class="appliAjustementsBureau"${AppliBureau.actif ? "" : html` hidden`}><button type="button"
          class="btn" id="explorerAjouterAppli"${desactive}>${svg("dossier")} Ajouter une appli (dossier)…</button>
          <button type="button" class="btn" id="explorerAjouterPageHtml"${desactive}>${svg("fichier")} Ajouter une page HTML…</button></div>
        <input type="file" id="explorerChampDossier" class="hidden" webkitdirectory multiple><input type="file" id="explorerChampPageHtml" class="hidden" accept=".html,.htm,text/html"></section>`;
}

Applis.declarerPartie(
  /** @satisfies {MembresDesReglages & ThisType<import("./applis.js").Explorer>} */ ({
    /* ---------- réglages du panneau : onglets, dossiers de documents, applis (protégés par le code) ---------- */
    async basculerReglages() {
      if (this.reglage) {
        this.reglage = null;
        return this.rendre().then(() => this.animerTuiles());
      }
      if (!(await Code.exiger("Réglages d'Explorer"))) return;
      this.reglage = { choix: null };
      this.rendre();
    },
    /** Dessine les réglages d'Explorer : onglets, dossiers de documents, applis visibles, ajout d'applis. */
    async rendreReglages(corps) {
      elementExige("#appliOnglets").innerHTML =
        html`<span class="explorerOngletTitre">${svg("rouage")} Réglages d'Explorer</span>`;
      if (/** @type {{choix: ?(string[])}} */ (this.reglage).choix) return this.rendreChoixDossier(corps);
      const configuration = this.config(),
        applis = await this.lireApplis();
      // la ligne d'un onglet de base : son interrupteur, son icône et son nom
      const ongletDeBase =
        /** @param {import("./applis.js").OngletDExplorer & {actif: boolean}} ongletBase */ ongletBase =>
          pastilleHtml(
            html`data-base="${ongletBase.id}"`,
            ongletBase.actif,
            html`${svg(ongletBase.icone)} ${ongletBase.nom}`
          );
      const explication =
        "Les onglets allumés apparaissent en haut du panneau. On peut éteindre « Documents » et ne garder que quelques-uns de ses dossiers.";
      const dossiersHtml = configuration.dossiers.length
        ? configuration.dossiers.map(ligneDeDossierHtml)
        : html`<p class="small">Aucun dossier choisi.</p>`;
      const ongletsHtml = configuration.base.map(ongletDeBase);
      corps.innerHTML = html`<div class="explorerReglages">
      <section><h4>Onglets</h4><p class="small">${explication}</p>
        <div class="explorerLignes">${ongletsHtml}</div></section>
      <section><h4>Dossiers de documents en onglets</h4>
        <div class="explorerLignes">${dossiersHtml}</div>
        <button type="button" class="btn" id="explorerAjouterDossier"${Store.dir ? "" : html` disabled`}>${svg("ajouter")} Ajouter un dossier…</button></section>
      ${sectionDesApplisHtml(applis, configuration.masquees)}
      <div class="boutonsDialogue"><button type="button" class="btn actionPrincipale" id="explorerReglagesTermine">Terminé</button></div></div>`;
      this.brancherReglages(corps);
    },
    /** Branche les réglages d'Explorer : chaque case enregistre son réglage dès qu'on la touche, les boutons ajoutent un dossier
     *  ou une appli. */
    brancherReglages(corps) {
      // chaque case enregistre son réglage dès qu'on la touche (this.regler) ; « Terminé » ne fait que revenir à la grille
      elementsDe(corps, "[data-base]").forEach(
        element =>
          (element.onchange = () =>
            this.regler(reglages => {
              (reglages.base ||= {})[element.dataset.base ?? ""] = /** @type {boolean} */ (element.checked);
            }))
      );
      elementsDe(corps, "[data-dos]").forEach(
        element =>
          (element.onchange = () =>
            this.regler(reglages => {
              /** @type {DossierEnOnglet[]} */ (reglages.dossiers)[+(element.dataset.dos ?? 0)].actif = element.checked;
            }))
      );
      elementsDe(corps, "[data-ret]").forEach(
        element =>
          (element.onclick = () => {
            this.regler(reglages =>
              /** @type {DossierEnOnglet[]} */ (reglages.dossiers).splice(+(element.dataset.ret ?? 0), 1)
            );
            this.rendre();
          })
      );
      elementsDe(corps, "[data-haut]").forEach(
        element =>
          (element.onclick = () => {
            const i = +(element.dataset.haut ?? 0);
            this.regler(reglages =>
              /** @type {DossierEnOnglet[]} */ (reglages.dossiers).splice(
                i - 1,
                0,
                /** @type {DossierEnOnglet[]} */ (reglages.dossiers).splice(i, 1)[0]
              )
            );
            this.rendre();
          })
      );
      elementsDe(corps, "[data-app]").forEach(
        element =>
          (element.onchange = () =>
            this.regler(reglages => {
              const ensemble = new Set(reglages.masquees || []);
              element.checked ? ensemble.delete(element.dataset.app ?? "") : ensemble.add(element.dataset.app ?? "");
              reglages.masquees = [...ensemble];
            }))
      );
      elementExige("#explorerAjouterDossier", corps).onclick = () => {
        /** @type {{choix: ?(string[])}} */ (this.reglage).choix = [];
        this.rendre();
      };
      elementExige("#explorerAjouterAppli", corps).onclick = () => elementExige("#explorerChampDossier", corps).click();
      elementExige("#explorerAjouterPageHtml", corps).onclick = () =>
        elementExige("#explorerChampPageHtml", corps).click();
      elementExige("#explorerChampDossier", corps).onchange = /** @param {Event} evenement */ evenement =>
        this.importer([.../** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)], true);
      elementExige("#explorerChampPageHtml", corps).onchange = /** @param {Event} evenement */ evenement =>
        this.importer([.../** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)], false);
      elementExige("#explorerReglagesTermine", corps).onclick = () => this.basculerReglages();
    },
    /* choisir un dossier de « documents » (trois niveaux au plus) */
    async rendreChoixDossier(corps) {
      // lister les sous-dossiers du niveau courant ; un dossier absent ou illisible donne une liste vide
      const chemin = /** @type {string[]} */ (/** @type {{choix: ?(string[])}} */ (this.reglage).choix);
      /** @type {string[]} */
      const dossiers = [];
      try {
        const dossierDocs = await Store.sousDossier(["documents", ...chemin], false);
        for await (const [nom, entree] of dossierDocs.entries())
          if (entree.kind === "directory" && !nom.startsWith(".")) dossiers.push(nom);
      } catch {
        // dossier absent : la liste reste vide
      }
      dossiers.sort((premier, second) => premier.localeCompare(second, "fr", { numeric: true }));
      // un dossier déjà en onglet ne peut pas être choisi deux fois
      const deja = new Set(this.config().dossiers.map(dossier => dossier.chemin.join("/")));
      // le fil d'Ariane, les sous-dossiers, puis Annuler et Choisir (Choisir attend qu'un dossier soit ouvert et pas déjà en onglet)
      const etape = /** @param {string} nomNiveau @param {number} i */ (nomNiveau, i) =>
        html`<span>›</span><button type="button" data-chapitre-appli="${i + 1}">${nomNiveau}</button>`;
      const tuile = /** @param {string} dossier */ dossier =>
        html`<button type="button" class="appliTuile" data-dossier-appli="${dossier}"><span class="explorerEnveloppeIcone"><span
        class="vignetteAppli explorerDossier">${svg("dossier")}</span></span><span
        class="explorerNom">${dossier}</span></button>`;
      const dejaEnOnglet = deja.has(chemin.join("/"));
      let choisir = "Ouvrez un dossier";
      if (chemin.length) choisir = dejaEnOnglet ? "Déjà en onglet" : `Choisir « ${chemin.at(-1)} »`;
      const sousDossiers = dossiers.length ? dossiers.map(tuile) : html`<p class="small">Pas de sous-dossier ici.</p>`;
      corps.innerHTML = html`<div class="explorerReglages"><section><h4>Choisir un dossier de « documents »</h4>
      <div class="explorerCheminDossiers"><button type="button" data-chapitre-appli="0">${svg("dossier")} documents</button>${chemin.map(etape)}</div>
      <div class="explorerGrille explorerGrilleDossiers">${sousDossiers}</div></section>
      <div class="boutonsDialogue"><button type="button" class="btn" id="explorerChoixAnnuler">Annuler</button>
        <button type="button" class="btn actionPrincipale" id="explorerChoixValider" ${chemin.length && !dejaEnOnglet ? "" : html`disabled`}>${choisir}</button></div></div>`;
      elementsDe(corps, "[data-chapitre-appli]").forEach(
        bouton =>
          (bouton.onclick = () => {
            /** @type {{choix: ?(string[])}} */ (this.reglage).choix = chemin.slice(
              0,
              +(bouton.dataset.chapitreAppli ?? 0)
            );
            this.rendre();
          })
      );
      elementsDe(corps, "[data-dossier-appli]").forEach(
        bouton =>
          (bouton.onclick = () => {
            if (chemin.length < 3) {
              chemin.push(bouton.dataset.dossierAppli ?? "");
              this.rendre();
            } else toast("Trois niveaux de dossiers au plus.", "warn");
          })
      );
      elementExige("#explorerChoixAnnuler", corps).onclick = () => {
        /** @type {{choix: ?(string[])}} */ (this.reglage).choix = null;
        this.rendre();
      };
      elementExige("#explorerChoixValider", corps).onclick = () => {
        this.regler(reglages =>
          (reglages.dossiers ||= []).push({ chemin: [...chemin], nom: chemin.at(-1), actif: true })
        );
        /** @type {{choix: ?(string[])}} */ (this.reglage).choix = null;
        this.rendre();
      };
    },
    /** Un nom de fichier ou de dossier sûr : sans caractères interdits, 80 caractères au plus, « appli » par défaut. */
    nomSur(n) {
      return (
        nomDeFichierSur(n, "appli")
          .replace(/^[.\s]+|[.\s]+$/g, "")
          .slice(0, 80) || "appli"
      );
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
            !fichier.parts.some(/** @param {string} morceau */ morceau => morceau.startsWith("."))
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
        if (parts[0] === "donnees") continue; // les données d'une copie ne remplacent jamais celles de la classe
        let x = dossierAppli;
        for (const morceau of parts.slice(0, -1))
          x = await x.getDirectoryHandle(this.nomSur(morceau), { create: true });
        const h = await x.getFileHandle(this.nomSur(/** @type {string} */ (parts.at(-1))), { create: true }),
          w = await h.createWritable();
        await w.write(fichier);
        await w.close();
      }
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
      if (
        existe &&
        !(await Dialogue.confirmer(
          `L'appli « ${esc(nom)} » existe déjà. Remplacer ses fichiers ? (Ses données, dans « donnees », sont conservées.)`,
          { ok: "Remplacer" }
        ))
      )
        return;
      try {
        await this.copierLesFichiers(await racine.getDirectoryHandle(nom, { create: true }), liste);
        const pluriel = liste.length > 1 ? "s" : "";
        toast(`Appli « ${esc(nom)} » ajoutée (${liste.length} fichier${pluriel}).`);
      } catch (e) {
        toast("Ajout impossible : " + esc(/** @type {Error} */ (e).message), "warn");
      }
      if (this.reglage) this.rendre();
    },
  })
);
