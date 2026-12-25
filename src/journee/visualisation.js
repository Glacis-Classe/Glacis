/* VISUALISATION : ce que l'on a joint à une activité dans « Préparer › Le jour »
   (consignes, document PDF ou Word, image) s'ouvre depuis la Journée ; un site joint s'ouvre dans sa propre fenêtre
   dans l'onglet « Visualisation » de la barre de droite, juste sous « Journée ».
   Un seul contenu à la fois : le suivant ouvert le remplace. ✕ ferme l'onglet, qui disparaît.
   Les documents joints sont copiés dans le dossier de la classe : documents/journee/.
   Couche : fonctions (journee/). Emploie les séances liées (seances-liees.js), le déroulé, le plan du jour, les
     documents (fenêtre des documents, lecture Word, consignes, lireFichierClasse), le minuteur et le socle. Les fiches de
     préparation s'y inscrivent (Visu.declarerFiches).
   Données : lit les documents joints du dossier de la classe (documents/journee/) ; n'écrit rien (joindre est dans
     preparer/ressources.js).
   Accroches : écoute « journee:rendu » (les pièces jointes de « En ce moment ») ; déclare l'action « transition » de
     l'assistant.
   Pourquoi ainsi : joindre (Ressources) est un geste de Préparer (preparer/ressources.js) et la lecture des fichiers
     Word est dans documents/word-html.js. */
import { Actions } from "../coeur/actions.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { ouvrirFenetre } from "../coeur/liens-barre.js";
import { Navigation } from "../coeur/navigation.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { maintenant } from "../coeur/temps.js";
import { afficherVue, montrerJournee, vue } from "../coeur/vues.js";
import { etapesConsigne, pictoConsigne } from "../documents/consignes.js";
import { lireFichierClasse, Pdf } from "../documents/documents.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { docxHtml } from "../documents/word-html.js";
import { coursDouble } from "../eleves/eleves-et-appel.js";
import { activiteDuMoment, sontDecales } from "./avance-par-niveau.js";
import { etatJournee } from "./deroule.js";
import { autresNiveaux, enMemeTemps } from "./edt-modele.js";
import { SeancesLiees } from "./seances-liees.js";
import { Minuteur } from "../outils/minuteur.js";

/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./pieces-jointes.js").Ressource} Ressource */
/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */

/** les pictogrammes des documents joints : dessinés, comme le reste de l'appli (11 novembre 2026 : plus d'émojis) */
/** @type {Object<string, MorceauHtml>} */
const RESS_IC = { consignes: svg("liste"), doc: svg("fichier"), site: svg("globe") };
/** pictogramme d'une pièce jointe ; une séance liée prend celui du tableau ou des rituels (journee/seances-liees.js)
 *  @param {Ressource} ressource @returns {MorceauHtml} */
const iconeDeRessourceHtml = ressource => {
  if (ressource.type === "seance") return SeancesLiees.iconeHtml(ressource);
  if (ressource.type === "fiche") return svg("fichePrep");
  return RESS_IC[ressource.type] || RESS_IC.doc;
};
/** le facteur de zoom d'un appui sur « + » (1,25) ou « − » (0,8), entre 0,4 et 3 ; « 0 » revient à 1
 *  @param {number} zoom @param {number} sens @returns {number} */
function zoomApres(zoom, sens) {
  if (!sens) return 1;
  return Math.max(0.4, Math.min(3, zoom * (sens > 0 ? 1.25 : 0.8)));
}
/** la pastille d'une activité menée en même temps : « ∥ » en parallèle, sinon son niveau
 *  @param {ActiviteDuJour|undefined} origine */
function pastilleDOrigineHtml(origine) {
  if (!origine) return "";
  const marque = origine.parallele ? "∥" : origine.niveau || "";
  return html`<span class="pastilleNiveau${origine.parallele ? " pastilleParallele" : ""}">${marque}</span> `;
}
/** Ce que la visualisation appelle des fiches de préparation (preparer/fiches-preparation.js s'y inscrit).
 *  @typedef {Pick<import("../preparer/fiches-preparation.js").MembresDeFichesPrep, "trouver"|"ouvrirFenetre">} FichesVisibles */
