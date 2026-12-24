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
import { Mouv } from "../coeur/animations.js";
import { AppliBureau } from "../coeur/appli-bureau.js";
import { CONSTRUCTION } from "../coeur/construction.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html, paquetDeLaPage } from "../coeur/page.js";
import { couleurDeCharte } from "../coeur/palette.js";
import { Store } from "../coeur/stockage.js";
import { afficherVue, vue } from "../coeur/vues.js";

/** La fiche « appli.json » d'une appli posée à la main (docs/APPLIS.md) : les champs qu'elle peut donner ; chacun est
 *  vérifié avant emploi.
 *  @typedef {{nom?: string, description?: string, version?: string, auteur?: string, couleur?: string, entree?: string,
 *    icone?: string, permissions?: string[]}} FicheDAppli */
/** Une appli livrée avec Glacis, telle que build/construire.py la range (applis_integrees) : « icone » est une image en
 *  adresse « data: » (vide s'il n'y en a pas), « fiche » le texte de son appli.json, « paquet » sa page compressée.
 *  @typedef {{id: string, nom: string, version: string, description: string, couleur: string, auteur: string,
 *    permissions: string[], entree: string, iconeNom: string, icone: string, fiche: string, paquet: string}} AppliIntegree */
/** Une appli d'Explorer : livrée avec Glacis (integree), ou posée à la main dans « Applis » (application Windows) : un
 *  dossier, ou une page seule (dossier null) ; « h » est ce dossier ou ce fichier.
 *  @typedef {{id: string, nom: string, dossier: ?string, entree: string, description?: string, version?: string,
 *    auteur?: string, couleur?: string, permissions?: ?(string[]), integree?: AppliIntegree, iconeFichier?: string,
 *    h?: EntreeDeLaClasse}} Appli */
/** Une appli ouverte : son appli, son cadre, l'adresse à défaire (copie locale de la page), la barre qu'elle a
 *  déclarée et l'adresse de son icône.
 *  @typedef {{appli: Appli, cadre: HTMLIFrameElement, url: ?string, barre: ?import("./applis-barre.js").BarreDeLAppli,
 *    icone: ?string}} SceneAppli */
/** Lire les applis, les lancer, les montrer, les quitter : la partie de Applis écrite ici.
 *  @typedef {{
 *    joli(n: string): string, integrees(): Appli[], lireApplis(): Promise<Appli[]>,
 *    appliDuDossier(nom: string, h: DossierDeLaClasse): Promise<?Appli>,
 *    champsDeLaFiche(fiche: FicheDAppli, nom: string): {nom: string, description: string, version: string,
 *      auteur: string, couleur: string},
 *    ficheDeLAppli(nom: string, h: DossierDeLaClasse, fichiers: string[]): Promise<FicheDAppli>,
 *    teinte(appli: {id: string}): number, iconeAppli(appli: Appli, classe?: string): MorceauHtml,
 *    imageAppli(appli: Appli): Promise<?string>, idDonnees(appli: Appli): string,
 *    pageIntegree(appli: Appli): Promise<string>, deposer(appli: Appli): Promise<void>,
 *    adresse(appli: Appli): Promise<{url: string, local: boolean}>, liberer(): void,
 *    ouverte(id: string): ?SceneAppli, lancer(appli: Appli, tuile?: ?HTMLElement): Promise<void>,
 *    montrer(depart?: ?DOMRect, image?: ?Node): void, animerLancement(depart?: ?DOMRect, image?: ?Node): void,
 *    quitterScene(retour?: boolean, id?: ?string): void,
 *  }} MembresDuLancement */

/** Les deux couleurs du dégradé d'une pastille en lettres, tirées de la teinte propre à l'appli. */
const COULEURS_VIGNETTE_APPLI = Object.freeze({
  haut: (/** @type {number} */ teinte) => `hsl(${teinte} 82% 62%)`,
  bas: (/** @type {number} */ teinte) => `hsl(${(teinte + 14) % 360} 76% 47%)`,
});

