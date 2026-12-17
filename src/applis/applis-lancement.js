/* Explorer, lancement : lire les applis, les lancer, les afficher, leur barre de menus et leur tuile du dock (partie de Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (AppliBureau, Lanceur, AccesRapides, vues, Store, CONSTRUCTION).
   Données : lit les applis intégrées (CONSTRUCTION.applisIntegrees, reçues à la construction) et, dans l'application
     Windows, le dossier « Applis » du dossier de la classe ; y dépose les applis intégrées et les remplace quand leur version
     change (Applis.deposer), sans jamais toucher à leur dossier « donnees ». Ne garde rien d'autre.
   Accroches : afficherVue pour la vue « appli » ; Lanceur.rendre et Lanceur.retenirRetour (la tuile de l'appli ouverte,
     sous « Explorer », dans le dock) ; AccesRapides.poser (la barre de menus de l'appli).
   Pourquoi ainsi : les applis sont intégrées à Glacis, construites depuis atelier-applis/ et rangées dans la page par
     build/construire.py. Dans un navigateur, l'appli s'ouvre depuis la page (adresse blob:, le pont glissé dans sa page) ;
     dans l'application Windows, Glacis la dépose dans « Applis/<dossier> » et l'ouvre à l'adresse appli://… (Rust :
     src-tauri/src/lib.rs). Plusieurs applis restent ouvertes et vivantes quand on va aux Tableaux ou aux Rituels : chacune
     garde sa tuile dans le dock jusqu'à ce qu'on la quitte. */
import { Applis } from "./applis.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Mouv } from "../coeur/animations.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { CONSTRUCTION } from "../coeur/construction.js";
import { ICONES, svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html, paquetDeLaPage } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { afficherVue, vue } from "../coeur/vues.js";

/** Les applis livrées avec Glacis (construites depuis atelier-applis/), reçues à la construction (coeur/construction.js). */
const APPLIS_INTEGREES = CONSTRUCTION.applisIntegrees; // construites depuis atelier-applis/, reçues à la construction (coeur/construction.js)
/** Ce que toute appli peut faire dans son cadre : plein écran, son, copier, garder l'écran allumé. */
const PERMISSIONS_DE_BASE = ["fullscreen", "autoplay", "clipboard-write", "screen-wake-lock"];
/** Ce qu'une appli n'a que si sa fiche le demande (« permissions » d'appli.json, docs/APPLIS.md § 2.3). */
const PERMISSIONS_A_DEMANDER = ["microphone", "camera", "clipboard-read"];

/* les fichiers d'icône qu'une appli peut avoir, dans l'ordre : celui que nomme sa fiche, puis les noms habituels */
function iconesPossibles(fiche) {
  return [fiche.icone, "icone.png", "icone.svg", "icone.webp", "icone.jpg", "icon.png", "icon.svg"];
}
/** Les permissions demandées par une fiche d'appli : celles de la liste permise, ou null si la fiche n'en dit rien.
 *  @param {object} fiche @returns {string[] | null} */
function permissionsDemandees(fiche) {
  if (!Array.isArray(fiche?.permissions)) return null;
  return fiche.permissions.filter(permission => PERMISSIONS_A_DEMANDER.includes(permission));
}

/** L'attribut « allow » du cadre d'une appli. Une appli posée à la main dont la fiche ne dit rien garde tout, comme
 *  avant ; une appli intégrée n'a que ce qu'elle demande (audit de sécurité du 3 décembre 2026, constat C3).
 *  @param {object} appli @returns {string} */
