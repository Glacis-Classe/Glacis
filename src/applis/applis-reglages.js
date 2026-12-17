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
import { $, esc, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";

/* une ligne des réglages : un nom (et son aide), puis l'interrupteur */
function pastilleHtml(attr, allume, nomHtml, aide = "") {
  const aideHtml = aide ? `<span class="small">${aide}</span>` : "";
  return `<label class="apLig"><span class="apLigT"><b>${nomHtml}</b>${aideHtml}</span><input type="checkbox" class="apInt" ${attr}${allume ? " checked" : ""}></label>`;
}
/* un dossier de documents en onglet : son chemin, avancer, retirer, l'interrupteur */
function ligneDeDossierHtml(dossier, i) {
  const nomHtml = esc(dossier.nom);
  return `<div class="apLig"><span class="apLigT"><b>${svg("dossier")} ${nomHtml}</b><span class="small">documents › ${esc(dossier.chemin.join(" › "))}</span></span>
          <button type="button" class="btn apMini" data-haut="${i}" title="Avancer cet onglet" aria-label="Avancer l'onglet ${nomHtml}"${i ? "" : " disabled"}>${svg("precedent")}</button>
          <button type="button" class="btn apMini" data-ret="${i}" title="Retirer cet onglet (le dossier n'est pas supprimé)" aria-label="Retirer l'onglet ${nomHtml}">${svg("corbeille")}</button>
          <input type="checkbox" class="apInt" data-dos="${i}" aria-label="Afficher l'onglet ${nomHtml}"${dossier.actif ? " checked" : ""}></div>`;
}
/* d'où vient une appli : livrée avec Glacis, ou rangée dans « Applis » (son dossier, ou sa page) */
function origineDeLAppli(appli) {
  if (appli.integree) return "Livrée avec Glacis";
  return "Applis › " + (appli.dossier ? appli.dossier : appli.entree);
}
/* les réglages, section « Applis » : une ligne par appli, puis (dans l'application) ajouter une appli ou une page */
function sectionDesApplisHtml(applis, masquees) {
  const desactive = Store.dir ? "" : " disabled";
  // une ligne par appli : allumée si elle n'est pas masquée, avec son origine
  const ligne = appli =>
    pastilleHtml(
      `data-app="${esc(appli.id)}"`,
      !masquees.includes(appli.id),
      esc(appli.nom),
      esc(origineDeLAppli(appli))
    );
  const explication =
    `Les applis livrées avec Glacis${AppliBureau.actif ? ", et celles posées dans « Glacis/Applis »" : ""}. ` +
    "Une appli éteinte n'est que masquée ; ses données sont dans « Applis/&lt;appli&gt;/donnees » du dossier de la classe.";
  return `<section><h4>Applis</h4><p class="small">${explication}</p>
        <div class="apLigs">${applis.map(ligne).join("") || '<p class="small">Aucune appli.</p>'}</div>
        <div class="appliAjustementsBureau"${AppliBureau.actif ? "" : " hidden"}><button type="button" class="btn" id="apAjApp"${desactive}>${svg("dossier")} Ajouter une appli (dossier)…</button>
          <button type="button" class="btn" id="apAjHtml"${desactive}>${svg("fichier")} Ajouter une page HTML…</button></div>
        <input type="file" id="apInDos" class="hidden" webkitdirectory multiple><input type="file" id="apInHtml" class="hidden" accept=".html,.htm,text/html"></section>`;
}

Applis.declarerPartie({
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
    $("#appliOnglets").innerHTML = html`<span class="apOngT">${html.brut(svg("rouage"))} Réglages d'Explorer</span>`;
    if (this.reglage.choix) return this.rendreChoixDossier(corps);
    const configuration = this.config(),
      applis = await this.lireApplis();
    const ongletDeBase = ongletBase =>
      pastilleHtml(`data-base="${ongletBase.id}"`, ongletBase.actif, `${svg(ongletBase.icone)} ${esc(ongletBase.nom)}`);
    const explication =
      "Les onglets allumés apparaissent en haut du panneau. On peut éteindre « Documents » et ne garder que quelques-uns de ses dossiers.";
    const dossiersHtml =
      configuration.dossiers.map(ligneDeDossierHtml).join("") || '<p class="small">Aucun dossier choisi.</p>';
    const ongletsHtml = configuration.base.map(ongletDeBase).join("");
    corps.innerHTML = html`<div class="apReg">
      <section><h4>Onglets</h4><p class="small">${explication}</p>
        <div class="apLigs">${html.brut(ongletsHtml)}</div></section>
      <section><h4>Dossiers de documents en onglets</h4>
        <div class="apLigs">${html.brut(dossiersHtml)}</div>
        <button type="button" class="btn" id="apAjDos"${Store.dir ? "" : html` disabled`}>${html.brut(svg("ajouter"))} Ajouter un dossier…</button></section>
      ${html.brut(sectionDesApplisHtml(applis, configuration.masquees))}
      <div class="boutonsDialogue"><button type="button" class="btn actionPrincipale" id="apRegOk">Terminé</button></div></div>`;
    // chaque case enregistre son réglage dès qu'on la touche (this.regler) ; « Terminé » ne fait que revenir à la grille
    corps.querySelectorAll("[data-base]").forEach(
      element =>
        (element.onchange = () =>
          this.regler(reglages => {
            (reglages.base ||= {})[element.dataset.base] = element.checked;
          }))
    );
    corps.querySelectorAll("[data-dos]").forEach(
      element =>
        (element.onchange = () =>
          this.regler(reglages => {
            reglages.dossiers[+element.dataset.dos].actif = element.checked;
          }))
    );
    corps.querySelectorAll("[data-ret]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(reglages => reglages.dossiers.splice(+element.dataset.ret, 1));
          this.rendre();
        })
    );
    corps.querySelectorAll("[data-haut]").forEach(
      element =>
        (element.onclick = () => {
          const i = +element.dataset.haut;
          this.regler(reglages => reglages.dossiers.splice(i - 1, 0, reglages.dossiers.splice(i, 1)[0]));
          this.rendre();
        })
    );
    corps.querySelectorAll("[data-app]").forEach(
      element =>
        (element.onchange = () =>
          this.regler(reglages => {
            const ensemble = new Set(reglages.masquees || []);
            element.checked ? ensemble.delete(element.dataset.app) : ensemble.add(element.dataset.app);
            reglages.masquees = [...ensemble];
          }))
    );
    $("#apAjDos", corps).onclick = () => {
      this.reglage.choix = [];
      this.rendre();
    };
    $("#apAjApp", corps).onclick = () => $("#apInDos", corps).click();
    $("#apAjHtml", corps).onclick = () => $("#apInHtml", corps).click();
    $("#apInDos", corps).onchange = evenement => this.importer([...evenement.target.files], true);
    $("#apInHtml", corps).onchange = evenement => this.importer([...evenement.target.files], false);
    $("#apRegOk", corps).onclick = () => this.basculerReglages();
  },
  /* choisir un dossier de « documents » (trois niveaux au plus) */
  async rendreChoixDossier(corps) {
    // lister les sous-dossiers du niveau courant ; un dossier absent ou illisible donne une liste vide
    const chemin = this.reglage.choix,
      dossiers = [];
    try {
      const dossierDocs = await Store.sousDossier(["documents", ...chemin], false);
      for await (const [nom, h] of dossierDocs.entries())
        if (h.kind === "directory" && !nom.startsWith(".")) dossiers.push(nom);
    } catch {
      // dossier absent : la liste reste vide
    }
    dossiers.sort((premier, second) => premier.localeCompare(second, "fr", { numeric: true }));
    // un dossier déjà en onglet ne peut pas être choisi deux fois
    const deja = new Set(this.config().dossiers.map(dossier => dossier.chemin.join("/")));
    // le fil d'Ariane, les sous-dossiers, puis Annuler et Choisir (Choisir attend qu'un dossier soit ouvert et pas déjà en onglet)
    const etape = (nomNiveau, i) =>
      html`<span>›</span><button type="button" data-chapitre-appli="${i + 1}">${nomNiveau}</button>`;
    const tuile = dossier =>
      html`<button type="button" class="appliTuile" data-dossier-appli="${dossier}"><span class="apIcW"><span
        class="vignetteAppli apDossier">${html.brut(svg("dossier"))}</span></span><span
        class="apNom">${dossier}</span></button>`;
    const dejaEnOnglet = deja.has(chemin.join("/"));
    let choisir = "Ouvrez un dossier";
    if (chemin.length) choisir = dejaEnOnglet ? "Déjà en onglet" : `Choisir « ${chemin.at(-1)} »`;
    const sousDossiers = dossiers.length ? dossiers.map(tuile) : html`<p class="small">Pas de sous-dossier ici.</p>`;
    corps.innerHTML = html`<div class="apReg"><section><h4>Choisir un dossier de « documents »</h4>
      <div class="apFil"><button type="button" data-chapitre-appli="0">${html.brut(svg("dossier"))} documents</button>${chemin.map(etape)}</div>
      <div class="apGrille apGrilleDos">${sousDossiers}</div></section>
      <div class="boutonsDialogue"><button type="button" class="btn" id="apChAnn">Annuler</button>
        <button type="button" class="btn actionPrincipale" id="apChOk" ${chemin.length && !dejaEnOnglet ? "" : html`disabled`}>${choisir}</button></div></div>`;
    corps.querySelectorAll("[data-chapitre-appli]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.reglage.choix = chemin.slice(0, +bouton.dataset.chapitreAppli);
          this.rendre();
        })
    );
    corps.querySelectorAll("[data-dossier-appli]").forEach(
      bouton =>
        (bouton.onclick = () => {
          if (chemin.length < 3) {
            chemin.push(bouton.dataset.dossierAppli);
            this.rendre();
          } else toast("Trois niveaux de dossiers au plus.", "warn");
        })
    );
    $("#apChAnn", corps).onclick = () => {
      this.reglage.choix = null;
      this.rendre();
    };
    $("#apChOk", corps).onclick = () => {
      this.regler(reglages =>
        (reglages.dossiers ||= []).push({ chemin: [...chemin], nom: chemin.at(-1), actif: true })
      );
      this.reglage.choix = null;
      this.rendre();
    };
  },
  /** Un nom de fichier ou de dossier sûr : sans caractères interdits, 80 caractères au plus, « appli » par défaut. */
  nomSur(n) {
    return (
      String(n)
        .replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-")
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
      .map(fichier => ({ fichier: fichier, parts: fichier.webkitRelativePath.split("/").slice(1) }))
      .filter(fichier => fichier.parts.length && !fichier.parts.some(morceau => morceau.startsWith(".")));
    if (!liste.some(fichier => /\.html?$/i.test(fichier.parts.at(-1))))
      return { refus: ["Ce dossier ne contient aucune page HTML : ce n'est pas une appli.", "warn", 7000] };
    if (liste.length > 2000) return { refus: ["Ce dossier contient trop de fichiers (2000 au plus).", "warn"] };
    return { nom, liste };
  },
  /* écrit chaque fichier dans le dossier de l'appli, sous-dossiers compris */
  async copierLesFichiers(dossierAppli, liste) {
    for (const { fichier: fichier, parts } of liste) {
      if (parts[0] === "donnees") continue; // les données d'une copie ne remplacent jamais celles de la classe
      let x = dossierAppli;
      for (const morceau of parts.slice(0, -1)) x = await x.getDirectoryHandle(this.nomSur(morceau), { create: true });
      const h = await x.getFileHandle(this.nomSur(parts.at(-1)), { create: true }),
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
      toast("Ajout impossible : " + esc(e.message), "warn");
    }
    if (this.reglage) this.rendre();
  },
});
