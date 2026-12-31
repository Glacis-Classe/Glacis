/* Explorer, réglages : onglets, dossiers de documents et applis de l'enseignant, protégés par le code (partie de Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (AppliBureau, Code, Store).
   Données : lit les préférences « applis » (Applis.config) et les écrit par Applis.regler ; les boutons « Ajouter une appli »
     appellent Applis.importer (applis-ajout.js).
   Accroches : le rouage d'Explorer appelle Applis.basculerReglages, qui demande le code (Code.exiger) avant d'ouvrir.
   Pourquoi ainsi : les réglages se montrent à la place de la grille, dans le même panneau (tant que Applis.reglage n'est
     pas nul, Applis.rendre appelle rendreReglages) ; les réglages sont protégés par le code, comme ceux de Glacis. */
import { Applis } from "./applis.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege, rendreMuet } from "../coeur/ecrans-proteges.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";

/** @typedef {import("./applis-lancement.js").Appli} Appli */
/** @typedef {import("./applis-panneau.js").DossierEnOnglet} DossierEnOnglet */
/** Les réglages d'Explorer (onglets, dossiers, applis) : la partie de Applis écrite ici.
 *  @typedef {{
 *    basculerReglages(): Promise<unknown>, quitterLesReglages(): void, rendreReglages(corps: HTMLElement): Promise<void>,
 *    brancherReglages(corps: HTMLElement): void, rendreChoixDossier(corps: HTMLElement): Promise<void>,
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

/** Explorer reste ouvert, ses réglages se referment. */
const REGLAGES_D_EXPLORER = declarerEcranProtege("Réglages d'Explorer", {
  refermer: () => Applis.quitterLesReglages(),
});

Applis.declarerPartie(
  /** @satisfies {MembresDesReglages & ThisType<import("./applis.js").Explorer>} */ ({
    /* ---------- réglages du panneau : onglets, dossiers de documents, applis (protégés par le code) ---------- */
    async basculerReglages() {
      if (this.reglage) {
        this.reglage = null;
        return this.rendre().then(() => this.animerTuiles());
      }
      if (!(await Code.exiger(REGLAGES_D_EXPLORER))) return;
      this.reglage = { choix: null };
      this.rendre();
    },
    /** Glacis se verrouille : Explorer revient à ses onglets, et un fichier choisi trop tard n'ajoute rien. */
    quitterLesReglages() {
      if (!this.reglage) return;
      document.querySelectorAll(".explorerReglages").forEach(rendreMuet);
      this.reglage = null;
      this.rendre();
    },
    /** Dessine les réglages d'Explorer : onglets, dossiers de documents, applis visibles, ajout d'applis. */
    async rendreReglages(corps) {
      elementExige("#appliOnglets").innerHTML =
        html`<span class="explorerOngletTitre">${svg("rouage")} Réglages d'Explorer</span>`;
      if (/** @type {{choix: ?(string[])}} */ (this.reglage).choix) return this.rendreChoixDossier(corps);
      const configuration = this.config(),
        applis = await this.lireApplis();
      if (!this.reglage) return; // Glacis s'est verrouillé pendant la lecture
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
      /** Ajoute ce qui vient d'être choisi, puis vide le champ : choisir encore la même appli après « Annuler » répond. */
      const ajouterLeChoix = (/** @type {Event} */ evenement, /** @type {boolean} */ dossier) => {
        const champ = /** @type {HTMLInputElement} */ (evenement.target);
        this.importer([.../** @type {FileList} */ (champ.files)], dossier);
        champ.value = "";
      };
      elementExige("#explorerChampDossier", corps).onchange = evenement => ajouterLeChoix(evenement, true);
      elementExige("#explorerChampPageHtml", corps).onchange = evenement => ajouterLeChoix(evenement, false);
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
      if (!this.reglage) return; // Glacis s'est verrouillé pendant la lecture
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
  })
);