function autorisationsDuCadre(appli) {
  const demandees = appli.permissions ?? (appli.integree ? [] : PERMISSIONS_A_DEMANDER);
  return [...PERMISSIONS_DE_BASE, ...demandees].join("; ");
}
/* la barre d'une appli : ses modes en onglets (rien si elle n'en déclare pas) */
function modesDeLaBarreHtml(barre) {
  if (!barre.modes.length) return "";
  const onglet = mode =>
    html`<button type="button" class="ppOut${mode.id === barre.mode ? " on" : ""}" role="tab" aria-selected="${mode.id === barre.mode}" \
data-mode="${mode.id}" title="${mode.nom}">${mode.icone ? html.brut(svg(mode.icone)) : ""}<span>${mode.nom}</span></button>`;
  return html`<span class="apSep" aria-hidden="true"></span><div class="ppOuts" role="tablist" aria-label="Modes de l'appli">${barre.modes.map(onglet)}</div>`;
}
/* la barre d'une appli, à droite : ses réglages et son aide (si elle les déclare), bord à bord, quitter */
function actionsDeLaBarreHtml(barre) {
  const reglages = html`<button type="button" class="appliBarreMenuBouton" id="apbReg" title="${barre.reglages}" aria-label="${barre.reglages}">${html.brut(svg("rouage"))}</button>`;
  const aide = html`<button type="button" class="appliBarreMenuBouton" id="apbAide" title="${barre.aide}" aria-label="${barre.aide}">${html.brut(svg("aide"))}</button>`;
  const quitter = html`<button type="button" class="apFermer" id="appliBarreQuitter" title="Quitter l'appli : elle se ferme et quitte le dock (ce qu'elle a enregistré est gardé)" \
aria-label="Quitter l'appli">${html.brut(svg("fermer"))}</button>`;
  return html`<div class="rsBarre apActs"><span class="apSep" aria-hidden="true"></span>
        ${barre.reglages ? reglages : ""}
        ${barre.aide ? aide : ""}
        ${barre.reglages || barre.aide ? html`<span class="apSep" aria-hidden="true"></span>` : ""}
        <button type="button" class="appliBarreMenuBouton" id="apbBord" title="Bord à bord : l'appli sur tout l'écran" aria-label="Bord à bord">${html.brut(svg("pleinEcran"))}</button>
        ${quitter}</div>`;
}
/* le menu de l'appli : les applis ouvertes (s'il y en a plusieurs), celle qu'on regarde cochée */
function applisOuvertesHtml(scenes, scene) {
  if (scenes.length <= 1) return "";
  const ligne = autreScene =>
    `<button type="button" role="menuitemradio" aria-checked="${autreScene === scene}" data-m="ap" data-appli-ouverte="${esc(autreScene.appli.id)}">` +
    `<span class="apMenuCoche">${autreScene === scene ? svg("coche") : ""}</span>${esc(autreScene.appli.nom)}</button>`;
  return `<span class="apMenuT">Applis ouvertes</span>${scenes.map(ligne).join("")}<hr>`;
}
/* le menu de l'appli, en haut : son icône, son nom, sa version et son auteur */
function aProposHtml(appli, image) {
  const version = appli.version ? "version " + esc(appli.version) : "appli";
  const auteur = appli.auteur ? " · Conçu par " + esc(appli.auteur) : "";
  return `<div class="apPropos">${image}<span><b>${esc(appli.nom)}</b><small>${version}${auteur}</small></span></div><hr>`;
}
Applis.declarerPartie({
  /* ---------- applis du dossier « Applis » ---------- */
  joli(n) {
    const texte = n.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    return texte.charAt(0).toUpperCase() + texte.slice(1);
  },
  /* les applis intégrées à Glacis (toutes les versions) */
  integrees() {
    return APPLIS_INTEGREES.map(appli => ({
      id: appli.id,
      integree: appli,
      dossier: appli.id,
      entree: appli.entree,
      nom: appli.nom,
      description: appli.description,
      version: appli.version,
      auteur: appli.auteur || "",
      couleur: /^#[0-9a-f]{6}$/i.test(appli.couleur || "") ? appli.couleur : "",
      permissions: permissionsDemandees(appli) ?? [],
      iconeFichier: "",
    }));
  },
  /** Dresse la liste des applis : celles livrées avec Glacis, et (application Windows) celles posées à la main dans
   *  « Applis ». */
  async lireApplis() {
    const out = this.integrees(),
      tri = liste =>
        liste.sort((premiere, seconde) => premiere.nom.localeCompare(seconde.nom, "fr", { numeric: true }));
    /* dans l'application Windows : en plus, ce qui est posé à la main dans « Glacis/Applis » (une appli intégrée passe avant
       son dossier, que Glacis tient lui-même à jour) */
    if (!Store.dir || !AppliBureau.actif) return (this.liste = tri(out));
    let dossierApplis;
    try {
      dossierApplis = await Store.sousDossier(["Applis"], false);
    } catch {
      return (this.liste = tri(out));
    }
    for await (const [nom, h] of dossierApplis.entries()) {
      if (nom.startsWith(".") || nom.startsWith("_") || out.some(appli => appli.integree && appli.id === nom)) continue;
      if (h.kind === "file" && /\.html?$/i.test(nom)) {
        out.push({ id: nom, dossier: null, entree: nom, nom: this.joli(nom.replace(/\.html?$/i, "")), h });
        continue;
      }
      if (h.kind !== "directory") continue;
      const appli = await this.appliDuDossier(nom, h);
      if (appli) out.push(appli);
    }
    return (this.liste = tri(out));
  },
  /* une appli posée dans son dossier : sa fiche « appli.json » si elle en a une, sa page d'entrée et son icône ; rien
     pour un dossier sans page (ex. ancien « donnees ») */
  async appliDuDossier(nom, h) {
    const fichiers = [];
    for await (const [n, x] of h.entries()) if (x.kind === "file") fichiers.push(n);
    const fiche = await this.ficheDeLAppli(nom, h, fichiers);
    let entree = typeof fiche.entree === "string" && fichiers.includes(fiche.entree) ? fiche.entree : null;
    entree ||=
      fichiers.find(fichier => /^index\.html?$/i.test(fichier)) || fichiers.find(fichier => /\.html?$/i.test(fichier));
    if (!entree) return null;
    const fichierIcone = iconesPossibles(fiche).find(
      nomIcone => typeof nomIcone === "string" && fichiers.includes(nomIcone)
    );
    return {
      id: nom,
      dossier: nom,
      entree,
      ...this.champsDeLaFiche(fiche, nom),
      permissions: permissionsDemandees(fiche),
      iconeFichier: fichierIcone || "",
      h,
    };
  },
  /* ce que la fiche dit de l'appli, borné et vérifié : nom, description, version, auteur, couleur */
  champsDeLaFiche(fiche, nom) {
    return {
      nom: String(fiche.nom || this.joli(nom)).slice(0, 60),
      description: String(fiche.description || "").slice(0, 200),
      version: /^\d+(\.\d+){0,3}$/.test(String(fiche.version || "")) ? String(fiche.version) : "",
      auteur: String(fiche.auteur || "").slice(0, 60),
      couleur: /^#[0-9a-f]{6}$/i.test(fiche.couleur || "") ? fiche.couleur : "",
    };
  },
  /* la fiche « appli.json » d'une appli posée à la main (vide si elle n'en a pas ou si elle est illisible) */
  async ficheDeLAppli(nom, h, fichiers) {
    if (!fichiers.includes("appli.json")) return {};
    try {
      return JSON.parse(await (await (await h.getFileHandle("appli.json")).getFile()).text()) || {};
    } catch (e) {
      console.warn("appli.json illisible", nom, e);
      JournalErreurs.rattrapee(e, "applis : appli.json illisible");
      return {};
    }
  },
  /** Une teinte (0 à 359) calculée d'après l'identifiant de l'appli, pour sa pastille de lettres. */
  teinte(appli) {
    let x = 0;
    for (const caractere of appli.id) x = (x * 31 + caractere.charCodeAt(0)) >>> 0;
    return x % 360;
  },
  /** La pastille de l'appli : ses deux premières lettres sur une couleur qui lui est propre. */
  iconeAppli(appli) {
    const h = this.teinte(appli),
      lettres = esc((appli.nom.match(/[\p{L}\p{N}]/gu) || ["?"]).slice(0, 2).join(""));
    const fond = appli.couleur
      ? `--g1:color-mix(in srgb, ${appli.couleur} 70%, #fff);--g2:${appli.couleur}`
      : `--g1:hsl(${h} 82% 62%);--g2:hsl(${(h + 14) % 360} 76% 47%)`;
    return `<span class="vignetteAppli apLettres" style="${fond}"><b>${lettres}</b></span>`;
  },
  /** L'adresse de l'icône de l'appli (fichier du dossier ou image intégrée), ou null. */
  async imageAppli(appli) {
    if (appli.integree) return appli.integree.icone || null;
    if (!appli.iconeFichier || !appli.dossier) return null;
    try {
      const adresse = URL.createObjectURL(await (await appli.h.getFileHandle(appli.iconeFichier)).getFile());
      this.urls.push(adresse);
      return adresse;
    } catch {
      return null;
    }
  },
  idDonnees(appli) {
    return appli.dossier || appli.id.replace(/\.html?$/i, "");
  },
  /* la page d'une appli intégrée, ouverte depuis la page de Glacis : le pont (servi à /_ma-classe/pont.js par l'application)
     est glissé dans la page ; la page est rangée compressée dans la page de Glacis (paquet décompressé au premier emploi) */
  async pageIntegree(appli) {
    const pont = $("#pontApplis")?.textContent || "";
    return (await paquetDeLaPage(appli.integree.paquet)).replace(
      /<script\b[^>]*\bsrc=["']\/_ma-classe\/pont\.js["'][^>]*>\s*<\/script>/i,
      () => "<script>" + pont + "</" + "script>"
    );
  },
  /* application Windows : l'appli intégrée est déposée dans « Applis/<dossier> » (absente, ou d'une autre version) ; son
     dossier « donnees » n'est jamais touché */
  async deposer(appli) {
    const x = appli.integree,
      dossierAppli = await Store.sousDossier(["Applis", appli.id], true);
    let versionDeposee = null;
    try {
      versionDeposee = JSON.parse(
        await (await (await dossierAppli.getFileHandle("appli.json")).getFile()).text()
      )?.version;
    } catch (e) {
      versionDeposee = null;
    }
    // la page est-elle déjà déposée ? (getFileHandle échoue si le fichier manque)
    const page = await dossierAppli.getFileHandle(x.entree).then(
      () => true,
      () => false
    );
    if (page && String(versionDeposee) === x.version) return;
    /** Écrit un fichier dans le dossier de l'appli. */
    const ecrire = async (nom, contenu) => {
      const w = await (await dossierAppli.getFileHandle(nom, { create: true })).createWritable();
      await w.write(contenu);
      await w.close();
    };
    await ecrire(x.entree, new TextEncoder().encode(await paquetDeLaPage(x.paquet)));
    if (x.iconeNom && x.icone)
      await ecrire(
        x.iconeNom,
        Uint8Array.from(atob(x.icone.split(",")[1]), octet => octet.charCodeAt(0))
      );
    await ecrire("appli.json", x.fiche);
  },
  /** L'adresse de la page de l'appli : protocole de l'application, ou copie locale de la page dans le navigateur. */
  async adresse(appli) {
    const segs = appli.dossier ? [appli.dossier, ...appli.entree.split("/")] : [appli.entree];
    if (appli.integree) {
      if (AppliBureau.protocole() && Store.dir) {
        await this.deposer(appli);
        return { url: AppliBureau.urlAppli(segs), local: false };
      }
      const page = await this.pageIntegree(appli);
      return { url: URL.createObjectURL(new Blob([page], { type: "text/html" })), local: true };
    }
    if (AppliBureau.protocole()) return { url: AppliBureau.urlAppli(segs), local: false };
    const fichier = await (appli.dossier ? await appli.h.getFileHandle(appli.entree) : appli.h).getFile();
    return { url: URL.createObjectURL(new Blob([await fichier.text()], { type: "text/html" })), local: true };
  },

  /* ---------- applis ouvertes (vue « appli ») ----------
     Chaque appli ouverte garde son cadre dans #appliCadre : un seul est montré, les autres restent vivants (on va aux
     Tableaux ou aux Rituels, on revient : rien n'est perdu). Une appli se quitte par « Quitter » ou par sa tuile du dock. */
  ouverte(id) {
    return this.scenes.find(scene => scene.appli.id === id) || null;
  },
  /** Ouvre une appli dans un cadre (ou ramène celle qui est déjà ouverte) avec l'animation depuis sa tuile. */
  async lancer(appli, tuile) {
    const depart = tuile?.querySelector(".vignetteAppli")?.getBoundingClientRect(),
      image = tuile?.querySelector(".vignetteAppli")?.cloneNode(true);
    const deja = this.ouverte(appli.id);
    if (deja?.cadre.isConnected) {
      this.scene = deja;
      this.fermer(() => this.montrer(depart, image));
      return;
    }
    let adr;
    try {
      adr = await this.adresse(appli);
    } catch (e) {
      return toast("Impossible d'ouvrir cette appli : " + esc(e.message), "warn");
    }
    const cadre = el("iframe", {
      title: appli.nom,
      allow: autorisationsDuCadre(appli),
      /* origine propre aux applis : elles ne peuvent ni lire Glacis, ni la remplacer dans la fenêtre */
      sandbox:
        "allow-scripts allow-forms allow-modals allow-popups allow-downloads allow-pointer-lock" +
        (adr.local ? "" : " allow-same-origin"),
    });
    cadre.src = adr.url;
    $("#appliCadre").append(cadre);
    const scene = (this.scene = { appli: appli, cadre, url: adr.local ? adr.url : null, barre: null, icone: null });
    this.scenes.push(scene);
    this.imageAppli(appli).then(
      adresseIcone => {
        scene.icone = adresseIcone;
        if (scene === this.scene && vue === "appli") this.poserBarre();
      },
      e => JournalErreurs.rattrapee(e, "applis:icône")
    );
    this.fermer(() => this.montrer(depart, image));
  },
  /** Montre l'appli ouverte : cadre affiché, barre posée, animation depuis la tuile. */
  montrer(depart, image) {
    const scene = this.scene;
    if (!scene) return;
    this.scenes.forEach(autreScene => autreScene.cadre.classList.toggle("hidden", autreScene !== scene));
    this.poserBarre();
    afficherVue("appli", { force: true });
    this.allumerBouton();
    Lanceur.rendre();
    this.animerLancement(depart, image);
    setTimeout(() => scene.cadre.focus(), 60);
  },
  /* UN SEUL EN-TÊTE, CANEVAS COMMUN : la barre
     de menus devient la barre de l'appli, comme celle d'un tableau :
       · l'icône et le nom de l'appli, qui ouvrent son menu (à propos et crédit, réglages, aide, applis ouvertes,
         recharger, quitter) ;
       · ses modes en onglets, puis ses réglages et son aide : l'appli les déclare par le pont (op « barre », canevas de
         l'atelier des applis) et Glacis lui renvoie les clics (événements « mode », « reglages », « aide ») ;
       · bord à bord et la croix rouge « Quitter ».
     Les options du mode affiché sont dans la ligne d'options de l'appli, en haut de sa page. Bord à bord (la barre de
     menus disparaît) : une petite capsule reste en haut, à côté de l'heure : revenir, ou quitter. */
  poserBarre() {
    const scene = this.scene;
    if (!scene) return;
    const barre = scene.barre || { modes: [], mode: null, reglages: null, aide: null },
      appli = scene.appli;
    const imageHtml = scene.icone
      ? html`<img class="apBarIc" src="${scene.icone}" alt="">`
      : this.iconeAppli(appli).replace('class="vignetteAppli', 'class="vignetteAppli apBarIc');
    const rang = el("div", { class: "tbRang apRang" });
    const nomDeLAppli = html`<button type="button" class="apAppli" id="apbAppli" aria-haspopup="menu" title="${appli.nom} : à propos, applis ouvertes, recharger, quitter">\
${html.brut(imageHtml)}<span>${appli.nom}</span>${html.brut(svg("bas"))}</button>`;
    rang.innerHTML = html`${nomDeLAppli}
      ${modesDeLaBarreHtml(barre)}
      ${actionsDeLaBarreHtml(barre)}`;
    rang.querySelectorAll("[data-mode]").forEach(
      element =>
        (element.onclick = () => {
          if (element.dataset.mode === barre.mode) return;
          barre.mode = element.dataset.mode;
          rang.querySelectorAll("[data-mode]").forEach(voisin => {
            voisin.classList.toggle("on", voisin === element);
            voisin.setAttribute("aria-selected", voisin === element);
          });
          this.signaler(scene, "mode", { id: barre.mode });
        })
    );
    /* l'appli place son panneau sous le bouton : sa position est donnée par rapport à son cadre */
    const position = x => {
      const rectBouton = x.getBoundingClientRect(),
        rectCadre = scene.cadre.getBoundingClientRect();
      return { x: Math.round(rectBouton.left - rectCadre.left), largeur: Math.round(rectBouton.width) };
    };
    $("#apbReg", rang)?.addEventListener("click", evenement =>
      this.signaler(scene, "reglages", position(evenement.currentTarget))
    );
    $("#apbAide", rang)?.addEventListener("click", evenement =>
      this.signaler(scene, "aide", position(evenement.currentTarget))
    );
    /** Bascule le mode « bord à bord » (la barre du haut disparaît) et recalcule les tailles. */
    const bord = () => {
      document.body.classList.toggle("focus");
      this.placerCapsule();
      window.dispatchEvent(new Event("resize"));
    };
    $("#apbAppli", rang).onclick = evenement => this.menuAppli(evenement.currentTarget);
    $("#apbBord", rang).onclick = bord;
    $("#appliBarreQuitter", rang).onclick = () => this.quitterScene(true);
    AccesRapides.poser(rang, "vApplis");
    const cap = $("#appliBar");
    const sortir = html`<button type="button" class="appliBarreMenuBouton" id="apfBord" title="Revenir à l'affichage habituel (barre du haut, navigation)">\
${html.brut(svg("reduireEcran"))}<span>Sortir du bord à bord</span></button>`;
    cap.innerHTML = html`${sortir}
      <button type="button" class="apFermer" id="appliFlottantQuitter" title="Quitter l'appli" aria-label="Quitter l'appli">${html.brut(svg("fermer"))}</button>`;
    $("#apfBord", cap).onclick = bord;
    $("#appliFlottantQuitter", cap).onclick = () => this.quitterScene(true);
    this.placerCapsule();
  },
  /* le menu de l'appli (clic sur son nom) : à propos et crédit, réglages, aide, applis ouvertes, recharger, quitter */
  menuAppli(cible) {
    if (Lanceur.fermerMenu()) return;
    const scene = this.scene;
    if (!scene) return;
    const appli = scene.appli,
      barre = scene.barre || {},
      image = scene.icone ? `<img src="${esc(scene.icone)}" alt="">` : this.iconeAppli(appli);
    const autres = applisOuvertesHtml(this.scenes, scene);
    const menu = el(
      "div",
      { class: "navMenu apMenu", role: "menu", "aria-label": "Menu de " + appli.nom },
      aProposHtml(appli, image) +
        (barre.reglages
          ? `<button type="button" role="menuitem" data-m="reglages">${svg("rouage")}${esc(barre.reglages)}…</button>`
          : "") +
        (barre.aide
          ? `<button type="button" role="menuitem" data-m="aide">${svg("aide")}${esc(barre.aide)}</button>`
          : "") +
        (barre.reglages || barre.aide ? "<hr>" : "") +
        autres +
        `<button type="button" role="menuitem" data-m="recharger">${svg("actualiser")}Recharger l'appli</button>` +
        `<button type="button" role="menuitem" data-m="quitter" class="apMenuQuitter">${svg("fermer")}Quitter ${esc(appli.nom)}</button>`
    );
    document.body.append(menu);
    const rectCible = cible.getBoundingClientRect();
    menu.style.left = Math.max(4, Math.min(rectCible.left, innerWidth - menu.offsetWidth - 4)) + "px";
    menu.style.top = rectCible.bottom + 6 + "px";
    const fermer = action => () => {
      Lanceur.fermerMenu();
      action();
    };
    /** La position du bouton du menu par rapport au cadre de l'appli, pour que l'appli place son panneau dessous. */
    const positionPanneau = () => {
      const x = scene.cadre.getBoundingClientRect(),
        y = cible.getBoundingClientRect();
      return { x: Math.round(y.left - x.left), largeur: Math.round(y.width) };
    };
    menu.querySelector('[data-m="reglages"]')?.addEventListener(
      "click",
      fermer(() => this.signaler(scene, "reglages", positionPanneau()))
    );
    menu.querySelector('[data-m="aide"]')?.addEventListener(
      "click",
      fermer(() => this.signaler(scene, "aide", positionPanneau()))
    );
    menu.querySelectorAll('[data-m="ap"]').forEach(
      element =>
        (element.onclick = fermer(() => {
          const autre = this.ouverte(element.dataset.appliOuverte);
          if (autre && autre !== this.scene) {
            this.scene = autre;
            this.montrer();
          }
        }))
    );
    menu.querySelector('[data-m="recharger"]').onclick = fermer(() => {
      scene.barre = null;
      try {
        scene.cadre.contentWindow.location.reload();
      } catch (e) {
        scene.cadre.src = scene.cadre.src;
      }
      this.poserBarre();
    });
    menu.querySelector('[data-m="quitter"]').onclick = fermer(() => this.quitterScene(true));
    menu.querySelector("button")?.focus({ preventScroll: true });
    Lanceur.retenirRetour(cible);
    if (!Mouv.reduit())
      menu.animate(
        [
          { opacity: 0, scale: ".94" },
          { opacity: 1, scale: "1" },
        ],
        { duration: 160, easing: "ease-out" }
      );
  },
  /* un clic de la barre de menus qui concerne l'appli : un message à sa page (le pont le donne à qui l'écoute) */
  signaler(scene, evenement, donnees = {}) {
    try {
      scene.cadre.contentWindow.postMessage({ pont: "ma-classe", evenement, donnees }, "*");
    } catch (e) {
      JournalErreurs.rattrapee(e, "applis:signaler");
    }
  },
  /* ce que l'appli déclare pour son en-tête : seulement du texte court, des icônes de Glacis connues */
  barreSure(declaration) {
    const texte = (valeur, n) => (typeof valeur === "string" && valeur.trim() ? valeur.trim().slice(0, n) : null);
    const modes = (Array.isArray(declaration?.modes) ? declaration.modes.slice(0, 6) : [])
      .map(mode => ({
        id: texte(mode?.id, 40),
        nom: texte(mode?.nom, 28),
        icone: typeof mode?.icone === "string" && Object.hasOwn(ICONES, mode.icone) ? mode.icone : null,
      }))
      .filter(mode => mode.id && mode.nom);
    return {
      modes,
      mode: modes.some(mode => mode.id === declaration?.mode) ? declaration.mode : modes[0]?.id || null,
      reglages: texte(declaration?.reglages, 60),
      aide: texte(declaration?.aide, 60),
    };
  },
  /* bord à bord : la capsule se pose juste à gauche de l'heure, qui reste en haut à droite */
  placerCapsule() {
    const rectHorloge = $("#horlogeBandeau")?.getBoundingClientRect(),
      cap = $("#appliBar");
    if (cap && rectHorloge?.width) cap.style.right = Math.max(8, innerWidth - rectHorloge.left + 6) + "px";
  },
  /* l'icône grandit jusqu'à la place de l'appli, puis s'efface */
  animerLancement(depart, image) {
    // pas d'animation en mouvement réduit, ni sans point de départ connu ou sans image
    if (Mouv.reduit() || !depart?.width || !image) return;
    const rectApplis = $("#vApplis").getBoundingClientRect(),
      iconeZoom = el("div", { class: "apZoom", "aria-hidden": "true" });
    iconeZoom.append(image);
    Object.assign(iconeZoom.style, {
      left: depart.left + "px",
      top: depart.top + "px",
      width: depart.width + "px",
      height: depart.height + "px",
    });
    document.body.append(iconeZoom);
    // l'icône se déplace et grandit jusqu'à la zone de l'appli, puis s'efface
    const echelleX = rectApplis.width / depart.width,
      echelleY = rectApplis.height / depart.height;
    iconeZoom
      .animate(
        [
          { transform: "none", borderRadius: "23%", opacity: 1 },
          {
            transform: `translate(${rectApplis.left - depart.left}px, ${rectApplis.top - depart.top}px) scale(${echelleX}, ${echelleY})`,
            borderRadius: `${28 / Math.min(echelleX, echelleY)}px`,
            opacity: 1,
            offset: 0.75,
          },
          {
            transform: `translate(${rectApplis.left - depart.left}px, ${rectApplis.top - depart.top}px) scale(${echelleX}, ${echelleY})`,
            opacity: 0,
          },
        ],
        { duration: 520, easing: "cubic-bezier(.3,.75,.2,1)", fill: "forwards" }
      )
      .finished.then(
        () => iconeZoom.remove(),
        () => iconeZoom.remove()
      );
    // en même temps, la zone de l'appli reste invisible un moment, puis apparaît en fondu
    $("#vApplis").animate(
      [
        { opacity: 0, transform: "scale(.97)" },
        { opacity: 0, offset: 0.45 },
        { opacity: 1, transform: "none" },
      ],
      { duration: 520, easing: "ease-out" }
    );
  },
  /* quitter l'appli affichée, ou celle d'identifiant id (tuile du dock) */
  quitterScene(retour, id = null) {
    const scene = id ? this.ouverte(id) : this.scene;
    if (!scene) return;
    const affichee = scene === this.scene && vue === "appli";
    /** Retire l'appli : ferme son cadre, libère son adresse et revient à la Journée s'il n'en reste plus. */
    const finir = () => {
      scene.cadre.remove();
      if (scene.url) URL.revokeObjectURL(scene.url);
      this.scenes = this.scenes.filter(autreScene => autreScene !== scene);
      if (this.scene === scene) this.scene = null;
      if (affichee && vue === "appli") afficherVue("journee", { force: true }); // plus rien à montrer ici
      this.allumerBouton();
      Lanceur.rendre();
      if (vue === "appli" && this.scene) this.poserBarre(); // une autre appli reste affichée : ses onglets sans celle-ci
    };
    if (retour && affichee && !Mouv.reduit())
      $("#vApplis")
        .animate(
          [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "scale(.94)" },
          ],
          { duration: 220, easing: "cubic-bezier(.4,0,1,1)" }
        )
        .finished.then(finir, finir);
    else finir();
  },
});

export { APPLIS_INTEGREES };