/** Les applis livrées avec Glacis (construites depuis atelier-applis/), reçues à la construction (coeur/construction.js). */
const APPLIS_INTEGREES = /** @type {AppliIntegree[]} */ (CONSTRUCTION.applisIntegrees); // construites depuis atelier-applis/, reçues à la construction (coeur/construction.js)
/** Ce que toute appli peut faire dans son cadre : plein écran, son, copier, garder l'écran allumé. */
const PERMISSIONS_DE_BASE = ["fullscreen", "autoplay", "clipboard-write", "screen-wake-lock"];
/** Ce qu'une appli n'a que si sa fiche le demande (« permissions » d'appli.json, docs/APPLIS.md § 2.3). */
const PERMISSIONS_A_DEMANDER = ["microphone", "camera", "clipboard-read"];

/* les fichiers d'icône qu'une appli peut avoir, dans l'ordre : celui que nomme sa fiche, puis les noms habituels */
/** @param {FicheDAppli} fiche */
function iconesPossibles(fiche) {
  return [fiche.icone, "icone.png", "icone.svg", "icone.webp", "icone.jpg", "icon.png", "icon.svg"];
}
/** Les permissions demandées par une fiche d'appli : celles de la liste permise, ou null si la fiche n'en dit rien.
 *  @param {FicheDAppli} fiche @returns {string[] | null} */
function permissionsDemandees(fiche) {
  if (!Array.isArray(fiche?.permissions)) return null;
  return fiche.permissions.filter(
    /** @param {string} permission */ permission => PERMISSIONS_A_DEMANDER.includes(permission)
  );
}

/** L'attribut « allow » du cadre d'une appli. Une appli posée à la main dont la fiche ne dit rien garde tout, comme
 *  avant ; une appli intégrée n'a que ce qu'elle demande (audit de sécurité du 3 décembre 2026, constat C3).
 *  @param {Appli} appli @returns {string} */