/** La visualisation d'une pièce jointe : ouvrir (consignes et documents en fenêtre, site dans sa fenêtre, séance, fiche), libelle, fichier. */
const Visu = {
  /* les fiches de préparation (preparer/fiches-preparation.js) s'inscrivent ici : titre d'une fiche jointe, l'ouvrir en
     fenêtre (ce module n'importe pas Préparer) */
  /** @type {?FichesVisibles} */
  fiches: null,
  /** Les fiches de préparation s'inscrivent. @param {FichesVisibles} fonction */
  declarerFiches(fonction) {
    this.fiches = fonction;
  },
  /** la pièce jointe montrée (avec le titre de son activité) @type {?Ressource} */
  item: null,
  zoom: 1,
  /** le jeton du dernier dessin d'un PDF : un dessin plus récent arrête celui-ci @type {?object} */
  _jeton: null,
  /** Crée le bouton des ressources. */
  bouton() {
    let bouton = $("#boutonVisualisationLateral");
    if (bouton) return bouton;
    bouton = el(
      "button",
      {
        class: "boutonLateral boutonVisualisation hidden",
        id: "boutonVisualisationLateral",
        "data-act": "visu",
        title: "Visualisation : le document ou les consignes ouverts depuis l'Accueil",
      },
      html`${svg("loupe", "iconeSvg")}<span>Visualisation</span><i class="fermerVisualisation" title="Fermer la visualisation">✕</i>`
    );
    $('#side [data-act="journee"]')?.after(bouton);
    Navigation.habiller(bouton);
    bouton.onclick = evenement => {
      if (/** @type {Element} */ (evenement.target).closest(".fermerVisualisation")) return this.fermer();
      this.montrer();
    };
    return bouton;
  },
  /** Donne le libellé d'une ressource. @param {Ressource} ressource @returns {string} */
  libelle(ressource) {
    if (ressource.type === "fiche")
      return (
        /** @type {NonNullable<typeof Visu.fiches>} */ (this.fiches).trouver(/** @type {string} */ (ressource.id))
          ?.titre ||
        ressource.nom ||
        "Fiche de préparation"
      );
    if (ressource.type === "consignes") return ressource.titre || "Consignes";
    if (ressource.type === "site") return ressource.nom || /** @type {string} */ (ressource.url);
    if (ressource.type === "seance") return ressource.nom || "Séance";
    return (ressource.nom || "Document").replace(/\.[^.]+$/, "");
  },
  /* ouvrir une ressource (r) d'une activité (s) */
  /** consignes et documents joints s'ouvrent en fenêtre (FenDoc, fenetres.js) ; un site garde sa propre fenêtre du navigateur
   *  @param {Ressource} ressource @param {?{titre?: string}} [creneau] */
  async ouvrir(ressource, creneau) {
    if (ressource.type === "site")
      return ouvrirFenetre({ nom: ressource.nom || "site", url: /** @type {string} */ (ressource.url) });
    if (ressource.type === "seance")
      return SeancesLiees.ouvrir(/** @type {Ressource & {outil: string, id: string}} */ (ressource)); // une séance liée
    if (ressource.type === "fiche")
      return /** @type {NonNullable<typeof Visu.fiches>} */ (this.fiches).ouvrirFenetre(
        /** @type {string} */ (ressource.id)
      ); // preparer/fiches-preparation.js
    return FenDoc.ouvrir({ ...ressource, activite: creneau?.titre || "" });
  },
  montrer() {
    if (this.item) afficherVue("visu");
  },
  /** Ferme la visionneuse. */
  fermer() {
    this.item = null;
    $("#boutonVisualisationLateral")?.classList.add("hidden");
    elementExige("#zoneDeVisualisation").replaceChildren();
    elementExige("#barreDeVisualisation").replaceChildren();
    if (vue === "visu") montrerJournee();
  },
  /** un document joint, rangé dans le dossier de la classe @param {string} chemin */
  async fichier(chemin) {
    return lireFichierClasse(chemin);
  },
  /** Dessine la barre d'outils de la visionneuse. */
  barre() {
    const ressource = /** @type {Ressource} */ (this.item),
      barre = /** @type {ElementDePage} */ ($("#barreDeVisualisation"));
    const iconeHtml = RESS_IC[ressource.type] || RESS_IC.doc;
    const activite = ressource.activite && html` <span class="small">· ${ressource.activite}</span>`;
    const boutonsDeZoom =
      ressource.type === "doc" &&
      html`<button class="btn" data-zoom="-1" title="Plus petit">${svg("zoomMoins")}</button>\
<button class="btn" data-zoom="0" title="Toute la largeur">Largeur</button>\
<button class="btn" data-zoom="1" title="Plus grand">${svg("zoomPlus")}</button>`;
    barre.innerHTML = html`<span class="titreVisualisation">${iconeHtml} <b>${this.libelle(ressource)}</b>${activite}</span><span style="flex:1"></span>
      ${boutonsDeZoom}
      <button class="btn" id="boutonRetourAccueil">${svg("precedent")} Accueil</button>\
<button class="btn" id="boutonFermerVisualisation" title="Fermer la visualisation">${svg("fermer")} Fermer</button>`;
    barre.querySelectorAll("[data-zoom]").forEach(
      (/** @type {HTMLElement} */ element) =>
        (element.onclick = () => {
          const k = +(/** @type {string} */ (element.dataset.zoom));
          this.zoom = zoomApres(this.zoom, k);
          this.rendre(true);
        })
    );
    elementExige("#boutonRetourAccueil", barre).onclick = () => montrerJournee();
    elementExige("#boutonFermerVisualisation", barre).onclick = () => this.fermer();
  },
  /** Dessine le contenu de la visionneuse. @param {boolean} [zoom] seulement le zoom a changé */
  async rendre(zoom) {
    const ressource = this.item,
      zone = /** @type {ElementDePage} */ ($("#zoneDeVisualisation"));
    if (!ressource) return;
    this.barre();
    if (ressource.type === "consignes") {
      const etapes = etapesConsigne(/** @type {string} */ (ressource.texte));
      const liste = etapes.length
        ? etapes.map(
            etape =>
              html`<li><span class="pictoEtapeAutonomie">${svg(pictoConsigne(etape))}</span><span>${etape}</span></li>`
          )
        : html`<li class="vide">Pas de consigne écrite.</li>`;
      zone.innerHTML = html`<div class="visualisationAutonomie"><ol class="etapesAutonomie">${liste}</ol></div>`;
      return;
    }
    // un document : PDF, Word ou image, lu dans le dossier de la classe
    if (!zoom) zone.innerHTML = html`<div class="documentMessage">Ouverture…</div>`;
    try {
      const fichier =
        ressource.fichier instanceof Blob
          ? ressource.fichier
          : await this.fichier(/** @type {string} */ (ressource.chemin));
      if (/\.pdf$/i.test(/** @type {string} */ (ressource.nom)))
        return this.pdf(zone, await fichier.arrayBuffer(), zoom);
      if (/\.docx$/i.test(/** @type {string} */ (ressource.nom))) {
        if (zoom) {
          $(".visualisationWord", zone)?.style.setProperty("--vz", String(this.zoom));
          return;
        }
        const documentHtml = await docxHtml(await fichier.arrayBuffer());
        zone.innerHTML = html`<div class="visualisationWordCadre"><div class="visualisationWord" style="--vz:${this.zoom}">${html.brut(documentHtml)}</div></div>`;
        return;
      }
      if (/\.(png|jpe?g|gif|webp|svg)$/i.test(/** @type {string} */ (ressource.nom))) {
        const adresse = URL.createObjectURL(fichier);
        zone.innerHTML = html`<div class="imageVisionneuse"><img src="${adresse}" alt="${ressource.nom}" style="max-width:${100 * this.zoom}%"></div>`;
        // l'image affichée garde ses pixels : l'adresse blob: est libérée dès qu'elle est chargée (ou refusée)
        const image = /** @type {HTMLImageElement} */ ($(".imageVisionneuse img", zone));
        image.onload = image.onerror = () => URL.revokeObjectURL(adresse);
        return;
      }
      zone.innerHTML = html`<div class="documentMessage">Ce type de fichier ne peut pas être affiché ici.</div>`;
    } catch (e) {
      zone.innerHTML = html`<div class="documentMessage">Document introuvable ou illisible (${ressource.nom || ""}). \
Il a peut-être été déplacé du dossier « documents/journee ».</div>`;
    }
  },
  /** PDF : toutes les pages, l'une sous l'autre, à la largeur de l'écran (× zoom)
   *  @param {HTMLElement} zone @param {ArrayBuffer} buf @param {boolean} [zoom] */
  async pdf(zone, buf, zoom) {
    if (!(await Pdf.charger())) throw new Error("lecteur PDF absent");
    const anc = $(".visualisationPdf", zone),
      doc = await Pdf.ouvrir(buf),
      defilement = zoom && anc ? anc.scrollTop / Math.max(1, anc.scrollHeight) : 0;
    const pixels =
      zoom && anc && anc.scrollWidth > anc.clientWidth ? (anc.scrollLeft + anc.clientWidth / 2) / anc.scrollWidth : 0.5;
    const box = el("div", { class: "visualisationPdf" });
    zone.replaceChildren();
    zone.append(box);
    FenDoc.panoramique(box);
    const largeurCible = Math.max(300, (zone.clientWidth - 60) * this.zoom),
      jeton = (this._jeton = {});
    for (let n = 1; n <= Math.min(doc.numPages, 60); n++) {
      if (this._jeton !== jeton) return;
      const page = await doc.getPage(n),
        vueBase = page.getViewport({ scale: 1 }),
        echelle = largeurCible / vueBase.width,
        dpr = Math.min(2, window.devicePixelRatio || 1),
        vueRendu = page.getViewport({ scale: echelle * dpr });
      const toile = document.createElement("canvas");
      toile.width = Math.floor(vueRendu.width);
      toile.height = Math.floor(vueRendu.height);
      toile.style.width = Math.round(largeurCible) + "px";
      toile.style.height = Math.round(vueBase.height * echelle) + "px";
      box.append(toile);
      await page.render({ canvasContext: toile.getContext("2d"), viewport: vueRendu }).promise;
      if (n === 1) {
        if (defilement) box.scrollTop = defilement * box.scrollHeight;
        if (box.scrollWidth > box.clientWidth) box.scrollLeft = pixels * box.scrollWidth - box.clientWidth / 2;
      }
    }
  },
};

