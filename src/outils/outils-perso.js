/* Outils personnels : une image (ou plusieurs faces) affichée dans une fenêtre, créée par l'enseignant.
   Couche : fonctions (outils/).
   Données : écrit la section « outilsPerso » des préférences et range les images dans le dossier « reglages/outils » de
     la classe ; lit « liens » (sites) pour la section des Réglages.
   Accroches : déclare la source « p: » du dock (Lanceur.declarerSource) ; sectionLiens est le bloc « Sites » des
     Réglages.
   Boucle admise avec outils.js : la boîte à outils montre ces outils, qui la redessinent (Outils.rendre)
     quand on en ajoute ou en modifie un. */
import { DonneesFermees } from "../coeur/donnees-fermees.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { iconeOutil } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { Lanceur } from "../coeur/lanceur.js";
import { rendreLiensBarre, Sites } from "../coeur/liens-barre.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Store } from "../coeur/stockage.js";
import { rendreEd } from "./outils-perso-editeur.js";
import { brancherLiens, ligneLien } from "./outils-perso-liens.js";

/** Un onglet d'un outil personnel : son identifiant (« f1 »), son nom, verrouillé ou non.
 *  @typedef {{ id: string, nom: string, verrou?: boolean }} OngletDOutil */
/** Un outil personnel, tel que les préférences le gardent : nom, icône, description, un onglet par image.
 *  @typedef {{ id: string, nom: string, icone: string, desc?: string, faces: OngletDOutil[] }} OutilPersonnel */
/** La fenêtre ouverte d'un outil : l'onglet montré, les repères posés sur l'image (en parts de sa largeur et de sa
 *  hauteur), le mode « verrouiller ». @typedef {{ face?: string, reperes: PointXY[], verrous?: boolean }} SuiviDOutil */