function autorisationsDuCadre(appli) {
  const demandees = appli.permissions ?? (appli.integree ? [] : PERMISSIONS_A_DEMANDER);
  return [...PERMISSIONS_DE_BASE, ...demandees].join("; ");
}
Applis.declarerPartie(
  /** @satisfies {MembresDuLancement & ThisType<import("./applis.js").Explorer>} */ ({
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
      /** @type {Appli[]} */
      const out = this.integrees();
      const tri = /** @param {Appli[]} liste */ liste =>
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
      for await (const [nom, poignee] of dossierApplis.entries()) {
        if (nom.startsWith(".") || nom.startsWith("_") || out.some(appli => appli.integree && appli.id === nom))
          continue;
        if (poignee.kind === "file" && /\.html?$/i.test(nom)) {
          out.push({ id: nom, dossier: null, entree: nom, nom: this.joli(nom.replace(/\.html?$/i, "")), h: poignee });
          continue;
        }
        if (poignee.kind !== "directory") continue;
        const appli = await this.appliDuDossier(nom, poignee);
        if (appli) out.push(appli);
      }
      return (this.liste = tri(out));
    },
    /* une appli posée dans son dossier : sa fiche « appli.json » si elle en a une, sa page d'entrée et son icône ; rien
     pour un dossier sans page (ex. ancien « donnees ») */
    async appliDuDossier(nom, h) {
      /** @type {string[]} */
      const fichiers = [];
      for await (const [nomTrouve, contenu] of h.entries()) if (contenu.kind === "file") fichiers.push(nomTrouve);
      const fiche = await this.ficheDeLAppli(nom, h, fichiers);
      /** @type {string | null | undefined} */
      let entree = typeof fiche.entree === "string" && fichiers.includes(fiche.entree) ? fiche.entree : null;
      entree ||=
        fichiers.find(fichier => /^index\.html?$/i.test(fichier)) ||
        fichiers.find(fichier => /\.html?$/i.test(fichier));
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
        couleur: /^#[0-9a-f]{6}$/i.test(fiche.couleur || "") ? /** @type {string} */ (fiche.couleur) : "",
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
    /** La pastille de l'appli : ses deux premières lettres sur une couleur qui lui est propre.
     *  @param {Appli} appli @param {string} [classe] navLettres pour la même pastille dans le dock
     *  @returns {MorceauHtml} */
    iconeAppli(appli, classe = "vignetteAppli iconeEnLettres") {
      const h = this.teinte(appli),
        lettres = (appli.nom.match(/[\p{L}\p{N}]/gu) || ["?"]).slice(0, 2).join("");
      const fond = appli.couleur
        ? `--g1:color-mix(in srgb, ${appli.couleur} 70%, ${couleurDeCharte("blanc")});--g2:${appli.couleur}`
        : `--g1:${COULEURS_VIGNETTE_APPLI.haut(h)};--g2:${COULEURS_VIGNETTE_APPLI.bas(h)}`;
      return html`<span class="${classe}" style="${fond}"><b>${lettres}</b></span>`;
    },
    /** L'adresse de l'icône de l'appli (fichier du dossier ou image intégrée), ou null. */
    async imageAppli(appli) {
      if (appli.integree) return appli.integree.icone || null;
      if (!appli.iconeFichier || !appli.dossier) return null;
      try {
        const adresse = URL.createObjectURL(
          await (await /** @type {DossierDeLaClasse} */ (appli.h).getFileHandle(appli.iconeFichier)).getFile()
        );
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
      return (await paquetDeLaPage(/** @type {AppliIntegree} */ (appli.integree).paquet)).replace(
        /<script\b[^>]*\bsrc=["']\/_ma-classe\/pont\.js["'][^>]*>\s*<\/script>/i,
        () => "<script>" + pont + "</" + "script>"
      );
    },
    /* application Windows : l'appli intégrée est déposée dans « Applis/<dossier> » (absente, ou d'une autre version) ; son
     dossier « donnees » n'est jamais touché */
    async deposer(appli) {
      const x = /** @type {AppliIntegree} */ (appli.integree),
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
      const ecrire = /** @param {string} nom @param {BufferSource|string} contenu */ async (nom, contenu) => {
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
      /** @type {string} */
      let page;
      if (appli.integree) {
        if (AppliBureau.protocole() && Store.dir) {
          await this.deposer(appli);
          return { url: await AppliBureau.urlAppli(segs), local: false };
        }
        page = await this.pageIntegree(appli);
      } else {
        if (AppliBureau.protocole()) return { url: await AppliBureau.urlAppli(segs), local: false };
        const fichier = await (
          appli.dossier
            ? await /** @type {DossierDeLaClasse} */ (appli.h).getFileHandle(appli.entree)
            : /** @type {FichierDeLaClasse} */ (appli.h)
        ).getFile();
        page = await fichier.text();
      }
      // la copie locale est défaite par revokeObjectURL quand l'appli se quitte (quitterScene)
      return { url: URL.createObjectURL(new Blob([page], { type: "text/html" })), local: true };
    },
    /** Défait les adresses des icônes tirées des dossiers des applis, quand le panneau se ferme. */
    liberer() {
      this.urls.forEach(adresse => URL.revokeObjectURL(adresse));
      this.urls = [];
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
        return toast("Impossible d'ouvrir cette appli : " + /** @type {Error} */ (e).message, "warn");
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
      elementExige("#appliCadre").append(cadre);
      /** @type {SceneAppli} */
      const scene = (this.scene = { appli: appli, cadre, url: adr.local ? adr.url : null, barre: null, icone: null });
      this.scenes.push(scene);
      this.imageAppli(appli).then(
        adresseIcone => {
          scene.icone = adresseIcone;
          if (scene === this.scene && vue === "appli") this.poserBarre();
        },
        /** @param {unknown} e */ e => JournalErreurs.rattrapee(e, "applis:icône")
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
    /* l'icône grandit jusqu'à la place de l'appli, puis s'efface */
    animerLancement(depart, image) {
      // pas d'animation en mouvement réduit, ni sans point de départ connu ou sans image
      if (Mouv.reduit() || !depart?.width || !image) return;
      const rectApplis = elementExige("#vueApplis").getBoundingClientRect(),
        iconeZoom = el("div", { class: "explorerZoom", "aria-hidden": "true" });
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
      elementExige("#vueApplis").animate(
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
        elementExige("#vueApplis")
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
  })
);

export { APPLIS_INTEGREES };