/* ---------- la Journée : les boutons de l'activité en cours ---------- */
/** Les activités du moment, dans l'ordre des boutons : celle de la classe, puis (de) celles qui ont lieu en même temps, en
 *  parallèle ∥ ou à d'autres niveaux ; quand les niveaux sont décalés, celles que chacun fait. sansFiche : sa fiche de
 *  préparation a déjà son bouton, au pied de la carte ou de la colonne de son niveau (carte-moment.js).
 *  @param {EtatDeLaJournee} e @returns {Array<{creneau: ActiviteDuJour, de?: ActiviteDuJour, sansFiche?: boolean}>} */
function activitesDuMoment(e) {
  const creneau = e.plan[e.i],
    jourAffiche = e.jour || maintenant(),
    paralleles = enMemeTemps(jourAffiche, creneau);
  /** @param {ActiviteDuJour[]} autres */
  const enPlus = autres => [
    ...paralleles.map(autre => ({ creneau: autre, de: autre })),
    ...autres.map(autre => ({ creneau: autre, de: autre, sansFiche: true })),
  ];
  if (e.niveaux && sontDecales(e.niveaux))
    return enPlus(e.niveaux.flatMap(place => (place.attend.length ? [] : (place.creneau?.activites ?? []))));
  const groupes = coursDouble() ? autresNiveaux(jourAffiche, creneau.debut, creneau.fin) : [];
  return [{ creneau, sansFiche: true }, ...enPlus(groupes.flatMap(groupe => groupe.creneaux))];
}
/* un bouton par document ou séance joint aux activités du moment */
Crochets.sur("journee:rendu", () => {
  const e = etatJournee(),
    mat = /** @type {?ElementDePage} */ ($("#ressourcesMaintenant"));
  if (!mat) return;
  mat.querySelector(".nowRess")?.remove();
  if (e.type !== "cours" || !e.plan[e.i]) return;
  const items = activitesDuMoment(e)
    .flatMap(({ creneau, de: origine, sansFiche }) =>
      /** @type {Ressource[]} */ (creneau.ressources || [])
        .filter(({ type }) => !(sansFiche && type === "fiche"))
        .map(ressource => ({ ressource, creneau, de: origine }))
    )
    // deux niveaux qui font la même activité ont les mêmes documents : un seul bouton
    .filter(({ ressource }, rang, tous) => tous.findIndex(autre => autre.ressource === ressource) === rang);
  if (!items.length) return;
  const zone = el(
    "div",
    { class: "nowRess" },
    html`${items.map(({ ressource: ressource, de: origine }, indice) => {
      const iconeHtml = iconeDeRessourceHtml(ressource);
      const ouvrir = ressource.type === "site" ? "Ouvrir le site dans sa fenêtre" : "Ouvrir dans une fenêtre";
      return html`<button class="btn boutonRessourceMaintenant" data-type-ressource="${ressource.type}" data-numero-ressource="${indice}" \
title="${origine ? `${origine.titre} (en même temps) : ` : ""}${ouvrir}">${pastilleDOrigineHtml(origine)}${iconeHtml} ${Visu.libelle(ressource)}</button>`;
    })}`
  );
  zone.querySelectorAll("[data-numero-ressource]").forEach(
    (/** @type {HTMLElement} */ element) =>
      (element.onclick = () => {
        const item = items[+(/** @type {string} */ (element.dataset.numeroRessource))];
        Visu.ouvrir(item.ressource, item.creneau);
      })
  );
  mat.prepend(zone);
});