/** Les outils personnels : images (une ou plusieurs faces) créées par l'enseignant et affichées en fenêtre. */
const OutilsPerso = {
  /** Les adresses temporaires des images, par outil et par onglet (clé « outil-onglet »).
   *  @type {Record<string, string>} */
  urls: {},
  /** L'état de chaque outil ouvert : onglet choisi, repères posés, onglets verrouillés visibles.
   *  @type {Record<string, SuiviDOutil>} */
  etat: {},
  /** Les images choisies dans le formulaire, pas encore enregistrées, par onglet.
   *  @type {Record<string, File>} */
  attente: {},
  /** L'outil en cours d'écriture dans le formulaire (une copie, enregistrée à la validation). */
  brouillon: /** @type {OutilPersonnel | undefined} */ (undefined),
  /** Vrai si le formulaire crée un outil. */
  nouveau: false,
  /** Le corps du formulaire ouvert. */
  corpsEd: /** @type {HTMLElement | undefined} */ (undefined),
  /** Les onglets retirés dans le formulaire : leurs images sont effacées à la validation. */
  retires: /** @type {string[] | undefined} */ (undefined),
  /** La liste des outils personnels enregistrés dans les préférences. @returns {OutilPersonnel[]} */
  liste() {
    /* le « Piano de lecture » d'origine est retiré (décision du 19 novembre 2026) : il n'est plus créé d'office et
       l'ancien outil disparaît de la liste ; ses images restent dans le dossier (reglages/piano, reglages/outils) */
    const gardes = () => /** @type {OutilPersonnel[]} */ (Prefs.lire().outilsPerso || []);
    if (gardes().some(outil => outil.id === "piano"))
      Prefs.ecrire({ outilsPerso: gardes().filter(outil => outil.id !== "piano") });
    return gardes();
  },
  /** @param {OutilPersonnel[]} liste */
  enregistrer(liste) {
    Prefs.ecrire({ outilsPerso: liste });
  },
  /** @param {string} id */
  get(id) {
    return this.liste().find(outil => outil.id === id);
  },
  /**
   * @param {string} id
   * @param {string} onglet
   */
  nomFichier(id, onglet) {
    return `${id}-${onglet}`;
  },
  /** L'adresse de l'image d'un onglet : cherchée dans le dossier, sinon dans le navigateur (null s'il n'y en a
   *  pas).
   * @param {string} id
   * @param {string} onglet
   */
  async image(id, onglet) {
    const k = this.nomFichier(id, onglet);
    if (this.urls[k]) return this.urls[k];
    let /** @type {?Blob} */ blob = null;
    if (Store.dir) {
      try {
        const dossier = await Store.sousDossier(["reglages", "outils"], false);
        for await (const [nom, entree] of dossier.entries())
          if (entree.kind === "file" && nom.startsWith(k + ".")) {
            blob = await entree.getFile();
            break;
          }
      } catch {
        // dossier absent : aucun fichier à retenir
      }
      if (blob) DossierRetenu.set("outil-" + k, blob);
    }
    if (!blob) blob = await DossierRetenu.get("outil-" + k);
    return blob ? (this.urls[k] = URL.createObjectURL(blob)) : null;
  },
  /** Libère l'adresse temporaire de l'image d'un onglet (sans effet s'il n'y en a pas).
   *  @param {string} k */
  oublierAdresse(k) {
    URL.revokeObjectURL(this.urls[k]);
    delete this.urls[k];
  },
  /** Enregistre l'image d'un onglet dans le navigateur et, s'il y a un dossier, dans ses réglages.
   *  @param {string} id
   *  @param {string} onglet
   *  @param {File} fichier */
  async ecrireImage(id, onglet, fichier) {
    const k = this.nomFichier(id, onglet);
    await DossierRetenu.set("outil-" + k, fichier);
    this.oublierAdresse(k);
    if (!Store.dir) return;
    try {
      const dossier = await Store.sousDossier(["reglages", "outils"], true);
      for await (const [nom] of dossier.entries()) if (nom.startsWith(k + ".")) await dossier.removeEntry(nom);
      const ext = (fichier.name?.match(/\.[a-z0-9]+$/i) || [".png"])[0].toLowerCase();
      const fichierEcrit = await dossier.getFileHandle(k + ext, { create: true });
      const ecriture = await fichierEcrit.createWritable();
      await ecriture.write(fichier);
      await ecriture.close();
    } catch (e) {
      toast(
        "Image gardée dans ce navigateur, mais pas copiée dans le dossier (" + /** @type {Error} */ (e).message + ").",
        "warn"
      );
    }
  },
  /** Efface l'image d'un onglet du navigateur et du dossier.
   *  @param {string} id
   *  @param {string} onglet */
  async effacerImage(id, onglet) {
    const k = this.nomFichier(id, onglet);
    DossierRetenu.set("outil-" + k, null);
    this.oublierAdresse(k);
    if (Store.dir) {
      try {
        const dossier = await Store.sousDossier(["reglages", "outils"], false);
        for await (const [nom] of dossier.entries()) if (nom.startsWith(k + ".")) await dossier.removeEntry(nom);
      } catch {
        // dossier absent : rien à supprimer
      }
    }
  },
  /** ---------- la fenêtre de l'outil ----------
   *  @param {string} id */
  ouvrir(id) {
    const outil = this.get(id);
    if (!outil) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    Panneaux.basculer(
      "o-" + id,
      {
        titre: outil.nom,
        icone: outil.icone,
        largeur: 62,
        h: 34,
        x: (innerWidth - 6.2 * rem - 62 * rem) / 2,
        y: 6 * rem,
        agrandir: true,
      },
      (corps, panneau) => {
        panneau.classList.add("fenetreOutilPersonnel");
        panneau.addEventListener("taille", () => setTimeout(() => this.ajuster(corps), 50));
        new ResizeObserver(() => this.ajuster(corps)).observe(corps);
        this.rendre(id);
      }
    );
  },
  /** les onglets d'un outil à plusieurs images, puis le cadenas qui passe en mode « verrouiller »
   *  @param {OutilPersonnel} outil
   *  @param {SuiviDOutil} suivi */
  ongletsHtml(outil, suivi) {
    const titreDuCadenas = suivi.verrous
      ? "Terminer : les onglets s'ouvrent de nouveau d'un clic"
      : "Verrouiller ou déverrouiller des onglets (un onglet verrouillé ne s'ouvre pas)";
    return html`${outil.faces.map(onglet => this.ongletHtml(onglet, suivi))}<button class="btn${suivi.verrous ? " on" : ""}" data-verrous aria-pressed="${!!suivi.verrous}"
      title="${titreDuCadenas}" aria-label="Verrouiller des onglets">${svg("verrou", "iconeSvg")}</button>`;
  },
  /** un onglet : choisi ou non, verrouillé ou non ; en mode « verrouiller », un clic change son verrou
   *  @param {OngletDOutil} onglet
   *  @param {SuiviDOutil} suivi */
  ongletHtml(onglet, suivi) {
    const geste = onglet.verrou ? "déverrouiller" : "verrouiller",
      icone = onglet.verrou ? "verrou" : "deverrou";
    const bulleDeLOnglet = suivi.verrous
      ? `Clic : ${geste} cet onglet`
      : "Clic droit, ou le cadenas : verrouiller / déverrouiller un onglet";
    const cadenas = onglet.verrou || suivi.verrous ? svg(icone, "iconeSvg iconeDansTexte") : "";
    return html`<button class="btn${onglet.id === suivi.face && !suivi.verrous ? " on" : ""}${onglet.verrou ? " verrou" : ""}" data-onglet-identifiant="${onglet.id}"
      aria-pressed="${suivi.verrous ? !!onglet.verrou : onglet.id === suivi.face}" title="${bulleDeLOnglet}">${cadenas}${onglet.nom || "Sans nom"}</button>`;
  },
  /** Dessine la fenêtre d'un outil : onglets, image, repères ; branche le verrouillage des onglets (le cadenas
   *  fait passer les onglets en mode « verrouiller » ; le clic droit reste possible).
   * @param {string} id
   */
  async rendre(id) {
    const corps = /** @type {?HTMLElement} */ (panneauOuvert("o-" + id)?.querySelector(".panneauCorps")),
      outil = this.get(id);
    if (!corps || !outil) return;
    const suivi = (this.etat[id] ||= { face: outil.faces[0]?.id, reperes: [] });
    // si la face affichée est verrouillée ou a disparu, on passe à la première face ouverte
    const libres = outil.faces.filter(onglet => !onglet.verrou || outil.faces.length === 1);
    if (!libres.some(onglet => onglet.id === suivi.face)) suivi.face = (libres[0] || outil.faces[0])?.id;
    const face = outil.faces.find(onglet => onglet.id === suivi.face),
      url = face ? await this.image(id, face.id) : null;
    corps.innerHTML = html`<div class="outilPersoCorps">
      <div class="outilPersonnelOnglets" data-tour="perso.faces">
        ${outil.faces.length > 1 ? this.ongletsHtml(outil, suivi) : ""}
        <span class="small outilPersonnelAide">Clic : montrer un endroit · double-clic : effacer</span>
        <button class="btn outilPersonnelModifier" data-outil-modifier data-tour="perso.modifier" \
          title="Nom, icône, images">${svg("rouage", "iconeSvg iconeDansTexte")}Modifier l'outil</button>
      </div>
      <div class="outilPersonnelZone" data-tour="perso.zone">${
        url
          ? html`<div class="outilPersonnelImage"><img src="${url}" alt="${outil.nom}" draggable="false"></div>`
          : html`<div class="outilPersonnelVide"><p>Pas encore d'image pour cet outil.</p><button class="btn actionPrincipale" data-outil-modifier>Choisir l'image…</button></div>`
      }</div></div>`;
    $("[data-verrous]", corps)?.addEventListener("click", () => {
      suivi.verrous = !suivi.verrous;
      this.rendre(id);
    });
    // un onglet : en mode verrou il se verrouille ou se déverrouille ; verrouillé, il se secoue au lieu de s'ouvrir ; sinon la face change et les repères s'effacent
    corps.querySelectorAll("[data-onglet-identifiant]").forEach(element => {
      element.onclick = () => {
        const onglet = /** @type {string} */ (element.dataset.ongletIdentifiant);
        if (suivi.verrous) return this.basculerVerrou(id, onglet);
        if (outil.faces.find(face => face.id === onglet)?.verrou) {
          element.animate(
            [
              { transform: "translateX(0)" },
              { transform: "translateX(-4px)" },
              { transform: "translateX(4px)" },
              { transform: "translateX(0)" },
            ],
            { duration: 250 }
          );
          return;
        }
        suivi.face = onglet;
        suivi.reperes = [];
        this.rendre(id);
      };
      element.addEventListener("contextmenu", clic => {
        clic.preventDefault();
        this.basculerVerrou(id, /** @type {string} */ (element.dataset.ongletIdentifiant));
      });
    });
    corps.querySelectorAll("[data-outil-modifier]").forEach(element => (element.onclick = () => this.editer(id)));
    const image = /** @type {HTMLImageElement | null} */ ($(".outilPersonnelImage img", corps));
    if (image) {
      image.onload = () => this.ajuster(corps);
      if (image.complete) this.ajuster(corps);
      const box = /** @type {ElementDePage} */ ($(".outilPersonnelImage", corps));
      box.addEventListener("click", clic => {
        const rect = box.getBoundingClientRect();
        if (suivi.reperes.length >= 2) suivi.reperes = [];
        suivi.reperes.push({ x: (clic.clientX - rect.left) / rect.width, y: (clic.clientY - rect.top) / rect.height });
        this.reperes(corps, suivi);
      });
      box.addEventListener("dblclick", clic => {
        clic.preventDefault();
        suivi.reperes = [];
        this.reperes(corps, suivi);
      });
      this.reperes(corps, suivi);
    }
  },
  /** Verrouille ou déverrouille un onglet (au moins un reste ouvert).
   *  @param {string} id
   *  @param {string} onglet */
  basculerVerrou(id, onglet) {
    const liste = structuredClone(this.liste()),
      outil = liste.find(outilPerso => outilPerso.id === id),
      ongletVise = outil?.faces.find(face => face.id === onglet);
    if (!outil || !ongletVise) return;
    if (!ongletVise.verrou && outil.faces.filter(face => !face.verrou).length <= 1)
      return toast("Au moins un onglet doit rester ouvert.", "warn");
    ongletVise.verrou = !ongletVise.verrou;
    if (!ongletVise.verrou) delete ongletVise.verrou;
    this.enregistrer(liste);
    this.rendre(id);
    $("#panneau-reglages .panneauCorps")?._rendre?.();
  },
  /** Ajuste la taille de l'image à la zone, sans la déformer.
   *  @param {HTMLElement} corps */
  ajuster(corps) {
    const zone = $(".outilPersonnelZone", corps),
      image = /** @type {HTMLImageElement | null} */ ($(".outilPersonnelImage img", corps)),
      box = /** @type {ElementDePage} */ ($(".outilPersonnelImage", corps));
    if (!zone || !image || !image.naturalWidth) return;
    const rapport = image.naturalWidth / image.naturalHeight,
      w = Math.min(zone.clientWidth, zone.clientHeight * rapport);
    box.style.width = w + "px";
    box.style.height = w / rapport + "px";
  },
  /** Dessine les repères posés sur l'image (deux au plus).
   *  @param {HTMLElement} corps
   *  @param {SuiviDOutil} suivi */
  reperes(corps, suivi) {
    const box = $(".outilPersonnelImage", corps);
    if (!box) return;
    box.querySelectorAll(".repereOutil").forEach(element => element.remove());
    suivi.reperes.forEach((repere, i) =>
      box.append(
        el("span", { class: "repereOutil r" + (i + 1), style: `left:${repere.x * 100}%;top:${repere.y * 100}%` })
      )
    );
  },
  /** ---------- création / modification ----------
   *  @param {?string} id */
  editer(id) {
    // les outils ajoutés et leurs images sont à l'enseignant : un remplaçant s'en sert sans les changer
    if (ModeRemplacant.actif()) return DonneesFermees.dire("Modifier un outil personnel");
    const exist = id ? this.get(id) : null;
    this.brouillon = exist
      ? structuredClone(exist)
      : { id: "t" + Date.now().toString(36), nom: "", icone: "image", faces: [{ id: "f1", nom: "" }] };
    this.nouveau = !exist;
    this.attente = {};
    const faces = this.brouillon.faces;
    Panneaux.fermer("editionOutilPerso");
    Panneaux.ouvrir(
      "editionOutilPerso",
      {
        titre: exist ? "Modifier l'outil" : "Nouvel outil",
        icone: "outils",
        largeur: 54,
        h: Math.min(52, 44 + Math.max(0, faces.length - 1) * 4),
      },
      corps => {
        this.corpsEd = corps;
        rendreEd(this);
      }
    );
  },
};