/* ---------- action de l'assistant (registre coeur/actions.js) : lancer l'activité en cours, sous « Le point du jour » ---------- */
Actions.declarer({
  id: "transition",
  rang: 110,
  nom: "Lancer l’activité en cours",
  icone: "horloge",
  place: "point",
  remplacant: true,
  description:
    "Sous « Le point du jour », pendant une activité : le minuteur jusqu’à sa fin et ce qui lui est joint (consignes, documents, site, séance, fiche), depuis n’importe quel écran.",
  /** Dit quand proposer les ressources. */
  quand() {
    const e = etatJournee(maintenant());
    if (e.type !== "cours" || e.avant) return null; // la vraie journée, jamais l'aperçu d'un autre jour
    const creneau = activiteDuMoment(e);
    if (!creneau || creneau.type === "pause") return null;
    const gestes = [];
    if (!Minuteur.fin)
      gestes.push({ nom: "Minuteur jusqu’à la fin", icone: "minuteur", faire: () => Minuteur.jusquaFin() });
    for (const ressource of /** @type {Ressource[]} */ ((creneau.ressources || []).slice(0, 5)))
      gestes.push({
        nom: Visu.libelle(ressource),
        icone:
          /** @type {Object<string, string>} */ ({
            consignes: "notes",
            site: "globe",
            seance: "tableau",
            fiche: "fichePrep",
          })[ressource.type] || "dossier",
        faire: () => Visu.ouvrir(ressource, creneau),
      });
    if (
      creneau.type === "rituel" &&
      !(creneau.ressources || []).some(
        (/** @type {Ressource} */ ressource) => ressource.type === "seance" && ressource.outil === "rituels"
      )
    )
      gestes.push({ nom: "Ouvrir les rituels", icone: "rituel", faire: () => afficherVue("rit") });
    return gestes.length ? { gestes } : null;
  },
});

export { RESS_IC, iconeDeRessourceHtml, Visu };