/** Remplit la section « Sites » des Réglages : liste des liens, ajout, suppression, façon d'ouvrir chaque site.
 *  @param {HTMLElement} contenu le contenu des Réglages qui porte la zone `#reglagesSitesInternet` */
function sectionLiens(contenu) {
  const zone = $("#reglagesSitesInternet", contenu);
  if (!zone) return;
  /** Dessine la liste des sites et le formulaire d'ajout. */
  const rendre = () => {
    const liens = Prefs.lire().liens || [],
      dessin = (/** @type {string} */ nom) => svg(nom, "iconeSvg iconeDansTexte");
    zone.innerHTML = html`<div class="applis listeDesLiens">${liens.length ? "" : html`<div class="small">Aucun site enregistré.</div>`}</div>
      <div class="ligne"><input type="text" id="lienNom" placeholder="Nom (ex. Mon ENT)" style="min-width:11rem"><input type="text" id="lienAdresse" placeholder="Adresse : https://…"
        style="flex:1;min-width:14rem"><button class="btn" id="lienAjouter">Ajouter</button></div>
      <p class="small">Un clic sur le premier bouton change la façon d'ouvrir le site : ↗ navigateur : le navigateur de l'ordinateur (Chrome, Edge…), pas Glacis (c'est le choix des nouveaux \
sites) · ▣ ici : dans Glacis (les 2 derniers ouverts restent en arrière-plan) · ⧉ fenêtre : dans sa propre fenêtre (si un site refuse de s'afficher dans Glacis). \
${dessin("micro")}: autoriser le micro et la \
caméra · ${dessin("dupliquer")}: autoriser le site à lire le presse-papiers (son bouton « Coller » ; \
Ctrl+V colle toujours) · \
${dessin("epingle")}: dans le menu « Sites » de la barre du haut · clic sur l'icône : la changer (icône, \
couleur ou lettres). Un site se garde aussi dans le dock : clic droit sur lui dans Explorer ou dans le menu « Sites ».</p>`;
    const grille = /** @type {ElementDePage} */ ($(".applis", zone));
    liens.forEach((lien, i) => grille.append(ligneLien(lien, i)));
    /** Enregistre la liste modifiée par « modification », puis redessine tout.
     *  @type {import("./outils-perso-liens.js").ModifierLesSites} */
    const modifierLesSites = modification => {
      Sites.enregistrer(modification(Prefs.lire().liens || []));
      rendre();
      rendreLiensBarre();
      Lanceur.rendre();
    };
    brancherLiens(zone, liens, modifierLesSites);
  };
  rendre();
}
/* les outils de l'enseignant dans le dock (coeur/lanceur.js) : clés « p:… » ; leur fenêtre est « o-… » */
Lanceur.declarerSource("p:", {
  /** L'élément d'un outil personnel dans le dock. */
  element(id, cle) {
    const outil = OutilsPerso.liste().find(outilPerso => outilPerso.id === id);
    return outil
      ? {
          cle,
          act: "o-" + id,
          nom: outil.nom,
          tuile: iconeOutil(cle, outil.icone),
          ouvrir: () => OutilsPerso.ouvrir(id),
        }
      : null;
  },
  clePanneau: id => (id.startsWith("o-") ? "p:" + id.slice(2) : null),
});

export { OutilsPerso, sectionLiens };
